<?php
// api/checkin.php  — POST
// Fields: id_num, name, surname, email, phone, asset_identifier, asset_descriptor
declare(strict_types=1);

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods:  POST");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/response.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_fail('Method not allowed. Use POST.', 405);
}

$in = input();
$missing = require_fields($in, [
    'id_num', 'name', 'surname', 'email', 'phone',
    'asset_identifier', 'asset_descriptor',
]);
if ($missing) {
    json_fail('Missing required fields: ' . implode(', ', $missing), 422);
}

$id_num     = trim((string)$in['id_num']);
$email      = trim((string)$in['email']);
$identifier = trim((string)$in['asset_identifier']);
$descriptor = trim((string)$in['asset_descriptor']);

if (!($id_num)) {
    json_fail('Invalid South African ID number (13 digits + Luhn).', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_fail('Invalid email address.', 422);
}

try {
    $pdo->beginTransaction();

    ensure_placeholder_security($pdo);

    find_or_create_owner($pdo, [
        'id_num'  => $id_num,
        'name'    => trim((string)$in['name']),
        'surname' => trim((string)$in['surname']),
        'email'   => $email,
        'phone'   => trim((string)$in['phone']),
    ]);

    $stmt = $pdo->prepare(
        "SELECT `idAsset` FROM `DARS_DB`.`Asset` WHERE `Asset_Identifier` = ?"
    );
    $stmt->execute([$identifier]);
    $assetId = $stmt->fetchColumn();

    if ($assetId) {
        $stmt = $pdo->prepare(
            "SELECT `LogID` FROM `DARS_DB`.`Asset_Control`
             WHERE `Asset` = ? AND `ExitTime` IS NULL
             ORDER BY `LogID` DESC LIMIT 1"
        );
        $stmt->execute([$assetId]);
        if ($stmt->fetchColumn()) {
            $pdo->rollBack();
            json_fail('Asset is already checked in.', 409, ['asset_id' => (int)$assetId]);
        }
    } else {
        $pdo->prepare(
            "INSERT INTO `DARS_DB`.`Asset`
             (`Owner_of_Asset`,`Asset_Identifier`,`Asset_Descriptor`)
             VALUES (?,?,?)"
        )->execute([$id_num, $identifier, $descriptor]);
        $assetId = (int)$pdo->lastInsertId();
    }

    $pdo->prepare(
        "INSERT INTO `DARS_DB`.`Asset_Control`
         (`Date`,`EntryTime`,`ExitTime`,`Asset`,`Security`)
         VALUES (CURDATE(), CURTIME(), NULL, ?, ?)"
    )->execute([$assetId, current_security_id()]);

    $pdo->commit();

    json_ok([
        'message'          => 'Asset checked in successfully.',
        'asset_id'         => (int)$assetId,
        'asset_identifier' => $identifier,
        'owner_id'         => $id_num,
        'security_id'      => current_security_id(),
    ], 201);

} catch (PDOException $e) {
   if ($pdo->inTransaction()) $pdo->rollBack();

    error_log('checkin PDOException: ' .
        'sqlstate=' . $e->getCode() .
        ' errno='    . ($e->errorInfo[1] ?? '?') .
        ' msg='      . $e->getMessage());

    if ($e->getCode() === '23000') {
        $errno = $e->errorInfo[1] ?? 0;
        if ($errno === 1062) {
            json_fail('Duplicate value (email or phone already belongs to another owner).', 409);
        }
        // everything else falls through to the generic handler below
    }

    json_fail('Database error: ' . $e->getMessage(), 500);
}
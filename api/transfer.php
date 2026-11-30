<?php
// api/transfer.php  — POST
// Fields: asset_id, new_owner_id, new_owner_name, new_owner_surname,
//         new_owner_email, new_owner_phone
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
    'asset_id', 'new_owner_id', 'new_owner_name', 'new_owner_surname',
    'new_owner_email', 'new_owner_phone',
]);
if ($missing) {
    json_fail('Missing required fields: ' . implode(', ', $missing), 422);
}

$assetId    = (int)$in['asset_id'];
$newOwnerId = trim((string)$in['new_owner_id']);
$newEmail   = trim((string)$in['new_owner_email']);

if (!validate_sa_id($newOwnerId)) json_fail('Invalid new owner SA ID number.', 422);
if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL)) json_fail('Invalid new owner email.', 422);

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        "SELECT `idAsset`,`Owner_of_Asset` FROM `DARS_DB`.`Asset`
         WHERE `idAsset` = ? FOR UPDATE"
    );
    $stmt->execute([$assetId]);
    $asset = $stmt->fetch();

    if (!$asset) {
        $pdo->rollBack();
        json_fail('Asset not found.', 404, ['asset_id' => $assetId]);
    }

    $currentOwner = (string)$asset['Owner_of_Asset'];
    if ($currentOwner === $newOwnerId) {
        $pdo->rollBack();
        json_fail('New owner is the same as the current owner.', 409);
    }

    find_or_create_owner($pdo, [
        'id_num'  => $newOwnerId,
        'name'    => trim((string)$in['new_owner_name']),
        'surname' => trim((string)$in['new_owner_surname']),
        'email'   => $newEmail,
        'phone'   => trim((string)$in['new_owner_phone']),
    ]);

    $pdo->prepare(
        "INSERT INTO `DARS_DB`.`Asset_Transfer`
         (`Date`,`Original_Owner`,`New_Owner`,`Asset`)
         VALUES (NOW(), ?, ?, ?)"
    )->execute([$currentOwner, $newOwnerId, $assetId]);

    $pdo->prepare(
        "UPDATE `DARS_DB`.`Asset` SET `Owner_of_Asset` = ? WHERE `idAsset` = ?"
    )->execute([$newOwnerId, $assetId]);

    $pdo->commit();

    json_ok([
        'message'        => 'Ownership transferred.',
        'asset_id'       => $assetId,
        'original_owner' => $currentOwner,
        'new_owner'      => $newOwnerId,
    ]);

} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') {
        json_fail('Duplicate value (email or phone belongs to another owner).', 409);
    }
    json_fail('Database error: ' . $e->getMessage(), 500);
}
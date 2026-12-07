<?php
// api/checkout.php  — POST
// Field: asset_identifier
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
$missing = require_fields($in, ['asset_identifier']);
if ($missing) {
    json_fail('Missing required field: asset_identifier', 422);
}

$identifier = trim((string)$in['asset_identifier']);

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        "SELECT `idAsset` FROM `DARS_DB`.`Asset` WHERE `Asset_Identifier` = ?"
    );
    $stmt->execute([$identifier]);
    $assetId = $stmt->fetchColumn();

    if (!$assetId) {
        $pdo->rollBack();
        json_fail('Asset not found.', 404, ['asset_identifier' => $identifier]);
    }

    $stmt = $pdo->prepare(
        "SELECT `LogID` FROM `DARS_DB`.`Asset_Control`
         WHERE `Asset` = ? AND `ExitTime` IS NULL
         ORDER BY `LogID` DESC LIMIT 1"
    );
    $stmt->execute([$assetId]);
    $logId = $stmt->fetchColumn();

    if (!$logId) {
        $pdo->rollBack();
        json_fail('Asset is not currently checked in.', 409, ['asset_id' => (int)$assetId]);
    }

    $pdo->prepare(
        "UPDATE `DARS_DB`.`Asset_Control` SET `ExitTime` = CURTIME() WHERE `LogID` = ?"
    )->execute([$logId]);

    $pdo->commit();

    json_ok([
        'message'          => 'Asset checked out successfully.',
        'asset_id'         => (int)$assetId,
        'asset_identifier' => $identifier,
        'log_id'           => (int)$logId,
    ]);

} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_fail('Database error: ' . $e->getMessage(), 500);
}
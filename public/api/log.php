<?php
// api/log.php  — GET
// Query params: asset_id (numeric)  OR  asset_identifier
declare(strict_types=1);

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods:  GET");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/response.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_fail('Method not allowed. Use GET.', 405);
}

$rawId      = trim((string)($_GET['asset_id'] ?? ''));
$identifier = trim((string)($_GET['asset_identifier'] ?? ''));

try {
    $asset = false;
    if ($rawId !== '' && ctype_digit($rawId)) {
        $stmt = $pdo->prepare(
            "SELECT `idAsset`,`Asset_Identifier`,`Asset_Descriptor`,`Owner_of_Asset`
             FROM `DARS_DB`.`Asset` WHERE `idAsset` = ?"
        );
        $stmt->execute([(int)$rawId]);
        $asset = $stmt->fetch();
    } elseif ($identifier !== '') {
        $stmt = $pdo->prepare(
            "SELECT `idAsset`,`Asset_Identifier`,`Asset_Descriptor`,`Owner_of_Asset`
             FROM `DARS_DB`.`Asset` WHERE `Asset_Identifier` = ?"
        );
        $stmt->execute([$identifier]);
        $asset = $stmt->fetch();
    } else {
        json_fail('Provide asset_id (numeric) or asset_identifier.', 422);
    }

    if (!$asset) json_fail('Asset not found.', 404);

    $assetId = (int)$asset['idAsset'];

    $stmt = $pdo->prepare(
        "SELECT ac.`LogID`, ac.`Date`, ac.`EntryTime`, ac.`ExitTime`, ac.`Security`,
                s.`Name` AS Security_Name, s.`Surname` AS Security_Surname
         FROM `DARS_DB`.`Asset_Control` ac
         LEFT JOIN `DARS_DB`.`Security` s ON s.`ID_num` = ac.`Security`
         WHERE ac.`Asset` = ?
         ORDER BY ac.`LogID` DESC"
    );
    $stmt->execute([$assetId]);
    $movements = $stmt->fetchAll();

    $stmt = $pdo->prepare(
        "SELECT t.`LogID`, t.`Date`, t.`Original_Owner`, t.`New_Owner`,
                o1.`Name` AS Original_Name, o1.`Surname` AS Original_Surname,
                o2.`Name` AS New_Name,      o2.`Surname` AS New_Surname
         FROM `DARS_DB`.`Asset_Transfer` t
         LEFT JOIN `DARS_DB`.`Asset_Owner` o1 ON o1.`ID_num` = t.`Original_Owner`
         LEFT JOIN `DARS_DB`.`Asset_Owner` o2 ON o2.`ID_num` = t.`New_Owner`
         WHERE t.`Asset` = ?
         ORDER BY t.`LogID` DESC"
    );
    $stmt->execute([$assetId]);
    $transfers = $stmt->fetchAll();

    json_ok([
        'asset'     => $asset,
        'movements' => $movements,
        'transfers' => $transfers,
    ]);

} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
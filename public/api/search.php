<?php
// api/search.php  — GET
// Query param: q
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

$q = trim((string)($_GET['q'] ?? ''));
if ($q === '') json_fail('Query parameter q is required.', 422);

try {
    $like = '%' . $q . '%';
    $stmt = $pdo->prepare(
        "SELECT a.`idAsset`, a.`Asset_Identifier`, a.`Asset_Descriptor`,
                o.`ID_num` AS Owner_ID, o.`Name` AS Owner_Name,
                o.`Surname` AS Owner_Surname, o.`Email` AS Owner_Email,
                o.`Phone` AS Owner_Phone
         FROM `DARS_DB`.`Asset` a
         INNER JOIN `DARS_DB`.`Asset_Owner` o ON o.`ID_num` = a.`Owner_of_Asset`
         WHERE a.`Asset_Identifier` LIKE ?
            OR a.`Asset_Descriptor` LIKE ?
            OR o.`Name`    LIKE ?
            OR o.`Surname` LIKE ?
         ORDER BY a.`Asset_Identifier` ASC
         LIMIT 100"
    );
    $stmt->execute([$like, $like, $like, $like]);

    json_ok([
        'query'   => $q,
        'count'   => count($rows = $stmt->fetchAll()),
        'results' => $rows,
    ]);

} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
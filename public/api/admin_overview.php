<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_fail('Use GET.', 405);
require_role('admin');

try {
    $registrations = $pdo->query(
        "SELECT * FROM v_registration_overview ORDER BY id DESC"
    )->fetchAll();

    $assets = $pdo->query(
        "SELECT a.id, a.name, a.serial_number, a.description,
                r.qr_code, r.registered_at, r.status,
                CONCAT(u.name,' ',u.surname) AS owner
         FROM assets a
         JOIN asset_registrations r ON r.id = a.registration_id
         JOIN users u ON u.id = r.user_id
         ORDER BY a.id DESC"
    )->fetchAll();

    json_ok(['registrations' => $registrations, 'assets' => $assets]);
} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
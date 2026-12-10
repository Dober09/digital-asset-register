<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_fail('Use GET.', 405);
require_role(['admin','security']);

$limit = max(1, min(500, (int)($_GET['limit'] ?? 100)));

try {
    $stmt = $pdo->prepare(
        "SELECT m.id, m.direction, m.scanned_at, m.location, m.notes,
                r.id AS registration_id, r.qr_code, r.status AS reg_status, r.registered_at,
                CONCAT(u.name,' ',u.surname) AS owner,
                CONCAT(s.name,' ',s.surname) AS scanner
         FROM asset_movements m
         JOIN asset_registrations r ON r.id = m.registration_id
         JOIN users u ON u.id = r.user_id
         JOIN users s ON s.id = m.scanned_by
         ORDER BY m.scanned_at DESC
         LIMIT ?"
    );
    $stmt->bindValue(1, $limit, PDO::PARAM_INT);
    $stmt->execute();
    json_ok(['movements' => $stmt->fetchAll()]);
} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
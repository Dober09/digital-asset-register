<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_fail('Use GET.', 405);
require_login();

$qr = trim((string)($_GET['qr_code'] ?? ''));
if ($qr === '') json_fail('qr_code required.', 422);

try {
    $stmt = $pdo->prepare(
        "SELECT r.id, r.qr_code, r.status, r.registered_at, r.notes, r.user_id,
                (DATE(r.registered_at) = CURDATE()) AS valid_today,
                CONCAT(u.name,' ',u.surname) AS owner_name,
                u.email AS owner_email, u.role AS owner_role
         FROM asset_registrations r
         JOIN users u ON u.id = r.user_id
         WHERE r.qr_code = ?"
    );
    $stmt->execute([$qr]);
    $reg = $stmt->fetch();
    if (!$reg) json_fail('Registration not found.', 404);

    // Workers/visitors can only see their own
    if (in_array(current_role(), ['worker','visitor'], true)
        && (int)$reg['user_id'] !== current_user_id()) {
        json_fail('Forbidden.', 403);
    }
    $reg['valid_today'] = (bool)$reg['valid_today'];
    unset($reg['user_id']);

    $assets = $pdo->prepare(
        "SELECT id, name, serial_number, description FROM assets WHERE registration_id = ?"
    );
    $assets->execute([(int)$reg['id']]);

    $movements = $pdo->prepare(
        "SELECT m.id, m.direction, m.scanned_at, m.location, m.notes,
                CONCAT(u.name,' ',u.surname) AS scanner
         FROM asset_movements m
         JOIN users u ON u.id = m.scanned_by
         WHERE m.registration_id = ?
         ORDER BY m.scanned_at DESC"
    );
    $movements->execute([(int)$reg['id']]);

    json_ok([
        'registration' => $reg,
        'assets'       => $assets->fetchAll(),
        'movements'    => $movements->fetchAll(),
    ]);
} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
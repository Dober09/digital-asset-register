<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_fail('Use GET.', 405);
require_role(['worker','visitor']);

try {
    $stmt = $pdo->prepare(
        "SELECT id, qr_code, status, registered_at, notes,
                (DATE(registered_at) = CURDATE()) AS valid_today
         FROM asset_registrations
         WHERE user_id = ?
         ORDER BY registered_at DESC"
    );
    $stmt->execute([current_user_id()]);
    $regs = $stmt->fetchAll();

    $assetStmt = $pdo->prepare(
        "SELECT id, name, serial_number, description FROM assets WHERE registration_id = ?"
    );
    foreach ($regs as &$r) {
        $assetStmt->execute([(int)$r['id']]);
        $r['assets'] = $assetStmt->fetchAll();
        $r['valid_today'] = (bool)$r['valid_today'];
    }
    unset($r);

    json_ok(['registrations' => $regs]);
} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
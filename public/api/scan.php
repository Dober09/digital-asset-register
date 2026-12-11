<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_fail('Use POST.', 405);
require_role('security');

$in = input();
$missing = require_fields($in, ['qr_code']);
if ($missing) json_fail('Missing: qr_code', 422);

$qr = trim((string)$in['qr_code']);

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        "SELECT id, user_id, status, registered_at
         FROM asset_registrations
         WHERE qr_code = ? FOR UPDATE"
    );
    $stmt->execute([$qr]);
    $reg = $stmt->fetch();

    if (!$reg) {
        $pdo->rollBack();
        json_fail('QR code not recognised.', 404, ['qr_code' => $qr]);
    }

    // Enforce day-scoping (registered today only)
    if (substr((string)$reg['registered_at'], 0, 10) !== date('Y-m-d')) {
        $pdo->rollBack();
        json_fail(
            'QR code expired. Registrations are valid for the day they were created only.',
            410,
            ['registered_at' => $reg['registered_at'], 'qr_code' => $qr]
        );
    }

    // Toggle direction based on current state
    $current = $reg['status']; // 'out' | 'in' | 'pending'
    if ($current === 'in') {
        $direction = 'out';
    } else { // 'out' or 'pending'
        $direction = 'in';
    }

    // Insert movement — DB trigger `trg_movement_update_status` also updates
    // asset_registrations.status = NEW.direction. We set it explicitly too for clarity.
    $pdo->prepare(
        "INSERT INTO asset_movements (registration_id, scanned_by, direction, location, notes)
         VALUES (?,?,?,?,?)"
    )->execute([
        (int)$reg['id'],
        current_user_id(),
        $direction,
        trim((string)($in['location'] ?? '')) ?: null,
        trim((string)($in['notes'] ?? '')) ?: null,
    ]);
    $movementId = (int)$pdo->lastInsertId();

    // Link every asset in the registration to this movement
    $pdo->prepare(
        "INSERT INTO movement_items (movement_id, asset_id, verified)
         SELECT ?, a.id, 1 FROM assets a WHERE a.registration_id = ?"
    )->execute([$movementId, (int)$reg['id']]);

    // Ensure status matches direction (idempotent even if trigger absent)
    $pdo->prepare(
        "UPDATE asset_registrations SET status = ? WHERE id = ?"
    )->execute([$direction, (int)$reg['id']]);

    $pdo->commit();

    $stmt = $pdo->prepare(
        "SELECT name, serial_number, description FROM assets WHERE registration_id = ?"
    );
    $stmt->execute([(int)$reg['id']]);

    json_ok([
        'message'         => $direction === 'in' ? 'Checked in.' : 'Checked out.',
        'registration_id' => (int)$reg['id'],
        'qr_code'         => $qr,
        'direction'       => $direction,
        'status'          => $direction,
        'movement_id'     => $movementId,
        'scanned_at'      => date('Y-m-d H:i:s'),
        'scanned_by'      => current_user_id(),
        'assets'          => $stmt->fetchAll(),
    ]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if (str_contains($e->getMessage(), 'Only security')) {
        json_fail('Only security users can scan assets.', 403);
    }
    json_fail('Database error: ' . $e->getMessage(), 500);
}
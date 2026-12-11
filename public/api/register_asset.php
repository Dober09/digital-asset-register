<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_fail('Use POST.', 405);
require_role(['worker','visitor']);

$in = input();
$missing = require_fields($in, ['assets']);
if ($missing) json_fail('Missing: ' . implode(', ', $missing), 422);

$assets = $in['assets'];
if (!is_array($assets) || count($assets) === 0) {
    json_fail('`assets` must be a non-empty array of {name, serial_number, description}.', 422);
}
foreach ($assets as $i => $a) {
    $m = require_fields(is_array($a) ? $a : [], ['name','serial_number']);
    if ($m) json_fail("Asset[$i] missing: " . implode(', ', $m), 422);
}

$qr = uuid_v4();
$notes = trim((string)($in['notes'] ?? ''));

try {
    $pdo->beginTransaction();

    $pdo->prepare(
        "INSERT INTO asset_registrations (user_id, qr_code, status, notes)
         VALUES (?, ?, 'out', ?)"
    )->execute([current_user_id(), $qr, $notes !== '' ? $notes : null]);
    $regId = (int)$pdo->lastInsertId();

    $ins = $pdo->prepare(
        "INSERT INTO assets (registration_id, name, serial_number, description)
         VALUES (?,?,?,?)"
    );
    foreach ($assets as $a) {
        $ins->execute([
            $regId,
            trim((string)$a['name']),
            trim((string)$a['serial_number']),
            trim((string)($a['description'] ?? '')) ?: null,
        ]);
    }

    $pdo->commit();

    json_ok([
        'message'         => 'Assets registered. QR is valid for today only.',
        'registration_id' => $regId,
        'qr_code'         => $qr,
        'registered_at'   => date('Y-m-d H:i:s'),
        'valid_until'     => date('Y-m-d') . ' 23:59:59',
        'status'          => 'out',
        'asset_count'     => count($assets),
    ], 201);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') {
        json_fail('Duplicate serial number — each asset must be unique.', 409);
    }
    json_fail('Database error: ' . $e->getMessage(), 500);
}
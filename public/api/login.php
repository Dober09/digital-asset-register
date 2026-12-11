<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_fail('Use POST.', 405);

$in      = input();
$missing = require_fields($in, ['email','password']);
if ($missing) json_fail('Missing: ' . implode(', ', $missing), 422);

$email = strtolower(trim((string)$in['email']));
$pass  = (string)$in['password'];

try {
    $stmt = $pdo->prepare(
        "SELECT id, name, surname, email, password_hash, role, is_active
         FROM users WHERE email = ?"
    );
    $stmt->execute([$email]);
    $u = $stmt->fetch();

    if (!$u || (int)$u['is_active'] !== 1) {
        json_fail('Invalid email or password.', 401);
    }
    if (!password_verify($pass, $u['password_hash'])) {
        json_fail('Invalid email or password.', 401);
    }

    login_user($u);
    json_ok(['message' => 'Logged in.', 'user' => current_user()]);
} catch (PDOException $e) {
    json_fail('Database error: ' . $e->getMessage(), 500);
}
<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_fail('Use POST.', 405);

$in      = input();
$missing = require_fields($in, ['name','surname','email','password','role']);
if ($missing) json_fail('Missing: ' . implode(', ', $missing), 422);

$name     = trim((string)$in['name']);
$surname  = trim((string)$in['surname']);
$email    = strtolower(trim((string)$in['email']));
$password = (string)$in['password'];
$role     = (string)$in['role'];

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_fail('Invalid email.', 422);
if (strlen($password) < 8) json_fail('Password must be at least 8 characters.', 422);
if (!in_array($role, ['worker','visitor'], true)) {
    json_fail('Public registration only allows worker or visitor.', 422);
}

try {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetchColumn()) json_fail('Email already registered.', 409);

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $pdo->prepare(
        "INSERT INTO users (name, surname, email, password_hash, role)
         VALUES (?,?,?,?,?)"
    )->execute([$name, $surname, $email, $hash, $role]);

    json_ok([
        'message' => 'Account created. You can now log in.',
        'user'    => ['id' => (int)$pdo->lastInsertId(), 'email' => $email, 'role' => $role],
    ], 201);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') json_fail('Email already registered.', 409);
    json_fail('Database error: ' . $e->getMessage(), 500);
}
<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
{
    json_fail('Use POST.', 405);
}

$user = current_user();

if (!$user)
{
    json_fail('Not authenticated.', 401);
}

if ($user['role'] !== 'admin')
{
    json_fail('Only admins may create users.', 403);
}

$in = input();

$name = trim((string)($in['name'] ?? ''));
$surname = trim((string)($in['surname'] ?? ''));
$email = strtolower(trim((string)($in['email'] ?? '')));
$password = (string)($in['password'] ?? '');
$role = trim((string)($in['role'] ?? ''));

if (
    $name === '' ||
    $surname === '' ||
    $email === '' ||
    $password === '' ||
    $role === ''
)
{
    json_fail('All fields are required.', 422);
}

$validRoles = ['worker', 'security'];

if (!in_array($role, $validRoles, true))
{
    json_fail('Invalid role.', 422);
}

try
{
    $stmt = $pdo->prepare(
        "SELECT id
         FROM users
         WHERE email = ?"
    );

    $stmt->execute([$email]);

    if ($stmt->fetch())
    {
        json_fail('Email already exists.', 409);
    }

    $hash = password_hash(
        $password,
        PASSWORD_DEFAULT
    );

    $stmt = $pdo->prepare(
        "INSERT INTO users
        (
            name,
            surname,
            email,
            password_hash,
            role
        )
        VALUES
        (
            ?, ?, ?, ?, ?
        )"
    );

    $stmt->execute([
        $name,
        $surname,
        $email,
        $hash,
        $role
    ]);

    json_ok([
        'message' => 'User created successfully.'
    ]);
}
catch (PDOException $e)
{
    json_fail(
        'Database error: ' . $e->getMessage(),
        500
    );
}
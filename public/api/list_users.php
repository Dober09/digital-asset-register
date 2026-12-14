<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

$user = current_user();

if (!$user)
{
    json_fail('Not authenticated.', 401);
}

try
{
    $stmt = $pdo->query(
        "SELECT
            id,
            name,
            surname,
            email,
            role,
            is_active,
            created_at
        FROM users
        ORDER BY name, surname"
    );

    $users = $stmt->fetchAll();

    json_ok([
        'users' => $users
    ]);
}
catch (PDOException $e)
{
    json_fail(
        'Database error: ' . $e->getMessage(),
        500
    );
}
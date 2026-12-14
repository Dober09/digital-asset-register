<?php

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json');

session_start();

if (!isset($_SESSION['user_id']))
{
    http_response_code(401);

    exit;
}

if ($_SESSION['role'] !== 'admin')
{
    http_response_code(403);

    exit;
}

$stmt = $pdo->query("
    SELECT
        UserID,
        EmployeeNumber,
        Name,
        Surname,
        Email,
        Department,
        Title,
        IsActive
    FROM Users
    ORDER BY Name
");

$users = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo json_encode([
    'success' => true,
    'users' => $users
]);
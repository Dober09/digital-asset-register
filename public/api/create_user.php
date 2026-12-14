<?php

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json');

session_start();

if (!isset($_SESSION['user_id']))
{
    http_response_code(401);

    echo json_encode([
        'success' => false,
        'message' => 'Unauthorized'
    ]);

    exit;
}

if ($_SESSION['role'] !== 'admin')
{
    http_response_code(403);

    echo json_encode([
        'success' => false,
        'message' => 'Only admins can create users.'
    ]);

    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

$name = trim($data['name'] ?? '');
$surname = trim($data['surname'] ?? '');
$email = trim($data['email'] ?? '');
$employeeNumber = trim($data['employee_number'] ?? '');
$phone = trim($data['phone'] ?? '');
$department = trim($data['department'] ?? '');
$role = trim($data['role'] ?? '');
$password = $data['password'] ?? '';

if (
    empty($name) ||
    empty($surname) ||
    empty($email) ||
    empty($employeeNumber) ||
    empty($role) ||
    empty($password)
)
{
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'message' => 'Missing required fields.'
    ]);

    exit;
}

$check = $pdo->prepare("
    SELECT UserID
    FROM Users
    WHERE Email = ?
       OR EmployeeNumber = ?
");

$check->execute([
    $email,
    $employeeNumber
]);

if ($check->fetch())
{
    http_response_code(409);

    echo json_encode([
        'success' => false,
        'message' => 'User already exists.'
    ]);

    exit;
}

$passwordHash = password_hash(
    $password,
    PASSWORD_DEFAULT
);

$stmt = $pdo->prepare("
    INSERT INTO Users
    (
        EmployeeNumber,
        Name,
        Surname,
        Email,
        Phone,
        Department,
        Title,
        PasswordHash
    )
    VALUES
    (
        ?,?,?,?,?,?,?,?
    )
");

$stmt->execute([
    $employeeNumber,
    $name,
    $surname,
    $email,
    $phone,
    $department,
    $role,
    $passwordHash
]);

echo json_encode([
    'success' => true,
    'message' => 'User created successfully.'
]);
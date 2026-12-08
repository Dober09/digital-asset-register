<?php
// config/db.php
$autoload = __DIR__ . '/../../vendor/autoload.php';
if (!is_file($autoload)) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'ok'    => false,
        'error' => 'Composer autoloader not found at ' . $autoload . '. Run: composer install',
    ]);
    exit;
}
require $autoload;

$dotenv = Dotenv\Dotenv::createImmutable(__DIR__ . '/../..');
$dotenv->load();

$DB_HOST = $_SERVER['DB_HOST'] ?? $_ENV['DB_HOST'] ;
$DB_NAME = $_SERVER['DB_NAME'] ?? $_ENV['DB_NAME'] ;
$DB_USER = $_SERVER['DB_USER'] ?? $_ENV['DB_USER'] ;
$DB_PASS = $_SERVER['DB_PASS'] ?? $_ENV['DB_PASS'] ;
$DB_PORT = $_SERVER['DB_PORT'] ?? $_ENV['DB_PORT'] ;


try {
    $pdo = new PDO(
        "mysql:host=$DB_HOST;port=$DB_PORT;dbname=$DB_NAME;charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
        );
        
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['ok' => false, 'error' => 'DB connection failed: ' . $e->getMessage()]);
    exit;
}
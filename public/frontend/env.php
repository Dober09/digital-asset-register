<?php
// public/env.php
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

header('Content-Type: application/javascript');

// Set a default fallback just in case
$apiBase = $_SERVER['API_BASE'] ?? $_ENV['API_BASE']; 

// Try to read the .env file (assuming it's one folder up from public/)
$envPath = __DIR__ . '/../.env';
if (file_exists($envPath)) {
    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) continue; // Skip comments
        // Split by the first equals sign
        $parts = explode('=', $line, 2);
        if (count($parts) === 2 && trim($parts[0]) === 'API_BASE') {
            // Clean up quotes and whitespace
            $apiBase = trim($parts[1], " \t\n\r\0\x0B\"'");
            break;
        }
    }
}

// Output the JavaScript object
echo "window.ENV = { API_BASE: '" . addslashes($apiBase) . "' };";
<?php
// index.php
declare(strict_types=1);


error_reporting(0); // Log to file, never display
ini_set('display_errors', '0');

$nonce = base64_encode(random_bytes(32));

header("Content-Security-Policy: " .
    "default-src 'self'; " .
    "script-src 'self';" .
    "style-src 'self';" .
    "img-src 'self' data:; " .
    "connect-src 'self'; " .
    "object-src 'none'; " .
    "base-uri 'self'; " .
    "form-action 'self'; " .
    "frame-ancestors 'none'; " .
    "upgrade-insecure-requests"
);
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');   

require __DIR__ . '/../vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__ ));
$dotenv->load();

header('Location: /frontend/index.html');
exit;
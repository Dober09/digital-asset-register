#!/usr/bin/env php
<?php
// tools/make_admin.php
// Usage: php tools/make_admin.php <email> <password> <name> <surname>
declare(strict_types=1);

// Go up one level to the project root, then into the public folder
$root = dirname(__DIR__); 
$dbFile = $root . '/public/config/db.php';

if (!is_file($dbFile)) {
    fwrite(STDERR, "✗ Missing config file: $dbFile\n");
    fwrite(STDERR, "  Please make sure db.php exists in the public/config directory.\n");
    exit(1);
}

require_once $dbFile;

if ($argc < 5) {
    fwrite(STDERR, "Usage: php make_admin.php <email> <password> <name> <surname>\n");
    exit(1);
}

[, $email, $password, $name, $surname] = $argv;
$email = strtolower(trim($email));

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "✗ Invalid email.\n"); exit(1);
}
if (strlen($password) < 8) {
    fwrite(STDERR, "✗ Password must be at least 8 characters.\n"); exit(1);
}

try {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetchColumn()) {
        fwrite(STDERR, "✗ User already exists.\n"); exit(1);
    }
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $pdo->prepare(
        "INSERT INTO users (name, surname, email, password_hash, role)
         VALUES (?,?,?,?, 'admin')"
    )->execute([$name, $surname, $email, $hash]);
    echo "✓ Admin created: $email\n";
} catch (PDOException $e) {
    fwrite(STDERR, "✗ DB error: " . $e->getMessage() . "\n"); exit(1);
}
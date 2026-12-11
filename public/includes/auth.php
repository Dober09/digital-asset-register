<?php
declare(strict_types=1);

require_once __DIR__ . '/response.php';

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function current_user(): ?array { return $_SESSION['user'] ?? null; }

function current_user_id(): ?int {
    return isset($_SESSION['user']['id']) ? (int)$_SESSION['user']['id'] : null;
}

function current_role(): ?string { return $_SESSION['user']['role'] ?? null; }

function is_logged_in(): bool { return current_user() !== null; }

function require_login(): void {
    if (!is_logged_in()) json_fail('Authentication required.', 401);
}

/** Accepts a role string OR an array of allowed roles. */
function require_role(string|array $roles): void {
    require_login();
    $allowed = is_array($roles) ? $roles : [$roles];
    if (!in_array(current_role(), $allowed, true)) {
        json_fail('Forbidden: role not allowed.', 403, ['required' => $allowed, 'actual' => current_role()]);
    }
}

function login_user(array $row): void {
    session_regenerate_id(true);
    $_SESSION['user'] = [
        'id'      => (int)$row['id'],
        'name'    => $row['name'],
        'surname' => $row['surname'],
        'email'   => $row['email'],
        'role'    => $row['role'],
    ];
}
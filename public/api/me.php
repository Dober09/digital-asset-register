<?php
// api/me.php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/response.php';

if (!is_logged_in()) json_fail('Not logged in.', 401);
json_ok(['user' => current_user()]);
<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/cors.php';
require_once __DIR__ . '/../includes/response.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/db.php';

require_role('admin');
$method = $_SERVER['REQUEST_METHOD'];

try {
    if ($method === 'GET') {
        $stmt = $pdo->query(
            "SELECT id, name, surname, email, role, is_active, created_at
             FROM users ORDER BY created_at DESC"
        );
        json_ok(['users' => $stmt->fetchAll()]);
    }

    if ($method === 'POST') {
        $in = input();
        $missing = require_fields($in, ['name','surname','email','password','role']);
        if ($missing) json_fail('Missing: ' . implode(', ', $missing), 422);

        $email = strtolower(trim((string)$in['email']));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_fail('Invalid email.', 422);
        if (strlen((string)$in['password']) < 8) json_fail('Password must be at least 8 characters.', 422);
        if (!in_array($in['role'], ['worker','visitor','security','admin'], true)) {
            json_fail('Invalid role.', 422);
        }

        $hash = password_hash((string)$in['password'], PASSWORD_DEFAULT);
        $pdo->prepare(
            "INSERT INTO users (name, surname, email, password_hash, role)
             VALUES (?,?,?,?,?)"
        )->execute([
            trim((string)$in['name']),
            trim((string)$in['surname']),
            $email, $hash, $in['role'],
        ]);
        json_ok(['message' => 'User created.', 'id' => (int)$pdo->lastInsertId()], 201);
    }

    if ($method === 'PATCH') {
        $in = input();
        $missing = require_fields($in, ['id']);
        if ($missing) json_fail('Missing: id', 422);
        $id = (int)$in['id'];

        if ($id === current_user_id()) json_fail('Use the self-service endpoint to modify your own account.', 409);

        $pdo->beginTransaction();

        if (array_key_exists('is_active', $in)) {
            $pdo->prepare("UPDATE users SET is_active = ? WHERE id = ?")
                ->execute([$in['is_active'] ? 1 : 0, $id]);
        }
        if (array_key_exists('role', $in)) {
            if (!in_array($in['role'], ['worker','visitor','security','admin'], true)) {
                $pdo->rollBack();
                json_fail('Invalid role.', 422);
            }
            $pdo->prepare("UPDATE users SET role = ? WHERE id = ?")
                ->execute([$in['role'], $id]);
        }
        if (array_key_exists('password', $in) && strlen((string)$in['password']) >= 8) {
            $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?")
                ->execute([password_hash((string)$in['password'], PASSWORD_DEFAULT), $id]);
        }

        $pdo->commit();
        json_ok(['message' => 'User updated.', 'id' => $id]);
    }

    if ($method === 'DELETE') {
        $in = input();
        $id = (int)($in['id'] ?? $_GET['id'] ?? 0);
        if (!$id) json_fail('Missing id.', 422);
        if ($id === current_user_id()) json_fail('You cannot delete yourself.', 409);

        $pdo->prepare("DELETE FROM users WHERE id = ?")->execute([$id]);
        json_ok(['message' => 'User deleted.', 'id' => $id]);
    }

    json_fail('Unsupported method.', 405);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($e->getCode() === '23000') {
        json_fail('Cannot delete user — they have linked registrations or movements.', 409);
    }
    json_fail('Database error: ' . $e->getMessage(), 500);
}
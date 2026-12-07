<?php
// includes/functions.php
declare(strict_types=1);

function require_fields(array $data, array $fields): array {
    $missing = [];
    foreach ($fields as $f) {
        if (!isset($data[$f]) || trim((string)$data[$f]) === '') {
            $missing[] = $f;
        }
    }
    return $missing;
}

function validate_sa_id(string $id): bool {
    if (!preg_match('/^\d{13}$/', $id)) return false;
    $sum = 0;
    for ($i = 0; $i < 12; $i++) {
        $d = (int)$id[$i];
        if ($i % 2 === 1) { $d *= 2; if ($d > 9) $d -= 9; }
        $sum += $d;
    }
    return ((10 - ($sum % 10)) % 10) === (int)$id[12];
}

/** Find or create an Asset_Owner row. All NOT NULL columns are supplied. */
function find_or_create_owner(PDO $pdo, array $u): string {
    $stmt = $pdo->prepare("SELECT `ID_num` FROM `DARS_DB`.`Asset_Owner` WHERE `ID_num` = ?");
    $stmt->execute([$u['id_num']]);
    if ($stmt->fetchColumn()) return $u['id_num'];

    $stmt = $pdo->prepare(
        "INSERT INTO `DARS_DB`.`Asset_Owner`
         (`ID_num`,`Name`,`Surname`,`Passcode_hashed`,`Email`,`Phone`)
         VALUES (?,?,?,?,?,?)"
    );
    $stmt->execute([
        $u['id_num'], $u['name'], $u['surname'],
        password_hash('prototype', PASSWORD_DEFAULT),
        $u['email'], $u['phone'],
    ]);
    return $u['id_num'];
}

/** Make sure the fake session's SEC001 row really exists (all NOT NULL columns). */
function ensure_placeholder_security(PDO $pdo): void {
    $stmt = $pdo->prepare("SELECT `ID_num` FROM `DARS_DB`.`Asset_Security` WHERE `ID_num` = ?");
    $stmt->execute(['SEC001']);
    if (!$stmt->fetchColumn()) {
        $pdo->prepare(
            "INSERT INTO `DARS_DB`.`Asset_Security`
             (`ID_num`,`Name`,`Surname`,`Passcode_hashed`,`Email`,`Phone`)
             VALUES (?,?,?,?,?,?)"
        )->execute([
            'SEC001', 'Test', 'Officer',
            password_hash('prototype', PASSWORD_DEFAULT),
            'sec001@example.com', '0000000001',
        ]);
    }
}
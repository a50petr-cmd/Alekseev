<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method']);
    exit;
}

/**
 * @return array{secret:string,allow_local:bool}|null
 */
function load_form_config(): ?array
{
    $local = __DIR__ . '/form.local.php';
    if (!is_file($local)) {
        return null;
    }
    /** @var mixed $cfg */
    $cfg = include $local;
    if (!is_array($cfg)) {
        return null;
    }
    $secret = trim((string)($cfg['secret'] ?? ''));
    if ($secret === '' || $secret === 'CHANGE_ME_use_bin2hex_random_bytes_32') {
        return null;
    }
    return [
        'secret' => $secret,
        'allow_local' => !empty($cfg['allow_local']),
    ];
}

$cfg = load_form_config();
if ($cfg === null) {
    error_log('form.local.php missing');
    echo json_encode(['t' => null]);
    exit;
}

$ts = (string)time();
$hmac = hash_hmac('sha256', $ts, $cfg['secret']);
echo json_encode(['t' => $ts . '.' . $hmac]);
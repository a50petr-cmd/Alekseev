<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method']);
    exit;
}

function strip_crlf(string $value): string
{
    return str_replace(["\r", "\n"], ' ', $value);
}

function digits_only(string $value): string
{
    return preg_replace('/\D+/', '', $value) ?? '';
}

function normalize_phone_digits(string $raw): string
{
    $trimmed = trim($raw);
    $d = digits_only($raw);
    if ($d === '') {
        return '';
    }
    $startsPlus = str_starts_with($trimmed, '+');
    $startsPlusSeven = str_starts_with($trimmed, '+7');
    $startsEight = str_starts_with($trimmed, '8');

    if (($startsPlusSeven || $startsPlus) && $d[0] === '7') {
        $d = substr($d, 1);
    } elseif (strlen($d) >= 11 && ($d[0] === '7' || $d[0] === '8')) {
        $d = substr($d, 1);
    } elseif ($startsEight && $d[0] === '8') {
        $d = substr($d, 1);
    } elseif ($d[0] === '8') {
        $d = substr($d, 1);
    }

    $d = substr($d, 0, 10);
    if ($d === '') {
        return '';
    }
    return '7' . $d;
}

function format_phone(string $digits): string
{
    if (strlen($digits) !== 11 || $digits[0] !== '7') {
        return $digits;
    }
    $n = substr($digits, 1);
    return sprintf(
        '+7 (%s) %s-%s-%s',
        substr($n, 0, 3),
        substr($n, 3, 3),
        substr($n, 6, 2),
        substr($n, 8, 2)
    );
}

function is_valid_phone_digits(string $digits): bool
{
    // Достаточно полного номера: +7 и ещё 10 цифр. Код оператора не проверяем.
    return strlen($digits) === 11 && $digits[0] === '7';
}

function extract_telegram_username(string $raw): string
{
    $v = trim($raw);
    $v = preg_replace('#^https?://#i', '', $v) ?? $v;
    $v = preg_replace('#^t\.me/#i', '', $v) ?? $v;
    $v = ltrim($v, '@');
    return $v;
}

function is_valid_telegram(string $raw): bool
{
    $user = extract_telegram_username($raw);
    return (bool)preg_match('/^[A-Za-z0-9_]{5,32}$/', $user);
}

function client_ip(): string
{
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    return $ip !== '' ? $ip : '0.0.0.0';
}

const MIN_FILL_SECONDS = 15;
const MAX_TOKEN_AGE = 7200;
const PHONE_DUP_SECONDS = 604800;

function data_dir(): string
{
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    return $dir;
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

function spam_log_path(): string
{
    return data_dir() . '/spam.log';
}

function rotate_spam_log_if_needed(): void
{
    $path = spam_log_path();
    if (!is_file($path)) {
        return;
    }
    if (@filesize($path) <= 1048576) {
        return;
    }
    @rename($path, data_dir() . '/spam.log.1');
}

function suspect(string $reason): never
{
    rotate_spam_log_if_needed();

    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if (mb_strlen($ua) > 200) {
        $ua = mb_substr($ua, 0, 200);
    }
    $referer = strip_crlf((string)($_SERVER['HTTP_REFERER'] ?? ''));
    $name = trim((string)($_POST['name'] ?? ''));
    $phone = trim((string)($_POST['phone'] ?? ''));
    $email = trim((string)($_POST['email'] ?? ''));
    $telegram = trim((string)($_POST['telegram'] ?? ''));
    $task = trim((string)($_POST['task'] ?? ''));
    if (mb_strlen($task) > 1000) {
        $task = mb_substr($task, 0, 1000);
    }

    $entry = [
        'time' => date('c'),
        'reason' => $reason,
        'ip' => client_ip(),
        'ua' => $ua,
        'referer' => $referer,
        'name' => $name,
        'phone' => $phone,
        'email' => $email,
        'telegram' => $telegram,
        'task' => $task,
    ];

    @file_put_contents(
        spam_log_path(),
        json_encode($entry, JSON_UNESCAPED_UNICODE) . "\n",
        FILE_APPEND | LOCK_EX
    );

    echo json_encode(['ok' => true, 'suspect' => true]);
    exit;
}

function request_source_host(): ?string
{
    $origin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin !== '') {
        $host = parse_url($origin, PHP_URL_HOST);
        return is_string($host) && $host !== '' ? strtolower($host) : null;
    }
    $referer = trim((string)($_SERVER['HTTP_REFERER'] ?? ''));
    if ($referer !== '') {
        $host = parse_url($referer, PHP_URL_HOST);
        return is_string($host) && $host !== '' ? strtolower($host) : null;
    }
    return null;
}

function is_allowed_origin_host(?string $host, bool $allowLocal): bool
{
    if ($host === null) {
        return false;
    }
    $allowed = ['petr-alekseev.ru', 'www.petr-alekseev.ru'];
    if ($allowLocal) {
        $allowed[] = 'localhost';
        $allowed[] = '127.0.0.1';
    }
    return in_array($host, $allowed, true);
}

function verify_form_token(string $token, string $secret): ?int
{
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) {
        return null;
    }
    $ts = $parts[0];
    $sig = $parts[1];
    if ($ts === '' || $sig === '' || !ctype_digit($ts)) {
        return null;
    }
    $expected = hash_hmac('sha256', $ts, $secret);
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    return (int)$ts;
}

function is_spam_task(string $task): bool
{
    $norm = mb_strtolower(str_replace('ё', 'е', $task));
    $trimmed = trim($norm);
    if ($trimmed === '') {
        return false;
    }
    $waPattern = '/(ват+с+ап+|вац+ап+|whats\s*app|пишите\s+(мне\s+)?в\s+(ват|вац|wh))/u';
    if (!preg_match($waPattern, $trimmed)) {
        return false;
    }
    $bizPattern = '/(магазин|склад|бизнес|процесс|сеть|выручк|франшиз|аудит|операц|команд|сотрудник|постав|логист|даркстор|розниц|производ|компан)/u';
    return !preg_match($bizPattern, $trimmed);
}

function phone_hash_key(string $phoneDigits): string
{
    return hash('sha256', $phoneDigits);
}

/** @return bool true if duplicate within retention window */
function is_duplicate_phone(string $phoneDigits): bool
{
    if ($phoneDigits === '' || strlen($phoneDigits) !== 11) {
        return false;
    }
    $file = data_dir() . '/phones.json';
    $now = time();
    $key = phone_hash_key($phoneDigits);
    $map = [];

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return false;
    }

    try {
        if (!flock($fp, LOCK_EX)) {
            return false;
        }
        $raw = stream_get_contents($fp);
        $decoded = json_decode(is_string($raw) ? $raw : '', true);
        if (is_array($decoded)) {
            foreach ($decoded as $k => $v) {
                if (!is_string($k)) {
                    continue;
                }
                $ts = (int)$v;
                if ($ts > 0 && ($now - $ts) < PHONE_DUP_SECONDS) {
                    $map[$k] = $ts;
                }
            }
        }
        $dup = isset($map[$key]) && ($now - (int)$map[$key]) < PHONE_DUP_SECONDS;
        flock($fp, LOCK_UN);
        fclose($fp);
        return $dup;
    } catch (Throwable $e) {
        @flock($fp, LOCK_UN);
        @fclose($fp);
        return false;
    }
}

function record_phone_submission(string $phoneDigits): void
{
    if ($phoneDigits === '' || strlen($phoneDigits) !== 11) {
        return;
    }
    $file = data_dir() . '/phones.json';
    $now = time();
    $key = phone_hash_key($phoneDigits);

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return;
    }

    try {
        if (!flock($fp, LOCK_EX)) {
            return;
        }
        $raw = stream_get_contents($fp);
        $decoded = json_decode(is_string($raw) ? $raw : '', true);
        $map = [];
        if (is_array($decoded)) {
            foreach ($decoded as $k => $v) {
                if (!is_string($k)) {
                    continue;
                }
                $ts = (int)$v;
                if ($ts > 0 && ($now - $ts) < PHONE_DUP_SECONDS) {
                    $map[$k] = $ts;
                }
            }
        }
        $map[$key] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($map));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);
    } catch (Throwable $e) {
        @flock($fp, LOCK_UN);
        @fclose($fp);
    }
}

/** @return bool true if allowed, false if limit exceeded */
function rate_limit_allow(string $ip): bool
{
    $dir = data_dir() . '/rate';
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
        return true;
    }

    $file = $dir . DIRECTORY_SEPARATOR . hash('sha256', $ip) . '.json';
    $now = time();
    $window = 3600;
    $max = 3;
    $times = [];

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return true;
    }

    try {
        if (!flock($fp, LOCK_EX)) {
            return true;
        }
        $raw = stream_get_contents($fp);
        $decoded = json_decode(is_string($raw) ? $raw : '', true);
        if (is_array($decoded)) {
            foreach ($decoded as $t) {
                $ts = (int)$t;
                if ($ts > 0 && ($now - $ts) < $window) {
                    $times[] = $ts;
                }
            }
        }
        if (count($times) >= $max) {
            flock($fp, LOCK_UN);
            fclose($fp);
            return false;
        }
        $times[] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode(array_values($times)));
        fflush($fp);
        flock($fp, LOCK_UN);
        fclose($fp);
        return true;
    } catch (Throwable $e) {
        @flock($fp, LOCK_UN);
        @fclose($fp);
        return true;
    }
}

$formCfg = load_form_config();

$name = trim((string)($_POST['name'] ?? ''));
$phone = trim((string)($_POST['phone'] ?? ''));
$email = trim((string)($_POST['email'] ?? ''));
$telegram = trim((string)($_POST['telegram'] ?? ''));
$task = trim((string)($_POST['task'] ?? ''));
$diagnostics = trim((string)($_POST['diagnostics'] ?? ''));
$consent = isset($_POST['consent']);
$honeypot = trim((string)($_POST['website'] ?? ''));

if ($honeypot !== '') {
    suspect('honeypot');
}

$allowLocal = $formCfg !== null && $formCfg['allow_local'];
$sourceHost = request_source_host();
if ($sourceHost === null) {
    suspect('no_origin');
}
if (!is_allowed_origin_host($sourceHost, $allowLocal)) {
    suspect('origin');
}

$tokenRaw = trim((string)($_POST['_t'] ?? ''));
if ($formCfg !== null) {
    $tokenTs = verify_form_token($tokenRaw, $formCfg['secret']);
    if ($tokenTs === null) {
        suspect('token');
    }
    $age = time() - $tokenTs;
    if ($age > MAX_TOKEN_AGE) {
        suspect('token');
    }
    if ($age < MIN_FILL_SECONDS) {
        suspect('too_fast');
    }
} else {
    if (!isset($_POST['_elapsed']) || (float)$_POST['_elapsed'] < MIN_FILL_SECONDS) {
        suspect('token_disabled');
    }
}

$errors = [];

if ($name === '') {
    $errors['name'] = 'Укажите имя';
} elseif (mb_strlen($name) > 120) {
    $errors['name'] = 'Слишком длинное имя';
}

$phoneDigits = normalize_phone_digits($phone);
$hasPhone = false;
if ($phone !== '' && $phoneDigits !== '' && $phoneDigits !== '7') {
    if (!is_valid_phone_digits($phoneDigits)) {
        $errors['phone'] = 'Введите телефон полностью: +7 (___) ___-__-__';
    } else {
        $hasPhone = true;
    }
}

$hasEmail = false;
if ($email !== '') {
    if (mb_strlen($email) > 200 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors['email'] = 'Проверьте почту, например name@mail.ru';
    } else {
        $hasEmail = true;
    }
}

$hasTelegram = false;
if ($telegram !== '') {
    if (mb_strlen($telegram) > 200 || !is_valid_telegram($telegram)) {
        $errors['telegram'] = 'Введите ник Telegram, например @username';
    } else {
        $hasTelegram = true;
    }
}

if (!$hasPhone && !$hasEmail && !$hasTelegram) {
    $errors['contact'] = 'Укажите хотя бы один способ связи: телефон, Telegram или почта';
}

if ($task !== '' && mb_strlen($task) > 4000) {
    $errors['task'] = 'Слишком длинное описание';
}

if ($diagnostics !== '' && mb_strlen($diagnostics) > 2000) {
    $diagnostics = mb_substr($diagnostics, 0, 2000);
}

if (!$consent) {
    $errors['consent'] = 'Нужно согласие на обработку данных';
}

if ($errors !== []) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'errors' => $errors], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($task !== '' && is_spam_task($task)) {
    suspect('spam_text');
}

if ($hasPhone && is_duplicate_phone($phoneDigits)) {
    suspect('dup_phone');
}

if (!rate_limit_allow(client_ip())) {
    http_response_code(429);
    echo json_encode([
        'ok' => false,
        'error' => 'rate_limit',
        'message' => 'Слишком много заявок, напишите в Telegram @PetroAlekseev',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$safeName = strip_crlf($name);
$safePhone = $hasPhone ? strip_crlf(format_phone($phoneDigits)) : 'не указано';
$safeEmail = $email !== '' ? strip_crlf($email) : 'не указано';
$safeTelegram = 'не указано';
if ($telegram !== '') {
    $safeTelegram = strip_crlf('@' . extract_telegram_username($telegram));
}
$safeTask = str_replace("\0", '', $task);
$safeDiagnostics = str_replace("\0", '', $diagnostics);

$referer = strip_crlf((string)($_SERVER['HTTP_REFERER'] ?? ''));
if (mb_strlen($referer) > 300) {
    $referer = mb_substr($referer, 0, 300);
}
if ($referer === '') {
    $referer = 'не указано';
}

$to = 'a50petro@yandex.ru';
$subjectText = 'Заявка: ' . $safeName;
$bodyText = "Здравствуйте.\n\n"
    . "На сайте petr-alekseev.ru оставили заявку.\n\n"
    . "Имя: {$safeName}\n"
    . "Телефон: {$safePhone}\n"
    . "Почта: {$safeEmail}\n"
    . "Telegram: {$safeTelegram}\n"
    . "Страница: {$referer}\n\n"
    . ($safeDiagnostics !== '' ? "Результаты на странице:\n{$safeDiagnostics}\n\n" : '')
    . ($safeTask !== '' ? "Задача:\n{$safeTask}\n\n" : "Задача: (не указано)\n\n")
    . "--\n"
    . "Ответить можно reply на это письмо"
    . ($email !== '' ? " или на {$safeEmail}" : '')
    . ".\n";

$replyTo = ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) !== false)
    ? strip_crlf($email)
    : $to;

$mailResult = send_lead_email($to, $subjectText, $bodyText, $replyTo);

if (!$mailResult['ok']) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'mail', 'via' => $mailResult['via']], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($hasPhone) {
    record_phone_submission($phoneDigits);
}

echo json_encode(['ok' => true, 'via' => $mailResult['via']], JSON_UNESCAPED_UNICODE);

/**
 * @return array{host:string,port:int,user:string,pass:string,from:string,from_name:string}|null
 */
function load_smtp_config(): ?array
{
    $local = __DIR__ . '/smtp.local.php';
    if (!is_file($local)) {
        return null;
    }
    /** @var mixed $cfg */
    $cfg = include $local;
    if (!is_array($cfg)) {
        return null;
    }
    $user = trim((string)($cfg['user'] ?? ''));
    $pass = (string)($cfg['pass'] ?? '');
    if ($user === '' || $pass === '') {
        return null;
    }
    return [
        'host' => (string)($cfg['host'] ?? 'ssl://smtp.yandex.ru'),
        'port' => (int)($cfg['port'] ?? 465),
        'user' => $user,
        'pass' => $pass,
        'from' => (string)($cfg['from'] ?? $user),
        'from_name' => (string)($cfg['from_name'] ?? 'Сайт petr-alekseev.ru'),
    ];
}

function encode_mime_header(string $text): string
{
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}

function build_message_id(string $fromEmail): string
{
    $domain = 'yandex.ru';
    if (str_contains($fromEmail, '@')) {
        $domain = substr(strrchr($fromEmail, '@') ?: '@yandex.ru', 1);
    }
    return '<lead.' . bin2hex(random_bytes(12)) . '@' . $domain . '>';
}

function build_raw_email(
    string $to,
    string $fromEmail,
    string $fromName,
    string $subject,
    string $body,
    string $replyTo
): string {
    $qpBody = quoted_printable_encode(str_replace(["\r\n", "\r"], "\n", $body));
    $qpBody = str_replace("\n", "\r\n", $qpBody);

    $headers = [
        'Date: ' . date('r'),
        'From: ' . encode_mime_header($fromName) . ' <' . $fromEmail . '>',
        'To: <' . $to . '>',
        'Reply-To: <' . $replyTo . '>',
        'Message-ID: ' . build_message_id($fromEmail),
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: quoted-printable',
    ];

    return 'Subject: ' . encode_mime_header($subject) . "\r\n"
        . implode("\r\n", $headers) . "\r\n\r\n"
        . $qpBody . "\r\n";
}

/** @return array{0:int,1:string,2:bool} */
function smtp_expect($fp, array $okCodes): array
{
    $response = '';
    while (($line = fgets($fp, 515)) !== false) {
        $response .= $line;
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    $code = (int)substr($response, 0, 3);
    return [$code, trim($response), in_array($code, $okCodes, true)];
}

/** @return array{0:int,1:string,2:bool} */
function smtp_cmd($fp, string $cmd, array $okCodes): array
{
    fwrite($fp, $cmd . "\r\n");
    return smtp_expect($fp, $okCodes);
}

function send_via_smtp(array $cfg, string $to, string $subject, string $body, string $replyTo): bool
{
    $attempts = [
        ['remote' => 'ssl://smtp.yandex.ru:465', 'starttls' => false],
        ['remote' => 'tcp://smtp.yandex.ru:587', 'starttls' => true],
    ];

    $users = array_values(array_unique([
        $cfg['user'],
        strstr($cfg['user'], '@') !== false ? strstr($cfg['user'], '@', true) : $cfg['user'],
    ]));

    foreach ($attempts as $attempt) {
        foreach ($users as $authUser) {
            $errno = 0;
            $errstr = '';
            $fp = @stream_socket_client($attempt['remote'], $errno, $errstr, 20, STREAM_CLIENT_CONNECT);
            if ($fp === false) {
                continue;
            }
            stream_set_timeout($fp, 20);

            try {
                if (!smtp_expect($fp, [220])[2]) {
                    continue;
                }

                if ($attempt['starttls']) {
                    if (!smtp_cmd($fp, 'EHLO petr-alekseev.ru', [250])[2]) {
                        continue;
                    }
                    if (!smtp_cmd($fp, 'STARTTLS', [220])[2]) {
                        continue;
                    }
                    if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                        continue;
                    }
                }

                if (!smtp_cmd($fp, 'EHLO petr-alekseev.ru', [250])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, 'AUTH LOGIN', [334])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, base64_encode($authUser), [334])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, base64_encode($cfg['pass']), [235])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, 'MAIL FROM:<' . $cfg['from'] . '>', [250])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, 'RCPT TO:<' . $to . '>', [250, 251])[2]) {
                    continue;
                }
                if (!smtp_cmd($fp, 'DATA', [354])[2]) {
                    continue;
                }

                $raw = build_raw_email($to, $cfg['from'], $cfg['from_name'], $subject, $body, $replyTo);
                $raw = preg_replace('/^\./m', '..', $raw) ?? $raw;
                fwrite($fp, $raw . "\r\n.\r\n");
                if (!smtp_expect($fp, [250])[2]) {
                    continue;
                }
                smtp_cmd($fp, 'QUIT', [221]);
                return true;
            } finally {
                if (is_resource($fp)) {
                    fclose($fp);
                }
            }
        }
    }

    return false;
}

function send_via_mail(string $to, string $subject, string $body, string $replyTo): bool
{
    $fromEmail = 'forms@petr-alekseev.ru';
    $fromName = 'Сайт petr-alekseev.ru';
    $qpBody = quoted_printable_encode(str_replace(["\r\n", "\r"], "\n", $body));
    $qpBody = str_replace("\n", "\r\n", $qpBody);

    $headers = 'Date: ' . date('r') . "\r\n"
        . 'From: ' . encode_mime_header($fromName) . ' <' . $fromEmail . ">\r\n"
        . 'Reply-To: <' . $replyTo . ">\r\n"
        . 'Message-ID: ' . build_message_id($fromEmail) . "\r\n"
        . "MIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: quoted-printable";

    return @mail(
        $to,
        encode_mime_header($subject),
        $qpBody,
        $headers,
        '-f ' . $fromEmail
    );
}

/** @return array{ok:bool,via:string} */
function send_lead_email(string $to, string $subject, string $body, string $replyTo): array
{
    $smtp = load_smtp_config();
    if ($smtp !== null) {
        // Если SMTP настроен — только он. Без тихого fallback в spam-prone mail().
        if (send_via_smtp($smtp, $to, $subject, $body, $replyTo)) {
            return ['ok' => true, 'via' => 'smtp'];
        }
        return ['ok' => false, 'via' => 'smtp_failed'];
    }
    if (send_via_mail($to, $subject, $body, $replyTo)) {
        return ['ok' => true, 'via' => 'mail'];
    }
    return ['ok' => false, 'via' => 'mail_failed'];
}

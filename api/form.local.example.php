<?php
declare(strict_types=1);

/**
 * Скопировать в form.local.php на хостинге (файл в .gitignore).
 * secret — случайные 32+ байта, например: bin2hex(random_bytes(32))
 */
return [
    'secret' => 'CHANGE_ME_use_bin2hex_random_bytes_32',
    // Для локальных тестов с curl/php built-in server:
    // 'allow_local' => true,
];
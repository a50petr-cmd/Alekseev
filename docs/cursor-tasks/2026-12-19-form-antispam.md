@developer

# Задача 2026-12-19. Защить форму заявки от ботов (токен времени, фильтр спама, повторы) и считать цель только по чистым заявкам

Ветка: `main` (создай рабочую ветку `fix/form-antispam` от `main`, PR в `main`; на прод не выкатывать).
Контекст: в декабре пришли 4 спам-заявки «пишите в WhatsApp»: боты открывали главную и отправляли форму за 9–35 с. Сейчас защита такая: honeypot `website`, `_elapsed` ≥ 3 с (значение присылает клиент), rate limit 5 заявок в час на IP в sys_get_temp_dir(). Файлы: `api/lead.php`, `assets/js/lead-form.js`, `assets/js/goals.js` (слушает `petr:form_submit`), `api/data/.htaccess`.

## Сделать
1. **Токен времени.** Новый файл `api/form-token.php`: на GET отдаёт JSON `{"t": "<ts>.<hmac>"}`, где ts — текущий unix time, hmac = hash_hmac('sha256', ts, $secret). Добавь заголовок `Cache-Control: no-store`. Секрет читай из `api/form.local.php` (`return ['secret' => '...'];`).
   - Новый файл `api/form.local.example.php` с заглушкой и комментарием: «скопировать в form.local.php на хостинге, secret — случайные 32+ байта, например bin2hex(random_bytes(32))».
   - Добавь `api/form.local.php` в `.gitignore`.
   - Если `api/form.local.php` нет: form-token.php отдаёт `{"t": null}` со статусом 200 и пишет error_log('form.local.php missing'). Тогда lead.php НЕ падает: проверка токена пропускается, срабатывает запасная проверка `_elapsed` ≥ 15, а в `spam.log` пишется `token_disabled`. Форма продолжает работать.
2. **`api/lead.php` — общая функция.** Добавь `function data_dir(): string` → `__DIR__ . '/data'` (создать 0700 при необходимости). Все новые файлы-счётчики храни там. `api/data/.htaccess` уже есть: проверь, что внутри `Require all denied` (если там другое, оставь как есть и дополни; содержимое укажи в отчёте).
3. **`api/lead.php` — проверки в таком порядке.** Каждая подозрительная проверка вызывает `suspect($reason)`, а невалидные поля по-прежнему дают 422.
   a. honeypot `website` заполнен → suspect('honeypot');
   b. **Origin/Referer:** хост из `HTTP_ORIGIN`, а если его нет, то из `HTTP_REFERER`, должен быть `petr-alekseev.ru` или `www.petr-alekseev.ru`. Для тестов разреши `localhost` и `127.0.0.1`, но только если в form.local.php `'allow_local' => true`. Иначе → suspect('origin'). Если нет обоих заголовков → suspect('no_origin');
   c. **токен:** поле POST `_t`. Проверь формат и подпись через hash_equals, а также возраст: `MIN_FILL_SECONDS = 15`, `MAX_TOKEN_AGE = 7200`. Нет токена, плохая подпись или старше 7200 → suspect('token'); моложе 15 с → suspect('too_fast'). Старую проверку `_elapsed < 3` с ответом 400 убери (её заменяет токен и запасная проверка из п.1);
   d. валидация полей — как сейчас (без изменений текстов ошибок);
   e. **спам-шаблон в `task`:** `function is_spam_task(string $task): bool`. Сначала нормализуй текст: mb_strtolower, ё→е. Спам, если (а) mb_strlen(trim) < 15 или (б) совпадает `/(ват+с+ап+|вац+ап+|whats\s*app|пишите\s+(мне\s+)?в\s+(ват|вац|wh))/u` и при этом НЕТ ни одного делового слова из списка `/(магазин|склад|бизнес|процесс|сеть|выручк|франшиз|аудит|операц|команд|сотрудник|постав|логист|даркстор|розниц|производ|компан)/u` → suspect('spam_text');
   f. **повтор номера:** sha256(нормализованные 11 цифр), файл `api/data/phones.json` (map hash → ts, читать и писать под flock, чистить записи старше 7 дней). Если тот же номер был меньше 7 дней (604800 с) назад → suspect('dup_phone'). Номер записывай только после успешной чистой отправки;
   g. **rate limit:** перенеси `rate_limit_allow` в `api/data/rate/` и поставь `$max = 3`, `$window = 3600`. При превышении — как сейчас, 429 с сообщением про Telegram.
4. **`suspect($reason)`:** дописывает строку JSON в `api/data/spam.log` (FILE_APPEND|LOCK_EX). Поля: time (date('c')), reason, ip, ua (до 200 символов), referer, name, phone, email, telegram, task (до 1000 символов). Затем отвечает `{"ok": true, "suspect": true}` со статусом 200 и делает exit. Письмо на a50petro@yandex.ru НЕ отправляется. Сделай ротацию: если spam.log больше 1 МБ, переименуй его в spam.log.1.
5. **`assets/js/lead-form.js`:**
   - на первый `focusin` в форме (и запасной вариант через setTimeout 0 после загрузки, один раз на форму) — fetch('/api/form-token.php', {cache:'no-store'}) и сохранить `t` в переменную формы. После успешной отправки (`form.reset()`) запросить новый токен;
   - при сборке FormData добавлять `data.set("_t", token || "")`. `_elapsed` оставить (нужен для запасной проверки);
   - `showSuccess` с отслеживанием (событие `petr:form_submit` → цели Метрики/GA4) вызывать ТОЛЬКО при `res.ok === true && !res.suspect`. При `suspect` показать тот же текст успеха, но через `showSuccess({ track: false })`.
6. **Убрать `data-goal="click_primary_cta"` с кнопки `type="submit"` формы** (саму кнопку, класс и текст не трогать; data-goal на других CTA-ссылках не трогать) в файлах:
   - `index.html`
   - `operations-director.html`
   - `audit-biznes-processov.html`
   - `chek-list-magazina.html`
   - `upakovka-franshizy.html`
   - `zapusk-darkstora.html`
   (`_preview/mockups/*` не трогать.)
7. В `docs/changelog.md` добавить раздел `## 2026-12-19` с пунктом «Антиспам формы: токен времени (15 с–2 ч), Origin, фильтр WhatsApp-шаблонов, повтор номера 7 дней, rate limit 3/ч, spam.log; цель form_submit только по чистым заявкам; убран data-goal с submit».

## Не делать
- Не трогать дизайн, вёрстку, тексты, поля формы и тексты ошибок.
- Не трогать `api/smtp.local.php` и логику отправки письма (send_lead_email и SMTP).
- Не трогать счётчики Метрики 113335579 и GA4 G-14HYCZP7RD, `assets/js/goals.js`, `yandex-metrika.js`, consent.js.
- Не добавлять Yandex SmartCaptcha или другие капчи на этом шаге.
- Не коммитить секреты и `api/form.local.php`.
- Не мержить в `main` и не выкатывать на прод (deploy-ftp) без бэкапа и проверки на `_preview` — это делает Пётр.

## Готово, когда
- `php -l api/lead.php` и `php -l api/form-token.php` — без ошибок.
- Обычная заявка (заполнение больше 15 с, деловой текст, новый номер): в Network ответ `{"ok":true,"via":...}`, письмо приходит, цель `form_submit` срабатывает (событие `petr:form_submit` видно в консоли).
- Отправка быстрее 15 с, текст «пишите в ватсап 8910…», повтор того же номера, заполненный `website`, запрос curl без Origin: ответ `{"ok":true,"suspect":true}`, письма нет, цели нет, в `api/data/spam.log` есть строка с нужным reason.
- 4-я заявка за час с одного IP → 429.
- `/api/data/spam.log` и `/api/data/phones.json` извне отдают 403.
- Без `api/form.local.php` форма работает (запасная проверка `_elapsed` ≥ 15), ошибки 500 нет.
- Поиск `type="submit"[^>]*data-goal="click_primary_cta"` по корневым *.html ничего не находит.
- В отчёте: список изменённых файлов (api/lead.php, api/form-token.php, api/form.local.example.php, .gitignore, assets/js/lead-form.js, 6 html, docs/changelog.md) + строка в docs/changelog.md.

## После прогона (руками у Петра)
1. Бэкап текущих `api/lead.php` и `assets/js/lead-form.js` с хостинга.
2. Создать на хостинге `api/form.local.php` с secret.
3. Проверить на `_preview` / тестовой отправке, потом выкатить.
4. Метрика: включить фильтрацию роботов «по поведению».
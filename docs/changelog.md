# Changelog (сайт petr-alekseev.ru)

## 2026-12-29

- **Безопасность:** закрыт публичный доступ к `api/data/` (в т.ч. `spam.log` с PII): корневой `.htaccess` (rewrite + расширения `.log` и др.), усилен `api/data/.htaccess`; FTP-deploy заливает только `.htaccess` в `api/data/`, серверные логи и счётчики по-прежнему в exclude.

## 2026-12-19

- **Антиспам формы:** токен времени (15 с–2 ч), Origin, фильтр WhatsApp-шаблонов, повтор номера 7 дней, rate limit 3/ч, `spam.log`; цель `form_submit` только по чистым заявкам; убран `data-goal` с submit.
- **SEO, шаг 1 (LOW_QUALITY):** `privacy.html` и `consent.html` убраны из `sitemap.xml`, на страницах — `noindex, follow`.
- **Фавиконка:** добавлен `favicon-120.png` (120×120) и подключение на боевых HTML-страницах (`BIG_FAVICON_ABSENT`).
- **Блог-хаб** `/blog/` (статический HTML): содержательные `title` и description, вводный текст ~350 слов, лента всех 9 статей с датами и рубриками.
- **Блог-хаб (PHP):** те же `title`, description, вводный текст и `favicon-120` в `blog/index.php`; общие favicon-ссылки в `blog/_lib/render.php` для статей из админки. На Reg.ru `/blog/` отдаётся через `index.php`.
- **Перелинковка:** блоки «Читайте также» (3 статьи), «Услуга и кейс» на статьях; блок «Статьи по теме» на 5 страницах услуг; оглавления по H2 на длинных статьях.
- **Авторство:** блок автора на кейсах; `dateModified` и тексты автора на статьях; `lastmod` 2026-12-19 в sitemap для главной и `/blog/` (остальные URL карты — в PR #26).
- **Sitemap:** `lastmod` главной `https://petr-alekseev.ru/` → 2026-12-19 (фавиконка в `index.html`).

## 2026-11-08

- **301 блог:** старый URL `blog/biznes-processy-v-malom-biznese-s-chego-nachat-esli-vse-derzhitsya-na-vas.html` → `blog/biznes-processy-malogo-biznesa.html` (корневой и `blog/.htaccess`, stub-страница на Reg.ru/nginx, `blog/article.php`); в `sitemap.xml` добавлен только новый адрес статьи.
- **GA4:** события `generate_lead` (параметр `form_location`), `click_phone` (`link_location`, только `tel:+79269232929`), `click_telegram_personal` для `t.me/PetroAlekseev` (`assets/js/goals.js`, `assets/js/lead-form.js`).
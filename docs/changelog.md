# Changelog (сайт petr-alekseev.ru)

## 2026-12-19

- **Антиспам формы:** токен времени (15 с–2 ч), Origin, фильтр WhatsApp-шаблонов, повтор номера 7 дней, rate limit 3/ч, `spam.log`; цель `form_submit` только по чистым заявкам; убран `data-goal` с submit.

## 2026-11-08

- **301 блог:** старый URL `blog/biznes-processy-v-malom-biznese-s-chego-nachat-esli-vse-derzhitsya-na-vas.html` → `blog/biznes-processy-malogo-biznesa.html` (корневой и `blog/.htaccess`, stub-страница на Reg.ru/nginx, `blog/article.php`); в `sitemap.xml` добавлен только новый адрес статьи.
- **GA4:** события `generate_lead` (параметр `form_location`), `click_phone` (`link_location`, только `tel:+79269232929`), `click_telegram_personal` для `t.me/PetroAlekseev` (`assets/js/goals.js`, `assets/js/lead-form.js`).

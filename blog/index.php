<?php
declare(strict_types=1);

require_once __DIR__ . '/_lib/render.php';

$posts = bj_load_all_posts();
$cards = bj_render_index_cards($posts);
?><!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Блог об операционном управлении в ритейле и доставке — Пётр Алексеев</title>
  <meta name="description" content="Практические статьи об операционке: розница, магазины у дома, франшизы, дарксторы и быстрая доставка. Опыт операционного директора на аутсорсе без воды.">
  <link rel="canonical" href="https://petr-alekseev.ru/blog/">
  <meta name="robots" content="index,follow">
  <meta property="og:title" content="Блог об операционном управлении в ритейле и доставке — Пётр Алексеев">
  <meta property="og:description" content="Практические статьи об операционке: розница, магазины у дома, франшизы, дарксторы и быстрая доставка. Опыт операционного директора на аутсорсе без воды.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://petr-alekseev.ru/blog/">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="Пётр Алексеев">
  <meta property="og:image" content="https://petr-alekseev.ru/assets/images/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Блог об операционном управлении в ритейле и доставке — Пётр Алексеев">
  <meta name="twitter:description" content="Практические статьи об операционке: розница, магазины у дома, франшизы, дарксторы и быстрая доставка. Опыт операционного директора на аутсорсе без воды.">
  <meta name="twitter:image" content="https://petr-alekseev.ru/assets/images/og-image.jpg">
  <meta name="yandex-verification" content="36d2c01f5201e09b">
  <meta name="theme-color" content="#0f1411">
<?php echo bj_head_favicon_links(); ?>

  <link rel="stylesheet" href="/assets/css/style.css?v=20261108b">
  <link rel="stylesheet" href="/assets/css/site.css?v=20261108b">
  <link rel="stylesheet" href="/assets/css/blog.css?v=20261219a">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Главная", "item": "https://petr-alekseev.ru/" },
      { "@type": "ListItem", "position": 2, "name": "Блог", "item": "https://petr-alekseev.ru/blog/" }
    ]
  }
  </script>
</head>
<body class="theme-site" data-page="blog">
  <a class="skip" href="#main">К содержанию</a>
  <header class="site-header">
    <div class="wrap site-header-inner">
      <a class="logo" href="/"><span class="logo-mark" aria-hidden="true"></span><span class="logo-text"><strong>Пётр Алексеев</strong><small>Операции · ритейл · доставка</small></span></a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav" aria-label="Открыть меню"><span></span></button>
      <nav id="nav" class="nav">
        <a href="/#offers">Услуги</a>
        <a href="/#method">Как мы работаем</a>
        <a href="/#cases">Кейсы</a>
        <a href="/blog/" aria-current="page">Блог</a>
        <a href="/#about">О нас</a>
        <a class="btn btn-primary btn-small nav-cta" href="/#contact" data-goal="click_primary_cta">Связаться</a>
      </nav>
    </div>
  </header>
  <main id="main">
    <div class="bj-wrap">
      <header class="b-head">
        <h1>Блог</h1>
        <p>Операционка в рознице и доставке: процессы, метрики, ответственность — без «успешного успеха».</p>
      </header>

      <div class="b-intro prose">
        <p>Я пишу для собственников и руководителей, у которых бизнес уже работает, но управлять им всё ещё тяжело. Когда выручка есть, а прибыль утекает в списания, простои и переделки. Когда второй магазин открыть хочется, но первый без вас не живёт. Когда запускаете даркстор или франшизу и нужно понять, где порвётся процесс, а не где нарисовать красивую презентацию.</p>
        <p>Более 18 лет я в операционном управлении ритейла и e-commerce: сети, магазины у дома, быстрая доставка, склады. Работал и как штатный директор, и как внешний: беру операционку на 3–6 месяцев, разбираю, как процессы устроены на самом деле, и довожу изменения до цифр в отчёте. В блоге — не пересказ учебников, а разборы с поля: что проверить до открытия второй точки, почему готовый продукт может не взлететь без бюджета на продвижение, как устроена экономика дарксторов сейчас, куда смотреть при выборе франшизы.</p>
        <p>Темы здесь скучные в хорошем смысле: владельцы процессов, отчёт дня, чек-листы вместо «тушения пожаров», согласование целей между доставкой и магазином. Если вам близок язык ФОТ, цикла заказа и ответственности за метрику — вы по адресу. Если нужен только вдохновляющий пинтерест про «масштабирование мышления», честно: это не сюда.</p>
        <p>Новые материалы выходят не по расписанию, а когда есть что сказать по делу. Самое свежее — вверху ленты. Узнали себя в тексте — можно <a href="/operations-director.html#contact">обсудить задачу</a>: первые 30 минут знакомства бесплатно.</p>
      </div>

      <?php echo $cards; ?>

      <div class="b-foot">
        <p>Узнали свою ситуацию? Разберём её за 30 минут — бесплатно.</p>
        <a class="bj-btn" href="/operations-director.html#contact" data-goal="click_primary_cta">Обсудить задачу</a>
      </div>
    </div>
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <a class="logo" href="/"><span class="logo-mark" aria-hidden="true"></span><span class="logo-text"><strong>Пётр Алексеев</strong><small>Операции · ритейл</small></span></a>
        <p class="lead" style="margin-top:12px">Берём на себя операционку и доводим изменения до результата.</p>
      </div>
      <div>
        <h2>Навигация</h2>
        <ul>
          <li><a href="/#offers">Услуги</a></li>
          <li><a href="/operations-director.html">Операционный директор на аутсорсе</a></li>
          <li><a href="/case-euroopt.html">Кейс Евроопт</a></li>
          <li><a href="/case-fasol.html">Кейс «Фасоль»</a></li>
          <li><a href="/blog/">Блог</a></li>
          <li><a href="/#contact">Связаться</a></li>
        </ul>
      </div>
      <div>
        <h2>Связь</h2>
        <ul>
          <li><a href="tel:+79269232929">+7 (926) 923-29-29</a></li>
          <li><a href="https://t.me/PetroAlekseev">@PetroAlekseev</a></li>
          <li><a href="mailto:a50petro@yandex.ru">a50petro@yandex.ru</a></li>
          <li><a href="https://t.me/Alekseev_Petr_consult" data-goal="click_telegram_channel">Канал</a></li>
        </ul>
      </div>
    </div>
    <div class="wrap legal">
      <p><a href="/privacy.html">Политика конфиденциальности</a> · <a href="/consent.html">Согласие на обработку данных</a> · © <span data-year>2026</span> Пётр Алексеев</p>
      <p>Самозанятый Алексеев Пётр, ИНН 505311612168 · Москва</p>
    </div>
  </footer>
  <script src="/assets/js/consent.js"></script>
<script type="text/javascript">
   (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
   m[i].l=1*new Date();
   for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
   k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
   (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
   ym(113335579, "init", { clickmap:true, trackLinks:true, accurateTrackBounce:true, webvisor:true });
</script>
<noscript><div><img src="https://mc.yandex.ru/watch/113335579" style="position:absolute; left:-9999px;" alt="" /></div></noscript>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-14HYCZP7RD"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-14HYCZP7RD');
</script>
  <script src="/assets/js/main.js"></script>
  <script src="/assets/js/goals.js"></script>
  <script src="/assets/js/views.js" defer></script>
</body>
</html>

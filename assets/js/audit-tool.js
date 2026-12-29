(function () {
  "use strict";

  var STORAGE_KEY = "pa_express_audit_v1";
  var TOTAL = 20;
  var MAX_PER_ITEM = 2;
  var MAX_SCORE = TOTAL * MAX_PER_ITEM;

  var BLOCKS = [
    {
      id: "floor",
      title: "Зал, полки и покупательский опыт",
      items: [
        {
          text: "У каждого товара на полке есть ценник, и цена совпадает с кассой",
          tip: "На этой неделе пройдите 20 случайных позиций с полки и сверьте с кассой; расхождения исправьте в учёте в тот же день.",
        },
        {
          text: "Выкладка по категориям понятна покупателю без подсказок персонала",
          tip: "Зафиксируйте схему полки для хлеба, молока и напитков на одной странице и повесьте её в подсобке.",
        },
        {
          text: "Вход, проходы и прикассовая зона чистые в любой час работы",
          tip: "Добавьте в чек-лист открытия три точки уборки с ответственным и временем проверки до 11:00 и после 18:00.",
        },
        {
          text: "Ходовые позиции не «проваливаются» в пустые места к вечеру пятницы",
          tip: "Составьте список из 15 SKU с ежедневным минимумом на полке и проверяйте его в конце смены.",
        },
        {
          text: "Входная зона и витрина привлекают взгляд, мусор и посторонние предметы убраны",
          tip: "Назначьте ответственного за входную зону на каждую смену и сфотографируйте эталон «как должно быть».",
        },
      ],
    },
    {
      id: "staff",
      title: "Персонал и смены",
      items: [
        {
          text: "График смен составлен под часы пик, а не «как получилось»",
          tip: "Сравните почасовую выручку за прошлую неделю с графиком и переставьте сильнейшего продавца на пиковые два часа.",
        },
        {
          text: "Есть письменный стандарт открытия и закрытия смены, им пользуются",
          tip: "Распечатайте чек-лист на одну страницу и требуйте подпись старшего продавца при закрытии три дня подряд.",
        },
        {
          text: "Типовые вопросы смены решаются без звонка собственнику",
          tip: "Соберите десять частых ситуаций (возврат, нет сдачи, поломка) в памятку на кассе с готовыми действиями.",
        },
        {
          text: "Кассу сверяют по окончании смены, расхождения фиксируют и разбирают",
          tip: "Введите журнал расхождений: сумма, смена, причина; раз в неделю смотрите повторяющиеся имена.",
        },
        {
          text: "Новичок в первый день получает понятную инструкцию, а не «постой и смотри»",
          tip: "Подготовьте пакет «День 1»: касса, зал, подсобка, к кому идти с вопросом — и выдайте до выхода на линию.",
        },
      ],
    },
    {
      id: "stock",
      title: "Товар, запасы и списания",
      items: [
        {
          text: "Инвентаризация идёт по графику, а не когда «освободится время»",
          tip: "Поставьте в календарь дату следующей инвентаризации по ходовым категориям и заранее забронируйте людей.",
        },
        {
          text: "Списания и просрочку считают в процентах от выручки и сравнивают с нормой",
          tip: "Посчитайте списания за месяц в % от выручки и согласуйте с командой целевой потолок на следующий месяц.",
        },
        {
          text: "Неликвид виден в отчёте, по нему принимают решение не реже раза в месяц",
          tip: "Выгрузите позиции без продаж 30+ дней и назначьте уценку или возврат поставщику на этой неделе.",
        },
        {
          text: "Заказ ходовых позиций делают по остаткам и продажам, а не «на глаз»",
          tip: "Включите в заказ минимум и максимум по каждой ходовой позиции и проверьте один заказ вручную перед отправкой.",
        },
        {
          text: "Приёмку ведут по накладной: количество, цена, срок годности",
          tip: "Запретите подпись накладной без сверки трёх строк по каждой позиции; расхождения — в акт в день поставки.",
        },
      ],
    },
    {
      id: "money",
      title: "Деньги, учёт и управление",
      items: [
        {
          text: "ОПиУ или ДДС собраны минимум за последние 3 месяца в одном месте",
          tip: "Сведите выручку, закуп, ФОТ и аренду по месяцам в одну таблицу — хотя бы в Excel, но без дыр.",
        },
        {
          text: "Собственник знает точку безубыточности магазина в рублях в день",
          tip: "Посчитайте постоянные расходы в день и сравните со средней дневной выручкой; цифру зафиксируйте на стене у себя.",
        },
        {
          text: "Ключевые показатели сравнивают неделя к неделе, а не «в целом нормально»",
          tip: "Каждый понедельник смотрите выручку, средний чек и списания в % к прошлой неделе — три числа, не больше.",
        },
        {
          text: "Условия поставщиков (отсрочка, бонусы, возврат) известны и используются осознанно",
          tip: "Составьте таблицу топ-10 поставщиков с отсрочкой и датой следующего пересмотра условий.",
        },
        {
          text: "Точка держит выручку и дисциплину без ежедневного ручного присутствия собственника",
          tip: "Уезжайте на два полных дня и заранее назначьте, кто принимает решения по кассе, заказу и конфликтам.",
        },
      ],
    },
  ];

  function flatItems() {
    var list = [];
    BLOCKS.forEach(function (block, bi) {
      block.items.forEach(function (item, ii) {
        list.push({
          blockIndex: bi,
          blockId: block.id,
          blockTitle: block.title,
          itemIndex: ii,
          text: item.text,
          tip: item.tip,
          globalIndex: list.length,
        });
      });
    });
    return list;
  }

  var ITEMS = flatItems();

  function loadAnswers() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Array(TOTAL).fill(null);
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length !== TOTAL) return new Array(TOTAL).fill(null);
      return arr.map(function (v) {
        if (v === 0 || v === 1 || v === 2) return v;
        return null;
      });
    } catch (_) {
      return new Array(TOTAL).fill(null);
    }
  }

  function saveAnswers(answers) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    } catch (_) {}
  }

  function countAnswered(answers) {
    return answers.filter(function (v) {
      return v !== null && v !== undefined;
    }).length;
  }

  function totalScore(answers) {
    return answers.reduce(function (sum, v) {
      return sum + (typeof v === "number" ? v : 0);
    }, 0);
  }

  function blockSlice(answers, blockIndex) {
    var start = blockIndex * 5;
    return answers.slice(start, start + 5);
  }

  function blockScore(answers, blockIndex) {
    return blockSlice(answers, blockIndex).reduce(function (sum, v) {
      return sum + (typeof v === "number" ? v : 0);
    }, 0);
  }

  function countAnsweredInBlock(answers, blockIndex) {
    return blockSlice(answers, blockIndex).filter(function (v) {
      return v !== null && v !== undefined;
    }).length;
  }

  function blockPercent(answers, blockIndex) {
    var answered = countAnsweredInBlock(answers, blockIndex);
    if (!answered) return null;
    var max = answered * MAX_PER_ITEM;
    return Math.round((blockScore(answers, blockIndex) / max) * 100);
  }

  function percentScore(answers) {
    var answered = countAnswered(answers);
    if (!answered) return 0;
    var max = answered * MAX_PER_ITEM;
    return Math.round((totalScore(answers) / max) * 100);
  }

  function statusForPercent(pct) {
    if (pct >= 75) return "Крепкая база: есть точечные резервы";
    if (pct >= 50) return "Держится на собственнике: нужна система";
    return "Критическая зона: деньги утекают в операционке";
  }

  function blockSummaryLine(answers, blockIndex, block) {
    var answered = countAnsweredInBlock(answers, blockIndex);
    if (!answered) {
      return "• " + block.title + ": не пройден";
    }
    var bp = blockPercent(answers, blockIndex);
    var sc = blockScore(answers, blockIndex);
    if (answered === 5) {
      return "• " + block.title + ": " + bp + "% (" + sc + "/10)";
    }
    return "• " + block.title + ": " + bp + "% (по " + answered + " из 5 пунктов)";
  }

  function buildSummaryText(answers) {
    var answered = countAnswered(answers);
    var complete = answered === TOTAL;
    var pct = percentScore(answers);
    var lines = ["Экспресс-аудит розничного магазина — petr-alekseev.ru"];
    if (complete) {
      lines.push("Итог: " + pct + " из 100 — " + statusForPercent(pct));
    } else {
      lines.push(
        "Предварительно, " + answered + " из " + TOTAL + ": " + pct + " из 100 (только по отвеченным)"
      );
    }
    lines.push("", "Блоки:");
    BLOCKS.forEach(function (block, i) {
      lines.push(blockSummaryLine(answers, i, block));
    });
    var holes = collectHoles(answers);
    if (holes.length) {
      lines.push("", "Главные дыры:");
      holes.forEach(function (h) {
        lines.push(
          "- [" + (h.value === 0 ? "Нет" : "Частично") + "] " + h.text + " — " + h.tip
        );
      });
    }
    lines.push("", "Обсудить: https://t.me/PetroAlekseev");
    return lines.join("\n");
  }

  function collectHoles(answers) {
    var holes = [];
    ITEMS.forEach(function (item, i) {
      var v = answers[i];
      if (v === 0 || v === 1) {
        holes.push({
          value: v,
          text: item.text,
          tip: item.tip,
          blockTitle: item.blockTitle,
        });
      }
    });
    holes.sort(function (a, b) {
      return a.value - b.value;
    });
    return holes;
  }

  function init() {
    var root = document.getElementById("express-audit");
    if (!root) return;

    var answers = loadAnswers();
    var goalSent = false;

    var progressText = root.querySelector("[data-audit-progress]");
    var progressFill = root.querySelector("[data-audit-progress-fill]");
    var resultsEl = root.querySelector("[data-audit-results]");
    var scoreEl = root.querySelector("[data-audit-score]");
    var statusEl = root.querySelector("[data-audit-status]");
    var hintEl = root.querySelector("[data-audit-hint]");
    var blocksEl = root.querySelector("[data-audit-blocks]");
    var holesEl = root.querySelector("[data-audit-holes]");
    var holesList = root.querySelector("[data-audit-holes-list]");
    var copyBtn = root.querySelector("[data-audit-copy]");
    var copiedEl = root.querySelector("[data-audit-copied]");
    var resetBtn = root.querySelector("[data-audit-reset]");

    function trackStart() {
      if (goalSent) return;
      goalSent = true;
      try {
        if (typeof window.petrTrackConversion === "function") {
          window.petrTrackConversion("checklist_start");
        } else if (typeof ym === "function") {
          ym(113335579, "reachGoal", "checklist_start");
        }
      } catch (_) {}
    }

    function renderResults() {
      var answered = countAnswered(answers);
      var pct = percentScore(answers);
      var complete = answered === TOTAL;

      if (answered >= 5) {
        resultsEl.classList.add("is-active");
        scoreEl.innerHTML = pct + " <span>из 100</span>";
        if (complete) {
          statusEl.textContent = statusForPercent(pct);
          hintEl.textContent = "Все 20 пунктов отвечены — ниже приоритеты на неделю.";
        } else {
          statusEl.textContent = "Предварительно: пройдено " + answered + " из " + TOTAL;
          hintEl.textContent =
            "Балл посчитан только по отвеченным пунктам. Вердикт появится после всех 20 ответов.";
        }

        blocksEl.innerHTML = "";
        BLOCKS.forEach(function (block, i) {
          var bp = blockPercent(answers, i);
          var wrap = document.createElement("div");
          wrap.className = "express-audit-results__block";
          var label = document.createElement("div");
          label.className = "express-audit-results__block-label";
          var right = bp === null ? "не пройден" : bp + "%";
          label.innerHTML = "<span>" + block.title + "</span><span>" + right + "</span>";
          var bar = document.createElement("div");
          bar.className = "express-audit-results__block-bar";
          var fill = document.createElement("span");
          if (bp === null) {
            fill.className = "express-audit-results__block-fill is-empty";
            fill.style.width = "0%";
          } else {
            fill.className = "express-audit-results__block-fill" + (bp < 50 ? " is-weak" : "");
            fill.style.width = bp + "%";
          }
          bar.appendChild(fill);
          wrap.appendChild(label);
          wrap.appendChild(bar);
          blocksEl.appendChild(wrap);
        });

        var holes = collectHoles(answers);
        if (holes.length) {
          holesEl.hidden = false;
          holesList.innerHTML = "";
          holes.forEach(function (h) {
            var li = document.createElement("li");
            var tag = h.value === 0 ? "Нет" : "Частично";
            li.innerHTML =
              '<span class="tag">' +
              tag +
              "</span>" +
              h.text +
              "<br><small>" +
              h.tip +
              "</small>";
            holesList.appendChild(li);
          });
        } else {
          holesEl.hidden = true;
        }
      } else {
        resultsEl.classList.remove("is-active");
        scoreEl.textContent = "—";
        statusEl.textContent = "Ответьте минимум на 5 пунктов";
        hintEl.textContent = "Итог и слабые места появятся по мере прохождения.";
        blocksEl.innerHTML = "";
        holesEl.hidden = true;
      }

      resultsEl.classList.toggle("is-complete", complete);
    }

    function notifyChange() {
      document.dispatchEvent(new CustomEvent("petr:express_audit_change"));
    }

    function renderProgress() {
      var answered = countAnswered(answers);
      progressText.textContent = "Отвечено " + answered + " из " + TOTAL;
      progressFill.style.width = Math.round((answered / TOTAL) * 100) + "%";
      renderResults();
    }

    function setAnswer(index, value, btn) {
      answers[index] = value;
      saveAnswers(answers);
      trackStart();
      var group = root.querySelector('[data-audit-item="' + index + '"]');
      if (group) {
        var buttons = group.querySelectorAll(".express-audit__opt");
        buttons.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
      }
      renderProgress();
      notifyChange();
    }

    BLOCKS.forEach(function (block, bi) {
      var section = document.createElement("section");
      section.className = "express-audit__block";
      section.setAttribute("aria-labelledby", "audit-block-" + block.id);
      var h2 = document.createElement("h2");
      h2.className = "express-audit__block-title";
      h2.id = "audit-block-" + block.id;
      h2.textContent = block.title;
      section.appendChild(h2);

      block.items.forEach(function (item, ii) {
        var globalIndex = bi * 5 + ii;
        var article = document.createElement("div");
        article.className = "express-audit__item";
        article.setAttribute("data-audit-item", String(globalIndex));

        var p = document.createElement("p");
        p.className = "express-audit__q";
        p.textContent = globalIndex + 1 + ". " + item.text;
        article.appendChild(p);

        var opts = document.createElement("div");
        opts.className = "express-audit__opts";
        opts.setAttribute("role", "group");
        opts.setAttribute("aria-label", "Оценка пункта " + (globalIndex + 1));

        [
          { label: "Да", value: 2, mod: "yes" },
          { label: "Частично", value: 1, mod: "" },
          { label: "Нет", value: 0, mod: "no" },
        ].forEach(function (opt) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className =
            "express-audit__opt" + (opt.mod ? " express-audit__opt--" + opt.mod : "");
          btn.textContent = opt.label;
          btn.setAttribute("aria-pressed", answers[globalIndex] === opt.value ? "true" : "false");
          btn.addEventListener("click", function () {
            setAnswer(globalIndex, opt.value, btn);
          });
          opts.appendChild(btn);
        });

        article.appendChild(opts);
        section.appendChild(article);
      });

      root.querySelector("[data-audit-questions]").appendChild(section);
    });

    resetBtn.addEventListener("click", function () {
      if (!window.confirm("Сбросить все ответы экспресс-аудита?")) return;
      answers = new Array(TOTAL).fill(null);
      saveAnswers(answers);
      root.querySelectorAll(".express-audit__opt").forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      renderProgress();
      notifyChange();
    });

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (countAnswered(answers) < 5) return;
        var text = buildSummaryText(answers);
        function showCopied() {
          copiedEl.classList.add("is-visible");
          window.setTimeout(function () {
            copiedEl.classList.remove("is-visible");
          }, 2200);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(showCopied).catch(function () {
            fallbackCopy(text);
            showCopied();
          });
        } else {
          fallbackCopy(text);
          showCopied();
        }
      });
    }

    function fallbackCopy(text) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch (_) {}
      document.body.removeChild(ta);
    }

    renderProgress();

    window.petrExpressAudit = {
      getAnswers: function () {
        return answers.slice();
      },
      getAnsweredCount: function () {
        return countAnswered(answers);
      },
      getPercent: function () {
        return percentScore(answers);
      },
      isComplete: function () {
        return countAnswered(answers) === TOTAL;
      },
      getStatusText: function () {
        return countAnswered(answers) === TOTAL ? statusForPercent(percentScore(answers)) : "";
      },
      getWeakBlockTitles: function () {
        var weak = [];
        BLOCKS.forEach(function (block, i) {
          var bp = blockPercent(answers, i);
          if (bp !== null && bp < 50) weak.push(block.title);
        });
        return weak;
      },
      buildSummaryText: function () {
        return buildSummaryText(answers);
      },
    };

    notifyChange();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
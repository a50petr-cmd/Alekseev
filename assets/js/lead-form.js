(function () {
  var STUB = false;
  var ENDPOINT = "/api/lead.php";

  var MSG = {
    phoneInvalid: "Введите телефон полностью: +7 (___) ___-__-__",
    emailInvalid: "Проверьте почту, например name@mail.ru",
    telegramInvalid: "Введите ник Telegram, например @username",
    nameEmpty: "Укажите имя",
    contactEmpty: "Укажите хотя бы один способ связи: телефон, Telegram или почта",
    consentEmpty: "Нужно согласие на обработку данных",
  };

  function digitsOnly(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function normalizePhoneDigits(raw) {
    var d = digitsOnly(raw);
    if (!d) return "";
    if (d.length >= 11) {
      return "7" + d.slice(-10);
    }
    if (d.charAt(0) === "8") d = "7" + d.slice(1);
    if (d.charAt(0) !== "7") d = "7" + d;
    return d.slice(0, 11);
  }

  function formatPhoneFromDigits(d) {
    if (!d) return "";
    var rest = d.charAt(0) === "7" ? d.slice(1) : d;
    var out = "+7";
    if (!rest.length) return out;
    out += " (" + rest.slice(0, Math.min(3, rest.length));
    if (rest.length < 3) return out;
    out += ")";
    if (rest.length === 3) return out;
    out += " " + rest.slice(3, Math.min(6, rest.length));
    if (rest.length <= 6) return out;
    out += "-" + rest.slice(6, Math.min(8, rest.length));
    if (rest.length <= 8) return out;
    out += "-" + rest.slice(8, Math.min(10, rest.length));
    return out;
  }

  function formatPhoneInput(raw) {
    return formatPhoneFromDigits(normalizePhoneDigits(raw));
  }

  function isValidPhone(raw) {
    var d = normalizePhoneDigits(raw);
    return d.length === 11 && d.charAt(0) === "7";
  }

  function isValidEmail(raw) {
    var v = String(raw || "").trim();
    if (!v) return false;
    if (/\s/.test(v)) return false;
    var parts = v.split("@");
    if (parts.length !== 2) return false;
    var local = parts[0];
    var domain = parts[1];
    if (!local || !domain) return false;
    if (domain.indexOf(".") === -1) return false;
    if (domain.charAt(0) === "." || domain.charAt(domain.length - 1) === ".") return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function extractTelegramUsername(raw) {
    var v = String(raw || "").trim();
    if (!v) return "";
    v = v.replace(/^https?:\/\//i, "");
    v = v.replace(/^t\.me\//i, "");
    v = v.replace(/^@/, "");
    return v;
  }

  function isValidTelegram(raw) {
    var v = String(raw || "").trim();
    if (!v) return false;
    var user = extractTelegramUsername(v);
    return /^[A-Za-z0-9_]{5,32}$/.test(user);
  }

  function isChecklistLandingPage() {
    return /chek-list-magazina\.html$/i.test(location.pathname || "");
  }

  function checklistCheckedCount() {
    try {
      var raw = localStorage.getItem("pa_checklist_v1");
      if (!raw) return 0;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return 0;
      return arr.filter(function (v) {
        return v === 1 || v === true;
      }).length;
    } catch (_) {
      return 0;
    }
  }

  function buildDiagnosticsPayload() {
    if (!isChecklistLandingPage()) return "";
    var lines = [];
    var audit = window.petrExpressAudit;
    if (audit && typeof audit.getAnsweredCount === "function" && audit.getAnsweredCount() > 0) {
      var n = audit.getAnsweredCount();
      var pct = audit.getPercent();
      if (audit.isComplete()) {
        lines.push(
          "Экспресс-аудит: " + pct + "/100 — " + (audit.getStatusText() || "")
        );
      } else {
        lines.push("Экспресс-аудит (предварительно, " + n + "/20): " + pct + "/100");
      }
      var weak = audit.getWeakBlockTitles();
      if (weak && weak.length) {
        lines.push("Слабые блоки: " + weak.join("; "));
      }
    }
    var cl = checklistCheckedCount();
    if (cl > 0) {
      lines.push("Чек-лист: отмечено " + cl + " из 30");
    }
    return lines.join("\n").slice(0, 2000);
  }

  function buildTaskPrefillText() {
    var diag = buildDiagnosticsPayload();
    if (!diag) return "";
    return (
      "Результаты на странице чек-листа (можно дополнить своими словами):\n\n" + diag
    );
  }

  function ensureFieldChrome(input) {
    var id = input.getAttribute("id");
    if (!id) {
      id = "lead-" + (input.getAttribute("name") || "field") + "-" + Math.random().toString(36).slice(2, 8);
      input.setAttribute("id", id);
    }
    var errId = id + "-error";
    var err = document.getElementById(errId);
    if (!err) {
      err = document.createElement("span");
      err.className = "field-error";
      err.id = errId;
      err.hidden = true;
      err.setAttribute("role", "alert");
      if (input.type === "checkbox" && input.parentElement) {
        input.parentElement.appendChild(err);
      } else {
        input.insertAdjacentElement("afterend", err);
      }
    }
    var described = input.getAttribute("aria-describedby") || "";
    if ((" " + described + " ").indexOf(" " + errId + " ") === -1) {
      input.setAttribute("aria-describedby", (described + " " + errId).trim());
    }
    return err;
  }

  function setFieldError(input, message) {
    var err = ensureFieldChrome(input);
    if (message) {
      err.textContent = message;
      err.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.classList.add("is-invalid");
    } else {
      err.textContent = "";
      err.hidden = true;
      input.setAttribute("aria-invalid", "false");
      input.classList.remove("is-invalid");
    }
  }

  function ensureContactHint(form) {
    var hint = form.querySelector("[data-lead-contact-hint-error]");
    if (!hint) {
      hint = document.createElement("p");
      hint.className = "field-error lead-form-contact-error";
      hint.setAttribute("data-lead-contact-hint-error", "");
      hint.setAttribute("role", "alert");
      hint.hidden = true;
      var anchor = form.querySelector('[name="telegram"]');
      if (anchor && anchor.parentElement) {
        anchor.parentElement.insertAdjacentElement("afterend", hint);
      } else {
        form.insertBefore(hint, form.querySelector("[type=submit]"));
      }
    }
    return hint;
  }

  function setContactGroupError(form, message) {
    var hint = ensureContactHint(form);
    if (message) {
      hint.textContent = message;
      hint.hidden = false;
    } else {
      hint.textContent = "";
      hint.hidden = true;
    }
  }

  function validateName(input) {
    var v = String(input.value || "").trim();
    if (!v) {
      setFieldError(input, MSG.nameEmpty);
      return false;
    }
    setFieldError(input, "");
    return true;
  }

  function validatePhoneOptional(input) {
    if (!input) return true;
    var v = String(input.value || "").trim();
    if (!v) {
      setFieldError(input, "");
      return true;
    }
    if (!isValidPhone(v)) {
      setFieldError(input, MSG.phoneInvalid);
      return false;
    }
    setFieldError(input, "");
    return true;
  }

  function validateEmailOptional(input) {
    if (!input) return true;
    var v = String(input.value || "").trim();
    if (!v) {
      setFieldError(input, "");
      return true;
    }
    if (!isValidEmail(v)) {
      setFieldError(input, MSG.emailInvalid);
      return false;
    }
    setFieldError(input, "");
    return true;
  }

  function validateTelegramOptional(input) {
    if (!input) return true;
    var v = String(input.value || "").trim();
    if (!v) {
      setFieldError(input, "");
      return true;
    }
    if (!isValidTelegram(v)) {
      setFieldError(input, MSG.telegramInvalid);
      return false;
    }
    setFieldError(input, "");
    return true;
  }

  function hasAnyContact(phoneInput, emailInput, telegramInput) {
    if (phoneInput && isValidPhone(phoneInput.value)) return true;
    if (emailInput && isValidEmail(emailInput.value)) return true;
    if (telegramInput && isValidTelegram(telegramInput.value)) return true;
    return false;
  }

  function validateContactGroup(form, phoneInput, emailInput, telegramInput) {
    var phoneOk = validatePhoneOptional(phoneInput);
    var emailOk = validateEmailOptional(emailInput);
    var telegramOk = validateTelegramOptional(telegramInput);
    if (!phoneOk || !emailOk || !telegramOk) {
      setContactGroupError(form, "");
      return false;
    }
    if (!hasAnyContact(phoneInput, emailInput, telegramInput)) {
      setContactGroupError(form, MSG.contactEmpty);
      return false;
    }
    setContactGroupError(form, "");
    return true;
  }

  function validateTaskOptional(input) {
    if (!input) return true;
    setFieldError(input, "");
    return true;
  }

  function validateConsent(input) {
    if (!input.checked) {
      setFieldError(input, MSG.consentEmpty);
      return false;
    }
    setFieldError(input, "");
    return true;
  }

  function bindPhoneMask(input) {
    function applyMask() {
      var digits = digitsOnly(input.value);
      if (digits.length >= 11) {
        var formatted = formatPhoneFromDigits(normalizePhoneDigits(digits));
        if (formatted !== input.value) {
          input.value = formatted;
          try {
            var pos = formatted.length;
            input.setSelectionRange(pos, pos);
          } catch (_) {}
        }
        return;
      }
      var before = input.value;
      var formatted = formatPhoneInput(before);
      if (formatted === before) return;
      input.value = formatted;
      try {
        var pos = formatted.length;
        input.setSelectionRange(pos, pos);
      } catch (_) {}
    }

    function isPhonePrefix(v) {
      v = String(v || "").trim();
      return !v || v === "+7" || v === "+7 (" || v === "+7()" || v === "+7 (";
    }

    input.addEventListener("input", applyMask);
    input.addEventListener("paste", function (event) {
      event.preventDefault();
      var text = "";
      try {
        text = (event.clipboardData || window.clipboardData).getData("text") || "";
      } catch (_) {}
      input.value = formatPhoneInput(text);
      try {
        var pos = input.value.length;
        input.setSelectionRange(pos, pos);
      } catch (_) {}
    });
    input.addEventListener("focus", function () {
      if (isPhonePrefix(input.value)) {
        input.value = "+7 (";
        try {
          input.setSelectionRange(input.value.length, input.value.length);
        } catch (_) {}
      }
    });
    input.addEventListener("blur", function () {
      var v = String(input.value || "").trim();
      if (isPhonePrefix(v)) {
        input.value = "";
      } else if (v) {
        input.value = formatPhoneInput(v);
      }
      validatePhoneOptional(input);
    });
  }

  function fetchFormToken(formState) {
    return fetch("/api/form-token.php", { cache: "no-store" })
      .then(function (response) {
        return response.json().catch(function () {
          return null;
        });
      })
      .then(function (json) {
        var t = json && json.t ? String(json.t) : "";
        formState.token = t;
        return t;
      })
      .catch(function () {
        formState.token = "";
        return "";
      });
  }

  function ensureDiagnosticsField(form) {
    var el = form.querySelector('[name="diagnostics"]');
    if (!el) {
      el = document.createElement("input");
      el.type = "hidden";
      el.name = "diagnostics";
      form.appendChild(el);
    }
    return el;
  }

  function applyTaskPrefill(taskInput) {
    if (!taskInput || taskInput.dataset.userEdited === "1") return;
    var prefill = buildTaskPrefillText();
    if (prefill) {
      taskInput.value = prefill;
      taskInput.dataset.prefilled = "1";
    } else if (taskInput.dataset.prefilled === "1") {
      taskInput.value = "";
      delete taskInput.dataset.prefilled;
    }
  }

  function syncChecklistLeadExtras(form, taskInput) {
    if (!isChecklistLandingPage()) return;
    var diagField = ensureDiagnosticsField(form);
    diagField.value = buildDiagnosticsPayload();
    applyTaskPrefill(taskInput);
  }

  document.querySelectorAll("[data-lead-form]").forEach(function (form) {
    var started = Date.now();
    var formState = { token: "" };
    var status = form.querySelector("[data-lead-status]");
    var submit = form.querySelector("[type=submit]");
    var nameInput = form.querySelector('[name="name"]');
    var phoneInput = form.querySelector('[name="phone"]');
    var emailInput = form.querySelector('[name="email"]');
    var telegramInput = form.querySelector('[name="telegram"]');
    var taskInput = form.querySelector('[name="task"]');
    var consentInput = form.querySelector('[name="consent"]');

    [nameInput, phoneInput, emailInput, telegramInput, taskInput, consentInput].forEach(function (el) {
      if (el) ensureFieldChrome(el);
    });

    if (phoneInput) bindPhoneMask(phoneInput);

    if (taskInput) {
      taskInput.addEventListener("input", function (event) {
        if (event && event.isTrusted === false) return;
        taskInput.dataset.userEdited = "1";
        delete taskInput.dataset.prefilled;
      });
    }

    function refreshDiagnostics() {
      syncChecklistLeadExtras(form, taskInput);
    }
    refreshDiagnostics();
    document.addEventListener("petr:express_audit_change", refreshDiagnostics);
    document.addEventListener("petr:checklist_change", refreshDiagnostics);

    var tokenRequested = false;
    function ensureFormToken() {
      if (tokenRequested) return;
      tokenRequested = true;
      fetchFormToken(formState);
    }
    form.addEventListener("focusin", ensureFormToken, true);
    setTimeout(ensureFormToken, 0);

    if (nameInput) nameInput.addEventListener("blur", function () { validateName(nameInput); });
    if (emailInput) emailInput.addEventListener("blur", function () { validateEmailOptional(emailInput); });
    if (telegramInput) telegramInput.addEventListener("blur", function () { validateTelegramOptional(telegramInput); });
    if (consentInput) {
      consentInput.addEventListener("change", function () { validateConsent(consentInput); });
      consentInput.addEventListener("blur", function () { validateConsent(consentInput); });
    }

    function validateAll() {
      var ok = true;
      var firstInvalid = null;
      function run(fn) {
        if (!fn()) {
          ok = false;
          if (!firstInvalid) {
            if (phoneInput && phoneInput.getAttribute("aria-invalid") === "true") firstInvalid = phoneInput;
            else if (emailInput && emailInput.getAttribute("aria-invalid") === "true") firstInvalid = emailInput;
            else if (telegramInput && telegramInput.getAttribute("aria-invalid") === "true") firstInvalid = telegramInput;
            else if (nameInput && nameInput.getAttribute("aria-invalid") === "true") firstInvalid = nameInput;
            else if (consentInput && consentInput.getAttribute("aria-invalid") === "true") firstInvalid = consentInput;
          }
        }
      }
      run(function () { return validateName(nameInput); });
      run(function () { return validateContactGroup(form, phoneInput, emailInput, telegramInput); });
      run(function () { return validateTaskOptional(taskInput); });
      run(function () { return validateConsent(consentInput); });
      if (!ok && !firstInvalid) {
        var hint = form.querySelector("[data-lead-contact-hint-error]");
        if (hint && !hint.hidden && phoneInput) firstInvalid = phoneInput;
      }
      return { ok: ok, firstInvalid: firstInvalid };
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var honeypot = form.querySelector('[name="website"]');
      if (honeypot && String(honeypot.value || "").trim() !== "") {
        form.reset();
        started = Date.now();
        if (status) {
          status.hidden = false;
          status.textContent = "Заявка отправлена. Отвечу в ближайшее время.";
          status.className = "lead-status is-ok";
        }
        return;
      }

      syncChecklistLeadExtras(form, taskInput);

      var check = validateAll();
      if (!check.ok) {
        if (status) {
          status.hidden = false;
          status.textContent = "Проверьте поля формы.";
          status.className = "lead-status is-err";
        }
        if (check.firstInvalid && typeof check.firstInvalid.focus === "function") {
          check.firstInvalid.focus();
        }
        return;
      }

      if (status) {
        status.hidden = false;
        status.textContent = "Отправляем…";
        status.className = "lead-status";
      }

      var data = new URLSearchParams();
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.disabled) return;
        if (el.type === "checkbox" || el.type === "radio") {
          if (el.checked) data.append(el.name, el.value || "on");
          return;
        }
        if (el.tagName === "BUTTON") return;
        data.append(el.name, el.value);
      });
      var elapsed = (Date.now() - started) / 1000;
      data.set("_elapsed", String(elapsed));
      data.set("_t", formState.token || "");
      if (phoneInput) data.set("phone", formatPhoneInput(phoneInput.value));
      if (telegramInput) {
        var tg = String(telegramInput.value || "").trim();
        if (tg) {
          var user = extractTelegramUsername(tg);
          data.set("telegram", "@" + user);
        } else {
          data.set("telegram", "");
        }
      }

      function formLocationForPage() {
        var path = (location.pathname || "").toLowerCase();
        return path.indexOf("operations-director") !== -1
          ? "operations_director"
          : path.indexOf("audit-biznes-processov") !== -1
            ? "audit"
            : path.indexOf("chek-list-magazina") !== -1
              ? "checklist"
              : "home";
      }

      function showSuccess(opts) {
        var track = !(opts && opts.track === false);
        if (track) {
          document.dispatchEvent(
            new CustomEvent("petr:form_submit", { detail: { form_location: formLocationForPage() } })
          );
        }
        form.reset();
        started = Date.now();
        fetchFormToken(formState);
        [nameInput, phoneInput, emailInput, telegramInput, taskInput, consentInput].forEach(function (el) {
          if (el) setFieldError(el, "");
        });
        setContactGroupError(form, "");
        if (taskInput) {
          delete taskInput.dataset.userEdited;
          delete taskInput.dataset.prefilled;
        }
        refreshDiagnostics();
        if (status) {
          status.hidden = false;
          status.textContent = "Заявка отправлена. Отвечу в ближайшее время.";
          status.className = "lead-status is-ok";
        }
      }

      function showError(serverErrors, opts) {
        if (serverErrors && typeof serverErrors === "object") {
          if (serverErrors.contact) setContactGroupError(form, serverErrors.contact);
          if (serverErrors.phone && phoneInput) setFieldError(phoneInput, serverErrors.phone);
          if (serverErrors.email && emailInput) setFieldError(emailInput, serverErrors.email);
          if (serverErrors.telegram && telegramInput) setFieldError(telegramInput, serverErrors.telegram);
          if (serverErrors.name && nameInput) setFieldError(nameInput, serverErrors.name);
          if (serverErrors.task && taskInput) setFieldError(taskInput, serverErrors.task);
          var order = [nameInput, phoneInput, emailInput, telegramInput, taskInput, consentInput];
          for (var i = 0; i < order.length; i++) {
            if (order[i] && order[i].getAttribute("aria-invalid") === "true") {
              order[i].focus();
              break;
            }
          }
        }
        if (status) {
          status.hidden = false;
          if (opts && opts.message) {
            status.textContent = opts.message;
          } else {
            status.innerHTML =
              'Не удалось отправить форму. Напишите напрямую: <a href="mailto:a50petro@yandex.ru">a50petro@yandex.ru</a>';
          }
          status.className = "lead-status is-err";
        }
      }

      if (STUB || form.dataset.stub === "1") {
        if (elapsed < 3) {
          showError();
          if (status) {
            status.textContent = "Подождите пару секунд и отправьте ещё раз.";
          }
          return;
        }
        showSuccess();
        return;
      }

      if (submit) submit.disabled = true;
      fetch(ENDPOINT, {
        method: "POST",
        body: data,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        },
      })
        .then(function (response) {
          return response.text().then(function (text) {
            var json = null;
            try {
              json = text ? JSON.parse(text) : null;
            } catch (_) {
              json = null;
            }
            return { ok: response.ok && json && json.ok, json: json, status: response.status };
          });
        })
        .then(function (result) {
          var payload = result.json || {};
          if (payload.ok && payload.suspect) {
            showSuccess({ track: false });
            return;
          }
          if (result.ok) {
            showSuccess();
            return;
          }
          if (result.status === 429 && payload.message) {
            showError(null, { message: payload.message });
            return;
          }
          showError(payload.errors);
        })
        .catch(function () {
          showError();
        })
        .finally(function () {
          if (submit) submit.disabled = false;
        });
    });
  });
})();
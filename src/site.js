// VeVit Software Studios: malé chování stránky (3D scény, kniha, menu, kopírování, formulář, zásady).
// Obsah stránky je statické HTML; skript přidává jen interakce.
import { initBook } from './book.js';

// 3D scény se načítají zvlášť, aby nezdržovaly text. Bez WebGL stránka funguje i bez nich.
(function () {
  var html = document.documentElement;
  function noIntro() { html.classList.remove('has-intro', 'in-intro'); }

  var book = document.querySelector('[data-book]');
  if (book) initBook(book);

  var hall = document.querySelector('[data-hall]');
  if (window.WebGL2RenderingContext) {
    if (html.classList.contains('has-intro')) {
      import('./intro.js').then(function (m) { m.initIntro(document.querySelector('[data-intro]')); }).catch(function (e) { console.warn(e); noIntro(); });
    }
    import('./hall.js').then(function (m) { m.initHall(hall); }).catch(function (e) { console.warn(e); });
  }
})();

(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Rok v patičce
  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Přepínač světlého/tmavého režimu (výchozí je nastavení systému, ruční volba se ukládá)
  var themeBtn = $('[data-theme-toggle]');
  if (themeBtn) {
    var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
    var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
    var mqDark = window.matchMedia('(prefers-color-scheme: dark)');
    var effective = function () {
      var t = document.documentElement.getAttribute('data-theme');
      return t === 'light' || t === 'dark' ? t : (mqDark.matches ? 'dark' : 'light');
    };
    var paint = function () {
      var dark = effective() === 'dark';
      var label = dark ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim';
      themeBtn.innerHTML = dark ? SUN : MOON;
      themeBtn.setAttribute('aria-label', label);
      themeBtn.setAttribute('title', label);
    };
    themeBtn.addEventListener('click', function () {
      var next = effective() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('vv-theme', next); } catch (e) { /* volba platí jen do zavření stránky */ }
      paint();
    });
    if (mqDark.addEventListener) mqDark.addEventListener('change', paint);
    paint();
  }

  // Mobilní menu
  var menuBtn = $('[data-menu]');
  var nav = $('#nav');
  if (menuBtn && nav) {
    var setMenu = function (open) {
      nav.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      var label = $('.menu-label', menuBtn);
      if (label) label.textContent = open ? 'Zavřít' : 'Menu';
    };
    menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    });
  }

  // Toast + kopírování kontaktů
  var toast = $('#toast');
  var toastTimer;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (err) { reject(err); }
      document.body.removeChild(ta);
    });
  }
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var value = btn.getAttribute('data-copy');
      copyText(value).then(
        function () { showToast('Zkopírováno: ' + value); },
        function () { showToast('Kopírování se nepodařilo'); }
      );
    });
  });

  // Zásady ochrany údajů (nativní dialog: focus trap a Escape zajišťuje prohlížeč)
  var privacy = $('#privacy');
  var lastTrigger = null;
  $$('[data-open-privacy]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!privacy) return;
      lastTrigger = b;
      if (typeof privacy.showModal === 'function') privacy.showModal(); else privacy.setAttribute('open', '');
    });
  });
  if (privacy) {
    privacy.addEventListener('click', function (e) {
      if (e.target === privacy || e.target.closest('[data-close-privacy]')) privacy.close();
    });
    privacy.addEventListener('close', function () { if (lastTrigger) lastTrigger.focus(); });
  }

  // Formulář poptávky: stejný požadavek na /api/contact jako dříve
  var form = $('#contact-form');
  var alertBox = $('#form-alert');
  var submit = $('#submit');
  function showAlert(type, msg) {
    if (!alertBox) return;
    alertBox.hidden = false;
    alertBox.setAttribute('data-type', type);
    alertBox.setAttribute('role', type === 'error' ? 'alert' : 'status');
    alertBox.textContent = msg;
  }
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (alertBox) alertBox.hidden = true;
      // Vlastní validace s viditelnou zprávou (nativní bubliny se špatně čtou čtečkami).
      var invalid = $$('input[required], textarea[required], select[required]', form).filter(function (f) {
        var bad = f.type === 'checkbox' ? !f.checked : !f.checkValidity();
        f.setAttribute('aria-invalid', bad ? 'true' : 'false');
        return bad;
      });
      if (invalid.length) {
        showAlert('error', 'Vyplňte prosím jméno, e-mail, zprávu a odsouhlaste zpracování údajů.');
        invalid[0].focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Odesílám…';
      var payload = {};
      new FormData(form).forEach(function (v, k) { payload[k] = v; });
      fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (r) { return { ok: res.ok, r: r }; }); })
        .then(function (o) {
          if (o.ok && o.r.success) {
            showAlert('success', o.r.message || 'Děkujeme! Vaše zpráva byla odeslána.');
            form.reset();
          } else {
            showAlert('error', o.r.message || 'Odeslání se nezdařilo. Zkuste to prosím později.');
          }
        })
        .catch(function () { showAlert('error', 'Nastala chyba při komunikaci se serverem. Zkuste to prosím později.'); })
        .then(function () { submit.disabled = false; submit.textContent = 'Odeslat poptávku'; });
    });
  }
})();

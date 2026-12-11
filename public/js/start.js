(function () {
  'use strict';
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* $75 consultation Payment Link, created in the Stripe Dashboard.
     Kept in sync with the same constant in index.html. */
  var CONSULT_LINK = 'https://buy.stripe.com/3cI8wP3wv0BGgtcdii1Jm03';
  $$('#consult-link-1, #consult-link-2').forEach(function (a) { a.href = CONSULT_LINK; });

  /* ---------- NAV: stuck state + mobile menu ---------- */
  var nav = $('#nav');
  var onScroll = function () { nav.classList.toggle('is-stuck', window.scrollY > 60); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var burger = $('#hamburger');
  var menu   = $('#mobile-menu');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { menu.removeAttribute('hidden'); }
    else { window.setTimeout(function () { if (!document.body.classList.contains('menu-open')) menu.setAttribute('hidden', ''); }, 220); }
  }
  burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
  $$('#mobile-menu a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); burger.focus(); }
  });

  /* ---------- SCROLL REVEALS (hero + contact panel only) ---------- */
  var reveals = $$('.reveal');
  function revealAll() { reveals.forEach(function (el) { el.classList.add('is-in'); }); }
  if (REDUCED || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    var revObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        obs.unobserve(en.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { revObs.observe(el); });
    window.setTimeout(function () { if (!document.querySelector('.reveal.is-in')) revealAll(); }, 1600);
  }

  /* ============================================================
     WIZARD
     ============================================================ */
  // Card-select values live in hidden form inputs (#hidden-<field>), not a
  // JS object — that's what makes them show up in the actual form
  // submission Netlify collects, alongside the plain text fields.
  var steps = $$('.wiz-step[data-step]');
  var pSteps = $$('.progress__step');
  var current = 0;
  var furthest = 0;
  var TOTAL = steps.length;

  var LABELS = {
    looking: 'Looking for', current: 'Website now', timeline: 'Timeline',
    budget: 'Budget', source: 'Found us via'
  };

  // Card groups: click selects (radio behavior within the same data-field), stores value.
  $$('.pick-card').forEach(function (card) {
    card.addEventListener('click', function () {
      var field = card.dataset.field;
      $$('.pick-card[data-field="' + field + '"]').forEach(function (c) { c.classList.remove('is-selected'); });
      card.classList.add('is-selected');
      var hidden = document.getElementById('hidden-' + field);
      if (hidden) hidden.value = card.dataset.value;
    });
  });

  function updateProgress() {
    var pct = TOTAL > 1 ? (current / (TOTAL - 1)) * 100 : 0;
    $('#progress-fill').style.width = pct + '%';
    pSteps.forEach(function (b, i) {
      b.classList.toggle('is-active', i === current);
      b.classList.toggle('is-done', i < current);
      b.disabled = i > furthest;
    });
  }

  function fieldVal(k) {
    var el = document.getElementById('hidden-' + k);
    return el ? el.value : '';
  }

  function renderSummary() {
    var rows = [];
    ['looking','current','timeline','budget'].forEach(function (k) {
      var v = fieldVal(k);
      if (v) rows.push('<div class="summary__row"><span class="summary__k">' + LABELS[k] + '</span><span class="summary__v">' + v.replace(/</g,'&lt;') + '</span></div>');
    });
    var biz = $('#f-biz').value.trim();
    if (biz) rows.push('<div class="summary__row"><span class="summary__k">Project</span><span class="summary__v">' + biz.replace(/</g,'&lt;') + '</span></div>');
    var loc = $('#f-location').value.trim();
    if (loc) rows.push('<div class="summary__row"><span class="summary__k">Location</span><span class="summary__v">' + loc.replace(/</g,'&lt;') + '</span></div>');
    var source = fieldVal('source');
    if (source) rows.push('<div class="summary__row"><span class="summary__k">' + LABELS.source + '</span><span class="summary__v">' + source.replace(/</g,'&lt;') + '</span></div>');
    $('#summary-rows').innerHTML = rows.length ? rows.join('') : '<div class="summary__row"><span class="summary__k">Nothing selected yet — that\'s fine, just fill in your name and email.</span></div>';
  }

  function goToStep(n) {
    current = n;
    if (n > furthest) furthest = n;
    steps.forEach(function (s) { s.classList.toggle('is-active', +s.dataset.step === n); });
    updateProgress();
    if (n === 4) renderSummary();
    var head = steps[n].querySelector('.wiz-step__head h2');
    if (head) head.focus({ preventScroll: true });
    var wiz = $('#wizard');
    var rect = wiz.getBoundingClientRect();
    if (rect.top < 0) wiz.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }

  $$('[data-next]').forEach(function (btn) { btn.addEventListener('click', function () { goToStep(Math.min(current + 1, TOTAL - 1)); }); });
  $$('[data-back]').forEach(function (btn) { btn.addEventListener('click', function () { goToStep(Math.max(current - 1, 0)); }); });
  pSteps.forEach(function (b) { b.addEventListener('click', function () { if (!b.disabled) goToStep(+b.dataset.step); }); });

  /* ---------- SUBMIT ----------
     Real Netlify Forms submission — POSTs directly to Netlify, which emails
     it straight to the inbox configured in the site's Notification
     settings. No mail client involved, nothing for the visitor to do after
     clicking Send. See the file header for the two one-time Netlify
     dashboard steps this requires (enable Forms, set the notification
     email) — this code can't do either of those itself. */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var nameInput  = $('#f-name');
  var emailInput = $('#f-email');
  var buildForm  = $('#build-form');
  var submitBtn  = $('#submit-btn');
  function setError(input, on) { input.closest('.field').classList.toggle('has-error', on); input.setAttribute('aria-invalid', String(on)); }
  nameInput.addEventListener('input',  function () { if (nameInput.value.trim()) setError(nameInput, false); });
  emailInput.addEventListener('input', function () { if (EMAIL_RE.test(emailInput.value.trim())) setError(emailInput, false); });

  var PAGE_LOADED_AT = Date.now();
  function val(id) { var el = document.getElementById(id); return el && el.value.trim() ? el.value.trim() : '—'; }

  function showResult(ok) {
    $('.progress').style.display = 'none';
    steps.forEach(function (s) { s.classList.remove('is-active'); });
    var successEl = $('#wiz-success');
    successEl.classList.toggle('is-error', !ok);
    successEl.classList.add('is-on');
    successEl.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }

  buildForm.addEventListener('submit', function (e) {
    // Always block the native POST/page-reload — this page controls what
    // happens next. Also guards against an Enter-key press on an earlier
    // step trying to submit before the user has reached the last one.
    e.preventDefault();
    if (current !== TOTAL - 1) return;

    var okName  = nameInput.value.trim().length > 0;
    var okEmail = EMAIL_RE.test(emailInput.value.trim());
    setError(nameInput, !okName);
    setError(emailInput, !okEmail);
    if (!okName)  { nameInput.focus();  return; }
    if (!okEmail) { emailInput.focus(); return; }

    // Spam guard: bots fill the hidden "bot-field" or submit within seconds of the page
    // loading. Show them the normal thank-you screen but don't send anything.
    var trap = document.getElementById('bot-field');
    if ((trap && trap.value) || Date.now() - PAGE_LOADED_AT < 4000) { showResult(true); return; }

    $('#hidden-subject').value = 'New build request — ' + val('f-name') + (val('f-biz') !== '—' ? ' (' + val('f-biz') + ')' : '');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(buildForm)).toString()
    }).then(function (res) {
      if (!res.ok) throw new Error('Netlify Forms responded ' + res.status);
      showResult(true);
    }).catch(function () {
      showResult(false);
    }).finally(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send It →';
    });
  });

  $('#wiz-reset').addEventListener('click', function () {
    $('#wiz-success').classList.remove('is-on', 'is-error');
    $('.progress').style.display = '';
    $$('.pick-card.is-selected').forEach(function (c) { c.classList.remove('is-selected'); });
    $$('.field.has-error').forEach(function (f) { f.classList.remove('has-error'); });
    ['f-biz','f-location','f-about','f-name','f-email','f-phone'].forEach(function (id) { $('#' + id).value = ''; });
    ['looking','current','timeline','budget','source'].forEach(function (k) {
      var el = document.getElementById('hidden-' + k);
      if (el) el.value = '';
    });
    furthest = 0;
    goToStep(0);
  });

  updateProgress();
})();

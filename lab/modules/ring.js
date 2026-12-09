/* Silence ring, the room (from C01): while the three minutes run, the lamp is lowered over the page and a pool of light stays on
   the silence. The line under the button says until when, and afterwards that it is complete, or that it was completed while
   the reader was away. The book's own timer, button and stillness are used. Nothing here ticks: each line is written once. */
(function () {
  'use strict';
  var H = document.documentElement, btn = document.getElementById('muraq-btn'), time = document.getElementById('muraq-time'); if (!btn || !time) return;
  var on = function () { return H.hasAttribute('data-mod-ring'); }, IDLE = time.textContent, sec = btn.closest('.muraqabah') || btn.parentNode, state = '', back = 0;
  function hhmm(t) { try { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function say(msg) { clearTimeout(back); time.textContent = msg; time.classList.add('lab-said'); if (state === 'run') pool(); }
  function quiet() { clearTimeout(back); time.textContent = IDLE; time.classList.remove('lab-said'); }
  // the status role is there before anything is said, so the first line is announced
  function roles() { if (on()) time.setAttribute('role', 'status'); else time.removeAttribute('role'); }
  // the pool is laid where the silence stands, and follows it if the page is moved (rarely: eyes are closed)
  var raf = 0;
  function pool() { raf = 0; var r = sec.getBoundingClientRect(), s = H.style;
    s.setProperty('--lab-pool-x', Math.round(r.left + r.width / 2) + 'px'); s.setProperty('--lab-pool-y', Math.round(r.top + r.height / 2) + 'px');
    s.setProperty('--lab-pool-w', Math.round(r.width / 2 + 28) + 'px'); s.setProperty('--lab-pool-h', Math.round(r.height / 2 + 28) + 'px'); }
  function poolSoon() { if (!raf && state === 'run') raf = requestAnimationFrame(pool); }
  addEventListener('scroll', poolSoon, { passive: true }); addEventListener('resize', poolSoon);
  function read() {
    roles(); if (!on()) { if (state || time.classList.contains('lab-said')) { state = ''; quiet(); } return; }
    var left = window.__zw && window.__zw.silence ? window.__zw.silence() : 0, done = /Complete/.test(btn.textContent);
    if (left > 0) { if (state !== 'run') { state = 'run'; say('Silence · until ' + hhmm(Date.now() + left * 1000)); } }
    else if (done) { if (state !== 'done') { state = 'done'; say('Silence complete · ' + hhmm(Date.now())); } }
    else if (state === 'run') { state = ''; say('Silence ended early'); back = setTimeout(function () { if (!state) quiet(); }, 6000); }
    else if (state === 'done') { state = ''; quiet(); }
  }
  new MutationObserver(read).observe(btn, { childList: true, characterData: true, subtree: true });
  document.addEventListener('lab:mods', read);
  read();
  // a silence begun before the page was closed, whose three minutes ran out meanwhile (within six hours)
  if (on() && !state && window.__labSilenceAway) say('The silence was completed while you were away · ' + hhmm(window.__labSilenceAway));
})();

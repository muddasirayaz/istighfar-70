/* Lectern module (html[data-mod-lectern]): decorates the book's own counting room (focus) with a jadwal that fills with the
   count, the place in the Daily Wird, Undo, and Next (Istighfar -> Tahlil -> Salawat -> the silence). Counting is the book's
   own: taps, beads and the store are untouched; the lectern only reads the count and calls the book's own undo. */
(function () {
  'use strict';
  var H = document.documentElement, NS = 'http://www.w3.org/2000/svg', Z = window.__zwCount; if (!Z) return;
  var DAILY = ['istighfar', 'tahlil', 'salawat'], NAMES = { istighfar: 'Istighfār', tahlil: 'Tahlīl', salawat: 'Ṣalawāt' };
  var on = function () { return H.hasAttribute('data-mod-lectern'); };
  var probe = null, room = null, frame = null, fill = null, marks = [], head = null, undo = null, next = null, view = null, cur = null, ro = null;
  function el(t, a, p) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function build(f) {
    room = f;
    frame = el('svg', { class: 'lec-frame', 'aria-hidden': 'true', focusable: 'false' }); room.insertBefore(frame, room.firstChild);
    probe = document.createElement('span'); probe.className = 'lec-probe'; probe.setAttribute('aria-hidden', 'true'); room.appendChild(probe);
    head = document.createElement('p'); head.className = 'lec-head'; room.appendChild(head);
    var acts = document.createElement('div'); acts.className = 'lec-acts';
    acts.innerHTML = '<button type="button" class="lec-btn lec-undo">Undo</button><button type="button" class="lec-btn lec-next" hidden>Next</button>';
    room.appendChild(acts); undo = acts.querySelector('.lec-undo'); next = acts.querySelector('.lec-next');
    undo.addEventListener('click', function (e) { e.stopPropagation(); if (cur && undo.getAttribute('aria-disabled') !== 'true') Z.minus(cur); });
    next.addEventListener('click', function (e) { e.stopPropagation(); goNext(); });
    ro = new ResizeObserver(draw); ro.observe(room);
  }
  // the double rule at the screen's edge and, inside it, the gold rule that fills clockwise from the top's middle
  function draw() {
    if (!frame) return; var w = room.clientWidth, h = room.clientHeight; if (!w || !h) return;
    while (frame.firstChild) frame.removeChild(frame.firstChild); frame.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    // the room's own frame (its ::before, inset under the close button) becomes the jadwal: same box, ruled twice
    var pr = probe.getBoundingClientRect(), rr = room.getBoundingClientRect(), L = pr.left - rr.left, T = pr.top - rr.top, R = rr.right - pr.right, B = rr.bottom - pr.bottom, cx = w / 2;
    el('rect', { class: 'rule', x: L, y: T, width: w - L - R, height: h - T - B }, frame);
    el('rect', { class: 'rule inner', x: L + 6, y: T + 6, width: w - L - R - 12, height: h - T - B - 12 }, frame);
    var mL = L + 3, mT = T + 3, mR = w - R - 3, mB = h - B - 3, d = 'M' + cx + ',' + mT + 'H' + mR + 'V' + mB + 'H' + mL + 'V' + mT + 'Z', m = 0;
    fill = el('path', { class: 'fill', d: d, pathLength: '100', 'stroke-dasharray': '100 100' }, frame);
    var per = 2 * (mR - mL) + 2 * (mB - mT); marks = [];
    if (cur && cur.target >= 66) [33, 66, 99].forEach(function (k) {
      var p = fill.getPointAtLength(k / cur.target * fill.getTotalLength());
      marks.push([k, el('circle', { class: 'mark', cx: p.x, cy: p.y, r: 3.2 }, frame)]);
    });
    if (cur) paint(Z.n(cur));
  }
  function paint(n) {
    if (!cur || !fill) return; var f = Math.max(0, Math.min(1, n / cur.target));
    fill.setAttribute('stroke-dashoffset', String(100 - 100 * f));
    marks.forEach(function (mk) { mk[1].classList.toggle('lit', n >= mk[0]); });
    var done = n >= cur.target; room.classList.toggle('lec-done', done);
    var di = DAILY.indexOf(cur.key); next.hidden = !(done && di >= 0);
    next.textContent = di >= 0 && di < DAILY.length - 1 ? 'Next · ' + NAMES[DAILY[di + 1]] : 'Next · Silence';
    undo.setAttribute('aria-disabled', String(n <= 0));
  }
  function label(c) { var di = DAILY.indexOf(c.key); return di >= 0 ? 'Daily Wird · ' + NAMES[c.key] + ' · ' + (di + 1) + ' of 4' : (c.label || 'Counting'); }
  document.addEventListener('zw:focus', function (e) {
    var f = Z.el(); if (!f) return; if (!on()) { f.classList.remove('lectern'); return; }
    if (!room) build(f); f.classList.add('lectern');
    cur = e.detail; head.textContent = label(cur);
    if (view) { var k = view.c.views.indexOf(view); if (k >= 0) view.c.views.splice(k, 1); }
    view = { c: cur, update: function (o, n) { paint(n); }, settle: function () { paint(Z.n(cur)); }, flash: function () {} }; cur.views.push(view);
    draw();
  });
  document.addEventListener('zw:focus-close', function () {
    if (view) { var k = view.c.views.indexOf(view); if (k >= 0) view.c.views.splice(k, 1); view = null; } cur = null;
  });
  function find(key) { return Z.list().filter(function (c) { return c.key === key; })[0]; }
  function goNext() {
    var di = DAILY.indexOf(cur && cur.key); if (di < 0) return;
    if (di < DAILY.length - 1) { var nc = find(DAILY[di + 1]); if (!nc) return; Z.close(); Z.open(nc, document.querySelector('[data-key="' + nc.key + '"]')); }
    else { Z.close(); silence(document.getElementById('muraq-btn')); }
  }
  // ── the silence page: the book's own button and timer; a large ring reads the time left ──
  var sp = null, arc = null, sbtn = null, siv = 0;
  function silence(from) {
    var mb = document.getElementById('muraq-btn'); if (!mb) return;
    if (!sp) {
      sp = document.createElement('div'); sp.className = 'lec-silence'; sp.hidden = true; sp.setAttribute('role', 'dialog'); sp.setAttribute('aria-modal', 'true'); sp.setAttribute('aria-label', 'Murāqabah');
      sp.innerHTML = '<button type="button" class="lec-btn lec-close" aria-label="Close">Close</button><h2>Murāqabah</h2>' +
        '<svg class="lec-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle class="track" cx="50" cy="50" r="46"/><circle class="arc" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="100"/></svg>' +
        '<p>Three minutes of silence after completing the Wird, with presence of heart</p><button type="button" class="lec-btn lec-sbtn"></button>';
      document.body.appendChild(sp); arc = sp.querySelector('.arc'); sbtn = sp.querySelector('.lec-sbtn');
      sbtn.addEventListener('click', function () { mb.click(); tick(); });
      sp.querySelector('.lec-close').addEventListener('click', closeSilence);
      sp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); closeSilence(); return; }
        if (e.key === 'Tab') { var f = [sp.querySelector('.lec-close'), sbtn], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
      });
    }
    sp._from = from; sp.hidden = false; tick(); clearInterval(siv); siv = setInterval(tick, 1000); sbtn.focus({ preventScroll: true });
  }
  function tick() {
    var left = window.__zw && window.__zw.silence ? window.__zw.silence() : 0, mb = document.getElementById('muraq-btn');
    arc.setAttribute('stroke-dashoffset', String(left > 0 ? 100 * left / 180 : 100)); sp.classList.toggle('lec-running', left > 0);
    sbtn.textContent = left > 0 ? 'End' : (mb && /Complete/.test(mb.textContent) ? 'Complete' : 'Begin Silence');
  }
  function closeSilence() { if (!sp) return; sp.hidden = true; clearInterval(siv); if (sp._from && sp._from.focus) sp._from.focus({ preventScroll: true }); }
  function teardown() {
    if (view) { var k = view.c.views.indexOf(view); if (k >= 0) view.c.views.splice(k, 1); view = null; }
    if (ro) ro.disconnect(); [frame, probe, head, undo && undo.parentNode].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    if (sp && !sp.hidden) closeSilence();
    if (room) room.classList.remove('lectern', 'lec-done'); room = frame = probe = head = undo = next = fill = ro = null; marks = [];
  }
  document.addEventListener('lab:mods', function () { if (!on()) teardown(); });   // switched on again: the next opening is a lectern
})();

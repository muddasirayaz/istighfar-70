/* Sitting key: three squares (Istighfār, Tahlīl, Ṣalawāt), each drawn when its count is full; the centre lights when the book keeps
   the sitting (its own record: dawn from Fajr, evening from Maghrib). When a sitting is kept, the key is shown large, once. The
   book's counting and record are untouched: the key only reads them (a view per counter; the book's own 'sitting kept' event). */
(function () {
  'use strict';
  var H = document.documentElement, Z = window.__zwCount; if (!Z) return;
  var on = function () { return H.hasAttribute('data-mod-key'); };
  var DAILY = ['istighfar', 'tahlil', 'salawat'], NAMES = { istighfar: 'Istighfār', tahlil: 'Tahlīl', salawat: 'Ṣalawāt' }, WHEN = { F: 'dawn', M: 'evening' };
  function star() {
    return '<svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><circle class="kr" r="46" pathLength="100"/>' +
      [0, 30, 60].map(function (a, i) { return '<rect class="ks ks' + i + '" x="-30" y="-30" width="60" height="60" transform="rotate(' + a + ')" pathLength="100"/>'; }).join('') +
      '<circle class="kc" r="11"/><circle class="kd" r="3.6"/></svg>';
  }
  var head = document.querySelector('#daily-wird .section-head'); if (!head) return;
  var key = document.createElement('div'); key.className = 'lab-key'; key.setAttribute('role', 'img');
  key.innerHTML = star() + '<p class="lab-key-cap" aria-hidden="true"></p>'; head.appendChild(key);
  var sq = key.querySelectorAll('.ks'), cap = key.querySelector('.lab-key-cap');
  function cs(k) { return Z.list().filter(function (c) { return c.key === k; })[0]; }
  function sitting() {   // [date, 'F'|'M'] for now, and whether the book has kept it
    var st = window.__zwSitting ? window.__zwSitting(new Date()) : null, kept = false;
    try { var r = JSON.parse(localStorage.getItem('lab-rs-awraad_zawiya_v1') || '{}'); kept = !!(st && r.d && r.d[st[0]] && r.d[st[0]][st[1]]); } catch (e) {}
    return { st: st, kept: kept };
  }
  function paint() {
    window.__labKeyPaints = (window.__labKeyPaints || 0) + 1;   // lab instrumentation: repaint calls
    var done = DAILY.map(function (k) { var c = cs(k); return !!c && Z.n(c) >= c.target; });
    done.forEach(function (d, i) { sq[i].classList.toggle('on', d); });
    var s = sitting(), when = s.st ? WHEN[s.st[1]] : '';
    key.classList.toggle('kept', s.kept);
    cap.textContent = s.kept ? 'The ' + when + ' sitting is kept' : (when ? when.charAt(0).toUpperCase() + when.slice(1) + ' sitting' : '');
    key.setAttribute('aria-label', 'Sitting key: ' + (s.kept ? 'the ' + when + ' sitting is kept' : DAILY.filter(function (k, i) { return done[i]; }).map(function (k) { return NAMES[k]; }).join(', ') + (done.some(Boolean) ? ' complete' : 'no dhikr complete yet')));
  }
  // a view per daily counter: the key changes only when a count crosses its target (not on every tap)
  DAILY.forEach(function (k) { var c = cs(k); if (c) c.views.push({ c: c, update: function (o, n) { if ((o >= c.target) !== (n >= c.target)) paint(); }, settle: paint, flash: function () {} }); });
  addEventListener('storage', function (e) { if (e.key === 'lab-rs-awraad_zawiya_v1') paint(); });
  setInterval(paint, 60000); document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });   // dawn gives way to evening
  // the moment: the key draws itself, the centre lights, then the words; any tap or key, or seven seconds, lets it go
  var live = null;
  document.addEventListener('zw:sitting', function (e) {
    paint(); if (!on() || live) return;
    var d = e.detail || {}, when = WHEN[d.s] || '', date = '', born = performance.now();
    try { var p = String(d.day).split('-'); date = new Date(+p[0], +p[1] - 1, +p[2], 12).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); } catch (er) {}
    var m = live = document.createElement('div'); m.className = 'lkm'; m.setAttribute('role', 'status');
    m.innerHTML = star() + '<p class="lkm-cap"></p><p class="lkm-date"></p>';
    // inside the counting room when it is open (a modal dialog hides what is outside it from a screen reader)
    var room = Z.el && Z.el(); (room && !room.hidden ? room : document.body).appendChild(m);
    setTimeout(function () { m.querySelector('.lkm-cap').textContent = 'The ' + when + ' sitting is kept'; m.querySelector('.lkm-date').textContent = date; }, 50);
    var t = setTimeout(go, 7000);
    function settled() { return performance.now() - born > 600; }   // the tap or key that completed the count does not let it go
    function go() { if (live !== m) return; live = null; clearTimeout(t); m.classList.add('out'); setTimeout(function () { removeEventListener('keydown', onKey, true); if (m.parentNode) m.parentNode.removeChild(m); }, 650); }
    function onKey(ev) { if (!m.parentNode) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (live === m && settled()) go(); }   // keys act on nothing else while it shows
    addEventListener('keydown', onKey, true);
    ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'].forEach(function (ty) { m.addEventListener(ty, function (ev) { ev.stopPropagation(); if (ty === 'click' && live === m && settled()) go(); }); });
  });
  document.addEventListener('lab:mods', paint);
  paint();
})();

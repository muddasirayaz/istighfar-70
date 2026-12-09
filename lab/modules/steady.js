/* Steady counting (from C01): a held key counts once. The book counted every auto-repeat of a held Space or Enter, and took back
   every repeat of a held Backspace or Delete (J02 baseline finding). A count made in another tab of this book also shows here.
   Counting itself is the book's: a synced count is shown through the book's own views, without being written back. */
(function () {
  'use strict';
  var H = document.documentElement, on = function () { return H.hasAttribute('data-mod-steady'); };
  var KEYS = { ' ': 1, 'Enter': 1, 'Backspace': 1, 'Delete': 1 }, KEY = 'lab-rs-raqq_counts_v1';
  // window, capture phase: before the book's own document listener and before a button's Enter activation
  addEventListener('keydown', function (e) {
    if (!e.repeat || !KEYS[e.key] || !on()) return;
    var t = e.target, Z = window.__zwCount, room = Z && Z.el && Z.el();
    // inside the counting room the book counts wherever the focus is; elsewhere only on counters and the silence buttons
    if (!(room && !room.hidden) && !(t && t.closest && t.closest('.tasbih, .tashbih, .focus, .lec-acts, .lec-silence, .zw-muraq-wrap'))) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('storage', function (e) {
    var Z = window.__zwCount; if (!on() || e.key !== KEY || !Z || !Z.sync) return;   // this copy's own key only: never the real book's
    var v; try { v = JSON.parse(e.newValue || '{}') || {}; } catch (er) { return; }
    // shown here without writing back: a write would echo to the other tab and undo its newer taps
    Z.list().forEach(function (c) { var n = +v[c.key] || 0; if (n !== Z.n(c)) Z.sync(c, n); });
    if (window.__zwSync) window.__zwSync();   // so a later tap here does not file the other tab's sitting again
  });
  addEventListener('storage', function (e) { if (on() && e.key === 'lab-rs-awraad_zawiya_v1' && window.__zwSync) window.__zwSync(); });
  // ── storage refused (private mode, full): say so once; the counts stay for this visit ──
  var told = false;
  window.__labRefused = function () {
    if (told || !on()) return; told = true;
    var n = document.createElement('div'); n.className = 'lab-refused'; n.setAttribute('role', 'status');
    n.textContent = 'Counts cannot be saved on this device right now. They will stay until this page is closed.';
    document.body.appendChild(n); setTimeout(function () { n.classList.add('out'); }, 9000); setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 9800);
  };
})();

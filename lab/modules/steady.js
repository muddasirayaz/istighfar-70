/* Steady counting (from C01): a held key counts once. The book counted every auto-repeat of a held Space or Enter, and took back
   every repeat of a held Backspace or Delete (J02 baseline finding). A count made in another tab of this book also shows here.
   Counting itself is the book's: the book's own setter is used, so its views, live line and seal follow. */
(function () {
  'use strict';
  var H = document.documentElement, on = function () { return H.hasAttribute('data-mod-steady'); };
  var KEYS = { ' ': 1, 'Enter': 1, 'Backspace': 1, 'Delete': 1 };
  // window, capture phase: before the book's own document listener and before a button's Enter activation
  addEventListener('keydown', function (e) {
    if (!e.repeat || !KEYS[e.key] || !on()) return;
    var t = e.target; if (!t || !t.closest || !t.closest('.tasbih, .tashbih, .focus, .lec-acts')) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('storage', function (e) {
    var Z = window.__zwCount; if (!on() || !e.key || !/raqq_counts_v1$/.test(e.key) || !Z || !Z.set) return;
    var v; try { v = JSON.parse(e.newValue || '{}') || {}; } catch (er) { return; }
    Z.list().forEach(function (c) { var n = +v[c.key] || 0; if (n !== Z.n(c)) Z.set(c, n, { sync: true }); });
  });
})();

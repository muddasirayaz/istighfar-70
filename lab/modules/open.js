/* Opening: the book lifts its veil when the hand has arrived; with the switch on, not before seven seconds have passed since the
   page was opened (emblem, basmala, the light through it), with no skip (owner's choice). */
window.__labOpenMs = 7000;
window.__labOpen = function (lift) {
  var w = document.documentElement.hasAttribute('data-mod-open') ? window.__labOpenMs - performance.now() : 0;
  if (w > 0) setTimeout(lift, w); else lift();
};
(function () {   // the page under the veil cannot be reached until it lifts (either of the book's two lifts)
  var v = document.getElementById('veil'), H = document.documentElement; if (!v || !H.hasAttribute('data-mod-open') || !document.body) return;
  document.body.setAttribute('inert', '');
  function free() { if (!v.isConnected || v.classList.contains('lifted')) { document.body.removeAttribute('inert'); mo.disconnect(); } }
  var mo = new MutationObserver(free); mo.observe(v, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { childList: true });
  setTimeout(function () { document.body.removeAttribute('inert'); }, 15000);   // never held longer than the book's own longest wait
})();

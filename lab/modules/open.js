/* Opening: the book lifts its veil when the hand has arrived; with the switch on, not before seven seconds have passed since the
   page was opened (emblem, basmala, the light through it), with no skip (owner's choice). */
window.__labOpenMs = 7000;
window.__labOpen = function (lift) {
  var w = document.documentElement.hasAttribute('data-mod-open') ? window.__labOpenMs - performance.now() : 0;
  if (w > 0) setTimeout(lift, w); else lift();
};

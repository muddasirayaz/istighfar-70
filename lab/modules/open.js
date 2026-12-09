/* Opening: the book lifts its veil when the hand has arrived; with the switch on, not before three seconds have passed since the
   page was opened (the emblem and the basmala take that long), with no skip (owner's choice). */
window.__labOpen = function (lift) {
  var w = document.documentElement.hasAttribute('data-mod-open') ? 3000 - performance.now() : 0;
  if (w > 0) setTimeout(lift, w); else lift();
};

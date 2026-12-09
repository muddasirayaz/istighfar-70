/* Lighting, in the colophon: under the book's own credit line, one line names the light the page is read by. */
(function () {
  'use strict';
  var H = document.documentElement, credit = document.getElementById('zw-credit'); if (!credit) return;
  var p = document.createElement('p'); p.id = 'lab-light-line'; p.hidden = true; credit.parentNode.insertBefore(p, credit.nextSibling);
  var T = { dawn: 'dawn light, as under the cool sky before sunrise (12 000 K)', day: 'daylight, in the colours the book was made in',
            dusk: 'dusk light, as under the warm sky after Maghrib (3300 K)', night: 'lamplight (2400 K)' };
  function set() {
    var h = H.getAttribute('data-hour'); p.hidden = !H.hasAttribute('data-mod-light') || !T[h];
    if (!p.hidden) p.textContent = 'Paper and inks as read by ' + T[h] + '; every line keeps its contrast.';
  }
  new MutationObserver(set).observe(H, { attributes: true, attributeFilter: ['data-hour', 'data-mod-light'] }); set();
})();

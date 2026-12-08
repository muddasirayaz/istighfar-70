/* Living Manuscript (lab, C01) — service worker. Scope: ./lab-manuscript only (never the edition's pages).
   The page and its outline file: network first, so a connected reader always gets the current build; the copy kept here is used
   only when the network fails. Fonts: cache first (their names are immutable). Nothing from any other origin. */
var CACHE = 'lab-lm-0d7a916a8dae', PAGE = ['lab-manuscript.html', 'lab-manuscript-outlines.json', 'lab-manuscript.webmanifest'], FONTS = ["fonts/KFGQPC-Uthmanic-Script-HAFS.ttf", "fonts/KFGQPC-Uthmanic-Script-HAFS.woff2", "fonts/amiri_v30_J7aRnpd8CGxBHpUgtLMA7w.woff2", "fonts/amiri_v30_J7aRnpd8CGxBHpUrtLMA7w.woff2", "fonts/amiri_v30_J7aRnpd8CGxBHpUutLM.woff2", "fonts/cormorantgaramond_v21_co3bmX5slCNuHLi8bLeY9MK7whWMhyjYp3tKgS4.woff2", "fonts/cormorantgaramond_v21_co3bmX5slCNuHLi8bLeY9MK7whWMhyjYqXtK.woff2", "fonts/cormorantgaramond_v21_co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd58jD-htM8Efs.woff2", "fonts/cormorantgaramond_v21_co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd58jD-iNM8.woff2", "fonts/sourcesans3_v20_nwpDtKy2OAdR1K-IwhWudF-R3woAa8opPOrG97lwqLlOxCcSmrfB.woff2", "fonts/sourcesans3_v20_nwpDtKy2OAdR1K-IwhWudF-R3woAa8opPOrG97lwqLlOxCkSmg.woff2", "fonts/sourcesans3_v20_nwpStKy2OAdR1K-IwhWudF-R3w8aZQ.woff2", "fonts/sourcesans3_v20_nwpStKy2OAdR1K-IwhWudF-R3wEaZfrc.woff2"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(PAGE.concat(FONTS).map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('lab-lm-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (/\/fonts\//.test(u.pathname)) {
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (hit) { return hit || fetch(r).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); } return res; }); }));
    return;
  }
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); } return res;
  }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); }); }));
});

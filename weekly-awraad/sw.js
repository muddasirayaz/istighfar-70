/* Weekly Awraad keeps itself on the device. Each version is one consistent copy of the book; a new one installs in the
   background and takes over only when every window of the old has closed, so a page never changes under the reader. */
const V = 'f2d8e761c508', C = 'awraad-' + V, FILES = ["./", "fonts/KFGQPC-Uthmanic-Script-HAFS.ttf", "fonts/KFGQPC-Uthmanic-Script-HAFS.woff2", "fonts/README.txt", "fonts/amiri.OFL.txt", "fonts/amiri_v30_J7aRnpd8CGxBHpUgtLMA7w.woff2", "fonts/amiri_v30_J7aRnpd8CGxBHpUrtLMA7w.woff2", "fonts/amiri_v30_J7aRnpd8CGxBHpUutLM.woff2", "fonts/amiri_v30_J7acnpd8CGxBHp2VkaY6zp5yGw.woff2", "fonts/amiri_v30_J7acnpd8CGxBHp2VkaY_zp4.woff2", "fonts/amiri_v30_J7acnpd8CGxBHp2VkaYxzp5yGw.woff2", "fonts/amiri_v30_J7afnpd8CGxBHpUrhL8Y66NL.woff2", "fonts/amiri_v30_J7afnpd8CGxBHpUrhLEY6w.woff2", "fonts/amiri_v30_J7afnpd8CGxBHpUrhLQY66NL.woff2", "fonts/cormorantgaramond.OFL.txt", "fonts/cormorantgaramond_v21_co3bmX5slCNuHLi8bLeY9MK7whWMhyjYp3tKgS4.woff2", "fonts/cormorantgaramond_v21_co3bmX5slCNuHLi8bLeY9MK7whWMhyjYqXtK.woff2", "fonts/cormorantgaramond_v21_co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd58jD-htM8Efs.woff2", "fonts/cormorantgaramond_v21_co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd58jD-iNM8.woff2", "fonts/sourcesans3.OFL.txt", "fonts/sourcesans3_v20_nwpDtKy2OAdR1K-IwhWudF-R3woAa8opPOrG97lwqLlOxCcSmrfB.woff2", "fonts/sourcesans3_v20_nwpDtKy2OAdR1K-IwhWudF-R3woAa8opPOrG97lwqLlOxCkSmg.woff2", "fonts/sourcesans3_v20_nwpStKy2OAdR1K-IwhWudF-R3w8aZQ.woff2", "fonts/sourcesans3_v20_nwpStKy2OAdR1K-IwhWudF-R3wEaZfrc.woff2", "icons/apple-touch-icon.png", "icons/favicon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/icon.svg", "index.html", "lane/gloss.json", "manifest.webmanifest", "qr/glyphs.json"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('awraad-') && k !== C).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res.ok && res.type === 'basic') c.put(r, res.clone());
    return res;
  }))));
});

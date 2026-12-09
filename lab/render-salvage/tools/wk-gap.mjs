// Main-thread stalls in an engine after a fling: a 10 ms heartbeat records every gap > 100 ms (ms after landing, length).
// env CV=visible forces content-visibility: visible on the sections (diagnosis only).
import pw from 'playwright';
const [url, eng = 'webkit'] = process.argv.slice(2);
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: eng !== 'firefox', hasTouch: true, serviceWorkers: 'block', userAgent: pw.devices['iPhone 13'].userAgent })).newPage();
if (process.env.CV) await p.addInitScript(v => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.section{content-visibility:' + v + ' !important}'; document.head.appendChild(s); }); }, process.env.CV);
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.waitForTimeout(4000);
const r = await p.evaluate(() => new Promise(done => { const gaps = []; let last = performance.now(), L = null; const hb = setInterval(() => { const n = performance.now(); if (n - last > 100) gaps.push([Math.round(last - (L || last)), Math.round(n - last)]); last = n; }, 10);
  let y = 0; const st = setInterval(() => { y = Math.min(15000, y + 80); scrollTo(0, y); if (y >= 15000) { clearInterval(st); L = performance.now(); } }, 16);
  setTimeout(() => { clearInterval(hb); done({ cv: CSS.supports('content-visibility', 'auto'), gaps: gaps.filter(g => g[1] > 100) }); }, 15000); }));
console.log(eng, process.env.CV || 'orig-cv', 'supports cv:', r.cv, 'stalls >100ms [ms after landing (neg = during fling), length]:', JSON.stringify(r.gaps)); await b.close();

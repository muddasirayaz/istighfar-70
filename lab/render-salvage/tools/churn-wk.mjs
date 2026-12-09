// WebKit: jump-scroll in steps to ~14,700 px, then count carving inserts/removals for 15 s and report the on-screen state.
import pw from 'playwright';
const [url, eng = 'webkit'] = process.argv.slice(2);
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: eng !== 'firefox', hasTouch: true, serviceWorkers: 'block', userAgent: pw.devices['iPhone 13'].userAgent })).newPage();
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
for (let y = 0; y <= 14700; y += 700) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(60); }
await p.waitForTimeout(2500);
const r = await p.evaluate(() => new Promise(done => { let add = 0, rem = 0; const ys = new Set();
  const mo = new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList && n.classList.contains('ink-canvas-wrap')) add++; for (const n of m.removedNodes) if (n.classList && n.classList.contains('ink-canvas-wrap')) rem++; } });
  mo.observe(document.body, { childList: true, subtree: true }); const iv = setInterval(() => ys.add(Math.round(scrollY)), 200);
  setTimeout(() => { mo.disconnect(); clearInterval(iv); const vis = [...document.querySelectorAll(window.__hand.sel())].filter(e => { const w = e.previousElementSibling, t = w && w.classList.contains('ink-canvas-wrap') ? w : e, rr = t.getBoundingClientRect(); return rr.height > 0 && rr.bottom > 0 && rr.top < innerHeight; });
    done({ inserts: add, removals: rem, scrollPositions: [...ys], onScreen: vis.length, uncarved: vis.filter(e => !(e.previousElementSibling && /ink-canvas-wrap|zw-withheld/.test(e.previousElementSibling.className))).map(e => e.__zi), handOk: window.__hand.ok(), low: window.__hand.low() }); }, 15000); }));
console.log(eng, JSON.stringify(r)); await b.close();

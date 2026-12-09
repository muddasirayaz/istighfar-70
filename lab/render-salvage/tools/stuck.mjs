// After a fast fling, poll the carving queue state for 40 s: is it stuck busy with Arabic on screen uncarved?
import pw from 'playwright';
const [url, thr = '4'] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--enable-gpu-benchmarking'] });
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], serviceWorkers: 'block' }); const p = await ctx.newPage();
if (process.env.FLAT === 'off') await p.addInitScript(() => { window.__rsFlatLane = false; });
await p.addInitScript(() => { const R = window.Worker; window.__wmsg = 0; window.__wpost = 0; window.Worker = class extends R { constructor(u, o) { super(u, o); this.addEventListener('message', () => window.__wmsg++); } postMessage(m, t) { window.__wpost++; super.postMessage(m, t); } }; });
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
await p.evaluate(() => new Promise(r => { const g = chrome.gpuBenchmarking; g.smoothScrollBy(15000, r, 195, 560, g.TOUCH_INPUT, 'down', 5000); }));
for (let t = 0; t <= 40; t += 4) {
  const s = await p.evaluate(() => { const vis = [...document.querySelectorAll(window.__hand.sel())].filter(e => { const w = e.previousElementSibling, t = w && w.classList.contains('ink-canvas-wrap') ? w : e, rr = t.getBoundingClientRect(); return rr.height > 0 && rr.bottom > 0 && rr.top < innerHeight; });
    return { low: window.__hand.low(), posted: window.__wpost, answered: window.__wmsg, onScreen: vis.length, uncarved: vis.filter(e => !(e.previousElementSibling && /ink-canvas-wrap|zw-withheld/.test(e.previousElementSibling.className))).map(e => e.__zi), y: Math.round(scrollY) }; });
  console.log(t + 's', JSON.stringify(s)); await p.waitForTimeout(4000);
}
await b.close();

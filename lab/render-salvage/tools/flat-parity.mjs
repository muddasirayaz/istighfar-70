// Final carvings with the flat lane on vs off: after a fast fling and 12 s of rest, hash every carved canvas on and near the
// screen (by passage), and list any carving still flat. usage: FLAT=on|off WORKER=normal|4 node flat-parity.mjs URL
import pw from 'playwright';
const [url] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--enable-gpu-benchmarking'] });
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], serviceWorkers: 'block' }); const p = await ctx.newPage();
const WM = process.env.WORKER || 'normal';
if (WM !== 'normal') await p.addInitScript(K => { const Real = window.Worker, k = +K; window.Worker = class extends Real {
  constructor(u, o) { super(u, o); this.__sent = []; this.__simDone = 0; this.__realDone = 0; this.__fn = null;
    super.onmessage = e => { const now = performance.now(), sent = this.__sent.shift() || now, start = Math.max(sent, this.__realDone), work = now - start;
      this.__realDone = now; this.__simDone = Math.max(this.__simDone, sent) + k * work; setTimeout(() => this.__fn && this.__fn(e), Math.max(0, this.__simDone - now)); }; }
  postMessage(m, t) { this.__sent.push(performance.now()); super.postMessage(m, t); } set onmessage(fn) { this.__fn = fn; } get onmessage() { return this.__fn; } }; }, WM);
if (process.env.FLAT === 'off') await p.addInitScript(() => { window.__rsFlatLane = false; });
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
await p.evaluate(() => new Promise(r => { const g = chrome.gpuBenchmarking; g.smoothScrollBy(15000, r, 195, 560, g.TOUCH_INPUT, 'down', 5000); }));
await p.waitForTimeout(14000);
const r = await p.evaluate(async () => { const out = []; for (const w of document.querySelectorAll('.ink-canvas-wrap')) { const rr = w.getBoundingClientRect(); if (rr.bottom < -innerHeight || rr.top > 2 * innerHeight) continue;
  const c = w.querySelector('canvas'), el = w.nextElementSibling; if (!c) continue; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261; for (let i = 0; i < d.length; i += 7) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
  out.push({ zi: el && el.__zi, w: c.width, h: c.height, hash: h, flat: w.classList.contains('zw-flat'), light: w.getAttribute('data-ink-light') }); } const vis = [...document.querySelectorAll(window.__hand.sel())].filter(e => { const w = e.previousElementSibling, t = w && w.classList.contains('ink-canvas-wrap') ? w : e, rr = t.getBoundingClientRect(); return rr.height > 0 && rr.bottom > 0 && rr.top < innerHeight; }).map(e => ({ zi: e.__zi, carved: !!(e.previousElementSibling && e.previousElementSibling.classList.contains('ink-canvas-wrap')), withheld: !!(e.previousElementSibling && e.previousElementSibling.classList.contains('zw-withheld')), len: e.textContent.length }));
  return { low: window.__hand.low(), idle: window.__hand.idle(), vis, y: Math.round(scrollY), flatN: window.__rsFlatLaneN || 0, wraps: out }; });
console.log(JSON.stringify(r)); await b.close();

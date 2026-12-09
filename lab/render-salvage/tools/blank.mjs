// Blank-Arabic interval: after a fast touch fling, every frame, each Arabic line on screen without its carving counts as blank.
// usage: node blank.mjs URL LABEL OUTDIR [distance=6000] [speed=4000] [throttle=4] [css-file|-]
import pw from 'playwright'; import fs from 'fs';
const [url, label, outDir, dist = '6000', speed = '4000', thr = '4', cssFile = '-'] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--enable-gpu-benchmarking'] });
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], serviceWorkers: 'block' });
const p = await ctx.newPage();
// worker emulation: WORKER=none (blob workers refused, as on a strict host) or WORKER=K (a K-times slower worker; results are
// delivered when a K-times slower serial worker would have finished them)
const WM = process.env.WORKER || 'normal';
if (process.env.FLAT === 'off') await p.addInitScript(() => { window.__rsFlatLane = false; });
if (WM !== 'normal') await p.addInitScript(K => {
  const Real = window.Worker;
  if (K === 'none') { window.Worker = function () { throw new Error('worker refused (emulated)'); }; return; }
  const k = +K;
  window.Worker = class extends Real {
    constructor(u, o) { super(u, o); this.__sent = []; this.__simDone = 0; this.__realDone = 0; this.__fn = null;
      super.onmessage = e => { const now = performance.now(), sent = this.__sent.shift() || now, start = Math.max(sent, this.__realDone), work = now - start;
        this.__realDone = now; this.__simDone = Math.max(this.__simDone, sent) + k * work; const d = Math.max(0, this.__simDone - now);
        setTimeout(() => this.__fn && this.__fn(e), d); }; }
    postMessage(m, t) { this.__sent.push(performance.now()); super.postMessage(m, t); }
    set onmessage(fn) { this.__fn = fn; } get onmessage() { return this.__fn; }
  };
}, WM);
if (cssFile !== '-') { const css = fs.readFileSync(cssFile, 'utf8'); await p.route(u => u.pathname.endsWith('.html'), async r => { const res = await r.fetch(); const h = (await res.text()).replace('</head>', `<style>${css}</style></head>`); await r.fulfill({ response: res, body: h, headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' } }); }); }
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
await p.goto(url, { waitUntil: 'load' });
await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 });
// settle: first screen carved and the worker idle for 1.5 s
await p.waitForFunction(() => window.__hand && window.__hand.live() > 0, null, { timeout: 60000 }).catch(() => 0);
await p.waitForTimeout(4000);
const ok = await p.evaluate(() => window.__hand ? window.__hand.ok() : 'no __hand');
const res = await p.evaluate(({ dist, speed }) => new Promise(done => {
  const SEL = window.__hand.sel(), els = [...document.querySelectorAll(SEL)];
  const carved = el => { const w = el.previousElementSibling; return !!(w && (w.classList.contains('ink-canvas-wrap') || w.classList.contains('zw-withheld'))); };
  const vis = el => { const w = el.previousElementSibling, t = w && w.classList.contains('ink-canvas-wrap') ? w : el, r = t.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
  const open = new Map(), eps = [], t0 = performance.now(); let scrollEnd = null, last = t0, frames = 0, lastBlankAt = null;
  const g = chrome.gpuBenchmarking; g.smoothScrollBy(dist, () => { scrollEnd = performance.now(); }, 195, 560, g.TOUCH_INPUT, 'down', speed);
  (function tick(now) { frames++;
    let anyBlank = false;
    for (const el of els) { if (el.offsetParent === null && !el.getClientRects().length) continue;
      const v = vis(el), c = carved(el);
      if (v && !c) { anyBlank = true; if (!open.has(el)) open.set(el, now); }
      else if (open.has(el)) { eps.push({ ms: now - open.get(el), closed: c ? 'carved' : 'left', i: el.__zi, len: el.textContent.length }); open.delete(el); } }
    if (anyBlank) lastBlankAt = now;
    if (now - t0 < 12000) requestAnimationFrame(tick);
    else { for (const [el, s] of open) eps.push({ ms: now - s, closed: 'open', i: el.__zi, len: el.textContent.length });
      done({ flatN: window.__rsFlatLaneN || 0, eps, scrollMs: scrollEnd ? scrollEnd - t0 : null, clearAfterScrollMs: scrollEnd && lastBlankAt ? Math.max(0, lastBlankAt - scrollEnd) : 0, frames, y: scrollY, times: (window.__hand && window.__hand.times) ? window.__hand.times() : null }); } })(t0);
}), { dist: +dist, speed: +speed });
const ms = res.eps.filter(e => e.closed !== 'left').map(e => e.ms).sort((a, b) => a - b);
const q = x => ms.length ? Math.round(ms[Math.min(ms.length - 1, Math.floor(x * ms.length))]) : 0;
const out = { label, worker: WM, flat: process.env.FLAT || 'on', flatN: res.flatN, ok, episodes: res.eps.length, carvedOrOpen: ms.length, left: res.eps.filter(e => e.closed === 'left').length, p50: q(.5), p95: q(.95), max: q(1), sumMs: Math.round(ms.reduce((a, b) => a + b, 0)), clearAfterScrollMs: Math.round(res.clearAfterScrollMs), scrollMs: Math.round(res.scrollMs), y: Math.round(res.y), frames: res.frames, open: res.eps.filter(e => e.closed === 'open').length };
fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(`${outDir}/${label}.json`, JSON.stringify({ ...out, eps: res.eps }, null, 1));
console.log(JSON.stringify(out)); await b.close();

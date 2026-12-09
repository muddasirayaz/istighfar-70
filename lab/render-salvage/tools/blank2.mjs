// Cross-engine blank-Arabic interval: a scripted fling (scrollTo steps at SPEED px/ms to DIST px), then 10 s; every 16 ms each
// Arabic line on screen without its carving counts as blank. env: WORKER=normal|K|none, FLAT=on|off
// usage: node blank2.mjs URL LABEL OUTDIR engine [dist=15000] [speed=5]
import pw from 'playwright'; import fs from 'fs';
const [url, label, outDir, eng = 'chromium', dist = '15000', speed = '5'] = process.argv.slice(2);
const b = await pw[eng].launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: eng !== 'firefox', hasTouch: true, serviceWorkers: 'block', userAgent: pw.devices['iPhone 13'].userAgent });
const p = await ctx.newPage(); const WM = process.env.WORKER || 'normal';
if (WM !== 'normal') await p.addInitScript(K => { const Real = window.Worker; if (K === 'none') { window.Worker = function () { throw new Error('refused'); }; return; } const k = +K;
  window.Worker = class extends Real { constructor(u, o) { super(u, o); this.__sent = []; this.__simDone = 0; this.__realDone = 0; this.__fn = null;
    super.onmessage = e => { const now = performance.now(), sent = this.__sent.shift() || now, start = Math.max(sent, this.__realDone), work = now - start;
      this.__realDone = now; this.__simDone = Math.max(this.__simDone, sent) + k * work; setTimeout(() => this.__fn && this.__fn(e), Math.max(0, this.__simDone - now)); }; }
    postMessage(m, t) { this.__sent.push(performance.now()); super.postMessage(m, t); } set onmessage(fn) { this.__fn = fn; } get onmessage() { return this.__fn; } }; }, WM);
if (process.env.CSS) await p.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.id = 'ablate'; st.textContent = css; document.head.appendChild(st); }); }, process.env.CSS);
if (process.env.FLAT === 'off') await p.addInitScript(() => { window.__rsFlatLane = false; });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
const res = await p.evaluate(({ dist, speed }) => new Promise(done => {
  const els = [...document.querySelectorAll(window.__hand.sel())];
  const carved = el => { const w = el.previousElementSibling; return !!(w && (w.classList.contains('ink-canvas-wrap') || w.classList.contains('zw-withheld'))); };
  const vis = el => { const w = el.previousElementSibling, t = w && w.classList.contains('ink-canvas-wrap') ? w : el, r = t.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
  const open = new Map(), eps = []; const t0 = performance.now(); let y = 0, landed = null;
  const st = setInterval(() => { y = Math.min(dist, y + speed * 16); scrollTo(0, y); if (y >= dist) { clearInterval(st); landed = performance.now(); } }, 16);
  const sm = setInterval(() => { const now = performance.now();
    for (const el of els) { if (!el.getClientRects().length) continue; const v = vis(el), c = carved(el);
      if (v && !c) { if (!open.has(el)) open.set(el, now); } else if (open.has(el)) { eps.push({ ms: now - open.get(el), closed: c ? 'carved' : 'left', i: el.__zi, after: landed && open.get(el) >= landed }); open.delete(el); } }
    if (landed && now - landed > 10000) { clearInterval(sm); for (const [el, s] of open) eps.push({ ms: now - s, closed: 'open', i: el.__zi, after: true }); done({ eps, flatN: window.__rsFlatLaneN || 0, y: scrollY }); } }, 16);
}), { dist: +dist, speed: +speed });
const ms = res.eps.filter(e => e.closed !== 'left').map(e => e.ms).sort((a, b) => a - b), q = x => ms.length ? Math.round(ms[Math.min(ms.length - 1, Math.floor(x * ms.length))]) : 0;
const out = { label, engine: eng, worker: WM, flat: process.env.FLAT || 'on', flatN: res.flatN, episodes: res.eps.length, p50: q(.5), p95: q(.95), max: q(1), sumMs: Math.round(ms.reduce((a, b) => a + b, 0)), open: res.eps.filter(e => e.closed === 'open').length, y: Math.round(res.y) };
fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(`${outDir}/${label}.json`, JSON.stringify({ ...out, eps: res.eps }, null, 1)); console.log(JSON.stringify(out)); await b.close();

// blank3 — first faithful visible Arabic after a fling (test source only; the page is not changed).
// A scripted fling (scrollTo steps of SPEED px/ms to DIST px), then HOLD ms. Every SAMPLE ms each Arabic block on screen is
// classed as faithful (its carving wrapper is laid out, visible and holds a canvas of non-zero size with ink), withheld
// (the book refused it: zw-withheld -- source-safe, but a normal-path failure) or blank. Episodes keep start/end, scroll
// position, whether they span the landing, and how they closed (faithful | withheld | left | open). Post-landing time to
// faithful is measured for every block on screen at or after landing, including episodes already open at landing.
// env: SAMPLE (ms, default 16), CSS (injected), FLAT=off, NEG=hide|none (negative control: hide every carving after landing)
// usage: node blank3.mjs URL LABEL OUTDIR engine [dist=15000] [speed=5] [hold=10000]
import pw from 'playwright'; import fs from 'fs';
const [url, label, outDir, eng = 'webkit', dist = '15000', speed = '5', hold = '10000'] = process.argv.slice(2);
const SAMPLE = +(process.env.SAMPLE || 16), NEG = process.env.NEG || 'none';   // LANDS=15000,30000,... several landings
const b = await pw[eng].launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: eng !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
if (process.env.CSS) await p.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }); }, process.env.CSS);
if (process.env.FLAT === 'off') await p.addInitScript(() => { window.__rsFlatLane = false; });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.waitForTimeout(4000);
if (process.env.LANDS) await p.evaluate(l => { window.__lands = l; }, process.env.LANDS);
const res = await p.evaluate(({ dist, speed, hold, SAMPLE, NEG }) => new Promise(done => {
  const els = [...document.querySelectorAll(window.__hand.sel())];
  const H = innerHeight, near = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); }), { rootMargin: '0px' });
  els.forEach(el => { io.observe(el); const w = el.previousElementSibling; if (w && w.classList.contains('ink-canvas-wrap')) { w.__ar = el; io.observe(w); } });
  // wrappers appear later (the carving inserts them): watch for them so they enter the observer too
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('ink-canvas-wrap') && n.nextElementSibling) { n.__ar = n.nextElementSibling; io.observe(n); } }))).observe(document.body, { childList: true, subtree: true });
  const onScreen = () => { const s = new Set(); near.forEach(t => s.add(t.__ar || t)); return s; };
  const state = el => {   // 'faithful' | 'withheld' | 'blank' for a block on screen; null when not on screen
    const w = el.previousElementSibling, isWrap = w && w.classList.contains('ink-canvas-wrap'), t = isWrap ? w : el, r = t.getBoundingClientRect();
    if (!(r.height > 0 && r.bottom > 0 && r.top < H)) return null;
    if (w && w.classList.contains('zw-withheld')) return 'withheld';
    if (!isWrap) return 'blank';
    if (w.style.visibility === 'hidden' || (NEG === 'hide' && window.__negOn)) { const cs = getComputedStyle(w); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return 'blank'; }
    const cv = w.querySelector('canvas'); if (!cv || !cv.width || !cv.height) return 'blank';
    const cr = cv.getBoundingClientRect(); if (!(cr.width > 0 && cr.height > 0)) return 'blank';
    return 'faithful';
  };
  const open = new Map(), eps = [], post = new Map(); let y = 0, landed = null; const t0 = performance.now(); let last = t0; const gaps = [], cost = [];
  const targets = String(window.__lands || dist).split(',').map(Number); let ti = 0, phaseEnd = 0;
  const fling = () => { const tgt = targets[ti], dir = Math.sign(tgt - scrollY) || 1; y = scrollY; landed = null; post.clear();
    const st = setInterval(() => { y = dir > 0 ? Math.min(tgt, y + speed * 16) : Math.max(tgt, y - speed * 16); scrollTo(0, y); if (y === tgt) { clearInterval(st); landed = performance.now(); if (NEG === 'hide') { const s = document.createElement('style'); s.textContent = '.ink-canvas-wrap { visibility: hidden !important; }'; document.head.appendChild(s); window.__negOn = true; } } }, 16); };
  const allPl = []; fling();
  const sm = setInterval(() => { const now = performance.now(); gaps.push(now - last); last = now;
    const vis = onScreen(); for (const el of new Set([...vis, ...open.keys(), ...post.keys()])) { const s = state(el);
      if (s === 'blank') { if (!open.has(el)) open.set(el, { t: now, y: scrollY }); }
      else if (open.has(el)) { const o = open.get(el); open.delete(el); eps.push({ ms: now - o.t, start: o.t - t0, end: now - t0, y: o.y, closed: s === null ? 'left' : s, spans: !!(landed && o.t < landed), after: !!(landed && o.t >= landed) }); }
      // post-landing: every block on screen at/after landing, time from max(landing, first seen) until faithful
      if (landed && s !== null && !post.has(el)) post.set(el, { from: now, blank: s === 'blank', done: s === 'faithful' ? now : null, withheld: s === 'withheld' });
      if (landed && post.has(el)) { const q = post.get(el); if (q.done === null && s === 'faithful') q.done = now; if (s === 'withheld') q.withheld = true; if (s === null && q.done === null && !q.left) q.left = now; }
    }
    cost.push(performance.now() - now);
    if (landed && now - landed > hold) {
      allPl.push(...[...post.values()].map(q => ({ land: ti, wait: q.done !== null ? q.done - Math.max(landed, q.from) : null, zero: q.done !== null && q.done === q.from, withheld: !!q.withheld, unresolved: q.done === null && !q.left, left: !!q.left && q.done === null })));
      if (++ti < targets.length) { fling(); return; }
      clearInterval(sm);
      for (const [el, o] of open) eps.push({ ms: now - o.t, start: o.t - t0, end: now - t0, y: o.y, closed: 'open', spans: o.t < landed, after: o.t >= landed });
      const pl = allPl;
      // ink check on blocks faithful now: the canvas holds non-transparent pixels (not proof of compositing, but not an empty wrapper)
      let inkChecked = 0, inkEmpty = 0; for (const el of els) { if (state(el) !== 'faithful') continue; const cv = el.previousElementSibling.querySelector('canvas'); try { const c2 = cv.getContext('2d'); const d = c2.getImageData(0, 0, Math.min(cv.width, 600), Math.min(cv.height, 200)).data; let ink = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) { ink++; if (ink > 20) break; } inkChecked++; if (ink <= 20) inkEmpty++; } catch (e) {} if (inkChecked >= 6) break; }
      done({ eps, pl, landedAt: landed - t0, flatN: window.__rsFlatLaneN || 0, gaps, cost, inkChecked, inkEmpty, finalY: scrollY });
    } }, SAMPLE);
}), { dist: +dist, speed: +speed, hold: +hold, SAMPLE, NEG });
const q = (a, x) => a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(x * a.length))]) : null;
const S = a => { const s = [...a].sort((x, y) => x - y); return { n: s.length, p50: q(s, .5), p95: q(s, .95), max: s.length ? Math.round(s[s.length - 1]) : null }; };
const waits = res.pl.filter(x => x.wait !== null).map(x => x.wait);
const out = { label, engine: eng, sampleMs: SAMPLE, neg: NEG, flat: process.env.FLAT || 'on', landedAtMs: Math.round(res.landedAt),
  legacy: S(res.eps.filter(e => e.closed !== 'left').map(e => e.ms)), allEpisodes: S(res.eps.map(e => e.ms)), elementMs: Math.round(res.eps.reduce((a, e) => a + e.ms, 0)),
  closed: res.eps.reduce((o, e) => (o[e.closed] = (o[e.closed] || 0) + 1, o), {}), spanningLanding: res.eps.filter(e => e.spans).length,
  postLanding: { blocks: res.pl.length, zeroExposure: res.pl.filter(x => x.zero).length, timeToFaithful: S(waits), over500: waits.filter(w => w > 500).length, withheld: res.pl.filter(x => x.withheld).length, unresolved: res.pl.filter(x => x.unresolved).length, leftBeforeFaithful: res.pl.filter(x => x.left).length },
  sampling: { gapP50: q([...res.gaps].sort((a, b) => a - b), .5), gapP99: q([...res.gaps].sort((a, b) => a - b), .99), gapMax: Math.round(Math.max(...res.gaps)), samplerCostMeanMs: +(res.cost.reduce((a, c) => a + c, 0) / res.cost.length).toFixed(2), samplerCostMaxMs: +Math.max(...res.cost).toFixed(1) },
  ink: { checked: res.inkChecked, empty: res.inkEmpty }, flatN: res.flatN, errors: errs };
fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(`${outDir}/${label}.json`, JSON.stringify({ ...out, eps: res.eps, pl: res.pl }, null, 1)); console.log(JSON.stringify(out)); await b.close();

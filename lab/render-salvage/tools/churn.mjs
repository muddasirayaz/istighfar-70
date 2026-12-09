// Which passages churn after a fast fling? Log carving insert/remove per passage and scroll corrections for 12 s after landing.
import pw from 'playwright';
const [url, thr = '1'] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--enable-gpu-benchmarking'] });
const ctx = await b.newContext({ ...pw.devices['iPhone 13'], serviceWorkers: 'block' }); const p = await ctx.newPage();
await p.addInitScript(() => { const R = window.IntersectionObserver; window.__iolog = []; window.__iolog_on = false;
  window.IntersectionObserver = function (cb, opt) { const m = opt && opt.rootMargin || ''; const tag = /350%/.test(m) ? 'FAR' : /120%/.test(m) ? 'NEAR' : null;
    return new R(function (es, o) { if (tag && window.__iolog_on) es.forEach(e => window.__iolog.push([tag, Math.round(performance.now()), e.target.__zi, e.isIntersecting, Math.round(e.boundingClientRect.top), Math.round(e.boundingClientRect.height), e.target.className])); return cb(es, o); }, opt); };
  window.IntersectionObserver.prototype = R.prototype; });
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
await p.evaluate(() => new Promise(r => { const g = chrome.gpuBenchmarking; g.smoothScrollBy(15000, r, 195, 560, g.TOUCH_INPUT, 'down', 5000); }));
await p.waitForTimeout(3000);
const log = await p.evaluate(() => new Promise(done => { window.__iolog_on = true; window.__iot0 = performance.now(); const L = [], t0 = performance.now(); let lastY = scrollY;
  const zi = n => { const e = n && n.nextElementSibling; return e && e.__zi; };
  const mo = new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList && n.classList.contains('ink-canvas-wrap')) L.push(['+', Math.round(performance.now() - t0), zi(n), n.className.replace('ink-canvas-wrap', '').trim(), (n.querySelector('canvas') || {}).width]);
    for (const n of m.removedNodes) if (n.classList && n.classList.contains('ink-canvas-wrap')) L.push(['-', Math.round(performance.now() - t0), m.previousSibling && m.previousSibling.__zi, m.nextSibling && m.nextSibling.__zi]); } });
  mo.observe(document.body, { childList: true, subtree: true });
  addEventListener('scroll', () => { if (scrollY !== lastY) { L.push(['y', Math.round(performance.now() - t0), Math.round(scrollY - lastY), Math.round(scrollY)]); lastY = scrollY; } }, { passive: true });
  setTimeout(() => { mo.disconnect(); done(L); }, 12000); }));
const c = {}; for (const e of log) if (e[0] !== 'y') { const k = e[0] + (e[2] ?? e[3]); c[k] = (c[k] || 0) + 1; }
const io = await p.evaluate(() => window.__iolog.slice(0, 40).map(e => [e[0], Math.round(e[1] - window.__iot0)].concat(e.slice(2))));
const sec = await p.evaluate(() => { const els = [...document.querySelectorAll(window.__hand.sel())]; const f = i => { const e = els.find(x => x.__zi === i); if (!e) return null; const s = e.closest('section'); const r = s.getBoundingClientRect(); return [i, s.id, getComputedStyle(s).contentVisibility, Math.round(r.top), Math.round(r.height), e.style.cssText.slice(0, 80)]; }; return [f(23), f(24), f(25)]; });
console.log('IO', JSON.stringify(io)); console.log('sections', JSON.stringify(sec));
console.log('events', log.length, 'per passage', JSON.stringify(c)); console.log(log.slice(0, 50).map(e => e.join(' ')).join(' | '));
await b.close();

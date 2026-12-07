// C01 experiment: native typesetting vs optical overlay (this prototype, plain vs lit) vs canvas carving (pinned baseline).
// Chromium only (CDP tracing + metrics). Localhost only. Writes optics-report.json and evidence crops.
// usage: node optics.mjs <candidateRootURL> <baselineRootURL> <outDir>
import { chromium } from 'playwright';
import fs from 'node:fs';
const [CAND, BASE, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const VARIANTS = [
  { id: 'native', url: CAND + '/weekly-awraad/lab-manuscript.html', prefs: { optics: 'plain', light: 'day' } },
  { id: 'optical', url: CAND + '/weekly-awraad/lab-manuscript.html', prefs: { optics: 'lit', light: 'day' } },
  { id: 'baseline-canvas', url: BASE + '/weekly-awraad/index.html', prefs: null },
];
// "Arabic shown": the moment the reader can see the Daily Wird Arabic in its final form
const SHOWN = `(()=>{const d=document.documentElement;
  if (location.pathname.endsWith('lab-manuscript.html')) return d.dataset.face && d.dataset.face!=='probe';
  const w=document.querySelectorAll('#daily-wird .ink-canvas-wrap canvas'); if (w.length<3) return false;
  return [...document.querySelectorAll('#daily-wird .ink-canvas-wrap')].every(x=>x.classList.contains('zw-cut'));})()`;
const INIT = `window.__shown=null;(function f(){try{if(${SHOWN}){window.__shown=performance.now();return}}catch(e){}requestAnimationFrame(f)})();`;

const browser = await chromium.launch();
const report = { browser: 'chromium ' + browser.version(), date: new Date().toISOString(), viewport: [390, 844], dpr: 2, variants: {} };
async function fresh(v, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', serviceWorkers: 'block', ...extra });
  if (v.prefs) await ctx.addInitScript(p => { try { if (!localStorage.getItem('lab-lm:v1:prefs')) localStorage.setItem('lab-lm:v1:prefs', p); } catch (e) {} }, JSON.stringify(v.prefs));
  await ctx.addInitScript(INIT);
  return ctx;
}
for (const v of VARIANTS) {
  const r = report.variants[v.id] = {};
  // 1. load: time until the Arabic is shown, main-thread cost, layers and canvas memory (cold, three runs, median)
  const runs = [];
  for (let k = 0; k < 3; k++) {
    const ctx = await fresh(v); const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
    await p.goto(v.url, { waitUntil: 'load' });
    // bring the Daily Wird into view at once (the baseline carves only what is near the reader), then time it
    const tIn = await p.evaluate(() => { document.querySelector('#daily-wird .wird-entry').scrollIntoView({ block: 'start' }); return performance.now(); });
    await p.waitForFunction('window.__shown!==null', null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(3000);
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    const dom = await p.evaluate(() => {
      const c = [...document.querySelectorAll('canvas')]; const ar = [...document.querySelectorAll('#daily-wird .wird-text .ar')];
      return { shown: window.__shown, canvases: c.length, canvasBytes: c.reduce((a, x) => a + x.width * x.height * 4, 0),
        arabicVisibleAsText: ar.map(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 4 && r.height > 4 && s.color !== 'rgba(0, 0, 0, 0)' && s.webkitTextFillColor !== 'rgba(0, 0, 0, 0)'; }) };
    });
    runs.push({ shownMs: dom.shown && Math.round(dom.shown), shownAfterInViewMs: dom.shown && Math.max(0, Math.round(dom.shown - tIn)), scriptMs: Math.round(m.ScriptDuration * 1000), layoutMs: Math.round(m.LayoutDuration * 1000), styleMs: Math.round(m.RecalcStyleDuration * 1000),
      taskMs: Math.round(m.TaskDuration * 1000), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, canvases: dom.canvases, canvasMB: +(dom.canvasBytes / 1048576).toFixed(2), arabicVisibleAsText: dom.arabicVisibleAsText });
    await ctx.close();
  }
  const med = key => runs.map(x => x[key]).sort((a, b) => a - b)[1];
  r.load = { runs, median: Object.fromEntries(['shownMs', 'shownAfterInViewMs', 'scriptMs', 'layoutMs', 'styleMs', 'taskMs', 'heapMB', 'canvasMB'].map(k => [k, med(k)])) };
  // 2. paint while still and while scrolling (trace), on a warm page
  {
    const ctx = await fresh(v); const p = await ctx.newPage(); await p.goto(v.url, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#daily-wird .wird-entry').scrollIntoView({ block: 'start' }));
    await p.waitForFunction('window.__shown!==null', null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2500);
    async function trace(label, act) {
      await browser.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
      await act();
      const buf = await browser.stopTracing(); const ev = JSON.parse(buf.toString()).traceEvents;
      // Paint = the main thread re-recording a layer's display list; '#document' means the whole page was re-recorded
      const paints = ev.filter(e => e.name === 'Paint'); let area = 0;
      for (const e of paints) { const c = e.args && e.args.data && e.args.data.clip; if (c && c.length === 8 && Math.abs(c[0]) < 1e6 && Math.abs(c[5]) < 1e6) area += Math.abs((c[2] - c[0]) * (c[5] - c[1])); }
      return { paints: paints.length, documentPaints: paints.filter(e => e.args.data.nodeName === '#document').length, recordedAreaViewports: +(area / (390 * 844)).toFixed(1),
        rasterTasks: ev.filter(e => e.name === 'RasterTask').length, drawFrames: ev.filter(e => e.name === 'DrawFrame').length,
        mainFrames: ev.filter(e => e.name === 'BeginMainThreadFrame').length };
    }
    r.idle3s = await trace('idle', () => p.waitForTimeout(3000));
    r.scroll = await trace('scroll', async () => { for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, i < 15 ? 60 : -60); await p.waitForTimeout(16); } await p.waitForTimeout(400); });
    if (v.id !== 'baseline-canvas') { await p.evaluate(() => document.querySelector('#muraq-btn').click()); await p.waitForTimeout(500);
      r.idleInSilence3s = await trace('silence', () => p.waitForTimeout(3000)); }
    await ctx.close();
  }
  // 3. what the reader can do with the words: select & copy, find, forced colours, zoom
  {
    const ctx = await fresh(v); const p = await ctx.newPage(); await p.goto(v.url, { waitUntil: 'load' });
    await p.evaluate(() => document.querySelector('#daily-wird .wird-entry').scrollIntoView({ block: 'start' }));
    await p.waitForFunction('window.__shown!==null', null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
    const el = p.locator('#daily-wird .wird-text .ar').first();
    r.selection = await el.evaluate(e => { const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(e); s.removeAllRanges(); s.addRange(rg);
      const q = rg.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      const out = { copied: s.toString(), matchesSource: s.toString() === e.textContent, selectedTextIsWhatIsSeen: !!hit && (hit === e || e.contains(hit)), seenAtThatPoint: hit ? hit.tagName.toLowerCase() + (hit.className && typeof hit.className === 'string' ? '.' + hit.className.split(' ')[0] : '') : null };
      s.removeAllRanges(); return out; });
    // zoom crop: the first Arabic line at 3x
    await ctx.close();
    for (const fc of ['none', 'active']) {
      const c2 = await fresh(v, { deviceScaleFactor: 3, forcedColors: fc }); const q = await c2.newPage(); await q.goto(v.url, { waitUntil: 'load' });
      await q.evaluate(() => document.querySelector('#daily-wird .wird-entry').scrollIntoView({ block: 'start' })); await q.waitForTimeout(2500);
      const target = q.locator('#daily-wird .wird-entry').first();
      await target.screenshot({ path: `${OUT}/crop-${v.id}-forced-${fc}.png` }).catch(e => (r['crop_' + fc] = 'failed: ' + e.message.split('\n')[0]));
      await c2.close();
    }
  }
}
// 4. identity between native and optical: same words, same accessibility tree, same geometry
{
  const snap = async v => { const ctx = await fresh(v); const p = await ctx.newPage(); await p.goto(v.url, { waitUntil: 'load' });
    await p.waitForFunction('window.__shown!==null'); await p.waitForTimeout(800);
    const s = { text: await p.locator('#daily-wird').innerText(), aria: await p.locator('#daily-wird').ariaSnapshot(),
      geometry: await p.evaluate(() => [...document.querySelectorAll('#daily-wird .wird-text p, #daily-wird .tashbih-wird, #muraq-btn, #daily-wird .section-head > *')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; })) };
    await ctx.close(); return s; };
  const a = await snap(VARIANTS[0]), b = await snap(VARIANTS[1]);
  report.identity_native_vs_optical = { sameText: a.text === b.text, sameAccessibilityTree: a.aria === b.aria, sameGeometry: JSON.stringify(a.geometry) === JSON.stringify(b.geometry), elementsCompared: a.geometry.length };
}
await browser.close();
fs.writeFileSync(`${OUT}/optics-report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, (k, v) => (k === 'runs' ? undefined : v), 1));

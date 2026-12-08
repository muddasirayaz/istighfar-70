// Scroll-rendering ablation on the original publication (Chromium, CDP). One run = fresh context, mobile 390x844@3x,
// CPU 4x throttle, wait for the opening veil to lift, then a synthetic touch scroll gesture with a trace.
// usage: node scroll.mjs URL VARIANT_CSS_FILE|- LABEL OUTDIR [throttle=4]
import pw from 'playwright'; import fs from 'fs';
const [url, cssFile, label, outDir, thr = '4'] = process.argv.slice(2);
const css = cssFile === '-' ? '' : fs.readFileSync(cssFile, 'utf8');
const b = await pw.chromium.launch({ args: ['--enable-gpu-benchmarking'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: process.env.THEME || 'light' });
const p = await ctx.newPage();
if (css) await p.route(u => u.pathname.endsWith('.html'), async r => { const res = await r.fetch(); let h = await res.text();
  h = h.replace('</head>', `<style id="perf-variant">${css}</style></head>`); await r.fulfill({ response: res, body: h, headers: { ...res.headers(), 'content-type': 'text/html; charset=utf-8' } }); });
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
await p.goto(url, { waitUntil: 'load' });
await p.waitForFunction(() => { const v = document.getElementById('veil'); return !v || !v.isConnected || v.classList.contains('lifted'); }, null, { timeout: 30000 });
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2500);
const anims = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => { const t = a.effect && a.effect.target; const kf = a.effect.getKeyframes ? a.effect.getKeyframes() : [];
  return { name: a.animationName || a.transitionProperty || '?', inf: a.effect.getTiming().iterations === Infinity, target: t ? (t.className && t.className.baseVal !== undefined ? t.className.baseVal : t.className || t.tagName) + (a.effect.pseudoElement || '') : '', props: [...new Set(kf.flatMap(k => Object.keys(k).filter(x => !['offset', 'easing', 'composite', 'computedOffset'].includes(x))))] }; }));
await cdp.send('LayerTree.enable'); let layers = [];
cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers; });
await p.waitForTimeout(400); await p.evaluate(() => scrollBy(0, 1)); await p.waitForTimeout(400);
const layerStats = { count: layers.filter(l => l.drawsContent).length, mpx: +(layers.filter(l => l.drawsContent).reduce((s, l) => s + l.width * l.height, 0) / 1e6).toFixed(2) };
await cdp.send('Performance.enable'); const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
await b.startTracing(p, { categories: ['benchmark', 'devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'cc'] });
const t0 = Date.now();
const how = await p.evaluate(() => new Promise(res => { const g = window.chrome && chrome.gpuBenchmarking;
  if (!g || !g.smoothScrollBy) return res('no-gpuBenchmarking');
  g.smoothScrollBy(9000, () => res('touch'), 195, 600, g.TOUCH_INPUT, 'down', 2400); }));
if (how !== 'touch') await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 700, yDistance: -9000, speed: 2400, gestureSourceType: 'mouse', repeatCount: 1 });
const wall = Date.now() - t0; const trace = JSON.parse((await b.stopTracing()).toString());
const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
const ev = trace.traceEvents; if (process.env.DUMP) { fs.writeFileSync(outDir + '/samples.json', JSON.stringify(ev.filter(e => ['PipelineReporter','EventLatency'].includes(e.name)).slice(0, 12))); const c = {}; for (const e of ev) c[e.cat + '|' + e.name + '|' + e.ph] = (c[e.cat + '|' + e.name + '|' + e.ph] || 0) + 1; fs.writeFileSync(outDir + '/names.json', JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 80))); } const st = {}; const dur = {}; const lat = {}; const lats = [];
for (const e of ev) {
  if (e.name === 'PipelineReporter' && e.ph === 'b' && e.args && e.args.frame_reporter) { const fr = e.args.frame_reporter; const s = fr.state || 'NO_STATE'; st[s] = (st[s] || 0) + 1;
    if (fr.checkerboarded_needs_raster || fr.checkerboarded_needs_record) st.checkerboarded = (st.checkerboarded || 0) + 1; if (fr.has_missing_content) st.missingContent = (st.missingContent || 0) + 1; }
  if (e.name === 'EventLatency') { const k = JSON.stringify(e.id2 || e.id); if (e.ph === 'b') { const t = e.args && e.args.event_latency && e.args.event_latency.event_type; if (t && /SCROLL_UPDATE/.test(t)) lat[k] = e.ts; } else if (e.ph === 'e' && lat[k] !== undefined) { lats.push((e.ts - lat[k]) / 1000); delete lat[k]; } }
  if (e.ph === 'X' && ['Paint', 'RasterTask', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Layerize', 'UpdateLayer', 'Commit', 'AnimationFrame', 'FunctionCall', 'ImageDecodeTask'].includes(e.name)) dur[e.name] = (dur[e.name] || 0) + (e.dur || 0) / 1000;
}
lats.sort((x, y) => x - y); const pct = q => lats.length ? +lats[Math.min(lats.length - 1, Math.floor(q * lats.length))].toFixed(1) : null;
const presented = (st.STATE_PRESENTED_ALL || 0) + (st.STATE_PRESENTED_PARTIAL || 0), dropped = st.STATE_DROPPED || 0;
const out = { label, how, wallMs: wall, frames: st, droppedPct: +(100 * dropped / Math.max(1, presented + dropped)).toFixed(1), scrollLatency: { n: lats.length, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99) },
  mainMs: { task: +((m1.TaskDuration - m0.TaskDuration) * 1000).toFixed(0), style: +((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000).toFixed(0), layout: +((m1.LayoutDuration - m0.LayoutDuration) * 1000).toFixed(0), script: +((m1.ScriptDuration - m0.ScriptDuration) * 1000).toFixed(0) },
  traceMs: Object.fromEntries(Object.entries(dur).map(([k, v]) => [k, +v.toFixed(0)])), layers: layerStats, scrolledTo: await p.evaluate(() => scrollY),
  runningAnimations: anims.length, infinite: anims.filter(a => a.inf).map(a => `${a.name}@${a.target}[${a.props.join(',')}]`) };
fs.writeFileSync(`${outDir}/${label}.json`, JSON.stringify(out, null, 1)); console.log(JSON.stringify({ label, droppedPct: out.droppedPct, lat: out.scrollLatency, frames: st, main: out.mainMs, trace: out.traceMs, layers: layerStats, inf: out.infinite.length }));
await b.close();

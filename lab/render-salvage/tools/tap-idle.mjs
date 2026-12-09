// Tap-to-frame latency in the counting room (40 taps) and idle main-thread time (30 s, no input), Chromium, CPU throttled 4x.
// Pages: the original (8793), render salvage and modules (8795). Latency = rAF time of the first frame after the tap's handlers - the tap's event time.
import pw from 'playwright';
const PAGES = { original: 'http://127.0.0.1:8793/weekly-awraad/index.html', salvage: 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html', modules: 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html' };
const b = await pw.chromium.launch(); const R = {};
for (const [name, url] of Object.entries(PAGES)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
  await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(8000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // idle: 30 s, no input
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await p.waitForTimeout(30000);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  R[name] = { idleTaskMsPerS: +(1000 * (m1.TaskDuration - m0.TaskDuration) / 30).toFixed(1), idleScriptMsPerS: +(1000 * (m1.ScriptDuration - m0.ScriptDuration) / 30).toFixed(1), idleLayoutsPerS: +((m1.LayoutCount - m0.LayoutCount) / 30).toFixed(2), idleRecalcPerS: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / 30).toFixed(2) };
  // taps in the counting room
  await p.evaluate(() => { const b = document.querySelector('[data-key="tahlil"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__lat = []; addEventListener('click', e => { const t = e.timeStamp; requestAnimationFrame(ts => window.__lat.push(ts - t)); }, true); });
  const s = await p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
  for (let i = 0; i < 40; i++) { await p.mouse.click(s[0], s[1]); await p.waitForTimeout(350); }
  const lat = (await p.evaluate(() => window.__lat)).sort((a, b) => a - b), q = x => +lat[Math.min(lat.length - 1, Math.floor(x * lat.length))].toFixed(1);
  Object.assign(R[name], { taps: lat.length, tapP50: q(.5), tapP95: q(.95), tapMax: q(1) });
  await ctx.close();
}
console.log(JSON.stringify(R, null, 1)); await b.close();

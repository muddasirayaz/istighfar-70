// Idle main-thread time at reading positions (Chromium, 4x): title page, a section head on screen, the middle of a long section.
import pw from 'playwright';
const [url = 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'] = process.argv.slice(2);
const POS = [['top', null], ['head', '#daily-wird .section-head'], ['mid', '#daily-wird .wird-entry:nth-of-type(3)']];
const b = await pw.chromium.launch(); const R = {};
for (const [k, sel] of POS) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
  await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(2000);
  if (sel) await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
  await p.waitForTimeout(6000); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.waitForTimeout(1000);
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])); await p.waitForTimeout(12000);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  R[k] = { taskMsPerS: +(1000 * (m1.TaskDuration - m0.TaskDuration) / 12).toFixed(1), recalcPerS: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / 12).toFixed(1),
    running: await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName).join(',')) };
  await ctx.close();
}
console.log(JSON.stringify(R, null, 1)); await b.close();

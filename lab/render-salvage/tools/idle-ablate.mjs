// Idle cost by animation group: pause one group at a time (Web Animations pause), 12 s windows at 4x CPU throttle.
import pw from 'playwright';
const [url = 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'] = process.argv.slice(2);
const G = ['none', 'rosette-pulse', 'gold-travel', 'star-drift', 'zw-breathe', 'prog-gleam', 'mote-float', 'all'];
const b = await pw.chromium.launch(); const R = {};
for (const g of G) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
  await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(7000);
  await p.evaluate(g => document.getAnimations().forEach(a => { if (g === 'all' || a.animationName === g) a.pause(); }), g);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.waitForTimeout(1000);
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])); await p.waitForTimeout(12000);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  R['paused:' + g] = { taskMsPerS: +(1000 * (m1.TaskDuration - m0.TaskDuration) / 12).toFixed(1), recalcPerS: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / 12).toFixed(1), layoutPerS: +((m1.LayoutCount - m0.LayoutCount) / 12).toFixed(1) };
  await ctx.close();
}
console.log(JSON.stringify(R, null, 1)); await b.close();

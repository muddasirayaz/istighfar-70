// The 7 s opening: deterministic frames (every animation paused at the same moment), lift time unaltered, light-layer alignment.
import pw from 'playwright'; import fs from 'fs';
const [eng = 'chromium', out = '/home/claude/scratch/mods/o7'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html'; const b = await pw[eng].launch(); const R = { eng };
for (const [scheme, rm] of [['light', 'no-preference'], ['dark', 'no-preference'], ['light', 'reduce']]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: rm }); const p = await ctx.newPage();
  await p.addInitScript(() => { Object.defineProperty(window, '__labOpenMs', { get() { return 600000; }, set() {} }); });   // hold the veil for frames
  await p.goto(URL); await p.waitForSelector('.lob-wrap'); await p.waitForTimeout(400);
  const tag = `${scheme}${rm === 'reduce' ? '-rm' : ''}`;
  for (const t of [800, 1600, 2500, 3400, 4300, 5000, 5800, 6600]) {
    await p.evaluate(t => document.getAnimations().forEach(a => { a.pause(); a.currentTime = t - (a.startTime || 0) > 0 ? t : t; }), t);
    await p.waitForTimeout(120); await p.screenshot({ path: `${out}/${eng}-${tag}-${t}.png`, clip: { x: 0, y: 260, width: 390, height: 330 } });
  }
  if (rm !== 'reduce' && scheme === 'light') {   // alignment: with the beam over the middle, the light letters must sit exactly on the gold ones
    R.align = await p.evaluate(() => { document.getAnimations().forEach(a => { a.pause(); a.currentTime = 5000; });
      const base = document.querySelector('.lab-open-basmala use:nth-of-type(5)').getBoundingClientRect(), lt = document.querySelector('.lob-light use:nth-of-type(5)').getBoundingClientRect();
      return { dx: +(lt.left - base.left).toFixed(2), dy: +(lt.top - base.top).toFixed(2), dw: +(lt.width - base.width).toFixed(2) }; });
  }
  await ctx.close();
}
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.addInitScript(() => { window.__liftAt = 0; new MutationObserver(() => { const v = document.getElementById('veil'); if (v && v.classList.contains('lifted') && !window.__liftAt) window.__liftAt = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 });
  R.liftAt = await p.evaluate(() => Math.round(window.__liftAt)); await ctx.close(); }
console.log(JSON.stringify(R)); await b.close();

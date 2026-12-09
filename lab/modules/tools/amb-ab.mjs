// Per-hour exactness of the pre-blended paper layers: same page, render-salvage style on / off (original blend stack) / on.
import pw from 'playwright';
const [eng = 'chromium', out = '/home/claude/scratch/mods/amb'] = process.argv.slice(2);
const b = await pw[eng].launch({ args: eng === 'chromium' ? ['--force-color-profile=srgb'] : [] });
for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', colorScheme: theme, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(2500);
  // the paper SVGs' sizing (WebKit wrap) lives in the render-salvage style: keep it while that style is switched off
  await p.addStyleTag({ content: '.paper-svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }' });
  for (const h of ['dawn', 'day', 'dusk', 'night']) {
    await p.evaluate(h => { window.__labHour = h; window.__zwLightNow(); }, h); await p.waitForTimeout(2500);
    const set = on => p.evaluate(on => { document.getElementById('render-salvage').media = on ? '' : 'not all'; }, on);
    await p.screenshot({ path: `${out}/${eng}-${theme}-${h}-A.png` });
    await set(false); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${eng}-${theme}-${h}-B.png` });
    await set(true); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${eng}-${theme}-${h}-C.png` });
  }
  await ctx.close();
}
await b.close();

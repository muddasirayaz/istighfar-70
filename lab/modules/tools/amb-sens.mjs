// Sensitivity: at night (light theme), force the day pre-blend values; the same A/B must now show a difference.
import pw from 'playwright';
const b = await pw.chromium.launch({ args: ['--force-color-profile=srgb'] }); const D = '/home/claude/scratch/mods/amb';
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: 'light', reducedMotion: 'reduce' }); const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(2500);
await p.evaluate(() => { window.__labHour = 'night'; window.__zwLightNow(); const s = document.createElement('style'); s.id = 'stale'; s.textContent = 'html[data-mod-light] { --rs-a:#7D6243 !important; --rs-b:#6E5B3F !important; --rs-mottle:url(#m-l) !important; }'; document.head.append(s); });
await p.waitForTimeout(2500); await p.screenshot({ path: `${D}/sens-A.png` });
await p.evaluate(() => { document.getElementById('render-salvage').media = 'not all'; }); await p.waitForTimeout(700); await p.screenshot({ path: `${D}/sens-B.png` });
await b.close();

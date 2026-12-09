// Pixel A/B of the text-filter replacements, same page: off / on / off; separately E1 (filters on transparent text) and E2 (text-shadow).
import pw from 'playwright'; import fs from 'fs';
const [eng = 'chromium'] = process.argv.slice(2); const out = '/home/claude/scratch/abl/px'; fs.mkdirSync(out, { recursive: true });
const E = { E1: 'html.zw-hand-ok .ar, html.zw-hand-ok .section-title-ar, html.zw-hand-ok .zawiyah-ar, html.zw-hand-ok .main-subtitle, html.zw-hand-ok .bismillah { filter: none !important; }',
            E2: '.transl, .section-title-en, .main-title { filter: none !important; text-shadow: .2px .3px .6px rgba(10,8,4,.14); }' };
const b = await pw[eng].launch();
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 });
  for (const [where, sel] of [['top', null], ['wird', '#daily-wird .wird-entry']]) {
    if (sel) { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start' }), sel); }
    await p.waitForTimeout(5000);
    for (const k of ['E1', 'E2']) {
      const shot = async n => p.screenshot({ path: `${out}/${eng}-${scheme}-${where}-${k}-${n}.png` });
      await shot('A'); await p.evaluate(c => { const s = document.createElement('style'); s.id = 'abl'; s.textContent = c; document.head.appendChild(s); }, E[k]); await p.waitForTimeout(500); await shot('B');
      await p.evaluate(() => document.getElementById('abl').remove()); await p.waitForTimeout(500); await shot('C');
    }
  }
  await ctx.close();
}
await b.close();

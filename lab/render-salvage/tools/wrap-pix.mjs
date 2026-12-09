// The wrap changes no pixel: pre vs post at the top of the page and at a scrolled offset, fixed clock, both themes.
import pw from 'playwright';
const [eng = 'chromium'] = process.argv.slice(2); const out = '/home/claude/scratch/wrap'; const b = await pw[eng].launch();
for (const scheme of ['light', 'dark']) for (const v of ['pre', 'post']) for (const rep of [1, 2]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
  await p.goto(`http://127.0.0.1:8795/weekly-awraad/${v === 'pre' ? '_pre-wrap.html' : 'lab-render-salvage.html'}`);
  await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/${eng}-${scheme}-${v}-${rep}-top.png` });
  await ctx.close();
}
await b.close();

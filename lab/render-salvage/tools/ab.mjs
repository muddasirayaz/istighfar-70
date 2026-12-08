// Same-page A/B: at each scroll offset, screenshot the lab page with its render-salvage stylesheet on, then off
// (which restores the original blend stack exactly), without moving. usage: node perf-ab.mjs URL OUT engine w h theme
import pw from 'playwright'; import fs from 'fs';
const [url, out, eng, w, h, theme] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: theme })).newPage();
await p.goto(url); await p.waitForFunction(() => { const v = document.getElementById('veil'); return !v || !v.isConnected || v.classList.contains('lifted'); }, null, { timeout: 30000 });
await p.addStyleTag({ content: '.dust-mote{display:none!important}' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2000);
const H = await p.evaluate(() => document.documentElement.scrollHeight); const tag = `${eng}-${theme}-${w}`;
for (const y of [0, 2400, 7000, 15000, 40000, H - +h]) {
  await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(2500);
  for (const [on, k] of [[false, 'orig'], [true, 'lab'], [false, 'orig2']]) { await p.evaluate(on => { document.getElementById('render-salvage').media = on ? 'all' : 'not all'; }, on); await p.waitForTimeout(250);
    await p.screenshot({ path: `${out}/${k}-${tag}-y${y}.png`, animations: 'disabled' }); }
}
await p.evaluate(() => { document.getElementById('render-salvage').media = 'all'; }); console.log(tag, H); await b.close();

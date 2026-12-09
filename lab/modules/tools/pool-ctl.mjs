// Pool contrast vs the book's own silence (ring module off), same page, same hour: text and background shots for 3 elements.
import pw from 'playwright'; import fs from 'fs';
const [eng = 'chromium', out = '/home/claude/scratch/mods/h2'] = process.argv.slice(2);
const b = await pw[eng].launch(); const res = {};
for (const ring of [1, 0]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.addInitScript(r => { try { localStorage.setItem('lab-rs-mods', JSON.stringify({ ring: r })); } catch (e) {} }, ring);
  const p = await ctx.newPage(); await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__labHour = 'day'; window.__zwLightNow(); const m = document.querySelector('.muraqabah'); m.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('muraq-btn').click()); await p.waitForTimeout(3800);
  const boxes = await p.evaluate(() => ['.muraqabah-desc', '.muraqabah-label', '#muraq-btn'].map(s => { const r = document.querySelector('#daily-wird ' + s).getBoundingClientRect(); return { s, x: r.left, y: r.top, w: r.width, h: r.height }; }));
  fs.writeFileSync(`${out}/${eng}-ctl${ring}-T.png`, await p.screenshot());
  await p.addStyleTag({ content: '#daily-wird .muraqabah-desc, #daily-wird .muraqabah-label, #muraq-btn { color: transparent !important; }' }); await p.waitForTimeout(300);
  fs.writeFileSync(`${out}/${eng}-ctl${ring}-B.png`, await p.screenshot()); res[ring] = boxes; await ctx.close();
}
console.log(JSON.stringify(res)); await b.close();

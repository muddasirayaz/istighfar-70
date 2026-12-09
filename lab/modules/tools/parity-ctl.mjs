// Modules off == render salvage: same page, same counting room, same silence behaviour; toolbar (which carries the Lab button) masked.
import pw from 'playwright';
const [eng = 'chromium', out = '/home/claude/scratch/mods/off'] = process.argv.slice(2);
const urls = { rs: 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html', off: "http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html" };
const b = await pw[eng].launch(); const res = {};
for (const [k, url] of Object.entries(urls)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: eng !== 'firefox', serviceWorkers: 'block', colorScheme: 'light' });
  await ctx.addInitScript(() => { try { localStorage.setItem('lab-rs-mods', '{"light":0,"lectern":0,"ring":0,"steady":0}'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(4000);
  const r = { errs };
  r.attrs = await p.evaluate(() => [...document.documentElement.attributes].map(a => a.name).filter(n => n.startsWith('data-mod')));
  r.tb = await p.evaluate(() => { const t = document.getElementById('mode-label').closest('[role="toolbar"], nav, header, .toolbar') || document.getElementById('mode-label').parentElement.parentElement; const q = t.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
  await p.screenshot({ path: `${out}/${eng}-${k}-top.png` });
  await p.evaluate(() => { const b = document.querySelector('[data-key="istighfar"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(900);
  const box = await p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
  for (let i = 0; i < 5; i++) await p.mouse.click(box[0], box[1]);
  await p.waitForTimeout(900);
  r.focus = await p.evaluate(() => { const f = document.querySelector('.focus'); return { lectern: f.classList.contains('lectern'), frame: !!f.querySelector('.lec-frame'), n: JSON.parse(localStorage.getItem('lab-rs-raqq_counts_v1') || '{}').istighfar }; });
  await p.screenshot({ path: `${out}/${eng}-${k}-focus.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.evaluate(() => { const m = document.getElementById('muraq-btn'); m.scrollIntoView(); m.click(); }); await p.waitForTimeout(1200);
  await p.reload(); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
  r.afterReload = await p.evaluate(() => ({ left: window.__zw.silence(), key: localStorage.getItem('lab-rs-silence-end') }));
  res[k] = r; await ctx.close();
}
console.log(JSON.stringify(res)); await b.close();

// Storage refused: the count still works for the visit and the reader is told once (Steady on); nothing is said with it off.
import pw from 'playwright';
const [eng = 'chromium'] = process.argv.slice(2); const b = await pw[eng].launch(); const R = { eng };
for (const steady of [1, 0]) { const ctx = await b.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript(s => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/raqq_counts_v1$/.test(k)) throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
    if (!s) try { real.call(localStorage, 'lab-rs-mods', JSON.stringify({ steady: 0 })); } catch (e) {} }, steady);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 });
  R['steady' + steady] = await p.evaluate(() => { const Z = window.__zwCount, c = Z.list().find(c => c.key === 'istighfar'); Z.set(c, 1); Z.set(c, 2); Z.set(c, 3); const n = document.querySelectorAll('.lab-refused'); return { n: Z.n(c), notices: n.length, text: n[0] ? n[0].textContent : '' }; }); R['errors' + steady] = errs; await ctx.close(); }
console.log(JSON.stringify(R)); await b.close(); process.exit(R.steady1.n === 3 && R.steady1.notices === 1 && R.steady0.notices === 0 ? 0 : 1);

// Opening (frames over 3.5 s, lift time, both themes) and the sitting key (progress per dhikr, the moment, dismissal, off = nothing).
import pw from 'playwright';
const [eng = 'chromium', out = '/home/claude/scratch/mods/ok'] = process.argv.slice(2);
const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html';
const b = await pw[eng].launch(); const R = { eng }; const errs = [];
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__liftAt = null; new MutationObserver(() => { const v = document.getElementById('veil'); if (v && v.classList.contains('lifted') && !window.__liftAt) window.__liftAt = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  p.goto(URL); const t0 = Date.now(); const frames = [];
  for (const t of [350, 900, 1450, 2000, 2600, 3300]) { const w = t - (Date.now() - t0); if (w > 0) await p.waitForTimeout(w); try { await p.screenshot({ path: `${out}/${eng}-${scheme}-open-${t}.png` }); frames.push(t); } catch (e) { frames.push('x' + t); } }
  await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 });
  R['open_' + scheme] = { liftAt: await p.evaluate(() => Math.round(window.__liftAt)), frames };
  await ctx.close();
}
// the key
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: eng !== 'firefox', serviceWorkers: 'block' }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1000);
  const key = () => p.evaluate(() => { const k = document.querySelector('.lab-key'); return { on: [...k.querySelectorAll('.ks')].map(x => x.classList.contains('on')), kept: k.classList.contains('kept'), cap: k.querySelector('.lab-key-cap').textContent, label: k.getAttribute('aria-label'), shown: getComputedStyle(k).display !== 'none' }; });
  R.keyStart = await key();
  const set = (k, n) => p.evaluate(([k, n]) => window.__zwCount.set(window.__zwCount.list().filter(c => c.key === k)[0], n), [k, n]);
  await set('istighfar', 100); await set('tahlil', 100); await p.waitForTimeout(300); R.keyTwo = await key();
  await p.evaluate(() => document.querySelector('#daily-wird .section-head').scrollIntoView({ block: 'center' })); await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/${eng}-key-two.png` });
  await set('salawat', 100); await p.waitForTimeout(3200);
  R.moment = await p.evaluate(() => { const m = document.querySelector('.lkm'); return m ? { cap: m.querySelector('.lkm-cap').textContent, date: m.querySelector('.lkm-date').textContent, role: m.getAttribute('role') } : null; });
  await p.screenshot({ path: `${out}/${eng}-key-moment.png` });
  await p.mouse.click(195, 420); await p.waitForTimeout(900);
  R.afterDismiss = { gone: await p.evaluate(() => !document.querySelector('.lkm')), key: await key() };
  await p.screenshot({ path: `${out}/${eng}-key-kept.png` });
  // the same sitting again (reset one, complete again): the book keeps a sitting once, so no second moment
  await set('salawat', 99); await set('salawat', 100); await p.waitForTimeout(800); R.noSecondMoment = await p.evaluate(() => !document.querySelector('.lkm'));
  // switch off: nothing shown
  await p.evaluate(() => { document.documentElement.removeAttribute('data-mod-key'); document.dispatchEvent(new CustomEvent('lab:mods')); }); R.keyOff = (await key()).shown;
  await ctx.close(); }
R.errors = errs; console.log(JSON.stringify(R)); await b.close();

// Closure packet checks: glyph table transport (bin used; bin missing -> JSON fallback, Arabic still carved), Lab sheet fit,
// key repaints only at thresholds (taps below target do not repaint).
import pw from 'playwright';
const [eng = 'webkit'] = process.argv.slice(2); const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html'; const b = await pw[eng].launch(); const R = { eng }; const errs = [];
for (const binOk of [true, false]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const req = []; p.on('request', r => { if (/qr\/glyphs\./.test(r.url())) req.push(r.url().split('/').pop()); });
  if (!binOk) await p.route('**/qr/glyphs.bin', r => r.fulfill({ status: 404, body: '' }));
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.waitForTimeout(6000);
  R[binOk ? 'binServed' : 'bin404'] = { requests: req, carved: await p.evaluate(() => document.querySelectorAll('.ink-canvas-wrap canvas').length), qlog: await p.evaluate(() => (window.HAND_QLOG && HAND_QLOG.on) || null) };
  await ctx.close();
}
for (const [w, h] of [[320, 480], [844, 390], [390, 844]]) { const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.click('#lab-btn'); await p.waitForTimeout(300);
  R['sheet' + w + 'x' + h] = await p.evaluate(() => { const s = document.querySelector('.lab-sheet'), r = s.getBoundingClientRect(); const last = [...s.querySelectorAll('button, input')].pop(); s.scrollTop = 1e5; const lr = last.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), scrolls: s.scrollHeight > s.clientHeight, lastReachable: lr.bottom <= innerHeight + 1 && lr.top >= 0 }; });
  await ctx.close(); }
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 });
  R.keyRepaints = await p.evaluate(() => { const k = document.querySelector('.lab-key'); let n = 0; new MutationObserver(() => n++).observe(k, { attributes: true, subtree: true, childList: true, characterData: true });
    const c = window.__zwCount.list().find(c => c.key === 'istighfar'); for (let i = 1; i <= 99; i++) window.__zwCount.set(c, i); return new Promise(r => setTimeout(() => { const below = n; window.__zwCount.set(c, 100); setTimeout(() => r({ below99: below, atTarget: n - below, squareOn: k.querySelector('.ks0').classList.contains('on') }), 50); }, 50)); });
  await ctx.close(); }
R.errors = errs; console.log(JSON.stringify(R)); await b.close();

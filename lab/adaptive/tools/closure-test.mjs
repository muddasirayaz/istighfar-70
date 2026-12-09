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
  // repaint CALLS of the key (lab instrumentation window.__labKeyPaints), each count in its own task
  R.keyRepaints = await p.evaluate(async () => { const k = document.querySelector('.lab-key'), c = window.__zwCount.list().find(c => c.key === 'istighfar'), tick = () => new Promise(r => setTimeout(r, 0));
    const p0 = window.__labKeyPaints || 0; for (let i = 1; i <= 99; i++) { window.__zwCount.set(c, i); await tick(); } const below = (window.__labKeyPaints || 0) - p0;
    window.__zwCount.set(c, 100); await tick(); return { below99: below, atTarget: (window.__labKeyPaints || 0) - p0 - below, squareOn: k.querySelector('.ks0').classList.contains('on'), measure: 'paint() calls' }; });
  // the Lab sheet's scrim: a tap on the page behind closes the sheet and does nothing else
  R.scrim = await p.evaluate(async () => { document.getElementById('lab-btn').click(); await new Promise(r => setTimeout(r, 100)); const sc = document.querySelector('.lab-scrim'), shown = !sc.hidden;
    const el = document.elementFromPoint(innerWidth / 2, 60); el.click(); await new Promise(r => setTimeout(r, 100)); return { shown, hitScrim: el === sc, sheetClosed: document.querySelector('.lab-sheet').hidden }; });
  await ctx.close(); }
R.errors = errs; console.log(JSON.stringify(R)); await b.close();
const ok = !errs.length && R.keyRepaints.below99 === 0 && R.keyRepaints.atTarget === 1 && R.scrim.hitScrim && R.scrim.sheetClosed; process.exit(ok ? 0 : 1);

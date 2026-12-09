// Fixes for the independent review of 0d8c7a5 (13 findings + 1 suspected): each test reproduces the reviewer's repro.
import pw from 'playwright';
const [eng = 'chromium'] = process.argv.slice(2);
const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html', RS = 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html';
const b = await pw[eng].launch(); const R = { eng }; const errs = [];
const mk = (o = {}) => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: eng !== 'firefox', serviceWorkers: 'block', ...o });
const page = async (ctx, url = URL) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1200); return p; };
const openRoom = (p, k = 'istighfar') => p.evaluate(k => { const b = document.querySelector('[data-key="' + k + '"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); }, k);
const n = (p, k = 'istighfar') => p.evaluate(k => window.__zwCount.n(window.__zwCount.list().filter(c => c.key === k)[0]), k);
const stored = (p, k = 'istighfar') => p.evaluate(k => (JSON.parse(localStorage.getItem('lab-rs-raqq_counts_v1') || '{}'))[k] || 0, k);
const hold = (p, key, reps) => p.evaluate(([key, reps]) => { const t = document.activeElement || document.body;
  const ev = (type, repeat) => t.dispatchEvent(new KeyboardEvent(type, { key, code: key === ' ' ? 'Space' : key, repeat, bubbles: true, cancelable: true }));
  ev('keydown', false); for (let i = 0; i < reps; i++) ev('keydown', true); ev('keyup', false); }, [key, reps]);
const strand = p => p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
const L = h => { const c = h.match(/\d+/g).slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const CR = (a, b) => { const x = L(a), y = L(b); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };

// 1 + 2: two tabs, fast taps with the other tab busy; and the real book's key written in another tab
{ const ctx = await mk(); const A = await page(ctx); const B = await page(ctx);
  await openRoom(A); await A.waitForTimeout(700); const s = await strand(A);
  B.evaluate(() => { const t = performance.now(); while (performance.now() - t < 1500); });   // B busy, not awaited
  for (let i = 0; i < 10; i++) { await A.mouse.click(s[0], s[1]); await A.waitForTimeout(120); }
  await A.waitForTimeout(2500);
  R.twoTabs = { A: await n(A), B: await n(B), stored: await stored(A) };
  for (let i = 0; i < 10; i++) await A.mouse.click(s[0], s[1]);   // as fast as the harness can
  await A.waitForTimeout(2500); R.twoTabsFast = { A: await n(A), B: await n(B), stored: await stored(A) };
  await B.evaluate(() => localStorage.setItem('raqq_counts_v1', JSON.stringify({ istighfar: 5, tahlil: 7 }))); await A.waitForTimeout(800);
  R.realKeyIgnored = { A: await n(A), Atahlil: await n(A, 'tahlil'), stored: await stored(A) };
  await B.evaluate(() => localStorage.removeItem('raqq_counts_v1')); await ctx.close(); }

// 3 + suspected: status line type and pool; role before text
{ const ctx = await mk(); const p = await page(ctx);
  R.roleAtLoad = await p.evaluate(() => document.getElementById('muraq-time').getAttribute('role'));
  await p.evaluate(() => document.querySelector('.muraqabah').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('muraq-btn').click()); await p.waitForTimeout(1500);
  R.statusLine = await p.evaluate(() => { const t = document.getElementById('muraq-time'), cs = getComputedStyle(t), r = t.getBoundingClientRect(), s = document.documentElement.style;
    const px = parseFloat(s.getPropertyValue('--lab-pool-x')), py = parseFloat(s.getPropertyValue('--lab-pool-y')), pw = parseFloat(s.getPropertyValue('--lab-pool-w')), ph = parseFloat(s.getPropertyValue('--lab-pool-h'));
    const inPool = (x, y) => ((x - px) / pw) ** 2 + ((y - py) / ph) ** 2 <= 1;
    return { text: t.textContent, fontPx: parseFloat(cs.fontSize), lines: Math.round(r.height / parseFloat(cs.lineHeight)), inPool: inPool(r.left, r.top) && inPool(r.right, r.bottom) && inPool(r.left, r.bottom) && inPool(r.right, r.top) }; });
  await p.evaluate(() => document.getElementById('muraq-btn').click()); await p.waitForTimeout(300);
  // 11: a resumed end more than three minutes away is not a silence
  await p.evaluate(() => localStorage.setItem('lab-rs-silence-end', String(Date.now() + 3600e3))); await p.reload(); await p.waitForFunction(() => !document.getElementById('veil')); await p.waitForTimeout(800);
  R.resumeCapped = { left: await p.evaluate(() => window.__zw.silence()), key: await p.evaluate(() => localStorage.getItem('lab-rs-silence-end')) };
  await p.evaluate(() => localStorage.setItem('lab-rs-silence-end', String(Date.now() + 120e3))); await p.reload(); await p.waitForFunction(() => !document.getElementById('veil')); await p.waitForTimeout(800);
  R.resumeNormal = await p.evaluate(() => window.__zw.silence());
  await ctx.close(); }

// 4, 5, 9, 6, 10: lectern
for (const scheme of ['light', 'dark']) {
  const ctx = await mk({ colorScheme: scheme }); const p = await page(ctx); await openRoom(p); await p.waitForTimeout(700); const s = await strand(p);
  if (scheme === 'light') {
    await p.mouse.click(s[0], s[1]); await p.waitForTimeout(200); await p.focus('.lec-undo'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    R.undoToZero = await p.evaluate(() => ({ n: window.__zwCount.n(window.__zwCount.list()[0]) >= 0, focus: document.activeElement.className, ariaDisabled: document.querySelector('.lec-undo').getAttribute('aria-disabled') }));
    await p.evaluate(() => document.activeElement.blur()); await hold(p, ' ', 20); R.heldSpaceBodyInRoom = await n(p);
    await hold(p, 'Backspace', 20);
  }
  const need = 100 - (await n(p)); for (let i = 0; i < need; i++) await p.mouse.click(s[0], s[1]);
  await p.waitForTimeout(500); R['next_' + scheme] = {};
  for (const h of ['dawn', 'day', 'dusk', 'night']) { await p.evaluate(h => { window.__labHour = h; window.__zwLightNow(); }, h); await p.waitForTimeout(150);
    R['next_' + scheme][h] = await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('.lec-next')); return [cs.color, cs.backgroundColor]; }); }
  for (const h in R['next_' + scheme]) R['next_' + scheme][h] = CR(...R['next_' + scheme][h]);
  if (scheme === 'light') {
    await p.click('.lec-next'); await p.waitForTimeout(700); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    R.focusAfterNext = await p.evaluate(() => { const a = document.activeElement; return { key: a.getAttribute('data-key') || (a.closest('[data-key]') || {}).dataset?.key, y: Math.round(a.getBoundingClientRect().top) }; });
    // into the silence page: Tab stays inside; a held Enter on Begin starts it once
    await openRoom(p, 'salawat'); await p.waitForTimeout(600); const s2 = await strand(p); for (let i = 0; i < 100; i++) await p.mouse.click(s2[0], s2[1]); await p.waitForTimeout(400);
    await p.click('.lec-next'); await p.waitForTimeout(600);
    const seen = []; for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => document.activeElement.className || document.activeElement.tagName)); }
    R.silenceTabTrap = seen;
    if (eng === 'chromium') {   // trusted auto-repeat of Enter on Begin: 1 press + 9 repeats; it must start once (running), not toggle 10 times (stopped)
      await p.focus('.lec-sbtn'); const cdp = await ctx.newCDPSession(p);
      const key = (type, autoRepeat) => cdp.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined, autoRepeat });
      await key('keyDown', false); for (let i = 0; i < 9; i++) await key('keyDown', true); await key('keyUp', false); await p.waitForTimeout(500);
      R.heldEnterBegin = await p.evaluate(() => window.__zw.silence());
      await p.evaluate(() => document.documentElement.removeAttribute('data-mod-steady')); await p.evaluate(() => document.querySelector('.lec-sbtn').click()); await p.waitForTimeout(300);
      await key('keyDown', false); for (let i = 0; i < 9; i++) await key('keyDown', true); await key('keyUp', false); await p.waitForTimeout(500);
      R.heldEnterBegin_off_control = await p.evaluate(() => window.__zw.silence());
    }
  }
  await ctx.close(); }

// 7: lectern switched off while the room is open; then a resize
{ const ctx = await mk(); const p = await page(ctx); await openRoom(p); await p.waitForTimeout(700);
  await p.evaluate(() => { document.documentElement.removeAttribute('data-mod-lectern'); document.dispatchEvent(new CustomEvent('lab:mods')); });
  await p.setViewportSize({ width: 400, height: 820 }); await p.waitForTimeout(400);
  R.lecternOffLive = await p.evaluate(() => { const f = document.querySelector('.focus'); return { cls: f.className, frame: !!f.querySelector('.lec-frame'), head: !!f.querySelector('.lec-head'), acts: !!f.querySelector('.lec-acts') }; });
  await ctx.close(); }

// 8: the hour is one cut (no transition on the page surface)
{ const ctx = await mk(); const p = await page(ctx);
  R.htmlTransition = await p.evaluate(() => getComputedStyle(document.documentElement).transitionDuration);
  await p.evaluate(() => { window.__labHour = 'night'; window.__zwLightNow(); }); await p.waitForTimeout(60);
  R.hourCut = await p.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()]);
  await ctx.close(); }

// 12 + 13: toolbar width = render salvage at 390 and 320; Lab sheet focus stays in; aria-expanded from the start
for (const w of [390, 320]) { const ctx = await mk({ viewport: { width: w, height: 760 } }); const out = {};
  for (const [k, u] of [['mods', URL], ['rs', RS]]) { const p = await page(ctx, u);
    out[k] = await p.evaluate(() => { const t = document.getElementById('mode-label').closest('.toolbar'); return [t.scrollWidth, t.clientWidth]; });
    if (k === 'mods' && w === 390) { R.labExpandedAtLoad = await p.evaluate(() => document.getElementById('lab-btn').getAttribute('aria-expanded'));
      await p.click('#lab-btn'); await p.waitForTimeout(300); const seen = new Set(); for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => !!document.activeElement.closest('.lab-sheet'))); } R.labSheetTrap = [...seen]; }
    await p.close(); }
  R['toolbar' + w] = out; await ctx.close(); }
R.errors = errs; console.log(JSON.stringify(R)); await b.close();

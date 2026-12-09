// Harvest II acceptance: held key counts once (with control: module off over-counts), multi-tab sync (with control), silence
// pool + status lines (start, end early, resume after reload, completed while away), lectern silence lamp, colophon light line,
// lighting steps aside under forced colours / more contrast. One engine per run.
import pw from 'playwright';
const [eng = 'chromium', out = '/home/claude/scratch/mods/h2'] = process.argv.slice(2);
const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html';
const b = await pw[eng].launch(); const R = { eng }; const errs = [];
const ready = async p => { await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1200); };
const mk = async (opts = {}) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: eng !== 'firefox', serviceWorkers: 'block', ...opts }); return ctx; };
const page = async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await ready(p); return p; };
const openRoom = p => p.evaluate(() => { const b = document.querySelector('[data-key="istighfar"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); });
const n = (p, k = 'istighfar') => p.evaluate(k => { const c = window.__zwCount.list().filter(c => c.key === k)[0]; return window.__zwCount.n(c); }, k);
// a held key: one keydown, then auto-repeats (repeat:true), then keyup -- dispatched where the focus is
const hold = (p, key, reps) => p.evaluate(([key, reps]) => { const t = document.activeElement || document.body;
  const ev = (type, repeat) => t.dispatchEvent(new KeyboardEvent(type, { key, code: key === ' ' ? 'Space' : key, repeat, bubbles: true, cancelable: true }));
  ev('keydown', false); for (let i = 0; i < reps; i++) ev('keydown', true); ev('keyup', false); }, [key, reps]);

// 1. held key, module on vs off (control)
{ const ctx = await mk(); const p = await page(ctx); await openRoom(p); await p.waitForTimeout(800);
  await hold(p, ' ', 20); R.heldSpace_on = await n(p);
  await hold(p, 'Backspace', 20); R.heldBack_on = await n(p);
  await p.evaluate(() => document.documentElement.removeAttribute('data-mod-steady'));
  await hold(p, ' ', 20); R.heldSpace_off_control = await n(p);
  if (eng === 'chromium') {   // trusted auto-repeat of Enter on a page counter button (the browser's own activation)
    await p.evaluate(() => document.documentElement.setAttribute('data-mod-steady', '')); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    const k = await p.evaluate(() => { const b = document.querySelector('.tashbih[data-key="tahlil"], [data-key="tahlil"]'); b.scrollIntoView({ block: 'center' }); b.focus(); return { tag: b.tagName, cls: b.className }; });
    const cdp = await ctx.newCDPSession(p); const base = await n(p, 'tahlil');
    const key = (type, autoRepeat) => cdp.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined, autoRepeat });
    await key('keyDown', false); for (let i = 0; i < 15; i++) await key('keyDown', true); await key('keyUp', false); await p.waitForTimeout(400);
    R.trustedEnter_on = { target: k, delta: (await n(p, 'tahlil')) - base };
    await p.evaluate(() => document.documentElement.removeAttribute('data-mod-steady')); const b2 = await n(p, 'tahlil');
    await key('keyDown', false); for (let i = 0; i < 15; i++) await key('keyDown', true); await key('keyUp', false); await p.waitForTimeout(400);
    R.trustedEnter_off_control = (await n(p, 'tahlil')) - b2;
  }
  await ctx.close(); }

// 2. multi-tab sync, with control
{ const ctx = await mk(); const A = await page(ctx); const B = await page(ctx);
  await openRoom(A); await A.waitForTimeout(800); const box = await A.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
  for (let i = 0; i < 3; i++) await A.mouse.click(box[0], box[1]); await A.waitForTimeout(600);
  R.sync = { A: await n(A), B: await n(B), Bview: await B.evaluate(() => { const e = document.querySelector('[data-key="istighfar"]').closest('.wird-entry, .passage'); return (e.querySelector('.tb-n, .count-badge, .tasbih') || {}).textContent; }) };
  await B.evaluate(() => document.documentElement.removeAttribute('data-mod-steady'));
  for (let i = 0; i < 2; i++) await A.mouse.click(box[0], box[1]); await A.waitForTimeout(600);
  R.sync_off_control = { A: await n(A), B: await n(B) };
  await ctx.close(); }

// 3. silence on the page: pool, lines; end early; reload resume; completed while away
{ const ctx = await mk(); const p = await page(ctx);
  const line = () => p.evaluate(() => { const t = document.getElementById('muraq-time'), cs = getComputedStyle(t); return { text: t.textContent, shown: cs.display !== 'none', role: t.getAttribute('role') }; });
  await p.evaluate(() => { const m = document.getElementById('muraq-btn'); m.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(600); await p.click('#muraq-btn'); await p.waitForTimeout(3600);
  R.silence = { still: await p.evaluate(() => document.documentElement.classList.contains('zw-still')), line: await line(),
    pool: await p.evaluate(() => { const s = document.documentElement.style; return ['--lab-pool-x', '--lab-pool-y', '--lab-pool-w', '--lab-pool-h'].map(k => s.getPropertyValue(k)); }),
    veil: await p.evaluate(() => getComputedStyle(document.querySelector('.zw-warm')).backgroundImage.slice(0, 40)) };
  await p.screenshot({ path: `${out}/${eng}-pool.png` });
  // contrast in the pool: the darkest text pixel against the median background, text hidden for the background shot
  const boxes = await p.evaluate(() => ['.muraqabah-desc', '#muraq-time', '.muraqabah-label'].map(s => { const e = document.querySelector('#daily-wird ' + s) || document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { s, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(Boolean));
  const shotT = await p.screenshot(); await p.addStyleTag({ content: '.muraqabah-desc, #muraq-time, .muraqabah-label { color: transparent !important; }' }); await p.waitForTimeout(300); const shotB = await p.screenshot();
  R.poolBoxes = boxes; R.poolShots = [`${out}/${eng}-pool-T.png`, `${out}/${eng}-pool-B.png`];
  const fs = await import('fs'); fs.writeFileSync(R.poolShots[0], shotT); fs.writeFileSync(R.poolShots[1], shotB);
  await p.evaluate(() => document.querySelectorAll('style').forEach(s => { if (/color: transparent !important/.test(s.textContent)) s.remove(); }));
  await p.reload(); await ready(p); await p.waitForTimeout(400);
  R.resume = { left: await p.evaluate(() => window.__zw.silence()), line: await line() };
  await p.evaluate(() => { const m = document.getElementById('muraq-btn'); m.scrollIntoView({ block: 'center' }); }); await p.click('#muraq-btn'); await p.waitForTimeout(500);
  R.endedEarly = await line();
  await p.evaluate(() => localStorage.setItem('lab-rs-silence-end', String(Date.now() - 60000))); await p.reload(); await ready(p);
  R.away = await line();
  await ctx.close(); }

// 4. lectern silence page lamp while running
{ const ctx = await mk(); const p = await page(ctx); await openRoom(p); await p.waitForTimeout(700);
  const box = await p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
  for (const k of [0, 1, 2]) { for (let i = 0; i < 100; i++) await p.mouse.click(box[0], box[1]); await p.waitForTimeout(500); await p.click('.lec-next'); await p.waitForTimeout(700); }
  await p.click('.lec-sbtn'); await p.waitForTimeout(1500);
  R.lecSilence = await p.evaluate(() => { const s = document.querySelector('.lec-silence'); return { running: s.classList.contains('lec-running'), bg: getComputedStyle(s).backgroundImage.slice(0, 30), pageLine: document.getElementById('muraq-time').textContent }; });
  await p.screenshot({ path: `${out}/${eng}-lec-silence.png` });
  await ctx.close(); }

// 5. colophon light line by hour; hidden with lighting off
{ const ctx = await mk(); const p = await page(ctx); R.colophon = {};
  for (const h of ['dawn', 'day', 'dusk', 'night']) { await p.evaluate(h => { window.__labHour = h; window.__zwLightNow(); }, h); await p.waitForTimeout(200);
    R.colophon[h] = await p.evaluate(() => { const e = document.getElementById('lab-light-line'); return e.hidden ? null : e.textContent; }); }
  await p.evaluate(() => document.documentElement.removeAttribute('data-mod-light')); await p.waitForTimeout(200);
  R.colophon.off = await p.evaluate(() => document.getElementById('lab-light-line').hidden);
  await ctx.close(); }

// 6. lighting steps aside: forced colours; more contrast
for (const [name, o] of [['forced', { forcedColors: 'active' }], ['contrast', { contrast: 'more' }]]) {
  const ctx = await mk(o); const p = await page(ctx);
  await p.click('#lab-btn'); await p.waitForTimeout(300);
  R['fallback_' + name] = await p.evaluate(() => ({ attr: document.documentElement.hasAttribute('data-mod-light'), why: window.__labLightOff || '', box: document.getElementById('lab-light').disabled, note: document.getElementById('lab-light').closest('.lab-row').querySelector('small').textContent }));
  await ctx.close(); }
R.errors = errs; console.log(JSON.stringify(R)); await b.close();

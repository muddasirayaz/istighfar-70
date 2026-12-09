// Fixes for the review of the Opening and Sitting key (3c18579): each case reproduces the reviewer's repro.
import pw from 'playwright';
const [eng = 'chromium'] = process.argv.slice(2);
const URL = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html';
const b = await pw[eng].launch(); const R = { eng }; const errs = [];
const mk = (o = {}) => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: eng !== 'firefox', serviceWorkers: 'block', timezoneId: 'America/New_York', ...o });
const ready = p => p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }).then(() => p.waitForTimeout(600));
const page = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await ready(p); return p; };
const set = (p, k, n) => p.evaluate(([k, n]) => window.__zwCount.set(window.__zwCount.list().filter(c => c.key === k)[0], n), [k, n]);
const n = (p, k) => p.evaluate(k => window.__zwCount.n(window.__zwCount.list().filter(c => c.key === k)[0]), k);
const key = p => p.evaluate(() => { const k = document.querySelector('.lab-key'); return { kept: k.classList.contains('kept'), cap: k.querySelector('.lab-key-cap').textContent, label: k.getAttribute('aria-label') }; });
const moment = p => p.evaluate(() => { const m = document.querySelector('.lkm'); return m ? { out: m.classList.contains('out'), parent: m.parentNode.className.split(' ')[0], cap: m.querySelector('.lkm-cap').textContent } : null; });
const openRoom = (p, k) => p.evaluate(k => { const b = document.querySelector('[data-key="' + k + '"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); }, k);

// 1 stale key: kept at 10:00; at 18:30 the evening sitting is shown, not kept
{ const ctx = await mk(); await ctx.clock.install({ time: new Date('2026-12-09T10:00:00-05:00') }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.clock.runFor(9000); await ready(p);
  for (const k of ['istighfar', 'tahlil', 'salawat']) await set(p, k, 100); await p.clock.runFor(8000);
  R.k1_morning = await key(p);
  await p.clock.setSystemTime(new Date('2026-12-09T18:30:00-05:00')); await p.clock.runFor(61000);
  R.k1_evening = await key(p); await ctx.close(); }

// 2 + 10: the moment in the lectern; keys that let it go act on nothing else; it lives inside the room
{ const ctx = await mk(); const p = await page(ctx); await set(p, 'istighfar', 100); await set(p, 'tahlil', 100); await openRoom(p, 'salawat'); await p.waitForTimeout(600);
  for (let i = 0; i < 100; i++) await p.keyboard.press(' '); await p.waitForTimeout(150);
  R.k10_parent = await moment(p); await p.waitForTimeout(1000);
  await p.keyboard.press('Backspace'); await p.waitForTimeout(300);
  R.k2_backspace = { n: await n(p, 'salawat'), moment: await moment(p), roomOpen: await p.evaluate(() => !document.querySelector('.focus').hidden) };
  await ctx.close(); }
{ const ctx = await mk(); const p = await page(ctx); await set(p, 'istighfar', 100); await set(p, 'tahlil', 100); await openRoom(p, 'salawat'); await p.waitForTimeout(600);
  for (let i = 0; i < 100; i++) await p.keyboard.press(' '); await p.waitForTimeout(1000);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  R.k2_escape = { moment: await moment(p), roomOpen: await p.evaluate(() => !document.querySelector('.focus').hidden) };
  await ctx.close(); }

// 3 + 6: taps -- one at 180 ms does not let it go; one after 600 ms does; a second tap during the fade does not reach Next
{ const ctx = await mk(); const p = await page(ctx); await set(p, 'istighfar', 100); await set(p, 'tahlil', 100); await openRoom(p, 'salawat'); await p.waitForTimeout(600);
  const s = await p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
  for (let i = 0; i < 100; i++) { await p.mouse.click(s[0], s[1]); await p.waitForTimeout(eng === 'webkit' ? 0 : 10); }
  await p.waitForTimeout(180); await p.mouse.click(s[0], s[1]); R.k3_early = await moment(p);
  await p.waitForTimeout(700); const nb = await p.evaluate(() => { const r = document.querySelector('.lec-next').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.click(nb[0], nb[1]); await p.waitForTimeout(150); await p.mouse.click(nb[0], nb[1]); await p.waitForTimeout(900);
  R.k3_fade = { moment: await moment(p), roomOpen: await p.evaluate(() => !document.querySelector('.focus').hidden), silenceOpen: await p.evaluate(() => { const s = document.querySelector('.lec-silence'); return !!s && !s.hidden; }), n: await n(p, 'salawat') };
  await ctx.close(); }

// 4: two tabs -- B never files A's sitting again, and A's record survives B's taps
{ const ctx = await mk(); const A = await page(ctx); const B = await page(ctx);
  for (const k of ['istighfar', 'tahlil', 'salawat']) await set(A, k, 100); await A.waitForTimeout(800);
  const other = await B.evaluate(() => window.__zwCount.list().filter(c => !['istighfar', 'tahlil', 'salawat'].includes(c.key))[0].key);
  await set(B, other, 1); await B.waitForTimeout(600);
  R.k4 = { Bmoment: await moment(B), rec: await B.evaluate(() => JSON.parse(localStorage.getItem('lab-rs-awraad_zawiya_v1')).d), Bkey: await key(B) };
  await ctx.close(); }

// 5: evening, counts full from dawn: Reset Salawat, then Undo -- not a sitting
{ const ctx = await mk(); await ctx.clock.install({ time: new Date('2026-12-09T10:00:00-05:00') }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.clock.runFor(9000); await ready(p);
  for (const k of ['istighfar', 'tahlil', 'salawat']) await set(p, k, 100); await p.clock.runFor(8000);
  await p.clock.setSystemTime(new Date('2026-12-09T18:30:00-05:00')); await p.clock.runFor(2000);
  await p.evaluate(() => { const b = document.querySelector('.tashbih[data-key="salawat"], [data-key="salawat"]'); b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); });
  await p.clock.runFor(500); await p.click('[data-act="reset"]'); await p.clock.runFor(500); await p.click('.toast button'); await p.clock.runFor(1500);
  R.k5 = { n: await n(p, 'salawat'), moment: await moment(p), rec: await p.evaluate(() => JSON.parse(localStorage.getItem('lab-rs-awraad_zawiya_v1')).d) };
  await ctx.close(); }

// 7: under the veil nothing can be reached
{ const ctx = await mk(); const p = await ctx.newPage(); await p.goto(URL); await p.waitForTimeout(2000);
  for (let i = 0; i < 4; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
  R.k7 = await p.evaluate(() => ({ veil: !!document.getElementById('veil'), active: document.activeElement.tagName, inert: document.body.hasAttribute('inert'), prefs: localStorage.getItem('lab-rs-raqq_prefs_v1') }));
  await ready(p); R.k7_after = await p.evaluate(() => document.body.hasAttribute('inert')); await ctx.close(); }

// 8: forced colours -- the kept centre and its dot differ; no animation in the moment
{ const ctx = await mk({ forcedColors: 'active' }); const p = await page(ctx);
  for (const k of ['istighfar', 'tahlil', 'salawat']) await set(p, k, 100); await p.waitForTimeout(100);
  R.k8 = await p.evaluate(() => { const k = document.querySelector('.lab-key'), m = document.querySelector('.lkm'); const f = e => getComputedStyle(e).fill;
    return { keptCentre: f(k.querySelector('.kc')), keptDot: f(k.querySelector('.kd')), momentCentre0: m && f(m.querySelector('.kc')), momentAnims: m ? m.getAnimations({ subtree: true }).length : -1 }; });
  await ctx.close(); }

// 9: the label with a partial count
{ const ctx = await mk(); const p = await page(ctx); await set(p, 'istighfar', 50); await p.waitForTimeout(100); R.k9 = (await key(p)).label; await ctx.close(); }

// 11 + 12: the basmala's gold is the emblem's; on the lift, the contents leave first
{ const ctx = await mk(); const p = await ctx.newPage(); await p.goto(URL); await p.waitForSelector('.lob-wrap');
  R.k11 = await p.evaluate(() => [getComputedStyle(document.querySelector('.lob-wrap')).color, getComputedStyle(document.querySelector('.veil-mark')).color]);
  await p.waitForFunction(() => document.getElementById('veil')?.classList.contains('lifted'), null, { timeout: 30000 });
  R.k12 = await p.evaluate(() => getComputedStyle(document.querySelector('.lob-wrap')).animationName); await ctx.close(); }

// wake lock: a silence begun and ended before the lock arrives leaves no lock (control: ring switch off)
for (const ring of [1, 0]) {
  const ctx = await mk(); await ctx.addInitScript(r => {
    window.__wl = { active: 0 }; const wl = { request() { return new Promise(res => setTimeout(() => { window.__wl.active++; const ls = []; const s = { released: false, release() { if (!this.released) { this.released = true; window.__wl.active--; ls.forEach(f => f()); } return Promise.resolve(); }, addEventListener(t, f) { if (t === 'release') ls.push(f); } }; res(s); }, 60)); } };
    try { Object.defineProperty(navigator, 'wakeLock', { get() { return wl; }, configurable: true }); } catch (e) {}
    if (!r) try { localStorage.setItem('lab-rs-mods', JSON.stringify({ ring: 0 })); } catch (e) {} }, ring);
  const p = await page(ctx);
  await p.evaluate(() => { const m = document.getElementById('muraq-btn'); m.click(); setTimeout(() => m.click(), 10); }); await p.waitForTimeout(500);
  R['wake_ring' + ring] = await p.evaluate(() => window.__wl.active); await ctx.close();
}
R.errors = errs; console.log(JSON.stringify(R)); await b.close();

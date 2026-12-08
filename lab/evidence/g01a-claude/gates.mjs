// G01A regression gates: G1 event-aware counting, G2 initial pad reachability, G3 silence focus/contrast.
// usage: node gates.mjs URL [chromium|firefox|webkit]
import pw from 'playwright';
const [url, eng = 'chromium'] = process.argv.slice(2);
const out = { engine: eng, url, gates: {} };
const b = await pw[eng].launch();
const fresh = async (vp, extra = {}) => {
  const ctx = await b.newContext({ viewport: vp, ...extra });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(400); p.errs = errs; p.ctx = ctx; return p;
};
const hold = async (p, k) => { await p.keyboard.down(k); await p.waitForTimeout(500); for (let i = 0; i < 30; i++) { await p.keyboard.down(k); await p.waitForTimeout(33); } await p.keyboard.up(k); };
const count = p => p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /sanctuary/i.test(k)) || 'x') || '{}').counts?.istighfar ?? null);
const shown = p => p.evaluate(() => document.querySelector('[data-count-btn=istighfar]').getAttribute('aria-label'));
const pad = '[data-count-btn=istighfar]';
// G1 — one count per physical activation
{
  const r = {};
  let p = await fresh({ width: 1280, height: 900 });
  await p.focus(pad); await hold(p, 'Enter');
  r.heldEnterOnPad = await count(p); await p.ctx.close();
  p = await fresh({ width: 1280, height: 900 });
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await hold(p, ' ');
  r.heldSpaceOnBody = await count(p); await p.ctx.close();
  p = await fresh({ width: 1280, height: 900 });
  await p.evaluate(s => { const x = document.querySelector(s); x.click(); x.click(); x.click(); }, pad);
  r.threeDomClicksSameTick = await count(p); await p.ctx.close();
  p = await fresh({ width: 1280, height: 900 });
  const bx = await p.locator(pad).boundingBox();
  for (let i = 0; i < 3; i++) await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
  r.threeMouseClicks = await count(p); await p.ctx.close();
  if (eng !== 'firefox') {
    p = await fresh({ width: 390, height: 844 }, { hasTouch: true, isMobile: eng === 'chromium' });
    await p.locator(pad).scrollIntoViewIfNeeded(); const t = await p.locator(pad).boundingBox();
    for (let i = 0; i < 3; i++) await p.touchscreen.tap(t.x + t.width / 2, t.y + t.height / 2);
    r.threeTouchTaps = await count(p); await p.ctx.close();
  }
  r.pass = r.heldEnterOnPad === 1 && r.heldSpaceOnBody === 1 && r.threeDomClicksSameTick === 3 && r.threeMouseClicks === 3 && (r.threeTouchTaps ?? 3) === 3;
  out.gates.G1_counting = r;
}
// G2 — count pad fully inside the first viewport (no scroll)
{
  const r = { sizes: {} }; let ok = true;
  for (const [w, h, need] of [[390, 844, true], [360, 800, true], [430, 932, true], [375, 667, false]]) {
    const p = await fresh({ width: w, height: h }, eng === 'firefox' ? {} : { hasTouch: true });
    const m = await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); const sy = scrollY; const ar = document.querySelector('#station-istighfar .ar, #station-istighfar [lang=ar]').getBoundingClientRect();
      return { scrollYAtLoad: sy, padTop: Math.round(r.top), padBottom: Math.round(r.bottom), arTop: Math.round(ar.top), vh: innerHeight, sx: scrollX, docW: document.documentElement.scrollWidth }; }, pad);
    m.inView = m.padBottom <= m.vh && m.padTop >= 0;
    m.otherStations = {};
    for (const k of ['tahlil', 'salawat', 'muraqabah']) { await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(k => document.getElementById('tab-' + k).click(), k); await p.waitForTimeout(700);
      m.otherStations[k] = await p.evaluate(k => { const r = (k === 'muraqabah' ? document.getElementById('muraq-toggle') : document.querySelector('[data-count-btn=' + k + ']')).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), r.top >= 0 && r.bottom <= innerHeight]; }, k); }
    m.switchReach = Object.values(m.otherStations).every(v => v[2]); m.noHScroll = m.docW <= w; r.sizes[`${w}x${h}`] = m;
    if (need) ok = ok && m.inView && m.noHScroll && m.switchReach && m.scrollYAtLoad === 0; await p.ctx.close();
  }
  r.tabAfterSwitch = {};
  for (const [w, h] of [[1280, 720], [320, 568], [390, 844]]) {
    const p = await fresh({ width: w, height: h });
    for (const k of ['tahlil', 'salawat', 'muraqabah']) { await p.evaluate(k => document.getElementById('tab-' + k).click(), k); await p.waitForTimeout(700); }
    await p.focus('#tab-muraqabah'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700);
    r.tabAfterSwitch[`${w}x${h}`] = await p.evaluate(() => { const t = document.activeElement.getBoundingClientRect(); return { id: document.activeElement.id, top: Math.round(t.top), bottom: Math.round(t.bottom), visible: t.top >= 0 && t.bottom <= innerHeight }; });
    if (!r.tabAfterSwitch[`${w}x${h}`].visible) ok = false; await p.ctx.close();
  }
  r.pass = ok; out.gates.G2_reach = r;
}
// G3 — during silence, no keyboard focus stop lands on a receded (low-opacity) control
{
  const r = { stops: [] }; const p = await fresh({ width: 390, height: 844 }, { reducedMotion: 'reduce' });
  await p.focus('[data-count-btn=istighfar]'); await p.keyboard.press('Enter'); await p.focus('#tab-muraqabah'); await p.keyboard.press('Enter'); await p.focus('#muraq-toggle'); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  r.silence = await p.evaluate(() => document.body.classList.contains('silence-active'));
  await p.evaluate(() => document.activeElement.blur());
  const seen = new Set();
  for (let i = 0; i < 45; i++) {
    await p.keyboard.press('Tab'); await p.waitForTimeout(30);
    await p.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => 0))));
    const s = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null;
      let o = 1; for (let e = a; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
      return { id: a.id || a.className || a.tagName, label: (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 28), op: +o.toFixed(3) }; });
    if (!s) continue; const k = s.id + '|' + s.label; if (seen.has(k)) break; seen.add(k); r.stops.push(s);
  }
  r.lowOpacityStops = r.stops.filter(s => s.op < 0.99);
  r.focusAfterRecede = {};
  for (const [name, steps] of [['press1_tabI_End', async q => { await q.keyboard.press('1'); await q.focus('#tab-istighfar'); await q.keyboard.press('End'); }],
                               ['press1_tabI_ArrowLeft', async q => { await q.keyboard.press('1'); await q.focus('#tab-istighfar'); await q.keyboard.press('ArrowLeft'); }]]) {
    await steps(p); await p.waitForTimeout(150);
    r.focusAfterRecede[name] = await p.evaluate(() => (document.activeElement && document.activeElement.id) || document.activeElement.tagName);
  }
  r.focusNeverBody = Object.values(r.focusAfterRecede).every(v => v !== 'BODY');
  r.stillRunning = await p.evaluate(() => document.body.classList.contains('silence-active'));
  r.pass = r.silence && r.stops.length > 0 && r.lowOpacityStops.length === 0 && r.focusNeverBody;
  r.errors = p.errs; await p.ctx.close(); out.gates.G3_silence_focus = r;
}
await b.close();
console.log(JSON.stringify(out, null, 1));

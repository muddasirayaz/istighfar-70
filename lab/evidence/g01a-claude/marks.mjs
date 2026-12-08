// Ink-level check that Arabic marks are actually painted: each visible [lang=ar] run is drawn twice in its own
// computed font (as is, and with harakat stripped); the PNGs go to OUT for marks.py to count ink.
import pw from 'playwright'; import fs from 'fs';
const [url, eng = 'chromium', out = '/tmp/marks'] = process.argv.slice(2);
fs.mkdirSync(`${out}/${eng}`, { recursive: true });
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await p.goto(url); await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Folio'); x && x.click(); });
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
const n = await p.evaluate(() => {
  const MARKS = /[ً-ٰٟۖ-ۭ]/g;
  const runs = [...document.querySelectorAll('[lang=ar]')].filter(e => e.offsetParent !== null && e.textContent.trim());
  const host = document.createElement('div'); host.id = 'mk-host';
  Object.assign(host.style, { position: 'fixed', inset: '0', background: '#fff', zIndex: 2147483647, padding: '40px', overflow: 'hidden' });
  runs.forEach((e, i) => { const cs = getComputedStyle(e);
    for (const [k, t] of [['a', e.textContent.trim()], ['b', e.textContent.trim().replace(MARKS, '')]]) {
      const s = document.createElement('span'); s.id = `mk-${i}-${k}`; s.textContent = t; s.lang = 'ar'; s.dir = 'rtl';
      Object.assign(s.style, { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: '#000', background: '#fff', whiteSpace: 'nowrap', display: 'inline-block', padding: '0.6em 0.3em', lineHeight: '2.4', opacity: 1, filter: 'none', mixBlendMode: 'normal' });
      host.appendChild(s); host.appendChild(document.createElement('br')); } });
  document.body.appendChild(host); return runs.length; });
for (let i = 0; i < n; i++) for (const k of ['a', 'b']) await p.locator(`#mk-${i}-${k}`).screenshot({ path: `${out}/${eng}/run${i}-${k}.png` });
await b.close(); console.log(n);

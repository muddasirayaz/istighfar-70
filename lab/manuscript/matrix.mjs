// C01B evidence: the light model's eight appearances (2 folios x 4 lights) and its explicit fallbacks, with the page's own report of each.
// usage: node matrix.mjs <engine> <pageURL> <outDir>
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';
const [ENG = 'chromium', URL, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const b = await { chromium, firefox, webkit }[ENG].launch(); const rows = [];
async function shot(name, prefs, emu = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', ...emu });
  await ctx.addInitScript(p => localStorage.setItem('lab-lm:v1:prefs', p), JSON.stringify(prefs));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction("document.documentElement.dataset.face!=='probe'", null, { timeout: 10000 });
  await p.evaluate(() => { const b = document.querySelectorAll('#daily-wird .tashbih-wird'); for (let i = 0; i < 100; i++) b[0].click(); for (let i = 0; i < 41; i++) b[1].click();
    document.querySelectorAll('#daily-wird .wird-entry')[1].scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/${ENG}-${name}.png` });
  const st = await p.evaluate(() => ({ ...window.__lm_light(), html: { light: document.documentElement.dataset.light, folio: document.documentElement.dataset.folio, optics: document.documentElement.dataset.optics },
    colophon: document.getElementById('c-optics').textContent, paper: getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),
    grain: getComputedStyle(document.querySelector('.folio')).backgroundImage.slice(0, 20), lamp: getComputedStyle(document.querySelector('.lamp')).display }));
  rows.push({ name, prefs, emu, errs, ...st }); await ctx.close();
}
for (const folio of ['paper', 'indigo']) for (const light of ['dawn', 'day', 'dusk', 'night']) await shot(`${folio}-${light}`, { folio, light, optics: 'lit' });
await shot('fallback-more-contrast', { folio: 'paper', light: 'dusk', optics: 'lit' }, { contrast: 'more' });
if (ENG === 'chromium') await shot('fallback-forced-colors', { folio: 'paper', light: 'day', optics: 'lit' }, { forcedColors: 'active' });
await shot('auto-dark-device', { light: 'night' }, { colorScheme: 'dark' });
await shot('plain-by-choice', { folio: 'indigo', light: 'dawn', optics: 'plain' });
await b.close();
const fails = [];
for (const r of rows) {
  const want = r.emu.contrast === 'more' || r.emu.forcedColors === 'active' ? 'plain' : (r.prefs.optics || 'lit');
  if (r.html.optics !== want) fails.push(r.name + ': optics ' + r.html.optics + ' != ' + want);
  if (want === 'plain' && (r.lamp !== 'none' || r.grain !== 'none')) fails.push(r.name + ': plain still draws optics');
  if (want === 'lit' && !r.grain.startsWith('url(')) fails.push(r.name + ': lit without paper');
  if ((r.emu.contrast || r.emu.forcedColors) && !/because/.test(r.colophon)) fails.push(r.name + ': fallback reason not stated');
  if (r.prefs.folio && r.html.folio !== r.prefs.folio) fails.push(r.name + ': folio');
  if (r.emu.colorScheme === 'dark' && r.html.folio !== 'indigo') fails.push(r.name + ': dark device must give indigo');
  if (r.errs.length) fails.push(r.name + ': ' + r.errs.join(';'));
}
const papers = new Set(rows.slice(0, 8).map(r => r.paper));
if (papers.size !== 8) fails.push('the eight appearances are not eight distinct papers: ' + [...papers].join(' '));
fs.writeFileSync(`${OUT}/matrix-${ENG}.json`, JSON.stringify({ rows, fails }, null, 1));
console.log(ENG, rows.length, 'states;', fails.length ? 'FAIL\n' + fails.join('\n') : 'PASS', [...papers].join(' '));

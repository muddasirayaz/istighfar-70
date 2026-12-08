// Curated evidence screenshots of the Living Manuscript (and the baseline Daily Wird for comparison), any engine.
// usage: node shots.mjs <engine> <candidateRootURL> <baselineRootURL> <outDir>
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';
const [ENG = 'chromium', CAND, BASE, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const URL = CAND + '/weekly-awraad/lab-manuscript.html';
const b = await { chromium, firefox, webkit }[ENG].launch(); const log = [];
async function shot(name, { w = 390, h = 844, prefs = {}, scheme = 'light', forced = 'none', act = null, url = URL, dpr = 2, wait = null, after = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, colorScheme: scheme, serviceWorkers: 'block', ...(ENG === 'chromium' ? { forcedColors: forced } : {}) });
  await ctx.addInitScript(p => { try { localStorage.setItem('lab-lm:v1:prefs', p); } catch (e) {} }, JSON.stringify(prefs));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  if (url === URL) await p.waitForFunction("document.documentElement.dataset.face!=='probe'", null, { timeout: 8000 });
  if (act) await p.evaluate(act).catch(() => {}); if (wait) { await p.waitForSelector(wait, { timeout: 8000 }); await p.evaluate("document.documentElement.classList.add('no-fade')"); }
  if (after) await p.evaluate(after); await p.waitForTimeout(1200);
  if (wait && !(await p.$(wait))) throw new Error(name + ': state ' + wait + ' not reached');
  await p.screenshot({ path: `${OUT}/${ENG}-${name}.png` }); log.push([name, errs.length ? errs : 'ok']); await ctx.close();
}
const count = "(n=>{const b=document.querySelectorAll('#daily-wird .tashbih-wird');for(let i=0;i<n[0];i++)b[0].click();for(let i=0;i<n[1];i++)b[1].click();for(let i=0;i<n[2];i++)b[2].click();})";
await shot('phone-day-top', { prefs: { light: 'day' } });
await shot('phone-day-counting', { prefs: { light: 'day' }, act: count + "([100,41,0]); document.querySelectorAll('#daily-wird .wird-entry')[1].scrollIntoView({block:'center'})" });
await shot('phone-dawn', { prefs: { light: 'dawn' }, act: count + "([23,0,0]); document.querySelector('#daily-wird .wird-entry').scrollIntoView({block:'center'})" });
await shot('phone-dusk', { prefs: { light: 'dusk' }, act: count + "([100,100,62]); document.querySelectorAll('#daily-wird .wird-entry')[2].scrollIntoView({block:'center'})" });
await shot('phone-night', { prefs: { light: 'night' }, act: count + "([100,57,0]); document.querySelectorAll('#daily-wird .wird-entry')[1].scrollIntoView({block:'center'})" });
await shot('phone-plain-native', { prefs: { light: 'day', optics: 'plain' }, act: count + "([100,41,0]); document.querySelectorAll('#daily-wird .wird-entry')[1].scrollIntoView({block:'center'})" });
await shot('phone-lectern', { prefs: { light: 'day' }, act: count + "([100,100,73]); document.querySelectorAll('#daily-wird .aux .open')[2].click()" });
await shot('phone-lectern-complete', { prefs: { light: 'dusk' }, act: count + "([100,0,0]); document.querySelectorAll('#daily-wird .aux .open')[0].click()" });
await shot('phone-settings', { prefs: { light: 'day' }, act: "document.querySelector('.dock .set').click()" });
await shot('phone-silence', { prefs: { light: 'day' }, act: "(()=>{const n=Date.now();localStorage.setItem('lab-lm:v1:silence',JSON.stringify({start:n-60000,end:n+120000}));location.reload()})()", wait: '.in-silence', after: "document.querySelector('#muraq-btn').scrollIntoView({block:'center'})" });
await shot('phone-large-type', { prefs: { light: 'day', scale: 1.6 }, act: "document.querySelectorAll('#daily-wird .wird-entry')[2].scrollIntoView({block:'start'})" });
await shot('phone-320', { w: 320, h: 640, prefs: { light: 'day' }, act: count + "([12,0,0]); document.querySelector('#daily-wird .wird-entry').scrollIntoView({block:'start'})" });
await shot('tablet-768-dusk', { w: 768, h: 1024, prefs: { light: 'dusk' }, act: count + "([100,30,0])" });
await shot('desktop-1440-day', { w: 1440, h: 900, dpr: 1, prefs: { light: 'day' }, act: count + "([100,64,0]); document.querySelectorAll('#daily-wird .wird-entry')[1].scrollIntoView({block:'center'})" });
await shot('desktop-1440-night', { w: 1440, h: 900, dpr: 1, prefs: { light: 'night' }, act: count + "([100,100,100]); document.querySelector('#muraq-btn').scrollIntoView({block:'center'})" });
if (ENG === 'chromium') await shot('phone-forced-colors', { prefs: { light: 'day' }, forced: 'active', act: count + "([37,0,0]); document.querySelector('#daily-wird .wird-entry').scrollIntoView({block:'center'})" });
if (BASE) await shot('baseline-daily-wird', { url: BASE + '/weekly-awraad/index.html', act: "document.querySelector('#daily-wird').scrollIntoView({block:'start'})" });
await b.close(); console.log(JSON.stringify(log));

// Faithfulness of the outline fallback: Chromium's own HarfBuzz rendering of each Arabic line vs the pre-shaped outlines of
// the same line, same size, same place. Writes crops; ink overlap computed by outline_check.py. Also records each engine's face.
import { chromium, firefox, webkit } from 'playwright';
import fs from 'node:fs';
const [URL, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(); const res = {};
for (const mode of ['native', 'outline']) {
  const ctx = await b.newContext({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => localStorage.setItem('lab-lm:v1:prefs', JSON.stringify({ optics: 'plain', light: 'day' })));
  const p = await ctx.newPage(); await p.goto(URL + (mode === 'outline' ? '#lm-face=outline' : ''));
  await p.waitForFunction(m => document.documentElement.dataset.face === (m === 'outline' ? 'outline' : 'madinah'), mode, { timeout: 10000 });
  await p.evaluate(() => document.querySelectorAll('.lamp,.veil,.dock').forEach(e => e.style.display = 'none')); await p.waitForTimeout(500);
  const sel = mode === 'native' ? ['#daily-wird .section-title-ar', '#daily-wird .wird-text > .ar'] : ['#daily-wird .section-head > .ar-o', '#daily-wird .wird-text > .ar-o'];
  const els = [await p.$(sel[0]), ...(await p.$$(sel[1]))];
  res[mode] = [];
  for (let i = 0; i < els.length; i++) { const bb = await els[i].boundingBox(); res[mode].push(bb); await p.screenshot({ path: `${OUT}/${mode}-${i}.png`, fullPage: true, clip: { x: 0, y: bb.y - 10, width: 1000, height: bb.height + 20 } }); }
  await ctx.close();
}
await b.close();
const faces = {};
for (const [n, e] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
  const br = await e.launch(); const p = await br.newPage(); await p.goto(URL); await p.waitForFunction("!['probe'].includes(document.documentElement.dataset.face)", null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(1500); faces[n] = JSON.parse(await p.evaluate(() => document.documentElement.dataset.probe || '{}')); faces[n].outlineBlocks = await p.evaluate(() => document.querySelectorAll('.ar-o').length);
  await br.close();
}
fs.writeFileSync(`${OUT}/boxes.json`, JSON.stringify({ boxes: res, faces }, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, v.face + ' blocks=' + v.outlineBlocks]))));

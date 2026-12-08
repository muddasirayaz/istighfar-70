// Runtime parity: page errors, failed/external requests, storage keys written, axe violation set — original vs lab.
import pw from 'playwright'; import fs from 'fs';
const [eng, axePath] = process.argv.slice(2); const axe = fs.readFileSync(axePath, 'utf8'); const res = {};
const b = await pw[eng].launch();
for (const [k, url] of [['orig', 'http://127.0.0.1:8793/weekly-awraad/index.html'], ['lab', 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html']]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const errs = [], failed = [], ext = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => failed.push(r.url().split('/').pop()));
  p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) ext.push(r.url()); });
  await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 30000 }); await p.waitForTimeout(800);
  // interactions that persist state: scroll, font size, theme, one tasbih tap if present
  await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(600);
  for (const label of ['A+', 'AUTO']) { const btn = p.getByRole('button', { name: label, exact: true }).first(); if (await btn.count()) await btn.click().catch(() => 0); }
  const tap = p.locator('.tashbih, [data-count], .tashbih-btn, button.bead, .tasbih').first(); if (await tap.count()) await tap.click({ trial: false }).catch(() => 0);
  await p.waitForTimeout(800);
  const keys = await p.evaluate(() => Object.keys(localStorage));
  await p.addScriptTag({ content: axe });
  const ax = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
  res[k] = { pageErrors: errs, failedRequests: failed, externalRequests: ext, storageKeys: keys.sort(), axe: ax.violations.map(v => `${v.id}:${v.nodes.length}`).sort() };
  await ctx.close();
}
await b.close();
res.verdict = { sameAxe: JSON.stringify(res.orig.axe) === JSON.stringify(res.lab.axe), labKeysIsolated: res.lab.storageKeys.every(k => k.startsWith('lab-rs-')), labKeysMirrorOrig: JSON.stringify(res.lab.storageKeys.map(k => k.slice(7))) === JSON.stringify(res.orig.storageKeys), noErrors: !res.lab.pageErrors.length && !res.lab.failedRequests.length && !res.lab.externalRequests.length };
console.log(JSON.stringify(res));

// Print parity: Chromium PDF of original vs lab (A4), first 3 pages rasterised later.
import pw from 'playwright';
const out = process.argv[2]; const b = await pw.chromium.launch();
for (const [k, url] of [['orig', 'http://127.0.0.1:8793/weekly-awraad/index.html'], ['rs', 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'], ['mods', 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html']]) {
  const p = await (await b.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' })).newPage(); await p.goto(url);
  await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.pdf({ path: `${out}/${k}.pdf`, format: 'A4', pageRanges: '1-3' });
}
await b.close();

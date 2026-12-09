// Is the book's "Begin Silence" label clipped? (text wider than its button) at 320/360/390, both themes, both pages.
import pw from 'playwright';
const b = await pw.webkit.launch(); const R = {};
for (const page of ['lab-render-salvage.html', 'lab-modules.html']) for (const w of [320, 360, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8795/weekly-awraad/' + page); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 });
  R[page.split('.')[0].slice(4) + w] = await p.evaluate(() => { const b = document.getElementById('muraq-btn'); b.scrollIntoView({ block: 'center' }); const cs = getComputedStyle(b); const rg = document.createRange(); rg.selectNodeContents(b); const lines = [...rg.getClientRects()].map(x => Math.round(x.width)); return { text: b.textContent.trim(), lines, fits: Math.max(...lines) <= b.clientWidth - parseFloat(cs.paddingLeft) * 2, sw: b.scrollWidth, cw: b.clientWidth, w: Math.round(b.getBoundingClientRect().width), ws: cs.whiteSpace, ov: cs.overflow, ls: cs.letterSpacing, fs: cs.fontSize, pad: cs.paddingLeft }; });
  await ctx.close(); }
console.log(JSON.stringify(R)); await b.close();

// Which elements carry a CSS/SVG filter at runtime, and are they visible? (lab render salvage, after the first carving settles)
import pw from 'playwright';
const [eng = 'chromium', url = 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'] = process.argv.slice(2);
const b = await pw[eng].launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(5000);
console.log(JSON.stringify(await p.evaluate(() => {
  const out = {};
  for (const el of document.querySelectorAll('body *')) { const cs = getComputedStyle(el); if (!cs.filter || cs.filter === 'none') continue;
    const k = (el.tagName.toLowerCase() + '.' + [...el.classList].slice(0, 2).join('.')).slice(0, 40) + ' :: ' + cs.filter.slice(0, 40);
    const o = out[k] || (out[k] = { n: 0, transparentText: 0, srOnly: 0, plainVisible: 0 }); o.n++;
    if (/rgba\(0, 0, 0, 0\)|transparent/.test(cs.color)) o.transparentText++;
    if (el.style.cssText.includes('clip-path: inset(50%)') || el.getAttribute('style')?.includes('inset(50%)')) o.srOnly++;
    else if (!/rgba\(0, 0, 0, 0\)/.test(cs.color) && el.getClientRects().length) o.plainVisible++; }
  out._plain = document.documentElement.classList.contains('zw-plain'); out._handOk = document.documentElement.classList.contains('zw-hand-ok');
  return out; }), null, 1)); await b.close();

// Collect every Arabic run as the browser lays it out (single line, same computed font), plus which faces loaded.
import pw from 'playwright';
const [url, eng = 'chromium'] = process.argv.slice(2);
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const fails = []; p.on('requestfailed', r => fails.push(r.url())); const ext = []; p.on('request', r => { if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(r.url()) && !r.url().startsWith('data:')) ext.push(r.url()); });
await p.goto(url); await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Folio'); x && x.click(); });
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const faces = [...document.fonts].map(f => [f.family.replace(/"/g, ''), f.weight, f.style, f.status]).filter(f => f[3] === 'loaded');
  const runs = [...document.querySelectorAll('[lang=ar]')].filter(e => e.offsetParent !== null && e.textContent.trim()).map(e => {
    const cs = getComputedStyle(e), s = document.createElement('span');
    s.textContent = e.textContent.trim().replace(/\s+/g, ' ');
    Object.assign(s.style, { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, fontKerning: cs.fontKerning, fontFeatureSettings: cs.fontFeatureSettings, fontVariantLigatures: cs.fontVariantLigatures, letterSpacing: cs.letterSpacing, wordSpacing: cs.wordSpacing, whiteSpace: 'nowrap', position: 'absolute', visibility: 'hidden', direction: 'rtl' });
    document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove();
    const fam = cs.fontFamily.split(',')[0].trim().replace(/['"]/g, '');
    return { cls: e.className, text: s.textContent, family: fam, size: parseFloat(cs.fontSize), weight: cs.fontWeight, letterSpacing: cs.letterSpacing, width: w, check: document.fonts.check(`${cs.fontWeight} ${cs.fontSize} "${fam}"`, s.textContent) };
  });
  return { faces, runs };
});
r.failedRequests = fails; r.externalRequests = ext; r.engine = eng;
await b.close(); console.log(JSON.stringify(r));

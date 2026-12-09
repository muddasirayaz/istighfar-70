import pw from 'playwright';
const [url, scroll] = process.argv.slice(2);
const b = await pw.webkit.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
await p.goto(url); if (/weekly/.test(url)) { await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); } await p.waitForTimeout(3000);
const r = await p.evaluate(sc => new Promise(done => { const gaps = []; let last = performance.now(); const t0 = last; const hb = setInterval(() => { const n = performance.now(); if (n - last > 100) gaps.push([Math.round(last - t0), Math.round(n - last)]); last = n; }, 10);
  if (sc) { let y = 0; const st = setInterval(() => { y = Math.min(15000, y + 80); scrollTo(0, y); if (y >= 15000) clearInterval(st); }, 16); }
  setTimeout(() => { clearInterval(hb); done(gaps); }, 12000); }), !!scroll);
console.log(url.split('/').pop() || url, scroll ? 'scrolling' : 'idle', JSON.stringify(r)); await b.close();

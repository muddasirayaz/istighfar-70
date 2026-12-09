// What animates while the page is idle: running animations, their properties, targets, and whether on screen.
import pw from 'playwright';
const [url = 'http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'] = process.argv.slice(2);
const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(6000);
console.log(JSON.stringify(await p.evaluate(() => { const g = {};
  for (const a of document.getAnimations()) { if (a.playState !== 'running') continue; const t = a.effect && a.effect.target; const kf = a.effect.getKeyframes(); const props = [...new Set(kf.flatMap(k => Object.keys(k).filter(x => !['offset', 'computedOffset', 'easing', 'composite'].includes(x))))];
    const r = t && t.getBoundingClientRect ? t.getBoundingClientRect() : null; const k = (a.animationName || a.constructor.name) + ' [' + props.join(',') + '] ' + (t ? (t.tagName + '.' + [...(t.classList || [])].slice(0, 2).join('.')) : '');
    const o = g[k] || (g[k] = { n: 0, onScreen: 0, iter: a.effect.getTiming().iterations }); o.n++; if (r && r.bottom > 0 && r.top < innerHeight && r.width) o.onScreen++; }
  return g; }), null, 1)); await b.close();

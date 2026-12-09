import pw from 'playwright';
const [eng = 'webkit'] = process.argv.slice(2);
const b = await pw[eng].launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); const out = [];
for (let i = 0; i < 14; i++) { await p.waitForTimeout(250); try { out.push(await p.evaluate(() => { const v = document.getElementById('veil'), s = v && v.querySelector('.lab-open-basmala'); if (!s) return [Math.round(performance.now()), 'no veil']; const u = s.querySelector('use'), bb = u.getBBox(), cs = getComputedStyle(s);
  return [Math.round(performance.now()), v.className, Math.round(s.getBoundingClientRect().width), Math.round(bb.width), cs.clipPath.slice(0, 40), (s.getAnimations()[0] || {}).playState, getComputedStyle(v.querySelector('.vd1')).strokeDashoffset]; })); } catch (e) { out.push(String(e).slice(0, 80)); } }
console.log(out.map(x => JSON.stringify(x)).join('\n')); await b.close();

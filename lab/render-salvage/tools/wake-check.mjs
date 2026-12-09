// Ornaments of a content-visibility section: paused while unseen, moving again when the section is on screen.
import pw from 'playwright';
const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(3000);
const st = () => p.evaluate(() => document.querySelector('#s2').getAnimations({ subtree: true }).map(a => a.animationName + ':' + a.playState).join(','));
const before = await st(); await p.evaluate(() => document.querySelector('#s2').scrollIntoView({ block: 'start' })); await p.waitForTimeout(1500);
const t1 = await p.evaluate(() => document.querySelector('#s2').getAnimations({ subtree: true }).map(a => Math.round(a.currentTime)));
await p.waitForTimeout(1000); const t2 = await p.evaluate(() => document.querySelector('#s2').getAnimations({ subtree: true }).map(a => Math.round(a.currentTime)));
console.log(JSON.stringify({ before, after: await st(), advancing: t1.map((x, i) => t2[i] - x) })); await b.close();

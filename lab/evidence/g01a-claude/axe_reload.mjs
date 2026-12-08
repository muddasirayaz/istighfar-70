// Full axe (WCAG 2.0/2.1 A+AA, 2.2 AA) in three states + real-origin reload persistence of counts and running silence.
import pw from 'playwright'; import fs from 'fs';
const [url, eng = 'chromium', axePath] = process.argv.slice(2);
const axe = fs.readFileSync(axePath, 'utf8'); const out = { engine: eng, axe: {}, reload: {} };
const b = await pw[eng].launch();
for (const [w, h] of [[390, 844], [1280, 900]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })).newPage();
  await p.goto(url); await p.waitForTimeout(500);
  const run = async tag => { await p.addScriptTag({ content: axe }).catch(() => 0);
    const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    out.axe[`${w}x${h}:${tag}`] = { violations: r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 3).map(x => x.target.join(' ')) })), passes: r.passes.length, incomplete: r.incomplete.map(v => v.id) }; };
  await run('chamber');
  await p.focus('#tab-muraqabah'); await p.keyboard.press('Enter'); await p.focus('#muraq-toggle'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  await run('silence');
  await p.focus('#muraq-toggle'); await p.keyboard.press('Enter'); await p.focus('[data-view-btn=folio], [data-view="folio"]').catch(() => 0);
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Folio'); x && x.click(); }); await p.waitForTimeout(400);
  await run('folio'); await p.context().close();
}
// reload: 7 counts + silence running, then a real navigation reload on the same origin
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
await p.goto(url); await p.waitForTimeout(300);
for (let i = 0; i < 7; i++) await p.click('[data-count-btn=istighfar]');
await p.click('#tab-muraqabah'); await p.click('#muraq-toggle'); await p.waitForTimeout(2600);
const before = await p.evaluate(() => document.getElementById('muraq-time')?.textContent || document.querySelector('[id*=muraq][id*=time], .muraq-clock')?.textContent);
await p.reload(); await p.waitForTimeout(1500);
out.reload = await p.evaluate(() => ({ count: document.querySelector('[data-count-btn=istighfar]').textContent.replace(/\s+/g, ' ').trim(), name: (()=>{const b=document.querySelector('[data-count-btn=istighfar]'); return b.getAttribute('aria-label');})(), clock: document.getElementById('muraq-time')?.textContent || document.querySelector('[id*=muraq][id*=time], .muraq-clock')?.textContent, running: document.body.classList.contains('silence-active'), station: document.documentElement.dataset.activeStation, chrome: document.documentElement.dataset.chrome || null, navInert: document.querySelector('.station-nav').inert }));
out.reload.clockBefore = before; await p.waitForTimeout(2000);
out.reload.clockLater = await p.evaluate(() => document.getElementById('muraq-time')?.textContent || document.querySelector('[id*=muraq][id*=time], .muraq-clock')?.textContent);
await b.close(); console.log(JSON.stringify(out, null, 1));

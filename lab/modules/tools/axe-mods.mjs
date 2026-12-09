// axe on lab-modules (all modules on) in four states: page, Lab sheet open, lectern open at 100 with Next, silence page running.
import pw from 'playwright'; import fs from 'fs';
const AXE = fs.readFileSync('/home/claude/labtools/node_modules/axe-core/axe.min.js', 'utf8');
const [eng = 'chromium', theme = 'light'] = process.argv.slice(2);
const b = await pw[eng].launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: eng !== 'firefox', serviceWorkers: 'block', colorScheme: theme });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
const run = async () => { await p.evaluate(AXE); return p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }); return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 3).map(x => x.target.join(' ') + ' :: ' + (x.failureSummary || '').slice(0, 160)) })); }); };
const out = { eng, theme };
out.page = await run();
await p.click('#lab-btn'); await p.waitForTimeout(500); out.labSheet = await run(); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
await p.evaluate(() => { const b = document.querySelector('[data-key="istighfar"]').closest('.wird-entry, .passage').querySelector('.tasbih-expand'); b.scrollIntoView(); b.click(); });
await p.waitForTimeout(800);
const box = await p.evaluate(() => { const r = document.querySelector('.focus .focus-strand').getBoundingClientRect(); return [r.left + r.width / 2, r.top - 40]; });
for (let i = 0; i < 100; i++) await p.mouse.click(box[0], box[1]);
await p.waitForTimeout(700); out.lectern = await run();
for (const k of [0, 1]) { await p.click('.lec-next'); await p.waitForTimeout(700); for (let i = 0; i < 100; i++) await p.mouse.click(box[0], box[1]); await p.waitForTimeout(500); }
await p.waitForTimeout(2800); out.moment = await run();   // the sitting key's moment (the third count kept the sitting)
await p.click('.lec-next'); await p.waitForTimeout(600); await p.click('.lec-sbtn'); await p.waitForTimeout(1200); out.silence = await run();
out.errs = errs; console.log(JSON.stringify(out)); await b.close();

// Tune the text-shadow to the #pressed filter: same page, filter vs candidates; Daily Wird view; reports diff per candidate.
import pw from 'playwright'; import fs from 'fs';
const [eng = 'chromium', scheme = 'light'] = process.argv.slice(2); const out = '/home/claude/scratch/abl/tune'; fs.mkdirSync(out, { recursive: true });
const C = [['a14', '.2px .3px .6px rgba(10,8,4,.14)'], ['a07', '.2px .3px .6px rgba(10,8,4,.07)'], ['a08', '.2px .3px .6px rgba(10,8,4,.08)'], ['a10', '.2px .3px .6px rgba(10,8,4,.10)'], ['a07b', '.2px .3px .45px rgba(10,8,4,.07)'], ['a08b', '.2px .3px .75px rgba(10,8,4,.08)']];
const b = await pw[eng].launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'reduce' }); const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-render-salvage.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 });
await p.evaluate(() => document.querySelector('#daily-wird .wird-entry').scrollIntoView({ block: 'start' })); await p.waitForTimeout(5000);
const clip = await p.evaluate(() => { const r = document.querySelector('#daily-wird .wird-entry .transl').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top - 10), width: 390, height: Math.min(300, r.height + 200) }; });
await p.screenshot({ path: `${out}/${eng}-${scheme}-ref.png`, clip });
for (const [k, ts] of C) { await p.evaluate(c => { let s = document.getElementById('abl'); if (!s) { s = document.createElement('style'); s.id = 'abl'; document.head.appendChild(s); } s.textContent = c; }, `.transl, .section-title-en, .main-title { filter: none !important; text-shadow: ${ts}; }`);
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${eng}-${scheme}-${k}.png`, clip }); }
await b.close(); console.log(JSON.stringify(C.map(c => c[0])));

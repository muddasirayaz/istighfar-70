import pw from 'playwright'; import fs from 'fs';
const AXE = fs.readFileSync('/home/claude/labtools/node_modules/axe-core/axe.min.js', 'utf8');
const [eng = 'chromium'] = process.argv.slice(2); const b = await pw[eng].launch(); const out = [];
for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: eng !== 'firefox', serviceWorkers: 'block', colorScheme: theme }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8795/weekly-awraad/lab-modules.html'); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(1200); await p.evaluate(AXE);
  for (const h of ['dawn', 'day', 'dusk', 'night']) {
    await p.evaluate(h => { window.__labHour = h; window.__zwLightNow(); }, h); await p.waitForTimeout(1600);
    const r = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['color-contrast', 'color-contrast-enhanced'] }); return { hour: document.documentElement.dataset.hour, v: r.violations.map(v => [v.id, v.nodes.length, v.nodes.slice(0, 2).map(n => n.target.join(' ') + ' ' + (n.any[0] || {}).message)]), inc: r.incomplete.reduce((a, v) => a + v.nodes.length, 0) }; });
    out.push({ theme, h, ...r });
  }
  await ctx.close();
}
console.log(JSON.stringify(out)); await b.close();

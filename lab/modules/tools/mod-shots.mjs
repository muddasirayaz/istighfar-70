// Screenshots of the lab page under each previewed hour (light and dark theme), scrolled to a given section.
import pw from 'playwright';
const [url, out, theme = 'light', anchor = '#daily-wird', w = '390', h = '844'] = process.argv.slice(2);
const b = await pw.chromium.launch(); const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: theme })).newPage();
await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 60000 }); await p.waitForTimeout(2500);
await p.evaluate(a => { const t = document.querySelector(a); if (t) scrollTo(0, t.getBoundingClientRect().top + scrollY - 10); }, anchor); await p.waitForTimeout(2500);
for (const hr of ['dawn', 'day', 'dusk', 'night']) {
  await p.evaluate(hr => { window.__labHour = hr; window.__zwLightNow(); }, hr); await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${theme}-${hr}.png` });
}
await b.close();

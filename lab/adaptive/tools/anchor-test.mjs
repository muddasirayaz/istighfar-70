// Long-verse anchor: read into the longest Arabic block, reload; the book returns to the same block (both themes), no layout shift after.
import pw from 'playwright';
const [eng = 'chromium', url = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html'] = process.argv.slice(2); const b = await pw[eng].launch(); const R = { eng };
for (const scheme of ['light', 'dark']) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme }); const p = await ctx.newPage();
  const ready = () => p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 });
  await p.goto(url); await ready(); await p.waitForTimeout(800);
  const pick = await p.evaluate(() => { const els = [...document.querySelectorAll(window.__hand.sel())]; let best = 0; els.forEach((e, i) => { if ((e.textContent || '').length > (els[best].textContent || '').length) best = i; });
    const el = els[best]; el.scrollIntoView({ block: 'start' }); scrollBy(0, Math.round(el.getBoundingClientRect().height / 3)); return { i: best, len: el.textContent.length }; });
  await p.waitForTimeout(2500);   // the book records the place after a pause
  const before = await p.evaluate(i => { const el = document.querySelectorAll(window.__hand.sel())[i]; return { top: Math.round(el.getBoundingClientRect().top), y: Math.round(scrollY) }; }, pick.i);
  await p.reload(); await ready(); await p.waitForTimeout(2500);
  const after = await p.evaluate(i => { const el = document.querySelectorAll(window.__hand.sel())[i]; return { top: Math.round(el.getBoundingClientRect().top), y: Math.round(scrollY) }; }, pick.i);
  await p.waitForTimeout(2000); const later = await p.evaluate(i => Math.round(document.querySelectorAll(window.__hand.sel())[i].getBoundingClientRect().top), pick.i);
  R[scheme] = { block: pick, before, after, drift: after.top - before.top, shiftAfter: later - after.top, onScreen: after.top < 844 && after.top > -20000 }; await ctx.close(); }
console.log(JSON.stringify(R)); await b.close();

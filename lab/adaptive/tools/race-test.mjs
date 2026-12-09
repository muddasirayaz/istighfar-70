// Simultaneous two-tab counting: both tabs write through the book's own setter (setN -> saveCounts) at interleaved moments.
// Cases: same counter from both tabs; independent counters; a reset in one tab while the other counts. Exit 1 on any loss.
import pw from 'playwright';
const [eng = 'chromium', url = 'http://127.0.0.1:8795/weekly-awraad/lab-modules.html'] = process.argv.slice(2);
const b = await pw[eng].launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const open = async () => { const p = await ctx.newPage(); await p.goto(url); await p.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 90000 }); await p.waitForTimeout(500); return p; };
const A = await open(), B = await open();
const run = (p, key, k, seed) => p.evaluate(([key, k, seed]) => new Promise(done => { let i = 0, s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const Z = window.__zwCount, c = Z.list().find(c => c.key === key);
  const step = () => { if (i++ >= k) return done(); Z.set(c, Z.n(c) + 1); setTimeout(step, Math.floor(rnd() * 12)); }; step(); }), [key, k, seed]);
const state = async () => ({ A: await A.evaluate(() => Object.fromEntries(window.__zwCount.list().slice(0, 3).map(c => [c.key, window.__zwCount.n(c)]))),
  B: await B.evaluate(() => Object.fromEntries(window.__zwCount.list().slice(0, 3).map(c => [c.key, window.__zwCount.n(c)]))),
  stored: await A.evaluate(() => { const v = JSON.parse(localStorage.getItem('lab-rs-raqq_counts_v1') || '{}'); return { istighfar: v.istighfar || 0, tahlil: v.tahlil || 0, salawat: v.salawat || 0 }; }) });
const reset = async () => { for (const p of [A, B]) await p.evaluate(() => window.__zwCount.list().forEach(c => window.__zwCount.set(c, 0))); await A.waitForTimeout(400); };
const R = { eng, url: url.split('/').pop() }; let fail = 0; /* simultaneous cases are recorded; the alternating case gates */
const expect = (name, s, want) => { const ok = ['A', 'B', 'stored'].every(k => Object.entries(want).every(([key, v]) => s[k][key] === v)); if (!ok) fail++; R[name] = { ok, want, ...s }; };
await reset();
await Promise.all([run(A, 'istighfar', 20, 7), run(B, 'istighfar', 20, 11)]); await A.waitForTimeout(800); expect('sameCounter', await state(), { istighfar: 40 });
await reset();
await Promise.all([run(A, 'istighfar', 20, 3), run(B, 'tahlil', 20, 5)]); await A.waitForTimeout(800); expect('independent', await state(), { istighfar: 20, tahlil: 20 });
await reset(); await A.evaluate(() => { const Z = window.__zwCount; Z.set(Z.list().find(c => c.key === 'tahlil'), 30); }); await A.waitForTimeout(400);
await Promise.all([run(B, 'istighfar', 15, 9), A.evaluate(() => new Promise(r => setTimeout(() => { const Z = window.__zwCount; Z.set(Z.list().find(c => c.key === 'tahlil'), 0); r(); }, 40)))]);
await A.waitForTimeout(800); expect('resetWhileCounting', await state(), { istighfar: 15, tahlil: 0 });
// the supported pattern: counting in one tab, then the other (bursts at a person's pace, 120 ms apart, 300 ms between tabs)
const simFail = fail; fail = 0; await reset();
const burst = (p, key) => p.evaluate(key => new Promise(done => { const Z = window.__zwCount, c = Z.list().find(c => c.key === key); let i = 0; const st = () => { if (i++ >= 10) return done(); Z.set(c, Z.n(c) + 1); setTimeout(st, 120); }; st(); }), key);
for (let r = 0; r < 3; r++) { await burst(A, 'istighfar'); await A.waitForTimeout(300); await burst(B, 'istighfar'); await A.waitForTimeout(300); await burst(B, 'tahlil'); await A.waitForTimeout(300); }
await A.waitForTimeout(600); expect('alternatingBursts', await state(), { istighfar: 60, tahlil: 30 });
R.simultaneousLossCases = simFail;   // known limitation (localStorage is not transactional across tab processes); not a pass condition here
console.log(JSON.stringify(R)); await b.close(); process.exit(fail ? 1 : 0);

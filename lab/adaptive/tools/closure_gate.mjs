// Explicit assertions for the output of the existing closure-test.mjs.
// node closure_gate.mjs closure-{chromium,webkit,firefox}.json
// Scope: assertions on recorded diagnostics; not a substitute for browser/pixel tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
export function check(r) {
  assert.ok(['chromium','webkit','firefox'].includes(r.eng), 'known engine');
  assert.deepEqual(r.errors, [], `${r.eng}: page errors`);
  for (const key of ['binServed','bin404']) {
    assert.ok(Array.isArray(r[key]?.requests), `${key}: requests missing`);
    assert.ok(Number.isInteger(r[key]?.carved)&&r[key].carved>0, `${key}: no carved canvas`);
  }
  // Expected routes verified in the reference WebKit and Chromium only;
  // Firefox can select native or outline according to the shaping probe.
  if (r.eng==='webkit') {
    assert.deepEqual(r.binServed.requests,['glyphs.bin']);
    assert.deepEqual(r.bin404.requests,['glyphs.bin','glyphs.json']);
  }
  if (r.eng==='chromium') for(const key of ['binServed','bin404']) assert.deepEqual(r[key].requests,[]);
  for(const [k,h] of [['sheet320x480',480],['sheet844x390',390],['sheet390x844',844]]) {
    assert.ok(r[k], `${k}: missing`); assert.equal(r[k].lastReachable,true,`${k}: last control unreachable`);
    assert.ok(Number.isFinite(r[k].h)&&r[k].h>0&&r[k].h<=h+1,`${k}: bad height`);
    assert.ok(Number.isFinite(r[k].top)&&r[k].top>=-1,`${k}: top clipped`);
    if (k!=='sheet390x844') assert.equal(r[k].scrolls,true,`${k}: no scrolling`);
  }
  assert.equal(r.keyRepaints?.below99,0); assert.equal(r.keyRepaints?.atTarget,1); assert.equal(r.keyRepaints?.squareOn,true);
  if (r.keyRepaints?.measure !== undefined) assert.equal(r.keyRepaints.measure,'paint() calls','repaints must be counted as paint calls');
  if (r.scrim !== undefined) { assert.equal(r.scrim.hitScrim,true,'scrim does not cover the page'); assert.equal(r.scrim.sheetClosed,true,'tap behind did not close the sheet'); }
  return true;
}
function selftest(){
  const good={eng:'webkit',errors:[],binServed:{requests:['glyphs.bin'],carved:2},bin404:{requests:['glyphs.bin','glyphs.json'],carved:2},sheet320x480:{top:48,h:432,scrolls:true,lastReachable:true},sheet844x390:{top:39,h:351,scrolls:true,lastReachable:true},sheet390x844:{top:100,h:744,scrolls:false,lastReachable:true},keyRepaints:{below99:0,atTarget:1,squareOn:true}};
  check(good);
  for (const mutate of [r=>r.errors=['bad'],r=>r.bin404.requests=['glyphs.bin'],r=>r.sheet320x480.lastReachable=false,r=>r.keyRepaints.atTarget=0,r=>r.binServed.carved=0,r=>delete r.sheet844x390]) { const r=JSON.parse(JSON.stringify(good));mutate(r);assert.throws(()=>check(r)); }
  console.log('PASS: 1 positive, 6 negative synthetic controls');
}
if(process.argv[2]==='--self-test')selftest();
else {const files=process.argv.slice(2); assert.ok(files.length===3,'supply all 3 engines');const seen=new Set();for(const f of files){const r=JSON.parse(fs.readFileSync(f,'utf8'));check(r);seen.add(r.eng);console.log('PASS',r.eng);}assert.equal(seen.size,3,'duplicate engines');}

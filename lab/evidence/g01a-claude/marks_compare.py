"""Cross-engine mark-loss gate: for each Arabic run, an engine's with/without-harakat ink ratio must not fall more
than 0.03 below Firefox's for the same page (higher is allowed: Amiri's Allah ligature carries its own marks).
usage: marks_compare.py DIR  (DIR/{chromium,firefox,webkit}/run*-{a,b}.png)"""
import sys, json, subprocess, os
d = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
R = {e: [x['ratio'] for x in json.loads(subprocess.check_output([sys.executable, os.path.join(here, 'marks.py'), os.path.join(d, e)]))['runs']] for e in ('chromium', 'firefox', 'webkit')}
delta = {e: [round(a - f, 4) for a, f in zip(R[e], R['firefox'])] for e in ('chromium', 'webkit')}
ok = all(x >= -0.03 for e in delta for x in delta[e]) and all(r >= 1.02 for e in R for r in R[e])
print(json.dumps({'dir': d, 'ratios': R, 'deltaVsFirefox': delta, 'pass': ok}))

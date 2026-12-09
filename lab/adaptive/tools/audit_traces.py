#!/usr/bin/env python3
"""Read existing blank2.mjs JSON traces; keep all observed exposure episodes.
No claims about unobserved frames or actual pixel visibility. Python 3 stdlib only.
"""
import argparse, json, math, pathlib, statistics, sys

def summary(values):
    s = sorted(values)
    if not s: return {'n': 0, 'p50': None, 'p95': None, 'max': None, 'sum_ms': 0}
    # Match existing blank2.mjs quantile convention for comparability.
    return {'n': len(s), 'p50': s[len(s)//2], 'p95': s[min(len(s)-1, math.floor(.95*len(s)))], 'max': s[-1], 'sum_ms': sum(s)}

def audit(traces):
    if not traces: raise ValueError('no traces')
    episodes=[]; per_run=[]
    for trace in traces:
        es=trace['eps']
        for e in es:
            if e['closed'] not in ('carved','left','open'): raise ValueError('unknown terminal state')
            if isinstance(e['ms'],bool) or not isinstance(e['ms'],(float,int)) or not math.isfinite(e['ms']) or e['ms']<0: raise ValueError('invalid duration')
        episodes.extend(es)
        per_run.append({'label':trace.get('label'), 'all_observed':summary([e['ms'] for e in es]), 'unresolved':sum(e['closed']=='open' for e in es)})
    all_s=summary([e['ms'] for e in episodes]); completed=summary([e['ms'] for e in episodes if e['closed']=='carved']); left=summary([e['ms'] for e in episodes if e['closed']=='left']); unresolved=summary([e['ms'] for e in episodes if e['closed']=='open']); after=summary([e['ms'] for e in episodes if e.get('after') is True]);
    return {'runs':len(traces),'all_observed':all_s,'carved':completed,'left_viewport':left,'unresolved':unresolved,'legacy_includes_unresolved':summary([e['ms'] for e in episodes if e['closed']!='left']), 'sum_observed_element_ms_per_run':all_s['sum_ms']/len(traces), 'episodes_starting_after_landing':after,'per_run':per_run,'limitations':['DOM proxy, not pixels','element-ms can overlap, not wall-clock time','sampling gaps and episodes spanning landing cannot be reconstructed from these traces','left/open durations are exposure observations, not time-to-ready estimates']}

def selftest():
    x=audit([{'eps':[{'ms':100,'closed':'carved'},{'ms':900,'closed':'left'},{'ms':500,'closed':'open','after':True}]}]); assert x['all_observed']['n']==3 and x['all_observed']['sum_ms']==1500 and x['legacy_includes_unresolved']['sum_ms']==600 and x['left_viewport']['n']==1 and x['unresolved']['n']==1 and x['episodes_starting_after_landing']['n']==1
    assert audit([{'eps':[]}])['all_observed']['p95'] is None
    for bad in [-1,float('nan'),True]:
        try: audit([{'eps':[{'ms':bad,'closed':'left'}]}])
        except ValueError: pass
        else: raise AssertionError('bad duration accepted')
    print('PASS: 5 cases (mixed, empty, 3 invalid durations)')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('files',nargs='*');p.add_argument('--self-test',action='store_true');a=p.parse_args()
    if a.self_test: selftest(); return
    print(json.dumps(audit([json.loads(pathlib.Path(f).read_text()) for f in a.files]),indent=2,allow_nan=False))
if __name__=='__main__': main()

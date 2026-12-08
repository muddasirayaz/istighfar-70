import json, glob, statistics as S, re, sys
d0 = sys.argv[1]; order = sys.argv[2].split(',')
rows = {}
for f in glob.glob(d0 + '/*-r[0-9].json'):
    d = json.load(open(f)); v = re.sub(r'-r\d$', '', d['label']); rows.setdefault(v, []).append(d)
def med(v, fn): return round(S.median([fn(d) for d in rows[v]]), 1)
tot = lambda d: sum(x for k, x in d['frames'].items() if k.startswith('STATE'))
print('| variant | runs | scroll latency p50 ms | p95 ms | frames missing main update % | dropped % | paint ms | raster ms | main task ms | layers | layer Mpx |')
print('|' + '---|' * 11)
for v in order:
    if v not in rows: continue
    print('| ' + ' | '.join(str(x) for x in [v, len(rows[v]), med(v, lambda d: d['scrollLatency']['p50']), med(v, lambda d: d['scrollLatency']['p95']),
        med(v, lambda d: 100 * d['frames'].get('STATE_PRESENTED_PARTIAL', 0) / max(1, tot(d))), med(v, lambda d: d['droppedPct']),
        med(v, lambda d: d['traceMs'].get('Paint', 0)), med(v, lambda d: d['traceMs'].get('RasterTask', 0)), med(v, lambda d: d['mainMs']['task']),
        med(v, lambda d: d['layers']['count']), med(v, lambda d: d['layers']['mpx'])]) + ' |')

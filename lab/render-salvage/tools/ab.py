"""A/B verdict per offset: valid only when the original is stable against itself (orig vs orig2 max delta <= 8);
then report lab vs orig: max channel delta and share of pixels > 8."""
import sys, glob, os, json
from PIL import Image, ImageChops
d, tag = sys.argv[1], sys.argv[2]; rows = []
def cmp(x, y):
    A, B = Image.open(x).convert('RGB'), Image.open(y).convert('RGB'); m = ImageChops.difference(A, B).convert('RGB')
    px = [max(t) for t in (m.get_flattened_data() if hasattr(m, 'get_flattened_data') else m.getdata())]
    return max(px), round(100 * sum(1 for v in px if v > 8) / len(px), 3)
for o in sorted(glob.glob(os.path.join(d, f'orig-{tag}-y*.png'))):
    y = o.rsplit('-y', 1)[1][:-4]; o2 = o.replace('/orig-', '/orig2-'); l = o.replace('/orig-', '/lab-')
    noise = cmp(o, o2); lab = cmp(o, l)
    rows.append({'y': int(y), 'stable': noise[0] <= 8, 'noiseMax': noise[0], 'labMax': lab[0], 'labPctGt8': lab[1]})
v = [r for r in rows if r['stable']]
print(json.dumps({'tag': tag, 'validOffsets': len(v), 'of': len(rows), 'labMax': max([r['labMax'] for r in v], default=None), 'rows': sorted(rows, key=lambda r: r['y'])}))

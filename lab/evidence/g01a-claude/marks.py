"""Ink ratio with/without harakat per run; >= 1.02 (each) and mean >= 1.06 means the marks are painted."""
import sys, glob, json, os
from PIL import Image
d = sys.argv[1]; rows = []
def ink(p):
    im = Image.open(p).convert('L'); px = im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()
    return sum(1 for v in px if v < 128)
for a in sorted(glob.glob(os.path.join(d, 'run*-a.png'))):
    b = a[:-6] + '-b.png'; ia, ib = ink(a), ink(b); rows.append({'run': os.path.basename(a)[:-6], 'ink_with': ia, 'ink_without': ib, 'ratio': round(ia / ib, 4) if ib else None})
r = [x['ratio'] for x in rows if x['ratio']]
out = {'dir': d, 'runs': rows, 'min': min(r), 'mean': round(sum(r) / len(r), 4), 'pass': min(r) >= 1.02 and sum(r) / len(r) >= 1.06}
print(json.dumps(out))

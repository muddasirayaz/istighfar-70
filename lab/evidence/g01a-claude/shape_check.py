"""Compare each browser-laid Arabic run width with HarfBuzz shaping of the same text in the same font file.
Agreement within 2% means the browser used that face and applied its contextual shaping (GSUB/GPOS)."""
import sys, json, io, uharfbuzz as hb
from fontTools.ttLib import TTFont
FONTS = {('KFGQPC Uthmanic Script HAFS','400'): 'weekly-awraad/fonts/KFGQPC-Uthmanic-Script-HAFS.ttf',
         ('Amiri','400'): 'weekly-awraad/fonts/amiri_v30_J7aRnpd8CGxBHpUrtLMA7w.woff2',
         ('Amiri','700'): 'weekly-awraad/fonts/amiri_v30_J7acnpd8CGxBHp2VkaY6zp5yGw.woff2'}
def face(path):
    f = TTFont(path); f.flavor = None; buf = io.BytesIO(); f.save(buf); return hb.Face(buf.getvalue())
root, data = sys.argv[1], json.load(open(sys.argv[2]))
cache = {}; rows = []; ok = True
for r in data['runs']:
    key = (r['family'], '700' if int(float(r['weight'])) >= 600 else '400')
    if key not in FONTS: rows.append({**r, 'pass': False, 'why': 'no local face for ' + str(key)}); ok = False; continue
    if key not in cache: cache[key] = face(root + '/' + FONTS[key])
    fc = cache[key]; font = hb.Font(fc); buf = hb.Buffer(); buf.add_str(r['text']); buf.guess_segment_properties()
    hb.shape(font, buf, {})
    adv = sum(p.x_advance for p in buf.glyph_positions) * r['size'] / fc.upem
    ls = float(r['letterSpacing'].replace('px', '')) if r['letterSpacing'] not in ('normal', '') else 0.0
    adv += ls * len(r['text'])
    ratio = r['width'] / adv if adv else 0; good = abs(ratio - 1) <= 0.02 and r['check']
    ok &= good; rows.append({'cls': r['cls'], 'family': r['family'], 'size': r['size'], 'dom': round(r['width'], 1), 'hb': round(adv, 1), 'ratio': round(ratio, 4), 'check': r['check'], 'pass': good})
out = {'engine': data['engine'], 'runs': len(rows), 'pass': ok and not data['failedRequests'] and not data['externalRequests'],
       'loadedFaces': sorted(set(f[0] for f in data['faces'])), 'failedRequests': data['failedRequests'], 'externalRequests': data['externalRequests'], 'rows': rows}
print(json.dumps(out, ensure_ascii=False, indent=1))

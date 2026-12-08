"""Pre-shape every Arabic string of the Daily Wird section with HarfBuzz from the unchanged Madinah font file and write the
glyph outlines per word (SVG path data, font units, y down). Used only where this browser's own shaper fails the probe.
Deterministic; records the font hash and HarfBuzz version. Words are split on the source's own spaces, in order."""
import json, re, hashlib, pathlib, html, sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
ROOT = pathlib.Path(__file__).resolve().parents[2]
TTF = ROOT / 'weekly-awraad/fonts/KFGQPC-Uthmanic-Script-HAFS.ttf'
SHA = '59e20b2403687a67854fd199861abed3528068c035d2689898465d5faf39bb31'
raw = TTF.read_bytes(); assert hashlib.sha256(raw).hexdigest() == SHA, 'Madinah font changed'
spec = json.loads((ROOT / 'lab/manuscript/specimen.json').read_text(encoding='utf-8'))
texts = [html.unescape(re.sub(r'<[^>]+>', '', spec[k])) for k in ('title_ar', 'istighfar.ar', 'tahlil.ar', 'salawat.ar')]
face = hb.Face(hb.Blob(raw)); font = hb.Font(face); tt = TTFont(TTF); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
up = face.upem; asc, desc = tt['hhea'].ascent, -tt['hhea'].descent
def shape(word):
    buf = hb.Buffer(); buf.add_str(word); buf.direction = 'rtl'; buf.script = 'Arab'; buf.language = 'ar'
    hb.shape(font, buf, {})
    pen = SVGPathPen(gs, ntos=lambda v: str(round(v))); x = 0; names = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        g = order[info.codepoint]; names.append(g)
        gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
        x += pos.x_advance
    missing = [n for n in names if n in ('.notdef', 'null')]
    assert not missing, f'{word}: missing glyphs'
    return {'t': word, 'w': x, 'd': pen.getCommands(), 'g': len(names)}
space = shape(' ')['w'] if False else font.get_nominal_glyph(0x20) and font.get_glyph_h_advance(font.get_nominal_glyph(0x20))
out = {'meta': {'font': 'KFGQPC-Uthmanic-Script-HAFS.ttf', 'sha256': SHA, 'harfbuzz': hb.version_string(), 'uharfbuzz': hb.__version__,
                'upem': up, 'ascent': asc, 'descent': desc, 'space': space}, 'lines': {}}
for t in texts:
    words = t.split(' ')
    assert ' '.join(words) == t and all(words), 'unexpected spacing in source'
    out['lines'][t] = [shape(w) for w in words]
p = ROOT / 'weekly-awraad/lab-manuscript-outlines.json'
p.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(p.name, p.stat().st_size, 'bytes;', sum(len(v) for v in out['lines'].values()), 'words; harfbuzz', hb.version_string())

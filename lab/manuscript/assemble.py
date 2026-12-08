"""Build weekly-awraad/lab-manuscript.html from src/lab-manuscript.src.html.
Every source string is cut byte-for-byte from the pinned baseline blob; nothing is typed by hand. Fails closed."""
import re, subprocess, json, sys, hashlib, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
COMMIT, BLOB = '98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd', 'e5f67b5aa30757c0f604fd4f13ea0a20714db4ef'
raw = subprocess.run(['git','-C',str(ROOT),'cat-file','blob',BLOB], capture_output=True, check=True).stdout
assert hashlib.sha1(b'blob %d\0' % len(raw) + raw).hexdigest() == BLOB, 'baseline blob mismatch'
assert subprocess.run(['git','-C',str(ROOT),'rev-parse',f'{COMMIT}:weekly-awraad/index.html'],capture_output=True,text=True).stdout.strip()==BLOB
src = raw.decode('utf-8')
def one(pat, text, flags=re.S):
    m = re.findall(pat, text, flags)
    if len(m) != 1: sys.exit(f'FAIL: pattern matched {len(m)}x: {pat[:80]}')
    return m[0]
sec = one(r'(<section id="daily-wird".*?</section>)', src)
F = {}
F['eyebrow']  = one(r'<span class="section-eyebrow">(.*?)</span>', sec)
F['title_ar'] = one(r'<h2 id="daily-wird-title" class="section-title-ar" lang="ar" dir="rtl">(.*?)</h2>', sec)
F['title_en'] = one(r'<p class="section-title-en">(.*?)</p>', sec)
F['meta']     = one(r'<p class="section-meta">(.*?)</p>', sec)
for key in ('istighfar','tahlil','salawat'):
    ent = one(r'(<div class="wird-entry" data-id="%s">.*?</button>)' % key, sec)
    F[key+'.ar']       = one(r'<p class="ar" lang="ar" dir="rtl">(.*?)</p>', ent)
    F[key+'.translit'] = one(r'<p class="translit">(.*?)</p>', ent)
    F[key+'.transl']   = one(r'<p class="transl">(.*?)</p>', ent)
    F[key+'.target']   = one(r'data-target="(\d+)" data-key="%s"' % key, ent)
F['m.label'] = one(r'<p class="muraqabah-label">(.*?)</p>', sec)
F['m.desc']  = one(r'<p class="muraqabah-desc">(.*?)</p>', sec)
mt = one(r'<p class="muraqabah-time" id="muraq-time">(\d+):(\d\d)</p>', sec)
F['silence.seconds'] = str(int(mt[0])*60 + int(mt[1]))
span = one(r'var SPAN = (\d+), end = 0', src)                       # the baseline's running timer agrees with its label
assert int(span) == int(F['silence.seconds'])*1000, 'baseline timer label/span disagree'
assert [F[k+'.target'] for k in ('istighfar','tahlil','salawat')] == ['100','100','100']
# fonts: the baseline's own @font-face rules for the faces this page uses, copied verbatim
fs = src.index("<style>/* the book's own type"); faces = re.findall(r'@font-face \{.*?\n\}', src[fs:src.index('</style>', fs)], re.S)
keep = [f for f in faces if ("'Cormorant Garamond'" in f or "'Source Sans 3'" in f or ("'Amiri'" in f and 'font-style: normal' in f))]
kf = one(r"(@font-face \{ font-family: 'KFGQPC Uthmanic Script HAFS';.*?\})", src)
F['FONTFACES'] = '\n'.join(keep + [kf])
F['PALETTE'] = (ROOT/'lab/manuscript/palette.css').read_text().strip()
F['SECTION'] = sec
F['BASELINE'] = f'{COMMIT} · weekly-awraad/index.html blob {BLOB}'
tpl = (ROOT/'lab/manuscript/src/lab-manuscript.src.html').read_text(encoding='utf-8')
used = set(re.findall(r'\{\{([A-Za-z_.]+)\}\}', tpl))
missing = used - set(F)
if missing: sys.exit(f'FAIL: unknown markers {missing}')
out = re.sub(r'\{\{([A-Za-z_.]+)\}\}', lambda m: F[m.group(1)], tpl)
(ROOT/'weekly-awraad/lab-manuscript.html').write_text(out, encoding='utf-8')
# offline: the precache list is every font the built page names, nothing else; the cache is named by the build
fonts = sorted(set(re.findall(r"url\('?(fonts/[^')]+)'?\)", out)))
build = hashlib.sha256(out.encode()).hexdigest()[:12]
sw = (ROOT/'lab/manuscript/src/lab-manuscript-sw.src.js').read_text(encoding='utf-8').replace('{{BUILD}}', build).replace('{{FONTS}}', json.dumps(fonts))
(ROOT/'weekly-awraad/lab-manuscript-sw.js').write_text(sw, encoding='utf-8')
man = json.loads((ROOT/'lab/manuscript/src/lab-manuscript.src.webmanifest').read_text(encoding='utf-8'))
for i in man['icons']: assert (ROOT/'weekly-awraad'/i['src']).exists(), i['src']
(ROOT/'weekly-awraad/lab-manuscript.webmanifest').write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'offline: {len(fonts)} fonts precached; cache lab-lm-{build}')
spec = {k: v for k, v in F.items() if k not in ('FONTFACES','PALETTE','SECTION')}
(ROOT/'lab/manuscript/specimen.json').write_text(json.dumps(spec, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'built weekly-awraad/lab-manuscript.html ({len(out.encode())} bytes); {len(used)} markers; {len(keep)+1} font rules')

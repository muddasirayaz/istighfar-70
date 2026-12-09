"""Build weekly-awraad/lab-render-salvage.html from the pinned original (98dfcec weekly-awraad/index.html).
Every edit is an exact, counted replacement; nothing else changes. Run from the repo root: python3 lab/render-salvage/build.py"""
import hashlib, subprocess, sys
CONTROL = '--control' in sys.argv  # isolation edits only, no render edits: an A/B twin for device comparison
BASE, PATH = '98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd', 'weekly-awraad/index.html'
BLOB = 'e5f67b5aa30757c0f604fd4f13ea0a20714db4ef'
src = subprocess.run(['git', 'cat-file', 'blob', BLOB], capture_output=True, check=True).stdout
assert subprocess.run(['git', 'rev-parse', f'{BASE}:{PATH}'], capture_output=True, text=True).stdout.strip() == BLOB
s = src.decode('utf-8')
EDITS = []
def edit(tag, old, new, n=1):
    global s
    c = s.count(old); assert c == n, f'{tag}: expected {n} got {c}'
    s = s.replace(old, new); EDITS.append(tag)

# 1. Isolation (experimental copy on the production origin must not touch the reader's real progress or the book's cache)
P = 'lab-rs-'
edit('storage:boot', 'localStorage.getItem("raqq_prefs_v1")', f'localStorage.getItem("{P}raqq_prefs_v1")')
edit('storage:prefs', "var PREFS_KEY = 'raqq_prefs_v1';", f"var PREFS_KEY = '{P}raqq_prefs_v1';")
edit('storage:counts', "var COUNT_KEY = 'raqq_counts_v1';", f"var COUNT_KEY = '{P}raqq_counts_v1';")
edit('storage:scroll', "var RPK = 'raqq-scroll-y';", f"var RPK = '{P}raqq-scroll-y';")
edit('storage:zawiya', "var ZW_KEY = 'awraad_zawiya_v1',", f"var ZW_KEY = '{P}awraad_zawiya_v1',")
edit('storage:place', "localStorage.setItem('zw-place'", f"localStorage.setItem('{P}zw-place'")
edit('storage:place-read', "localStorage.getItem('zw-place'", f"localStorage.getItem('{P}zw-place'")
edit('no-sw', "addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });",
     "/* lab copy: no service worker (the production worker caches cache-first) */")
edit('no-manifest', '<link rel="manifest" href="manifest.webmanifest">', '<meta name="robots" content="noindex,nofollow">')

if not CONTROL:
    # 2. Rendering: the paper's ambient layers keep their exact look but stop blending against the page every frame.
    #    Light theme: multiply by a grey g equals black at alpha (1-g) -> the grain becomes plain alpha over the ink, exactly.
    #    Layers under the opaque folio blend only with the solid page colour -> pre-blended colours/transfer, exact.
    #    Dark grain keeps soft-light (not expressible without blending over moving content).
    edit('filter:grain', '<rect width="100%" height="100%" filter="url(#g)"/>',
         '<filter id="g-l"><feTurbulence type="fractalNoise" baseFrequency="0.8 0.35" numOctaves="4" seed="3" stitchTiles="stitch"/>'
         '<feColorMatrix type="saturate" values="0" result="n"/>'
         '<feColorMatrix color-interpolation-filters="sRGB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 0 0 0 1"/>'
         '<feComposite in2="n" operator="in"/></filter>\n  <rect width="100%" height="100%" filter="url(#g)"/>')
    T = lambda r, g, b: (f'<feFuncR type="table" tableValues="{r}"/><feFuncG type="table" tableValues="{g}"/>'
                         f'<feFuncB type="table" tableValues="{b}"/>')
    MOTTLE = '<feTurbulence type="fractalNoise" baseFrequency="0.04 0.03" numOctaves="2" seed="17" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>'
    edit('filter:mottle', '<rect width="100%" height="100%" filter="url(#m)"/>',
         f'<filter id="m-l">{MOTTLE}<feComponentTransfer color-interpolation-filters="sRGB"><feFuncR type="linear" slope="0.901961"/>'
         '<feFuncG type="linear" slope="0.854902"/><feFuncB type="linear" slope="0.792157"/></feComponentTransfer></filter>'
         f'<filter id="m-d">{MOTTLE}<feComponentTransfer color-interpolation-filters="sRGB">'
         + T('0.003937 0.062745 0.207689', '0.003460 0.058824 0.197028', '0.002599 0.050980 0.174854') +
         '</feComponentTransfer></filter>\n  <rect width="100%" height="100%" filter="url(#m)"/>')
    fox = s[s.index('.foxing {'):]; fox = fox[:fox.index('}') + 1]
    grads = fox[fox.index('background:') + len('background:'):fox.rindex(';')].strip()
    assert grads.count('#8B7355') == 8 and grads.count('#7A6B50') == 8
    grads = grads.replace('#8B7355', 'var(--rs-a)').replace('#7A6B50', 'var(--rs-b)')
    CSS = f"""<style id="render-salvage">
/* Lab: same ambient paper, no per-frame blend (see lab/render-salvage/README.md). Colours are the CSS blend results
   against the solid page colour (#E6DACA light, #100F0D dark), computed once. */
:root {{ --rs-grain: url(#g-l); --rs-grain-blend: normal; --rs-mottle: url(#m-l); --rs-a: #7D6243; --rs-b: #6E5B3F; }}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{ --rs-grain: url(#g); --rs-grain-blend: soft-light; --rs-mottle: url(#m-d); --rs-a: #130E09; --rs-b: #0F0D08; }} }}
:root[data-theme="dark"] {{ --rs-grain: url(#g); --rs-grain-blend: soft-light; --rs-mottle: url(#m-d); --rs-a: #130E09; --rs-b: #0F0D08; }}
@media screen {{
html .grain {{ mix-blend-mode: var(--rs-grain-blend); }}
html .grain rect {{ filter: var(--rs-grain); }}
html .mottle, html .foxing, html .stain {{ mix-blend-mode: normal; }}
html .mottle rect {{ filter: var(--rs-mottle); }}
html .foxing {{ background: {grads}; }}
html .stain {{ background: radial-gradient(ellipse 40% 25% at 85% 20%, var(--rs-a) 0%, transparent 70%), radial-gradient(ellipse 30% 20% at 10% 75%, var(--rs-b) 0%, transparent 60%); }}
}} /* print keeps the original blend stack: on paper the backdrop is not the page colour */
</style>
</head>"""
    edit('css:render-salvage', '</head>', CSS)
edit('title', '<title>', '<title>Lab · render control · ' if CONTROL else '<title>Lab · render · ')
out = s.encode('utf-8')
dest = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'weekly-awraad/lab-render-salvage.html'
open(dest, 'wb').write(out)
print(dest, len(EDITS), 'edits;', len(src), '->', len(out), 'bytes; sha256', hashlib.sha256(out).hexdigest()[:16])

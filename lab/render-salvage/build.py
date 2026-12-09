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
.paper-svg {{ position: absolute; left: 0; top: 0; width: 100%; height: 100%; }} /* the paper SVGs sit inside their fixed div (WebKit) */
@media screen {{
html .grain {{ mix-blend-mode: var(--rs-grain-blend); }}
html .grain rect {{ filter: var(--rs-grain); }}
html .mottle, html .foxing, html .stain {{ mix-blend-mode: normal; }}
html .mottle rect {{ filter: var(--rs-mottle); }}
html .foxing {{ background: {grads}; }}
html .stain {{ background: radial-gradient(ellipse 40% 25% at 85% 20%, var(--rs-a) 0%, transparent 70%), radial-gradient(ellipse 30% 20% at 10% 75%, var(--rs-b) 0%, transparent 60%); }}
/* compatibility (README 4e): the toolbar's colours are color-mix only; without color-mix (Safari < 16.2, older WebViews)
   they are dropped and the toolbar turns transparent. :where() keeps these below the book's rules wherever color-mix works. */
:where(.toolbar) {{ background: var(--paper-light); border-bottom: .5px solid rgba(150, 120, 70, .12); }}
/* text effects (README 4c): the live Arabic under a verified carving is transparent, so its depth filter draws nothing -- dropped;
   the translations' pressed filter becomes the same offset shadow as text-shadow (no offscreen surface per paragraph) */
html.zw-hand-ok:not(.zw-plain) .ar, html.zw-hand-ok:not(.zw-plain) .section-title-ar, html.zw-hand-ok:not(.zw-plain) .zawiyah-ar,
html.zw-hand-ok:not(.zw-plain) .main-subtitle, html.zw-hand-ok:not(.zw-plain) .bismillah {{ filter: none; }}
html .transl, html .section-title-en, html .main-title {{ filter: none; text-shadow: .2px .3px .6px rgba(10,8,4,.10); }}
}} /* print keeps the original blend stack: on paper the backdrop is not the page colour */
</style>
</head>"""
    edit('css:render-salvage', '</head>', CSS)
if not CONTROL:
    # 2b. WebKit: a position:fixed <svg> that carries a filter has the filter re-rendered on every scroll frame of the page (about
    #     3.5 s a frame at 3x for the 4-octave grain; no script involved). The same SVG inside a fixed <div> is drawn once. The div
    #     takes the class, so every grain/mottle rule (opacity, blend, the lab's theme variables, print) applies unchanged.
    #     Found and measured by a separate investigation (bare-page controls with and without the cause); see README section 4b.
    for k, u in (('grain', 'g'), ('mottle', 'm')):
        edit(f'webkit:fixed-svg-{k}', f'<svg class="{k}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">',
             f'<div class="{k}" aria-hidden="true"><svg class="paper-svg" xmlns="http://www.w3.org/2000/svg">')
        edit(f'webkit:fixed-svg-{k}-end', f'filter="url(#{u})"/>\n</svg>\n', f'filter="url(#{u})"/>\n</svg></div>\n')
    # 2c. Idle: the book stills an off-screen section's drifting star and travelling gold numeral with a CSS class, but inside the
    #     four content-visibility:auto sections the browser does not restyle skipped content, so the class never takes and those
    #     ornaments (main-thread animations) tick unseen: ~85 ms of main thread per second on the title page (Chromium, measured).
    #     The same observer now also pauses them directly, and plays exactly those again when the section comes back.
    edit('idle:sleep-pause', "es.forEach(function (e) { e.target.classList.toggle('zw-asleep', !e.isIntersecting); });",
         "es.forEach(function (e) { e.target.classList.toggle('zw-asleep', !e.isIntersecting);\n"
         "      try { if (!e.isIntersecting) { e.target.__zwHeld = e.target.getAnimations({ subtree: true }).filter(function (a) { return a.playState === 'running'; }); e.target.__zwHeld.forEach(function (a) { a.pause(); }); }   // lab: render salvage\n"
         "        else if (e.target.__zwHeld) { e.target.__zwHeld.forEach(function (a) { a.play(); }); e.target.__zwHeld = null; } } catch (er) {} });")
    # 3a. Chromium churn: the carved passage's hidden live text (SR_ONLY) sits 1 px outside its box (margin:-1px) with a zero clip;
    #     inside the content-visibility sections Blink then reports it as off screen, the far observer lets the carving go, the
    #     live text returns, is carved again -- a loop that leaves on-screen Arabic blank about half the time (Chromium only;
    #     WebKit and Gecko do not loop). Margin 0: same invisible box, same accessibility, no loop.
    edit('sr-only:margin',
         "var SR_ONLY = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;';",
         "var SR_ONLY = 'position:absolute;width:1px;height:1px;margin:0;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;';")
    # 3. Arabic flat lane: while the worker cuts one passage's relief, a passage already on the screen with no carving is set
    #    at once in flat ink -- the same stamp the relief then deepens in the same canvas (the original's own path for a block the
    #    reader is looking at). Fail-closed is unchanged: only the hand's verified stamp is shown, never the browser's text.
    edit('flat:done-check',
         "if ((!prev.classList.contains('zw-cut') || prev.getAttribute('data-ink-light') === HAND_LIGHT.key) && !handSharper(el)) return;",
         "if ((!prev.classList.contains('zw-cut') || prev.getAttribute('data-ink-light') === HAND_LIGHT.key) && !handSharper(el) && (HAND_FLAT_ONLY || !prev.classList.contains('zw-flat'))) return;")
    edit('flat:only',
         "        window.__handFlatN = (window.__handFlatN || 0) + 1;\n      } catch (e) {}\n    }\n",
         "        window.__handFlatN = (window.__handFlatN || 0) + 1;\n      } catch (e) {}\n    }\n"
         "    if (HAND_FLAT_ONLY) { jobs.forEach(function (j) { delete HAND_BANDS[j.id]; }); delete HAND_JOBS[pid]; HAND_PENDING = false; return true; }   // lab: flat lane\n")
    edit('flat:pump',
         "    if (handBusy || window.__handStill) return;                     // __handStill: diagnosis only (the page's cost without the cut)\n",
         "    if (window.__handStill) return;                                 // __handStill: diagnosis only (the page's cost without the cut)\n"
         "    if (handBusy) { handFlatLane(); return; }                       // lab: the screen is not left blank behind the relief queue\n")
    edit('flat:lane',
         "  var handNear = new Set(), handBusy = false, handQ = [], handIO = null, handFar = null, handLive = 0;\n",
         "  var handNear = new Set(), handBusy = false, handQ = [], handIO = null, handFar = null, handLive = 0;\n"
         "  // lab flat lane: one on-screen, uncarved passage per task, nearest the reading line first; held during a hard fling, as the cut is\n"
         "  var HAND_FLAT_ONLY = false, handFlatT = 0;\n"
         "  function handFlatLane() {\n"
         "    if (handFlatT || window.__rsFlatLane === false) return;\n"
         "    handFlatT = setTimeout(function () {\n"
         "      handFlatT = 0; if (!handBusy || (handFast() && handSpeed() > 1.5)) return;\n"
         "      var mid = innerHeight * HAND_READ, best = null, bd = 1e9;\n"
         "      handNear.forEach(function (el) { var w = el.previousElementSibling;\n"
         "        if ((w && (w.classList.contains('ink-canvas-wrap') || w.classList.contains('zw-withheld'))) || !el.isConnected || el.offsetWidth <= 1) return;\n"
         "        var r = el.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= innerHeight) return;\n"
         "        var d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = el; } });\n"
         "      if (!best) return;\n"
         "      var pend = HAND_PENDING; HAND_FLAT_ONLY = true;\n"
         "      try { renderCalligraphicInkBatched(1, null, [best]); } catch (e) {}\n"
         "      HAND_FLAT_ONLY = false; HAND_PENDING = pend; window.__rsFlatLaneN = (window.__rsFlatLaneN || 0) + 1;\n"
         "      handFlatLane();\n"
         "    }, 0);\n"
         "  }\n")
edit('title', '<title>', '<title>Lab · render control · ' if CONTROL else '<title>Lab · render · ')
out = s.encode('utf-8')
dest = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'weekly-awraad/lab-render-salvage.html'
open(dest, 'wb').write(out)
print(dest, len(EDITS), 'edits;', len(src), '->', len(out), 'bytes; sha256', hashlib.sha256(out).hexdigest()[:16])

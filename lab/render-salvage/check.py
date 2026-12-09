"""Source integrity: undo every declared edit on the lab page and require the pinned original, byte for byte.
usage (repo root): python3 lab/render-salvage/check.py [lab.html]"""
import re, subprocess, sys
lab = open(sys.argv[1] if len(sys.argv) > 1 else 'weekly-awraad/lab-render-salvage.html', encoding='utf-8').read()
src = subprocess.run(['git', 'cat-file', 'blob', 'e5f67b5aa30757c0f604fd4f13ea0a20714db4ef'], capture_output=True, check=True).stdout.decode('utf-8')
s = lab
s, n = re.subn(r'<style id="render-salvage">.*?</style>\n</head>', '</head>', s, flags=re.S); assert n <= 1
s, n1 = re.subn(r'<filter id="g-l">.*?</filter>\n  (<rect width="100%" height="100%" filter="url\(#g\)"/>)', r'\1', s, flags=re.S)
s, n2 = re.subn(r'<filter id="m-l">.*?</filter><filter id="m-d">.*?</filter>\n  (<rect width="100%" height="100%" filter="url\(#m\)"/>)', r'\1', s, flags=re.S)
assert (n, n1, n2) in ((1, 1, 1), (0, 0, 0)), (n, n1, n2)
s, nz = re.subn(r"\n      try \{ if \(!e\.isIntersecting\) \{ e\.target\.__zwHeld = .*?\} catch \(er\) \{\} \}\);", " });", s, count=1, flags=re.S)
# WebKit fixed-SVG wrap undone
for k, u in (('grain', 'g'), ('mottle', 'm')):
    s = s.replace(f'<div class="{k}" aria-hidden="true"><svg class="paper-svg" xmlns="http://www.w3.org/2000/svg">', f'<svg class="{k}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">', 1)
    s = s.replace(f'filter="url(#{u})"/>\n</svg></div>\n', f'filter="url(#{u})"/>\n</svg>\n', 1)
s = s.replace("var SR_ONLY = 'position:absolute;width:1px;height:1px;margin:0;padding:0;", "var SR_ONLY = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;", 1)
# flat lane (renderer edits) undone
s = s.replace(" && (HAND_FLAT_ONLY || !prev.classList.contains('zw-flat'))) return;", ") return;", 1)
s, f1 = re.subn(r"    if \(HAND_FLAT_ONLY\) \{[^\n]*// lab: flat lane\n", "", s)
s, f2 = re.subn(r"    if \(window.__handStill\) return;( +)// __handStill: diagnosis only \(the page's cost without the cut\)\n    if \(handBusy\) \{ handFlatLane\(\); return; \}[^\n]*\n",
                lambda m: "    if (handBusy || window.__handStill) return;                     // __handStill: diagnosis only (the page's cost without the cut)\n", s)
s, f3 = re.subn(r"  // lab flat lane:.*?\n  }\n(?=  // the next thing on the page that is drawn)", "", s, flags=re.S)
assert (f1, f2, f3) in ((1, 1, 1), (0, 0, 0)), (f1, f2, f3)
s = s.replace('lab-rs-', '')
s = s.replace('/* lab copy: no service worker (the production worker caches cache-first) */', "addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });")
s = s.replace('<meta name="robots" content="noindex,nofollow">', '<link rel="manifest" href="manifest.webmanifest">', 1)
s = re.sub(r'<title>Lab · render (control )?· ', '<title>', s, count=1)
ok = s == src
print({'render_edits': bool(n), 'flat_lane': bool(f3), 'identical_to_original_after_undo': ok, 'lab_bytes': len(lab.encode()), 'orig_bytes': len(src.encode())})
sys.exit(0 if ok else 1)

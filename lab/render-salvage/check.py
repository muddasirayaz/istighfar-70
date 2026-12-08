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
s = s.replace('lab-rs-', '')
s = s.replace('/* lab copy: no service worker (the production worker caches cache-first) */', "addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });")
s = s.replace('<meta name="robots" content="noindex,nofollow">', '<link rel="manifest" href="manifest.webmanifest">', 1)
s = re.sub(r'<title>Lab · render (control )?· ', '<title>', s, count=1)
ok = s == src
print({'render_edits': bool(n), 'identical_to_original_after_undo': ok, 'lab_bytes': len(lab.encode()), 'orig_bytes': len(src.encode())})
sys.exit(0 if ok else 1)

"""Build weekly-awraad/lab-modules.html: the render-salvage lab copy of the original + three switchable modules
(lighting, lectern, silence ring) and a small Lab sheet to turn them on and off and to preview each hour's light.
Every edit to the original is an exact, counted replacement; module code lives in its own <style>/<script> blocks.
Run from the repo root: python3 lab/modules/build.py"""
import hashlib, json, subprocess, sys, tempfile, os
sys.path.insert(0, os.path.dirname(__file__)); import light
tmp = tempfile.mktemp(suffix='.html')
subprocess.run([sys.executable, 'lab/render-salvage/build.py', '--out', tmp], check=True, capture_output=True)
s = open(tmp, encoding='utf-8').read(); os.remove(tmp); BASE = s
src = subprocess.run(['git', 'cat-file', 'blob', 'e5f67b5aa30757c0f604fd4f13ea0a20714db4ef'], capture_output=True, check=True).stdout.decode('utf-8')
EDITS = []
def edit(tag, old, new, n=1):
    global s
    c = s.count(old); assert c == n, f'{tag}: expected {n} got {c}'
    s = s.replace(old, new); EDITS.append((tag, old, new, n))
def read(name): return open(os.path.join(os.path.dirname(__file__), name), encoding='utf-8').read()

# ── switches: on by default; the Lab sheet keeps the reader's choice on this device (lab key only) ──
edit('mods:boot', '<script>try{var p=JSON.parse(localStorage.getItem("lab-rs-raqq_prefs_v1"))',
     '<script>(function(){var m={light:1,lectern:1,ring:1,steady:1,open:1,key:1};try{var s=JSON.parse(localStorage.getItem("lab-rs-mods")||"{}");for(var k in m)if(k in s)m[k]=s[k]}catch(e){}'
     'var q=function(x){try{return matchMedia(x).matches}catch(e){return false}},off=q("(forced-colors: active)")?"forced colours are on":q("(prefers-contrast: more)")?"more contrast is asked for":"";'
     'if(off){m.light=0;window.__labLightOff=off}'   # lighting steps aside where it could cost legibility (C01's explicit fallback)
     'for(var k in m)if(m[k])document.documentElement.setAttribute("data-mod-"+k,"")})();</script>'
     '<script>try{var p=JSON.parse(localStorage.getItem("lab-rs-raqq_prefs_v1"))')
# ── the hour can be previewed from the Lab sheet (the page's own clock otherwise) ──
edit('light:preview', 'var ph = zwPhase(new Date()), p = ph.p,', 'var ph = window.__labHour ? { p: window.__labHour, f: .5 } : zwPhase(new Date()), p = ph.p,')
edit('light:expose', 'zwLight(); setInterval(zwLight, 2 * 60 * 1000);', 'zwLight(); setInterval(zwLight, 2 * 60 * 1000); window.__zwLightNow = function () { zwNow = \'\'; zwLight(); };')
# (the Lab button is made by ui.js and floats: the book's toolbar is not edited)
# ── lectern: hooks into the book's own counting room (no change to how counting works) ──
edit('lectern:guards', "e.target.closest('.focus-close')", "e.target.closest('.focus-close, .lec-btn')", n=3)
edit('lectern:open-event', "    showDialog(focusEl, from);\n    focusEl.focus({ preventScroll: true });\n    keepAwake();\n  }\n",
     "    showDialog(focusEl, from);\n    focusEl.focus({ preventScroll: true });\n    keepAwake();\n    document.dispatchEvent(new CustomEvent('zw:focus', { detail: c }));   // lab: lectern\n  }\n")
edit('lectern:close-event', "    root.classList.remove('focus-open');\n    hideDialog(focusEl);\n  }\n",
     "    root.classList.remove('focus-open');\n    hideDialog(focusEl);\n    document.dispatchEvent(new CustomEvent('zw:focus-close'));   // lab: lectern\n  }\n"
     "  window.__zwCount = { open: openFocus, close: closeFocus, minus: minusOne, n: getN, set: setN, sync: function (c, n) { n = Math.max(0, Math.min(c.target, n)); var o = getN(c); if (n === o) return; if (n) counts[c.key] = n; else delete counts[c.key]; c.views.forEach(function (v) { v.update(o, n, { sync: true }); }); }, list: function () { return counters; }, el: function () { return focusEl; } };   // lab: lectern, steady\n")
# ── silence ring: the book's three minutes survive a reload (wall-clock end kept under a lab key) ──
edit('ring:save', "      end = Date.now() + SPAN; btn.textContent = 'End';",
     "      end = Date.now() + SPAN; try { if (document.documentElement.hasAttribute('data-mod-ring')) localStorage.setItem('lab-rs-silence-end', String(end)); } catch (e) {}   // lab: ring\n      btn.textContent = 'End';")
edit('ring:clear', "      clearInterval(iv); iv = 0; end = 0; rest();",
     "      clearInterval(iv); iv = 0; end = 0; rest(); try { localStorage.removeItem('lab-rs-silence-end'); } catch (e) {}   // lab: ring")
edit('ring:resume', "    window.__zw && (window.__zw.silence = function () { return end ? Math.round((end - Date.now()) / 1000) : 0; });\n",
     "    window.__zw && (window.__zw.silence = function () { return end ? Math.round((end - Date.now()) / 1000) : 0; });\n"
     "    try { var se = +localStorage.getItem('lab-rs-silence-end');   // lab: ring -- a silence begun before a reload goes on to its end\n"
     "      if (se > Date.now() && se - Date.now() <= SPAN + 2000 && document.documentElement.hasAttribute('data-mod-ring')) { end = se; btn.textContent = 'End'; btn.classList.add('running'); ring.classList.add('on');\n"
     "        document.documentElement.classList.add('zw-still'); awake(); tick(); iv = setInterval(tick, 1000); }\n"
     "      else if (se) { if (Date.now() - se < 216e5 && document.documentElement.hasAttribute('data-mod-ring')) window.__labSilenceAway = se; localStorage.removeItem('lab-rs-silence-end'); } } catch (e) {}\n")
# ── opening (owner, 2026-12-09): the emblem draws itself, the basmala is written beneath it, the veil lifts at three seconds ──
import re as _re
_b = src[src.index('<p class="bismillah"'):]; _b = _b[:_b.index('</p>')]
_svg = _b[_b.index('<svg viewBox='):_b.index('</svg>') + 6]                                  # the book's own pre-shaped basmala
_ids = sorted(set(_re.findall(r'href="#(zt\d+)"', _svg)))
_defs = ''.join(_re.search(r'<path id="' + g + r'" d="[^"]*"/>', src).group(0).replace('id="' + g + '"', 'id="lo-' + g + '"') for g in _ids)
assert len(_ids) >= 10 and _defs.count('<path') == len(_ids), 'basmala outlines not found in the source'
_svg = _re.sub(r'<svg viewBox="([^"]+)" style="[^"]*">', r'<svg class="lab-open-basmala" viewBox="\1" aria-hidden="true" focusable="false"><defs>' + _defs.replace('\\', '\\\\') + '</defs>', _svg, count=1)
_svg = _svg.replace('href="#zt', 'href="#lo-zt'); assert 'href="#zt' not in _svg
# the light passes through a copy of the same letters (uses only; the outlines are defined once, above)
_vb = _re.search(r'viewBox="([^"]+)"', _svg).group(1); _uses = _svg[_svg.index('</defs>') + 7:_svg.rindex('</svg>')]
assert _uses.count('<use ') >= 10
_svg = ('<div class="lob-wrap">' + _svg + '<div class="lob-beam" aria-hidden="true"><svg class="lob-light" viewBox="' + _vb + '" aria-hidden="true" focusable="false">'
        + _uses + '</svg></div></div>')
edit('open:veil', '<circle r="2.5" fill="currentColor" class="veil-dot"/>\n    </g>\n  </svg>\n</div>\n',
     '<circle r="2.5" fill="currentColor" class="veil-dot"/>\n    </g>\n  </svg>\n  ' + _svg + '\n</div>\n'
     '<style id="mod-open">\n' + read('open.css') + '\n</style>\n<script id="mod-open-js">\n' + read('open.js') + '\n</script>\n')
edit('open:dwell-early', 'var drawn = new Promise(function (r) { setTimeout(r, 1000); });',
     'var drawn = new Promise(function (r) { setTimeout(r, document.documentElement.hasAttribute("data-mod-open") ? Math.max(1000, (window.__labOpenMs || 7000) - performance.now()) : 1000); });   /* lab: opening */')
edit('open:dwell', '      liftVeil();\n      handStart();', '      (window.__labOpen || function (f) { f(); })(liftVeil);   // lab: opening\n      handStart();')
# ── sitting key: the book's own record says when a sitting is kept ──
edit('key:sitting', 'r[s] = 1; zwPrune(); zwSave(); zwPaint(k + s);',
     "r[s] = 1; zwPrune(); zwSave(); zwPaint(k + s); document.dispatchEvent(new CustomEvent('zw:sitting', { detail: { day: k, s: s } }));   // lab: key")
edit('key:expose', '  var zwSaveCounts = saveCounts;', '  window.__zwSitting = zwSitting;   // lab: key\n'
     "  window.__zwSync = function () { try { var r = JSON.parse(localStorage.getItem(ZW_KEY)); if (r && typeof r === 'object' && r.d && r.w) zwRec = r; } catch (e) {} zwWasDone = zwDailyDone(); zwPaint(''); };   // lab: steady -- another tab's counts and record\n"
     '  var zwSaveCounts = saveCounts;')
# ── steady: storage refused (private mode, full) is said once instead of being swallowed. (A merged per-write scheme was
#    tried for simultaneous two-tab counting and rejected: localStorage is not consistent across tab processes, so it did not
#    remove the loss; see lab/adaptive/README.md.) ──
edit('steady:refused', 'function saveCounts() { try { localStorage.setItem(COUNT_KEY, JSON.stringify(counts)); } catch(e){} }',
     "function saveCounts() { try { localStorage.setItem(COUNT_KEY, JSON.stringify(counts)); } catch(e){ if (window.__labRefused) window.__labRefused(e); } }   // lab: steady")
edit('key:no-file-on-restore', 'if (!done || was) return;', "if (!done || was || window.__zwRestoring) return;   // lab: key -- taking back a reset is not a sitting")
edit('key:restore', 'function restore(snap) { Object.keys(snap).forEach(function (k) { if (snap[k]) counts[k] = snap[k]; else delete counts[k]; }); saveCounts(); settleAll(); }',
     "function restore(snap) { Object.keys(snap).forEach(function (k) { if (snap[k]) counts[k] = snap[k]; else delete counts[k]; }); window.__zwRestoring = document.documentElement.hasAttribute('data-mod-key'); try { saveCounts(); } finally { window.__zwRestoring = false; } settleAll(); }")
edit('ring:wake', "function awake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { lock = l; }, function () {}); } catch (e) {} }",
     "function awake() { var R = document.documentElement.hasAttribute('data-mod-ring'); try { if (navigator.wakeLock && !(R && lock)) navigator.wakeLock.request('screen').then(function (l) {\n"
     "      if (R) { if (!end) { l.release(); return; } if (lock && lock !== l) lock.release(); l.addEventListener('release', function () { if (lock === l) lock = null; }); }   // lab: ring -- one lock, none left after the silence\n"
     "      lock = l; }, function () {}); } catch (e) {} }")
# ── lighting: generated, gated colours for dawn, dusk and night in both themes (day is the original) ──
out, rep, ok, Ltok, Dtok = light.build(src); assert ok, 'lighting gates failed'
edit('light:ambient', '</filter>\n  <rect width="100%" height="100%" filter="url(#m)"/>',
     '</filter>' + light.filters(out) + '\n  <rect width="100%" height="100%" filter="url(#m)"/>')
edit('css:modules', '</head>', '<style id="mod-light">\n' + light.css(out, Ltok, Dtok) + '\n' + read('light.css') + '\n</style>\n<style id="mod-lectern">\n' + read('lectern.css') + '\n</style>\n<style id="mod-ring">\n' + read('ring.css') + '\n</style>\n<style id="mod-key">\n' + read('key.css') + '\n</style>\n<style id="mod-ui">\n' + read('ui.css') + '\n</style>\n</head>')
edit('js:modules', '</body>', '<script id="mod-lectern-js">\n' + read('lectern.js') + '\n</script>\n<script id="mod-ring-js">\n' + read('ring.js') + '\n</script>\n<script id="mod-steady-js">\n' + read('steady.js') + '\n</script>\n<script id="mod-light-js">\n' + read('light.js') + '\n</script>\n<script id="mod-key-js">\n' + read('key.js') + '\n</script>\n<script id="mod-ui-js">\n' + read('ui.js') + '\n</script>\n</body>')
edit('title', '<title>Lab · render · ', '<title>Lab · modules · ')
open('weekly-awraad/lab-modules.html', 'w', encoding='utf-8').write(s)
json.dump(rep, open('lab/modules/light-report.json', 'w'), indent=1)
# --check: undo every module edit (last first) and require the render-salvage page byte for byte
if '--check' in sys.argv:
    u = s
    for tag, old, new, n in reversed(EDITS):
        assert u.count(new) == n, f'undo {tag}: expected {n} got {u.count(new)}'
        u = u.replace(new, old)
    print('module_edits', len(EDITS), 'identical_to_render_salvage_after_undo', u == BASE)
    if u != BASE: sys.exit(1)
print(len(EDITS), 'module edits;', len(s.encode()), 'bytes; sha256', hashlib.sha256(s.encode()).hexdigest()[:16])

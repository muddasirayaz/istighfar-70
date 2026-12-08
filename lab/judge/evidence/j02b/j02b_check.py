"""J02B retest beyond the judge: the instrument's mobile mode dock, driven as a reader would.
Per profile: (a) real Playwright click on each reading mode from a mid-page reading position keeps the anchor and does not scroll;
(b) a keyboard user reaching the mode controls sees a focus ring that is fully inside the dock and the viewport;
(c) nothing interactive or final in the page is left under the dock (every control and the last line can be brought clear of it);
(d) longest text (A+ to the limit) keeps no horizontal overflow and the anchor; (e) the dock never exceeds 40% of the viewport.
Profiles: 320x640, 390x844, 844x390 (phone landscape), 768x1024, 720x450 @ DPR 2 (a 1440x900 screen at 200% zoom), 1440x900.
usage: python3 j02b_check.py <candidate-root> <out.json>"""
import sys, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
root, out = sys.argv[1], sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/weekly-awraad/lab-instrument.html'
ENGS = sys.argv[3].split(',') if len(sys.argv) > 3 else ['chromium', 'firefox', 'webkit']
PROFILES = [(320, 640, 2), (390, 844, 3), (844, 390, 3), (768, 1024, 2), (720, 450, 2), (1440, 900, 1)]
ANCHOR = "e=>{const r=e.getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),y:Math.round(innerHeight*.25)}}"
def holds(r): return r['top'] <= r['y'] + 3 and r['bottom'] >= r['y'] - 3
results = []
with sync_playwright() as pw:
    for eng in ENGS:
        b = getattr(pw, eng).launch()
        for w, h, dpr in PROFILES:
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=w <= 844, reduced_motion='reduce')
            pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(URL, wait_until='load'); pg.wait_for_timeout(500)
            r = {'engine': eng, 'viewport': [w, h], 'dpr': dpr, 'checks': {}}
            def check(name, fn):
                try: v = fn(); r['checks'][name] = {'pass': bool(v[0]), 'detail': v[1]}
                except Exception as e: r['checks'][name] = {'pass': False, 'detail': 'error: ' + str(e).split('\n')[0]}
            dock = pg.locator('#controls')
            def dock_rect(): return dock.evaluate("e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {top:r.top,bottom:r.bottom,h:r.height,pos:s.position}}")
            def place(): pg.locator('[data-id="tahlil"]').evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)"); pg.wait_for_timeout(350)
            def modes():
                rows = []
                for mode in ('recitation', 'understanding', 'practice'):
                    place(); y0 = pg.evaluate('scrollY'); pg.locator(f'[data-mode="{mode}"]').click(); pg.wait_for_timeout(400)
                    a = pg.locator('[data-id="tahlil"]').evaluate(ANCHOR); a['scrollY_before'] = y0
                    a['pressed'] = pg.locator(f'[data-mode="{mode}"]').get_attribute('aria-pressed'); a['holds'] = holds(a); rows.append(a)
                return all(x['holds'] and x['pressed'] == 'true' for x in rows), rows
            check('real_click_each_mode_keeps_anchor', modes)
            def focus():
                pg.evaluate("document.activeElement&&document.activeElement.blur(); scrollTo(0,0)"); seen = None
                for _ in range(40):
                    pg.keyboard.press('Tab')
                    if pg.evaluate("!!document.activeElement.closest('#controls')"): seen = True; break
                if not seen: return False, 'no mode control reached by Tab'
                f = pg.evaluate("""()=>{const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect(),o=parseFloat(s.outlineWidth)+parseFloat(s.outlineOffset||0),
                    d=e.closest('#controls').getBoundingClientRect(),ring={l:r.left-o,t:r.top-o,r:r.right+o,b:r.bottom+o};
                    return {style:s.outlineStyle,width:s.outlineWidth,offset:s.outlineOffset,ring,dock:{l:d.left,t:d.top,r:d.right,b:d.bottom},vw:innerWidth,vh:innerHeight,label:e.textContent}}""")
                ring, dk = f['ring'], f['dock']
                inside_view = ring['l'] >= -0.5 and ring['t'] >= -0.5 and ring['r'] <= f['vw'] + .5 and ring['b'] <= f['vh'] + .5
                fixed = dock_rect()['pos'] == 'fixed'
                inside_dock = (not fixed) or (ring['t'] >= dk['t'] - .5 and ring['b'] <= dk['b'] + .5 and ring['l'] >= dk['l'] - .5 and ring['r'] <= dk['r'] + .5)
                return f['style'] != 'none' and float(f['width'].replace('px', '')) >= 2 and inside_view and inside_dock, f
            check('keyboard_focus_ring_visible_and_unclipped', focus)
            def clearance():
                d = dock_rect()
                if d['pos'] != 'fixed': return True, 'dock not fixed at this width (sticky rail)'
                bad = pg.evaluate("""()=>{const dock=document.getElementById('controls'),out=[];
                    const els=[...document.querySelectorAll('main button, main a, .foot, .foot *')].filter(e=>e.getClientRects().length);
                    for(const e of els){e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),dt=dock.getBoundingClientRect().top;
                      if(r.bottom>dt+0.5){window.scrollBy(0,r.bottom-dt+8);} const q=e.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2,hit=document.elementFromPoint(x,y);
                      if(!hit||!(hit===e||e.contains(hit)||hit.contains(e))) out.push((e.id||e.className||e.tagName)+' @'+Math.round(q.top)+' dockTop '+Math.round(dt)+' hit '+(hit&&(hit.id||hit.className||hit.tagName)));}
                    scrollTo(0,document.scrollingElement.scrollHeight); const f=document.querySelector('.foot'),fr=f.getBoundingClientRect(),dt=dock.getBoundingClientRect().top;
                    return {covered:out,footBottom:Math.round(fr.bottom),dockTop:Math.round(dt),footClear:fr.bottom<=dt+0.5}}""")
                return (not bad['covered']) and bad['footClear'], bad
            check('nothing_left_under_dock', clearance)
            def dock_size():
                d = dock_rect(); return (d['pos'] != 'fixed') or d['h'] <= 0.4 * h + 1, {'dock_h': round(d['h']), 'limit': round(0.4 * h), 'pos': d['pos']}
            check('dock_at_most_40pct_of_viewport', dock_size)
            def longest():
                pg.locator('[data-mode="practice"]').click()
                for _ in range(12):
                    btn = pg.locator('#larger')
                    if btn.is_disabled() or btn.get_attribute('aria-disabled') == 'true': break
                    btn.click()
                place(); y0 = pg.evaluate('scrollY'); pg.locator('[data-mode="recitation"]').click(); pg.wait_for_timeout(400)
                a = pg.locator('[data-id="tahlil"]').evaluate(ANCHOR)
                ov = pg.evaluate("""()=>{const w=document.documentElement.clientWidth;return {page:document.scrollingElement.scrollWidth-w,
                    ar:[...document.querySelectorAll('.wird-text .ar')].map(e=>e.scrollWidth-e.clientWidth)}}""")
                d = dock_rect(); pg.locator('[data-mode="practice"]').click()
                return holds(a) and ov['page'] <= 1 and max(ov['ar']) <= 1 and ((d['pos'] != 'fixed') or d['h'] <= 0.4 * h + 1), {'anchor': a, 'overflow': ov, 'dock_h': round(d['h'])}
            check('largest_type_no_overflow_anchor_kept', longest)
            pg.evaluate("scrollTo(0,0)"); pg.screenshot(path=out.replace('.json', f'-{eng}-{w}x{h}.png'))
            r['errors'] = errs; results.append(r); ctx.close()
            print(eng, w, h, {k: v['pass'] for k, v in r['checks'].items()}, flush=True)
        b.close()
srv.shutdown()
json.dump({'url': 'weekly-awraad/lab-instrument.html', 'results': results}, open(out, 'w'), indent=1)
fails = [(r['engine'], r['viewport'], k, v['detail']) for r in results for k, v in r['checks'].items() if not v['pass']]
print('TOTAL', sum(len(r['checks']) for r in results) - len(fails), '/', sum(len(r['checks']) for r in results))
for f in fails: print('FAIL', f[0], f[1], f[2], str(f[3])[:260])

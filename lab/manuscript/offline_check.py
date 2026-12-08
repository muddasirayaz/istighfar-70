"""Offline proof for the lab specimen: first visit online registers the scoped worker; then, with the network cut, a reload opens the page,
its fonts and the reader's counts; and the edition's own page (index.html) is NOT served by this worker. usage: offline_check.py <origin> <out.json>"""
import sys, json
from playwright.sync_api import sync_playwright
O, out = sys.argv[1], sys.argv[2]; res = []
with sync_playwright() as pw:
    for eng in ('chromium', 'firefox', 'webkit'):
        r = {'engine': eng}
        try:
            b = getattr(pw, eng).launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(O + '/weekly-awraad/lab-manuscript.html'); pg.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=10000)
            ok = pg.evaluate("""async()=>{if(!('serviceWorker' in navigator))return 'no serviceWorker';const reg=await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),8000))]);
                if(!reg)return 'not ready';for(let i=0;i<40&&!navigator.serviceWorker.controller;i++)await new Promise(r=>setTimeout(r,100));
                const keys=await caches.keys();let n=0;for(const k of keys){n+=(await (await caches.open(k)).keys()).length}return {scope:reg.scope,controlled:!!navigator.serviceWorker.controller,caches:keys,entries:n}}""")
            r['online'] = ok
            if isinstance(ok, dict):
                for _ in range(7): pg.locator('#daily-wird .tashbih-wird').first.click()
                ctx.set_offline(True)
                pg.reload(wait_until='load'); pg.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=10000)
                r['offline'] = pg.evaluate("""()=>({count:document.querySelector('#daily-wird .tashbih-wird .n').textContent,face:document.documentElement.dataset.face,
                    madinahLoaded:document.fonts.check('48px "KFGQPC Uthmanic Script HAFS"','ٱللَّهُ'),cormorant:[...document.fonts].some(f=>f.family.includes('Cormorant')&&f.status==='loaded'),
                    offlineLine:document.getElementById('c-offline').textContent,sectionBytes:document.querySelector('#daily-wird').outerHTML.length})""")
                try: pg.goto(O + '/weekly-awraad/index.html', timeout=8000); r['edition_offline'] = 'served: ' + pg.title()
                except Exception as e: r['edition_offline'] = 'not served (' + str(e).split('\n')[0][:60] + ')'
                r['pass'] = r['offline']['count'] == '7' and r['offline']['face'] in ('madinah', 'outline', 'amiri', 'system') and r['offline']['madinahLoaded'] and r['edition_offline'].startswith('not served')
            else: r['pass'] = None
            r['errors'] = errs; b.close()
        except Exception as e: r['error'] = str(e).split('\n')[0]; r['pass'] = False
        res.append(r); print(json.dumps(r, ensure_ascii=False)[:600], flush=True)
json.dump(res, open(out, 'w'), indent=1, ensure_ascii=False)

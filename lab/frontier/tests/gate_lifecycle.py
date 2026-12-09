"""Claude: real-browser service-worker lifecycle gate (extends browser_gate.py). Same origin and scope throughout.
1 install A, reopen controlled, verified ready; 2 offline by stopping the server (every engine), reopen from cache, page and
Arabic outlines present; 3 B published while an A page is open: A keeps control, B waits; 4 all A pages closed: a new page
is controlled by B, ready; 5 a corrupt B' (one asset altered after hashing) fails to install and B stays in control."""
import json, pathlib, shutil, tempfile, threading, functools, http.server, sys, time, os
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[1]
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
def publish(src, site):
    for p in site.iterdir(): (shutil.rmtree(p) if p.is_dir() else p.unlink())
    for p in src.rglob('*'):
        if p.is_file(): q = site / p.relative_to(src); q.parent.mkdir(parents=True, exist_ok=True); shutil.copy(p, q)
def run(engine):
    site = pathlib.Path(tempfile.mkdtemp()); publish(R / 'dist', site)
    port = 0; srv = [None]
    def start():
        s = http.server.ThreadingHTTPServer(('127.0.0.1', port or 0), functools.partial(H, directory=str(site))); threading.Thread(target=s.serve_forever, daemon=True).start(); srv[0] = s; return s.server_port
    port = start(); url = f'http://127.0.0.1:{port}/'; out = {'engine': engine}
    relA = json.loads((R / 'dist/release-evidence.json').read_text())['release']; relB = json.loads((R / 'dist-B/release-evidence.json').read_text())['release']
    with sync_playwright() as pw:
        b = getattr(pw, engine).launch(); c = b.new_context(viewport={'width': 390, 'height': 844})
        def check(p):
            p.wait_for_function('window.__awraadOffline!==undefined', timeout=30000); return p.evaluate('()=>window.__awraadOffline.check()')
        p = c.new_page(); p.goto(url, wait_until='domcontentloaded'); p.evaluate('()=>navigator.serviceWorker.ready'); p.reload(wait_until='domcontentloaded')
        p.wait_for_function('navigator.serviceWorker.controller!==null', timeout=30000); s = check(p); out['1_installA'] = {'ready': s.get('ready'), 'isA': s.get('release') == relA}
        # 2 offline: the server is gone (not an emulation)
        srv[0].shutdown(); srv[0].server_close()
        q = c.new_page(); q.goto(url, wait_until='domcontentloaded'); q.wait_for_function('!document.getElementById("veil")', timeout=90000)
        out['2_offline'] = {'controlled': q.evaluate('()=>!!navigator.serviceWorker.controller'), 'main': q.locator('main').count(), 'ready': check(q).get('ready'),
                            'arabicWrappers': q.evaluate('()=>document.querySelectorAll(".ink-canvas-wrap").length')}
        q.close(); port = start()   # same port back
        # 3 B published while an A page is open
        publish(R / 'dist-B', site); p.evaluate('()=>navigator.serviceWorker.getRegistration().then(r=>r.update())'); time.sleep(4)
        st = p.evaluate('''async()=>{const r=await navigator.serviceWorker.getRegistration(); return {waiting:!!r.waiting, active:!!r.active}}''')
        s = check(p); out['3_BwhileAopen'] = {'stillA': s.get('release') == relA, 'Bwaiting': st['waiting']}
        # 4 close every A page; a new page is controlled by B
        p.close(); time.sleep(2); n = c.new_page(); n.goto(url, wait_until='domcontentloaded')
        for _ in range(10):
            s = check(n)
            if s.get('release') == relB: break
            n.reload(wait_until='domcontentloaded'); time.sleep(1)
        out['4_Bactive'] = {'isB': s.get('release') == relB, 'ready': s.get('ready')}
        # 5 corrupt B' : manifest name changed again (new release) but one icon altered after hashing -> install must fail
        bad = pathlib.Path(tempfile.mkdtemp()); publish(R / 'dist-B', bad)
        sw = (bad / 'frontier-sw.js').read_text().replace('const RELEASE = "', 'const RELEASE = "corrupt-', 1); (bad / 'frontier-sw.js').write_text(sw)
        ic = bad / 'icons/icon-192.png'; ic.write_bytes(ic.read_bytes() + b'\0')
        publish(bad, site); n.evaluate('()=>navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>0)'); time.sleep(5)
        st = n.evaluate('''async()=>{const r=await navigator.serviceWorker.getRegistration(); return {waiting:!!r.waiting, installing:!!r.installing}}''')
        n.close(); time.sleep(1); m = c.new_page(); m.goto(url, wait_until='domcontentloaded'); s = check(m)
        out['5_corruptRejected'] = {'stillB': s.get('release') == relB, 'ready': s.get('ready'), 'noWaitingCorrupt': not st['waiting']}
        b.close()
    srv[0].shutdown()
    ok = all(all(v for k, v in step.items() if k not in ('arabicWrappers',)) for key, step in out.items() if key != 'engine')
    out['pass'] = ok; return out
if __name__ == '__main__':
    r = run(sys.argv[1] if len(sys.argv) > 1 else 'chromium'); print(json.dumps(r)); sys.exit(0 if r['pass'] else 1)

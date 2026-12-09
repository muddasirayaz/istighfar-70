"""Real browser integration gate. Requires Playwright Python + installed browsers; lab localhost only."""
import argparse, json, pathlib, threading, functools, http.server, tempfile, shutil, os
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()
def serve(directory):
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(directory)));threading.Thread(target=s.serve_forever,daemon=True).start();return s,'http://127.0.0.1:'+str(s.server_port)+'/'
def run(engine):
 with tempfile.TemporaryDirectory() as d:
  d=pathlib.Path(d);shutil.copy(R/'src/state.js',d/'state.js');(d/'index.html').write_text('<!doctype html><script src="state.js"></script>')
  state_server,state_url=serve(d);site_server,site_url=serve(R/'dist')
  try:
   with sync_playwright() as pw:
    kw={};exe=os.environ.get('CHROMIUM_EXECUTABLE');
    if engine=='chromium' and exe:kw={'executable_path':exe,'args':['--no-sandbox','--no-proxy-server']}
    b=getattr(pw,engine).launch(**kw);c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2);a=c.new_page();z=c.new_page();a.goto(state_url);z.goto(state_url)
    targets=json.loads((R/'src/targets.json').read_text())
    for p in [a,z]:p.evaluate('async t=>{window.store=await AwraadState.open("awraad-frontier-lab-test",t,{istighfar:3})}',targets)
    # Queue both batches before awaiting them. page.evaluate promises start in each browser independently via timer.
    for p,prefix in [(a,'a'),(z,'b')]:p.evaluate('prefix=>{window.batch=new Promise((res,rej)=>setTimeout(()=>Promise.all(Array.from({length:20},(_,i)=>store.apply({id:prefix+i,kind:"delta",key:"istighfar",delta:1}))).then(res,rej),400));}',prefix)
    for p in [a,z]:p.evaluate('()=>window.batch');assert p.evaluate('async()=> (await store.read()).values.istighfar')==43
    a.evaluate('()=>store.apply({id:"a0",kind:"delta",key:"istighfar",delta:1})');assert a.evaluate('async()=> (await store.read()).values.istighfar')==43
    a.evaluate('()=>store.apply({id:"reset1",kind:"reset",keys:["istighfar"]})');z.evaluate('()=>store.apply({id:"z1",kind:"delta",key:"istighfar",delta:1})');assert a.evaluate('async()=> (await store.apply({id:"undo1",kind:"undo-reset",resetId:"reset1"})).receipt.status')=='conflict'
    a.reload();a.evaluate('async t=>{window.store=await AwraadState.open("awraad-frontier-lab-test",t,{istighfar:3})}',targets);assert a.evaluate('async()=> (await store.read()).values.istighfar')==1
    a.close();z.close();p=c.new_page();p.goto(site_url,wait_until='domcontentloaded');p.evaluate('()=>navigator.serviceWorker.ready');p.reload(wait_until='domcontentloaded');p.wait_for_function('navigator.serviceWorker.controller!==null',timeout=30000);p.wait_for_function('window.__awraadOffline!==undefined');status=p.evaluate('()=>window.__awraadOffline.check()');assert status['ready'],status
    c.set_offline(True);p.reload(wait_until='domcontentloaded');p.wait_for_function('!document.getElementById("veil")',timeout=90000);assert p.evaluate('()=>window.__awraadOffline.check()')['ready'];assert p.locator('main').count()==1
    b.close();return {'engine':engine,'transaction_race':True,'idempotence':True,'reset_conflict':True,'reload_migration':True,'offline_ready':True,'offline_reopen':True,'limits':'not physical device; no visual/pixel equivalence or update lifecycle certification'}
  finally:state_server.shutdown();site_server.shutdown()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--engine',default='chromium',choices=['chromium','webkit','firefox']);a=p.parse_args();print(json.dumps(run(a.engine),indent=2))

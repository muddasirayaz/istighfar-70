#!/usr/bin/env python3
"""Run at repo root with Playwright browsers installed. No deployment."""
import argparse,json,pathlib,subprocess,threading,hashlib
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path.cwd()
BASE="98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd"
MODS=["translation","references","rhythm","jadwal","arrival","silence","illumination"]
def main(x):return x[x.index(b"<main"):x.rindex(b"</main>")+7]
def run():
    p=argparse.ArgumentParser();p.add_argument("--engine",choices=["chromium","firefox","webkit"],default="chromium");p.add_argument("--all-sections",action="store_true");a=p.parse_args()
    original=subprocess.check_output(["git","show",BASE+":weekly-awraad/index.html"])
    candidate=(ROOT/"weekly-awraad/lab-review.html").read_bytes()
    assert main(original)==main(candidate) and original==(ROOT/"weekly-awraad/index.html").read_bytes()
    out=ROOT/"lab/preview/evidence";out.mkdir(exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler);threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";results=[]
    try:
        with sync_playwright() as p:
            browser=getattr(p,a.engine).launch()
            for w,h in [(320,640),(390,844),(768,1024),(1440,900),(844,390)]:
                for flags in [[],*[[m] for m in MODS],MODS]:
                    ctx=browser.new_context(viewport={"width":w,"height":h},reduced_motion="reduce",service_workers="block");page=ctx.new_page();errors=[];http=[];failed=[]
                    page.on("pageerror",lambda e:errors.append(str(e)))
                    page.on("response",lambda r:http.append(r.url) if r.status>=400 else None)
                    page.on("requestfailed",lambda r:failed.append(r.url))
                    prefix="-".join(flags) or "control"
                    try:
                        page.goto(origin+"/weekly-awraad/lab-review.html?mods="+",".join(flags),wait_until="domcontentloaded",timeout=45000)
                        page.evaluate("document.fonts.ready")
                        for s in (["daily-wird","s1","s2","s3","s4","s5","s6"] if a.all_sections else ["daily-wird","s3","s5"]):
                            page.evaluate("(id)=>document.getElementById(id).scrollIntoView({block:'start',behavior:'instant'})",s);page.wait_for_timeout(1200)
                            page.screenshot(path=str(out/f"{a.engine}-{w}x{h}-{prefix}-{s}.png"),timeout=20000,animations="disabled")
                            fit=page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
                            actual=page.evaluate("()=>['translation','references','rhythm','jadwal','arrival','silence','illumination'].filter(k=>document.documentElement.getAttribute('data-lab-'+k)==='on')")
                            results.append(dict(viewport=[w,h],modules=flags,section=s,fit=fit,flags_exact=actual==flags,withheld=page.locator(".zw-withheld").count(),errors=list(errors),http=list(http),failed=list(failed)))
                    except Exception as e:results.append(dict(viewport=[w,h],modules=flags,runner_error=str(e)[:2000]))
                    finally:ctx.close()
            browser.close()
    finally:server.shutdown()
    report=dict(blob=hashlib.sha1(b"blob "+str(len(candidate)).encode()+b"\0"+candidate).hexdigest(),engine=a.engine,results=results,scope="Source parity, flags, viewport and asset/error checks. No automated visual or glyph certification.")
    (out/f"{a.engine}-report.json").write_text(json.dumps(report,indent=2));return 0 if all(x.get("fit") and x.get("flags_exact") and not any(x.get(k) for k in ["withheld","errors","http","failed"]) for x in results) else 1
if __name__=="__main__":raise SystemExit(run())

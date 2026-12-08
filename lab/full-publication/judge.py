#!/usr/bin/env python3
"""Full publication gate. Run from the repository root. Never publishes."""
import argparse, hashlib, json, os, pathlib, re, subprocess, sys, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

BASE="98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd"
BASE_BLOB="e5f67b5aa30757c0f604fd4f13ea0a20714db4ef"
ROOT=pathlib.Path.cwd()
CAND=ROOT/"weekly-awraad/lab-full-publication.html"
IDS=["daily-wird","s1","s2","s3","s4","s5","s6"]
COUNTS=[3,9,30,29,11,67,26]
PROFILES=[(320,640),(375,667),(390,844),(768,1024),(1440,900),(844,390),(720,450)]
def blob(x): return hashlib.sha1(b"blob "+str(len(x)).encode()+b"\0"+x).hexdigest()
def main(x):
    return x[x.index(b"<main"):x.rindex(b"</main>")+7]
def static():
    src=subprocess.check_output(["git","show",BASE+":weekly-awraad/index.html"])
    candidate=CAND.read_bytes()
    assert blob(src)==BASE_BLOB
    assert main(src)==main(candidate), "immutable source main changed"
    assert (ROOT/"weekly-awraad/index.html").read_bytes()==src, "baseline file altered"
    for mutation in (main(candidate).replace("أَسْتَغْفِرُ".encode(),"أَسْتَغْفِر".encode(),1),main(candidate).replace(b'data-target="100"',b'data-target="99"',1)):
        assert mutation!=main(src), "negative control invalid"
    return {"baseline":BASE,"source_blob":blob(src),"candidate_blob":blob(candidate),"source_main_sha256":hashlib.sha256(main(src)).hexdigest(),"source_exact":True}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def run(engine,viewport,port,out):
    from playwright.sync_api import sync_playwright
    w,h=viewport; checks=[]; errs=[]; missing=[]; external=[]
    def check(name,fn):
        try:
            value=fn(); checks.append({"name":name,"pass":bool(value)})
        except Exception as e: checks.append({"name":name,"pass":False,"error":str(e)[:1000]})
    with sync_playwright() as p:
        b=getattr(p,engine).launch()
        ctx=b.new_context(viewport={"width":w,"height":h},reduced_motion="reduce",service_workers="block")
        page=ctx.new_page();page.on("pageerror",lambda e: errs.append(str(e)))
        page.on("response",lambda r: missing.append(r.url) if r.status>=400 else None)
        origin=f"http://127.0.0.1:{port}"
        def route(r):
            if not r.request.url.startswith(origin+"/") and not r.request.url.startswith(("blob:","data:")):
                external.append(r.request.url); r.abort()
            else:r.continue_()
        page.route("**/*",route)
        page.goto(origin+"/weekly-awraad/lab-full-publication.html",wait_until="domcontentloaded",timeout=45000)
        page.locator("html.fp-js").wait_for(timeout=30000)
        page.evaluate("document.fonts.ready")
        check("175 stable passage keys",lambda:page.locator("[data-fp-key]").count()==175)
        check("25 original repetition controls",lambda:page.locator("#reading [data-target]").count()==25)
        # Baseline renderer may transform source Arabic into a canvas or outline.
        # Inspect all section wrappers; never treat hidden original text as proof of glyph fidelity.
        for sid,n in zip(IDS,COUNTS):
            def section_check():
                page.evaluate("(id)=>document.getElementById(id).scrollIntoView({block:'start',behavior:'instant'})",sid)
                page.wait_for_timeout(900)
                page.screenshot(path=str(out/f"{engine}-{w}x{h}-{sid}.png"),timeout=15000,animations="disabled")
                return page.locator(f"#{sid} [data-fp-key]").count()==n and page.evaluate("document.documentElement.scrollWidth <= innerWidth+2")
            check("section_"+sid,section_check)
        def navigate():
            page.locator("#fp-open").click()
            page.locator("#fp-section").select_option("s5")
            page.locator("#fp-passage").select_option(index=66)
            target=page.locator("#fp-passage").input_value()
            page.locator("#fp-go").click()
            page.wait_for_timeout(800)
            return page.evaluate("k=>{let el=document.querySelector('[data-fp-key=\"'+k+'\"]');let r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}",target)
        check("navigate_to_67th_couplet",navigate)
        def save_resume():
            page.locator("#fp-open").click()
            page.locator("#fp-save").click()
            key=page.evaluate("JSON.parse(localStorage.getItem('awraad-full-lab-bookmark-v1')).key")
            page.locator("#fp-close").click()
            page.reload(wait_until="domcontentloaded")
            page.locator("html.fp-js").wait_for(timeout=30000)
            page.locator("#fp-open").click()
            page.locator("#fp-resume").click()
            page.wait_for_timeout(1000)
            return page.evaluate("k=>{let r=document.querySelector('[data-fp-key=\"'+k+'\"]').getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}",key)
        check("native_reload_resume",save_resume)
        def long_passage():
            page.locator("#fp-open").click()
            page.locator("#fp-section").select_option("s3")
            # Select longest from immutable source manifest, not rendered text.
            m=json.loads((ROOT/"lab/full-publication/manifest.json").read_text())
            r=next(r for r in m["records"] if r["id"]=="s3")
            k=max(r["keys"],key=lambda k:k["characters"])
            page.locator("#fp-passage").select_option(k["key"])
            page.locator("#fp-go").click()
            for _ in range(8): page.locator("#f-up").click()
            page.wait_for_timeout(800)
            page.screenshot(path=str(out/f"{engine}-{w}x{h}-long-max.png"))
            return page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
        check("longest_prose_max_scale_no_horizontal_overflow",long_passage)
        check("no_external_requests",lambda:not external)
        check("no_http_errors",lambda:not missing)
        check("no_js_errors",lambda:not errs)
        # Capture renderer's withholding notices; a withheld passage is safer than wrong Arabic,
        # but full-passage visual availability remains an explicit acceptance gate.
        withheld=page.locator(".zw-withheld").count()
        check("no_observed_withholding_notices",lambda:withheld==0)
        b.close()
    return {"engine":engine,"viewport":[w,h],"checks":checks,"errors":errs,"http_errors":missing,"external":external,"observed_withholding_notices":withheld}
def main_cli():
    ap=argparse.ArgumentParser()
    ap.add_argument("--engine",choices=["chromium","firefox","webkit","all"],default="chromium")
    ap.add_argument("--out",default="lab/full-publication/evidence")
    ap.add_argument("--static-only",action="store_true")
    args=ap.parse_args();out=pathlib.Path(args.out);out.mkdir(parents=True,exist_ok=True)
    report={"static":static(),"profiles":[],"scope":"Full-source structural verification and targeted browser navigation/layout checks; not glyph or WCAG certification."}
    if not args.static_only:
        server=ThreadingHTTPServer(("127.0.0.1",0),Quiet);threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (["chromium","firefox","webkit"] if args.engine=="all" else [args.engine]):
                for view in PROFILES:
                    try:report["profiles"].append(run(engine,view,server.server_port,out))
                    except Exception as e:report["profiles"].append({"engine":engine,"viewport":view,"checks":[{"name":"runner","pass":False,"error":str(e)[:1500]}]})
        finally:server.shutdown()
    (out/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(json.dumps(report,ensure_ascii=False))
    return 0 if all(c["pass"] for p in report["profiles"] for c in p["checks"]) else 1
if __name__=="__main__":sys.exit(main_cli())

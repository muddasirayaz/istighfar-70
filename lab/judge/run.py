#!/usr/bin/env python3
"""Awraad lab evidence runner. Localhost only. No production deploy or aesthetic score."""
import argparse, contextlib, hashlib, http.server, json, pathlib, re, sys, threading, time
from html.parser import HTMLParser

BASELINE_BLOB = "e5f67b5aa30757c0f604fd4f13ea0a20714db4ef"
BASELINE_COMMIT = "98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd"
PATTERN = rb'<section id="daily-wird"[\s\S]*?</section>'
PROFILES = [(320,640),(390,844),(768,1024),(1440,900)]
def git_blob(b):
    return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def extract(b):
    m = re.findall(PATTERN,b)
    if len(m)!=1: raise ValueError("Expected exactly one complete Daily Wird specimen")
    return m[0]
class Texts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.active=None; self.buf=[]; self.values=[]; self.targets=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="p" and a.get("class") in ("ar","translit","transl"):
            self.active=a["class"];self.buf=[]
        if tag=="button" and "data-target" in a:
            self.targets.append([a.get("data-key"),a["data-target"]])
    def handle_data(self,data):
        if self.active:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag=="p" and self.active:
            self.values.append([self.active,"".join(self.buf)])
            self.active=None
def parse(b):
    p=Texts();p.feed(b.decode("utf-8"));return p
def integrity(baseline,candidate,original):
    src=extract(baseline); specimen=extract(candidate)
    s=parse(src); t=parse(specimen)
    return {
        "pinned_baseline_blob":git_blob(baseline)==BASELINE_BLOB,
        "original_preserved":original==baseline,
        "exact_specimen":specimen==src,
        "exact_language_text":s.values==t.values,
        "repetition_targets":t.targets==s.targets==[["istighfar","100"],["tahlil","100"],["salawat","100"]],
        "nine_language_blocks":len(t.values)==9,
    }
def negative_controls(baseline,candidate):
    src=extract(candidate)
    p=parse(src)
    first=p.values[0][1].encode("utf-8")
    mark=next((c for c in p.values[0][1] if "\u064b"<=c<="\u065f"),None)
    if mark is None: raise AssertionError("Expected an Arabic diacritic")
    tampered=candidate.replace(first,first.replace(mark.encode(),b"",1),1)
    altered=candidate.replace(b'data-target="100"',b'data-target="99"',1)
    return {"diacritic_mutation_detected":not integrity(baseline,tampered,baseline)["exact_language_text"],
            "counter_mutation_detected":not integrity(baseline,altered,baseline)["repetition_targets"],
            "baseline_mutation_detected":not integrity(baseline,candidate,baseline+b" ")["original_preserved"]}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
@contextlib.contextmanager
def serve(root):
    from functools import partial
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
    t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
    try:yield "http://127.0.0.1:"+str(server.server_port)
    finally:server.shutdown();server.server_close();t.join()
def require(condition,detail=""):
    if not condition:raise AssertionError(detail or "assertion failed")
def browser_profile(browser,engine,base_url,cand_url,viewport,out,expected,adapter,axe):
    w,h=viewport
    context=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=2 if w<=768 else 1,
        color_scheme="light",reduced_motion="reduce",has_touch=w<=768)
    page=context.new_page();page.set_default_timeout(5000)
    checks=[];errors=[];bad_http=[];outside=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("response",lambda r:bad_http.append([r.status,r.url]) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith((base_url+"/",cand_url+"/")):r.continue_()
        else:outside.append(r.request.url);r.abort()
    context.route("**/*",route)
    def check(name,fn):
        try:fn();checks.append({"name":name,"pass":True})
        except Exception as e:checks.append({"name":name,"pass":False,"detail":str(e)[:600]})
    def screenshot(label):
        page.screenshot(path=str(out/(engine+"-"+str(w)+"-"+label+".png")),animations="disabled",timeout=15000)
    def load(url):
        page.goto(url,wait_until="load",timeout=30000)
        page.evaluate("document.fonts ? document.fonts.ready.then(()=>true) : true")
    metrics={}
    page.add_init_script("""window.__labPerf={lcp:null,cls:0};
try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__labPerf.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch(e){}
try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__labPerf.cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(e){}""")
    baseline_errors=[];baseline_http=[];baseline_outside=[]
    check("baseline_load_and_screenshot",lambda:(load(base_url+"/weekly-awraad/index.html"),screenshot("baseline-home"),page.locator("#daily-wird").scroll_into_view_if_needed(),screenshot("baseline-daily")))
    baseline_errors[:]=errors;baseline_http[:]=bad_http;baseline_outside[:]=outside
    errors.clear();bad_http.clear();outside.clear()
    check("candidate_load",lambda:load(cand_url+"/"+candidate_path))
    def source_dom():
        actual=page.locator("#daily-wird .wird-entry .wird-text p").evaluate_all("(els)=>els.map(e=>[e.className,e.textContent])")
        require(actual==expected,repr(actual)[:250])
    check("runtime_exact_text",source_dom)
    def overflow():
        require(page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"horizontal page overflow")
        require(page.locator("#daily-wird").is_visible(),"daily section invisible")
        for p in page.locator("#daily-wird .wird-text .ar").all():
            require(p.is_visible(),"Arabic invisible")
            require(p.evaluate("e=>e.scrollWidth<=e.clientWidth+1"),"Arabic block horizontally clipped")
    check("layout_no_horizontal_overflow",overflow)
    check("candidate_screenshot",lambda:screenshot("candidate-home"))
    if adapter=="instrument":
        def controls():
            buttons=page.locator(".counter");require(buttons.count()==3)
            for n in range(3):
                b=buttons.nth(n);require(b.is_visible())
                require(b.evaluate("e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44}"),"counter target under 44px")
            b=buttons.nth(0);b.focus();page.keyboard.press("Enter");require("1 / 100" in b.inner_text())
            require("0 / 100" in buttons.nth(1).inner_text(),"counter cross-talk")
            b.click();require("2 / 100" in b.inner_text())
            page.locator(".count-actions button").nth(0).click();require("1 / 100" in b.inner_text())
            buttons.nth(1).click();require("1 / 100" in buttons.nth(1).inner_text())
            page.reload(wait_until="load");require("1 / 100" in buttons.nth(0).inner_text());require("1 / 100" in buttons.nth(1).inner_text())
            b=buttons.nth(0)
            for _ in range(99):b.evaluate("e=>e.click()")
            require("100 / 100" in b.inner_text());require(b.get_attribute("aria-disabled")=="true")
            b.evaluate("e=>e.click()");require("100 / 100" in b.inner_text(),"counter exceeded target")
            page.locator(".count-actions button").nth(0).click();require("99 / 100" in b.inner_text())
            page.once("dialog",lambda d:d.dismiss());page.locator(".count-actions button").nth(1).click();require("99 / 100" in b.inner_text(),"cancel reset changed count")
            page.once("dialog",lambda d:d.accept());page.locator(".count-actions button").nth(1).click();require("0 / 100" in b.inner_text(),"reset failed")
            require("1 / 100" in buttons.nth(1).inner_text(),"reset cross-talk")
        check("count_keyboard_click_undo_reset_cap_reload",controls)
        def modes():
            page.locator('[data-mode="recitation"]').click();require(not page.locator(".transl").first.is_visible());require(page.locator(".counter").first.is_visible())
            page.locator('[data-mode="understanding"]').click();require(page.locator(".transl").first.is_visible());require(not page.locator(".counter").first.is_visible())
            page.locator('[data-mode="practice"]').click();require(page.locator(".counter").first.is_visible())
            for _ in range(6):page.locator("#larger").click()
            overflow()
            for _ in range(6):page.locator("#smaller").click()
        check("reading_modes_and_large_type",modes)
        def position():
            page.locator('[data-id="tahlil"]').evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)")
            page.wait_for_timeout(350)
            saved=page.evaluate("JSON.parse(localStorage.getItem('awraad-lab-instrument-v1')).position")
            require(saved and saved["key"]=="tahlil",repr(saved))
            page.reload(wait_until="load")
            page.wait_for_timeout(500)
            r=page.locator('[data-id="tahlil"]').evaluate("e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,y:innerHeight*.25}}")
            require(r["top"]<=r["y"]+3 and r["bottom"]>=r["y"]-3,repr(r))
        check("semantic_resume",position)
        def mode_anchor():
            page.locator('[data-id="tahlil"]').evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)")
            page.wait_for_timeout(350)
            page.locator('[data-mode="recitation"]').click()
            rr=page.locator('[data-id="tahlil"]').evaluate("e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,y:innerHeight*.25}}")
            require(rr["top"]<=rr["y"]+3 and rr["bottom"]>=rr["y"]-3,repr(rr))
        check("mode_switch_keeps_reading_anchor",mode_anchor)
        page.locator('[data-mode="practice"]').click()
        def timer():
            page.clock.install()
            page.locator("#muraq-btn").click();require(page.locator("#muraq-time").inner_text()=="3:00")
            page.locator('[data-mode="understanding"]').click();require(page.locator("#muraq-btn").is_visible())
            page.clock.fast_forward(181000);require(page.locator("#muraq-time").inner_text()=="Complete")
            page.locator("#muraq-btn").click();page.locator("#muraq-btn").click();require(page.locator("#muraq-time").inner_text()=="3:00")
            page.locator('[data-mode="practice"]').click()
        check("timer_completion_cancel_and_mode_switch",timer)
    elif adapter in ADAPTERS:
        # separately implemented adapters (lab/judge/adapters/<name>.py); same check/require/screenshot contract as above
        ADAPTERS[adapter](page=page,context=context,check=check,require=require,overflow=overflow,screenshot=screenshot,
                          url=cand_url+"/"+candidate_path,out=out,engine=engine,viewport=(w,h),checks=checks)
    else:
        checks.append({"name":"candidate_interaction_adapter","pass":False,"detail":"No adapter; cannot certify counters, timers or resume"})
    def dark():
        page.emulate_media(color_scheme="dark",reduced_motion="reduce")
        overflow();screenshot("candidate-dark")
    check("dark_mode_screenshot",dark)
    def a11y():
        require(axe is not None,"axe-core local file required; not tested")
        page.add_script_tag(path=str(axe))
        result=page.evaluate("async()=>await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
        (out/(engine+"-"+str(w)+"-axe.json")).write_text(json.dumps(result,indent=2))
        critical=[v["id"] for v in result["violations"] if v["impact"] in ("critical","serious")]
        require(not critical,repr(critical))
    check("axe_critical_serious",a11y)
    try:metrics=page.evaluate("window.__labPerf")
    except Exception:pass
    check("no_candidate_js_errors",lambda:require(not errors,repr(errors)))
    check("no_candidate_http_errors",lambda:require(not bad_http,repr(bad_http)))
    check("no_external_requests",lambda:require(not outside,repr(outside)))
    context.close()
    return {"engine":engine,"browser_version":browser.version,"viewport":[w,h],"checks":checks,"baseline_errors":baseline_errors,"baseline_http":baseline_http,"baseline_outside":baseline_outside,"lab_performance_observation":metrics}

def _load_adapters():
    import importlib.util
    found={}
    for f in sorted((pathlib.Path(__file__).parent/"adapters").glob("*.py")):
        spec=importlib.util.spec_from_file_location("adapter_"+f.stem,f);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
        if hasattr(m,"run"):found[f.stem]=m.run
    return found
ADAPTERS=_load_adapters()
def main():
    global candidate_path
    p=argparse.ArgumentParser();p.add_argument("--baseline",type=pathlib.Path,required=True);p.add_argument("--candidate",type=pathlib.Path,required=True)
    p.add_argument("--path",default="weekly-awraad/lab-instrument.html");p.add_argument("--adapter",choices=["instrument","none"]+sorted(ADAPTERS),default="instrument")
    p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--browser",choices=["chromium","firefox","webkit","all"],default="all")
    p.add_argument("--static-only",action="store_true");p.add_argument("--axe",type=pathlib.Path);p.add_argument("--chromium-executable")
    args=p.parse_args();candidate_path=args.path;args.out.mkdir(parents=True,exist_ok=True)
    baseline=(args.baseline/"weekly-awraad/index.html").read_bytes();candidate=(args.candidate/candidate_path).read_bytes();original=(args.candidate/"weekly-awraad/index.html").read_bytes()
    report={"baseline_commit":BASELINE_COMMIT,"baseline_blob":git_blob(baseline),"candidate_blob":git_blob(candidate),"static":integrity(baseline,candidate,original),"negative_controls":negative_controls(baseline,candidate),"profiles":[],"limitations":["Synthetic viewport/device input, not physical devices","No aesthetic or cultural validation","Lab performance sample, not field Core Web Vitals","Exact source comparison is not independent manuscript or rendered glyph validation","Baseline interaction adapter not implemented; baseline screenshots and error observations only"]}
    static_ok=all(report["static"].values()) and all(report["negative_controls"].values())
    if not args.static_only and static_ok:
        from playwright.sync_api import sync_playwright
        engines=["chromium","firefox","webkit"] if args.browser=="all" else [args.browser]
        expected=parse(extract(baseline)).values
        with serve(args.baseline) as u,serve(args.candidate) as v,sync_playwright() as pw:
            for engine in engines:
                browser=None
                try:
                    opts={"headless":True}
                    if engine=="chromium" and args.chromium_executable:opts["executable_path"]=args.chromium_executable
                    browser=getattr(pw,engine).launch(**opts)
                    for profile in PROFILES:
                        try:report["profiles"].append(browser_profile(browser,engine,u,v,profile,args.out,expected,args.adapter,args.axe))
                        except Exception as e:report["profiles"].append({"engine":engine,"viewport":profile,"checks":[{"name":"profile_execution","pass":False,"detail":str(e)[:1000]}]})
                except Exception as e:report["profiles"].append({"engine":engine,"checks":[{"name":"browser_launch","pass":False,"detail":str(e)[:1000]}]})
                finally:
                    if browser:browser.close()
    runtime_ok=bool(report["profiles"]) and all(c["pass"] for p in report["profiles"] for c in p["checks"])
    report["status"]="static_pass_runtime_not_run" if args.static_only and static_ok else ("technical_checks_pass" if static_ok and runtime_ok else "failed_or_incomplete")
    (args.out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps(report,ensure_ascii=False,indent=2))
    return 0 if static_ok and (args.static_only or runtime_ok) else 1
if __name__=="__main__":sys.exit(main())

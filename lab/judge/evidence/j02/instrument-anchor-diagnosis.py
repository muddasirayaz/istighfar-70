# Diagnosis for J02: is the instrument's mode-switch anchor failure its anchoring logic or the reachability of its controls?
# Same scroll set-up as the judge; the mode button is clicked (a) by Playwright (which scrolls to it first) and (b) by a DOM click (no scroll).
# usage: PLAYWRIGHT_BROWSERS_PATH=... python3 instrument-anchor-diagnosis.py   (expects the bf3dec2 checkout at /home/claude/awraad-instrument)
import sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
root='/home/claude/awraad-instrument'
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root)); srv.RequestHandlerClass.log_message=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start(); url=f'http://127.0.0.1:{srv.server_port}/weekly-awraad/lab-instrument.html'
with sync_playwright() as pw:
  for eng in ('chromium','webkit'):
    b=getattr(pw,eng).launch()
    for w,h in ((390,844),(1440,900)):
      pg=b.new_page(viewport={'width':w,'height':h}); pg.goto(url); pg.wait_for_timeout(400)
      res={}
      for how in ('playwright_click','dom_click_no_scroll'):
        pg.locator('[data-mode="practice"]').evaluate('e=>e.click()'); pg.wait_for_timeout(200)
        pg.locator('[data-id="tahlil"]').evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)"); pg.wait_for_timeout(350)
        y0=pg.evaluate('scrollY')
        if how=='playwright_click': pg.locator('[data-mode="recitation"]').click()
        else: pg.locator('[data-mode="recitation"]').evaluate('e=>e.click()')
        pg.wait_for_timeout(400)
        r=pg.locator('[data-id="tahlil"]').evaluate("e=>{const r=e.getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),y:Math.round(innerHeight*.25)}}")
        ctl=pg.locator('[data-mode="recitation"]').evaluate("e=>Math.round(e.getBoundingClientRect().top)")
        res[how]=dict(r, holds=r['top']<=r['y']+3 and r['bottom']>=r['y']-3, scrollY_before=y0)
      print(eng,w,res)
    b.close()
srv.shutdown()

"""Interaction adapter for weekly-awraad/lab-manuscript.html (C01, Living Manuscript).
Same contract as the instrument adapter in run.py: every behaviour is driven through the page's own controls and read
back from what a reader sees (numerals, button text, dialog state), never from the page's internal variables."""
import json, re

def run(page, context, check, require, overflow, screenshot, url, out, engine, viewport, checks):
    B = page.locator('#daily-wird .tashbih-wird')
    def n(i): return int(B.nth(i).locator('.n').inner_text())
    def aux(i, cls): return page.locator('#daily-wird .aux').nth(i).locator('.' + cls)
    page.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000)

    def face():
        f = page.evaluate("document.documentElement.dataset.face"); probe = json.loads(page.evaluate("document.documentElement.dataset.probe||'{}'"))
        col = page.locator('#c-face').text_content()
        require(f in ('madinah', 'outline', 'amiri', 'system', 'withheld'), f)
        start = {'madinah': 'Arabic: set in the Madinah hand', 'outline': "Arabic: drawn from the Madinah hand's own outlines", 'amiri': 'Arabic: set in Amiri',
                 'system': "Arabic: set in this device's own", 'withheld': 'Arabic: withheld'}[f]
        require(col.startswith(start), col); require(probe.get('face') == f, repr(probe))
        vis = page.locator('#daily-wird .wird-text .ar').first.evaluate("e=>getComputedStyle(e).color!=='rgba(0, 0, 0, 0)'")
        require(vis == (f not in ('withheld', 'outline')), 'live Arabic visibility must follow the probe')
        blocks = page.locator('#daily-wird .ar-o').count()
        require(blocks == (4 if f == 'outline' else 0), 'outline blocks %d for face %s' % (blocks, f))
        if f == 'outline': require(page.locator('#daily-wird .wird-text > .ar-o').first.is_visible(), 'outlines not shown')
        checks.append({'name': 'observation_arabic_face', 'pass': True, 'detail': f + ' ' + json.dumps(probe, ensure_ascii=False)})
    check('arabic_face_probe_and_colophon_agree', face)

    def controls():
        require(B.count() == 3, 'three counters')
        for i in range(3):
            b = B.nth(i); require(b.is_visible())
            require(b.evaluate("e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44}"), 'counter target under 44px')
        b = B.nth(0); b.focus(); page.keyboard.press('Enter'); require(n(0) == 1, 'Enter')
        require(n(1) == 0, 'counter cross-talk')
        page.keyboard.press(' '); require(n(0) == 2, 'Space')
        b.click(); require(n(0) == 3, 'click')
        aux(0, 'undo').click(); require(n(0) == 2, 'undo')
        B.nth(1).click(); require(n(1) == 1)
        page.reload(wait_until='load'); page.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000)
        require(n(0) == 2 and n(1) == 1, 'persist over reload: %d %d' % (n(0), n(1)))
    check('count_keyboard_click_undo_reload', controls)

    def held():
        b = B.nth(2); b.focus(); s0 = n(2)
        page.keyboard.down('Enter'); page.keyboard.down('Enter'); page.keyboard.down('Enter'); page.keyboard.up('Enter')
        got = n(2) - s0
        for _ in range(got): aux(2, 'undo').click()
        require(got == 1, 'a held Enter (1 press + 2 auto-repeats) counted %d' % got)
    check('held_key_counts_once', held)

    def cap():
        b = B.nth(0)
        for _ in range(98): b.evaluate('e=>e.click()')
        require(n(0) == 100, 'reach 100'); require(re.sub(r'\s+', ' ', b.text_content()).endswith('100 of 100, complete'), b.text_content())
        require('done' in (page.locator('#daily-wird .wird-entry').nth(0).get_attribute('class') or ''), 'complete state')
        b.evaluate('e=>e.click()'); require(n(0) == 100, 'counter exceeded target')
        aux(0, 'undo').click(); require(n(0) == 99)
        aux(0, 'reset').focus(); page.keyboard.press('Enter'); require(n(0) == 0, 'reset'); require(page.locator('.toast').is_visible(), 'undo toast')
        require(page.evaluate("document.activeElement===document.querySelector('.toast button')"), 'focus must move to the toast Undo, not fall to <body>')
        page.keyboard.press('Enter'); require(n(0) == 99, 'toast undo restores')
        require(page.evaluate("document.activeElement===document.querySelectorAll('#daily-wird .tashbih-wird')[0]"), 'focus returns to the counter after Undo')
        aux(0, 'reset').click(); require(n(0) == 0)
        require(n(1) == 1, 'reset cross-talk')
    check('cap_undo_reset_toast_undo', cap)

    def gesture():
        before = n(2)
        B.nth(2).evaluate("""e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o={bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true};
          e.dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:x,clientY:y}));e.dispatchEvent(new PointerEvent('pointermove',{...o,clientX:x,clientY:y+40}));
          e.dispatchEvent(new PointerEvent('pointerup',{...o,clientX:x,clientY:y+40}));e.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:y+40}));}""")
        require(n(2) == before, 'a 40px swipe counted')
        B.nth(2).evaluate("""e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o={bubbles:true,pointerId:8,pointerType:'touch',isPrimary:true};
          e.dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:x,clientY:y}));e.dispatchEvent(new PointerEvent('pointerup',{...o,clientX:x+3,clientY:y+2}));
          e.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:y}));}""")
        require(n(2) == before + 1, 'a clean tap did not count')
        aux(2, 'undo').click(); require(n(2) == before)
    check('touch_swipe_rejected_tap_counted', gesture)

    def lectern():
        aux(1, 'open').click(); d = page.locator('#lectern'); require(d.is_visible(), 'lectern open')
        s = d.locator('.lec-surface'); require(page.evaluate("document.activeElement.classList.contains('lec-surface')"), 'focus on surface')
        for _ in range(3): s.click()
        page.keyboard.press('Enter'); require(d.locator('.lec-n').inner_text() == '5', d.locator('.lec-n').inner_text())
        txt = d.locator('.lec-words p').evaluate_all("els=>els.map(e=>[e.className,e.textContent])")
        src = page.locator('#daily-wird .wird-entry').nth(1).locator('.wird-text p').evaluate_all("els=>els.map(e=>[e.className,e.textContent])")
        require(txt == src, 'lectern text differs from source')
        screenshot('candidate-lectern')
        page.keyboard.press('Escape'); require(not d.is_visible(), 'Escape closes'); require(n(1) == 5, 'lectern counts reach the page')
        require(page.evaluate("document.activeElement===document.querySelectorAll('#daily-wird .tashbih-wird')[1]"), 'focus returns')
    check('lectern_count_text_escape_focus', lectern)

    def layers():
        page.locator('.dock .set').click(); f = page.locator('#settings'); require(f.is_visible())
        f.locator('input[name=tl]').uncheck(); require(not page.locator('#daily-wird .transl').first.is_visible()); require(B.first.is_visible())
        f.locator('input[name=tr]').uncheck(); require(f.locator('input[name=ar]').is_disabled(), 'last layer must stay on')
        f.locator('input[name=tr]').check(); f.locator('input[name=tl]').check(); require(page.locator('#daily-wird .transl').first.is_visible())
        for _ in range(8): f.locator('.sz[data-d="1"]').click()
        f.locator('button[value=close]').click(); overflow(); screenshot('candidate-large-type')
        page.locator('.dock .set').click()
        for _ in range(8): f.locator('.sz[data-d="-1"]').click()
        f.locator('button[value=close]').click(); require(not f.is_visible())
    check('layers_last_one_kept_and_large_type', layers)

    def anchor():
        page.locator('#daily-wird .wird-entry').nth(1).evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)")
        page.wait_for_timeout(400)
        page.locator('.dock .set').click(); page.locator('#settings input[name=tl]').uncheck(); page.locator('#settings button[value=close]').click()
        r = page.locator('#daily-wird .wird-entry').nth(1).evaluate("e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,y:innerHeight*.25}}")
        require(r['top'] <= r['y'] + 3 and r['bottom'] >= r['y'] - 3, repr(r))
        page.locator('.dock .set').click(); page.locator('#settings input[name=tl]').check(); page.locator('#settings button[value=close]').click()
        page.wait_for_timeout(400); page.reload(wait_until='load'); page.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000); page.wait_for_timeout(300)
        r = page.locator('#daily-wird .wird-entry').nth(1).evaluate("e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,y:innerHeight*.25}}")
        require(r['top'] <= r['y'] + 3 and r['bottom'] >= r['y'] - 3, 'resume after reload ' + repr(r))
    check('layer_switch_keeps_anchor_and_semantic_resume', anchor)

    def timer():
        page.clock.install()
        t = page.locator('#muraq-time'); m = page.locator('#muraq-btn')
        require(t.inner_text() == '3:00', 'idle clock face ' + t.inner_text())
        m.click(); require(m.inner_text().lower() == 'end silence'); require('until' in t.inner_text())
        require(page.evaluate("document.documentElement.classList.contains('in-silence')"))
        page.wait_for_timeout(200); page.evaluate("document.querySelector('.veil').style.transition='none'")
        cr = page.evaluate('''()=>{const L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
          const bg=L(getComputedStyle(document.querySelector('#daily-wird .muraqabah')).backgroundColor);
          return [...document.querySelectorAll('#daily-wird .muraqabah p, #muraq-btn')].map(e=>{const f=L(getComputedStyle(e).color);return +( (Math.max(f,bg)+.05)/(Math.min(f,bg)+.05) ).toFixed(2)})}''')
        require(min(cr) >= 4.5, 'silence text contrast on its lit pool: %r' % cr)
        require(page.evaluate("+getComputedStyle(document.querySelector('.veil')).zIndex > +getComputedStyle(document.querySelector('.dock')).zIndex"), 'dock must sit under the lowered lamp')
        screenshot('candidate-silence')
        page.clock.fast_forward(60000); page.reload(wait_until='load'); page.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000)
        require(t.inner_text().startswith('Silence resumed'), 'resume after reload: ' + t.inner_text())
        page.clock.fast_forward(118000); require(m.inner_text().lower() == 'end silence', 'ended early: ' + m.inner_text())
        page.clock.fast_forward(3000); require(m.inner_text().lower() == 'complete', 'not complete at 181s: ' + m.inner_text())
        require(t.inner_text().startswith('Silence complete'), t.inner_text())
        require(not page.evaluate("document.documentElement.classList.contains('in-silence')"), 'lamp not raised')
        require(not page.evaluate("document.documentElement.classList.contains('in-silence')"), 'light did not return')
        m.click(); require(m.inner_text().lower() == 'end silence'); m.click(); require(t.inner_text() == '3:00', 'end early restores ' + t.inner_text())
        m.click()
        page.clock.fast_forward(1000); page.goto('about:blank'); page.clock.fast_forward(300000); page.goto(url, wait_until='load')
        page.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000)
        require('while you were away' in t.inner_text(), 'away completion: ' + t.inner_text())
    check('silence_resume_complete_cancel_away', timer)

    def storage_blocked():
        p2 = context.new_page(); errs = []
        p2.on('pageerror', lambda e: errs.append(str(e)))
        p2.add_init_script("Storage.prototype.setItem=function(){throw new DOMException('blocked','QuotaExceededError')};")
        p2.goto(url, wait_until='load'); p2.wait_for_function("document.documentElement.dataset.face!=='probe'", timeout=8000)
        b = p2.locator('#daily-wird .tashbih-wird').nth(2); before = int(b.locator('.n').inner_text()); b.click()
        require(int(b.locator('.n').inner_text()) == before + 1, 'count without storage')
        require('not keeping' in p2.locator('#c-store').text_content(), p2.locator('#c-store').text_content())
        require(not errs, repr(errs)); p2.close()
    check('storage_refused_counts_still_work_and_say_so', storage_blocked)

    def cached_face():
        f = page.evaluate("document.documentElement.dataset.face")
        wrong = 'amiri' if f == 'madinah' else 'madinah'
        page.evaluate("w=>localStorage.setItem('lab-lm:v1:face',JSON.stringify({ua:navigator.userAgent,v:2,face:w}))", wrong)
        page.reload(wait_until='load'); page.wait_for_timeout(1500)
        g = page.evaluate("document.documentElement.dataset.face"); require(g == f, 'a cached yes must be re-asked: %s -> %s' % (f, g))
    check('cached_face_reverified_fail_closed', cached_face)
    screenshot('candidate-after-adapter')

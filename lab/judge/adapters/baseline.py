"""Interaction adapter for the pinned baseline, weekly-awraad/index.html at 98dfcec (the incumbent edition).
Drives the baseline's own controls as its code documents them: tap or Enter/Space counts; Backspace takes back one;
Shift+Enter opens the hold sheet ('Take back one', 'Reset this counter'); reset offers Undo in a toast; murāqabah is
#muraq-btn. Counts are read from each counter's own accessible name ('…: N of 100. …'), which is what a screen reader
hears. Where the baseline has no such behaviour the check fails with the reason; nothing is skipped as a pass."""
import re

def run(page, context, check, require, overflow, screenshot, url, out, engine, viewport, checks):
    page.wait_for_selector('#daily-wird .tasbih', timeout=10000)
    B = page.locator('#daily-wird .tasbih')
    def n(i):
        m = re.search(r': (\d+) of (\d+)', B.nth(i).get_attribute('aria-label') or '')
        require(m, 'no count in accessible name: %r' % B.nth(i).get_attribute('aria-label')); return int(m.group(1))
    def ready(): page.wait_for_selector('#daily-wird .tasbih', timeout=10000); page.wait_for_timeout(300)

    def controls():
        require(B.count() == 3, 'three counters, found %d' % B.count())
        for i in range(3):
            require(B.nth(i).evaluate("e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44}"), 'counter target under 44px')
        b = B.nth(0); b.focus(); page.keyboard.press('Enter'); require(n(0) == 1, 'Enter'); require(n(1) == 0, 'cross-talk')
        page.keyboard.press(' '); require(n(0) == 2, 'Space')
        b.click(); require(n(0) == 3, 'click')
        b.focus(); page.keyboard.press('Backspace'); require(n(0) == 2, 'Backspace takes back one')
        B.nth(1).click(); require(n(1) == 1)
        page.reload(wait_until='load'); ready(); require(n(0) == 2 and n(1) == 1, 'persist over reload')
    check('count_keyboard_click_undo_reload', controls)

    def held():
        b = B.nth(2); b.focus(); s0 = n(2)
        page.keyboard.down('Enter'); page.keyboard.down('Enter'); page.keyboard.down('Enter'); page.keyboard.up('Enter')
        got = n(2) - s0
        b.focus(); [page.keyboard.press('Backspace') for _ in range(got)]
        require(got == 1, 'a held Enter (1 press + 2 auto-repeats) counted %d' % got)
    check('held_key_counts_once', held)

    def cap():
        b = B.nth(0)
        for _ in range(98): b.evaluate('e=>e.click()')
        require(n(0) == 100, 'reach 100, got %d' % n(0))
        b.evaluate('e=>e.click()'); require(n(0) == 100, 'counter exceeded or wrapped: %d' % n(0))
        b.focus(); page.keyboard.press('Backspace'); require(n(0) == 99)
        b.focus(); page.keyboard.press('Shift+Enter'); page.locator('#hold-sheet [data-act=reset]').click(); require(n(0) == 0, 'reset')
        page.locator('.toast button').click(); require(n(0) == 99, 'toast undo restores')
        b.focus(); page.keyboard.press('Shift+Enter'); page.locator('#hold-sheet [data-act=reset]').click(); require(n(0) == 0)
        require(n(1) == 1, 'reset cross-talk')
    check('cap_undo_reset_toast_undo', cap)

    def position():
        page.locator('#daily-wird .wird-entry').nth(1).evaluate("e=>scrollBy(0,e.getBoundingClientRect().top+e.clientHeight*.35-innerHeight*.25)")
        page.wait_for_timeout(600); page.reload(wait_until='load'); ready(); page.wait_for_timeout(1200)
        r = page.locator('#daily-wird .wird-entry').nth(1).evaluate("e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,y:innerHeight*.25}}")
        require(r['top'] <= r['y'] + 3 and r['bottom'] >= r['y'] - 3, repr(r))
    check('semantic_resume', position)

    def timer():
        page.clock.install()
        m = page.locator('#muraq-btn'); m.scroll_into_view_if_needed()
        m.click(); require(m.inner_text().strip().lower() == 'end', 'running label ' + m.inner_text())
        screenshot('candidate-silence')
        page.clock.fast_forward(178000); require(m.inner_text().strip().lower() == 'end', 'ended early')
        page.clock.fast_forward(3000); require(m.inner_text().strip().lower() == 'complete', 'not complete at 181 s: ' + m.inner_text())
        m.click(); require(m.inner_text().strip().lower() == 'end'); m.click(); require(m.inner_text().strip().lower() == 'begin silence', 'cancel ' + m.inner_text())
    check('silence_complete_and_cancel', timer)

    def resume():
        m = page.locator('#muraq-btn'); m.click(); require(m.inner_text().strip().lower() == 'end')
        page.clock.fast_forward(60000); page.reload(wait_until='load'); ready()
        require(m.inner_text().strip().lower() == 'end', 'silence not resumed after reload: button says ' + m.inner_text())
    check('silence_resume_after_reload', resume)
    page.locator('#muraq-btn').evaluate("e=>{ if (/^end$/i.test(e.textContent.trim())) e.click(); }")
    screenshot('candidate-after-adapter')

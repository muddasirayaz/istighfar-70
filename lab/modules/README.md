# Lab · modules — features harvested from C01 (Living Manuscript) onto the original

**Experimental lab copy. Not deployed. `weekly-awraad/index.html` and `main` are untouched.**
Page: `weekly-awraad/lab-modules.html` (built, never hand-edited). Base: `lab/render-salvage` at `e4e6c9c` (merged), which is the original (blob `e5f67b5`) plus the measured rendering fixes, now including the WebKit fixed-SVG fix (render-salvage README §4b).

The owner chose three features from C01 to bring onto the original page: **Lighting**, **Lectern** and **Silence ring**. Each is a switch (with a fourth, Steady counting, from Harvest II) in a **Lab** sheet, opened by a small floating **Lab** button at the bottom-left corner. The button is hidden in the counting room and during the silence; the book's toolbar is not edited. All three are on by default. The choice is kept on this device under a lab key (`lab-rs-mods`). With all switches off, the page is the render-salvage page.

| Module | What the reader sees | How it is built |
|---|---|---|
| Lighting | The paper and inks take the hour's light: dawn (12000 K), day (the original, unchanged), dusk (3300 K), night lamp (2400 K), in both themes. The Lab sheet can preview each hour. | `light.py` applies C01's model (Planckian CCT, partial adaptation, exposure), relit relative to day so that day equals the original exactly. Per hour it solves a text exposure so that every text role keeps AAA if day had it, otherwise ≥ max(AA, day − 0.3). The paper must differ from day by ΔE00 ≥ 4. Output is CSS keyed on `html[data-mod-light][data-hour][data-theme]`, plus the paper's pre-blended ambient layers for that hour (below). |
| Lectern | The book's own counting room becomes a lectern. Its frame is a double-ruled jadwal that gilds clockwise with each count, with marks lit at 33/66/99. A header reads "Daily Wird · Istighfār · 1 of 4". **Undo** is always there. **Next** appears when the count is full and chains Istighfār → Tahlīl → Ṣalawāt → Silence. | `lectern.js` adds a view to the room's existing counter views. Counting itself is the original's, unchanged. Hooks: two `CustomEvent`s and `window.__zwCount`. |
| Silence ring | The three minutes show as a large ring that closes as they pass (as the book's own ring does), and a silence begun before a reload goes on to its end. | Wall-clock end kept under `lab-rs-silence-end`. The ring is driven by the original's own timer and proxies its button. |

## Harvest II (also from C01; what the original lacked)
The original already has the hour's light direction from the sun, relief in the carving, toast-undo, a colophon and reading-place resume. These were not harvested. Added:

| Feature | Switch | Notes |
|---|---|---|
| A held key counts once | **Steady counting** (new, on) | The original counted every auto-repeat of a held Space or Enter, and took back every repeat of Backspace or Delete (J02 finding). Blocked in the capture phase, inside counting UI only. |
| Counts made in another tab show here | Steady counting | `storage` event → the book's own `setN` (exposed as `__zwCount.set`), so views, live line and seal follow. |
| The lamp lowered around the silence | Silence ring | The book's uniform stillness veil becomes a pool: clear over the murāqabah block, dim beyond (light .46, dark .55). The pool follows the block on scroll. The lectern's silence page darkens toward its edges while running. |
| Status line under the button | Silence ring | "Silence · until 6:47", "Silence complete · 6:50", "Silence ended early", "The silence was completed while you were away · 6:43" (within 6 h). Written once, `role=status`; nothing ticks. |
| The colophon names the light | Lighting | One line under the book's credit: "Paper and inks as read by dusk light, as under the warm sky after Maghrib (3300 K)…". |
| Lighting steps aside | Lighting | Under forced colours or `prefers-contrast: more`, lighting is not applied. The Lab sheet disables the switch and says why (C01's explicit fallback). |

## Opening and Sitting key (owner request, 2026-12-09)
Owner's choices: a twelve-pointed key; the opening plays on every open with no skip; a key moment for each sitting.

| Switch | What the reader sees | How |
|---|---|---|
| **Opening** (on) | About **seven seconds** (owner), in three movements: the book's own emblem draws itself (0.1–2.3 s); the basmala is written beneath it right to left in the Madinah hand (1.6–3.4 s); then **a light passes through the basmala, right to left** (3.5–6.5 s), at the pace of an unhurried recitation. The veil lifts at 7 s (the book's own early lift waits at most 1.2 s for the hand, so it does not wait longer for the font). On light paper the light is a gleam (warmer gilt, white-gold halo); on the dark folio the letters themselves light up. | The basmala is the book's own pre-shaped outlines from its title page (11 glyphs, copied as `#lo-zt…`), never live Arabic. The light is a copy of the same letters seen through a moving window; the window and the letters inside it move in opposite directions (two transform animations, compositor-friendly), so the letters stay still and only the light travels. Alignment of the light letters on the gold ones: within 0.1 px in all three engines. Reduced motion: no drawing or travelling; the line brightens once in place, same 7 s. Both of the book's veil lifts wait (`open:dwell-early`, `open:dwell`). |
| **Sitting key** (on) | Under the Daily Wird heading, a small twelve-pointed key: three squares, one drawn for each full count (Istighfār, Tahlīl, Ṣalawāt). The centre lights when the book keeps the sitting (dawn or evening, the book's own record). When a sitting is kept, the key is drawn large, once: squares, ring, centre, then "The dawn sitting is kept" and the date. Any tap or key, or 7 s, lets it go. | The book's record is unchanged. A `zw:sitting` event is fired where the book files a sitting, and `__zwSitting` is exposed so the current sitting can be read. The shape differs from the book's eight-pointed emblem and week rosette. |

Tests (`tools/open-key-test.mjs`, evidence `open-key-*.json`; Chromium, WebKit, Firefox):
- **Opening (7 s, `tools/open7.mjs`, paused frames):** the veil lifts at 7.000 s in Chromium and Firefox and at 7.004 s in WebKit. The light passes right to left in all three engines, in both themes. The basmala's glyphs resolve and its write animation runs in all three engines.
- **Sitting key:** squares follow the counts. The third count keeps the sitting, and the moment shows "The dawn sitting is kept" with the date. A tap dismisses it and the key stays kept. Completing the same sitting again gives no second moment. With the switch off, nothing is shown.
- **axe:** 0 violations, including the moment.

## Independent review of the Opening and Sitting key (`3c18579`) and fixes
A fresh reviewer found 9 defects, 1 suspected and 3 low items. All are fixed. Each fix is re-tested with the reviewer's repro (`tools/review2-test.mjs`, evidence `review2-*.json`), and all pass in Chromium, WebKit and Firefox.

| # | Finding | Fix | Re-test |
|---|---|---|---|
| 1 | The key went stale: still "dawn kept" in the evening | Repaints every minute and when the page returns | 10:00 kept → at 18:30 "Evening sitting", not kept |
| 2 | A key that dismissed the moment also acted on the room (Backspace took one back; Escape closed the room) | While the moment shows, keys act on nothing else | Backspace: still 100, room open; Escape: room open |
| 3 | Taps passed through, including during the fade, onto "Next · Silence" | Taps within 600 ms and during the fade are caught | no silence opened, count 100 |
| 4 | A second moment for the same sitting in another tab; stale record | After a sync the book re-reads the sitting record and its "were the counts full" flag (`__zwSync`) | tab B: no moment; record intact |
| 5 | Reset then Undo filed a sitting with no dhikr (the book's own logic) | Taking back a reset is not a sitting (`key:restore`, `key:no-file-on-restore`) | evening: no moment, no evening sitting filed |
| 6 | Key listener leaked after an early tap | One listener per moment, removed with it | covered by 2–3 |
| 7 | The page could be used under the veil | `inert` until either of the book's lifts | Tab + Enter at 2 s: nothing focused, prefs unchanged |
| 8 | Forced colours: centre invisible; the moment animated | Outline-only squares; centre and dot in opposite system colours; no animation there | centre CanvasText, dot Canvas, 0 animations |
| 9 | Label read "nothing counted yet" at 50 | "no dhikr complete yet" | PASS |
| S | The moment might not be announced (outside the modal) | Placed inside the open room; text filled after it is added | parent is the room |
| low | The basmala kept the day's gold; the README said the lift waits for the font; two basmalas during the lift | Emblem's gold; README corrected; contents leave first | same colour; `lob-leave` runs |
| (own) | The silence's screen lock could outlive a quick start/end | One lock; released if the silence has ended before it arrives | 0 locks left (control without the switch: 1) |

## Independent review of `0d8c7a5` and fixes (`a7f0508` → this commit)
A fresh reviewer (no part in the build) found 13 defects and 1 suspected; all fixed, each re-tested with the reviewer's repro (`tools/review-fixes-test.mjs`, evidence `review-fixes-*.json`, PASS in Chromium, WebKit, Firefox).

| # | Finding | Fix | Re-test |
|---|---|---|---|
| 1 H | Two tabs: fast taps lost (each sync wrote back, echoing old values) | A synced count is shown through the book's views **without** being written back (`__zwCount.sync`) | 10 taps at 120 ms with B busy 1.5 s: A=B=stored=10; then 10 fast: 20/20/20 |
| 2 H | The real book's counts leaked in (`/raqq_counts_v1$/`) | Exact lab key only | Real key written in another tab: lab unchanged |
| 3 H | Status lines in the 2.6rem display face; line outside the pool | Small body type (12.8 px), pool measured after the line is written | 1 line, inside the pool |
| 4 M | Undo at 0 dropped focus; held Space then over-counted | Undo uses `aria-disabled` (keeps focus); the held-key guard covers the whole open room | focus stays on Undo; held Space with focus on body: 1 |
| 5 M | Next (full count) 3.3:1 | Light: paper on deep gold; dark: dark paper on gold | 4.99–5.14 light, 7.39–7.71 dark, every hour |
| 6 M | Silence page leaked focus | Tab cycles inside it | Tab ×4 stays on Close/Begin |
| 7 M | Lectern off without reload left it half on; ResizeObserver threw | Full teardown on switch-off; all CSS scoped to the switch; null guard | no frame/head/actions, no errors after resize |
| 8 L-M | Hour change: centre and margins changed at different times | One cut (no background transition) | transition 0 s |
| 9 L | Focus after Next returned to the previous counter | Returns to the counter now open | Escape after Next → Tahlīl |
| 10 L | Held Enter on Begin Silence toggled 10× | Guard covers the silence buttons | Chromium trusted repeat: running (control without guard: stopped) |
| 11 L | Resumed end not capped | Accept only ≤ 3 min + 2 s away | +1 h: not resumed, key cleared; +2 min: resumes |
| 12 L | Lab button overflowed the toolbar (also with switches off) | Floating button; toolbar not edited (13 edits now) | toolbar 358/358 at 390 and 288/288 at 320, same as render salvage |
| 13 L | Lab sheet: Tab escaped, `aria-expanded` missing; README said the ring drains | Tab trapped, `aria-expanded="false"` at load; README corrected | PASS |
| S | `role=status` added with the text | Role present from load while the switch is on | `status` at load |

Not ours, reported: "BEGIN SILEN" clipped (also on render salvage, i.e. inherited).

## Edits (18, each an exact counted replacement; `python3 lab/modules/build.py --check` undoes them, last first, and requires the render-salvage page byte for byte)
`mods:boot`, `light:preview`, `light:expose`, `lectern:guards`(×3), `lectern:open-event`, `lectern:close-event`, `ring:save`, `ring:clear`, `ring:resume`, `light:ambient`, `open:veil`, `open:dwell-early`, `open:dwell`, `key:sitting`, `key:expose`, `css:modules`, `js:modules`, `title`. The module code lives in its own `<style id="mod-*">` and `<script id="mod-*-js">` blocks.

## Tests actually run (local, 2026-12-08/09; Playwright, 390×844)
| Gate | Result |
|---|---|
| Source: `render-salvage/check.py` (all edits undone = original) and `modules/build.py --check` (module edits undone = render salvage) | PASS / PASS |
| Lighting gates (`light-report.json`, 78 role × hour × theme checks) | 78/78 PASS |
| Lectern + ring end to end (`tools/lectern-test.mjs`; evidence `lectern-*.json`) — open, 37 taps → band 37 % and one mark lit, Undo → 36, 100 → Next, Tahlīl, Ṣalawāt, Silence, begin, reload → still running | PASS in Chromium, WebKit and Firefox; no page errors |
| axe-core (WCAG 2.0/2.1/2.2 A/AA + best practice) on page, Lab sheet, lectern at 100, silence running (`axe-*.json`) | 0 violations × 3 engines × 2 themes × 4 states |
| axe contrast per previewed hour (Chromium, WebKit) | 0 violations; 66 nodes "incomplete" in every hour (text over gradients — axe cannot judge them). The palette gate above is the real contrast evidence. |
| Modules off = render salvage (`parity-modules-off.json`): no `data-mod-*`, no lectern, silence ends on reload as in the original; pixels vs render salvage at the same differences as render salvage vs itself (control) | PASS (within noise floor) |
| Pre-blended paper layers per hour vs the original blend stack (same page, style on/off/on) | max 5/255 in every hour × theme, Chromium and WebKit. **Weak evidence:** a sensitivity run with stale day values also gives max 5/255; these layers are too faint for the A/B to tell. Correctness rests on the formulas, which reproduce the render-salvage constants exactly for day. |

| Harvest II (`tools/harvest2-test.mjs`; evidence `harvest2-*.json`) | PASS in Chromium, WebKit and Firefox. Held Space: 1 + 20 repeats counts 1 (control with the switch off: 21). Held Backspace takes back 1. Chromium trusted auto-repeat of Enter on a page counter button: +1 (control: +16). Two tabs: B follows A's 3 taps (control with B's switch off: B stays). Silence: pool and line on start, on resume after reload, "ended early", "completed while you were away". Lectern silence lamp. Colophon line for each hour, hidden with lighting off. Forced colours and more contrast: lighting off, switch disabled with the reason. No page errors. |
| Contrast inside the pool vs the book's own silence (`tools/pool-ctl.mjs`, Chromium, day; darkest text pixel vs median background) | description 6.18 vs 5.80; button 11.14 vs 10.38; gold label 3.47 vs 3.32 (small caps, so the pixel method under-reads it). The pool raises contrast where the reader looks; outside it the page is deliberately dim. |
| Modules-off parity, WebKit | **Inconclusive.** WebKit's own control (render salvage vs itself) now differs by up to 180/255 over ~15 000 px (Arabic carving timing). Chromium and Firefox stay within their noise floor. |

## Limits (not claimed)
- No physical iPhone. Haptics, VoiceOver and wake lock are untested.
- WebKit's blank Arabic after a fast fling: the main cause is fixed in the base (render-salvage §4b; this page, one WebKit run: p95 3.0 s, total 12.4 s). About 1–3 s remains.
- Night here is the original's material relit by a lamp. C01's indigo night folio is not included.
- The Lab sheet's hour preview resets on reload by design (the clock decides).
- Lighting's step-aside is read at load. Changing the contrast setting while the page is open takes effect on the next load.
- **Remote:** every push to any branch of this repository starts two Cloudflare Workers Builds ("istighfar-70", "weekly-awraad"). On the lab branches they have failed at 0 s each time (no deployment seen). This was observed from the commit checks only, not from the Cloudflare dashboard. The owner may want branch builds turned off for `lab/**`.

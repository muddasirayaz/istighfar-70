# Lab · modules — features harvested from C01 (Living Manuscript) onto the original

**Experimental lab copy. Not deployed. `weekly-awraad/index.html` and `main` are untouched.**
Page: `weekly-awraad/lab-modules.html` (built, never hand-edited). Base: `lab/render-salvage` at `e4e6c9c` (merged), which is the original (blob `e5f67b5`) plus the measured rendering fixes, now including the WebKit fixed-SVG fix (render-salvage README §4b).

The owner chose three features from C01 to bring onto the original page: **Lighting**, **Lectern** and **Silence ring**. Each is a switch (with a fourth, Steady counting, from Harvest II) in a **Lab** sheet (the "Lab" button in the reader's own toolbar). All three are on by default. The choice is kept on this device under a lab key (`lab-rs-mods`). With all switches off, the page is the render-salvage page.

| Module | What the reader sees | How it is built |
|---|---|---|
| Lighting | The paper and inks take the hour's light: dawn (12000 K), day (the original, unchanged), dusk (3300 K), night lamp (2400 K), in both themes. The Lab sheet can preview each hour. | `light.py` applies C01's model (Planckian CCT, partial adaptation, exposure), relit relative to day so that day equals the original exactly. Per hour it solves a text exposure so that every text role keeps AAA if day had it, otherwise ≥ max(AA, day − 0.3). The paper must differ from day by ΔE00 ≥ 4. Output is CSS keyed on `html[data-mod-light][data-hour][data-theme]`, plus the paper's pre-blended ambient layers for that hour (below). |
| Lectern | The book's own counting room becomes a lectern. Its frame is a double-ruled jadwal that gilds clockwise with each count, with marks lit at 33/66/99. A header reads "Daily Wird · Istighfār · 1 of 4". **Undo** is always there. **Next** appears when the count is full and chains Istighfār → Tahlīl → Ṣalawāt → Silence. | `lectern.js` adds a view to the room's existing counter views. Counting itself is the original's, unchanged. Hooks: two `CustomEvent`s and `window.__zwCount`. |
| Silence ring | The three minutes show as a large draining ring, and a silence begun before a reload goes on to its end. | Wall-clock end kept under `lab-rs-silence-end`. The ring is driven by the original's own timer and proxies its button. |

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

## Edits (14, each an exact counted replacement; `python3 lab/modules/build.py --check` undoes them, last first, and requires the render-salvage page byte for byte)
`mods:boot`, `light:preview`, `light:expose`, `ui:lab-btn`, `lectern:guards`(×3), `lectern:open-event`, `lectern:close-event`, `ring:save`, `ring:clear`, `ring:resume`, `light:ambient`, `css:modules`, `js:modules`, `title`. The module code lives in its own `<style id="mod-*">` and `<script id="mod-*-js">` blocks.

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

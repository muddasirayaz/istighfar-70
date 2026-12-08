# J02B — retest of the instrument's mobile reachability patch (Claude, 2026-12-08)

| Build | What | Result |
|---|---|---|
| `53c8c4a` (ChatGPT patch) | `j02b_check.py`, Chromium 158 | 29/30 — anchor holds on every real mode click; **reproduced failure**: at 320×640 the footer stays under the fixed dock (foot 569–628 px, dock top 531 px) |
| `e57e9c2` (+ 1-line fix) | `j02b_check.py`, Chromium 158 / Firefox 155 / WebKit 26.6 | **90/90** |
| `e57e9c2` | relay judge `run.py` @ `44d9faa`, unmodified, `--adapter instrument`, 3 engines × 4 viewports, axe 4.10.3 | **179/180**; `mode_switch_keeps_reading_anchor` passes in all 12 profiles (was 9 failures at `bf3dec2`). Sole failure: `baseline_load_and_screenshot` WebKit 768 — the baseline's own section never settles (same in J02A and the baseline-only run) |

Cause of the 320 px defect: the patch's `@media(max-width:779px){.shell{padding-bottom:…}}` is overridden by the later
`@media(max-width:380px){.shell{padding:12px}}`. Fix: that rule keeps its 12 px sides and the dock clearance
(`padding:12px 12px calc(9rem + env(safe-area-inset-bottom,0px))`). No other change; Daily Wird section and inline script untouched.

`j02b_check.py` profiles: 320×640, 390×844, 844×390 (landscape), 768×1024, 720×450 at DPR 2 (= 1440×900 at 200 % zoom), 1440×900.
Checks: real Playwright click on each mode from a mid-page anchor (anchor kept, mode pressed); keyboard Tab reaches the mode controls with a
≥2 px focus ring wholly inside dock and viewport; every main control and the footer can be brought clear of the dock (hit-tested);
dock ≤ 40 % of viewport height; largest type (A+ to its limit) with no page or Arabic overflow and anchor kept.
Limits: Playwright 1.63 (pin 1.51), synthetic viewports and zoom, Linux WebKit not iOS Safari, no physical device or screen reader.

# Independent review of e62b5cb (fresh Claude reviewer, 2026-12-08) and dispositions in this attempt

Reviewer method: own probes in Chromium, WebKit, Firefox against v3 (3e58a43) and e62b5cb; scripts and screenshots kept locally, not committed.

| # | Finding (reviewer) | Severity | Disposition here | Evidence after |
|---|---|---|---|---|
| 1 | Playwright WebKit paints few Arabic marks in the KFGQPC face; width checks cannot see zero-width marks | blocker | Arabic set in Amiri first (production's own Arabic face, already shipped locally); heading Amiri 700 (real weight) | ink-level mark gate: every engine within 0.03 of Firefox per run (WebKit −0.0035…+0.014); same gate FAILS e62b5cb WebKit (−0.04…−0.10) |
| 2 | Focus fell to `<body>` when chrome receded from inside (press 1, tab I, End/ArrowLeft; 4 while on Focus) | should-fix | `applyChromeRecession()` moved to the end of `syncAriaSemantics()` | focus lands on `#muraq-toggle` on both repro paths, three engines |
| 3 | Station-switch reveal scrolled the active tab off-screen (−68 px at 1280×720) | should-fix | scroll clamped so the active tab keeps ≥ 8 px from the top | focused tab top 8–9 px at 1280×720 and 320×568, 212–214 px at 390×844 |
| 4 | Cormorant old-style figures (0 like o, 3 below line) once fonts loaded | should-fix | `lining-nums tabular-nums` on count, round readout, silence digits | screenshot check |
| 5 | Compass readout "Crown Bead · 99/100" crossed both rings at 132 px (also crossed the inner arc in v3 at 156 px) | should-fix | readout wraps inside 60% of the ring; 0.6 rem at ≤480 px | WebKit 99-state screenshot: inside the inner arc |
| — | Verifier 21/21 only with edited expectations; original verifier gives 19/21 | note | the two edited checks asserted the U+0020 defect and the old dimming selector string; kept edited and documented | — |
| — | Pointer/touch reveal of faded chrome during silence removed (was operable at 0.18 opacity) | note | kept inert by design: faded-but-operable controls fail contrast; Pause restores chrome, keys 1–4 still switch | stated as a removed affordance, not hidden |
| — | Small text (banner 9.3 px, lineage 10.2 px ≤380 px, tab names 11.2 px); unused font subset fetched in WebKit; desktop pad below fold at 1280×900 (v3); colophon code overflow at 320 px (v3) | nit | not changed in this packet | open |

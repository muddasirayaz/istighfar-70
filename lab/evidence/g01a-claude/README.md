# G01A — Claude continuation of Gemini v3 (attempts 86cc117c44a30352, 142afcf0e6ca6f5d)

Owner decision 2026-12-08 10:43: for G01A, exact source = verified text-node parity (every source text node verbatim and in order, U+00A0 included); a byte-identical embedded section is not required. Independent review and dispositions: REVIEW-independent.md.

Start: `3e58a43` (Gemini v3 as imported by ChatGPT). Architecture kept: Chamber/Folio, four stations, 33+33+33+1 compass, Waqt light, layers, eyes-closed surface, breath-chamber silence. Only the four open gates were worked; no features added.

| Gate | v3 (measured here) | Fix | After (Chromium · Firefox · WebKit) |
|---|---|---|---|
| G1 one count per physical activation | held Enter 9, held Space 9 (realistic 500 ms + 30 Hz repeat); 3 fast clicks → 1; 3 taps → 1 | removed 120 ms time debounce; capture-phase guard drops `ev.repeat` Enter/Space/Backspace/- (also stops held-Enter arm+confirm of two-step resets) | held 1/1, 3 clicks → 3, 3 taps → 3 (taps not run in Firefox) — PASS ×3 |
| G2 initial pad reachability | pad 888–968 @390×844, 951–1031 @360×800 | ≤480 px chrome compaction (banner 61→33, tabs 2×2→1×4 at ≥44 px, tighter gaps, compass 156→132); ≤380 px lineage/translation no-wrap | pad 699–771 @390×844, 698–770 @360×800 (WebKit 714–786), 699–771 @430×932 — PASS ×3 |
| G3 focus/contrast in silence | keyboard Tab lands on "New Session" at effective opacity 0.18 | one predicate `applyChromeRecession()` sets `html[data-chrome=receded]` and `inert` on the five chrome regions; focus inside is moved to the silence toggle; no inert support → no recession | 0 low-opacity focus stops — PASS ×3 |
| G4 exact source text | "Maghrib / ʿIshāʾ" with U+0020 | U+00A0 restored; Gemini's verifier expectation corrected (it encoded the defect) | 23/23 source text nodes verbatim and in order; NBSP-removal and mark-removal controls both fail as they should |

| axe 4.10.3 (wcag2a/aa, 21a/aa, 22aa) | `label-content-name-mismatch` on every count pad (aria-label hid the visible hint) | aria-label removed; name = visible label + live hint ("Count Istighfār Tap · Space · 93 remaining") | 0 violations in 36 runs (3 engines × 390/1280 × chamber/silence/folio) |
| Real-origin reload | not run on v3 | — | 7 counts and a running silence survive `reload()` in all three engines; clock keeps falling (2:58 → 2:56 → 2:54); receded chrome re-applied |

| Local fonts + Arabic shaping (attempt 2: Amiri first, see review #1) | no `@font-face`: every family fell back to system fonts; heading asked the one-weight Madinah face for 700 (synthetic bold) | the baseline's 26 `@font-face` rules copied verbatim (19 files, all present in `weekly-awraad/fonts/`, no network); `.heading-ar` 400; `[lang=ar] { font-synthesis: none }` | every visible Arabic run (6, Folio view) at the HarfBuzz 0.57 advance of the same Amiri file within 0.05%, plus ink-level mark gate (marks_compare.py) in all three engines; 0 failed and 0 external requests |

Gemini verifier: 21/21 after updating the dimming check to the new single-predicate mechanism. `weekly-awraad/index.html` unchanged vs `98dfcec`.

## Open (not closed by this attempt)
- Station switch (tab, arrow keys, 1–4) in Chamber now scrolls the minimum needed to show that station's pad or silence toggle (`revealPrimaryControl`; never on load, gate asserts `scrollY` 0 at load). Ṣalawāt pad after switch: 760–832 @390×844, 716–788 @360×800 (was 861–933 unreachable). 375×667 (iPhone SE) remains out of scope: initial pad 699–771; real iOS toolbars shrink every viewport further.
- Relay judge cannot score this page (accepted by owner decision above): its static gate requires one byte-identical `<section id="daily-wird">`, and the sanctuary re-sets the text in its own station markup (`ValueError: Expected exactly one complete Daily Wird specimen`). Text-level parity is proven above; byte-identical embedding would need a structural change. Decision needed.
- Mark gate detects missing mark ink, not mark position [MED]. Physical device: not tested. WebKit still fetches one unused KFGQPC subset. 375×667: initial pad 699–771 (out), Murāqabah toggle after switch out in Firefox/WebKit.

Run: `node gates.mjs http://HOST/weekly-awraad/lab-digital-sanctuary.html chromium|firefox|webkit` (Playwright 1.5x); `python3 parity.py <blob e5f67b5> weekly-awraad/lab-digital-sanctuary.html`.

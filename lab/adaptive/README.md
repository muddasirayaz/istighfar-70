# Adaptive PWA packet: Claude's implementation round, 2026-12-09

Responds to `CLAUDE_ADAPTIVE_PWA_IMPLEMENTATION_2026-12-09.md` (Drive). These are lab candidates only. **Not deployed; `main`, production and Cloudflare are untouched; no user storage changed.** The existing renderer is the reference throughout.

## How to reproduce
```
python3 lab/render-salvage/build.py && python3 lab/render-salvage/check.py      # original -> render salvage, undo check
python3 lab/modules/build.py --check                                           # render salvage -> modules, undo check
python3 -m http.server 8795 --bind 127.0.0.1   # repo root; the original at 8793 for print/runtime parity
node lab/adaptive/tools/closure_gate.mjs --self-test
python3 -I lab/adaptive/tools/audit_traces.py --self-test
python3 -I lab/adaptive/tools/scan_outline_coverage.py --self-test
# then the Playwright tools in lab/adaptive/tools and lab/modules/tools (Playwright 1.63; 390x844)
```

## P0: done
| item | result | evidence |
|---|---|---|
| Kit tools integrated (`tools/audit_traces.py`, `closure_gate.mjs`, `scan_outline_coverage.py`) | All self-tests pass. The reanalysis of the 12 textfx traces reproduces EVIDENCE.md exactly: A all-episode p95 1346 ms, 11775.5 element-ms per run; D 931 ms, 8352.5. The coverage scan reproduces it exactly too: 177 blocks, 5064/5064 occurrences, 1930/1930 tokens. | `evidence/audit-textfx-*.json`, `coverage-dd89339.json` |
| closure-test → closure_gate (3 engines) | PASS in Chromium, WebKit and Firefox. The key now counts real `paint()` calls (lab instrumentation `__labKeyPaints`): 0 below target, 1 at target. The gate exits 1 on a mutated real file (negative control). | `evidence/closure-*.json` |
| **Two-tab simultaneous counting** (`tools/race-test.mjs`) | **Loss reproduces** when both tabs write interleaved within milliseconds: 30/40 same counter, 12+12/20+20 independent counters. A merged-delta write was tried and **rejected**: no reduction, because localStorage is not consistent across tab processes, so read-modify-write is not atomic. The supported pattern passes in all 3 engines: counting in one tab, then the other (bursts 120 ms apart, 300 ms between tabs), 60 + 30 with no loss. | `evidence/race-*.json` |
| Storage refused (private mode or full) | The reader is told once ("Counts cannot be saved on this device right now…"); counts stay for the visit. With the switch off, nothing is shown. 3 engines. | `evidence/refused-*.json` |
| Stale "three seconds" label | The Lab sheet now says seven seconds | — |
| Page behind the Lab sheet | A scrim covers it; a tap there closes the sheet and does nothing else | closure-test `scrim` |
| "Begin Silence" clipped (inherited) | Reproduced: the label is 67 px in a 56 px circle on every width. With the Silence ring switch on, it wraps inside the circle (27 / 37 px lines). The render-salvage page keeps the book's clipping. | `tools/clip-check.mjs` |
| Old engines: `color-mix` | Without color-mix (Safari < 16.2, older WebViews) the book's toolbar turned transparent. A zero-specificity `:where(.toolbar)` fallback fixes it (render salvage §4e). Every module `color-mix` now has a plain declaration before it. JS: all 12 inline scripts parse as ES2020 (acorn); optional APIs are feature-tested. | render salvage README §4e |
| **Measurement harness (`tools/blank3.mjs`)** | **Finding:** the old harness (blank2) inspected all 177 blocks every 16 ms, costing **11.1 ms of main thread per sample in WebKit (~70 %)**. That perturbs the very thing it measures. blank3 tracks on-screen blocks with an IntersectionObserver and costs 0.6–1.2 ms per sample. It records landing time, episodes spanning the landing, withheld vs faithful, sampling gaps, sampler cost, and canvas ink. It measures post-landing time to faithful for every block on screen at landing, including episodes already open. Negative control (all carvings hidden after landing): 6/6 post-landing blocks unresolved, 0 inked. Rate control (50 ms sampling) is in the same range. | `evidence/blank3-controls/` |

**Earlier WebKit blank figures (p95 about 1.1 s) were measured with the perturbing harness and should be re-baselined with blank3.** Element-ms and wall-clock are reported separately. Post-landing results are per block.

## P1: candidate B measured and rejected; C not started
Synthetic WebKit, 5 alternating runs, 5 landings each (15000, 30000, 8000, 22000, 40000 px), 390×844 at DPR 3, same build and assets:

| | post-landing blocks | zero exposure | time to first faithful p50 / p95 / max | sustained > 500 ms after landing | withheld / unresolved | element-ms per run |
|---|---|---|---|---|---|---|
| **A** (current) | 30 | 20 | **0 / 344 / 364 ms** | **0** | 0 / 0 | 6177 |
| B (flat base also during flings) | 29 | 13 | 20 / 688 / 701 ms | 4 | 0 / 0 | 7124 |

- **B is rejected.** It competes with the relief work and roughly doubles post-landing p95.
- **A meets "no sustained blank > 500 ms after landing"** (synthetic WebKit). It misses the aspirational p95 ≤ 250 ms by about 94 ms.
- One run each, A only:
  - Chromium: p95 251 ms, 3/5 zero exposure.
  - Firefox: p95 15 ms, 4/5 zero exposure.
- Evidence: `evidence/ab5/`, pooled in `ab5/pooled.json`.

**Candidate C** (compile verified outline geometry into a responsive base) was **not started in this round**. Reasons:
1. A's remaining gap is small (about 94 ms at p95).
2. C is the largest change in the packet.
3. The packet requires a full geometry equivalence proof against `handLines`/`handQWord` before any claim.

## Other gates on the final build (Chromium · WebKit · Firefox)
- **Print, reduced motion, A4 first 3 pages** (`tools/print3rm.mjs`):
  - Render salvage and modules are identical to each other.
  - Against the original: pages 2–3 match exactly; page 1 differs by 96 px, max 14/255.
  - Without reduced motion, page 1 differs by the title emblem's breathing animation phase (load timing), not by content. Control (original against itself): max 7.
- **Long-verse anchor** (`tools/anchor-test.mjs`, WebKit, both themes): the reading place is restored to the exact scroll position (drift 0, no later shift) on both pages.
  - Limit: the scripted place landed beside the longest block, not inside it, because of `content-visibility` size estimates.
- **Regression matrix on the final build** (`evidence/matrix/`, `summary.json`): every check passes in all three engines.
  - Lectern and timer reload.
  - Held keys and storage sync (Harvest II).
  - Review 1 repros: two tabs, real key ignored, status line, focus, Next contrast ≥ 4.5, lectern off, toolbar width = render salvage.
  - Review 2 repros: stale key, swallowed keys/taps, other-tab sitting, reset-undo, wake-lock control.
  - Opening and key.
  - 7 s opening: lift 7000 / 7002 / 7001 ms.
  - axe 0 in light and dark, including the moment.
  - Modules off: no `data-mod-*`, book counting room, silence not resumed.
  - No page errors.

## Remaining blockers and limits
1. **Simultaneous two-tab writes** can still lose counts. This is a property of localStorage. The fix the packet names (IndexedDB transactions with operation IDs, migration and rollback) is the next engineering action for this item. It needs owner approval because it changes the storage design.
2. **Physical devices:** not tested. That covers iOS 15/16 on old iPhones, Android 10+ on 2–4 GB, Samsung Internet, VoiceOver and TalkBack. Playwright WebKit is not iOS Safari.
3. **P2** (manifest/SW audit, durable offline, export/import, CSS fallbacks beyond `color-mix`): not started. It is gated on P0/P1 by the packet.
4. **Quota:** Claude could not meter quota from its session.

## Next engineering action
**Recommended:** re-baseline with `blank3.mjs` on a **physical iPhone** (Safari Web Inspector timeline plus the same landing script). Only if p95 > 250 ms there, start candidate C on the specimen set: short invocation, dense diacritics/waqf, longest verse, poem.
**Separate decision (owner):** move the counts to an IndexedDB transactional store, so simultaneous two-tab counting cannot lose taps.

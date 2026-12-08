# HANDOFF — Claude · C01 Living Manuscript (+ J02 judge runs)

**Experimental lab specimen. Not the edition, not deployed, no production or `main` change.** `weekly-awraad/index.html` is untouched (blob `e5f67b5`, checked on every run).

| | |
|---|---|
| Branch | `lab/living-manuscript` (legacy recovery branch) → packet attempt branches per `lab/relay/PROTOCOL.md` |
| Code commit evaluated | `9eb8e3c` (C01 iteration 2). Iteration 1: `2757959` (independent initial design, committed before any other challenger was opened visually) |
| Prototype | `weekly-awraad/lab-manuscript.html` (+ `lab-manuscript-outlines.json`, fetched only where a browser's own shaper fails) |
| Build | `python3 lab/manuscript/assemble.py` — the Daily Wird `<section>` is cut byte-for-byte from blob `e5f67b5`; nothing typed by hand |
| Launch | `python3 -m http.server 8000 --bind 127.0.0.1` at repo root → `http://127.0.0.1:8000/weekly-awraad/lab-manuscript.html` |
| Evidence | `lab/evidence/c01-9eb8e3c/` (judge report + screenshots, optics experiment, outline fidelity, source and palette gates) |

## What it is
The source section is the page's immutable core; everything else is enhancement around live DOM text.
- **Typeface only after proof.** A canvas probe (used to ask, never to draw) checks every mark inked, every dot drawn, no letter moved by its marks (the Divine Name included) and the page's own line width. Cascade: Madinah hand → the Madinah hand's own outlines (pre-shaped offline by HarfBuzz 15.0 from the unchanged font file, sha256 `59e20b24…`, each word checked against the source before drawing; live text stays beneath for screen readers, find and copy) → Amiri → device face → withheld with a notice. No-JS also fails closed. The colophon states the face and the reasons.
- **Material & light.** Same pigments under dawn/day/dusk illuminants, night as a second folio (gold on indigo) under a lamp; `palette.py` asserts WCAG contrast for every text role and ΔE00 ≥ 4 between every pair of lights. Paper moves with the words, the light does not; only raised gold casts a shadow on the page. "Plain type" mode removes all optics for comparison.
- **Counting.** Each dhikr in a jadwal whose gilt band gilds with each count from where the Arabic line begins, decade marks on the band; targets/keys read from the source buttons. Tap, Enter/Space, held-key guard, swipe/palm rejection, undo, reset with toast Undo (focus moved, never lost), cap at 100, persistence, multi-tab sync, storage-refused fallback said aloud. Full-screen lectern (whole screen counts; its edge is the jadwal) with continue-to-next and into the silence.
- **Murāqabah.** 3:00 read from the source's own clock face; wall-clock, survives reload, lock and absence ("completed while you were away"); lamp lowered over the page with a lit pool for the murāqabah (≥ 4.5:1 asserted), ring steps once a second on its own layer; wake lock where offered.

## Tests actually run (all on `9eb8e3c`, local, 2026-12-08)
| Gate | Result |
|---|---|
| `check_source.py` (section byte-identical, baseline untouched, no Arabic outside section, 3×100, 3:00 + 3 mutation controls) | PASS |
| `palette.py` (contrast every role × 4 lights; ΔE00 every pair ≥ 4) | ALL PASS (dawn/day ΔE00 7.3, day/dusk 5.6) |
| Relay judge + `adapters/manuscript.py`, Chromium 158 / Firefox 155 / WebKit 26.6 × 320/390/768/1440 | **263/264**. Only failure: `baseline_load_and_screenshot` WebKit 768 (the baseline's section never settles; same in the baseline-only run) |
| Adapter coverage | face/probe/colophon agree; count by Enter, Space, click; held key counts once; undo; reload persistence; cap; reset → focus on toast Undo → restore → focus back; swipe rejected, tap counted; lectern text = source, Escape, focus return; layers (last one kept), large type overflow; anchor kept across layer switch and semantic resume after reload; silence start/resume after reload/complete at 181 s/cancel/completed-away, pool contrast, dock under veil; storage refused; cached face re-verified |
| axe-core 4.10.3 WCAG A/AA (judge) | no violations in any of 12 profiles |
| `outline_check` (Chromium native HarfBuzz vs outlines, same place) | PASS — ink coverage within 1 device px 99.82 / 99.94 / 99.97 / 99.25 % (title, three lines); worst piece 0.70; control with one mark erased scores 0.00 and is rejected |
| Faces chosen | Chromium, Firefox: Madinah hand (marks +24 % ink on average, dots +26.5 %, letters held 100 %). WebKit (Linux): outlines — native Madinah held 0.9 %, Amiri 12 % (Divine Name drops), device face 30.5 % |

### C01 experiment — native typesetting vs optical overlay vs canvas carving (Chromium, 390×844, DPR 2; `optics.mjs`)
| | Native (plain) | Optical (lit) | Baseline canvas |
|---|---|---|---|
| Arabic shown after navigation (median of 3, ms) | 78 | 80 | 818 |
| …after the Daily Wird is scrolled into view | 0 | 0 | 506 |
| Script / layout / style / task (ms) | 5 / 18 / 8 / 92 | 7 / 16 / 15 / 99 | 85 / 206 / 149 / 1127 |
| Canvas backing store | 0 | 0 | 2.74 MB |
| Scrolling (30 wheel steps): paints / whole-document paints / raster tasks | 0 / 0 / 0 | 0 / 0 / 0 | 22 / 6 / 111 |
| 3 s of silence: paints / document / raster | 6 / 3 / 0 | 6 / 3 / 0 | — |
| Selected text is the text that is seen | yes | yes | no |
Native vs optical: identical text, accessibility tree and geometry (17 elements). The optical layer costs ~7 ms of style and nothing at scroll. An earlier build repainted the whole document 50×/s during the silence (continuous ring transition); found by this experiment and fixed (ring on its own layer, 1 Hz steps).

## Independent review
A fresh judge agent (no access to the build process) reviewed screenshots and the live page. Fixed from it: unprobed fallback face (WebKit Amiri sank the Divine Name), unreadable silence, missing silence screenshot (script bug), focus lost after Reset, lectern ring, Night never chosen by the hour, forced-colours track, Dawn ≈ Day, name/label mismatches, decade marks, colophon numbers. Not fixed: offline/installable (below).

## Known flaws and limits (not claimed)
- No physical device. iOS Safari uses CoreText, not the Linux WebKit tested here; the cascade decides at runtime and the colophon reports it. Haptics, wake lock, VoiceOver/TalkBack untested.
- **Not installable or offline** (no manifest/service worker) — the baseline is. Next packet.
- Chromium inside the judge sequence only: CLS 0.004–0.021 and LCP 1.7–1.9 s at 768/1440; in isolation on `9eb8e3c` (Chromium, fresh context): 0 shifts and LCP 140–164 ms at 390/768/1440 (element: the paper sheet). Attributed to the judge loading the baseline first; not proven.
- During the silence everything outside the lit pool is deliberately below text contrast.
- Night uses different materials by design; aesthetic and cultural validation by humans not done.

## J02
See `lab/judge/evidence/j02/README.md`: instrument `bf3dec2` 170/180 (anchor failure diagnosed as control reachability below 780 px — logic correct), baseline `98dfcec` 148/192 (held key over-counts; silence lost on reload; two judge artefacts identified).

## Next action
1. Offline/installable: a service worker scoped to the lab file, network-first so tests never see stale code; prove airplane-mode reload.
2. A real iPhone capture of the colophon's face line and the lectern; a screen-reader pass.
3. Only now compare blind against the other challengers' evidence (V01A) and propose one falsifiable improvement.

Remote resource use: pushes to `lab/living-manuscript` and packet attempt branches; ledger commits via `lab/relay/cli.cjs` (touch `lab/PACKETS.json` only — the judge workflow's path filter is `lab/judge/**`, so no CI). No paid usage, no deployment, no secrets.

---
# C01B — one light model, explicit fallback (2026-12-08, packet branch `lab/work/c01b/68729335bf81e3b5`)
Answers the C01A review and the independent judge's objection that "same pigments under four lights" was overstated.
- **Model:** every colour on the page = material (laid paper in iron-gall ink / indigo parchment written in gold) × illuminant (dawn 12000 K, day 5600 K, dusk 3300 K, night lamp 2400 K; each with an adapted-eye factor, exposure, azimuth, elevation). `palette.py` emits all eight; the page reads direction from that CSS (the duplicate JS table is gone) and derives the paper's lit fibres, the lamp sheet, the relief of the gilt band and title, and the sheet's shadow from it.
- **Gates (ALL PASS):** WCAG AAA for every text role in all 8 cells; ΔE00 ≥ 4 between every pair of lights on the pigment where light is seen (paper; the gold ink on indigo — a near-black ground compresses ΔE, so it is not the honest measure there). Night lamp on paper retuned after visual review (was bright salmon, now a dim amber `#DEC3AA`).
- **Settings:** Light (by the hour / chosen) and Folio (as the device / chosen) are independent; a dark device gets indigo.
- **Explicit fallback:** forced colours, `prefers-contrast: more`, `prefers-reduced-transparency`, or no `background-blend-mode`/`color-mix` → plain type; the reason is shown in settings and the colophon; the optics choice is disabled while it applies.
- **Evidence:** `lab/evidence/c01b/matrix` (2 folios × 4 lights + more-contrast, forced-colours, dark-device, plain-by-choice; Chromium 158 and WebKit 26.6; assertions PASS — 8 distinct papers, fallbacks state their reason, no optics drawn in fallback); `lab/evidence/c01b/judge` (relay judge + manuscript adapter, 3 engines × 4 viewports: **263/264**, sole failure the baseline's WebKit-768 instability, as before); palette and source gates.
- **Not done:** `prefers-reduced-transparency` cannot be emulated by Playwright (code path only, untested); offline/installable; physical devices; human visual review.

---
# Offline / installable — prepared, NOT a registered packet (2026-12-08, branch `claude/c01-offline-prep`, pushed to `lab/living-manuscript`)
Built on the C01B checkpoint `6b24cb2` while C01B awaits review; for the next manuscript packet (C01C or a new one) to take or reject.
- `weekly-awraad/lab-manuscript-sw.js`, scope `./lab-manuscript` only, so it can never control the edition's pages. Page and outlines: network first (a connected reader and every test get the current build); fonts: cache first. Precache list generated by `assemble.py` from the fonts the built page names (13) + page, outlines, manifest; cache named by the build hash; old caches deleted on activate. `lab-manuscript.webmanifest` (start/scope the specimen, existing icons). Colophon states whether the page is kept offline.
- **Evidence:** server-gone test (`offline-server-gone.json`): page served, worker controls it, 5 counts made, the server process is killed, reload → page, counts (5) and fonts restored in **Chromium, Firefox and WebKit**; the edition's `index.html` is not served by this worker. Playwright offline switch (`offline-switch-check.json`): passes in Chromium and Firefox; in WebKit even a worker-served fetch fails under the switch, so that method is not valid there. Judge regression with the worker active: **263/264** (sole failure the baseline's WebKit-768 instability).
- **Not verified:** a real iPhone home-screen install; storage eviction over days. Artifacts refuse service workers, so the private device-test artifact does not exercise this.

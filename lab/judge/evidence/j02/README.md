# J02 — judge runs on a local checkout with fonts and three browser engines

Runner: Claude's cloud sandbox (Linux), local HTTP only, no CI, no paid usage. Every run below executed; nothing is projected.

| Run | Candidate | Judge code | Date (UTC-5) | Result |
|---|---|---|---|---|
| `instrument-bf3dec2/` | `lab/typographic-instrument` @ `bf3dec2` (`lab-instrument.html`, blob `e6092abb`) | relay `lab/judge/run.py` @ `44d9faa`, **unmodified**, `--adapter instrument` | 2026-12-07 | 170/180 checks |
| `baseline-98dfcec/` | baseline `98dfcec` (`index.html`, blob `e5f67b5`) | relay judge + adapter hook + `adapters/baseline.py` (this branch) | 2026-12-08 | 148/192 checks |
| C01 manuscript | see `lab/evidence/c01-9eb8e3c/judge-manuscript/` | relay judge + hook + `adapters/manuscript.py` | 2026-12-08 | 263/264 checks |

Profiles: Chromium, Firefox, WebKit × 320×640, 390×844, 768×1024 (touch), 1440×900; reduced motion on; axe-core 4.10.3 (wcag2a/aa, 21a/aa, 22aa).

## Tool versions (deviations from the pinned CI recipe)
- Python 3.13.18, **Playwright 1.63.0** (pinned recipe: 1.51.0). Browsers: Chromium 158.0.8127.88, Firefox 155.0, WebKit 26.6 (Playwright's Linux WebKit — not iOS Safari).
- axe-core 4.10.3 as pinned. Same judge code paths; the version deviation is recorded, not hidden.

## Findings
**Instrument `bf3dec2`** — static source, mutation controls, counters/undo/reset/timer/resume and axe pass everywhere. Failures:
- `mode_switch_keeps_reading_anchor` fails on every 320/390/768 profile in all three engines (9/9); passes at 1440.
  Diagnosis (`instrument-anchor-diagnosis.py`, output in `.txt`, Chromium + WebKit, 390 and 1440): the instrument's anchoring logic is
  **correct** — the same mode click dispatched without scrolling keeps the anchor (Chromium 390: tahlil spans 87–440 around the 211 px
  reading line; WebKit 390: 86–443). Clicked as a reader must reach it, the control is far above the reading position (scrollY 1036 before
  the click; tahlil then sits at 778–1131, below the reading line): below 780 px the mode controls are not sticky, so reaching them moves
  the reader. At 1440 both ways hold. A real reachability defect on phones and tablets, not a harness artefact. Suggested split: (a) anchor logic via a no-scroll
  click, (b) control reachability from the reading position.
- `baseline_load_and_screenshot` at WebKit 768: the **baseline's** section never becomes stable for `scroll_into_view` (the judge loads the
  baseline first in every profile). Reproduced in the baseline-only run; independent of the candidate.

**Baseline `98dfcec`** (adapter drives its own documented controls: tap/Enter/Space, Backspace, Shift+Enter sheet, toast Undo, `#muraq-btn`):
- Real defects, every profile: a held Enter counts each auto-repeat (1 press + 2 repeats = 3 counts); the murāqabah does not survive a reload.
- WebKit 390/768: `silence_complete_and_cancel` reported the silence ending before 178 s under Playwright's fake clock — observed, not explained.
- Judge artefacts, not baseline defects: `dark_mode_screenshot`/`layout_no_horizontal_overflow` read the baseline's visually hidden live Arabic
  (the visible Arabic is a canvas carving) as "horizontally clipped"; WebKit's same-origin `blob:` URLs are flagged as external requests.
- The report's built-in limitation string "Baseline interaction adapter not implemented" is hard-coded in `run.py` and is stale for these runs.

## Adapter hook
`lab/judge/run.py` here = relay `44d9faa` + a 3-hunk registry (`run.py.adapter-hook.patch`): adapters live in `lab/judge/adapters/<name>.py`
with the same `check/require/screenshot` contract; the instrument adapter is untouched. Packing: `pack_evidence.py` (JSON verbatim except axe
`passes`/`inapplicable` reduced to rule counts and `incomplete` to five nodes per rule, original SHA-256 kept; screenshots → WebP with each
original PNG's SHA-256 and size in `screenshots-manifest.json`; raw captures retained locally only).

Reproduce: `PLAYWRIGHT_BROWSERS_PATH=… python3 lab/judge/run.py --baseline <98dfcec checkout> --candidate <checkout> --path <file> --adapter <instrument|baseline|manuscript> --axe <axe.min.js> --out <dir>`

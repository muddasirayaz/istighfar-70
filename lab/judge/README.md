# Evaluation harness v0.1
This is a bounded engineering judge, not an award jury. The pinned baseline and candidate must be separate worktrees. The runner checks baseline Git blob, byte-identical Daily Wird fragment, exact Arabic/Latin text, repetition counts, and three deliberately corrupted inputs. Chromium/Firefox/WebKit viewport matrix records screenshots, layout, DOM text, interaction regressions, local network errors, and axe-core serious/critical findings. Baseline is used for source and screenshots; its interaction adapter is not yet implemented. A different candidate must supply an interaction adapter before certification. A successful test is not physical-device or cultural validation.

Run from lab/relay checkout:
```sh
git worktree add --detach ../awraad-baseline 98dfcec36f5ccd715ee5b6aed4fe4a35f515c4fd
git worktree add --detach ../awraad-instrument bf3dec2105ff4567a030a456633f10c3433488e5
python3 -m venv .venv
. .venv/bin/activate
pip install playwright==1.51.0
python -m playwright install chromium firefox webkit
npm install --no-save --ignore-scripts axe-core@4.10.3
python lab/judge/run.py --baseline ../awraad-baseline --candidate ../awraad-instrument --out /tmp/awraad-evidence --axe node_modules/axe-core/axe.min.js
```
Use --static-only for no browser installation. Use --browser chromium (or firefox/webkit) for bounded runs. Each failure stays in JSON. Do not convert skipped/missing tests into passes. Lab LCP/CLS samples are not real-user metrics; INP requires a separate validated measurement. Avoid screenshot comparison as a substitute for typographic review. No external URL loaded during tests. No test deploys or modifies main.
### Manual and independent review
1. Physical iOS Safari and Android Chrome, desktop Safari/Chrome/Firefox, orientation/zoom/text enlargement, screen reader and switch/keyboard input. Check all text and gestures.
2. Native glyph and rendered diacritic comparison by Arabic specialist; investigate any missing mark against source; never silently rewrite.
3. Randomize anonymous screenshots and interactive tasks, same specimen/viewport/theme, counterbalance order. Evaluate design 40%, usability 30%, creativity 20%, content 10%; retain individual ratings and comments, no aggregate if technical hard gates fail. Ask participants to locate text, read, count, undo and resume; measure errors and time. No model self-score presented as independent evidence.
4. Report exact commit, browser versions, artifacts, pass/fail, reviewer identity/role or blinded identifier, sample size and limitations. Compare incumbent before selection. No merge until owner approval.

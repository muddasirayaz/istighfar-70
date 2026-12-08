# Design decision and salvage ledger
Owner artistic judgment and technical evidence are separate. Read before visual work. 
## 2026-12-08 — owner review of Seven Thresholds (ad335df)
Exact feedback: “The only thing I like from this is The little icon opening at the beginning”
Additional observation: “The physical rendering seems faster in this version for some reason as well as I scroll through”

| ID | Element | Disposition | Evidence and next action |
|---|---|---|---|
| VD001 | Opening animated geometric emblem | OWNER APPROVED — retain | Original baseline 98dfcec weekly-awraad/index.html div#veil, svg.veil-mark; opening markup matches ad335df. Keep geometry, timing, reduced-motion path. |
| VD002 | Seven Thresholds visual redesign, atlas and passage-length motifs | RETIRED visual direction | Owner liked only the opening icon. Keep branch and evidence; do not revive without new approval. |
| VD003 | Original live publication | Visual baseline for next experiments | Pinned 98dfcec; preserve immutable source and original reading experience. |
| VD004 | Faster-feeling rendering and scrolling | OWNER OBSERVED BENEFIT — retain investigation | Owner reports improvement on viewed ad335df preview. No measured speedup or attribution yet. Candidate causes: hidden grain/mottle/foxing/stain/pointer-light/vignette layers; disabled toolbar backdrop blur; disabled folio animation/transition; section will-change:auto; removed header ornament. Original shaping/carving engine remains. Different hosting/cache may confound. Isolate individual changes on original baseline and compare same device/origin/cache/viewport and scroll trace; measure frame-time percentiles, paint/raster, long tasks, visible Arabic correctness, and subjective comparison. Retain only proven beneficial changes; do not require atlas to keep them. |
| VD005 | Manuscript lighting and font validation | TECHNICAL CANDIDATE | C01B 6b24cb2; not owner-approved aesthetic, full-publication coverage open. |
| VD006 | Counter reliability and timer persistence | TECHNICAL CANDIDATE | G01A e62b5cb; preserve tested engineering; small phone initial reachability open. |
| VD007 | Reading anchor and mobile reachability | TECHNICAL CANDIDATE | J02B 8063735; preserve tested engineering, not necessarily appearance. |
| VD008 | Exact source, passage addressing, regression harness | RETAIN ENGINEERING | F01A 2f844d1 and relay judge. Full-publication runtime open. |
| VD009 | Other challenger appearances | UNDECIDED | No explicit owner visual acceptance. |

## Rules
Preserve approved elements; retire rejected directions without deleting historical code/evidence. Do not equate test passes with artistic approval. Separate observed improvements from measured and causally verified improvements. Next visual experiments must use the original publication as baseline, preserve emblem, and show fully loaded interactive reading experience. Do not add navigation or visual effects merely to demonstrate novelty. No production changes without explicit authorization. Source immutable, cross-platform functionality required. Append future feedback with exact wording, scope, artifact, decision, and verification state.

## Modular review laboratory (P01X)
Commit 127f76c54c7e91fe03eec4a3586eb5dc22115347 on lab/preview. All-off original control; three undecided opt-in candidates (translation typography, source-reference legibility, prose rhythm). No candidate adopted. Feedback export is draft only; coordinator records explicit owner decisions here. Exact source and opening verified; 18 static checks pass. Runtime and reliable hosting pending; do not claim fully loaded preview. Claude's performance work remains independent. See lab/preview/README.md.

## Gemini creative-direction review — S00X 9a1e7b7 (owner relayed)
Source: Gemini's user-provided review; Gemini reports Drive file GEMINI_CREATIVE_DIRECTION_REVIEW_S00X.md. Not an owner approval.
- GCR01: Jadwal ruling and margin-aligned Latin typography. CANDIDATE, implemented as independent `jadwal` flag on lab/preview 4e05e9639afe93403c4a5d927d5c78f34bceef07; Daily Wird only. 27 static checks passed, actual browser review pending. Original colours, Arabic engine and source unchanged. No new Lane gloss content.
- GCR02: Relight original paper/ink/gold/rubric red rather than introduce additional S00X palettes. CANDIDATE; not implemented. Verify contrast for each state and preserve the approved opening. Four-pigment constraint is Gemini's recommendation, not a new owner hard constraint.
- GCR03: Tactile counting and frame-dissolving silence. CANDIDATE; not implemented. Verify reachability, timer persistence, accessible focus, paint/scroll behaviour.
- GCR04: S00X 100dvh overflow-hidden utility shell. Review recommendation: discard for the next original-manuscript candidate; preserve historic branch/evidence. Do not treat Gemini's recommendation as explicit owner aesthetic decision. Native text and local assets alone do not prove correct glyphs or offline behaviour. Gemini noted fallback fonts and incomplete raw pixel evidence. Claude's performance work independent.

## Owner clarification — devotional experience is the objective
Exact owner feedback: “No it should absolutely feel devotional”. Supersedes any interpretation of the previous coordinator framing that manuscript aesthetics or avoiding a devotional application is the goal. The primary creative criterion is a deeply devotional experience supporting remembrance, reverence, contemplation and engagement with the sacred text. Manuscript form, interaction, time-responsive light, tactile counting and silence are possible means, not mandatory ends or intrinsically unwanted. Retain approved opening emblem; preserve source and cross-platform functionality. Reject utility-like framing or decorative novelty when it detracts from devotion, not interactivity itself. Do not mistake the rejected Seven Thresholds atlas for rejection of ambitious spiritual experience. Evaluate aesthetic refinements in actual devotional use, not merely as static editorial layouts. No new owner approvals of specific candidate features inferred.

## Owner module feedback and devotional continuity — 2026-12-08
Exact owner feedback: “The modular features all seem great and fine”. Translation typography, references, prose rhythm, jadwal retained provisionally for future integration, subject to actual render and accessibility review; not authorization to publish. Owner directed ChatGPT to proceed within scope while Claude runs. Two new undecided candidates: arrival (synchronized English title reveal, approved emblem intact) and silence (localized devotional stillness station with emblem echo and wall-clock resume, no invented liturgy). Preview 94453efdd55128590087ba779675136938c30832. 87 static and deterministic checks passed; actual browser interactions and subjective experience unverified. Preserve all-off control. See lab/preview/devotional-continuity.md. No production deployment or renderer changes.

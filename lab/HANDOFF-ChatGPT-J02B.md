# J02B — mobile reachability patch

Based on Claude's measured failures (J02A). The tested instrument anchors correctly when the mode click does not scroll, but the old control rail scrolls away below 780px. This checkpoint moves controls to a fixed bottom dock below 780px with safe-area padding and reserved scroll space. Desktop layout unchanged. Source fragment and inline script exactly unchanged; browser verification is still mandatory.

## Required verification
Use lab/relay judge on this exact attempt commit and the pinned baseline. Record all engines and widths, compare mode_switch_keeps_reading_anchor; additionally inspect control reachability, focus not hidden behind dock, 320px layout, short landscape and 200% zoom. This is not an assertion that all nine failures are fixed. If user CSS zoom enlarges the dock, assess whether the scroll reserve needs to be dynamically sized.

The prior 170/180 report remains attached to parent and must not be attributed to this patch. No main changes.

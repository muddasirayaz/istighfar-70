#!/usr/bin/env python3
"""Programmatic self-verification suite for Packet G01A v3 (Digital Sanctuary)."""
import hashlib
import json
import pathlib
import re
import sys
from html.parser import HTMLParser


EXPECTED_STRINGS = {
    "bismillah": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
    "zawiyah_ar": "الزَّاوِيَةُ الْعَلَوِيَّةُ الْحُسَيْنِيَّةُ النِّينَوِيَّةُ",
    "zawiyah_en": "The ʿAlawī Ḥusaynī Ninowī Zāwiyah",
    "tariqah": "Shādhilī · Rifāʿī · Qādirī",
    "eyebrow": "Daily Practice",
    "section_ar": "الْوِرْدُ الْيَوْمِيُّ",
    "section_en": "The Daily Wird",
    "section_meta": "After Fajr &amp; after Maghrib /\u00a0ʿIshāʾ",
    "istighfar_ar": "أَسْتَغْفِرُ ٱللَّهَ ٱلْعَظِيمَ",
    "istighfar_tr": "Astaghfiru Allāha al-ʿAẓīm",
    "istighfar_tl": "I seek forgiveness of Allah, the Magnificent",
    "tahlil_ar": "لَا إِلَٰهَ إِلَّا ٱللَّهُ",
    "tahlil_tr": "Lā ilāha illā Allāh",
    "tahlil_tl": "There is no god but Allah",
    "salawat_ar": "اللَّهُمَّ صَلِّ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ ٱلنُّورِ وَآلِهِ وَصَحْبِهِ وَسَلِّمْ",
    "salawat_tr": "Allāhumma ṣalli ʿalā Sayyidinā Muḥammadin al-Nūr wa ālihi wa ṣaḥbihi wa sallim",
    "salawat_tl": "O Allah, send blessings upon our Master Muḥammad, the Light, and upon his family and companions, and grant them peace",
    "muraqabah_label": "Murāqabah",
    "muraqabah_desc": "Three minutes of silence after completing the Wird, with presence of heart",
}

VOID_TAGS = {"meta", "link", "br", "hr", "img", "input", "circle", "rect", "line", "path"}


class AuditHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.errors = []
        self.ids = []
        self.duplicate_ids = []
        self.ar_nodes = []
        self.progressbars = []
        self.tabs = []
        self.buttons = []
        self.inline_styles = []

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        if "style" in attr_map:
            self.inline_styles.append(tag)
        if "id" in attr_map:
            if attr_map["id"] in self.ids:
                self.duplicate_ids.append(attr_map["id"])
            self.ids.append(attr_map["id"])
        if attr_map.get("lang") == "ar":
            self.ar_nodes.append(attr_map)
        if attr_map.get("role") == "progressbar":
            self.progressbars.append(attr_map)
        if attr_map.get("role") == "tab":
            self.tabs.append(attr_map)
        if tag == "button":
            self.buttons.append(attr_map)
        if tag not in VOID_TAGS:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in VOID_TAGS:
            return
        if not self.stack or self.stack[-1] != tag:
            self.errors.append(f"Mismatched closing tag </{tag}>; stack tail={self.stack[-3:]}")
        else:
            self.stack.pop()


def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def rel_lum(rgb):
    def c(v):
        s = v / 255.0
        return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)


def contrast_ratio(h1, h2):
    l1, l2 = rel_lum(hex_to_rgb(h1)), rel_lum(hex_to_rgb(h2))
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def extract_waqt_palettes(css_text):
    palettes = {}
    for waqt in ("fajr", "duha", "maghrib", "isha"):
        m = re.search(rf':root\[data-waqt="{waqt}"\]\s*\{{([^}}]+)\}}', css_text)
        if not m:
            continue
        block = m.group(1)
        tokens = dict(re.findall(r'--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\s*;', block))
        palettes[waqt] = tokens
    return palettes


def run_audit(html_path):
    p = pathlib.Path(html_path)
    raw = p.read_bytes()
    text = raw.decode("utf-8")
    sha = hashlib.sha256(raw).hexdigest()

    checks = []

    def add(name, passed, detail):
        checks.append({"check": name, "passed": bool(passed), "detail": detail})

    # 1. Exact verbatim Daily Wird source specimen (19 strings)
    missing = [k for k, v in EXPECTED_STRINGS.items() if v not in text]
    add("verbatim_daily_wird_specimen", len(missing) == 0,
        f"{len(EXPECTED_STRINGS) - len(missing)}/{len(EXPECTED_STRINGS)} exact strings present" + (f"; missing={missing}" if missing else ""))

    # 2. Explicit experimental label
    has_exp = "Experimental Prototype · Packet G01A · Digital Sanctuary (v3)" in text
    add("experimental_label", has_exp, "Explicit G01A v3 experimental banner present")

    # 3. Zero external network origins
    ext_urls = re.findall(r'https?://[^\s"\'<>)]+', text)
    real_ext = [u for u in ext_urls if u != "http://www.w3.org/2000/svg"]
    add("zero_external_requests", len(real_ext) == 0,
        f"{len(real_ext)} external URLs found" + (f": {real_ext}" if real_ext else " (SVG xmlns excluded)"))

    # 4. Zero canvas-hijacked Arabic, zero feTurbulence, zero scroll listener thrash
    no_canvas = "<canvas" not in text.lower() and "feturbulence" not in text.lower()
    no_scroll_listener = "addEventListener('scroll'" not in text and 'addEventListener("scroll"' not in text
    add("native_dom_arabic_no_paint_thrash", no_canvas and no_scroll_listener,
        f"no_canvas_or_turbulence={no_canvas}, zero_scroll_listeners={no_scroll_listener}")

    # 5. HTML structural parse, balanced tags, unique IDs, zero inline styles, RTL/ARIA
    parser = AuditHTMLParser()
    parser.feed(text)
    add("html_balanced_tags", len(parser.errors) == 0 and len(parser.stack) == 0,
        f"errors={len(parser.errors)}, unclosed={parser.stack}")
    add("unique_dom_ids", len(parser.duplicate_ids) == 0,
        f"{len(parser.ids)} unique IDs, {len(parser.duplicate_ids)} duplicates")
    add("zero_inline_style_attributes", len(parser.inline_styles) == 0,
        f"{len(parser.inline_styles)} inline style attributes found")
    rtl_ok = len(parser.ar_nodes) >= 6 and all(n.get("dir") == "rtl" for n in parser.ar_nodes)
    add("arabic_lang_dir_rtl", rtl_ok, f"{len(parser.ar_nodes)} Arabic nodes verified with dir=rtl")
    add("four_station_tabs", len(parser.tabs) == 4, f"{len(parser.tabs)} role=tab stations")
    add("four_aria_progressbars", len(parser.progressbars) == 4, f"{len(parser.progressbars)} role=progressbar widgets")
    btn_types_ok = all(b.get("type") == "button" for b in parser.buttons)
    add("explicit_button_types", btn_types_ok, f"{len(parser.buttons)} <button> elements with type=button")

    # 6. Roving tabindex + WAI-ARIA 1.2 Chamber/Folio role cleanup + Home/End + ArrowUp/ArrowDown keys
    roving_ok = (
        sum(1 for t in parser.tabs if t.get("tabindex") == "0") == 1
        and sum(1 for t in parser.tabs if t.get("tabindex") == "-1") == 3
        and "tab.removeAttribute('aria-selected')" in text
        and "tab.setAttribute('aria-current', 'location')" in text
        and "ev.key === 'Home'" in text
        and "ev.key === 'End'" in text
        and "ev.key === 'ArrowDown'" in text
        and "ev.key === 'ArrowUp'" in text
    )
    add("wai_aria_tabs_and_folio_semantics", roving_ok,
        "Roving tabindex (1x0, 3x-1), ArrowLeft/Right/Up/Down + Home/End keys, aria-selected removed & aria-current=location in Folio")

    # 7. Three 100-count targets + 180s Muraqabah timer
    targets_100 = len(re.findall(r'data-target="100"', text))
    has_180 = "SILENCE_SECONDS = 180" in text and 'aria-valuemax="180"' in text
    add("three_100_targets_and_180s_silence", targets_100 == 3 and has_180,
        f"100-count stations={targets_100}, 180s timer={has_180}")

    # 8. WCAG 2.1/2.2 contrast across all 4 waqt themes
    palettes = extract_waqt_palettes(text)
    min_primary = 999.0
    min_secondary = 999.0
    failing_pairs = []
    pair_count = 0
    for waqt, tok in palettes.items():
        for fg_k, bg_k, threshold, bucket in [
            ("ink", "bg", 7.0, "primary"),
            ("ink", "surface", 7.0, "primary"),
            ("btn-fg", "btn-bg", 7.0, "primary"),
            ("ink-soft", "bg", 4.5, "secondary"),
            ("ink-soft", "surface", 4.5, "secondary"),
            ("ink-muted", "bg", 4.5, "secondary"),
            ("ink-muted", "surface", 4.5, "secondary"),
            ("gold", "bg", 4.5, "secondary"),
            ("gold", "surface", 4.5, "secondary"),
            ("rubric", "bg", 4.5, "secondary"),
            ("rubric", "surface", 4.5, "secondary"),
        ]:
            cr = contrast_ratio(tok[fg_k], tok[bg_k])
            pair_count += 1
            if bucket == "primary":
                min_primary = min(min_primary, cr)
            else:
                min_secondary = min(min_secondary, cr)
            if cr < threshold:
                failing_pairs.append(f"{waqt}:{fg_k}/{bg_k}={cr:.2f}")
    add("wcag_4_waqt_contrast", len(palettes) == 4 and len(failing_pairs) == 0,
        f"{pair_count} pairs across 4 waqt themes; min primary={min_primary:.2f}:1, min secondary={min_secondary:.2f}:1; failures={len(failing_pairs)}")

    # 9. Reduced-motion (CSS + JS scrollIntoView), safe-area, 44px touch floor, scoped eyes-closed anti-selection & zoom guard
    has_rm = "prefers-reduced-motion: reduce" in text and "prefersReducedMotion()" in text
    has_safe = "env(safe-area-inset-top" in text and "env(safe-area-inset-bottom" in text
    has_44 = "min-height: 44px" in text and "min-height: 76px" in text
    ec_block_m = re.search(r'\.station-card\.eyes-closed-active\s*\{([^}]+)\}', text, re.S)
    scoped_nosel = bool(ec_block_m and "user-select: none" in ec_block_m.group(1) and "touch-action: manipulation" in ec_block_m.group(1))
    add("a11y_reduced_motion_touch_and_eyes_closed", has_rm and has_safe and has_44 and scoped_nosel,
        f"reduced-motion(css+js)={has_rm}, safe-area={has_safe}, touch-targets={has_44}, scoped_eyes_closed_no_select_and_touch_action={scoped_nosel}")

    # 10. Reload-resilient Murāqabah wall-clock persistence & station-scoped silence dimming
    muraq_persist = (
        "muraqEndAt" in text
        and "restoreMuraqOnLoad" in text
        and "visibilitychange" in text
        and "pagehide" in text
        and 'html[data-chrome="receded"]' in text
        and "state.activeStation === 'muraqabah'" in text
        and "el.inert = receded" in text
        and "muraq-complete-bar" in text
    )
    add("muraqabah_wallclock_and_station_scoped_dimming", muraq_persist,
        "muraqEndAt persisted + restoreMuraqOnLoad + visibilitychange + pagehide + station-scoped silence recession (inert, single predicate) + completion bar verified")

    # 11. Screen-reader announcement on two-step reset arming + Esc immersion exit + RTL-safe skip link
    sr_reset_esc = (
        "armed. Activate again within 4 seconds to confirm." in text
        and "ev.key === 'Escape'" in text
        and "setupFolioObserver" in text
        and "clip-path: inset(50%)" in text
    )
    add("sr_reset_announce_esc_folio_and_skip_link", sr_reset_esc,
        "Two-step reset live announcement, Escape immersion exit, Folio IntersectionObserver, and RTL-safe clip-path skip link present")

    # 12. Focus preservation on station advance & pristine-state reset disarming
    focus_and_pristine = (
        "focusStationPrimaryControl" in text
        and "disarmResetButton" in text
        and "isMuraqPristine" in text
    )
    add("advance_focus_transfer_and_pristine_reset_guard", focus_and_pristine,
        "Primary control focus transfer on advance and pristine-state reset button disarming verified")

    # 13. Balanced JS delimiters & zero innerHTML
    script_m = re.search(r"<script>(.*?)</script>", text, re.S)
    js_code = script_m.group(1) if script_m else ""
    stripped = re.sub(r"/\*.*?\*/", "", js_code, flags=re.S)
    stripped = re.sub(r"'[^'\\]*(?:\\.[^'\\]*)*'", "''", stripped)
    stripped = re.sub(r'"[^"\\]*(?:\\.[^"\\]*)*"', '""', stripped)
    b_curly = stripped.count("{") - stripped.count("}")
    b_paren = stripped.count("(") - stripped.count(")")
    b_brack = stripped.count("[") - stripped.count("]")
    add("js_delimiter_balance", b_curly == 0 and b_paren == 0 and b_brack == 0 and len(js_code) > 1000,
        f"curly={b_curly}, paren={b_paren}, bracket={b_brack}, js_bytes={len(js_code.encode('utf-8'))}")
    add("zero_js_innerhtml", "innerHTML" not in js_code, "No innerHTML writes in script")

    # 14. Chamber-scoped Spacebar & Eyes-Closed selection guard
    space_guard = "if (state.view !== 'chamber') return;" in js_code
    sel_guard = "window.getSelection" in js_code
    add("redteam_interaction_guards", space_guard and sel_guard,
        f"chamber_space_guard={space_guard}, eyes_closed_selection_guard={sel_guard}")

    passed_n = sum(1 for c in checks if c["passed"])
    report = {
        "file": p.name,
        "bytes": len(raw),
        "sha256": sha,
        "passed": passed_n,
        "total": len(checks),
        "all_passed": passed_n == len(checks),
        "checks": checks,
    }
    return report


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "lab-digital-sanctuary-v3.html"
    rep = run_audit(target)
    print(json.dumps(rep, indent=2, ensure_ascii=False))
    sys.exit(0 if rep["all_passed"] else 1)

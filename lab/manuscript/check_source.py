"""Independent source check for the Living Manuscript specimen.
1. The prototype contains the pinned baseline's Daily Wird <section> byte-for-byte, exactly once.
2. The baseline file itself is untouched (blob e5f67b5) on this branch.
3. No Arabic appears in the prototype's markup outside that section (the probe's test words live only in script).
4. Three targets of 100 and the 3:00 clock face are present in the embedded source; the script reads them from there.
5. Mutation controls: removing one diacritic, changing one target, or touching the baseline must be detected."""
import re, subprocess, sys, hashlib, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
BLOB = 'e5f67b5aa30757c0f604fd4f13ea0a20714db4ef'
PAT = rb'<section id="daily-wird"[\s\S]*?</section>'
def blob(b): return hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()
base = subprocess.run(['git','-C',str(ROOT),'cat-file','blob',BLOB],capture_output=True,check=True).stdout
lab = (ROOT/'weekly-awraad/lab-manuscript.html').read_bytes()
live = (ROOT/'weekly-awraad/index.html').read_bytes()
def verdict(lab, live):
    s = re.findall(PAT, base); c = re.findall(PAT, lab)
    r = {'baseline_blob': blob(base) == BLOB, 'baseline_untouched_on_branch': blob(live) == BLOB,
         'one_section': len(c) == 1, 'section_byte_identical': len(c) == 1 and c[0] == s[0]}
    sec = c[0] if c else b''
    r['targets_3x100'] = re.findall(rb'data-target="(\d+)" data-key="(\w+)"', sec) == [(b'100', b'istighfar'), (b'100', b'tahlil'), (b'100', b'salawat')]
    r['clock_3_00'] = b'<p class="muraqabah-time" id="muraq-time">3:00</p>' in sec
    outside = PAT and re.sub(PAT, b'', lab).split(b'<script>')[0]   # markup before the first script, minus the section
    markup = re.sub(rb'<script>[\s\S]*?</script>', b'', re.sub(PAT, b'', lab))
    r['no_arabic_outside_section'] = not re.search('[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]'.encode('utf-8') if False else rb'[\xd8-\xdb][\x80-\xbf]', markup)
    return r
r = verdict(lab, live)
mark = next(ch for ch in re.findall(rb'<p class="ar" lang="ar" dir="rtl">([^<]+)</p>', lab)[0].decode() if 'ً' <= ch <= 'ْ')
neg = {'diacritic_removed_detected': not verdict(lab.replace(mark.encode(), b'', 1), live)['section_byte_identical'],
       'target_changed_detected': not verdict(lab.replace(b'data-target="100"', b'data-target="99"', 1), live)['targets_3x100'],
       'baseline_touched_detected': not verdict(lab, live + b' ')['baseline_untouched_on_branch']}
for k, v in {**r, **neg}.items(): print(f'{k:32} {"PASS" if v else "FAIL"}')
ok = all(r.values()) and all(neg.values())
print('SOURCE CHECK:', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)

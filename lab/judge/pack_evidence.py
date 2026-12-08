"""Pack a judge/experiment output folder for Git: JSON kept verbatim; each PNG -> WebP (width <= W, height <= H, top-anchored),
with a manifest of the original's sha256, size and dimensions so committed images trace to the raw captures (kept locally)."""
import sys, json, hashlib, pathlib
from PIL import Image
src, dst = map(pathlib.Path, sys.argv[1:3]); W = int(sys.argv[3]) if len(sys.argv) > 3 else 480; H = int(sys.argv[4]) if len(sys.argv) > 4 else 2400
dst.mkdir(parents=True, exist_ok=True); man = []
for f in sorted(src.iterdir()):
    if f.suffix == '.json':
        raw = f.read_bytes()
        if f.name.endswith('-axe.json'):          # violations kept whole, incomplete to five nodes per rule; passes/inapplicable reduced to rule-id counts
            j = json.loads(raw); j['original_sha256'] = hashlib.sha256(raw).hexdigest(); j['original_bytes'] = len(raw)
            for k in ('passes', 'inapplicable'): j[k] = [{'id': r['id'], 'nodes': len(r.get('nodes', []))} for r in j.get(k, [])]
            for r in j.get('incomplete', []): r['nodes_total'] = len(r.get('nodes', [])); r['nodes'] = r.get('nodes', [])[:5]   # first five kept
            raw = json.dumps(j, separators=(',', ':')).encode()
        dst.joinpath(f.name).write_bytes(raw); continue
    if f.suffix != '.png': continue
    raw = f.read_bytes(); im = Image.open(f).convert('RGB'); w, h = im.size
    s = min(1.0, W / w); im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    if im.height > H: im = im.crop((0, 0, im.width, H))
    out = dst / (f.stem + '.webp'); im.save(out, 'WEBP', quality=58, method=6)
    man.append({'file': out.name, 'original': f.name, 'original_sha256': hashlib.sha256(raw).hexdigest(), 'original_bytes': len(raw),
                'original_px': [w, h], 'packed_px': list(im.size), 'cropped': h * s > H})
(dst / 'screenshots-manifest.json').write_text(json.dumps(man, indent=1))
print(dst, len(man), 'images', sum(p.stat().st_size for p in dst.iterdir()) // 1024, 'KiB')

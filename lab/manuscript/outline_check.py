"""Faithfulness of the outline fallback against Chromium's native HarfBuzz rendering of the same lines (same size, same place).
Metric: symmetric ink coverage within 1 device pixel (0.5 CSS px at DPR 2): every native ink pixel must lie within 1 px of outline
ink and vice versa. A missing or displaced mark or dot drops coverage well below the 0.98 gate; anti-aliasing fringes do not.
Also reports plain IoU for transparency."""
import sys, json, pathlib
from PIL import Image, ImageChops, ImageFilter
d = pathlib.Path(sys.argv[1]); rows = []; ok = True
def ink(im): return im.convert('L').point(lambda v: 255 if v < 140 else 0)
def count(im): return im.histogram()[255]
for i in range(4):
    a = Image.open(d / f'native-{i}.png'); b = Image.open(d / f'outline-{i}.png'); h = min(a.height, b.height)
    A = ink(a.crop((0, 0, a.width, h))); B = ink(b.crop((0, 0, b.width, h)))
    dA, dB = A.filter(ImageFilter.MaxFilter(3)), B.filter(ImageFilter.MaxFilter(3))
    covA = count(ImageChops.multiply(A, dB)) / max(1, count(A)); covB = count(ImageChops.multiply(B, dA)) / max(1, count(B))
    iou = count(ImageChops.multiply(A, B)) / max(1, count(ImageChops.lighter(A, B)))
    rows.append({'native_covered': round(covA, 4), 'outline_covered': round(covB, 4), 'iou_plain': round(iou, 3)}); ok &= min(covA, covB) >= 0.98
import numpy as np
from scipy import ndimage
def components(Ai, Bi):
    """every connected piece of ink (a letter body, a dot, a mark) in one rendering must be >= 60% covered (1 px) by the other: a missing mark scores 0, the faintest true piece ~0.7 (anti-aliasing on tiny marks)"""
    A = np.array(Ai) > 0; B = ndimage.binary_dilation(np.array(Bi) > 0, iterations=1)
    lab, n = ndimage.label(A); worst = 1.0
    for k in range(1, n + 1):
        m = lab == k
        if m.sum() < 6: continue
        worst = min(worst, (m & B).sum() / m.sum())
    return n, round(float(worst), 4)
for i in range(4):
    a = Image.open(d / f'native-{i}.png'); b = Image.open(d / f'outline-{i}.png'); h = min(a.height, b.height)
    A = ink(a.crop((0, 0, a.width, h))); B = ink(b.crop((0, 0, b.width, h)))
    nA, wA = components(A, B); nB, wB = components(B, A)
    rows[i].update({'pieces_native': nA, 'worst_piece_native': wA, 'pieces_outline': nB, 'worst_piece_outline': wB}); ok &= min(wA, wB) >= 0.6
# control: the same metric must reject a line with one mark erased (proves the gate can fail)
a = Image.open(d / 'native-1.png'); A = ink(a); B = A.copy(); bb = B.getbbox()
B.paste(0, (bb[2] - (bb[2] - bb[0]) // 8, bb[1], bb[2], bb[1] + (bb[3] - bb[1]) // 3))      # erase the top of the rightmost word (its marks)
covA = count(ImageChops.multiply(A, B.filter(ImageFilter.MaxFilter(3)))) / count(A)
# a single mark erased: the smallest piece above 6 px in the native line is removed from the copy
arr = np.array(A) > 0; lab, n = ndimage.label(arr); sizes = ndimage.sum(arr, lab, range(1, n + 1)); k = int(np.argmin(np.where(sizes >= 6, sizes, 1e9))) + 1
C = Image.fromarray(((arr & (lab != k)) * 255).astype('uint8')); _, worst1 = components(A, C)
control = {'erased_marks_native_covered': round(covA, 4), 'one_mark_erased_worst_piece': worst1, 'rejected': covA < 0.98 and worst1 < 0.6}
r = {'lines': ['title', 'istighfar', 'tahlil', 'salawat'], 'per_line': rows, 'gate': {'coverage': 0.98, 'worst_piece': 0.6}, 'control': control, 'pass': ok and control['rejected']}
(d / 'outline-fidelity.json').write_text(json.dumps(r, indent=1)); print(json.dumps(r)); sys.exit(0 if r['pass'] else 1)

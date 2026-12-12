"""Measure caption geometry and character proportions from reference storyboard stills.

python matchbeat/tools/measure_ref_stills.py
Writes matchbeat/qa/ref_still_measurements.json + prints a summary.
Every number in notes/reference-analysis.md section 2/5 traces here.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

EV = Path(__file__).resolve().parents[3] / 'research' / 'ricks-clips-3000' / 'evidence' / 'storyboards'
OUT = Path(__file__).resolve().parents[1] / 'qa' / 'ref_still_measurements.json'

def cells_of(im: Image.Image, min_run=8):
    """Split a storyboard collage. The 4 vertical boards are a 3x2 grid of touching frames
    (verified visually, no separators); landscape boards are 1 fps filmstrips (cells too small
    for caption measurement - skipped)."""
    W, H = im.size
    if W >= H:  # filmstrip
        return []
    out = []
    for r in range(3):
        for c in range(2):
            out.append(im.crop((c * W // 2, r * H // 3, (c + 1) * W // 2, (r + 1) * H // 3)))
    return out

def caption_stats(cell: Image.Image):
    """White text with dark outline in the 50-88 % height band: position, word count, cap height,
    stroke estimate (dark pixels in the 2-px dilation ring of white glyphs / white glyph px).
    Plausibility filters reject bright scene regions masquerading as captions (see git log)."""
    a = np.asarray(cell.convert('RGB'), float) / 255
    H, W = a.shape[:2]
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    white = lum > 0.80
    dark = lum < 0.60   # outline reads mid-grey at this resolution; 0.45 found only 5 ring px
    rows = white[int(H * 0.5):int(H * 0.88)].sum(axis=1)
    thr = max(3, W * 0.012)   # thin glyphs: 0.03*W missed real captions
    hot = rows > thr
    if hot.sum() < 5: return None
    runs, s0 = [], None
    for i, f in enumerate(hot):
        if f and s0 is None: s0 = i
        if not f and s0 is not None:
            if i - s0 >= 5: runs.append((s0, i))
            s0 = None
    if s0 is not None and len(hot) - s0 >= 5: runs.append((s0, len(hot)))
    if not runs: return None
    # the caption = the tallest run
    y0, y1 = max(runs, key=lambda r: r[1] - r[0])
    y0 += int(H * 0.5); y1 += int(H * 0.5)
    sub = white[y0:y1]; subd = dark[y0:y1]
    # plausibility: a caption, not a bright scene region (sky/foam/sign)
    if not (8 <= y1 - y0 <= 0.16 * H): return None
    if sub.sum() > 0.05 * H * W: return None
    if y0 <= int(H * 0.5) + 1: return None   # run touches band top = cut-off scene
    # word clusters along x (gaps >= 3 % W)
    colw = sub.sum(axis=0)
    words, run, gap = [], None, 0
    for x in range(W):
        if colw[x] > 0:
            if run is None: run = [x, x]
            run[1] = x; gap = 0
        elif run is not None:
            gap += 1
            if gap >= max(3, int(0.03 * W)):
                words.append(run); run = None
    if run is not None: words.append(run)
    widths = [b - a for a, b in words if b - a > 0.02 * W]
    # stroke: dark pixels in the 2-px dilation ring of white glyphs
    wd = np.zeros_like(sub)
    wd[1:, :] |= sub[:-1, :]; wd[:-1, :] |= sub[1:, :]; wd[:, 1:] |= sub[:, :-1]; wd[:, :-1] |= sub[:, 1:]
    wd2 = np.zeros_like(sub)
    for sh in (1, 2):
        wd2[sh:, :] |= sub[:-sh, :]; wd2[:-sh, :] |= sub[sh:, :]
        wd2[:, sh:] |= sub[:, :-sh]; wd2[:, :-sh] |= sub[:, sh:]
    ring = wd2 & ~wd & subd
    sw = float(ring.sum()) / max(1, sub.sum())
    cap_h = y1 - y0
    return dict(y0_frac=round(y0 / H, 3), y1_frac=round(y1 / H, 3),
                cap_h_px=int(cap_h), cap_h_of_H=round(cap_h / H, 3),
                word_clusters=len(widths), word_w_median=int(np.median(widths)) if widths else 0,
                stroke_ratio=round(sw, 2), text_frac=round(float(sub.mean()), 4))

def head_stats(cell: Image.Image):
    """Largest near-white blob in the upper 2/3 = stickman head; body extent below it."""
    a = np.asarray(cell.convert('RGB'), float) / 255
    H, W = a.shape[:2]
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    white = (lum > 0.80).astype(np.uint8)
    try:
        import cv2
        n, lab, stats, _ = cv2.connectedComponentsWithStats(white, 8)
    except ImportError:
        return None
    best, bh = None, 0
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 0.001 * H * W: continue
        cy = y + h / 2
        if cy > H * 0.66: continue          # captions excluded
        ar = w / max(1, h)                  # roundish?
        if 0.6 < ar < 1.6 and h > bh:
            best, bh = (x, y, w, h, area), h
    if not best: return None
    x, y, w, h, area = best
    # body: dark (limbs/outline) pixels within the column strip below the head
    strip = lum[int(y + h):min(H, int(y + 3.2 * h)), max(0, int(x - 0.4 * w)):int(x + 1.4 * w)]
    body_rows = ((strip < 0.35).sum(axis=1) > 1)
    idx = np.where(body_rows)[0]
    body_h = (idx.max() + 1) if len(idx) else 0
    return dict(head_h_px=int(h), head_w_px=int(w), head_cy=round((y + h / 2) / H, 3),
                head_body_ratio=round(h / max(1, body_h), 2) if body_h else None)

res = {}
for p in sorted(EV.glob('*_sheet0_raw.jpg')):
    im = Image.open(p)
    cs, hs = [], []
    for cell in cells_of(im):
        c = caption_stats(cell)
        if c: cs.append(c)
        h = head_stats(cell)
        if h: hs.append(h)
    res[p.stem.replace('_sheet0_raw', '')] = dict(cells=len(list(cells_of(im))), captions=cs, heads=hs)

OUT.write_text(json.dumps(res, indent=1, default=lambda o: int(o)))
# summary
allc = [c for v in res.values() for c in v['captions']]
allh = [h for v in res.values() for h in v['heads']]
print('cells with captions:', len(allc), ' cells with heads:', len(allh))
if allc:
    print('caption band y0 frac: median %.3f  p10-p90 %.3f-%.3f' % (
        np.median([c['y0_frac'] for c in allc]),
        np.percentile([c['y0_frac'] for c in allc], 10), np.percentile([c['y0_frac'] for c in allc], 90)))
    print('single-word cells (1 cluster): %d/%d' % (sum(1 for c in allc if c['word_clusters'] == 1), len(allc)))
    print('cap height frac of H: median %.3f' % np.median([c['cap_h_of_H'] for c in allc]))
    print('stroke/ink ratio median: %.2f' % np.median([c['stroke_ratio'] for c in allc]))
if allh:
    print('head height px (at cell width): median %.0f' % np.median([h['head_h_px'] for h in allh]))
    print('head:body ratio median: %.2f  p10-p90 %.2f-%.2f' % (
        np.median([h['head_body_ratio'] for h in allh if h['head_body_ratio']]),
        np.percentile([h['head_body_ratio'] for h in allh if h['head_body_ratio']], 10),
        np.percentile([h['head_body_ratio'] for h in allh if h['head_body_ratio']], 90)))
print('->', OUT)

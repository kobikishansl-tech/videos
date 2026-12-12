#!/usr/bin/env python3
"""FIX PASS 2 pair sheet: Reference | Old | New for matched beats.

Reference column = a frame cell cropped from the measured filmstrip of the matching
ref (research/ricks-clips-3000/evidence/sheets/filmstrip_<id>.jpg; 1 fps cells,
10-col grid). Old = frame from the pre-fix build. New = frame from the fix-pass build.
Usage: pair_sheet2.py <out.jpg> <old.mp4> <new.mp4> <spec.json>
spec.json: [{"ref_id": "...", "cell": <1fps cell index>, "old_f": N, "new_f": N}, ...]
"""
import json, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path('/workspace/github__kobikishansl-tech__videos')
EVID = ROOT / 'research/ricks-clips-3000/evidence/sheets'
CELL_W, CELL_H, COLS = 404, 718, 10  # filmstrip grid measured: separators every 404 px, cells 404x718 (1 fps), 10 cols


def ffmpeg_frame(mp4, n, out, w=540):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(mp4),
                    '-vf', f'select=eq(n\\,{n}),scale={w}:-1', '-frames:v', '1', str(out)],
                   check=True)


def ref_cell(ref_id, idx, out, w=540):
    im = Image.open(EVID / f'filmstrip_{ref_id}.jpg')
    c, r = idx % COLS, idx // COLS
    cell = im.crop((c * CELL_W, r * CELL_H, (c + 1) * CELL_W, (r + 1) * CELL_H))
    # center-crop to 9:16 then resize
    target = 0.5625
    cw, ch = cell.size
    if cw / ch > target:
        nw = int(ch * target); x0 = (cw - nw) // 2
        cell = cell.crop((x0, 0, x0 + nw, ch))
    else:
        nh = int(cw / target); y0 = (ch - nh) // 2
        cell = cell.crop((0, y0, cw, y0 + nh))
    cell = cell.resize((w, int(w / target)))
    cell.save(out, quality=90)


def main():
    out, old_mp4, new_mp4, spec_path = sys.argv[1:5]
    spec = json.loads(Path(spec_path).read_text())
    tmp = Path(tempfile.mkdtemp())
    rows = []
    for i, s in enumerate(spec):
        ref = tmp / f'r{i}.jpg'; old = tmp / f'o{i}.jpg'; new = tmp / f'n{i}.jpg'
        ref_cell(s['ref_id'], s['cell'], ref)
        ffmpeg_frame(old_mp4, s['old_f'], old)
        ffmpeg_frame(new_mp4, s['new_f'], new)
        rows.append([ref, old, new])
    W, H = 540, 960
    pad, label_h = 12, 40
    sheet = Image.new('RGB', (3 * W + 4 * pad, len(rows) * (H + label_h + pad) + pad), (18, 18, 18))
    d = ImageDraw.Draw(sheet)
    for r, row in enumerate(rows):
        y = pad + r * (H + label_h + pad)
        for c, img in enumerate(row):
            x = pad + c * (W + pad)
            im = Image.open(img).convert('RGB') if isinstance(img, Path) else img
            sheet.paste(im.resize((W, H)), (x, y + label_h))
        d.text((pad + 8, y + 10), 'REFERENCE', fill=(240, 240, 240))
        d.text((pad + W + pad + 8, y + 10), 'PREVIOUS', fill=(240, 200, 200))
        d.text((pad + 2 * (W + pad) + 8, y + 10), 'THIS VERSION', fill=(200, 240, 200))
    sheet.save(out, quality=88)
    print('wrote', out, sheet.size)


if __name__ == '__main__':
    main()

#!/usr/bin/env python
"""Before/after pair sheet: rows = timestamps, cols = [BEFORE, AFTER], from two videos.
Usage: pair_sheet.py <before.mp4> <after.mp4> <out.jpg> [t0,t1,...] [cell_w]
"""
import shutil, subprocess, sys
from PIL import Image, ImageDraw

FF = shutil.which('ffmpeg') or '/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg'


def run(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-1500:]); sys.exit(r.returncode)


def frame_at(video, t, out_png, w):
    run([FF, '-y', '-ss', f'{t:.2f}', '-i', video, '-frames:v', '1', '-vf', f'scale={w}:-2', out_png])


def main():
    before, after, out = sys.argv[1], sys.argv[2], sys.argv[3]
    ts = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else [0.5, 3.3, 6.0, 9.0, 12.0, 15.0, 18.0, 21.0, 24.0, 27.0, 30.0, 33.0, 36.0, 39.0, 42.0, 44.3]
    cw = int(sys.argv[5]) if len(sys.argv) > 5 else 270
    tmp = '/tmp/paircells'
    shutil.rmtree(tmp, ignore_errors=True)
    import os
    os.makedirs(tmp, exist_ok=True)
    cells = []
    for i, t in enumerate(ts):
        pb, pa = f'{tmp}/b{i}.png', f'{tmp}/a{i}.png'
        frame_at(before, t, pb, cw)
        frame_at(after, t, pa, cw)
        cells.append((t, Image.open(pb), Image.open(pa)))
    ch = max(c[1].height for c in cells)
    label_h = 26
    W = cw * 2 + 30
    H = (ch + label_h) * len(cells) + 40
    sheet = Image.new('RGB', (W, H), (16, 16, 18))
    d = ImageDraw.Draw(sheet)
    d.text((10, 8), f'BEFORE: {before.split("/")[-1]}   |   AFTER: {after.split("/")[-1]}   (rows = timestamps)', fill=(230, 230, 230))
    y = 32
    for t, ib, ia in cells:
        d.text((10, y + 4), f't = {t:.1f} s', fill=(255, 210, 63))
        sheet.paste(ib, (10, y + label_h))
        sheet.paste(ia, (20 + cw, y + label_h))
        y += ch + label_h
    sheet.save(out, quality=88)
    print('wrote', out, sheet.size)


if __name__ == '__main__':
    main()

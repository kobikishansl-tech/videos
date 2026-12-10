"""Build contact_sheet_ref_old_new.jpg: Reference | Old | New in one labeled row.

python matchbeat/tools/contact_sheet.py <new.mp4> <out.jpg>
Refs come from research/ricks-clips-3000/evidence/storyboards (Ref-6 was removed from
YouTube before a frame was captured - an honest grey placeholder goes in its slot).
Old = founders-v2 (deliver/founders-v2.mp4), frame at its 40% point.
New = frame at 40% of the new film.
"""
import subprocess, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

new_mp4, out = Path(sys.argv[1]), Path(sys.argv[2])
REPO = Path(__file__).resolve().parents[3]          # github__kobikishansl-tech__videos
base = REPO / 'rickclone'
EV = REPO / 'research' / 'ricks-clips-3000' / 'evidence'

CW, CH, PAD, LABEL = 216, 384, 10, 26

def frame_at(mp4: Path, frac: float) -> Image.Image:
    d = float(subprocess.run(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(mp4)],
        capture_output=True, text=True).stdout.strip() or 0)
    ts = max(0.1, d * frac)
    png = mp4.with_suffix('.cs_frame.png')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{ts:.2f}', '-i', str(mp4),
                    '-frames:v', '1', str(png)], check=True)
    im = Image.open(png).convert('RGB')
    png.unlink()
    return im

cells, labels = [], []
for i, vid in enumerate(['Mz72MuPgnGY', 'QlDPMzGmYac', 'VS1Z_Q-Klt8', 'TRUkQ1wbV2E', 'RVnC1DSfK30'], 1):
    p = EV / 'storyboards' / f'{vid}_sheet0_raw.jpg'
    im = Image.open(p).convert('RGB').resize((CW, CH))
    cells.append(im); labels.append(f'Ref-{i}')

# Ref-6: honest placeholder (frame lost with the removed video)
ph = Image.new('RGB', (CW, CH), (52, 54, 58))
d = ImageDraw.Draw(ph)
d.text((CW * 0.08, CH * 0.42), 'Ref-6 video\nremoved from\nYouTube -\nno frame kept', fill=(200, 200, 200))
cells.append(ph); labels.append('Ref-6')

old = frame_at(base / 'founders-short' / 'deliver' / 'founders-v2.mp4', 0.4).resize((CW, CH))
cells.append(old); labels.append('Old\n(founders-v2)')

newim = frame_at(new_mp4, 0.4).resize((CW, CH))
cells.append(newim); labels.append('New\n(Green Room)')

W = PAD + len(cells) * (CW + PAD)
H = PAD + LABEL + CH + PAD
sheet = Image.new('RGB', (W, H), (18, 18, 20))
d = ImageDraw.Draw(sheet)
x = PAD
for im, lab in zip(cells, labels):
    sheet.paste(im, (x, PAD + LABEL))
    d.text((x + 4, PAD + 4), lab, fill=(240, 240, 240))
    x += CW + PAD
sheet.save(out, quality=92)
print(out, sheet.size)

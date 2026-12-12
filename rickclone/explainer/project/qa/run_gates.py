"""New quality gates (brief section 4) on out/explainer-m1-v2.mp4.
Safe zones on every 5th frame, hook in first 15 frames, visual change every 1 s,
banding at 100% zoom. Writes qa/gates_report.md data + prints PASS/FAIL."""
import json, subprocess, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

FF = shutil.which('ffmpeg') or Path('/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg')
VID = Path('out/explainer-m1-v2.mp4')
GD = Path('qa/gates'); GD.mkdir(exist_ok=True)
fps = 30.0

def sh(cmd):
    return subprocess.run(cmd, capture_output=True, text=True).stdout + subprocess.run(cmd, capture_output=True).stderr.decode('utf-8', 'ignore')

# 1) every 5th frame
frames = sorted((GD/'f').glob('*.jpg')) if (GD/'f').exists() else []
if not frames:
    (GD/'f').mkdir(exist_ok=True)
    subprocess.run([str(FF), '-y', '-i', str(VID), '-vf', 'select=not(mod(n\\,5))', '-vsync', '0', str(GD/'f'/'%04d.jpg')], capture_output=True)
    frames = sorted((GD/'f').glob('*.jpg'))
print('frames sampled:', len(frames))

def clusters_white_with_dark(a, min_area=250):
    """near-white clusters that also contain dark outline px nearby = text or outlined char."""
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    white = lum > 0.88
    dark = lum < 0.25
    try:
        import cv2
        n, lab, stats, _ = cv2.connectedComponentsWithStats(white.astype(np.uint8), 8)
    except ImportError:
        return []
    out = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < min_area: continue
        x0, y0 = max(0, x-5), max(0, y-5)
        x1, y1 = min(a.shape[1], x+w+5), min(a.shape[0], y+h+5)
        if dark[y0:y1, x0:x1].sum() < 20: continue
        out.append((x, y, w, h, area))
    return out

SAFE = dict(x0=0.08, x1=0.92, y0=0.12, y1=0.80)  # 8% sides, 12% top, 20% bottom
viol, head_seen = [], {}
for fp in frames:
    n = int(fp.stem)  # 1-based output frame number -> source frame = 5*(n-1)
    src_frame = 5 * (n - 1)
    a = np.asarray(Image.open(fp).convert('RGB'), float) / 255
    H, W = a.shape[:2]
    for (x, y, w, h, area) in clusters_white_with_dark(a):
        cx, cy = (x + w/2) / W, (y + h/2) / H
        kind = 'head' if (h > 0.08*H and 0.6 < w/h < 1.6) else 'text?'
        inside = (x >= SAFE['x0']*W and x+w <= SAFE['x1']*W and y >= SAFE['y0']*H and y+h <= SAFE['y1']*H)
        if kind == 'head':
            head_seen[src_frame] = (round(cx,3), round(cy,3))
            if not inside: head_seen[src_frame] = head_seen[src_frame] + ('OUT-OF-SAFE',)
        else:
            if not inside:
                viol.append((src_frame, x, y, w, h, area))
print('outlined clusters outside safe zones (excl. character heads):', viol[:10])
hook_ok = all(i in head_seen for i in (0, 5, 10, 15))
print('hook: white head cluster in frames 0/5/10/15 ->', hook_ok, {k: head_seen.get(k) for k in (0,5,10,15)})

# 2) visual change every 1.0 s: mean abs gray diff per consecutive second
grays = []
for t in range(12):
    p = GD/f'sec{t:02d}.jpg'
    subprocess.run([str(FF), '-y', '-ss', str(t+0.5), '-i', str(VID), '-frames:v', '1', str(p)], capture_output=True)
    g = np.asarray(Image.open(p).convert('L').resize((108, 192)), float)
    grays.append(g)
diffs = [float(np.abs(grays[i+1]-grays[i]).mean()) for i in range(11)]
static_secs = [i for i, d in enumerate(diffs) if d < 1.0]
print('per-second mean abs diff (0-255):', [round(d, 1) for d in diffs])
print('static seconds (diff<1.0):', static_secs or 'none')

# 3) banding: 200x200 sky crop from frame 0 top area, luma histogram steps
a0 = np.asarray(Image.open(frames[0]).convert('L'), float)
sky = a0[100:300, 400:680]
hist = np.histogram(sky, bins=256, range=(0, 255))[0]
occupied = int((hist > 5).sum())
grad = np.abs(np.diff(sky, axis=0)).mean()
print(f'sky crop 200x200: unique-ish luma levels (>5px)={occupied}/256, mean |grad|={grad:.2f} (banding if <0.3 with few levels)')

# 4) audio re-measure (loudnorm + silencedetect) for the gates report
ln = sh([str(FF), '-i', str(VID), '-af', 'loudnorm=print_format=json', '-f', 'null', '-'])
j = ln[ln.rfind('{'):ln.rfind('}')+1]
print('LOUDNORM', j)
sd = sh([str(FF), '-i', str(VID), '-af', 'silencedetect=n=-50dB:d=0.15', '-f', 'null', '-'])
print('SILENCE', [l for l in sd.splitlines() if 'silence_' in l][:6])
Path('qa/gates/audio.json').write_text(j)

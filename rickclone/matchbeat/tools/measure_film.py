#!/usr/bin/env python3
"""Measure a video with EXACTLY the same metric definitions as
research/ricks-clips-3000/tools/measure.py (storyboard corpus), so our films
are directly comparable to the reference numbers.

Usage: measure_film.py <video.mp4> [out_prefix]
Writes <prefix>_timeline.csv and prints the key row.
"""
import sys, csv, subprocess, tempfile, os, glob
import numpy as np
from PIL import Image

WU = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def motion(a, b):
    A = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).convert("L").resize((32, 57)), dtype=np.float32)
    B = np.asarray(Image.fromarray((b * 255).astype(np.uint8)).convert("L").resize((32, 57)), dtype=np.float32)
    FA = np.fft.rfft2(A - A.mean()); FB = np.fft.rfft2(B - B.mean())
    R = FA * np.conj(FB); R /= (np.abs(R) + 1e-6)
    corr = np.fft.irfft2(R, A.shape)
    i, j = np.unravel_index(np.argmax(corr), corr.shape)
    di = i if i < A.shape[0] // 2 else i - A.shape[0]
    dj = j if j < A.shape[1] // 2 else j - A.shape[1]
    return float(np.hypot(di, dj)), float(corr[i, j])


def main(video, prefix):
    tmp = tempfile.mkdtemp()
    subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", "fps=1,scale=50:90",
                    "-q:v", "3", tmp + "/t%05d.jpg"], check=True)
    files = sorted(glob.glob(tmp + "/t*.jpg"))
    n = len(files)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                 "-of", "default=nw=1:nk=1", video], capture_output=True, text=True).stdout.strip())
    fps_eff = n / dur
    lums, sats, inks, subj, topl, botl, arrs = [], [], [], [], [], [], []
    for p in files:
        im = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32) / 255.0
        Y = im @ WU
        mx = im.max(-1); mn = im.min(-1)
        S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
        lums.append(Y.mean()); sats.append(S.mean()); inks.append((Y < 0.10).mean())
        topl.append(Y[: Y.shape[0] // 5].mean()); botl.append(Y[-Y.shape[0] // 5:].mean())
        dark = Y < 0.35
        if dark.sum() > 25:
            ys, xs = np.where(dark); subj.append(xs.mean() / Y.shape[1])
        else:
            subj.append(0.5)
        arrs.append(im)
    small = [np.asarray(Image.fromarray((a * 255).astype(np.uint8)).convert("L").resize((25, 45)), dtype=np.float32) for a in arrs]
    diff = [float(np.abs(small[i] - small[i - 1]).mean()) for i in range(1, len(small))]
    diffs = np.array(diff)
    thr = max(12.0, float(np.percentile(diffs, 82))) if len(diffs) > 5 else 12.0
    cuts = [i + 1 for i in range(len(diffs)) if diffs[i] > thr]
    bounds = [0] + cuts + [n]
    shots = [(bounds[k + 1] - bounds[k]) / fps_eff for k in range(len(bounds) - 1)]
    mov = []
    for i in range(1, min(len(arrs), 60)):
        px, pc = motion(arrs[i - 1], arrs[i])
        if pc > 0.35 and px > 0.8: mov.append(px)
    mov_frac = len(mov) / max(1, min(len(arrs) - 1, 59))
    L = np.array(lums)
    row = dict(video=os.path.basename(video), duration=round(dur, 2), cells=n,
        luma_p50=round(float(np.percentile(L, 50)), 3), luma_p90=round(float(np.percentile(L, 90)), 3),
        luma_p10=round(float(np.percentile(L, 10)), 3), ink_frac_mean=round(float(np.mean(inks)), 3),
        sat_mean=round(float(np.mean(sats)), 3), sat_p90=round(float(np.percentile(np.array(sats), 90)), 3),
        cuts=len(cuts), shots=len(shots), shot_med_s=round(float(np.median(shots)), 2),
        shot_p90_s=round(float(np.percentile(shots, 90)), 2), motion_frac=round(mov_frac, 3),
        motion_med_px=round(float(np.median(mov)) if mov else 0.0, 2),
        subject_x_med=round(float(np.median(subj)), 3),
        subject_x_p10=round(float(np.percentile(subj, 10)), 3), subject_x_p90=round(float(np.percentile(subj, 90)), 3),
        top_luma_mean=round(float(np.mean(topl)), 3), bot_luma_mean=round(float(np.mean(botl)), 3),
        dark_frames_frac=round(float((L < 0.10).mean()), 3))
    with open(prefix + "_timeline.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(row)); w.writeheader(); w.writerow(row)
    for k, v in row.items(): print(f"{k}: {v}")
    try:
        r = subprocess.run(["ffmpeg", "-i", video, "-af", "ebur128=peak=true", "-f", "null", "-"],
                           capture_output=True, text=True, timeout=900)
        lufs = peak = ""
        for line in r.stderr.splitlines():
            s = line.strip()
            if s.startswith("I:") and "LUFS" in s: lufs = s
            if s.startswith("Peak:") and "dBFS" in s: peak = s
        print(lufs); print(peak)
    except Exception as e:
        print("loudness: n/a", e)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else sys.argv[1])

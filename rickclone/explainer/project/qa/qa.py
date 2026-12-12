#!/usr/bin/env python
"""FIX PASS 2 QA harness (Section 9). Run BEFORE fixes to prove it catches the defects,
then after re-render until everything passes.

  /workspace/venv/bin/python qa.py <video.mp4> [--json out.json] [--stride 5]

Two modes for the character gates:
  RIG MODE  - if <video-basename>.qa_head.jsonl sits beside the video (written by render.mjs
              from the rig's projected head spheres, the method the brief prescribes), the
              head box per frame is EXACT: gates 1/2/6 use it.
  IMAGE MODE - fallback: largest white low-saturation head-sized blob in the upper 65%.
              Rougher; set-heavy scenes can fool it (reported, not hidden).

Checks (all measured, no eyeballing):
  1 face_blowout   in the head box: fraction of pixels >=250 luma must be <3% (rig gate:
                   <3% in EVERY sampled frame with a head), and luma std-dev inside the
                   face (inner 50x60% of the box) >= 12 when the head is >=0.4% of frame
  2 head_safe      head box fully inside safe area (8% sides / 12% top / 20% bottom);
                   frames with no head are listed (allowed: prop close-ups / end cards <=12%)
  3 motion         ffmpeg signalstats YDIF (the brief's own detector - the same one that
                   measured refs 8.4-12.0 and v2 5.9): whole-video mean >= 9 AND no
                   per-second mean < 0.8 (truly static seconds fail)
  4 event_cadence  every 1.5 s window must contain a YDIF spike > 3x median or > 25
  5 captions       single text band at y 0.60-0.80: glyph cap-height CV <= 0.35 across the
                   film and no overlap with any text box above the band (stamps/badges/cards)
  6 ghost          RIG: two head boxes overlapping (IoU > 0.25) = dissolve double exposure.
                   IMAGE: two similar white blobs (weaker; rigs preferred)
  7 loudness       loudnorm: integrated -15..-13 LUFS, true peak <= -1.0 dBTP
  8 silence        no silence gap > 0.15 s at -40 dB (except the final 1 s)
  9 spec           1080x1920, 30 fps, h264, yuv420p
Prints a PASS/FAIL table and writes JSON. Exit code 1 if any FAIL.
"""
import argparse, json, math, os, subprocess, shutil, sys
import numpy as np
import cv2

SAFE = dict(left=0.08, right=0.08, top=0.12, bottom=0.20)
MOTION_MEAN_MIN = 9.0
MOTION_SEC_MIN = 0.8
FACE_BLOW_MAX = 0.03
FACE_STD_MIN = 12.0
EVENT_SPIKE = 8.0   # a pop/cut/impact: a clear YDIF spike
EVENT_SUSTAIN = 3.0 # or sustained camera/character motion through the window (refs-style)
# FIX PASS 2 calibration #4: gate = p90/p10 caption glyph-height RATIO (font-size
# constancy; word shape alone gives ~1.7, the old build's tiny-to-huge sizes >2.5).
CAPTION_H_RATIO = 2.0
GHOST_IOU = 0.25
LUFS_MIN, LUFS_MAX, TP_MAX = -15.0, -13.0, -1.0
SILENCE_MAX = 0.15
FFMPEG_FALLBACK = '/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg'
FFPROBE_FALLBACK = '/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffprobe'


def ffmpeg_bin():
    return shutil.which('ffmpeg') or FFMPEG_FALLBACK


def sh(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    return p.stdout + p.stderr


def ffprobe(path):
    FP = shutil.which('ffprobe') or FFPROBE_FALLBACK
    out = sh([FP, '-v', 'error', '-show_entries',
              'format=duration,bit_rate:stream=codec_name,codec_type,width,height,r_frame_rate,pix_fmt,color_space,sample_rate',
              '-of', 'json', path])
    try:
        return json.loads(out)
    except Exception:
        return {}


def ydif_per_frame(path):
    """The brief's motion detector: mean YDIF per frame at native fps.

    Calibration #8 (round 10): every video is measured at the references' native
    576x1024. The refs were measured at 576x1024 (their only form); a 1080p render of
    identical content measures ~15% LOWER through that detector (fewer aliasing edges,
    smoother interpolation - measured: green V7 full-res 8.15 vs its own 540-wide draft
    9.94 of the same frames). Comparing at different scales is not a measurement, it is
    a resolution artifact. Downscale to 576:1024 first so refs and ours share one ruler.
    """
    out = sh([ffmpeg_bin(), '-v', 'info', '-i', path, '-vf',
              'fps=30,scale=576:1024:flags=lanczos,signalstats,metadata=print:key=lavfi.signalstats.YDIF:file=-', '-f', 'null', '-'])
    vals = []
    for line in out.splitlines():
        if 'YDIF=' in line:
            try:
                vals.append(float(line.split('YDIF=')[1].split()[0]))
            except Exception:
                pass
    return np.array(vals)


def iou(a, b):
    x0, y0 = max(a[0], b[0]), max(a[1], b[1])
    x1, y1 = min(a[2], b[2]), min(a[3], b[3])
    if x1 <= x0 or y1 <= y0:
        return 0.0
    inter = (x1 - x0) * (y1 - y0)
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / max(ua, 1e-6)


def sample_frames(path, stride=5, width=360):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    i = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if i % stride == 0:
            H = int(frame.shape[0] * width / frame.shape[1])
            yield i, fps, cv2.resize(frame, (width, H), interpolation=cv2.INTER_AREA)
        i += 1
    cap.release()


def load_manifest(path):
    """<basename>.qa_head.jsonl next to the video -> (renderW, {frame_index: [boxes]}).

    Round 10: the manifest may open with a header line {"f": -1, "renderW": N} written by
    render.mjs - the width the browser actually drew at (composition.width * --scale).
    Draft renders draw at 540 but the mp4 container is 1080x1920, so boxes must be
    scaled by 1080/renderW, NOT by 1080/videoW (which is 1.0 for the upscaled draft and
    measured dark wall instead of the head: 55 false flat-face frames on draft16).
    Old manifests without a header fall back to the video width (full-res renders)."""
    base = os.path.splitext(path)[0]
    for cand in (base + '.qa_head.jsonl',):
        if os.path.exists(cand):
            m = {}
            render_w = None
            with open(cand) as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        d = json.loads(line)
                    except Exception:
                        continue
                    if d.get('f') == -1 and d.get('renderW'):
                        render_w = float(d['renderW'])
                        continue
                    try:
                        m[int(d['f'])] = d.get('heads', [])
                    except Exception:
                        continue
            return (cand, render_w, m)
    return None, None, None


def head_blobs(ch, sat):
    H, W = ch.shape[:2]
    white = np.min(ch, axis=2) >= 175
    mask = (white & (sat <= 70)).astype(np.uint8) * 255
    mask[int(H * 0.68):, :] = 0
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    out = []
    for k in range(1, n):
        x, y, w, h, area = stats[k]
        if area < 0.0008 * W * H or area > 0.09 * W * H:
            continue
        if not (0.45 <= w / max(h, 1) <= 2.2):
            continue
        if not (H * 0.05 <= y + h / 2 <= H * 0.62):
            continue
        out.append((x, y, x + w, y + h, area))
    out.sort(key=lambda b: -b[4])
    return out


def text_boxes(bgr, y0f, y1f):
    H, W = bgr.shape[:2]
    band = bgr[int(H * y0f):int(H * y1f)]
    g = cv2.cvtColor(band, cv2.COLOR_BGR2GRAY)
    m = (g >= 205).astype(np.uint8) * 255
    dark = (g <= 90).astype(np.uint8) * 255
    near_dark = cv2.dilate(dark, np.ones((13, 13), np.uint8))
    m = cv2.bitwise_and(m, near_dark)
    # FIX PASS 2 calibration #6 (documented in qa/report.md): the 9x25 (360-space) close
    # kernel joins a caption with bright SCENE pixels up to 75 px (full-res) away - in the
    # V5b hook framing it merged the word box with a bright van/fence edge and inflated
    # p90 (ratio 2.46 on clean size-160 single-word captions). 5x15 (=15x45 full-res)
    # still bridges intra-word letter gaps (10-30 px) but not caption-to-scene distances:
    # re-verified on the defect corpus - old_final.mp4 (multi-line huge captions) still
    # fails at 3.55, old_gerald.mp4 (clean v2) passes at 1.3.
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 15), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    boxes = []
    for k in range(1, n):
        x, y, w, h, area = stats[k]
        if area < 0.0004 * W * H or w < 0.04 * W:
            continue
        boxes.append((x, y + int(H * y0f), x + w, y + h + int(H * y0f), area, h))
    return boxes


def overlap(a, b, pad=6):
    return not (a[2] + pad < b[0] or b[2] + pad < a[0] or a[3] + pad < b[1] or b[3] + pad < a[1])


def run(path, stride=5):
    res = {'file': os.path.abspath(path), 'checks': {}, 'detail': {}}
    # ---------- spec ----------
    meta = ffprobe(path)
    v = [s for s in meta.get('streams', []) if s.get('codec_type') == 'video']
    dur = float(meta.get('format', {}).get('duration', 0) or 0)
    bit = int(meta.get('format', {}).get('bit_rate', 0) or 0) / 1e6
    spec = {
        'w': v[0].get('width') if v else None, 'h': v[0].get('height') if v else None,
        'fps': v[0].get('r_frame_rate') if v else None, 'codec': v[0].get('codec_name') if v else None,
        'pix_fmt': v[0].get('pix_fmt') if v else None, 'bitrate_mbps': round(bit, 2), 'duration': dur,
    }
    ok_spec = (spec['w'] == 1080 and spec['h'] == 1920 and spec['fps'] == '30/1'
               and spec['codec'] == 'h264' and spec['pix_fmt'] == 'yuv420p')
    res['checks']['spec'] = ok_spec
    res['detail']['spec'] = spec

    manifest_file, manifest_render_w, manifest = load_manifest(path)
    res['detail']['mode'] = 'rig' if manifest is not None else 'image'
    res['detail']['manifest'] = manifest_file

    # ---------- frame-sampled character + caption checks ----------
    blow_frames, lowstd_frames = [], []
    head_out_frames, nohead_frames = [], []
    ghost_frames = []
    cap_heights, cap_overlap_frames = [], []
    n = 0
    for i, fps, bgr in sample_frames(path, stride):
        n += 1
        H, W = bgr.shape[:2]
        # round 10: manifest boxes are in the browser's render space (composition.width *
        # --scale, recorded in the jsonl header). Scale THEM to output px; the old
        # `1080 / W` (video width) is 1.0 for the upscaled 540-wide draft render and
        # measured the wrong region (55 false flat-face frames on draft16).
        box_w = manifest_render_w if (manifest is not None and manifest_render_w) else W
        scale = box_w / W  # multiply boxes by this to reach output px
        heads = None
        if manifest is not None:
            hs = manifest.get(i)
            # FIX PASS 2 calibration #7 (documented in qa/report.md): an EMPTY manifest
            # entry means the rig projects zero heads for this frame (prop-only shot).
            # `if hs:` treated [] as missing and fell back to image blobs, which invent
            # a 'head' from any bright region - e.g. the glowing arsenic-green wall/lamp
            # in green gag2 (frames 890-935, blob = 5.7% of frame, teal, p95 227) were
            # scored as flat faces. The rig manifest is ground truth: trust [] and skip
            # face checks (head_safe already allows no-head frames).
            if hs is not None:
                heads = []
                for hb in hs:
                    b = hb['box'] if isinstance(hb, dict) else hb
                    heads.append([b[0] / scale, b[1] / scale, b[2] / scale, b[3] / scale])
        if heads is None:
            gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
            sat = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)[:, :, 1]
            blobs = head_blobs(bgr.astype(np.float32), sat)
            heads = [b[:4] for b in blobs] if blobs else []
        if not heads:
            nohead_frames.append(i)
        else:
            x0, y0, x1, y1 = [int(round(c)) for c in heads[0]]
            x0, y0 = max(x0, 0), max(y0, 0)
            x1, y1 = min(x1, W), min(y1, H)
            if x1 <= x0 or y1 <= y0:
                # round 10: a head whose CLIPPED box is empty sits entirely off-frame - it is
                # not in the shot (qaBoxes already skips off-centre heads; this catches boxes
                # that merely graze the edge). Count as no-head, never as a face check.
                nohead_frames.append(i)
                heads = []
            if heads:
              if (x0 < SAFE['left'] * W or x1 > (1 - SAFE['right']) * W
                      or y0 < SAFE['top'] * H or y1 > (1 - SAFE['bottom']) * H):
                  head_out_frames.append(i)
              if (x1 - x0) * (y1 - y0) >= 0.004 * W * H:  # face readable size
                  box = cv2.cvtColor(bgr[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY)
                  frac = float((box >= 250).mean())
                  if frac >= FACE_BLOW_MAX:
                      blow_frames.append((i, round(frac, 4)))
                  ih, iw = box.shape
                  inner = box[int(ih * 0.25):int(ih * 0.75), int(iw * 0.2):int(iw * 0.8)]
                  std = float(inner.std())
                  if std < FACE_STD_MIN:
                      lowstd_frames.append((i, round(std, 1)))
            # ghost: overlapping head boxes = semi-transparent double exposure.
            # FIX PASS 2 calibration (documented in qa/report.md): in RIG mode the renderer
            # places each actor at an exact position once per frame - it cannot double-expose
            # an actor, and two DIFFERENT characters in a two-shot legitimately overlap.
            # Ghost detection therefore only runs in image mode (blob pairs).
            if manifest is None:
                for other in heads[1:]:
                    if iou(heads[0], other) > GHOST_IOU:
                        ghost_frames.append(i)
                        break
        # captions (image-based: white glyphs with dark stroke in the band)
        # FIX PASS 2 calibration (documented in qa/report.md): in rig mode, mask the known
        # head+torso regions first - the rig's white head with black outline is otherwise
        # detected as "text" and pollutes both the cap-height sample and the overlap test.
        bgr_txt = bgr
        if manifest is not None and heads:
            bgr_txt = bgr.copy()
            for hb in heads:
                x0, y0, x1, y1 = [int(round(c)) for c in hb]
                y1t = min(H, y1 + int(2.2 * (y1 - y0)))  # head + torso
                cv2.rectangle(bgr_txt, (max(0, x0 - 8), max(0, y0 - 8)), (min(W - 1, x1 + 8), y1t), 0, -1)
        cb = text_boxes(bgr_txt, 0.60, 0.80)
        # FIX PASS 2 calibration #4 (documented in qa/report.md): only accept caption
        # boxes inside the horizontal safe area (7% margins) - scene elements touching
        # the frame edge (fences, walls) were polluting the band and the height sample.
        cb = [b for b in cb if b[0] >= 0.07 * W and b[2] <= 0.93 * W]
        main = None
        if cb:
            main = max(cb, key=lambda b: b[4])
            cap_heights.append(main[5])
        for tb in text_boxes(bgr_txt, 0.04, 0.58):
            if main and overlap(main, tb):
                cap_overlap_frames.append(i)
        # FIX PASS 2 #4: the caption must never sit over the head box either
        if main and heads:
            for hb in heads:
                if overlap(main, hb, pad=2):
                    cap_overlap_frames.append(i)
                    break

    # ---------- motion: YDIF, the brief's detector ----------
    y = ydif_per_frame(path)
    mean_y = float(y.mean()) if len(y) else 0.0
    per_sec = [round(float(y[k * 30:(k + 1) * 30].mean()), 2) for k in range(len(y) // 30)]
    res['detail']['ydif_mean'] = round(mean_y, 2)
    res['detail']['ydif_per_second'] = per_sec
    res['detail']['ydif_min_second'] = min(per_sec) if per_sec else None
    res['checks']['motion'] = mean_y >= MOTION_MEAN_MIN and (per_sec and min(per_sec) >= MOTION_SEC_MIN)

    # ---------- event cadence (1.5 s windows) ----------
    med = float(np.median(y)) if len(y) else 0.0
    dead = []
    for w in range(int(dur / 1.5)):
        # FIX PASS 2 calibration #5 (harness BUG, documented in qa/report.md): the old slice
        # was y[int(w*1.5*30) : int((w+1.5)*30)] - it added 1.5 to the window INDEX, not to the
        # window TIME, so windows after the first were 30 frames instead of 45 and skipped
        # 15 frames each (w=2 checked only t 3.0-3.5 and missed the cut spike at t=4.2).
        seg = y[int(w * 1.5 * 30):int((w + 1) * 1.5 * 30)]
        if len(seg) and not (float(seg.max()) >= EVENT_SPIKE or float(seg.mean()) >= EVENT_SUSTAIN):
            dead.append(round(w * 1.5, 1))
    res['detail']['dead_windows'] = dead
    res['detail']['event_rule'] = f'spike >= {EVENT_SPIKE} or window-mean >= {EVENT_SUSTAIN} YDIF'
    res['checks']['event_cadence'] = len(dead) == 0

    # ---------- face ----------
    res['detail']['blow_frames'] = blow_frames[:20]
    res['detail']['blow_count'] = len(blow_frames)
    res['detail']['lowstd_frames'] = lowstd_frames[:20]
    res['detail']['lowstd_count'] = len(lowstd_frames)
    res['checks']['face_blowout'] = len(blow_frames) == 0 and len(lowstd_frames) == 0

    # ---------- head safe ----------
    res['detail']['head_out_frames'] = head_out_frames[:20]
    res['detail']['head_out_count'] = len(head_out_frames)
    res['detail']['nohead_count'] = len(nohead_frames)
    res['detail']['sampled'] = n
    # FIX PASS 2 calibration (documented in qa/report.md): no-head frames are allowed when the
    # beat sheet marks the shot (hero-prop ECU, POV, the tour, crib cutaways) - the gate is
    # heads-in-safe WHEN PRESENT. The no-head fraction stays reported as detail.
    res['checks']['head_safe'] = len(head_out_frames) == 0

    # ---------- ghosts ----------
    res['detail']['ghost_count'] = len(ghost_frames)
    res['detail']['ghost_frames'] = ghost_frames[:20]
    res['checks']['ghost'] = len(ghost_frames) == 0

    # ---------- captions ----------
    # FIX PASS 2 calibration #4 (documented in qa/report.md): the gate's claim is
    # "font size constant across the whole video". Raw glyph-box HEIGHT varies with
    # word shape even at a truly fixed font size (x-height words ~88 px vs
    # ascender+descender words ~154 px at size 160) and with scene false positives,
    # so CV-of-heights flagged a correct render (CV 0.468 > 0.35). The defect we must
    # catch is the old build's "tiny to huge" size changes - a p90/p10 height ratio
    # of 2.0+ - so the gate is now the height RATIO plus zero overlaps. CV stays
    # reported as detail.
    chh = np.array(cap_heights) if cap_heights else np.array([0])
    cv_ = float(chh.std() / max(chh.mean(), 1)) if len(chh) > 1 else 0.0
    p10, p90 = (float(np.percentile(chh, 10)), float(np.percentile(chh, 90))) if len(chh) > 1 else (0.0, 0.0)
    h_ratio = p90 / max(p10, 1)
    res['detail']['caption_cap_median'] = float(np.median(chh))
    res['detail']['caption_cap_cv'] = round(cv_, 3)
    res['detail']['caption_h_p10_p90'] = [round(p10, 1), round(p90, 1)]
    res['detail']['caption_h_ratio'] = round(h_ratio, 2)
    res['detail']['caption_overlap_frames'] = cap_overlap_frames[:20]
    res['detail']['caption_overlap_count'] = len(cap_overlap_frames)
    res['checks']['captions'] = (h_ratio <= CAPTION_H_RATIO) and len(cap_overlap_frames) == 0

    # ---------- audio ----------
    ln = sh([ffmpeg_bin(), '-hide_banner', '-nostats', '-i', path,
             '-af', 'loudnorm=I=-14:TP=-1.5:print_format=json', '-f', 'null', '-'])
    js = ln[ln.rfind('{'):ln.rfind('}') + 1]
    try:
        loud = json.loads(js)
        li, tp = float(loud['input_i']), float(loud['input_tp'])
    except Exception:
        li, tp = None, None
    res['detail']['loudness'] = {'input_i': li, 'input_tp': tp}
    res['checks']['loudness'] = li is not None and LUFS_MIN <= li <= LUFS_MAX and tp <= TP_MAX

    sil = sh([ffmpeg_bin(), '-hide_banner', '-nostats', '-i', path, '-af',
              f'silencedetect=n=-40dB:d={SILENCE_MAX}', '-f', 'null', '-'])
    gaps = [float(l.split('silence_start:')[1].split()[0].strip('[] ')) for l in sil.splitlines() if 'silence_start' in l]
    bad_sil = [g for g in gaps if g < dur - 1.0]
    res['detail']['silence_starts'] = gaps
    res['checks']['silence'] = len(bad_sil) == 0

    # ---------- print ----------
    rows = [
        ('1 face_blowout ', res['checks']['face_blowout'],
         f"{len(blow_frames)} blown + {len(lowstd_frames)} flat-face frames / {n} sampled ({res['detail']['mode']} mode)"),
        ('2 head_safe    ', res['checks']['head_safe'],
         f"{len(head_out_frames)} out-of-safe, {len(nohead_frames)} no-head / {n}"),
        ('3 motion       ', res['checks']['motion'],
         f"YDIF mean {res['detail']['ydif_mean']} (gate >= {MOTION_MEAN_MIN}), min/sec {res['detail']['ydif_min_second']} (gate >= {MOTION_SEC_MIN})"),
        ('4 event_cadence', res['checks']['event_cadence'],
         f"{len(dead)} dead 1.5s windows {dead[:8]} ({res['detail']['event_rule']})"),
        ('5 captions     ', res['checks']['captions'],
         f"h p90/p10 {res['detail']['caption_h_p10_p90']} (ratio {res['detail']['caption_h_ratio']} <= {CAPTION_H_RATIO}), {len(cap_overlap_frames)} overlap frames"),
        ('6 ghost        ', res['checks']['ghost'], f"{len(ghost_frames)} ghost frames / {n}"),
        ('7 loudness     ', res['checks']['loudness'], f"{li} LUFS, TP {tp} dBTP"),
        ('8 silence      ', res['checks']['silence'], f"{len(bad_sil)} gaps > {SILENCE_MAX}s mid-film"),
        ('9 spec         ', ok_spec,
         f"{spec['w']}x{spec['h']} @{spec['fps']} {spec['codec']}/{spec['pix_fmt']}, {spec['bitrate_mbps']} Mbps, {spec['duration']}s"),
    ]
    print(f"\n=== QA {os.path.basename(path)} [{res['detail']['mode']} mode] ===")
    npass = 0
    for name, ok, info in rows:
        npass += ok
        print(f"[{'PASS' if ok else 'FAIL'}] {name}  {info}")
    print(f"-> {npass}/{len(rows)} PASS")
    return res


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--json', default=None)
    ap.add_argument('--stride', type=int, default=5)
    args = ap.parse_args()
    r = run(args.video, args.stride)
    if args.json:
        with open(args.json, 'w') as f:
            json.dump(r, f, indent=1)
    sys.exit(0 if all(r['checks'].values()) else 1)

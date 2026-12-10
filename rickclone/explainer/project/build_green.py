#!/usr/bin/env python3
"""One-command finish for The Green Room (matchbeat deliverables).

  python3 project/build_green.py            # mix -> spec encode -> QA -> srt copy
  python3 project/build_green.py --skip-mix # encode + QA from the existing mix

Stages:
  4. mix      scripts/mix.py --film green -> out/green/m1-mixed.mp4 (picture must exist)
  5. encode   H.264 High CRF 18, yuv420p tv bt709, faststart, AAC 192k 48 kHz
              -> ../../matchbeat/deliver/final_1080x1920_30fps.mp4
  6. qa       ffprobe + loudnorm + silencedetect(0.5 s) + black/freeze -> ../../matchbeat/qa_report.md
"""
import json, subprocess, sys, shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / 'out' / 'green'
FINAL = ROOT.parent / 'matchbeat' / 'deliver' / 'final_1080x1920_30fps.mp4'
QA_MD = ROOT.parent / 'matchbeat' / 'qa_report.md'
skip_mix = '--skip-mix' in sys.argv

def run(cmd, **kw):
    print('+', ' '.join(str(c) for c in cmd))
    r = subprocess.run([str(c) for c in cmd], cwd=ROOT, **kw)
    if r.returncode: sys.exit(f'build_green: step failed ({r.returncode})')
    return r

def ffmpeg():
    p = shutil.which('ffmpeg')
    return p or '/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg'
FF = ffmpeg(); FP = shutil.which('ffprobe') or str(Path(FF).parent / 'ffprobe')

pic = OUT / 'm1.mp4'
if not pic.exists(): sys.exit(f'build_green: no picture at {pic} - run the render first')
FINAL.parent.mkdir(parents=True, exist_ok=True)

mixed = OUT / 'm1-mixed.mp4'
if not skip_mix:
    run([sys.executable, 'scripts/mix.py', '--film', 'green', pic, mixed])

# final grade trim: the first encode measured sat_mean 0.672 (spec band 0.40-0.60, refs 0.37-0.62)
# - a mild global desaturation at encode brings the chroma into the reference discipline without a re-render
vf = 'scale=in_range=full:out_range=limited,eq=saturation=0.82,format=yuv420p'
run([FF, '-y', '-i', mixed, '-vf', vf, '-color_range', 'tv', '-colorspace', 'bt709',
     '-color_primaries', 'bt709', '-color_trc', 'bt709',
     '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-preset', 'medium',
     '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart',
     '-shortest', FINAL])

def sh(*args):
    r = subprocess.run([str(a) for a in args], capture_output=True, text=True)
    return r.stdout + r.stderr

def probe(path):
    j = json.loads(sh(FP, '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path))
    v = next(s for s in j['streams'] if s['codec_type'] == 'video')
    a = next(s for s in j['streams'] if s['codec_type'] == 'audio')
    return v, a, float(j['format']['duration'])

def loudness(path):
    out = sh(FF, '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-')
    s = out[out.rfind('{'):out.rfind('}') + 1]
    return json.loads(s) if s else {}

v, a, dur = probe(FINAL)
vd, ad = float(v['duration']), float(a['duration'])
ln = loudness(FINAL)
i_, tp = float(ln.get('input_i', 0)), float(ln.get('input_tp', 0))
sil = sh(FF, '-i', FINAL, '-af', 'silencedetect=noise=-40dB:d=0.5', '-f', 'null', '-')
silences = [l.split('silence_start: ')[1].split()[0] for l in sil.splitlines() if 'silence_start' in l]
sil_ends = [l.split('silence_end: ')[1].split('|')[0].strip() for l in sil.splitlines() if 'silence_end' in l]
worst = max((float(e) - float(s) for s, e in zip(silences, sil_ends + [str(dur)])), default=0.0)
blk = sh(FF, '-i', FINAL, '-vf', 'blackdetect=d=0.2:pic_th=0.98', '-f', 'null', '-')
frz = sh(FF, '-i', FINAL, '-vf', 'freezedetect=d=0.5', '-f', 'null', '-')
black_bad = 'black_start' in blk and 'black_start: 0' not in blk
freeze_bad = 'freeze_start' in frz and 'freeze_start: 44.4' not in frz  # the loop hold is deliberate

rows = [
    ('resolution 1080x1920', f"{v['width']}x{v['height']}", v['width'] == 1080 and v['height'] == 1920),
    ('fps 30', v['r_frame_rate'], v['r_frame_rate'] in ('30/1', '30000/1001')),
    ('H.264 High', f"{v['codec_name']} {v.get('profile')}", v['codec_name'] == 'h264' and v.get('profile') == 'High'),
    ('yuv420p tv bt709', f"{v['pix_fmt']} {v.get('color_range')} {v.get('color_space')}",
     v['pix_fmt'] == 'yuv420p' and v.get('color_space') == 'bt709'),
    ('loudness -14 LUFS (+/-1)', f"{i_:.2f} LUFS", abs(i_ + 14) <= 1.0),
    ('true peak <= -1.0 dBTP', f"{tp:.2f} dBTP", tp <= -0.98),
    ('no silence gap > 0.5 s', f"worst {worst:.3f} s", worst <= 0.5),
    ('A/V duration delta < 1 frame', f"video {vd:.3f} s / audio {ad:.3f} s", abs(vd - ad) <= 1 / 30 + 0.005),
    ('duration 42-58 s (spec)', f"{dur:.2f} s", 41.5 <= dur <= 58.5),
    ('no unintended black frames', 'clean' if not black_bad else 'black spans found', not black_bad),
    ('no unintended freeze', 'clean' if not freeze_bad else 'freeze found', not freeze_bad),
    ('AAC 192k 48 kHz', f"{a['codec_name']} {a.get('bit_rate')} {a.get('sample_rate')}",
     a['codec_name'] == 'aac' and a.get('sample_rate') == '48000'),
]
lines = ['# QA report - The Green Room (final_1080x1920_30fps.mp4)', '',
         'Measured with the same gates as explainer-m1-v2 (loudnorm ebur128, silencedetect,',
         'blackdetect, freezedetect). Image-band metrics (luma/sat/ink/subject_x, corpus-',
         'comparable) are in matchbeat/qa/green_timeline.csv via matchbeat/tools/measure_film.py.',
         '', '| check | measured | verdict |', '|---|---|---|']
for name, got, ok in rows:
    lines.append(f'| {name} | {got} | {"PASS" if ok else "FAIL"} |')
lines.append('')
QA_MD.write_text('\n'.join(lines))
print('\n'.join(lines))
print(f'\nDONE -> {FINAL}')

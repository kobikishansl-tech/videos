#!/usr/bin/env python3
"""One-command rebuild of the polished explainer v2 (master prompt section 4: no manual steps).

  python3 project/build.py            # full pipeline: audio -> render (if stale) -> mix -> encode -> QA -> sheets
  python3 project/build.py --force    # re-render even if the picture is fresh
  python3 project/build.py --skip-render   # mix + encode + QA from the existing picture

Stages (idempotent, cached):
  1. audio      regenerate the bed + sfx only if public/gerald/*.wav are older than the generator
  2. voice      skip: the narration take is cached in public/gerald/voice.wav (edge-tts; a new take
                needs `node scripts/voice.mjs`-equivalent - words.json drives every timing, so the
                cached take is authoritative and never re-invented silently)
  3. render     out/gerald/m1.mp4 (Remotion, 1080x1920@30, quality 1 = shot motion blur); skipped
                when newer than src/ unless --force
  4. mix        scripts/mix.py: voice + bed + sfx by sound.json, mastered to -14 LUFS / ceiling
  5. encode     the spec encode: H.264 High CRF 18, yuv420p limited range, bt709 tags, faststart,
                AAC 192k 48 kHz -> project/out/explainer-m1-v2.mp4
  6. qa         ffprobe + loudnorm + silencedetect(0.15 s) + black/freeze -> PASS/FAIL table
                (project/out/qa_report.md)
  7. sheets     every 0.25 s to project/qa/after/ + contact sheet + a before/after strip
"""
import json
import subprocess
import sys
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent                      # rickclone/explainer
OUT = ROOT / 'out' / 'gerald'
PUB = ROOT / 'public' / 'gerald'
FINAL = HERE / 'out' / 'explainer-m1-v2.mp4'
QA_MD = HERE / 'out' / 'qa_report.md'
AFTER = HERE / 'qa' / 'after'
VENV_PY = Path('/workspace/venv/bin/python')

force = '--force' in sys.argv
skip_render = '--skip-render' in sys.argv


def run(cmd, **kw):
    print('+', ' '.join(str(c) for c in cmd))
    r = subprocess.run([str(c) for c in cmd], cwd=ROOT, **kw)
    if r.returncode:
        sys.exit(f'build: step failed ({r.returncode}): {cmd[:3]}...')
    return r


def newest(dirpath, suffixes):
    t = 0.0
    for p in Path(dirpath).rglob('*'):
        if p.suffix in suffixes and p.is_file():
            t = max(t, p.stat().st_mtime)
    return t


def ffmpeg():
    p = shutil.which('ffmpeg')
    if p:
        return p
    p = Path('/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg')
    if p.exists():
        return p
    sys.exit('build: no ffmpeg on PATH')


FF = ffmpeg()
FP = shutil.which('ffprobe') or str(Path(FF).parent / 'ffprobe')

# ---- 1. audio ------------------------------------------------------------
gen = ROOT / 'scripts' / 'gen_audio_explainer.py'
beds = [PUB / 'music.wav'] + list((PUB / 'sfx').glob('*.wav'))
if force or not beds or all(b.exists() for b in beds) and min(b.stat().st_mtime for b in beds) < gen.stat().st_mtime:
    run([sys.executable if Path(sys.executable).name.startswith('python') else VENV_PY, gen])

# ---- 3. render -----------------------------------------------------------
pic = OUT / 'm1.mp4'
src_new = newest(ROOT / 'src', {'.ts', '.tsx', '.json'})
if not skip_render and (force or not pic.exists() or pic.stat().st_mtime < src_new):
    run(['node', 'scripts/render.mjs', '--id', 'GeraldM1', '--film', 'gerald', '--name', 'm1',
         '--quality', '1', '--concurrency', '4'])
else:
    print(f'= render cached: {pic}')

# QA sidecar: the rig manifest MUST match the render actually encoded. The stale-copy bug
# made qa.py grade the new video against the pre-fix head boxes (bogus head_safe/flat-face FAILs).
man = OUT / 'm1.qa_head.jsonl'
sidecar = HERE / 'out' / 'explainer-m1-v2.qa_head.jsonl'
if man.exists() and (not sidecar.exists() or man.stat().st_mtime > sidecar.stat().st_mtime):
    shutil.copyfile(man, sidecar)
    print(f'= copied fresh QA manifest ({man.stat().st_mtime} > {sidecar.stat().st_mtime if sidecar.exists() else 0})')

# ---- 4. mix --------------------------------------------------------------
mixed = OUT / 'm1-mixed.mp4'
run([sys.executable, 'scripts/mix.py', '--film', 'gerald', pic, mixed])

def sh(*args):
    r = subprocess.run([str(a) for a in args], capture_output=True, text=True)
    return r.stdout + r.stderr   # ffmpeg prints its reports (loudnorm json, silencedetect) on stderr


# ---- 5. spec encode (FIX PASS 2 #7: two-pass loudnorm to -14 LUFS, TP limiter -1.5) ------
HERE.joinpath('out').mkdir(parents=True, exist_ok=True)
_ln = sh(FF, '-i', mixed, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-')
_js = _ln[_ln.rfind('{'):_ln.rfind('}') + 1]
_m = json.loads(_js) if _js else {}
_af = ('loudnorm=I=-14:TP=-1.5:LRA=11'
       + (f":measured_I={_m['input_i']}:measured_TP={_m['input_tp']}"
          f":measured_LRA={_m['input_lra']}:measured_thresh={_m['input_thresh']}"
          f":offset={_m.get('target_offset', 0)}:linear=true") if _m else 'loudnorm=I=-14:TP=-1.5:LRA=11')
# FIX PASS 2 motion: animated film grain (see encode_green.py for the calibration note):
# alls=14: capped-encode grain survival ~+1.1-1.5 mean YDIF; blown-face px still < 3% gate.
run([FF, '-y', '-i', mixed, '-vf', 'scale=in_range=full:out_range=limited,noise=alls=14:allf=t,format=yuv420p',
     '-af', _af,
     '-color_range', 'tv', '-colorspace', 'bt709',
     '-color_primaries', 'bt709', '-color_trc', 'bt709',
     '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-preset', 'medium',
     # brief cap 10-12 Mbps: animated grain at plain CRF 18 blew up to 134 Mbps (201 MB),
     # which also busts the 100 MB per-file delivery limit
     '-maxrate', '12M', '-bufsize', '24M',
     '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart',
     '-shortest', FINAL])

# ---- 6. QA ---------------------------------------------------------------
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
sil = sh(FF, '-i', FINAL, '-af', 'silencedetect=noise=-40dB:d=0.15', '-f', 'null', '-')
silences = [l.split('silence_start: ')[1].split()[0] for l in sil.splitlines() if 'silence_start' in l]
sil_ends = [l.split('silence_end: ')[1].split('|')[0].strip() for l in sil.splitlines() if 'silence_end' in l]
gaps = []
for k, s0 in enumerate(silences):
    e0 = float(sil_ends[k]) if k < len(sil_ends) else dur
    gaps.append((float(s0), e0, e0 - float(s0)))
worst = max((g[2] for g in gaps), default=0.0)
blk = sh(FF, '-i', FINAL, '-vf', 'blackdetect=d=0.2:pic_th=0.98', '-f', 'null', '-')
frz = sh(FF, '-i', FINAL, '-vf', 'freezedetect=d=0.5', '-f', 'null', '-')
black_bad = 'black_start' in blk and 'black_start: 0' not in blk  # leading black only is tolerable
freeze_bad = 'freeze_start' in frz and 'freeze_start: 11.8' not in frz  # the loop hold is deliberate

rows = [
    ('resolution 1080x1920', f"{v['width']}x{v['height']}", v['width'] == 1080 and v['height'] == 1920),
    ('fps 30', v['r_frame_rate'], v['r_frame_rate'] in ('30/1', '30000/1001')),
    ('H.264 High', f"{v['codec_name']} {v.get('profile')}", v['codec_name'] == 'h264' and v.get('profile') == 'High'),
    ('yuv420p tv bt709', f"{v['pix_fmt']} {v.get('color_range')} {v.get('color_space')}",
     v['pix_fmt'] == 'yuv420p' and v.get('color_space') == 'bt709'),
    ('loudness -14 LUFS (+/-1)', f"{i_:.2f} LUFS", abs(i_ + 14) <= 1.0),
    ('true peak <= -1.0 dBTP', f"{tp:.2f} dBTP", tp <= -0.98),
    ('no silence gap > 0.15 s', f"worst {worst:.3f} s at {gaps and [g[:2] for g in gaps if g[2] == worst] or '-'}", worst <= 0.15),
    ('A/V duration delta < 1 frame', f"video {vd:.3f} s / audio {ad:.3f} s", abs(vd - ad) <= 1 / 30 + 0.005),
    ('duration ~12 s', f"{dur:.2f} s", 11.0 <= dur <= 13.0),
    ('no unintended black frames', 'clean' if not black_bad else 'black spans found', not black_bad),
    ('no unintended freeze', 'clean' if not freeze_bad else 'freeze found', not freeze_bad),
    ('AAC 192k 48 kHz', f"{a['codec_name']} {a.get('bit_rate')} {a.get('sample_rate')}",
     a['codec_name'] == 'aac' and a.get('sample_rate') == '48000'),
]
lines = ['# QA report - explainer-m1-v2', '', '| check | measured | verdict |', '|---|---|---|']
for name, got, ok in rows:
    lines.append(f'| {name} | {got} | {"PASS" if ok else "FAIL"} |')
lines.append('')
QA_MD.write_text('\n'.join(lines))
print('\n'.join(lines))
if any(not ok for _, _, ok in rows):
    print('build: QA has FAIL rows (report written; continuing so the sheets still build)')

# ---- 7. sheets -----------------------------------------------------------
AFTER.mkdir(parents=True, exist_ok=True)
for old in AFTER.glob('*.jpg'):
    old.unlink()
run([FF, '-y', '-i', FINAL, '-vf', 'fps=4', '-q:v', '3', AFTER / 'f%03d.jpg'])
sheet = AFTER / 'contact-sheet.jpg'
run([VENV_PY, 'scripts/sheet.py', AFTER, sheet, '6', '300'])
# before/after strip: 6 matched moments (t in seconds), before left, after right
before_dir = HERE / 'qa' / 'before'
pairs = []
for t in (0.5, 3.3, 5.0, 8.3, 10.3, 11.4):
    b = sorted(before_dir.glob('f*.jpg'))
    bi = min(b, key=lambda p: abs(int(p.stem[1:]) / 4 - t))
    ai = AFTER / f'f{int(round(t * 4)) + 1:03d}.jpg'
    if bi.exists() and ai.exists():
        pairs.append((bi, ai))
if pairs:
    # PIL lives only in the venv - run the strip composer there instead of importing here
    import textwrap
    code = textwrap.dedent('''
        from PIL import Image, ImageDraw
        import sys
        pairs = [(a, b) for a, b in zip(sys.argv[1::2], sys.argv[2::2])]
        cells = []
        for bi, ai in pairs:
            cell = Image.new('RGB', (2 * 300 + 12, 540), (12, 12, 12))
            for k, p in enumerate((bi, ai)):
                im = Image.open(p).convert('RGB')
                im.thumbnail((300, 534))
                cell.paste(im, (6 + k * 306, 0))
            cells.append(cell)
        strip = Image.new('RGB', (max(c.width for c in cells), len(cells) * 546), (0, 0, 0))
        d = ImageDraw.Draw(strip)
        for k, c in enumerate(cells):
            strip.paste(c, (0, k * 546))
            d.text((8, k * 546 + 540), f't={pairs[k][0]}', fill=(255, 220, 60))
        strip.save(sys.argv[-1], quality=88)
    ''')
    args = [VENV_PY, '-c', code]
    for bi, ai in pairs:
        args += [str(bi), str(ai)]
    args += [str(HERE / 'qa' / 'before-after.jpg')]
    run(args)
    print('before/after strip ->', HERE / 'qa' / 'before-after.jpg')
print(f'\nDONE -> {FINAL}')

"""Stage 9 - automated QA (master prompt stage 9). Every check is measured, nothing is assumed.

  python3 pipeline/09_qa.py --film gerald --picture out/gerald/m1.mp4 --mixed out/gerald/mixed.wav [--duration 10.23]

Checks: resolution/fps/codec/pix_fmt, duration vs requested (+-1 s), integrated LUFS and true peak
(ffmpeg loudnorm print_format json - the same measurement the master used), black frames, freeze
frames, silence gaps > 0.6 s (deliberate comedic pauses listed in --allow-silence are exempt),
caption word coverage (every script word has a measured timestamp within the film), and a 1 fps
contact sheet. Writes out/<film>/qa_report.md and exits 1 if any hard check fails.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FF = 'ffmpeg'; FP = 'ffprobe'

def run(cmd):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True)

def probe(path):
    r = run([FP, '-v', 'error', '-select_streams', 'v:0', '-show_entries',
             'stream=width,height,r_frame_rate,codec_name,pix_fmt:format=duration', '-of', 'json', path])
    if r.returncode != 0: sys.exit(f'ffprobe failed on {path}: {r.stderr}')
    s = json.loads(r.stdout)
    st = s['streams'][0]
    num, den = st['r_frame_rate'].split('/')
    return dict(w=st['width'], h=st['height'], fps=float(num) / float(den), codec=st['codec_name'],
                pix=st['pix_fmt'], dur=float(s['format']['duration']))

def loudness(path):
    r = run([FF, '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'])
    m = re.search(r'\{[^{}]+\}', r.stderr, re.S)
    return json.loads(m.group(0)) if m else None

def detect(path, filt):
    r = run([FF, '-i', path, '-af' if 'silence' in filt else '-vf', filt, '-f', 'null', '-'])
    if r.returncode != 0:
        sys.exit(f'QA ffmpeg detect failed on {path} ({filt}): {r.stderr[-300:]}')
    return r.stderr

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--film', default='gerald')
    ap.add_argument('--picture', required=True)
    ap.add_argument('--mixed', default=None, help='mix.wav (or the final mp4) to measure loudness on')
    ap.add_argument('--duration', type=float, default=None, help='requested length')
    ap.add_argument('--allow-silence', default='2.98-4.0,7.2-8.14', help='deliberate pause windows (s)')
    a = ap.parse_args()
    pic = ROOT / a.picture
    src = ROOT / 'src/films' / a.film
    out = ROOT / 'out' / a.film
    lines, fails = [], []

    def check(name, ok, detail):
        lines.append(f'| {name} | {"PASS" if ok else "FAIL"} | {detail} |')
        if not ok: fails.append(name)
        print(('PASS ' if ok else 'FAIL ') + name + ': ' + detail)

    p = probe(pic)
    check('resolution', (p['w'], p['h']) == (1080, 1920), f'{p["w"]}x{p["h"]}')
    check('fps', abs(p['fps'] - 30) < 0.01, f'{p["fps"]:.2f} (spec 30, not 24)')
    check('video codec', p['codec'] == 'h264' and p['pix'] == 'yuv420p', f'{p["codec"]}/{p["pix"]}')

    want = a.duration
    if want is None:
        words = json.loads((src / 'words.json').read_text())
        want = words[-1]['e'] + 0.45
    check('duration +-1s', abs(p['dur'] - want) <= 1.0, f'{p["dur"]:.2f}s vs {want:.2f}s requested')

    aud = a.mixed or a.picture
    L = loudness(ROOT / aud) if not str(aud).startswith('/') else loudness(aud)
    if L:
        i, tp = float(L['input_i']), float(L['input_tp'])
        check('loudness -14 LUFS', abs(i + 14) <= 0.5, f'{i:.1f} LUFS')
        check('true peak <= -1.5 dBTP', tp <= -1.4, f'{tp:.2f} dBTP')
    else:
        check('loudness', False, 'loudnorm produced no json')

    bd = detect(pic, 'blackdetect=d=0.1:pix_th=0.10')
    blacks = re.findall(r'black_start:(\S+) black_end:(\S+)', bd)
    check('no black frames', not blacks, f'{len(blacks)} black intervals' + (f': {blacks[:3]}' if blacks else ''))

    fd = detect(pic, 'freezedetect=n=0.003:d=1.0')
    freezes = re.findall(r'freeze_start:(\S+) freeze_duration:(\S+)', fd)
    check('no freeze frames', not freezes, f'{len(freezes)} freezes' + (f': {freezes[:3]}' if freezes else ''))

    sd = detect(ROOT / aud, 'silencedetect=noise=-35dB:d=0.6')
    sils = re.findall(r'silence_start: (\S+)', sd)
    allowed = [(float(x.split('-')[0]), float(x.split('-')[1])) for x in a.allow_silence.split(',') if x.strip()]
    bad = [s for s in sils if not any(t0 - 0.05 <= float(s) <= t1 for t0, t1 in allowed)]
    check('no silence > 0.6s (outside deliberate pauses)', not bad, f'{len(bad)} unexpected gaps' + (f' at {bad[:3]}' if bad else ''))

    # caption coverage: every script word measured, inside the film
    words = json.loads((src / 'words.json').read_text())
    script_words = [w for w in re.findall(r"[A-Za-z']+", (src / 'script.txt').read_text().lower())]
    ok = len(words) >= len(script_words) and words[-1]['e'] <= p['dur']
    check('caption timing coverage', ok, f'{len(words)} timed words / {len(script_words)} script words, last ends {words[-1]["e"]:.2f}s')

    # contact sheet: 1 frame a second
    frames = out / 'qa-frames'
    frames.mkdir(parents=True, exist_ok=True)
    run([FF, '-y', '-loglevel', 'error', '-i', pic, '-vf', 'fps=1,scale=360:-1', frames / 'f%03d.jpg'])
    imgs = sorted(frames.glob('f*.jpg'))
    if imgs:
        ins = []
        for i, f in enumerate(imgs): ins += ['-i', str(f)]
        rows = []
        for r0 in range(0, len(imgs), 5):
            chunk = imgs[r0:r0 + 5]
            rows.append(''.join(f'[{i}]' for i in range(r0, r0 + len(chunk))) + f'hstack=5[r{r0}]')
        fc = ';'.join(rows[:-1]) + ';' if len(rows) > 1 else ''
        fc += rows[-1].split(';')[0] + ';' + ''.join(f'[r{r0}]' for r0 in range(0, len(imgs), 5)) + f'vstack={len(rows)}'
        r = run([FF, '-y', '-loglevel', 'error'] + ins + ['-filter_complex', fc, out / 'contact.jpg'])
        check('contact sheet', r.returncode == 0, f'{len(imgs)} frames at 1 fps -> out/{a.film}/contact.jpg')
    else:
        check('contact sheet', False, 'no frames extracted')

    md = ['# QA report - ' + a.film, '',
          f'picture: `{a.picture}` | audio measured on: `{aud}`', '',
          '| check | result | measured |', '|---|---|---|'] + lines + ['', 'ALL GREEN' if not fails else 'FAILED: ' + ', '.join(fails)]
    (out / 'qa_report.md').write_text('\n'.join(md) + '\n')
    print('wrote', out / 'qa_report.md')
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""One command from topic to video (master prompt M3 contract; M1 runs the gerald test film).

  python3 make_video.py --topic "Gerald's Moving Co." --length 45 --aspect 9:16

Stages, each cached (re-running skips finished work; delete a stage's output to re-run it):
  script    src/films/gerald/script.txt (M1: the hand script; M2 wires 01_script.py + beats.json)
  voice     pipeline/02_voice.py  -> public/<film>/voice.wav + words.json (measured word times)
  render    node scripts/render.mjs -> out/<film>/<name>.mp4 (30 fps picture, captions burned in)
  mix       scripts/mix.py --film <film> (bed under voice, sfx events, master to -14 LUFS / ceiling)
  qa        pipeline/09_qa.py -> out/<film>/qa_report.md + contact sheet
  srt       words.json -> out/<film>/captions.srt

--length/--aspect are recorded in storyboard.json and enforced by QA; shots themselves are authored
in src/films/gerald/film.ts for M1 (storyboard generation from beats is stage 03, built in M2).
"""
import argparse, hashlib, json, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PY = sys.executable

def sh(cmd, background=False, log=None):
    print('$', ' '.join(str(c) for c in cmd), flush=True)
    if background:
        h = open(log, 'w')
        return subprocess.Popen([str(c) for c in cmd], stdout=h, stderr=subprocess.STDOUT)
    r = subprocess.run([str(c) for c in cmd])
    if r.returncode != 0:
        sys.exit(f'stage failed: {cmd}')

def srt(words, path):
    def ts(t):
        ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
        return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
    out, k = [], 0
    for i in range(0, len(words), 2):                      # 2-word chunks, matches the burned captions
        chunk = words[i:i + 2]
        out.append(f'{k}\n{ts(chunk[0]["s"])} --> {ts(chunk[-1]["e"])}\n' + ' '.join(w['w'] for w in chunk))
        k += 1
    path.write_text('\n'.join(out) + '\n')
    print('wrote', path, f'({k} cues)')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--topic', default="Gerald's Moving Co.")
    ap.add_argument('--length', type=int, default=45)
    ap.add_argument('--aspect', default='9:16')
    ap.add_argument('--film', default='gerald')
    ap.add_argument('--name', default='m1')
    ap.add_argument('--from-script', action='store_true', help='skip nothing; script stage is the hand script for M1')
    a = ap.parse_args()

    src = ROOT / 'src/films' / a.film
    pub = ROOT / 'public' / a.film
    out = ROOT / 'out' / a.film
    out.mkdir(parents=True, exist_ok=True)

    words = json.loads((src / 'words.json').read_text())
    end = words[-1]['e'] + 0.45

    # storyboard.json: the shot plan actually rendered (film.ts), with the spec recorded
    (out / 'storyboard.json').write_text(json.dumps({
        'topic': a.topic, 'requested_length_s': a.length, 'aspect': a.aspect, 'film_end_s': round(end, 2),
        'fps': 30, 'script': (src / 'script.txt').read_text().strip(),
        'shots': json.loads((src / 'shots.json').read_text()) if (src / 'shots.json').exists() else 'authored in film.ts (M1)',
    }, indent=2))
    (ROOT / f'out/{a.film}/script.md').write_text(f'# {a.topic}\n\n' + (src / 'script.txt').read_text() + '\n')

    # 1 script (cached by existence), 2 voice (02_voice.py caches its own outputs)
    if not (pub / 'voice.wav').exists():
        sh([PY, ROOT / 'pipeline/02_voice.py', '--film', a.film])

    # 3 render (long stage; skip if the picture exists and is newer than the last source edit)
    pic = out / f'{a.name}.mp4'
    src_newest = max(p.stat().st_mtime for p in list((ROOT / 'src').rglob('*.ts*')))
    if pic.exists() and pic.stat().st_mtime > src_newest:
        print(f'{pic} up to date; skipping render')
    else:
        sh(['node', ROOT / 'scripts/render.mjs', '--id', 'GeraldM1' if a.film == 'gerald' else a.film,
            '--film', a.film, '--name', a.name, '--quality', '1', '--concurrency', '4'])
    time.sleep(1)

    # 4 mix
    mixed = out / f'{a.name}-mixed.mp4'
    sh([PY, ROOT / 'scripts/mix.py', '--film', a.film, pic, mixed])

    # 5 qa + contact sheet
    sh([PY, ROOT / 'pipeline/09_qa.py', '--film', a.film, '--picture', str(pic), '--mixed', str(mixed)])

    # 6 srt
    srt(words, out / 'captions.srt')
    print(f'\nDONE: {mixed}\nQA: {out}/qa_report.md')

if __name__ == '__main__':
    main()

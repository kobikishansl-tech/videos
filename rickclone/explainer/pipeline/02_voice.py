"""Stage 2 - voice: script.txt -> voice.wav + words.json (word-level timestamps, measured never invented).

  python3 pipeline/02_voice.py --film gerald

Engine chain (master prompt stage 2): ElevenLabs (needs ELEVENLABS_API_KEY, skipped without it)
-> edge-tts (free, current default). Word times come from the kit's scripts/words.py, which aligns
the script against the rendered voice with faster-whisper (word_timestamps=True). Retries: edge-tts
drops connections (IncompleteAudio / close 1006) roughly one take in three; 3 tries covers it.
Punchline padding: the film's end already rides "last+0.45" in sound.json (80-120 ms band).
"""
import argparse, json, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = '/workspace/skills/reverse-video/.venv/bin/python'   # has faster-whisper + numpy

def sh(cmd, **kw):
    print('$', ' '.join(str(c) for c in cmd))
    return subprocess.run([str(c) for c in cmd], **kw)

def edge_tts(text, out_mp3, voice, rate, tries=3):
    for a in range(1, tries + 1):
        r = sh(['edge-tts', '--voice', voice, f'--rate={rate}', '--text', text, '--write-media', out_mp3])
        if r.returncode == 0 and Path(out_mp3).stat().st_size > 2000:
            return True
        print(f'  edge-tts attempt {a} failed (rc={r.returncode}); retrying...')
        time.sleep(2)
    return False

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--film', default='gerald')
    a = ap.parse_args()
    src = ROOT / 'src/films' / a.film
    pub = ROOT / 'public' / a.film
    pub.mkdir(parents=True, exist_ok=True)
    text = (src / 'script.txt').read_text().strip()
    cfg = json.loads((src / 'voice.json').read_text())

    raw = pub / 'voice_raw.mp3'
    wav = pub / 'voice.wav'
    if wav.exists() and raw.exists():
        print(f'{wav} exists; delete to re-take (stage caching)')
    else:
        if cfg['engine'] == 'edge-tts':
            if not edge_tts(text, raw, cfg['name'], cfg.get('rate', '+0%')):
                sys.exit('edge-tts failed after retries')
        else:
            sys.exit(f"engine {cfg['engine']} not wired yet (M2 adds elevenlabs/kokoro)")
        r = sh(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-ar', '44100', '-ac', '1', wav])
        if r.returncode != 0: sys.exit('ffmpeg wav convert failed')

    # word timestamps: faster-whisper alignment against script.txt
    r = sh([PY, ROOT / 'scripts/words.py', '--film', a.film])
    if r.returncode != 0: sys.exit('words.py alignment failed')
    words = json.loads((src / 'words.json').read_text())
    last = words[-1]
    print(f'voice: {len(words)} words, last ends {last["e"]:.2f}s -> film end {last["e"] + 0.45:.2f}s')

if __name__ == '__main__':
    main()

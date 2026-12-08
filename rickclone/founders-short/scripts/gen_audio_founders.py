"""The founders film's free bed + effects (PILES.md: cinematic ticking tension, no credits spent).

python scripts/gen_audio_founders.py            # writes public/founders/music.wav + sfx/*.wav (idempotent)

Design: a 95 BPM clock tick (the receipts/counting motif), a low pulse under it, a 55 Hz sub drone,
and a slow air swell. Steady from the first second (mix.py: the bed never ducks); 70 s so the film's
58.8 s sits inside the steady part. Effects are soft accents on the story's own beats, not decoration.
"""
import numpy as np, wave, sys
from pathlib import Path

SR = 44100
ROOT = Path(__file__).resolve().parent.parent / 'public' / 'founders'
rng = np.random.default_rng(2024)

def t(dur): return np.arange(int(dur * SR)) / SR

def env(sig, a, r):
    n = len(sig); e = np.ones(n)
    na, nr = min(int(a * SR), n), min(int(r * SR), n)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    if sig.ndim == 2: e = e[:, None]
    return sig * e

def save(path, sig, sr=SR):
    path.parent.mkdir(parents=True, exist_ok=True)
    x = np.clip(sig, -1, 1)
    s16 = (x * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(s16.T.reshape(-1, 2).tobytes() if x.ndim == 2 else np.repeat(s16, 2).tobytes())
    print(path, f'{len(sig)/sr:.2f}s')

def lowpass(x, alpha):
    y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x): acc += alpha * (v - acc); y[i] = acc
    return y

# ---------------- the bed -------------------------------------------------
BPM = 95.0; beat = 60 / BPM; dur = 70.0
n = int(dur * SR); T = t(dur)

# clock tick on 8ths: a 12 ms noise click, highpassed, accented on the beat, slightly panned
L = np.zeros(n); R = np.zeros(n)
for i in range(int(dur / (beat / 2))):
    st = int(i * beat / 2 * SR)
    acc = 1.0 if i % 2 == 0 else 0.6
    ln = int(0.012 * SR)
    click = rng.standard_normal(ln) * np.exp(-np.arange(ln) / (0.0025 * SR))
    click = lowpass(np.diff(np.concatenate([[0], click])), 0.6) * acc * 0.42
    pan = 0.5 + 0.2 * np.sin(i * 0.9)
    e = min(st + ln, n)
    L[st:e] += click[: e - st] * (1 - pan); R[st:e] += click[: e - st] * pan

# low pulse on beats: a muted 110 Hz pluck
for i in range(int(dur / beat)):
    st = int(i * beat * SR); ln = int(0.30 * SR)
    tt = t(0.30)
    pluck = (np.sin(2 * np.pi * 110 * tt) + 0.4 * np.sin(2 * np.pi * 220 * tt)) * np.exp(-tt / 0.09)
    swell = 0.75 + 0.25 * min(1.0, i * beat / 40)  # gentle build across the film's length
    e = min(st + ln, n); g = 0.16 * swell
    L[st:e] += pluck[: e - st] * g; R[st:e] += pluck[: e - st] * g

# sub drone: 55 Hz with a very slow amp wobble
drone = np.sin(2 * np.pi * 55 * T) * (0.10 + 0.02 * np.sin(2 * np.pi * 0.07 * T))
L += drone; R += drone

# air: band-limited noise, very quiet, slow swell
air = lowpass(rng.standard_normal(n), 0.08) * (0.035 + 0.015 * np.sin(2 * np.pi * 0.05 * T))
L += air; R += np.roll(air, 913)

stereo = env(np.stack([L, R], 1), 0.8, 1.2)
save(ROOT / 'music.wav', stereo * 0.9)

# ---------------- effects -------------------------------------------------
# puff: a soft paper thump (letters pinned / receipts laid down)
x = lowpass(rng.standard_normal(int(0.28 * SR)), 0.12) * np.exp(-t(0.28) / 0.045)
save(ROOT / 'sfx' / 'puff.wav', env(x, 0.002, 0.08) * 0.8)

# whoosh: rising filtered noise for the act turns
d2 = 0.9; tt = t(d2)
sw = np.sin(np.pi * tt / d2) ** 2
x = lowpass(rng.standard_normal(int(d2 * SR)), 0.25) * sw
save(ROOT / 'sfx' / 'whoosh.wav', env(x, 0.1, 0.2) * 0.7)

# stamp: the receipts beat — a wooden thud
tt = t(0.35)
x = (np.sin(2 * np.pi * 82 * tt) * np.exp(-tt / 0.05) + lowpass(rng.standard_normal(len(tt)), 0.2) * np.exp(-tt / 0.025))
save(ROOT / 'sfx' / 'stamp.wav', env(x, 0.001, 0.1) * 0.85)

# click: the gadget's switch
tt = t(0.09)
x = rng.standard_normal(len(tt)) * np.exp(-tt / 0.006)
x = np.diff(np.concatenate([[0], x]))
save(ROOT / 'sfx' / 'click.wav', env(x, 0.0005, 0.02) * 0.8)

"""The explainer's free bed + effects (master prompt #10: bouncy underscore, foley, hits - no credits).

python scripts/gen_audio_explainer.py            # writes public/gerald/music.wav + sfx/*.wav (idempotent)

Design: a 104 BPM bouncy pluck (root/fifth walking bass on the beat, a soft "blk" tick on the off
beat, a light air bed) - the moving-day shuffle. 16 s so the 10.2 s film sits inside the steady
part. Effects are story beats, not decoration: whooshes ride the cuts, a thud rides the stamp,
footstep foley walks the 4.74-7.2 track shot (times match film.ts's walk; mix.py places them by
absolute second so they stay with the picture).
"""
import numpy as np, wave
from pathlib import Path

SR = 44100
ROOT = Path(__file__).resolve().parent.parent / 'public' / 'gerald'
rng = np.random.default_rng(7)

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

def smoothstep_f(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)

# ---------------- the bed -------------------------------------------------
BPM = 104.0; beat = 60 / BPM; dur = 16.0
n = int(dur * SR); T = t(dur)
L = np.zeros(n); R = np.zeros(n)

# walking bass: root/fifth pluck pattern (G-D-A-E-ish pentatonic bounce), one note per beat
NOTES = [98.0, 98.0, 146.8, 110.0, 98.0, 146.8, 130.8, 110.0]  # G2 G2 D3 A2 G2 D3 C3 A2
for i in range(int(dur / beat)):
    st = int(i * beat * SR); ln = int(0.32 * SR); tt = t(0.32)
    f0 = NOTES[i % len(NOTES)]
    pluck = (np.sin(2 * np.pi * f0 * tt) + 0.35 * np.sin(2 * np.pi * 2 * f0 * tt)) * np.exp(-tt / 0.10)
    # the bounce: a little push on beats 2 and 4
    g = 0.20 * (1.15 if i % 4 in (1, 3) else 1.0)
    e = min(st + ln, n)
    L[st:e] += pluck[: e - st] * g * 0.9; R[st:e] += pluck[: e - st] * g * 1.1

# offbeat tick: a muted 12 ms noise "blk", like boxes set down
for i in range(int(dur / (beat / 2))):
    if i % 2 == 0: continue
    st = int(i * beat / 2 * SR); ln = int(0.012 * SR)
    tick = lowpass(rng.standard_normal(ln), 0.5) * np.exp(-np.arange(ln) / (0.002 * SR)) * 0.20
    e = min(st + ln, n)
    L[st:e] += tick[: e - st] * 0.8; R[st:e] += tick[: e - st] * 1.2

# air: very quiet band-limited room
air = lowpass(rng.standard_normal(n), 0.06) * (0.030 + 0.012 * np.sin(2 * np.pi * 0.05 * T))
L += air; R += np.roll(air, 811)

# truck idle (fix #25): a slow lumpy putter under the voice, about -28 dB under it - the engine
# runs while Gerald talks by the van, then fades as he walks away (gone by the punchline cut)
idle_n = int(8.4 * SR)
idle_t = t(8.4)
putter = (np.sin(2 * np.pi * 58 * idle_t) + 0.5 * np.sin(2 * np.pi * 117 * idle_t)
          + 0.25 * np.sin(2 * np.pi * 29 * idle_t))
lump = 0.6 + 0.4 * lowpass(rng.standard_normal(idle_n), 0.004) * 6
idle = putter * lump
idle *= np.minimum(1, idle_t / 0.8) * (1 - smoothstep_f(7.4, 8.3, idle_t))
idle *= 0.045
L[:idle_n] += idle * 0.95; R[:idle_n] += np.roll(idle, 603) * 1.05

stereo = env(np.stack([L, R], 1), 0.6, 1.2)
save(ROOT / 'music.wav', stereo * 0.9)

# ---------------- effects -------------------------------------------------
# whoosh: a bandpassed noise sweep up - rides every cut (master prompt #10)
d = 0.38; x = rng.standard_normal(int(d * SR)); tt = t(d)
sweep = np.sin(2 * np.pi * (300 + 1400 * tt / d) * tt)  # rising tone under the noise
w = lowpass(x, 0.25) * 0.8 + sweep * 0.25
w *= np.hanning(len(w)) ** 0.5
save(ROOT / 'sfx' / 'whoosh.wav', env(w, 0.01, 0.10) * 0.7)

# stamp: the ALMOST TRUE impact - a 62 Hz thud plus a snap
d = 0.32; tt = t(d)
thud = np.sin(2 * np.pi * 62 * tt * (1 - 0.3 * tt / d)) * np.exp(-tt / 0.055)
snap = lowpass(rng.standard_normal(int(d * SR)), 0.45) * np.exp(-tt / 0.012) * 0.7
save(ROOT / 'sfx' / 'stamp.wav', env(thud + snap, 0.001, 0.05) * 0.9)

# step: a footfall on pavement - lowpassed thump, tiny grit
d = 0.10; tt = t(d)
st = lowpass(rng.standard_normal(int(d * SR)), 0.10) * np.exp(-tt / 0.028)
save(ROOT / 'sfx' / 'step.wav', env(st, 0.001, 0.02) * 0.8)

# wood creak (fills the pre-cut air at 7.7): a slow descending squeak - narrowband noise whose
# centre falls, amplitude wobbling like a sticking board
d = 0.5; tt = t(d)
sq = lowpass(rng.standard_normal(int(d * SR)), 0.30)
sq *= (0.55 + 0.45 * np.sin(2 * np.pi * 9 * tt + 1.3))
sq *= np.exp(-((tt - 0.22) / 0.16) ** 2)
save(ROOT / 'sfx' / 'creak.wav', env(sq * 0.5, 0.02, 0.08))

# box clunk (7.95, the parcel set down before the punchline): a dull wooden knock
d = 0.22; tt = t(d)
knock = np.sin(2 * np.pi * 128 * tt * (1 - 0.25 * tt / d)) * np.exp(-tt / 0.035)
grit = lowpass(rng.standard_normal(int(d * SR)), 0.18) * np.exp(-tt / 0.010) * 0.5
save(ROOT / 'sfx' / 'clunk.wav', env(knock + grit, 0.001, 0.04) * 0.85)

# end sting (10.95, under the tagline card): three plucked notes, C4-E4-G4, bright but small
d = 1.4; n_s = int(d * SR); sting = np.zeros(n_s)
for k, (f0, st) in enumerate([(261.6, 0.0), (329.6, 0.16), (392.0, 0.32)]):
    tt = t(0.9); pl = (np.sin(2 * np.pi * f0 * tt) + 0.4 * np.sin(2 * np.pi * 2 * f0 * tt)
                       + 0.15 * np.sin(2 * np.pi * 3 * f0 * tt)) * np.exp(-tt / 0.28)
    s0 = int(st * SR); e0 = min(s0 + len(pl), n_s)
    sting[s0:e0] += pl[: e0 - s0] * (0.5 - 0.08 * k)
save(ROOT / 'sfx' / 'sting.wav', env(sting, 0.002, 0.3) * 0.8)

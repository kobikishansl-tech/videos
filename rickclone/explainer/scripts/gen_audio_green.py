"""The Green Room's free bed + effects (same stack as gerald: no paid services, no credits).

python scripts/gen_audio_green.py     # writes public/green/music.wav + sfx/*.wav (idempotent)

Design: an 84 BPM minor music-box over a low drone - a Victorian parlour at dusk, not a
moving-day shuffle. The box drops out for the mood dip (33.9-38.0 s, the dark nursery beat)
and the drone swells under the end card. Effects are story beats: whooshes ride the cuts,
a gas hiss rides the "paint into gas" line, the cat meows on both gag beats, the crib
creaks in the dark, and the stamp slams with CASE CLOSED.
"""
import numpy as np, wave
from pathlib import Path

SR = 44100
ROOT = Path(__file__).resolve().parent.parent / 'public' / 'green'
rng = np.random.default_rng(11)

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
BPM = 84.0; beat = 60 / BPM
# V6 duration extension: word-anchored, not hardcoded - read the whisper timing so the
# bed always covers W.card..W.end plus margin, whatever the script length.
import json as _json, re as _re
_w = _json.loads((ROOT.parents[1] / 'src' / 'films' / 'green' / 'words.json').read_text())
_bare = lambda s: _re.sub(r'[.,!?;:]', '', s).lower()
_it3 = [x for x in _w if _bare(x['w']) == 'it'][2]  # "The wall did it." (mix.py exact-match #2 = same word)
_card = _it3['e'] + 0.75
STING_T = _card
dur = round(_card + 4.0, 1)
n = int(dur * SR); T = t(dur)
L = np.zeros(n); R = np.zeros(n)

# low drone: A2 + E3, slow swell - the room itself breathing
drone = (0.55 * np.sin(2 * np.pi * 110.0 * T) + 0.3 * np.sin(2 * np.pi * 164.8 * T + 0.7)
         + 0.12 * np.sin(2 * np.pi * 220.0 * T + 1.9))
swell = 0.5 + 0.22 * np.sin(2 * np.pi * 0.045 * T + 0.5)
# the drone sinks into the dark dip and rises under the card
# FIX PASS 2 #7: the card bed sat under -40 dBFS (QA read the last 2.6 s as silence) -
# the drone swells x2.6 from the sting (word-anchored W.card) to the end so the tail never goes dead
card = 1 + 1.6 * smoothstep_f(STING_T - 0.2, STING_T + 0.5, T)
dip = 1 - 0.45 * smoothstep_f(33.4, 34.6, T) * (1 - smoothstep_f(37.2, 38.4, T))
dr = drone * swell * dip * card * 0.10
L += dr; R += np.roll(dr, 917)

# music-box pluck: A minor arpeggio, one note per beat, sparse rest beats
# A3 C4 E4 A4 B4 C5 - dark lullaby
NOTES = [220.0, 261.6, 329.6, 440.0, 493.9, 523.3]
PATTERN = [0, 2, 3, 1, 4, 3, 5, 2]
for i in range(int(dur / beat)):
    st = int(i * beat * SR); ln = int(0.9 * SR); tt = t(0.9)
    if i % 8 == 7:  # a rest beat keeps it from motorboating
        continue
    f0 = NOTES[PATTERN[i % len(PATTERN)]]
    pl = (np.sin(2 * np.pi * f0 * tt) + 0.4 * np.sin(2 * np.pi * 2 * f0 * tt)
          + 0.18 * np.sin(2 * np.pi * 3 * f0 * tt)) * np.exp(-tt / 0.30)
    # quieter in the hook (voice lands first), gone in the dark dip, back for the card
    ts = i * beat
    g = 0.16 * (0.7 if ts < 4.2 else 1.0) * (1 - 0.85 * smoothstep_f(33.4, 34.6, ts) * (1 - smoothstep_f(37.2, 38.4, ts)))
    e = min(st + ln, n)
    L[st:e] += pl[: e - st] * g * (1.0 if i % 2 else 0.85)
    R[st:e] += pl[: e - st] * g * (0.85 if i % 2 else 1.0)

# air: quiet band-limited room, a touch more than gerald (gaslight hiss)
air = lowpass(rng.standard_normal(n), 0.08) * (0.045 + 0.010 * np.sin(2 * np.pi * 0.04 * T))  # FIX PASS 2 #7: was 0.028, under the -40 dB silence gate
L += air; R += np.roll(air, 700)

stereo = env(np.stack([L, R], 1), 0.8, 1.5)
save(ROOT / 'music.wav', stereo * 0.9)

# ---------------- effects -------------------------------------------------
# whoosh: bandpassed noise sweep, rides every hard cut
d = 0.38; x = rng.standard_normal(int(d * SR)); tt = t(d)
sweep = np.sin(2 * np.pi * (260 + 1200 * tt / d) * tt)
w = lowpass(x, 0.22) * 0.8 + sweep * 0.22
w *= np.hanning(len(w)) ** 0.5
save(ROOT / 'sfx' / 'whoosh.wav', env(w, 0.01, 0.10) * 0.7)

# stamp: the CASE CLOSED impact - 58 Hz thud + snap (a hair darker than gerald's)
d = 0.34; tt = t(d)
thud = np.sin(2 * np.pi * 58 * tt * (1 - 0.3 * tt / d)) * np.exp(-tt / 0.06)
snap = lowpass(rng.standard_normal(int(d * SR)), 0.4) * np.exp(-tt / 0.012) * 0.7
save(ROOT / 'sfx' / 'stamp.wav', env(thud + snap, 0.001, 0.05) * 0.9)

# step: a footfall on floorboards - lower and rounder than pavement
d = 0.11; tt = t(d)
st = lowpass(rng.standard_normal(int(d * SR)), 0.07) * np.exp(-tt / 0.032)
st += 0.4 * np.sin(2 * np.pi * 85 * tt) * np.exp(-tt / 0.03)
save(ROOT / 'sfx' / 'step.wav', env(st, 0.001, 0.02) * 0.8)

# meow: the running gag - a small synthetic mew, 600 -> 900 -> 500 Hz with vibrato
d = 0.55; tt = t(d)
f0 = 600 + 300 * np.exp(-((tt - 0.16) / 0.13) ** 2) - 220 * smoothstep_f(0.3, 0.55, tt)
phase = 2 * np.pi * np.cumsum(f0) / SR
vib = 1 + 0.03 * np.sin(2 * np.pi * 26 * tt)
mew = np.sin(phase * vib) + 0.35 * np.sin(2 * phase * vib) + 0.12 * np.sin(3 * phase * vib)
amp = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.7
breath = lowpass(rng.standard_normal(int(d * SR)), 0.35) * 0.06
save(ROOT / 'sfx' / 'meow.wav', env((mew * amp + breath * amp), 0.02, 0.12) * 0.8)

# shriek: the screams - a dissonant screech dyad, sharp attack, fast decay
d = 0.7; tt = t(d)
sh = (np.sin(2 * np.pi * 1244 * tt) + np.sin(2 * np.pi * 1318 * tt + 0.5)) * np.exp(-tt / 0.16)
sh *= 0.5 + 0.5 * np.sin(2 * np.pi * 11 * tt)
save(ROOT / 'sfx' / 'shriek.wav', env(sh, 0.004, 0.2) * 0.5)

# gas: the damp-to-gas reveal - a low steady hiss that swells then thins
d = 1.8; tt = t(d)
gas = lowpass(rng.standard_normal(int(d * SR)), 0.5)
gas = gas - lowpass(gas, 0.12)  # bandpass-ish
gas *= smoothstep_f(0.0, 0.5, tt) * (1 - smoothstep_f(1.1, 1.8, tt))
save(ROOT / 'sfx' / 'gas.wav', env(gas * 0.5, 0.05, 0.3) * 0.6)

# creak: the crib in the dark - slow descending board squeak (gerald's creak, slower)
d = 0.8; tt = t(d)
sq = lowpass(rng.standard_normal(int(d * SR)), 0.30)
sq *= (0.55 + 0.45 * np.sin(2 * np.pi * 7 * tt + 1.1))
sq *= np.exp(-((tt - 0.35) / 0.26) ** 2)
save(ROOT / 'sfx' / 'creak.wav', env(sq * 0.5, 0.04, 0.15))

# sting: under the end card - A3, C4, E4, slower and darker than gerald's C-major pluck
d = 2.2; n_s = int(d * SR); sting = np.zeros(n_s)
for k, (f0, st) in enumerate([(220.0, 0.0), (261.6, 0.22), (329.6, 0.44)]):
    tt2 = t(1.6); pl = (np.sin(2 * np.pi * f0 * tt2) + 0.4 * np.sin(2 * np.pi * 2 * f0 * tt2)
                        + 0.15 * np.sin(2 * np.pi * 3 * f0 * tt2)) * np.exp(-tt2 / 0.5)
    s0 = int(st * SR); e0 = min(s0 + len(pl), n_s)
    sting[s0:e0] += pl[: e0 - s0] * (0.5 - 0.08 * k)
save(ROOT / 'sfx' / 'sting.wav', env(sting, 0.002, 0.5) * 0.8)

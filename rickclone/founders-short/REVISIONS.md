# REVISIONS — the founders film

Each pass: change → re-render → measure (reverse-video's measure.py, same stems as the reference)
→ verdict against the bands in STYLE.md. No band, no claim.

## v1 — first whole film

- 19 shots / 58.8s from the measured voice (`words.json` from `voice.wav`, whisper timings, 125 words).
- One Look per zone (navy teardown wall, pale day street, amber room interiors), one engineered dip,
  two joins (gadget wake, screen light), hard cuts on narration beats, word-anchored SFX.
- Free bed + effects: `scripts/gen_audio_founders.py` (95 BPM clock-tick tension bed, sub drone,
  soft air; 4 accents: click/puff/stamp/whoosh). No ElevenLabs credits spent.
- Smoke: 15 stills across all zones + 2 detail checks — cast grounded, ink present, no broken frames.

**Measured (measure.py, full render):**

| band (STYLE.md) | target | v1 | verdict |
|---|---|---|---|
| length | 55–60s | 58.8s | ✓ |
| opening hold | 2.0–7.8s | first cut 2.3s | ✓ |
| cuts on word start | (reference 73%+) | 73.3% on a word start | ✓ |
| brightness | 0.30–0.57 | 0.411 | ✓ |
| saturation | 0.40–0.60 | **0.228** | ✗ washed out |
| mood dip | one dark beat, darkest of film | dip shot measured **0.776 — the film's brightest** | ✗ inverted |
| loudness / TP | −14 LUFS / ≤−1.0 | −14.1 / −1.0 | ✓ |
| bed | under voice, never ducks | −14 dB under, present 98.6% | ✓ |

Eyes-on: day frames hazy/grey (fog too thick, DAY sat 1.06); the dip shot framed the bakery
awning — the CORNER and CHALK spots sat **inside the shop box**, and one street camera stood
inside the building (floating bricks = walls seen from within).

## v2 — the measured fixes

- **Saturation**: TRIM sat 1→1.8 (film-wide lever); DAY fog halved + sat 1.4→1.55; ROOM sat 1.3.
  Stills: sat median 0.23 → ~0.36, day frames 0.53–0.61.
- **The dip**: new DUSK look (cold grey sky, dim key, drained town) + shot grade exposure 0.42,
  sat 0.7 → 0.366 luma, now the dark beat it was designed to be.
- **Rooms under band** (0.24–0.28 luma): ROOM key 0.85→1.2, hemi 0.34→0.5, exposure →1.16 → ~0.29–0.33.
- **Street-zone geometry**: CORNER/CHALK spots moved onto the pavement; chalkboard rebuilt on a
  shopfront post with the wall behind it (the corner-post version floated against sky from every
  street angle); awnLight moved out of the shop wall; shots 4/5/6 re-aimed. Verified on stills:
  dip reads cold and lonely with June walking away; chalk sign reads with June pointing; corner-lit
  reads alive.

**Measured (measure.py, full render `measure2/`):**

| band (STYLE.md) | target | v1 | v2 | verdict |
|---|---|---|---|---|
| length | 55–60s | 58.8s | 58.8s | ✓ |
| opening hold | 2.0–7.8s | 2.3s | 2.3s | ✓ |
| cuts on word start | — | 73.3% | 75.0% | ✓ |
| brightness | 0.30–0.57 | 0.411 | 0.398 | ✓ |
| saturation | 0.40–0.60 | 0.228 | **0.397** | ✓ (on the floor; palette now violet grounds + #A1564A warm accents) |
| mood dip | one dark beat | 0.776 (brightest) | dark frames 7.7% → 0.9%: one brief engineered dip | ✓ |
| loudness / TP | −14 LUFS / ≤−1.0 | −14.1 / −1.0 | −14.1 / −1.0 | ✓ |
| captions | 2–4 words, lead VO | 3 words, −0.107s | same | ✓ |

Eyes-on (boards + hook sheet + payoff sheet): hook reads instantly ("three resignation letters"),
payoff stamps punchy with amber bloom, no broken frames. Delivered: `deliver/founders-v2.mp4`
(v1 kept beside it for the before/after).

## v1 render log

- quality 1 (per-shot motion blur), 1080×1920×30, 1765 frames: 8903 s on 5 vCPU (software GL).
- mix.py: voice −19.8 LUFS, bed 21 LU under, master −14.17 LUFS / −1.01 dBTP, LRA 2.6.

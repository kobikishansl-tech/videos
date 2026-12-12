# TEARDOWN — Ricks Clips 3000, three reference Shorts (for founders-short)

**Sources (met- adata + our committed channel measurements):**
- `fRiuArwaa5E` "The Spike Effect" — 60s, 567k views, 9.2k likes
- `uvpU0esVoKc` "The Strangest Tree of World War I" — 67s, 238k views, 3.2k likes
- `NpRAk-5VKlo` "Why Astronauts Can't Flush in Space" — 61s, 1.14M views, 14.3k likes

**Measurement status (honest):** YouTube + all mirror routes returned 403/bot-block from this
sandbox, so `measure.py` could not run on the reference files themselves. Every number below is
tagged: **(storyboard-measured)** = our committed 137-film / 11,380-cell channel measurement
(`research/ricks-clips-3000/`), **(metadata)** = this fetch's `video.info.json`,
**(inferred)** = inference. `NpRAk-5VKlo` is in our storyboard DB: 64 cells / 61.0s.

## 1. Story shape (storyboard-measured, era-2 explainers, n=27)

- **Length:** 60–67s. **Views/film:** 21–28 (median view 1.0–2.2s); visible-shot floor 12–13.
- **Opening:** composed wide hold **2.0–7.8s**, subject near center (subj_x 0.43–0.55).
- **Front-loaded montage:** dense cuts (≤3s views) in the first ~40%; long holds (8–20s) in the
  story core; relaxed cutting + acceleration in the final third (4 events in last 12s).
- **One engineered mood-dip** per film (measured example: shot at luma 0.22 near the midpoint).
- **Hard-cut grammar** — no dissolves. Cuts on narration beats.

## 2. Picture (storyboard-measured)

- Luma per shot **0.30–0.57** (p50 0.45); darkness is shot-local mood, never the film; every
  second has a lit frame. ≤1–2 engineered dips.
- Ink fraction ≤0.05 typical. Saturation **0.40–0.60**, locked per film.
- **Palette family:** dark violet/navy/brown-black grounds + warm accents; blue in 8/8 posters.
- Visible change **every 1s** (in-shot diff ≥ ~0.07): camera dolly/orbit/punch-in + character
  motion; no locked-off holds, no readable pan signature.

## 3. World (storyboard-measured, OBS)

- Full-geometry foreground + midground, simplified far layer; portrait-first staging (1080×1920).
- Toon-shaded cast, 2.5–3 head-units, oversized round heads, eye-dominant faces; oversized props.
- 2–3 setting families per film (interior-room / outdoor-natural / street / vehicle-deck).

## 4. Captions (inferred from frames + channel format)

- Word-group captions (~2–4 words), large bold sans, high contrast, low-center placement, timed
  to VO. **(inferred — full-res text crops unavailable this run)**

## 5. Sound (metadata + inferred; audio models could not run on blocked files)

- Continuous VO narrator; ~150–170 wpm typical for the format **(inferred)**.
- Music bed under VO + SFX accents at cuts **(inferred from format)**.

## 6. The five things that define the style

1. **Rhythm:** hard cut or visible camera/character change every 1–3s; opening hold ≤7s; montage front-loaded.
2. **Bright-but-moody grade:** luma 0.30–0.57, sat 0.40–0.60, one engineered dark dip.
3. **Toon 3D explainer world:** oversized heads, real geometry near, gradient far, portrait staging.
4. **One-question hooks:** the title/first line poses a concrete curiosity gap ("Why can't astronauts flush?").
5. **Payoff architecture:** setup → escalation → mood-dip → hard-cut payoff/CTA in the last 12s.

## 7. What the kit cannot match (said plainly)

The kit's cast are flat 2D-rigged cartoon characters standing in painted 3D sets. The reference
cast are toon-shaded 3D cartoon characters. The film can match on pace, grade, captions, sound
and story shape and still differ in cast rendering. Mitigation: lean on the kit's ink+grade
passes and silhouette-forward staging.

# reference_patterns.md — cross-film patterns of the 6 references (all MEASURED)

Sources: `research/ricks-clips-3000/` (59-shot DB, 137-film metric table, cut tables,
palettes, 1 fps filmstrips). Full per-film data in `teardown/ref1.md` … `ref6.md`.

## P1. Cut rhythm — front-loaded, hard-only
- Era-2 refs carry **11–13 visible shots per 60 s** (floor; 1 fps sampling hides sub-second views).
- Opening hold **2.0–7.8 s** (ref1 2.0, ref3 2.0, ref4 3.9, ref2 7.8), then cut density peaks in
  the first 40 % (ref1: 8 cuts in first 21 s) and relaxes in the last third.
- Median shot 1.8–4.8 s; every ref has 1–2 long holds (8–24 s) where the story core plays
  (ref1 23.6 s, ref3 17.7 s, ref6 20 s).
- Transitions: **all hard cuts / whip-pans** in era-2; dissolves appear only in the era-1 control (ref5).
- Punctuation cuts of ~2 s are used as beats between long holds (ref2 shots 2/7/12).

## P2. Luma discipline
- Per-shot luma mean band **0.30–0.57**; dark_frames_frac 0.0 everywhere (no near-black stills
  in bright films).
- **Engineered mood dips**: each ref has 1–2 shots at luma 0.22–0.30 placed at act boundaries
  (ref4 shot 5 luma 0.22 at 51 %; ref1 shot 11 luma 0.28 at the close; ref2 shot 3 luma 0.30).
- Ref6 proves a whole film can live in the dark band (luma_p50 0.245) when subject-driven.

## P3. Saturation — one locked grade per film
- sat_mean range across refs 0.37–0.62, each film internally tight (sat_p90 within ~0.15 of mean).
- Palettes are warm-brown (ref1, ref4), cool-indigo (ref3), green-blue (ref2), near-black (ref6).
- One grade preset for the whole film; variety lives BETWEEN films, not within.

## P4. Composition
- subject_x median **0.43–0.55** (dead-center discipline), p10–p90 ≈ 0.33–0.68.
- Bright scenes: top luma ≥ bottom (sky/ceiling above); ref1/ref5 break top/bot for night decks.
- Characters read at medium/wide distances; 1–3 characters per frame; props oversized (cartoon scale).

## P5. Motion — change every second, no scroll-pans
- 53/54 era-2 shots show visible change between consecutive 1 s cells (mean diff 0.07–0.36).
- No global translation signature → in-shot motion is character/prop animation + dolly/orbit/
  punch-in camera, **not** linear pans. Whips happen AS cuts.

## P6. Ink fraction
- Era-2 ink_frac (pixels < 0.10 luma) ≈ **0.02–0.09** typical; up to 0.24–0.32 only in engineered
  dark beats. Text-heavy frames break the look (era-2 leans on narration, not dense captions).

## P7. What we must beat (the channel's weaknesses, ours to exploit)
1. **Hook speed**: fastest measured opener is 2 beats by ~2 s. We commit to a readable hook
   (image + meaning) by **≤1.5 s**.
2. **Payoff placement**: refs scatter payoffs; several end on mood, not a joke. We commit to a
   running gag with **payoff in the last 5 s** plus a loop-capable final frame.
3. **Signature camera**: refs show no measurable long-take choreography (their "long holds" are
   one static staging with idle animation). We build a **long continuous move through 3 locations**,
   a **POV shot**, and an **ECU on the hero prop** — measurable structure they don't ship.
4. **Audio**: refs' audio was never measurable (storyboards). We ship measured −14 LUFS /
   ≤ −1 dBTP mix with cut-synced SFX anyway.

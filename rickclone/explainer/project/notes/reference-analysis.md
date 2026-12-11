# Reference analysis — every claim carries a number and a source

## 0. Provenance (read this first)

- The brief's `./refs/Ref-1.mp4 … Ref-6.mp4` files **do not exist in this workspace** (searched:
  only `.git/refs` matches). Direct downloads of the reference channel are blocked (HTTP 403).
- Reference base used instead: our own Phase 1–4 teardown corpus `research/ricks-clips-3000/`
  (137 films, 11,313 storyboard cells, 59-shot DB). Per-ref data below cites exact files:
  `data/cut_tables.json`, `data/timeline_metrics.csv`, `data/era2_facts.csv`,
  `reports/03_visual_measurements.md`, `reports/10_visual_spec.md`,
  `rickclone/matchbeat/teardown/ref1..6.md`, and new still measurements in
  `rickclone/matchbeat/qa/ref_still_measurements.json` produced by
  `rickclone/matchbeat/tools/measure_ref_stills.py` (OpenCV/numpy, this session).
- Still-measurement sample: 4 vertical storyboard boards × 6 cells = 24 cells;
  16 cells pass caption plausibility filters; 21 head detections. Boards:
  Mz72MuPgnGY, QlDPMzGmYac, TRUkQ1wbV2E, VS1Z_Q-Klt8 (RVnC1DSfK30 is an 8×10 filmstrip —
  cells too small for caption measurement; PL-Yro2meY4 = "Ref-6" has no imagery at all).
- Container facts in the brief (576×1024, 30 fps, −16.8…−17.0 dB mean loudness) are **user-supplied,
  unverifiable here** — no media files. Everything else below is measured.

## 1. Shot lists and change-event rate

Hard-cut timestamps per ref (`data/cut_tables.json`, detected on ~1 fps cell diffs):

| ref | duration | cuts | cuts/60 s | first cut (s) | shot median (s) | quiet stretch |
|---|---|---|---|---|---|---|
| Mz72MuPgnGY (ref1, ship galley) | 65 s | 13 | 12.0 | 0.98 | 1.79 | 20.7→42.4 s (one 23.6 s hold) |
| QlDPMzGmYac (ref2, roller coaster) | 63 s | 13 | 12.4 | 5.82 | 4.55 | none — even spread ~1/4.4 s |
| VS1Z_Q-Klt8 (ref3, ancient jar) | 65 s | 13 | 12.0 | 0.98 | 3.58 | 33.5→46.3 s |
| TRUkQ1wbV2E (ref4, mine salting) | 61 s | 13 | 12.8 | 2.90 | 4.76 | — |
| RVnC1DSfK30 (ref5, era-1 control) | 11 s | 9 | — | 0.88 | — | no camera language |

Change-event rate (cuts + in-shot events):
- Sampled at 1 fps: **9–13 events / 60 s ≈ one visual change every 4.4–4.6 s on average**
  (`reports/03_visual_measurements.md` scene-change tables).
- Technical inference in the same report: at full fps the 13 sampled events decompose into
  **~20–27 view changes per film** (era-2 rulebook 21–28) → **one change every ~2.3–3.0 s**.
- Hook montage is much denser: ref1 opens with **8 cuts in the first 21 s** (teardown/ref1.md),
  ref4 shots 1–4 run 5–6 s each before slowing (teardown/ref4.md).
- In-shot change energy (fraction of 1 s cells with internal change, shot tables in
  `teardown/ref*.md`): 0.12–0.36 — i.e. even "held" shots change internally about every 3–8 s
  (prop pops, character swaps, push-ins at **2.6–14.5 %/s**, report 03).
- Calibration note: the brief's "change every 1.0 s" gate is **stricter than the references**;
  refs average 2.3–4.6 s between events, with sub-3 s spacing only in hooks/finale
  (ref1: 9 cuts in the final 22 s).

## 2. Caption style (measured from stills, this session)

From `qa/ref_still_measurements.json` (16 caption cells across 4 boards, cell ≈ 1/6 of a
576×1024-frame board):

| property | measured | our explainer-m1-v2 | delta |
|---|---|---|---|
| band top (y0 of frame H) | median **0.690**, p10–p90 0.559–0.781 | 0.68 (y=0.68 in `src/films/gerald/index.ts`) | match (within band) |
| caption block height | median **0.075 × H** (p10–p90 ≈ 0.03–0.15) | 84 px font ≈ 0.044 × 1920 | refs ≈ 1.7× larger — v2 undersized |
| fill | white lum > 0.80 in all 16 cells | white #fff | match |
| outline | dark ring (lum < 0.60) 2-px dilation = **0.16 × glyph white px** (p10–p90 0.07–0.46) | 8 px stroke at 84 px font (ratio ≈ 0.19) | match |
| words per frame | 1 cluster in 4/16 cells; 2–3 in 9/16; 4–6 in 3/16 (3 %W gap clustering) | phrase chunks of 2–4 words | refs lean single/short |
| active-word yellow | not measurable from stills (single frames) — brief asserts it | implemented (#ffd23f) | — |

Caption word cadence: brief claims 0.25–0.5 s/word (user-supplied); our words.json timings give
0.25–0.45 s/word — consistent.

## 3. Camera language

- No fully static shot: in-shot motion measured as push-ins of **2.6–14.5 %/s**
  (`reports/03_visual_measurements.md`); storyboard sampling cannot refute the
  "camera never still" rule at its 1.6 px detection floor (same report).
- Transitions: all 10–13 measured transitions in refs 1–4 are **hard cuts or whips with large
  frame diffs (21–101 diff units)**; **zero dissolves** (teardown/ref3.md, ref1.md shot tables).
  Largest single transition in the DB: 101.3, the ref4 payoff whip (teardown/ref4.md).
- Motion-energy caveat: our phase-correlation metric reads ~0 for continuous moves on these
  1 fps cells; use mean-diff (0.07–0.36 band) instead (matchbeat lesson, `qa/ref_still_measurements.json` run log).
- Our v2: 6 shots, hard cuts at 2.98/4.0/8.0 s + 4-frame whip smears, push-in hook, no static
  shot longer than 1.6 s (film.ts W timeline).

## 4. Look and palette

Full-film metrics (`data/timeline_metrics.csv`, 1 fps cells):

| ref | luma p50 | luma p10 | sat mean | sat p90 | ink frac |
|---|---|---|---|---|---|
| Mz72MuPgnGY | 0.362 | 0.248 | 0.616 | 0.774 | 0.089 |
| QlDPMzGmYac | 0.458 | 0.274 | 0.434 | 0.573 | 0.020 |
| VS1Z_Q-Klt8 | 0.419 | 0.315 | 0.370 | 0.525 | 0.017 |
| TRUkQ1wbV2E | 0.395 | 0.275 | 0.505 | 0.659 | 0.059 |
| RVnC1DSfK30 | 0.175 | 0.135 | 0.622 | 0.714 | 0.605 (era-1 page look) |

- Era-2 band: luma p50 0.30–0.57, engineered dips to 0.22–0.30 (ref4 shot 5: luma 0.22,
  a deliberate lights-down beat at the 51 % mark, 2.9 s, teardown/ref4.md); dark frames
  (mean luma < 0.10) ≈ 0 — every film keeps a lit frame nearly every second (report 03).
- Saturation 0.37–0.62; complementary-palette evidence: poster k-means pairs like
  #20243a/#5c6ab4 (indigo/blue, ref3), #1a070a/#cfa871 (dark red/gold, ref1),
  #352316/#a77a51 (brown/tan, ref4) — `palette.csv` + teardown palettes.
- Lighting rule: top luma exceeds bottom by ~0.1–0.15 in day scenes
  (e.g. ref1 shot 3: top 0.604 / bot 0.261 — a low-key interior exception).
- Our v2 measured: luma_p50 0.380, sat_mean 0.593 (after 0.82 sat trim at encode) — inside bands.

## 5. Character spec (stills + visual spec)

- Head:body ratio measured on 21 head detections: **median 0.46, p10–p90 0.45–0.56**
  (head height / body height; head ≈ half the figure) — `qa/ref_still_measurements.json`.
  This matches "2.5–3 head-units tall" in `reports/10_visual_spec.md` (1/0.46 ≈ 2.2–2.4 visible
  head-units at cell resolution).
- Head size on screen: median 36 px head height in a ~360 px-tall cell ≈ **10 % of frame H**
  (≈ 190 px at 1920 H) when the character is in medium shot.
- Face: eye-dominant, small blush/brow details, expressive mouth (visual_spec §1);
  4 pose states (idle-wobble, walk, act, react); 8 fps pose quantization acceptable (same file).
- Construction: white round head, thin dark limbs, bold constant outline, costume by role,
  soft contact shadow into the 3D set (visual_spec §1; brief §1.5). Outline px at 1080 width
  was measured in our own kit: 8 px stroke ≈ 0.74 % of width (v2 caption; character outline 6 px).
- Our v2: Gerald 2.6 head-units, 4 mouth viseme states from phoneme classes, blinks at
  1.35/3.9/5.9/8.6/10.35 s (film.ts BLINKS).

## 6. Story structure and twist timestamps

- Opening hook: refs 1/3/5 cut by t=0.88–0.98 s; ref4 at 2.90 s; ref2 holds an opening wide
  5.82 s (cut tables above). The brief's "first 1–2 s is a striking close-up" holds for 3 of 5
  measurable refs.
- Story core / twist placement (shot tables):
  - ref1: story core is ONE 23.6 s hold at 20.7–44.3 s = **32–68 % mark**, then 9 cuts in the
    final 22 s (teardown/ref1.md).
  - ref3: one 17.7 s core shot at 32.5–50.2 s = **50–77 % mark** (teardown/ref3.md).
  - ref4: lights-down beat at the **51 % mark**, reveal act after, payoff whip in shot 11
    (teardown/ref4.md).
  - ⇒ twist/punchline consistently lands at **~50–70 % of runtime**, followed by acceleration
    (4 events in the last 12 s, report 03).
- Our v2 (12 s): hook face at frame 0–15, twist ("the piano filed a complaint") at 9.38 s
  = 78 %, stamp payoff 10.15 s = 85 %, loop end-card — acceleration pattern matched, twist
  slightly later than the 50–70 % band (12 s film, structural proportion differs from 60 s refs).

## 7. Audio

- **Not measurable**: no reference media exists in the workspace; the corpus is frames-only.
  Brief-asserted numbers (user-supplied, marked unverified): mean loudness −16.8…−17.0 dB,
  peaks −1.9…−2.6 dB, "SFX events frequent".
- Design rule adopted instead (from the brief + our delivery standard): voice up front
  (HP 80 Hz, 3:1 compression), ambience bed ≈ −28 dB, SFX on every cut/impact, music −22 dB
  ducked under voice, integrate **−14 LUFS, TP ≤ −1 dBTP**, no silence gap > 0.15 s.
- Our v2 measured: **−14.17 LUFS, −1.15 dBTP, longest silence 0.00 s at −50 dB threshold**
  (`out/qa_report.md`, ffprobe/loudnorm JSON appended there).

## 8. Biggest measured deltas → fixes (cross-reference change-log.md)

1. Caption block size: refs 0.075×H vs v2 0.044×H (section 2) — v2 captions ~40 % smaller than
   reference median. Not a brief gate; logged as the main remaining style delta (v3 candidate,
   requires re-render).
2. Words per caption: refs majority 1–3 clusters; v2 uses 2–4-word phrase chunks (allowed by
   brief "break phrases by meaning only if you switch to multi-word chunks").
3. Twist position: v2 78 % vs refs 50–70 % (section 6) — acceptable for a 12 s form, watch on
   60 s films.

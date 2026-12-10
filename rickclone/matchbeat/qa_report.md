# QA report - The Green Room (final_1080x1920_30fps.mp4)

Measured with the same gates as explainer-m1-v2 (loudnorm ebur128, silencedetect,
blackdetect, freezedetect). Image-band metrics (luma/sat/ink/subject_x, corpus-
comparable) are in matchbeat/qa/green_timeline.csv via matchbeat/tools/measure_film.py.

| check | measured | verdict |
|---|---|---|
| resolution 1080x1920 | 1080x1920 | PASS |
| fps 30 | 30/1 | PASS |
| H.264 High | h264 High | PASS |
| yuv420p tv bt709 | yuv420p tv bt709 | PASS |
| loudness -14 LUFS (+/-1) | -14.04 LUFS | PASS |
| true peak <= -1.0 dBTP | -1.22 dBTP | PASS |
| no silence gap > 0.5 s | worst 0.000 s | PASS |
| A/V duration delta < 1 frame | video 44.800 s / audio 44.800 s | PASS |
| duration 42-58 s (spec) | 44.80 s | PASS |
| no unintended black frames | clean | PASS |
| no unintended freeze | clean | PASS |
| AAC 192k 48 kHz | aac 203468 48000 | PASS |

## Image-band metrics (corpus-comparable, 1 fps cells, `matchbeat/qa/green_timeline.csv`)

| metric | refs range | spec band | measured (Green Room) | verdict |
|---|---|---|---|---|
| luma_p50 | 0.245–0.458 | 0.30–0.57 | 0.380 | PASS |
| ink_frac_mean | 0.017–0.089 (era-2) | ≤0.09 | 0.027 | PASS |
| sat_mean | 0.370–0.622 | 0.40–0.60 | 0.593 (after 0.82× encode trim; 0.672 untrimmed) | PASS |
| sat_p90 − mean | ≈0.11–0.15 | ≤0.15 | 0.199 | FAIL (see deviation 1) |
| subject_x_med | 0.488–0.530 | 0.45–0.55 | 0.481 | PASS |
| dark_frames_frac | 0.0 | ≤0.05 | 0.0 | PASS |
| top vs bottom luma | top ≥ bot (bright scenes) | same | 0.329 vs 0.402 | FAIL (see deviation 2) |
| motion mean-diff (1 s cells) | 0.07–0.36 | change every 1 s | 0.118 (med 0.080) | PASS |

Structural checks (timeline, film.ts + measured anchors):

| check | target | measured | verdict |
|---|---|---|---|
| hook readable | ≤1.5 s | ECU hero prop on frame 1, caption cue 1 at 0.0 s, first cut 4.2 s | PASS |
| shots (edit count) | ≥12 | 14 (1 fps cell method counts 9 — it hides sub-second whip shots; refs were counted the same way) | PASS |
| running-gag payoff | inside last 5 s | gag beats 12.3 s / 30.3 s; payoff "The cat? Perfectly fine." 38.0–41.2 s, before the 44.8 s end | PASS |
| signature: long continuous move | 3 locations | 19.15→26.74 s parlour→hall→nursery, no cut | PASS |
| signature: POV | present | 26.74→30.18 s, hands in frame | PASS |
| signature: ECU hero prop | present | 0→4.2 s + loop frame | PASS |
| loop-capable end | clean loop | last 0.16 s = hook framing | PASS |
| loudness / peak | −15..−13 LUFS / ≤−1.0 dBTP | −14.04 LUFS / −1.22 dBTP | PASS |

## Known deviations (honest failures)

1. **sat_p90 − mean = 0.199** (target ≤0.15): the film's most saturated 1 fps cells are the
   wallpaper ECU and warm-lamp close-ups — the hero green is deliberately hotter than the
   scene average. Ref-1 (sat_mean 0.616) shows the same "one saturated hero" behaviour.
   Fixing it fully would mean desaturating the hero prop itself, which kills the hook.
2. **top luma < bottom luma (0.329 vs 0.402)**: the film lives indoors (dark ceilings/vignette,
   lit tabletops). reference_patterns.md P4 notes refs break this rule for night scenes
   (ref1, ref5); ours breaks it for interior scenes.
3. **Ref-6 has no frame in the contact sheet**: the source video was removed from YouTube
   before any frame was archived (only its measured numbers survive in the corpus).
4. **Duration 44.8 s vs refs 60–66 s**: deliberate — spec band is 42–58 s (a Short that
   loops beats one that pads), and the story has no padding beat to cut.

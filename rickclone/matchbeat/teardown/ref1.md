# Teardown - ref1 - Why Sailors Carried Storm Oil
- **Video id**: `Mz72MuPgnGY`  
- **Views**: 16,949,123 views  
- **Measured facts (era2_facts)**: duration 65 s, 13 shots, shot median 1.79 s  
- **Full-film metrics (timeline_metrics, 1 fps storyboard cells)**:
  - duration: `60.0`
  - cells: `67`
  - luma_p50: `0.362`
  - luma_p90: `0.542`
  - luma_p10: `0.248`
  - ink_frac_mean: `0.089`
  - sat_mean: `0.616`
  - sat_p90: `0.774`
  - cuts: `12`
  - shots: `13`
  - shot_med_s: `1.79`
  - shot_p90_s: `10.75`
  - motion_frac: `0.017`
  - motion_med_px: `1.0`
  - subject_x_med: `0.495`
  - top_luma_mean: `0.336`
  - bot_luma_mean: `0.34`
  - dark_frames_frac: `0.0`
- **Poster palette (k-means k=5)**: `#1a070a` 37%, `#33281f` 18%, `#474754` 17%, `#cfa871` 15%, `#550310` 13%
- **Scene-cut timestamps (s)**: [0.98, 1.97, 3.94, 10.83, 11.82, 16.74, 18.71, 19.7, 20.68, 42.35, 49.24, 52.2, 65.0]

## Shot-by-shot (measured)

*dur and in-shot change measured on ~1 fps grid; boundary error +/-0.5 s.*

| # | t_start-t_end (s) | dur* | luma | sat | subj_x | top/bot luma | trans (kind, diff) | in-shot change* |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.00-1.98 | 2.0 | 0.468 | 0.581 | 0.492 | 0.401/0.357 | - | 0.2847 |
| 1 | 0.98-2.97 | 2.0 | 0.464 | 0.614 | 0.501 | 0.429/0.489 | hard/whip (large), 66.6 | 0.3581 |
| 2 | 1.97-5.92 | 4.0 | 0.454 | 0.549 | 0.514 | 0.408/0.469 | hard/whip (large), 86.1 | 0.263 |
| 3 | 4.92-11.83 | 6.9 | 0.470 | 0.505 | 0.482 | 0.604/0.261 | hard/whip (large), 34.5 | 0.1819 |
| 4 | 10.83-13.80 | 3.0 | 0.458 | 0.496 | 0.540 | 0.377/0.347 | hard/whip (large), 59.7 | 0.2684 |
| 5 | 12.80-17.74 | 4.9 | 0.462 | 0.508 | 0.517 | 0.354/0.360 | hard/whip (large), 56.5 | 0.1679 |
| 6 | 16.74-19.71 | 3.0 | 0.456 | 0.543 | 0.558 | 0.449/0.399 | hard/whip (large), 68.2 | 0.246 |
| 7 | 18.71-21.68 | 3.0 | 0.442 | 0.500 | 0.518 | 0.417/0.397 | hard/whip (large), 73.0 | 0.3549 |
| 8 | 20.68-44.33 | 23.6 | 0.331 | 0.630 | 0.491 | 0.213/0.322 | hard/whip (large), 80.4 | 0.1631 |
| 9 | 43.33-50.24 | 6.9 | 0.478 | 0.584 | 0.457 | 0.517/0.250 | hard/whip (large), 48.3 | 0.1699 |
| 10 | 49.24-54.18 | 4.9 | 0.585 | 0.664 | 0.564 | 0.518/0.571 | hard/whip (large), 71.8 | 0.2269 |
| 11 | 53.18-66.00 | 12.8 | 0.276 | 0.756 | 0.504 | 0.191/0.303 | hard/whip, 21.2 | 0.1225 |

## Read

Ship galley comedy. The most saturated representative (sat_mean 0.62). Contains the longest era-2 hold measured anywhere in the corpus: shot 8 runs 20.7-44.3 s (23.6 s) - the story core is ONE continuous dim scene, then cutting density snaps back (9 cuts in the final 22 s). Opens on a 2-beat: wide deck + pirate at t=1 s, third cut by t=3 s - the hook montage is fastest of all six refs (8 cuts in first 21 s).

## What this film teaches us (craft only)

Ship galley comedy. The most saturated representative (sat_mean 0.62). Contains the longest era-2 hold measured anywhere in the corpus: shot 8 runs 20.7-44.3 s (23.6 s) - the story core is ONE continuous dim scene, then cutting density snaps back (9 cuts in the final 22 s). Opens on a 2-beat: wide deck + pirate at t=1 s, third cut by t=3 s - the hook montage is fastest of all six refs (8 cuts in first 21 s).

## Non-copyable elements (ethics rule)

Characters, names, story, jokes, narration text, music and channel identity are NOT copied.
We extract only the measured craft: cut rhythm, palette logic, lighting bands, staging ratios,
motion discipline. Our new film uses 100% original characters/props/script generated in our own
pipeline.

## Evidence

- `research/ricks-clips-3000/data/shots_db.json` (per-shot metrics; timestamps are storyboard-grid, +/-0.5 s)
- `research/ricks-clips-3000/data/timeline_metrics.csv`, `era2_facts.csv`, `cut_tables.json`, `palette.csv`
- `research/ricks-clips-3000/evidence/sheets/` (filmstrip + per-shot grids)
- YouTube download from this environment was blocked (HTTP 403 / bot-check, logged in RESOURCES_USED.md);
  all numbers here come from the previously captured storyboard corpus, not from fresh video.

# Teardown - ref4 - How Mine Salting Worked
- **Video id**: `TRUkQ1wbV2E`  
- **Views**: 7,227,985 views  
- **Measured facts (era2_facts)**: duration 61 s, 12 shots, shot median 4.76 s  
- **Full-film metrics (timeline_metrics, 1 fps storyboard cells)**:
  - duration: `60.0`
  - cells: `63`
  - luma_p50: `0.395`
  - luma_p90: `0.533`
  - luma_p10: `0.275`
  - ink_frac_mean: `0.059`
  - sat_mean: `0.505`
  - sat_p90: `0.659`
  - cuts: `11`
  - shots: `12`
  - shot_med_s: `4.76`
  - shot_p90_s: `9.33`
  - motion_frac: `0.034`
  - motion_med_px: `1.0`
  - subject_x_med: `0.53`
  - top_luma_mean: `0.349`
  - bot_luma_mean: `0.328`
  - dark_frames_frac: `0.0`
- **Poster palette (k-means k=5)**: `#352316` 38%, `#1d110a` 29%, `#5f412e` 15%, `#a77a51` 11%, `#d5c1ab` 7%
- **Scene-cut timestamps (s)**: [2.9, 10.65, 16.46, 21.3, 30.98, 32.92, 39.7, 44.54, 45.51, 50.35, 52.29, 53.25, 55.19]

## Shot-by-shot (measured)

*dur and in-shot change measured on ~1 fps grid; boundary error +/-0.5 s.*

| # | t_start-t_end (s) | dur* | luma | sat | subj_x | top/bot luma | trans (kind, diff) | in-shot change* |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.00-3.90 | 3.9 | 0.302 | 0.507 | 0.536 | 0.281/0.268 | - | 0.1812 |
| 1 | 2.90-11.65 | 8.8 | 0.388 | 0.548 | 0.541 | 0.362/0.251 | hard/whip (large), 50.4 | 0.1276 |
| 2 | 10.65-17.46 | 6.8 | 0.516 | 0.431 | 0.562 | 0.547/0.378 | hard/whip (large), 57.3 | 0.1786 |
| 3 | 16.46-22.30 | 5.8 | 0.462 | 0.383 | 0.543 | 0.487/0.336 | hard/whip (large), 67.1 | 0.1756 |
| 4 | 21.30-31.98 | 10.7 | 0.395 | 0.420 | 0.529 | 0.360/0.397 | hard/whip (large), 60.9 | 0.1756 |
| 5 | 30.98-33.92 | 2.9 | 0.219 | 0.676 | 0.505 | 0.183/0.251 | hard/whip (large), 52.1 | 0.1777 |
| 6 | 32.92-41.67 | 8.8 | 0.400 | 0.533 | 0.619 | 0.361/0.360 | hard/whip (large), 67.6 | 0.1336 |
| 7 | 40.67-45.54 | 4.9 | 0.350 | 0.535 | 0.554 | 0.302/0.338 | hard/whip, 21.7 | 0.1495 |
| 8 | 44.54-47.48 | 2.9 | 0.405 | 0.473 | 0.586 | 0.375/0.410 | hard/whip (large), 56.1 | 0.2072 |
| 9 | 46.48-52.32 | 5.8 | 0.323 | 0.542 | 0.525 | 0.238/0.286 | hard/whip (large), 39.0 | 0.1789 |
| 10 | 51.32-54.25 | 2.9 | 0.342 | 0.482 | 0.525 | 0.260/0.327 | hard/whip (large), 47.0 | 0.3085 |
| 11 | 53.25-56.19 | 2.9 | 0.488 | 0.526 | 0.450 | 0.408/0.412 | hard/whip (large), 101.3 | 0.2 |
| 12 | 55.19-61.03 | 5.8 | 0.356 | 0.682 | 0.451 | 0.235/0.276 | hard/whip (large), 48.9 | 0.1251 |

## Read

Western/mine adventure. Tightest early cutting (shots 1-4 at 5-6 s each) then the darkest measured shot in all representatives: shot 5, luma 0.22, ink 0.32 - a deliberate 'lights-down' beat at the 51% mark, 2.9 s long, right before the reveal act. Shot 11 carries the largest single transition diff in the database (101.3) - the payoff whip.

## What this film teaches us (craft only)

Western/mine adventure. Tightest early cutting (shots 1-4 at 5-6 s each) then the darkest measured shot in all representatives: shot 5, luma 0.22, ink 0.32 - a deliberate 'lights-down' beat at the 51% mark, 2.9 s long, right before the reveal act. Shot 11 carries the largest single transition diff in the database (101.3) - the payoff whip.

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

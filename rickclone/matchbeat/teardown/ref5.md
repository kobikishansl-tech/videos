# Teardown - ref5 - The Sword of Lies (era-1 control)
- **Video id**: `RVnC1DSfK30`  
- **Views**: 9,600,000 views (video since removed)  
- **Measured facts (era2_facts)**: duration ? s, ? shots, shot median ? s  
- **Full-film metrics (timeline_metrics, 1 fps storyboard cells)**:
  - duration: `60.0`
  - cells: `100`
  - luma_p50: `0.175`
  - luma_p90: `0.23`
  - luma_p10: `0.135`
  - ink_frac_mean: `0.605`
  - sat_mean: `0.622`
  - sat_p90: `0.714`
  - cuts: `6`
  - shots: `7`
  - shot_med_s: `7.2`
  - shot_p90_s: `14.28`
  - motion_frac: `0.0`
  - motion_med_px: `0.0`
  - subject_x_med: `0.496`
  - top_luma_mean: `0.15`
  - bot_luma_mean: `0.173`
  - dark_frames_frac: `0.0`
- **Poster palette (k-means k=5)**: `#3a3f49` 44%, `#190c0c` 27%, `#afc4ee` 17%, `#a82b1d` 6%, `#53221f` 6%
- **Scene-cut timestamps (s)**: [0.88, 0.99, 1.1, 2.2, 3.52, 3.74, 4.29, 5.61, 8.69]

## Shot-by-shot (measured)

*dur and in-shot change measured on ~1 fps grid; boundary error +/-0.5 s.*

| # | t_start-t_end (s) | dur* | luma | sat | subj_x | top/bot luma | trans (kind, diff) | in-shot change* |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.00-1.88 | 1.9 | 0.223 | 0.557 | 0.486 | 0.316/0.214 | - | 0.0204 |
| 1 | 0.88-1.99 | 1.1 | 0.203 | 0.596 | 0.483 | 0.243/0.201 | soft (dissolve/evolution), 9.8 | 0.0545 |
| 2 | 0.99-2.10 | 1.1 | 0.204 | 0.570 | 0.485 | 0.306/0.161 | hard/whip, 13.2 | 0.042 |
| 3 | 1.10-3.20 | 2.1 | 0.171 | 0.612 | 0.485 | 0.181/0.144 | soft (dissolve/evolution), 9.3 | 0.0342 |
| 4 | 2.20-4.52 | 2.3 | 0.220 | 0.606 | 0.492 | 0.129/0.184 | hard/whip, 21.2 | 0.0243 |
| 5 | 3.52-4.74 | 1.2 | 0.254 | 0.572 | 0.501 | 0.261/0.212 | hard/whip, 15.3 | 0.0308 |
| 6 | 3.74-5.29 | 1.5 | 0.247 | 0.541 | 0.491 | 0.283/0.177 | soft (dissolve/evolution), 9.8 | 0.0351 |
| 7 | 4.29-6.61 | 2.3 | 0.188 | 0.605 | 0.490 | 0.204/0.153 | hard/whip, 22.0 | 0.0336 |
| 8 | 5.61-9.69 | 4.1 | 0.165 | 0.624 | 0.499 | 0.087/0.176 | hard/whip, 18.0 | 0.0207 |
| 9 | 8.69-11.89 | 3.2 | 0.134 | 0.704 | 0.501 | 0.075/0.162 | hard/whip, 21.5 | 0.0213 |

## Read

Era-1 comic-page control. Flat-color comic look: ink_frac 0.58-0.63 (vs era-2 ~0.03-0.05), luma 0.13-0.25, page-holds with slow zooms instead of 3D shots. Only film in the corpus with soft (dissolve) transitions - 3 of 9. INCLUDED AS FORMAT CONTRAST: proves the current channel grammar (era-2) abandoned this look; we match era-2, not this.

## What this film teaches us (craft only)

Era-1 comic-page control. Flat-color comic look: ink_frac 0.58-0.63 (vs era-2 ~0.03-0.05), luma 0.13-0.25, page-holds with slow zooms instead of 3D shots. Only film in the corpus with soft (dissolve) transitions - 3 of 9. INCLUDED AS FORMAT CONTRAST: proves the current channel grammar (era-2) abandoned this look; we match era-2, not this.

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

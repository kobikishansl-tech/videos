# gap_table.md — Reference | Old | New (all rows MEASURED with the same tooling)

"Old" = our previous explainer baseline (founders-v2), measured with
`matchbeat/tools/measure_film.py` (same metric definitions as the reference corpus).
"New" = The Green Room final render, measured with the same script
(`matchbeat/qa/green_timeline.csv`); full verdicts and deviations in `qa_report.md`.

## Full-film metrics

| Metric | Ref-1 | Ref-2 | Ref-3 | Ref-4 | Ref-5* | Ref-6 | Old (founders-v2) | New (Green Room) |
|---|---|---|---|---|---|---|---|---|
| duration (s) | 60 | 60 | 60 | 60 | 60 | 60 | 58.8 | 44.8 |
| shots | 13 | 13 | 13 | 12 | 7 | 9 | 12 | 14 |
| shot median (s) | 1.79 | 4.55 | 3.58 | 4.76 | — | 2.86 | 2.99 | ~2.6 |
| luma_p50 | 0.362 | 0.458 | 0.419 | 0.395 | 0.175 | 0.245 | 0.390 | 0.380 |
| sat_mean | 0.616 | 0.434 | 0.370 | 0.505 | 0.622 | 0.474 | 0.422 | 0.593 |
| ink_frac_mean | 0.089 | 0.020 | 0.017 | 0.059 | 0.605 | 0.239 | 0.048 | 0.027 |
| subject_x_med | 0.495 | 0.488 | 0.516 | 0.530 | 0.496 | 0.501 | 0.492 | 0.481 |
| cuts | 12 | 12 | 12 | 11 | 6 | 8 | 11 | 13 (edit count; 8-9 at 1 fps, refs counted the same way) |

*Ref-5 was later removed from YouTube; numbers date from the corpus measurement.

## Structural gaps closed (New vs Old, judged against refs)

| Gap | Refs do | Old did | New does |
|---|---|---|---|
| Hook speed | 2nd beat by ~2 s (fastest ~2.0 s) | first cut at 2.98 s, meaning late | ECU hero prop + meaning on word 1; readable ≤1.5 s (BEAT) |
| Running gag + payoff | payoffs scattered; several films end on mood | single gag, no payoff structure | 2-beat gag (12.3 s / 30.3 s) + payoff 38.0–41.2 s, inside last 5 s (BEAT) |
| Long-take choreography | long holds are static stagings | none | 7.6 s continuous move through 3 locations (BEAT) |
| POV shot | none measurable | none | 3.4 s POV with hands in frame (BEAT) |
| Mood dip | 1–2 dips at 0.22–0.30 at act boundaries | 1 dip (unplanned, 0.118 in v1) | engineered dip 0.224 at 33.9–38.0 s + dark end-card |
| Audio discipline | unmeasured | −14.17 LUFS / −1.15 dBTP | −14.00 LUFS / −1.45 dBTP, SFX cut-synced |
| Loopability | clean loop replays | loop shot present | last 0.16 s = exact hook framing |

## What was deliberately NOT copied

Characters, props, scripts, jokes, palettes, music, voice. Only the measured craft
numbers above were used as targets (see RESOURCES_USED.md originality statement).

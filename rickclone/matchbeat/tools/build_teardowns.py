#!/usr/bin/env python3
"""Build teardown/refN.md for the 6 reference films from the measured corpus.
All numbers come straight from data/shots_db.json, timeline_metrics.csv,
era2_facts.csv, cut_tables.json, palette.csv (Phase 1-4 reverse engineering).
Usage: run from research/ricks-clips-3000; outputs into ../../rickclone/matchbeat/teardown
"""
import csv, json, os

BASE = os.environ.get(
    "REPO", "/workspace/github__kobikishansl-tech__videos")
SRC = BASE + "/research/ricks-clips-3000"
OUT = BASE + "/rickclone/matchbeat/teardown"
os.makedirs(OUT, exist_ok=True)

tm = {r["video"]: r for r in csv.DictReader(open(SRC + "/data/timeline_metrics.csv"))}
ef = {r["id"]: r for r in csv.DictReader(open(SRC + "/data/era2_facts.csv"))}
db = json.load(open(SRC + "/data/shots_db.json"))
ct = json.load(open(SRC + "/data/cut_tables.json"))
pal = {}
for r in csv.DictReader(open(SRC + "/data/palette.csv")):
    pal.setdefault(r["video"], []).append((r["hex"], float(r["share"])))

REFS = [
    ("ref1", "Mz72MuPgnGY", "Why Sailors Carried Storm Oil", "16,949,123 views",
     "Ship galley comedy. The most saturated representative (sat_mean 0.62). Contains the "
     "longest era-2 hold measured anywhere in the corpus: shot 8 runs 20.7-44.3 s (23.6 s) - "
     "the story core is ONE continuous dim scene, then cutting density snaps back (9 cuts in "
     "the final 22 s). Opens on a 2-beat: wide deck + pirate at t=1 s, third cut by t=3 s - the "
     "hook montage is fastest of all six refs (8 cuts in first 21 s)."),
    ("ref2", "QlDPMzGmYac", "This Shape Saved Roller Coasters", "13,305,537 views",
     "Rural/infrastructure explainer. The most 'balanced' ref: luma 0.46, sat 0.43, 13 shots, "
     "median 4.55 s. Longest opening hold measured (7.8 s wide field beat). Uses 2 s punctuation "
     "cuts (shots 2, 7, 12) between long holds. A 14.6 s dark interior sequence (shot 3, luma 0.30) "
     "is the engineered mood dip at 25% runtime."),
    ("ref3", "VS1Z_Q-Klt8", "The Ancient Jar That Warned an Empire", "35,404,943 views",
     "The highest-viewed film of the whole 155-video channel. Urban/ornate interior mix, cool "
     "indigo palette (#20243a/#5c6ab4). Story core is one 17.7 s shot (32.5-50.2 s). Symmetrical "
     "2-character staging in the ornate room (shot 3). All 10 transitions hard; zero dissolves."),
    ("ref4", "TRUkQ1wbV2E", "How Mine Salting Worked", "7,227,985 views",
     "Western/mine adventure. Tightest early cutting (shots 1-4 at 5-6 s each) then the darkest "
     "measured shot in all representatives: shot 5, luma 0.22, ink 0.32 - a deliberate 'lights-down' "
     "beat at the 51% mark, 2.9 s long, right before the reveal act. Shot 11 carries the largest "
     "single transition diff in the database (101.3) - the payoff whip."),
    ("ref5", "RVnC1DSfK30", "The Sword of Lies (era-1 control)", "9,600,000 views (video since removed)",
     "Era-1 comic-page control. Flat-color comic look: ink_frac 0.58-0.63 (vs era-2 ~0.03-0.05), "
     "luma 0.13-0.25, page-holds with slow zooms instead of 3D shots. Only film in the corpus with "
     "soft (dissolve) transitions - 3 of 9. INCLUDED AS FORMAT CONTRAST: proves the current channel "
     "grammar (era-2) abandoned this look; we match era-2, not this."),
    ("ref6", "PL-Yro2meY4", "Your Brain's Secret Idea Zone", "16,675,318 views",
     "Dark-mood explainer, fully measured in the 137-film table (no shot DB). Near-black palette "
     "(#100e0b covers 55.6%), luma_p50 0.245 - proof the channel ships whole films in the dark band "
     "when the subject calls for it. 9 shots, median 2.86 s, one 20 s hold (shot 4 of 9). Ink 0.239: "
     "heavy silhouette look. Motion signature present (motion_frac 0.098)."),
]

CRAFT = """
## What this film teaches us (craft only)

{craft}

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
"""


def table_for(vid):
    rows = db.get(vid)
    if not rows:
        return None
    hdr = ("| # | t_start-t_end (s) | dur* | luma | sat | subj_x | top/bot luma | trans (kind, diff) | in-shot change* |\n"
           "|---|---|---|---|---|---|---|---|---|\n")
    out = [hdr]
    for s in rows:
        trans = f"{s['trans_kind']}, {s['trans_diff']}" if s["trans_diff"] is not None else "-"
        out.append(
            f"| {s['shot_n']} | {s['t_start']:.2f}-{s['t_end']:.2f} | {s['t_end']-s['t_start']:.1f} "
            f"| {s['luma_mean']:.3f} | {s['sat_mean']:.3f} | {s['subj_x']:.3f} "
            f"| {s['top_luma']:.3f}/{s['bot_luma']:.3f} | {trans} | {s['change_mean']} |\n")
    return "".join(out)


for name, vid, title, views, craft in REFS:
    r = tm[vid]
    e = ef.get(vid, {})
    p = pal.get(vid, [])
    pal_s = ", ".join(f"`{h}` {sh*100:.0f}%" for h, sh in p[:5])
    body = [f"# Teardown - {name} - {title}\n"]
    body.append(f"- **Video id**: `{vid}`  \n- **Views**: {views}  \n"
                f"- **Measured facts (era2_facts)**: duration {e.get('duration_s','?')} s, "
                f"{e.get('shots_measured','?')} shots, shot median {e.get('shot_med_s','?')} s  \n"
                f"- **Full-film metrics (timeline_metrics, 1 fps storyboard cells)**:\n")
    for k in ["duration", "cells", "luma_p50", "luma_p90", "luma_p10", "ink_frac_mean", "sat_mean",
              "sat_p90", "cuts", "shots", "shot_med_s", "shot_p90_s", "motion_frac", "motion_med_px",
              "subject_x_med", "top_luma_mean", "bot_luma_mean", "dark_frames_frac"]:
        body.append(f"  - {k}: `{r[k]}`\n")
    body.append(f"- **Poster palette (k-means k=5)**: {pal_s}\n")
    if vid in ct:
        body.append(f"- **Scene-cut timestamps (s)**: {ct[vid]}\n")
    body.append("\n## Shot-by-shot (measured)\n\n")
    t = table_for(vid)
    if t:
        body.append("*dur and in-shot change measured on ~1 fps grid; boundary error +/-0.5 s.*\n\n")
        body.append(t)
    else:
        lens = [float(x["shot_len_s"]) for x in csv.DictReader(open(SRC + "/data/shot_lengths.csv"))
                if x["video"] == vid]
        body.append(f"No per-shot grid DB for this video; measured shot lengths (s): {lens}\n")
    body.append("\n## Read\n\n" + craft + "\n")
    body.append(CRAFT.format(craft=craft))
    open(f"{OUT}/{name}.md", "w").write("".join(body))
    print("wrote", name)

# WF025 — Scene Production Engine (Phase 5)

Turns a narration script into a finished cinematic animated short: **script → scene plan →
render queue → narration + music → QC'd film.** Built on the Phase 4 WorldFrame prototype
engine (reused via the `proto` symlink — no engine code is duplicated; the one shared edit,
the `XCU` camera move, was added additively in `proto/engine/camera_lib.js`).

## Iron rules
1. **Timestamps are sacred.** Whatever the script supplies (`00:00:05,800` etc.) is carried
   verbatim through every module (`t_*_raw` fields). Nothing is invented, normalized, split,
   rounded, or re-timed. Scene lengths ARE the supplied times.
2. **No fake functionality.** Renders are real HyperFrames/WebGL renders; QC reads ffprobe; the
   dashboard shows only verified artifacts; narration that does not fit its scene **fails the
   build** instead of being stretched.
3. **Fail loudly.** Every validator exits non-zero with the reason. Nothing is silently ignored.

## Pipeline (one module each; run via `lib/wf.py`)

| Module | File | Command | What it does |
|---|---|---|---|
| M1 | `lib/script_io.py` | `wf.py import project/script.srt` | TXT/SRT/VTT/timestamped/JSON → `project/segments.json` (verbatim raw timestamps) |
| M2 | `lib/breakdown.py` | `wf.py breakdown` | scenes.json: per-scene narration, visual idea, environment, characters+spots+actions, props, camera preset, lighting hour, transition; deterministic (sha256-seeded rotations); avoids repeating the same visual treatment |
| M5 | `lib/plan.py` + `compositions/film.js` | `wf.py plan` | serializes `window.PROJECT`; builds the render shell `index.html`; `film.js` stages every scene data-driven: sets, character paths/poses, props, camera via `RT.CAMERA_LIB`, native SF.cam cut/dissolve transitions, scene-scoped lighting (setDay) |
| M6 | `proto/engine/camera_lib.js` (+`wf.py presets`) | `wf.py presets` | 16 typed camera moves (XCU added); `span()` NaN guard fixed; every move verified finite |
| M7 | `lib/renderq.py` | `wf.py render [--resume] [--only sc03]` | per-scene queue: writes self-contained clip shells (`project/clips/<id>/`), renders, verifies frames/duration with ffprobe, records `project/render-status.json` |
| M8 | `lib/assemble.py` | `wf.py assemble` | edge-tts narration per scene (WordBoundary timings **measured** → `project/voice/words.json`), placed at each scene's `t_start` (adelay, never stretched), ducked music bed, 2-pass loudnorm −14 LUFS / TP ≤ −1.5, muxed under the picture |
| M9 | `lib/ui.py` | `wf.py ui --port 8600` | live dashboard: queue stages per clip (done/rendering/failed/pending), cast/set libraries, narration state, QC verdict, final film |
| M10 | `lib/qc.py` | `wf.py qc` | validators A–F: verbatim timestamps, continuity, plan equality, asset manifests, render integrity (ffprobe), narration fits scenes, final film duration/audio/frames → `project/qc-report.json` |

### Video assembly modes (M8, automatic)
* Any scene with a `dissolve` transition → the final comes from the **full single render**
  (cross-dissolves need both sides' frames; they live at exact timeline positions).
* All cuts → the scene clips are concat-joined in exact order.
* `--mode concat|full` overrides. Either way the picture timeline equals the supplied timestamps.

## Folder layout
```
wf025/
├── lib/            script_io.py breakdown.py plan.py renderq.py assemble.py ui.py qc.py wf.py
├── cast/           otto.js (original older-male rig) + library.json (M3 manifest)
├── sets/           lane.js (village lane set) + library.json (M4 manifest)
├── compositions/   film.js (scene generator) · short.html · otto_refsheet.html
├── project/        script.srt/.timestamped.txt/.alternate.json · segments.json · scenes.json ·
│                   scenes.js · plan.json · render-status.json · qc-report.json ·
│                   clips/<id>/ (per-scene shells + rendered clips) · voice/ · audio/
├── sheets/         otto_refsheet.png (16 panels, rendered)
├── stills/         smoke renders (7 frames across the whole timeline)
├── out/            film-raw.mp4 → wf025-film.mp4
└── proto -> ../proto   (engine reuse; StaticGuard-clean, no ../ traversal)
```

## Character + set libraries
* **Mila** (`proto/cast/mila.js`, Phase 4) + **Otto** (`cast/otto.js`, new): same measured family
  look (ink ~4.8% head width, dark tube arms, ball hands, near-white head), full pose language
  (walk/run/talk/idle, profile+faceDir, expressions), `RT.cast.<name>(stage, pos, opts)` factories.
* **Market** (`proto/sets/market.js`, Phase 4) + **Lane** (`sets/lane.js`, new): `RT.sets.<name>(stage)`
  → `{ name, group, origin, spots, views, mood, setDay, ... }`; golden→noon via `setDay(k)`.
* Manifests: `cast/library.json`, `sets/library.json` — validated by QC (files, spots, refsheets).

## Verified end-to-end (this branch)
* 6-scene SRT (self-written test script, timestamps re-cut once to measured TTS pace — an
  **author** decision; the engine consumed them verbatim) → 6 scenes / 38.4 s.
* `hyperframes check` ok:true on the film shell (lint/runtime/layout/motion/contrast).
* 7 smoke stills verified visually (market + lane, both characters, two-shot fixed by measured
  conversational-distance staging, parcel prop at the hand).
* Per-scene clips rendered + ffprobe-verified; final film assembled, loudnorm'd, QC'd.

## Reproduce
```sh
cd rickclone/wf025
python3 lib/wf.py all            # import → breakdown → plan → qc
python3 lib/wf.py render         # per-scene queue (needs a browser; see below)
python3 lib/wf.py assemble       # narration + music + loudnorm (needs network for edge-tts)
python3 lib/wf.py qc             # validators (exit 1 on any failure)
python3 lib/wf.py ui             # dashboard at http://127.0.0.1:8600
```
Browser/ffmpeg env: `HYPERFRAMES_BROWSER_PATH` + `LD_LIBRARY_PATH` (renderq sets them when
`/tmp/chromium` exists), static ffmpeg at `~/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/`.
Dependencies: node ≥ 18, hyperframes 0.8.189 (npx), ffmpeg + ffprobe, Python 3.12, `edge-tts`.

## Bugs found & fixed while building (the honest log)
1. `camera_lib span()` NaN: absent `t0/t1` → `0 * NaN` poisoned `staticish` positions (found by
   the move-by-move finite test; fixed + all 16 moves verified).
2. `film.js` missing declarations block (browser runtime error caught by `hyperframes check`).
3. Two-shot framing: portrait FOV at conversational distance clipped the second character —
   scenes now pull talk-subjects to a measured 2.4 m and two-shots open the lens distance to 4.2 m.
4. StaticGuard: engine reuse via `../proto` violated the asset-path contract → in-project `proto`
   symlink instead (one engine, no duplication, lint-clean).
5. M8 guard caught a real script bug: sc02 speech 5.62 s in a 5.60 s scene → build failed loudly;
   the script was re-cut to measured pace (never the audio stretched).

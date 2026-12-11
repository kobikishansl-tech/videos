# Reusable pipeline — how to make episode M2, M3, ... with this exact build

The film is data + code, in that order. Everything below lives in `rickclone/explainer/`.

## What is generic (reuse as-is)

| Piece | File | Role |
|---|---|---|
| Player | `src/Film.tsx` | canvas engine host, grain/dither overlay, overlays, captions, audio |
| Captions | `src/Captions.tsx` | word groups OR explicit phrase chunks (`chunks`), active-word colour, pop-in, safe-zone y |
| Overlays | `src/Overlays.tsx` | `tag` (slide-in badge), `stamp` (300->100 slam + shake), `card` (elastic end card) |
| 3D kit | `src/engine/*` | three.js scene core, cast (Actor), sky, looks, util easing |
| Audio mix | `scripts/mix.py` | reads `sound.json`, places SFX by word anchors, masters to -14 LUFS / ceiling, muxes |
| SFX/bed gen | `scripts/gen_audio_explainer.py` | procedural WAVs (no licensed assets, regenerate freely) |
| Render | `scripts/render.mjs`, `scripts/stills.mjs` | Remotion picture render / single frames for QA |
| Sheets | `scripts/sheet.py` | contact sheets for QA |
| Build | `project/build.py` | one command: audio -> render (cached) -> mix -> spec encode -> QA -> sheets |

## What is per-episode (copy `src/films/gerald/` -> `src/films/<episode>/`)

1. **`words.json`** — the narration's measured word times (edge-tts take + whisper alignment, or the
   M1 cache pattern: `public/<episode>/voice.wav` + `words.json`). Every timing downstream hangs off
   these — never hand-invent seconds.
2. **`script`** — 22 words for a 12 s beat film; keep max 14 words/sentence, a visual change per
   sentence, `[JOKE]` lines get the stamp.
3. **`world.ts`** — the episode's set. Reuse the proven patterns: export named anchor constants
   (`VAN`, `PORCH`, `PIANO`...), then **inverse-check every character anchor against the rotated
   geometry it stands beside** (the M2 bug: VAN_SIDE was inside the rebuilt cab — van-local
   (0.79, 2.61) — hidden in every van-side shot). Rule: for each anchor P and each set group G with
   yaw t, verify `(R(-t)·(P-G.origin))` is outside every G child's xz box by >= 0.25 m.
4. **`film.ts`** — the beat timeline `W` (word-anchored, `at('word')` lookups only, never raw
   seconds), `viseme()` (keep as-is), `BLINKS`, and `shots()`. Shot rules that passed QA: 6 beats for
   ~12 s, no shot > 4 s, a motivated move per shot (push / whip / track / kick), hero's head in the
   upper-middle third, `hand` 0.5–0.9 handheld noise, `aperture` for close-ups.
5. **`looks.ts`** — reuse unless the episode changes time of day.
6. **`sound.json`** — events by word anchor (`"couch.e"`, `"The-0.14"`, `"complaint.e+0.37"`),
   `ceiling_db: -1.0`, voice chain with the compressor, one foley pair to fill any scripted pause.
7. **`index.ts`** — `FilmDef`: caption `chunks` (word indices, numbers with nouns, break on clauses),
   `y: 0.68`, `stroke: 8`, `activeColor: '#ffd23f'`, overlays (tag with the second cut, stamp after
   the deadpan hold, card at the end beat).

## Build & verify

```bash
cd rickclone/explainer
node scripts/stills.mjs 15 100 150 250 310 335 356 --id <ID> --out project/qa/stills   # smoke first
python3 project/build.py               # full rebuild; --force re-renders, --skip-render re-QAs only
```

QA gates (auto, `project/out/qa_report.md`): 1080x1920@30 H.264 High yuv420p bt709; -14 LUFS +/-1;
TP <= -1.0 dBTP; no silence gap > 0.15 s; A/V delta < 1 frame; no black/freeze (the loop hold excepted).

Then LOOK at the sheets (`project/qa/after/contact-sheet.jpg`) and pixel-check the risky frames
(character colour clusters, caption bbox, overlay clearance) before delivering.

## Architecture mapping (brief section 3 ↔ this repo)

The brief's pipeline sketch assumed Blender; this build uses our own three.js + Remotion kit.
Same stages, same measurable outputs, zero licence cost:

| brief stage | brief path | this repo | note |
|---|---|---|---|
| beat sheet | `project/script/` | `src/films/*/film.ts` (`W` timeline) + `words.json` | word-anchored beats, never raw seconds |
| voice -> whisper | `project/src/voiceover.wav` | `public/<ep>/voice.wav` + `words.json` | edge-tts take + alignment |
| 3D scenes | `project/blender/scene_*.py` | `src/engine/*` + `src/films/*/world.ts` | three.js WebGL render via Remotion chrome; deviation logged in reference-analysis.md §0 |
| stickman rig | `project/blender/character` | `src/engine` Actor card | 4 mouth visemes, blinks, 4 pose states |
| camera moves | per-shot eased moves | `shots()` in `film.ts` (ease + whip + handheld) | same language: push/track/kick |
| composite | `project/remotion/` | `src/Captions.tsx`, `src/Overlays.tsx`, `src/Film.tsx` | literally Remotion |
| audio | mix stage | `scripts/mix.py` + `sound.json` | -14 LUFS / -1 dBTP ceiling |
| encode | 1080x1920 CRF 17-18 | `project/build.py` spec stage | bt709 tags, +faststart |

## Style targets for M2+ (from reference-analysis.md, all measured)

- captions: size ≈ 118 px @1080×1920 (block ≈ 0.075×H), stroke 11, y 0.68, yellow active word
  only in multi-word chunks (refs' measured fill is white in all 16 cells)
- every text/graphic inside 8% sides / 12% top / 20% bottom (the DAY-1 tag now sits at y 0.165
  after the gate caught 0.13 poking ~15 px over the line)
- no static second: per-second mean abs gray diff ≥ 4.5 (v2.1 measured min 4.5/255)
- twist/punchline at ~50–70 % of runtime on 60 s films (78 % on a 12 s form is acceptable)
- change events: hook montage sub-3 s spacing, one hold of 8–20 s allowed as the story core

## M2 recipe (proven end-to-end on The Green Room + Gerald v2)

1. `cp -r src/films/gerald src/films/<ep>`; write `words.json` + `voice.wav`
2. `world.ts`: anchors + the inverse-rotation clearance check (>= 0.25 m)
3. `film.ts`: `W` timeline, shots, blinks; `sound.json` events on word anchors
4. smoke: `node scripts/stills.mjs 15 100 150 250 310 335 356 --id <ID> --out project/qa/stills`
   — pixel-check character clusters + caption bbox BEFORE the full render
5. `. /tmp/env.sh && /workspace/venv/bin/python project/build.py` (one command; ~25 min at
   concurrency 4 on this box — do not raise concurrency, chrome OOMs at 6 GB)
6. `project/qa/run_gates.py` (safe zones every 5th frame, hook, per-second motion, banding,
   loudnorm JSON) + look at `project/qa/after/contact-sheet.jpg`

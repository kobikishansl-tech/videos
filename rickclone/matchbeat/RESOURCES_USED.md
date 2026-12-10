# RESOURCES_USED.md — every resource, tool and failure that went into this build

Task: "Make my video match, then beat, Ref-1 to Ref-6." The 7 input files
(`my_video_what_i_created.mp4`, `Ref-1..6.mp4`) were never attached to the session
(searched the workspace and upload dirs — not present). The user then granted blanket
autonomy ("do whatever and build videos like ref named video"), so the strongest
reference base we own was used instead: the previously measured Ricks Clips 3000 corpus
(`research/ricks-clips-3000/`: 59-shot DB, 137-film metric table, cut tables, palettes).
Six representative corpus films stand in as Ref-1…Ref-6. Our "Old" video is the
delivered explainer baseline (founders-v2), measured with the same tooling.

## Reference base (all measured, not approximated)

| Ref | Film (original channel) | Views | Why chosen |
|---|---|---|---|
| Ref-1 | "Why Sailors Carried Storm Oil" (Mz72MuPgnGY) | 16.9M | clean era-2 control, 23.6 s core hold |
| Ref-2 | "This Shape Saved Roller Coasters" (QlDPMzGmYac) | 13.3M | punctuation-cut master |
| Ref-3 | "The Ancient Jar That Warned an Empire" (VS1Z_Q-Klt8) | 35.4M | channel's highest-viewed film |
| Ref-4 | "How Mine Salting Worked" (TRUkQ1wbV2E) | 7.2M | engineered mood dip (luma 0.22) |
| Ref-5 | era-1 control (RVnC1DSfK30) | — | removed from YouTube; measured while it existed |
| Ref-6 | "Your Brain's Secret Idea Zone" (PL-Yro2meY4) | 16.7M | whole-film dark mood |

Full data: `teardown/ref1.md` … `ref6.md` (generated from the research DB), patterns in
`reference_patterns.md`, targets in `target_spec.yaml`.

## Tools and services used (all free / local)

- **Renderer**: our own three.js + Remotion headless-Chrome pipeline (`rickclone/explainer/`)
  — procedural world, actor rigs, ink/bloom/DOF/grade core. No Blender, no cloud GPU, zero spend.
- **Voice**: piper-tts, `en_US-lessac-medium` (local ONNX, downloaded once) → 42.23 s narration.
  Word-timed with faster-whisper (medium, int8). ElevenLabs was used in earlier sessions but
  its key did not survive the sandbox reset; no paid API was used for this film.
- **Audio**: all music + SFX synthesized procedurally with numpy (music bed, whoosh, stamp,
  steps, meow, shriek, gas hiss, creak, sting). Mix/master by measured ebur128 loop
  (−14 LUFS, ≤ −1.0 dBTP ceiling).
- **Measurement**: `matchbeat/tools/measure_film.py` — replicates the corpus metric
  definitions exactly (50×90 cells @1 fps, luma percentiles, sat, ink_frac, subj_x,
  cut detection threshold max(12, p82), phase-correlation motion, ebur128 loudness).
- **ffmpeg/ffprobe**: static-ffmpeg (local). Remotion chrome-headless-shell (local download).

## Honest failures logged

1. **YouTube reference downloads blocked (HTTP 403)** from this datacenter IP; tried
   android_vr / tv / ios / web_safari player clients via yt-dlp — bot-check wall. Not
   retried with proxies (out of scope, no spend). The measured corpus was used instead.
2. **`RVnC1DSfK30` ("The Sword of Lies") has been removed from YouTube** — Ref-5 numbers
   come from the corpus measured while the film was still up.
3. **The 7 named input files never arrived**, so "match my video" used our own measured
   baseline (`matchbeat/qa/old_foundersv2_timeline.csv`) as "Old".
4. Sandbox was restored to an older snapshot mid-project; toolchain (ffmpeg, chrome-libs,
   venv) was rebuilt from scratch. No project work was lost after `git reset --hard` to
   `origin/vibe/rickclone-short-8a1fdf`.

## Cost

**Zero.** No paid API, no cloud GPU, no downloads beyond free/libre assets listed in
LICENSES.md. All rendering ran locally in the sandbox.

## Originality statement

Only *measured craft* was copied from the references (cut rhythm numbers, luma bands,
saturation discipline, composition medians, motion discipline). Every character, prop,
script line, joke, palette and note of music in "The Green Room" is original, built
procedurally for this film. No reference frame, audio, character design, or script text
was used.

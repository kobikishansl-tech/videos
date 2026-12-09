# Stick-Figure-in-3D-World Story Explainer (M1)

Autonomous pipeline that turns a one-line topic into a finished vertical explainer: a 2D cartoon
character (white round head, viseme lip-sync, blinks) living in a stylized low-poly 3D world, with
word-by-word captions, animated overlays (DAY 1 tag, ALMOST TRUE stamp) and a fully mixed soundtrack.

**Genre, not a clone**: original character (Gerald, orange shirt + blue cap), original world
(moving-day street), original script and voice. Format lessons from public explainer channels only.

## Quickstart

```bash
python3 make_video.py --topic "Gerald's Moving Co." --length 45 --aspect 9:16
```

Stages (each cached; delete an output to re-run it):

| stage | what | output |
|---|---|---|
| script | `src/films/gerald/script.txt` (M1: hand script; M2 wires 01_script.py + beats.json) | `out/gerald/script.md` |
| voice | `pipeline/02_voice.py` - edge-tts (3x retry) + faster-whisper word alignment | `public/gerald/voice.wav`, `src/films/gerald/words.json` |
| render | `node scripts/render.mjs --id GeraldM1` - 1080x1920 @ 30 fps, motion-blurred | `out/gerald/m1.mp4` |
| mix | `scripts/mix.py --film gerald` - bed 18 LU under voice, whooshes/steps/stamp, master to -14 LUFS / -1.5 dBTP | `out/gerald/m1-mixed.mp4` |
| qa | `pipeline/09_qa.py` - measured checks, contact sheet | `out/gerald/qa_report.md`, `out/gerald/contact.jpg` |
| srt | words.json -> subtitles | `out/gerald/captions.srt` |

Also written: `out/gerald/storyboard.json` (topic, spec, shot plan), `out/gerald/script.md`.

## The 10 fixes from the style teardown (M1 status)

1. **30 fps** - rendered at 30, never retimed. QA verifies `r_frame_rate == 30`.
2. **Loudness** - master looped to -14 LUFS with true peak <= -1.5 dBTP (mix.py measurement loop).
3. **Captions in safe zone** - 2-word chunks at y=0.704 (y~1352/1920, inside the 1150-1450 band),
   active-word colour, pop-in 0.85 -> 1.05 -> 1.0, thick stroke + shadow, never over the face.
4. **Character size rule** - Gerald >= 18% frame height except the deliberate hook wide (measured ~25%).
5. **Motivated camera** - push-in on the hook, tag shot, lateral walk track, punchline close with a
   3-frame camera kick on the stamp; a visual change every 1.5-3 s (4 shots / 10.2 s + overlays).
6. **2D-in-3D anchoring** - contact shadow + scene sun shadow, sky/rim tint from the DAY look,
   fog depth, foreground overlap (van frame-left in the wide).
7. **Distinct palette + hero props** - warm moving-day palette (trim 1.25); hero props: the van,
   the piano, the complaint letter beat. `config/style.yaml` carries the palette.
8. **Animated overlays** - DAY 1 tag slams (scale 2 -> overshoot 1.06 -> 1), stamp lands with a
   3-frame screen shake + impact SFX (`src/Overlays.tsx`).
9. **Mouth sync** - 4 viseme states cycled per word from the measured word timings; deterministic
   blinks every 2-5 s (no render-time randomness - frames are pure functions of t).
10. **Audio design** - 104 BPM pluck bed, whoosh on every cut, stamp impact, footstep foley through
    the walk shot, room tone; nothing silent > 0.6 s outside the two deliberate comedic pauses
    (QA `silencedetect`, pauses whitelisted).

## Layout

```
config/style.yaml     every tuned number (palette, caption style, loudness targets)
pipeline/02_voice.py  stage 2 CLI (engine chain: elevenlabs -> edge-tts; faster-whisper timing)
pipeline/09_qa.py     stage 9 CLI (probe, loudness, black/freeze/silence, caption coverage, sheet)
make_video.py         orchestrator with stage caching
scripts/              kit CLIs: render.mjs, stills.mjs, mix.py, words.py, gen_audio_explainer.py
src/films/gerald/     the M1 film: world.ts (one 3D location), looks.ts, film.ts (4 shots), index.ts
public/gerald/        voice, music bed, sfx (all procedural - see LICENSES.md)
```

## Engineering rules honoured

- Deterministic: no render-time randomness (seeded textures; blinks/visemes from fixed tables);
  same inputs -> same video. Stage outputs cached and re-runnable.
- No API keys needed or committed (edge-tts is keyless; ElevenLabs is an optional M2 engine).
- All parameters in `config/style.yaml`.

## Troubleshooting

| symptom | fix |
|---|---|
| `edge-tts` IncompleteAudio / close 1006 | 02_voice.py already retries 3x; re-run the stage |
| `ffmpeg: command not found` | source the env file that puts static_ffmpeg on PATH |
| render stuck at 0% | it is bundling (~2 min with the kit's node_modules); check `ps aux \\| grep render.mjs` |
| QA exits 1 | read `out/gerald/qa_report.md` - every FAIL lists the measured value |

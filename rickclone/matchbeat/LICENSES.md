# LICENSES.md — The Green Room (matchbeat deliverable)

| Component | Source | License |
|---|---|---|
| Voice TTS engine | piper-tts (github.com/rhasspy/piper) | MIT |
| Voice model | `en_US-lessac-medium` (rhasspy piper voices) | MIT (voice training data per HF dataset terms) |
| Word timing | faster-whisper (SYSTRAN) | MIT (model: faster-whisper medium int8 conversion) |
| Music + SFX | generated procedurally by `scripts/gen_audio_green.py` (numpy) | original, same license as repo |
| Renderer | three.js (MIT) + Remotion (custom source-available license; free for this use) — our own scene code | see repo |
| Fonts | Inter, Archivo Black (caption/overlay faces) | SIL Open Font License 1.1 |
| ffmpeg/ffprobe | static-ffmpeg build | GPL/LGPL builds, used as tools |
| Everything else | procedural geometry, canvas textures, palette in `rickclone/explainer/src/films/green/` | original work, repo license |

No third-party video, audio or image assets are embedded in the film. The reference
corpus (research/ricks-clips-3000/) was used for MEASUREMENT only; nothing from it
appears in the deliverable.

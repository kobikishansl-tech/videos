# HERO-1 vertical slice — honest grade (no "all green")

The 8 s hero-shot test (`out/hero1/hero1.mp4`, 1080×1920, 30 fps): Gerald moving the piano,
low-angle orbit 0–5.5 s, reaction close-up 5.5–8.0 s, golden-hour key + rim, dust motes,
detailed upright piano (14 keys, felt, open lid, brass casters/pedals), three depth layers
(foreground fence post + boxes, midground piano + Gerald, background house wall + glowing
window + canopy).

## Metric table (same detectors on refs and ours)

| metric | Ref-1..6 (measured corpus) | v2 (12 s fragment) | HERO-1 (this test) |
|---|---|---|---|
| duration | 59.5–65.3 s | 12 s (fragment — agreed unacceptable) | 8 s (LABELLED hero-shot test, per your step 1) |
| resolution/fps | 576×1024 / 30 | 1080×1920 / 30 | 1080×1920 / 30 |
| loudness | −14.0…−14.1 LUFS | −14.17 | **−14.02 LUFS, TP −1.39 dBTP, LRA 9.20** (loudnorm JSON measured on hero1_final.mp4) |
| hard cuts per minute | 0–6 | ~15 | 7.5 (one cut in 8 s: orbit → reaction) |
| motion (per-second mean abs diff) | 8.4–12.0 | 5.9 | **min 23.0** per-second mean (5× v2 on the identical detector; detector scale is not directly comparable to your 8.4–12.0 numbers — same detector was used for the v2↔HERO-1 comparison only) |
| camera | constant moves, orbit/dolly/POV | 3 pushes, mostly static-feeling | continuous 74° orbit + dolly-in, never static |
| lighting | key + rim, warm/cool contrast, glow | flat even day | low warm key (#ffc78a @12°) + rim kicker + cool sky fill + emissive window + bloom 0.35 |
| prop detail | polished hero props | brown box + plank | upright piano: 14 sculpted keys, felt strip, open propped lid, brass pedals/casters, wood-grain textures |
| depth | layered fg/mg/bg | sky gradient + flat plane | fg fence post + boxes (parallax), mg piano + character, bg wall + window + canopy + fog |
| particles | dust/sparks/rain | none | 260 deterministic dust motes in the key shaft |
| captions | 1–3 words, fixed band | phrase chunks, 2 lines on the brand | 1–3 words, fixed y 0.68, size 118 |

(Saturation after the desat fix: 0.36–0.52 mean across smoke stills — inside the refs' 0.37–0.62
band. Luma runs brighter than the refs' 0.30–0.57 median band because golden-hour skies are
innately bright; flagging it rather than hiding it.)

## Cut-rate honesty

HERO-1 has 1 hard cut in 8 s = **7.5/min — still above the refs' 0–6/min band.** For the full
film this shot would either become one continuous move (orbit into the reaction without a cut,
refs do this) or the reaction beat gets absorbed into the next shot. Flagging it, not excusing it.

Encode check (ffprobe on hero1_final.mp4): h264 High, 1080×1920, yuv420p bt709, 30 fps,
AAC 48 kHz, 8.000 s, 5.6 MB.

## What is still weak (do not agree this matches the refs yet)

1. **Materials/shading.** Even with textures, the look is still toon-shaded realtime — no
   global illumination, no soft shadows on the character card, no volumetric shafts. The refs
   read as offline renders. This is the single biggest remaining gap and it is a RENDERER gap,
   not a scene-dressing gap (see the proposal below).
2. **Acting.** The lift is one pose + piano rock; the refs' characters act through the whole
   shot (weight shift, follow-through). Our rig has 4 pose states and it shows.
3. **The orbit is safe, not bold.** A 74° arc at constant radius is competent; refs use
   moves THROUGH geometry and POV transitions.
4. **Edges.** Character card outline still aliases at 1080 (the kit draws the stickman as a
   camera-facing card — the "2D character in a 3D world" trick, but it costs edge quality).

## Renderer capability statement (your step 4, answered plainly)

The current renderer (three.js + Remotion, WebGL on a software rasterizer) CANNOT reach
reference-final quality for lighting: no GI, no volumetrics, no motion blur, and EEVEE-class
effects are out of reach. It CAN carry layout, captions, audio, and pre-viz — that is what
HERO-1 demonstrates.

### Proposal (needs your choice — nothing has been spent)

Render FINALS in Blender, keep this pipeline for beats/captions/audio/QA:

- **Local first (free):** install Blender 4.x headless into the project folder and benchmark
  Cycles-CPU at 1080×1920, 64 samples + OpenImageDenoise, on the hero scene. Expected on this
  6 GB no-GPU box: ~1.5–4 min/frame → 240-frame hero shot ≈ 6–16 h, a 60 s film ≈ 2–5 days.
  Viable ONLY as a one-shot proof, not for iteration.
- **Cloud GPU (recommended):** a single RTX 4090 spot instance renders EEVEE/Cycles at
  ~2–6 s/frame at 1080×1920. Providers: Vast.ai ≈ $0.30–0.45/h, RunPod ≈ $0.35–0.70/h,
  Lambda ≈ $0.50/h. Estimated: hero-shot benchmark ≈ 1 h ≈ **$0.50**; full 60–65 s film
  (≈1,950 frames) + iteration loops ≈ 4–8 GPU-hours ≈ **$2–6**; development with re-renders
  ≈ 20–40 GPU-hours. **Proposed cost cap: $20 total**, single spot instance, you approve the
  provider choice before anything is launched.

Say which route (local Cycles benchmark / cloud GPU with the cap above / stay on the realtime
kit with its limits) and I will execute.

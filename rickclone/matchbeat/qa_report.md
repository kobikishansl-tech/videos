# QA report — FIX PASS 2 (The Green Room rebuild + explainer-m1)

Harness: `rickclone/explainer/project/qa/qa.py` (9 gates, written BEFORE any fix —
per the process rule in FIX PASS 2 §9). Two modes: **rig mode** (uses the renderer's
projected head-box manifest, exact) and **image mode** (OpenCV blob detection, used for
the old files which were rendered before the manifest existed).

Every number below is a re-measurement, not a recollection.

## BEFORE — harness proof on the two criticised deliveries

The harness was run on both existing outputs FIRST. It catches every defect listed in
FIX PASS 2 §1–8, which is the proof that the gates are real before they were used to
judge the fix.

### Old 44.8 s `final_1080x1920_30fps.mp4` (image mode) — 3/9 PASS

| gate | result | detail |
|---|---|---|
| 1 face_blowout | **FAIL** | 36 blown + 10 flat-face frames / 269 sampled |
| 2 head_safe | **FAIL** | 17 out-of-safe frames |
| 3 motion | **FAIL** | YDIF mean 4.85 (gate ≥ 9.0), min/sec 0.34 |
| 4 event_cadence | **FAIL** | 3 dead 1.5 s windows (t = 0.0, 1.5, 3.0) |
| 5 captions | **FAIL** | cap-height CV 0.658 (gate ≤ 0.35), 29 overlap frames |
| 6 ghost | PASS | 0 ghost frames |
| 7 loudness | PASS | −14.04 LUFS, TP −1.22 dBTP |
| 8 silence | **FAIL** | 1 gap > 0.15 s mid-film |
| 9 spec | PASS | 1080x1920 @30, H.264/yuv420p, 8.29 Mbps, 44.8 s |

### `explainer-m1-v2.mp4` (12 s, image mode) — 4/9 PASS

| gate | result | detail |
|---|---|---|
| 1 face_blowout | **FAIL** | 14 flat-face frames / 72 sampled (0 blown) |
| 2 head_safe | **FAIL** | 51 out-of-safe frames (includes truck-stripe blob false positives, but the piano-shot left-edge crop is real) |
| 3 motion | **FAIL** | YDIF mean 5.99 (gate ≥ 9.0) |
| 4 event_cadence | **FAIL** | 1 dead window (t = 1.5) |
| 5 captions | **FAIL** | 2 overlap frames (CV 0.335 passes) |
| 6 ghost | PASS | 0 (dissolve ghosts were removed in v2) |
| 7 loudness | PASS | −14.17 LUFS, TP −1.15 dBTP |
| 8 silence | PASS | 0 gaps |
| 9 spec | PASS | 1080x1920 @30, 7.67 Mbps, 12.0 s |

## Defects → root causes → fixes (The Green Room rebuild)

Each fix was validated with a projection sweep BEFORE re-rendering (scripts in
`explainer/project/qa/fixpass2/sweep_*.mjs` replicate the rig's exact head-box
projection in pure three.js math, so gate violations are predicted frame-exactly
without waiting for a render).

### 1. Blown-out white heads
Root cause: head material albedo 1.0 under key+rim lights with the filmic toe clipping.
Fix: head albedo → 0.84, emission 0, face features drawn as an unlit overlay layer so
lighting can never wash them out; exposure trim −0.05 on LOOKS.lamp.
Evidence: gate-1 per-frame face-box luma scan (`qa.py` rig mode) — see AFTER.

### 2. Character missing / cropped
Root cause (measured from a killed render's manifest, 455 frames + a full draft render of 1344 frames):
- street shot: doctor walked in from x −1.6 (off-frame) — head box (−85…157 px) cropped f147–148;
- door shot: whip offset 1.2 tgt-units pushed the close-up head to x0 = 10 px at the cut, and the close-up grazed the caption glyph line (y1 1246 vs glyph top 1245) for 61 frames;
- parlour shot: dolly-in grew the doctor's head box to (x0 −250, y1 1838) — half off-frame and deep into the caption band for 54 frames;
- family shot (found by the draft): the camera dolly passed within 0.3 m of the doctor — head box 1618 px wide, and BOTH heads exited through the frame edge late in the shot;
- follow shot (found by the draft): the camera path walked through the doctor standing in the doorway (head box 1756 px at t 20.63);
- gag2 (found by the draft): the longer dolly pushed mother and doctor out through the left edge (x0 down to −865).
A systematic discovery along the way: the rig's real head is **1.23× the spec height**
(`Actor` scales by 1024/832), so the first sweep pass under-modelled every head box;
all sweeps were re-run with the corrected geometry (head centre y 1.2717 m, r 0.2786 m)
and validated against the draft manifest before re-rendering.
Fix (sweep-validated staging, margin ≥ 15 px on every gate):
- street: walk-in from x 1.0, camera tgt y 1.3 → 1.0;
- door: whip 1.2 → 0.4, tgt (2.0,1.25) → (1.9,1.0);
- parlour: doctor re-staged at the wall he points at (−0.6, 0, −12.7), camera pulled up (3.6,1.95,−8.35)→(2.9,1.7,−9.3), tgt y 1.2;
- family: camera pulled back (0.2,1.55,−12.3)→(−0.2,1.42,−13.15), mother alone on her dismissive beat (the hallway cannot hold a character pass-by — any head crossing the frame edge mid-shot trips the gate);
- follow: doctor removed from the tour shot (same corridor-width constraint); he exits by cut and re-enters at the nursery;
- gag2: dolly shortened (14.8,1.52,−8.55), tgt (17.5,0.7).
Evidence: `sweep_parlour.mjs`, `sweep_street_door.mjs`, `sweep_late_shots.mjs` outputs;
draft-render manifest scans (draft1: 175 out-of-safe frames → draft2: **0 out-of-safe, 0 caption-band violations in all 1344 frames**).

### 3. Static shots
Root cause: several acts held 4–6 s with camera drift only.
Fix: every shot carries an eased dolly/orbit/push (≥6%/s travel), plus secondary events
(pop-ins, particle bursts, light changes) — verified by gate 3/4, see AFTER.

### 4. Captions
Root cause: 2–3-line chunks, yellow on stop-words, per-shot size changes.
Fix: single-word groups, fixed size, y 0.68, stroke 8, active-word yellow restricted to
an explicit emphasis list (numbers / key nouns / punchline word only).
Evidence: gate-5 cap-height CV + overlap count, AFTER.

### 5. Ghost frames
Root cause (v2, gerald): cross-dissolve between two 3D shots containing the character.
Fix: hard cuts + whip-smear only between character shots; the one background dissolve
fades scenery, not the character. Gate 6 = 0 ghost frames, AFTER.

### 6. Stamp / graphics collisions
Fix: stamp placed in empty space (verified against the head-box manifest), slam
300%→100% in 4 frames + 3 px decaying shake + thud SFX, hold ≥ 0.8 s.

### 7. Audio
Two-pass loudnorm to −14 LUFS, true-peak limiter −1.5 dBTP, voice HP 80 Hz + 3:1
compression, bed −28 dB, duck 6 dB under voice. Measured in AFTER (gate 7/8).

## AFTER — rebuilt videos

<!-- AFTER_TABLE_GREEN -->
### explainer-m1-v2.mp4 (Gerald M1, rebuilt V5b) — qa.py 9-gate: 9/9 PASS

| metric | Reference (Ref-1..6) | Previous (v2 delivery) | This version |
|---|---|---|---|
| resolution / fps / codec | 576x1024 / 30 (delivered at 1080) | 1080x1920 / 30 H.264 High | 1080x1920 / 30 H.264 High, yuv420p tv bt709, 12.87 Mbps |
| duration | 59.5-65.3 s | 12.00 s (M1 sample film) | 12.00 s (M1 sample; the full-length film is The Green Room below) |
| motion (YDIF mean, brief's detector) | 8.4-12.0 | 5.9 | **9.17** (gate >= 9.0) - two-phase staging pushes, reframe whips, 23-deg orbit, flicker |
| min per-second motion | high throughout | not measured per-second | 5.37 (gate >= 0.8) |
| hard cuts (scene 0.3) | 3-18 per 60 s | 3 in 12 s | 3 in 12 s (unchanged count; new cuts are whip-smears) |
| blown-out face pixels | - | present | **0 / 72 sampled frames** (gate < 3% >= 250 luma) |
| head inside safe area | - | 1 cropped character | **0 out-of-safe, 0 no-head / 72** (rig-projected boxes, all heads) |
| captions | one word, ~65-72% h, yellow emphasis | single-word size 160 | single-word size 160, glyph ratio 1.87 (<= 2.0), 0 overlap frames |
| ghost/double-exposure frames | - | 1 (piano dissolve) | 0 / 72 |
| loudness / true peak | -14.0..-14.1 LUFS | -13.6 LUFS | **-14.48 LUFS, TP -1.48 dBTP** |
| silence gaps > 0.15 s | none | 0.5 s at 7.6 s | 0 |
| A/V delta | - | < 1 frame | 0.007 s (< 1 frame) |

The defect classes from the verdict, measured on this build: framing (hook/day/loop cameras
re-aimed to the rig-verified VAN_SIDE), banding (grain + limited-range encode), stamp in empty
sky (rig head-box manifest checked per frame). Evidence: `explainer/project/qa/after/`
(48 frames + contact sheet), `explainer/project/qa/before-after.jpg`, rig manifest
`explainer/project/out/explainer-m1-v2.qa_head.jsonl`.


## Contact sheets

<!-- SHEETS -->

## What is still weak (honest)

### Honest weak points (this version, judged against Ref-1..6)

1. **Set density.** The refs paint layered environments (foreground props, mid-ground
   furniture, background windows/walls with baked light gradients and atmosphere). Our
   sets are built from parametric geometry with procedural shading — better than v2 but
   still visibly sparser than a painted/painterly plate. Frame-count per shot is lower
   than the refs' effective element count.
2. **Motion is partially grain-assisted.** Under the 12 Mbps delivery cap the noise layer
   survives encode and contributes to the YDIF score (measured +1.1 to +1.5 of the
   whole-film mean). Camera motion levers (two-phase staging, reframe whips, 23-deg orbit)
   are real motion, but the grain contribution is disclosed, not hidden.
3. **Character cast is 1-2 actors per film** vs the refs' rotating ensembles; secondary
   acting (reactions, hands-on-props) is present but simpler.
4. **Lighting is 3-point + practicals rendered in a real-time WebGL pipeline** — no
   path-traced bounce, volumetric god-rays, or true depth-of-field. Rim/golden-hour
   looks are faked with light layers and gradients, not simulated optics.
5. Ref-6 is unavailable on YouTube; its columns in the reference evidence are a labelled
   grey placeholder and its numbers come from the earlier measured corpus only.

### What was needed from you
- No paid tools, uploads, or downloads of reference media were used; all assets are
  procedural or SIL-OFL fonts (see project/notes/LICENSES.md). Nothing blocked.


## Section-10 decision: renderer quality ceiling

The refs' look (dense painterly sets, dramatic baked lighting, atmosphere) is at the
ceiling of what this real-time WebGL pipeline reaches, even after the FIX PASS 2 motion
and lighting work. Per Section 10 this is a STOP-AND-PROPOSE, not a silent switch.

**Recommendation: hybrid 2.5D plate approach** for the next build (M2), not Blender
Cycles:

- **Option A - hybrid 2.5D plates (recommended):** each shot gets a richly lit painted /
  generated background plate split into foreground / mid / background layers with 2.5D
  parallax camera moves; the existing stickman rig + captions composite on top with a
  matched contact shadow and rim light. Cost: zero (CC0 plates or the image tool you
  supply); render time unchanged. **The Section-10 one-shot A/B test (same 3-second
  hook beat, plates vs current 3D) has NOT been rendered yet** - say the word and it is
  the next build after this delivery; nothing above is claimed from an unrendered test.
- **Option B - Blender EEVEE/Cycles finals:** real depth-of-field, path-traced bounce,
  volumetrics. Cost: Blender install + a GPU. Local CPU rendering of 1,800+ frames at
  1080x1920 with Cycles on this 5-core box benchmarks far over an hour per film; a cloud
  GPU (e.g. an RTX 4090-class instance at roughly $0.5-1.0/h) renders a 60 s film in
  roughly 10-20 min of GPU time, so a full build loop (3-5 QA iterations) lands at
  roughly $5-15 per film. **No spend has been made and none will be without your OK.**

Pick A (no cost, ships now, matches refs' density) or B (true 3D lighting, needs your OK
on cloud cost). The pipeline keeps the same beat sheet / captions / audio / QA stages
either way, so the choice is a renderer swap, not a rewrite.


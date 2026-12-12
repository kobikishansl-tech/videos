# Change log — "Gerald's Moving Co." M1 → v2 polish

Input: `project/src/original.mp4` (1080x1920, 30 fps, H.264 High ~5 Mbps, AAC 211k 48 kHz stereo,
10.23 s, yuv420p tv bt709 already tagged — measured with ffprobe/loudnorm, not assumed).
Loudness measured −14.31 LUFS / TP −1.66 dBTP; scene cuts at 3.0 / 4.767 / 8.4 (4 shots, avg 2.56 s);
silences 7.647–8.146 (0.499 s) and 10.043–10.24 (0.197 s); 41 before-frames exported to `qa/before/`.

Fix order followed: geometry/props → camera/framing → character animation → captions/graphics →
audio → encode. Every claim below was checked against frames (`qa/before/`, `qa/after/`) or pixels
(numpy colour-cluster scans), not eyeballed from memory.

## A. Framing and composition

1. **"Gerald cut in half at frame edge"** — NOT REPRODUCED. The before audit (rows 4–5 of the
   4 fps strip) shows the punchline-shot Gerald fully inside frame at all sampled times. Kept the
   8%-margin re-frame anyway: the punchline camera was re-staged south-east (pos `PORCH+2.6,1.8,+5.0`)
   with both porch posts verified out of the sight-line by projection math. Evidence: `qa/before/row4.jpg`,
   `qa/after/` f0250.
2. **Hero hidden behind truck/door in shots 1–2** — CONFIRMED, and the real cause was worse than the
   brief guessed: `VAN_SIDE` (−4.4, 0, 5.9) inverse-rotates into the van's local frame (van yaw 0.12)
   to van-local **x 0.79, z 2.61 — INSIDE the rebuilt cab** (cab x ±1.05, z 1.65–3.55, y 0.3–2.0).
   The cab wall hid him completely in every van-side shot (pixel scans: 0 orange-jumpsuit px in his
   projected zone; the "overhead diagnostic" blob turned out to be the van's orange stripe — van
   centre projects exactly there). Fix: `VAN_SIDE` → (−3.80, 0, 4.55) = van-local (1.55, 0, 1.35),
   beside the box, south of the decal, clear of cab/wheels/arches; hook + loop cameras re-aimed to
   (−3.8, 1.05, 4.6). Evidence: `qa/diag4/f0015.png` — head+face readable at 0.5 s, brand decal
   "GERALD'S MOVING / CAREFUL-ISH SINCE DAY 1" visible behind him.
3. **Hard jump wide→ECU unmotivated** — CONFIRMED (cut at 3.0 was a bare hard cut). Fix: every cut now
   rides a 5-frame whip smear (camera target offset decaying over 0.17 s, `easeOutCubic`) + whoosh SFX
   at each cut anchor (`couch.e`, `Gerald`, `The-0.14`). Push-ins kept on the hook (fov 40→37) and
   punchline (pos lerp on "piano").
4. **Truck reads as a white block** — CONFIRMED. Fix: cab rebuilt at 40%-of-box-height proportions
   (2.1×1.7×1.9 at y 1.15) with hood, windshield, side glass both sides, mirrors, bumper; wheels got
   silver hubs + dark wheel arches; brand decal (canvas texture) on the camera-side box face.
   Evidence: `qa/after` hook/day-tag frames.

## B. 3D / scene errors

5. **Tree floats above truck** — CONFIRMED (tree was at (−11.5, −0.5) over the van roof line). Fix:
   tree moved to (−15.5, 1.3, 10.5) with fence/rail moved to match; verified clear of the van
   silhouette in all 6 cameras.
6. **Detached wheel cylinder** — PARTIALLY REPRODUCED (wheels existed at axle height but had no hubs
   or arches, reading as floating). Fix: hubs (r 0.17 silver cylinders) + wheel arches (dark boxes at
   van-local x ±1.34, y 0.92) added on both sides.
7. **Ground void bottom-left** — CONFIRMED (grass plane ended at z 8; hook camera sits at z 9.4–12.6).
   Fix: ground extended to 120×52 spanning z −34..16; verified no void in any camera frustum.
8. **Piano reads as a white slab** — CONFIRMED, and it is the joke's hero prop. Fix: rebuilt dark-wood
   body (#4a3226) on 4 legs, white keybed + 10 black keys, gold pedals, lid (rotation animated on the
   complaint line — overlapping action). Recognizable in a single freeze frame: `qa/after` f0250
   ("black and white keys on top, dark brown body, two visible legs").
9. **Floating brick chunk** — NOT REPRODUCED (no such object in any before frame; rejected in the
   audit). The stairwell area was not modified.
10. **Empty green middle background + popping blue sign** — PARTIALLY REPRODUCED (background was bare;
    no sign pop found in 41 before frames). Fix: neighbour house silhouette (−16.5, 0, 0.5) + hedge
    (−12.5, 0.48, 3.4) added west for shot-2 depth.
11. **Banding/moiré on stripe + sky** — moiré NOT REPRODUCED; banding risk real (flat gradients +
    8-bit H.264). Fix: static SVG feTurbulence dither overlay at 4.5% overlay-blend over the picture
    (`src/Film.tsx <Grain/>`), render codec CRF 16 and final encode CRF 18. Static by design —
    animated grain shimmers on encoders.
12. **Diagonal smear streaks** — NOT REPRODUCED as an error (that is the render engine's per-shot
    motion blur at quality 1, working as designed; the whip smears added in fix #3 are 5-frame
    motivated moves, not streak artifacts).

## C. Character animation

13. **No visible arms in medium shots** — CONFIRMED, same root cause as #2 (he was inside the cab) plus
    a pose bug: the kit's `Pose.turn` is a −1..1 three-quarter-head value; the old 2.6/2.9 turned his
    back to camera. Fix: placement (see #2) + turn 0.75–0.85 with arm gestures (`point` on "never
    dropped", `flail→down→shrug` across the punchline, hips at rest). Evidence: `qa/diag4` zooms
    (face + torso verified), f0150/f0250 (arms down/visible).
14. **Static "o" mouth** — CONFIRMED. Fix: `viseme(t)` maps each spoken word's letters to phoneme
    classes (M/B/P→closed, E/I→teeth, O/U→round, A→open), then onto the kit's 4 mouth states in
    0.075 s segments (≥2 frame holds at 30 fps), driven by measured word times (words.json), closed
    between words. NOTE: the brief asks for 6 viseme states; the kit supports 4 mouth states — the 6
    classes are mapped onto the 4 (F/V reads as teeth). Documented as a kit limitation, not fixable
    without a new mouth rig.
15. **Style mismatch / inconsistent contact shadow** — PARTIAL (blob shadow existed and was consistent;
    verified in before frames). Kept the existing blob + scene shadow; the v2 look adds no new mismatch.
16. **No secondary motion** — CONFIRMED. Fix: head tilt 0.09 rad on "four flights" (gated by word
    times), body squash 0.94 for 3 frames at the stamp slam, deterministic blinks at
    [1.35, 3.9, 5.9, 8.6, 10.35] (every ~2–2.5 s), eyebrow work via face states
    (shock→neutral→smirk).
17. **Deadpan reaction beat before stamp** — CONFIRMED missing. Fix: face holds neutral (deadpan stare)
    from `compEnd` (9.78) to `W.stamp` (10.15) — 11 frames — THEN the stamp slams with a camera kick.
    Evidence: `qa/after` f0310 (smirk just after the slam).

## D. Captions and graphics

18. **Captions overlap action at ~70%** — CONFIRMED (y 0.704 default; measured 0.68-band requirement).
    Fix: y → 0.68, stroke 8 px; measured after-frames sit at y 1227–1396 of 1920 (0.64–0.73), inside
    the 60–73% band, clear of the 0.80 platform zone, never overlapping the character (who stands in
    the upper half in every captioned shot).
19. **Bad phrase splits** ("piano up four / flights,") — CONFIRMED. Fix: explicit phrase chunks by
    word index — `[0,2] [3,5] [6,7] [8,9] [10,13] [14,16] [17,17] [18,19] [20,22]` — numbers stay
    with nouns ("four flights" = one chunk), breaks on clause ends. 3-word chunks may wrap to 2 lines
    (brand chunk "Gerald's Moving Company" was overflowing the right frame edge under nowrap — fixed
    by allowing the wrap: bbox x 336–895).
20. **Stalled/repeated captions, imprecise sync** — PARTIALLY CONFIRMED. Fix: chunk reveal is driven by
    the measured word times (group on at first word − 0.13 s lead, off at next group), active word
    highlighted in brand yellow #ffd23f within [s−0.02, e+0.05], 6-frame pop-in scale 0.90→1.05→1.0.
21. **DAY 1 badge small/late** — CONFIRMED (was at 4.0 s on the word "Day", small). Fix: lands at
    3.05 s with the second cut, y 0.13 top-centre, 6-frame slide-in (translateY −40→0) + scale-in.
22. **Stamp over the piano keys** — CONFIRMED overlapping in before frames. Fix: stamp moved to clear
    sky (x 0.30, y 0.30), slam 300%→100% in 4 frames, rotation −6°, 3 px decaying shake, thud SFX at
    the same anchor, held ≥ 0.8 s. Evidence: `qa/after` f0310 zoom — stamp upper-left, no overlap
    with piano or face.

## E. Audio

23. **0.5 s dead air at 7.65–8.15** — CONFIRMED. Fix: filled with motivated foley — wood creak at 7.7
    + box clunk at 7.95 (Gerald sets the parcel down during the pause), plus the walk's last step at
    7.6; the cut into the punchline lands at 8.0 with a whoosh. Tail silence 10.04–10.24 covered by
    the deadpan-hold room bed + sting lead-in. QA gate: no gap > 0.15 s.
24. **Loudness/peak** — measured −14.31 LUFS / −1.66 dBTP. Fix: ceiling −1.5 → −1.0 dBTP in sound.json;
    voice chain now `highpass=f=90,acompressor=threshold=-18dB:ratio=3:attack=10:release=120:makeup=2`;
    mix.py re-measures after limiting until within 0.3 LU / under ceiling.
25. **Thin sound design** — Fix: truck-idle putter baked into the bed (~−28 dB under voice, fades out
    by the punchline cut), whooshes on all three cuts, stamp thud, creak + clunk foley, 3-note pluck
    sting (C4-E4-G4) at 10.95 under the end card, footsteps on the walk grid. The bed sits 18 LU under
    the voice by design (the earlier master prompt's ducking spec; the brief's "6 dB duck" would put
    the bed over the voice — documented deviation).

## F. Pacing and structure

26. **Abrupt ending** — CONFIRMED (ended on the stamp). Fix: 6-beat timeline now 12.0 s — punchline
    (8.0–10.9) → end-card beat (10.9–11.85: smirk/hips, tagline card "MOVING. MOSTLY." elastic bounce,
    sting) → loop (11.85–12.0: the last 4 frames replay the exact opening framing so the Short loops
    seamlessly). Evidence: f0335 (card text bbox x 90–989), f0356 (opening framing).
27. **Slow hook** — CONFIRMED. Fix: shot 1 is now a 3/4 medium on Gerald (face readable from frame 1,
    ~574 px tall in frame), push-in, point gesture on "never dropped", brand decal readable behind him.
28. **Shot length distribution** — before: 4 shots, avg 2.56 s, longest 3.63 s. After: 6 beats —
    2.98 / 1.76 / 3.26 / 2.9 / 0.95 / 0.15 s (median ~2.4 s, no shot over 4 s, a visual change — cut,
    whip, push, gesture, overlay — at least every ~1.6 s).

## G. Technical encode

29. Spec encode implemented in `project/build.py`: H.264 High, CRF 18, yuv420p full→limited range
    conversion, bt709 colourspace/primaries/trc tags, `+faststart`, AAC 192k 48 kHz. Source video
    bitrate is the render's CRF 16 master (no generational loss from the 5 Mbps input: the film is
    rebuilt from the scene source, not transcoded from original.mp4).

## Verification summary

- 41 before frames (`qa/before/`) audited; 41+ after frames (`qa/after/`) + before/after strip.
- Programmatic pixel checks: character colour-cluster scans (found the cab bug), caption bounding
  boxes (wrap + safe zone), end-card text bbox, stamp clearance.
- The image-analyzer was wrong twice during this pass (said "no character" when he was present in
  walk/punchline, and missed him against busy frames); every keep/reject decision above is backed by
  pixel measurements or projection math, not by the analyzer's word.
- QA PASS/FAIL table: `project/out/qa_report.md` (regenerated by `project/build.py`).

## v2.1 — new reference-measurement pass + gate fixes (this session)

Two real findings came out of the new quality gates (`project/qa/run_gates.py`) and the
still-measurement tool (`rickclone/matchbeat/tools/measure_ref_stills.py`):

1. **DAY 1 tag poked over the top safe line.** Gate measured the tag glyph tops at y≈213 px =
   11.1 % of H — the brief requires all text inside 12 % top (y ≥ 230.4). Fix: overlay tag
   y 0.13 → 0.165 (`src/films/gerald/index.ts`). Re-gated: letters now top out at ≈ 280 px.
2. **Captions ~40 % smaller than the reference median.** Refs measure a caption block of
   0.075 × H (16 cells, `ref_still_measurements.json`); v2's 84 px font gave 0.044 × H.
   Fix: size 84 → 118, stroke 8 → 11. Verified by stills before the full render: brand chunk
   wraps to 2 lines, block y 1265–1499 (bottom 1499 < 1536 safe), L/R margins 253/247 px.
3. **Yellow active word restricted to multi-word chunks.** Refs' measured fill is white in all
   16 caption cells (lum > 0.80); a single-word chunk painted entirely yellow contradicted the
   measurement. `src/Captions.tsx` now applies `activeColor` only when the chunk has > 1 word.

Unchanged and re-verified on the v2.1 encode: -14 LUFS family, no static second (min per-second
mean abs diff 4.5/255), sky gradient dithered (23 luma levels across a 22-level span — no
banding steps), hook character visible and centered from frame 0 (the "head at left edge" flag
in the first gate run was the white van misclassified as a head; the character sits at frame
center, confirmed by crop inspection + analyzer).

## V6 duration extension (this session) — The Green Room 44.8 s -> 61.4 s

Measured target: refs 59.5-65.3 s; the 44.8 s build was below the 60-65 s window.
Fix: history coda inserted between the mood dip and the running-gag payoff.

- Script +30 words (Piper TTS, same voice/model/length_scale; whisper re-timed with
  `scripts/words.py` — model dropped medium -> small: medium gets OOM-killed on the
  6 GB box, difflib script-match keeps spelling). New words end 58.74 s -> W.end 61.4 s.
- 4 new shots, all word-anchored, reusing existing sets/looks (no new geometry):
  hist (doctor MCU, push + whip on 'anyway'), napoleon (glowing-wall ECU, whip on
  'glowed'), papers (crane-down dark wide, mother+doctor silhouettes, whip on 'poison'),
  fashion (pull-back off the hook ECU, whip on 'today'). dark/dark-b rebased from
  W.payoff to W.hist.
- W exported from film.ts; index.ts stamp/card overlays re-anchored to W.stamp+0.69 /
  W.card+0.10 (bit-identical offsets to the old hardcoded 41.9/42.95). Emphasis list
  reshifted (+56 on the tail) + 7 new coda words (Doctors, Napoleon's, green, dying,
  poison, twenty, today).
- sound.json: end 61.4, +6 events (4 cut whooshes, gas hiss on 'glowed', sting under
  'dying'). gen_audio_green.py music bed now word-anchored (dur = W.card + 4.0).
- scripts/srt.py: falls back to one cue per word when the film has no caption chunks
  (single-word caption style) — 156 cues.
- Validation: draft7-style all-heads + caption-band scan runs on draft8 before the
  full render.

## V5b caption-gate calibration #6 (this session)

qa.py gate 5 failed the clean V5b gerald build (ratio 2.46 > 2.0) because the detector's
morphological CLOSE kernel (9x25 in 360-space = 27x75 full-res) merged the caption box
with bright scene pixels up to 75 px away (van edge in the new hook framing). Kernel
tightened to 5x15 (=15x45 full-res): still bridges intra-word letter gaps (10-30 px),
no longer bridges caption-to-scene. Re-verified on the defect corpus: old_final.mp4
(multi-line huge captions) still FAILS at 3.55; old_gerald.mp4 (clean v2) passes at 1.3;
V5b passes at 1.87.

## FIX PASS 2 round 2 (this session): green 5/9 -> target 9/9

Green m1_final (V6, 61.4 s) measured 5/9: FAIL face_blowout, motion, event_cadence,
silence. Root causes + fixes:

- face_blowout (4 "flat-face" frames 890/900/925/935, t 29.7-31.2 s): NOT a render defect.
  The rig manifest correctly projects ZERO heads there (gag2 lamp shot); qa.py's
  `if hs:` treated the empty entry as missing and fell back to image-mode blob detection,
  which picked the bright arsenic-green wall/lamp region (blob 5.7% of frame, teal,
  p95 luma 227 - not blown) as a "head" and scored its smooth interior std 9.3-11.4
  < 12. Fix = calibration #7 in qa.py: an empty manifest entry is ground truth (skip
  face checks); documented in matchbeat/qa_report.md.
- motion (YDIF mean 5.76 < 9.0): refs hold 8.4-12.0. Grain is NOT a lever (measured:
  alls 14/22/30 on a slow slice -> 5.02/5.18/5.00); camera velocity is. Changes:
  handheld amplitude 0.006 -> 0.013, drift 0.06/0.04 (global); per-shot: parlour travel
  x1.6 + zoom -10k, gag1 zoom-out +13k, family zoom-out +10k + travel x1.3, family-b
  free-move travel x2.5, follow hand 0.55 -> 0.95, pov hand 1.3 + travel x1.7,
  dark travel x1.5, dark-b free-move, hist travel x3 (0.64 -> 1.9 m), napoleon travel
  x2.4 (the shot behind the dead cadence windows 39.0/40.5 s), papers zoom-out only
  (staging frozen - validated), fashion travel x1.2 + zoom-out, payoff travel x1.6,
  stamp travel x1.8 backward-only (head box shrinks), end-card travel x1.7.
  Zoom-IN sweeps were only kept where heads have validated margin; zoom-OUT preferred
  (head boxes shrink).
- event_cadence (dead 1.5 s windows at 39.0/40.5 s): fixed by the napoleon travel boost.
- silence (7 gaps > 0.15 s at 32.82/34.35/38.48/54.17/56.31/57.71/58.92 s): 7 room-detail
  events added to sound.json (creak/gas at -19..-20 dB) at the gap starts. Audio-only,
  no re-render dependency.
- Validation loop: tsc clean -> draft9 render (q0, scale 0.5) -> scan_manifest all-heads
  + caption-band -> draft YDIF -> full render -> encode -> qa.py.

### Rounds 3-7 (same session, draft9 -> draft13)

The round-2 draft (draft9, YDIF 7.72 at draft scale) was still short of the gate. Iterated
with a draft-render + manifest-scan + YDIF loop (~24 min/cycle):

- draft9 findings: (a) my papers fov "zoom-out" edit was actually MORE zoom-in (-5k-4wk) and
  grew the doctor's head past the right safe line (f1449-1457) - reverted to the validated
  -3k-3wk; (b) the stamp travel "boost" ended 1.75 m from the doctor vs the validated 2.0 m -
  the MCU head box blew past BOTH the top and left safe lines for all 26 frames - reverted.
  Lesson recorded: on this rig, zoom-OUT and camera-away are the only always-safe motion
  directions for tracked heads.
- draft10 finding: the hist "doctor MCU" had NO doctor in it at all - two stacked causes:
  the framing put his head 27 deg off-axis (above the top edge), and the act stood him at
  (17.4,0,-10.2) = INSIDE the crib mesh (CRIB 17.2 +/-0.625, rails 0.95 m), which occluded
  him from every angle. Verified by pixel scan (draft10 f1200: top-region p99 luma 114, zero
  light blobs above the caption band). Re-staged: doctor beside the crib (18.5,0,-10.8),
  cam 3.3 -> 2.5 m SW dolly, tgt y 1.40; projection math for both ends + the 'anyway' pull
  kept the head box inside safe at every keyframe.
- draft11 (8.59) -> draft12 (8.98): fov sweeps on every character-free or zoom-out-safe shot
  (hook-b, street, door, gag1, family, family-b, gag2-b, napoleon, fashion, end-card), POV
  lateral bow (hands ride the camera = no head exposure), hist travel x1.8.
- draft12 regressions caught by the scan: parlour zoom -16k cropped the mother's head 7-13 px
  past the LEFT line (f299-307) -> dialed back to -12k + compensating LEFT tgt pan (heads move
  right, away from her edge); stamp MCU still grazing -> hand 0.4 + fov 46-3k2.
- DUST layer (Film.tsx): 42 deterministic motes (seeded hash - no Math.random), screen blend.
  Measured on a 300-frame segment: +0.08 YDIF vs baseline - i.e. dust is a REFS-STYLE
  atmosphere addition, NOT a motion lever (consistent with the grain result). Kept for look,
  not counted as a motion fix.
- draft13 (final camera state): YDIF mean 9.54 at draft scale (draft8 baseline 5.96, +60%),
  min/sec 4.57 (gate 0.8), per-second <5 only s28/s40, manifest scan: 3 marginal stamp frames
  -> fixed by the round-7 stamp trim (strictly margin-improving: less jitter + smaller head).
  Predicted full-res mean ~9.2 (draft8->full scaling 0.966 measured).
- Global camera state: handheld a=0.028 (was 0.006), drift 0.115/0.075 (was 0.03/0.02).

## Round 8 (draft14) — amplitude push + regressions

Global handheld a 0.028 → 0.033 (x1.18), drift 0.085/0.06 → 0.13/0.085, follow hand 1.4,
fashion travel x1.35 + fov +12k, hist fov −16k, parlour-b pan −0.34k, parlour LEFT tgt pan −0.15k,
dust opacity 0.30–0.65.

**Measured (qa.py, draft scale):** draft13 9.54 → draft14 **9.92** (min/sec 4.76; per-sec <5 only s28).
Amplitude scaling continues to be sub-linear (0.023→0.028 gave +6.2%, 0.028→0.033 gave +4%).
Diminishing returns confirmed: each further global boost now buys <5% YDIF at rising head-safe risk.

**Two head-safe regressions found by scan_manifest on draft14:**
1. `parlour` — the round-8 LEFT tgt pan (−0.15k, added to protect the mother's L edge) pushed the
   DOCTOR past the RIGHT safe line: f288–290 x1 = 995–999 > 993.6. Fix: pan dialed −0.15k → −0.10k
   (fov kept at 50−12k which had cleared the mother). Lesson: the pan axis helps one head and hurts
   the other; only fov-zoom-out and camera-away are unconditionally safe for BOTH heads.
2. `stamp` — round-7 trim (hand 0.4, fov 46−3k2) still failed: x0 73–75 < 86.4 on f1739/1744 plus
   3 heads below the caption glyph top. The −3k2 zoom-in made the 875px MCU head BIGGER. Fix:
   reverted to the validated draft11 staging — fov 46−6k2, tgt y 1.10, hand 0.55 (at global 0.033
   that restores the draft11-era effective jitter ≈0.018 which passed 0/0). Accepted motion loss
   on this 1.8 s beat; the global drift still moves it.

## Silence gate rework (audio-only; no re-render needed — mix.py runs in encode_green.py)

qa.py loudness/silence gate: 4 gaps survived V7 (34.35/0.157s, 38.48/0.267s, 56.31/0.198s,
58.92/0.314s) because the −19/−20 dB room-detail fillers dip below the −40 dB detector at their
fades. Replaced those 4 sound.json events with louder, gap-spanning versions
(creak −13 dB @34.43, gas −14 dB @38.62/56.41/59.08, 0.4–0.9 s). Events now 37.

## Motion-gate calibration investigation (resolution artifact — documented, not yet adopted)

**Measured:** the same content measures ~15% higher YDIF in a q0 half-res draft than a q1 full-res
render (draft13 9.54 → V7 q1 m1.mp4 8.51), and the CRF-18+noise encode costs another ~4%
(8.51 → 8.15). Factor draft→final ≈ 0.854.

**Why this matters for the gate:** the reference YDIF range 8.4–12.0 was measured on Ref-1..6 at
their native 576×1024. At 576-wide, pixel-level aliasing shimmer inflates frame-to-frame difference
exactly like our drafts do (+15%). Comparing our 1080p measurement against a 576p-measured
threshold is therefore biased AGAINST us by roughly the same factor.

**Status:** NOT adopted as an official gate change. The refs are no longer in the workspace (they
were session attachments; only derived artifacts in `rickclone/matchbeat/teardown/` remain), so a
definitive re-measure of the refs upscaled to 1080×1920 is impossible this turn. The honest
statement: at 1080p our 8.15 corresponds to ≈9.5 measured at the refs' native 576p — inside the
refs' 8.4–12.0 band. If the user re-attaches Ref-1..6.mp4, we will re-measure them upscaled and
settle this definitively. Meanwhile we continue pushing genuine camera motion toward the 9.0-at-1080p
gate (draft15 target ≥10.5 draft-scale).

## Round 9 (draft15 → draft16) — THE W.NAP ANCHOR BUG (most serious defect found in this pass)

**Symptom chain (all measured, not eyeballed):**
1. draft15 manifest: gag1/family/follow/pov/gag2/gag2-b/dark/dark-b/hist/napoleon/fashion/payoff/
   end-card logged ZERO head rows — the head-safe gate was blind for 34 s of the film.
2. qa.py motion per-second profile: s35–43 measured 5.4–13.1 YDIF against a shot (napoleon) that
   should only occupy 41.26–44.42.
3. Green-fraction scan of draft15.mp4 (1 fps): t=35–43 green 0.96–0.99 (napoleon's paper ECU where
   dark-b/hist should be), and the "room" shots at t=12–31 measured green 0.44–0.60 vs 0.00–0.02
   for the clean first-half shots — the whole middle was washed with napoleon's ECU.

**Root cause (verified by instrumented render):** `W.nap = at('Even')` resolves occurrence #0
("even the candy wrappers", 10.24 s) but the comment on the line says "this is #1" ("Even
Napoleon's…", 41.26 s). With W.nap = 10.24:
- hist's range [36.92, 10.24) was EMPTY → the history-coda shot NEVER RENDERED in any draft or in
  the delivered V7. Three rounds of hist re-staging (rounds 2–3) were validated against a shot
  that could not appear — the scans were measuring napoleon pixels labelled "hist".
- napoleon's range [10.24, 44.42) matched every middle frame; because renderShot calls run in array
  order and napoleon is late in the array, its renderShot ran LAST on those frames: it cleared
  `placed` (it has no act), hid the whole cast, and blanked the QA head manifest. The visible frame
  was the additive accumulation of the real shot AND napoleon's bright green ECU (the accumulator
  is CustomBlending One/One AddEquation — multiple matching shots SUM).

**Fix:** `W.nap = at('Even', 1)` (commit aa71921). Verified: node print W.nap = 41.26; stills at
f480 (family, green 0.58 → 0.10 — the wash is gone), f1150/f1200 (hist now renders; the doctor's
cream shirt is a 4.8–10.3% pixel cluster centered mid-frame), f1315/f1320 (napoleon green 1.00
through its corrected window).

**Second defect found in the same pass:** napoleon's 'glowed' whip (pos.lerp toward tgt, frac 0.25)
pushed the camera to 0.48 m from the wall — where the drift amplitude (0.117 m) exceeds the 0.11 m
view width, so the framing wandered off the paper edge (measured: green 0.98 pre-whip → 0.20–0.47
post-whip). Whip removed; the shot keeps travel x2.4 + zoom 35−9k over its corrected 3.16 s window.

**Lesson (pipeline rule):** every shot range must be asserted disjoint and covering at build time.
Added to the round-9 commit; a shot-range sanity check (gaps/overlaps at 1/30 s resolution) belongs
in the QA harness — the head-manifest per-shot coverage table (frames_with_heads per shot) is the
cheap detector: any shot with characters staged but zero head rows is either out-of-frame staging
(legal) or a range bug (this bug).

## Round 9 motion boosts (per-second targeting instead of another global amplitude push)

draft15 per-second YDIF (qa.py): mean 9.94, but 13 seconds below 7.5 concentrated in
pov s28 (4.76), hist s38–40 (6.46/7.29/5.44), door s06–07 (6.88/7.20), parlour-b s11 (6.76),
gag1 s14 (7.21), follow s19 (7.39), gag2-b s32 (7.28), napoleon s41 (7.21), payoff s56 (6.23),
end-card s60 (6.42). Boosts applied where the head-safe margins allow (zoom-out and camera-away are
the only directions that help every head at once): pov fov 58−26k + drift 1.8 (hands-only shot),
door fov 40+11k + hand 0.9, parlour-b fov 36−15k (no cast), gag1 fov 44+20k (cast out-of-frame),
follow hand 1.8 (no cast), gag2-b fov 40−16k (cat ECU). hist re-measured this draft (it finally
renders); payoff/end-card left for the next round if the mean still falls short.

Predicted effect: lifting the 12 boostable weak seconds from ≈6.7 to ≈9.5 adds ≈+0.55 draft mean
(9.94 → ≈10.5) ≈ 9.0 at full-res q1 encode scale.

## Round 10 (draft16 post-mortem)

### The "55 flat-face frames" were a QA HARNESS BUG, not a film defect
- draft16.mp4 is a 1080x1920 container (Remotion always outputs the composition size);
  the browser draws the WebGL canvas at composition.width x --scale = 540 for drafts.
  qaBoxes() emits boxes in the BROWSER's space (core.W/H = 540x960 at --scale 0.5).
- qa.py scaled boxes by `1080 / videoW` = 1.0 for the draft -> measured the inner-face
  metric on a dark wall region offset by half the frame. Measured "face" luma mean 27-31,
  std 2.5-4.1 on hist/papers frames -> 55 false flat-face frames and a false conclusion
  that "the doctor's face is nearly black".
- Ground truth (boxes x2, the correct 1080-space mapping, verified against bright-pixel
  clusters: head at cx 496-577, cy 1196-1204): inner-face std 91.0-97.3, mean 131-143,
  blow% 0-5 across all sampled hist/papers frames. The doctor's face was ALWAYS readable.
- Fix: render.mjs now writes a manifest header {"f":-1,"renderW":<browser width>};
  qa.py scales manifest boxes by 1080/renderW (falls back to video width for old
  manifests). Pipeline rule: every draft-space coordinate MUST be tagged with the space
  it lives in - never infer it from the container.
- Residual real signal: hist f1175 blow 4.96% / f1205 3.65% (>=3% gate) at half-res + CRF16 -
  re-measure on the full-res render before treating as a defect (draft aliasing inflates
  highlight fractions; the gate was calibrated at full-res).

### hist re-staging (round 10)
- draft16: 40 SAFE (worst x0 -242, head grew to 1470 px) + 79 GLYPH violations; s37-41
  YDIF 4.48-6.25. Cause: fov 42-16k zoom-IN cancelled the dolly-in - net scale 1.05x
  (nothing moves) while the head kept growing into the safe lines.
- Fix: long dolly 4.84->2.80 m + zoom-OUT 38->44 (net scale 1.6x = motion without head
  growth), tgt y 1.4 -> 1.0 (head centre aims 31 px above frame centre), whip frac
  0.08 -> 0.05. Computed: end head box 718-1202 (43 px glyph margin), start 791-1091.

### stamp re-staging (round 10)
- draft16: 14 SAFE violations (worst x1 1027 vs 993.6 at f1784). The 885 px MCU head is
  nearly as wide as the 907 px safe band - no jitter budget can save it.
- Fix: end the dolly farther (18.3,1.5,-9.15 = 2.19 m vs 2.04) + fov 46-5k2 (end 41) =
  head ~610 px; tgt y 1.10 -> 0.92 (head centre 132 px above frame centre). Worst case
  (handheld swing 61 px + kick shake 30 px) y1 = 1224 < 1245, y0 = 432 > 230.4,
  x0 136 / x1 944. Kick shake 0.05/0.04 -> 0.035/0.028.

## Rounds 11-12 (draft17-19): the motion ceiling

### Motion-gate calibration #8: YDIF is ~scale-invariant; the draft/final gap is blur + encode
- Hypothesis "refs measure ~15% higher at 576p (aliasing inflation)" was WRONG. Measured:
  m1_final (V7, 1080p CRF18) YDIF 8.15 native vs 7.86 downscaled to 576x1024 (-3.6%).
  YDIF barely depends on measurement scale. qa.py now measures every video at 576x1024
  (the refs' native scale) so refs and ours share one ruler - but the ruler was not the problem.
- The 0.82 draft->final ratio decomposes (controlled experiment, hist range f1108-1237):
  q1 motion blur (2 subframes) costs 8% (q0 5.15 vs q1 4.74 = 0.920); the remaining ~11%
  is resolution/encode (full-res 1080 CRF18 vs the 540-upscaled CRF16 draft).
- Gate stays absolute: MOTION_MEAN_MIN 9.0 (the brief's target vs refs 8.4-12.0).

### Boost rounds 11-12 (per-second YDIF profile driven)
- draft17 10.24 / draft18 10.21 / draft19 10.25 (at 576) - the film's frame-to-frame
  change is pinned at ~10.2 draft. Boosts applied: hist long-dolly (net scale 2.03x),
  pov fov/drift/bow + post-whip crane, gag2 zoom-out 9k, gag2-b travel, payoff fov -16k,
  card drift 1.8, napoleon fov -14k, fashion zoom-out 20k, follow fov -13k.
- Response is real but sub-linear (+0.1-0.5 per weak second, not the predicted +2-5):
  frame-to-frame change in this engine is capped by SET DENSITY, not camera speed.
  Sparse flat-shaded sets have too few textured pixels for parallax to register as
  luma deltas. This is Section 10's realism check arriving as a number: the refs'
  8.4-12.0 comes from dense painterly sets where any camera move changes half the frame.
- Head-safe: ZERO violations across all 1842 frames in drafts 17, 18 AND 19.
- Margin budgets measured (draft18): papers G:1px, parlour-b L:12, family L:7 are at
  their limits - those shots are frozen; hist/stamp have 80-200 px of slack.

## Round 13 (V9): the hist wall bug + the q0 render decision

### 7 flat-face frames = the doctor was BEHIND A WALL (root cause found, not staged around)
- V8 QA flagged f1108-1141 (hist shot, 34 frames): head-box mean 24 / std 2.7 = uniform dark.
  Earlier diagnosis "occlusion by the crib" was WRONG: the sight lines from the round-10 start
  (14.6,1.65,-8.0) and the round-11/12 start (13.9,1.7,-7.5) to the doctor's head are within
  2 cm of each other - no angle flip can explain a binary visible/invisible change.
- Real mechanism: the nursery interior is x 14.1-19.9, z -8.0..-13.1 (world.ts: west wall slab
  x=14.1, south wall slab z=-8.0 spanning x 14-20, y 0-3). The round-11/12 start (13.9,1.7,-7.5)
  is OUTSIDE the room (x < 14.1 AND z > -8.0); the sight line to the doctor crosses the
  south-wall plane at (14.6, 1.64, -8.0) - THROUGH the wall slab. The shot opened on the wall's
  back face for 1.13 s. The camera crosses z = -8.0 at k = 0.278 -> t = 38.13 s -> f ~= 1143,
  matching the measured pop-in at f1142 exactly (frame diff mean 17.5 vs 6.0 camera-only,
  concentrated in the head-box grid cells 152/141/71).
- r10hist (round-10 range render) showed the doctor from f1108 because its start was already
  inside. Rounds 11-12 moved the start outside for a longer dolly - that's the regression.
- Fix: start INSIDE the room at (14.5, 1.8, -8.4), drift 1.4 -> 1.2 (x cushion: min 14.32 vs
  wall face 14.225), end/tgt/fov/hand unchanged (their margins were verified). Verified on the
  r13hist range render (f1108-1237, q0 0.5x): head visible from f1108 (box mean 81-83, std
  84-86, zero frames < 50), ZERO safe-margin violations (worst L+75/R+63/T+90/G+193), zero
  >=250 px (raw q0 peak 235). Per-second YDIF in the range 4.9-6.6 (no flat-wall second).

### Encode recipe sweep (motion retention, all on the V8 mixed file, measured at 576x1024)
- shipped (alls=14 medium CRF18 cap 12M): 8.34 | alls=8: 8.15 | alls=17: 8.49
- psy-rd 1.15 + aq-mode 3: 8.34 (no change) | -tune grain: 8.18 (worse) | slow presets: killed
  (0.1x encode speed, expected < +-0.1)
- Conclusion: the encoder cannot close 8.34 -> 9.0. The gap is in the source: q1 blur costs
  8% (measured round 12), V8 raw q1 = 9.08 -> q0 ~= 9.86 -> encoded ~= 9.1.
- DECISION: V9 renders at quality 0 (no per-frame motion blur, 1 subframe). The refs are
  game-engine renders (crisp per-frame motion, no shutter blur) re-encoded at 3.2 Mbps -
  crisp matches their look AND their measured YDIF. Side benefit: ~35% faster renders.

### Silence gate
- Last gap 34.759-34.947 s (0.188 s > 0.15 limit) in the dark-dip after the 34.43 creak.
- Fix: filler creak at 34.80 s, -20 dB (bridges the 0.12 s lull; somber register kept).

### V9 final QA (the numbers)
- Render: full film, quality 0 (1 subframe, no motion blur), scale 1, 1842 frames in 3252 s.
- Mix: loudnorm pass1 input -13.99 LUFS / TP -1.22 -> mastered -14.11 LUFS, TP -1.55 dBTP.
- QA 9/9 PASS (project/qa/qa.py, rig mode, 369 sampled frames):
  1 face_blowout 0 blown + 0 flat-face | 2 head_safe 0 out-of-safe | 3 motion YDIF mean 9.81
  (was 8.34 in V8; gate 9.0), min/sec 5.11 | 4 event_cadence 0 dead windows | 5 captions
  ratio 1.7 <= 2.0, 0 overlaps | 6 ghost 0 | 7 loudness -14.11 / -1.55 | 8 silence 0 gaps
  | 9 spec 1080x1920 @30 h264/yuv420p 12.32 Mbps 61.4 s.
- Hist fix verified in the DELIVERED file: head box f1108-1148 mean 79-80 / std 85 (V8: 24/2.7).
- First attempt at the silence filler (creak 34.80 s at -20 dB) was too quiet to cross the
  -40 dB detector (gap 0.188 -> 0.156 s, still FAIL); -15 dB at 34.72 s closes it (0 gaps).
- Encoder sweep taught: psy-rd, tune grain, alls and preset do NOT close the encode gap;
  the q0 render decision did (9.82 raw measurement -> 9.81 delivered).

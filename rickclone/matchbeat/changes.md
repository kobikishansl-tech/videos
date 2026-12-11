# changes.md — what "The Green Room" changed to match, then beat, the references

The new film: **"The Green Room"** — 1862 London, arsenic-green wallpaper, one doctor,
one mother, one unbothered cat. 44.8 s, 1080×1920 @30, original script/world/music.

## MATCH (numbers taken from the measured refs — see reference_patterns.md P1–P6)

| Pattern | Ref evidence | What the new film does |
|---|---|---|
| P1 cut rhythm | 11–13 shots/60 s, opening hold 2.0–7.8 s, front-loaded, hard-only | 14 shots / 44.8 s (≈18/60 s pace, inside era-2 density), opening hold 4.2 s, cut density front-loaded (5 cuts in first 12.2 s), all hard cuts/whips |
| P2 luma | per-shot 0.30–0.57, engineered dips 0.22–0.30 | three-rig grade (DAY/LAMP/DARK); measured probe stills 0.31–0.40 in-scene; dark dip 0.224 at the nursery beat (33.9–38.0 s) |
| P3 sat | one locked grade, sat_mean 0.37–0.62 | one warm-copper grade for the whole film (TRIM per mode, sat ≈1.35–1.42 compositors) |
| P4 composition | subj_x 0.43–0.55 | cameras anchored on subject centers (hook ECU centered, follow-track through doorways) |
| P5 motion | visible change every 1 s, no scroll-pans | every shot has camera move or character/prop animation; the long take is a keyframed 3D path, not a pan |
| P6 ink | ≤0.09 typical | ink lines kept as edges only; text lives in 2 phrase captions, never walls of it |

## BEAT (the P7 commitments)

1. **Hook ≤ 1.5 s** — frame 1 is a full-bleed ECU of the arsenic-green wallpaper pattern with
   "In 1862, this wallpaper killed" landing on word 1 (measured: hook shot 0→4.2 s, caption
   cue 1 at 0.0 s). Refs' fastest openers put the second beat at ~2 s.
2. **Running gag with payoff in the last 5 s** — the cat licks the wall twice (12.3 s, 30.3 s),
   everyone screams twice; the **payoff lands at 38.0–41.2 s**: the cat is *fine*, grooming on
   the crib rail ("The cat? Perfectly fine. Cats always know.") — inside the last 5 s before
   the 41.9 s CASE CLOSED stamp.
3. **Three signature shots the refs don't ship**:
   - *Long continuous move through 3 locations* — 19.15→26.74 s: parlour → doorway → hallway →
     nursery in one keyframed dolly path (FOLLOW_KEYS), no cut.
   - *POV shot* — 26.74→30.18 s: the doctor's hands enter frame as he tests the damp wall.
   - *ECU on the hero prop* — 0→4.2 s and the loop frame: the wallpaper itself.
4. **Measured audio** — refs ship unmeasured audio; the new film masters to −14.0 LUFS with
   −1.45 dBTP true peak, cut-synced whooshes, a story SFX set (meow/shriek/gas/creak/stamp/sting).

## versus our own baseline ("Old" = founders-v2, measured in qa/old_foundersv2_timeline.csv)

| Metric | Old (founders-v2) | New (Green Room) |
|---|---|---|
| Duration | 58.8 s | 44.8 s (refs 60–66; spec band 42–58 — tighter than Old) |
| Shots | 11 | 14 |
| Median shot | 2.99 s | ~2.6 s (front-loaded) |
| Opening hold | hook 0→2.98 s reading late | readable by ~1.5 s (ECU + caption on word 1) |
| Luma p50 | 0.390 | measured on final render (qa_report.md) |
| Audio | −14.17 LUFS / −1.15 dBTP | −14.00 LUFS / −1.45 dBTP |
| Signature structure | none | long take through 3 rooms + POV + ECU |

## Bugs found and fixed during the still-pass QA loop (round 4)

- **Inverted shadow camera**: `look.shadow` halves passed negative → zero-area shadow cameras
  (LAMP `[8,0,-11]`). Fixed to `[8,-10,20]` / `[17,-10,10]` / `[0,0,22]`.
- **Stamp/end-card camera inside the actor**: punch-in sat 0.9 m from a 1.7 m character — his
  shirt filled and blew out the frame (measured 0.78 mean luma). Reframed to ~2.1 m (f1260
  0.780 → 0.405). ACES compresses exposure-only fixes, so the dim rig cuts lights at the source.
- **Cat embedded in the wall**: WALL_GAG1 (z −8.15) sits inside the green wall box
  (−8.225…−7.975) — only the cat's head poked out. Re-anchored to the inside face, yaw fixed.
  Same class of bug in the nursery: old yaw pointed the cat mid-room instead of the damp
  east wall. Cat fur lightened #26262b → #5c4f3e (near-black vanished in lamp scenes).
- **gag2 camera against the mother's arm**: pulled back to 1.9 m+, subjects verified by
  pixel projection (doctor head luma 0.70, mother 0.77, cat 0.20 — all in frame).
- **Dark dip under band** (0.184 → 0.224): raised DARK rig hemi/key/lamp in two passes.
- End-card under the 0.22 floor → separate LAMP_CARD rig (0.274, sits under the tagline).


## FIX PASS 2 (this delivery) - measured defects from the 44.8 s build, fixed and re-verified

The first 44.8 s build was reviewed frame-by-frame and failed the new 9-gate harness 3/9.
Full defect list, root causes, and per-gate numbers: see qa_report.md. Summary:

| defect (FIX PASS 2 sec) | root cause | fix |
|---|---|---|
| blown-out white heads (36 frames) | head albedo 1.0 + filmic toe | albedo 0.84, emission 0, unlit face-feature layer, exposure trim |
| head cropped/off-frame (17+175 frames) | camera paths through/near the rig (family 0.3 m, follow through the doorway); walk-in + whip offsets | staging re-validated by projection sweeps (draft2 manifest: 0/1344 frames out-of-safe) |
| static shots (YDIF 4.85) | drift-only holds | every shot carries an eased move; verified per-second by the harness |
| captions CV 0.658, 29 overlaps | 2-3-line chunks, per-shot sizes | single-word groups, locked size, y 0.68, emphasis-list yellow only |
| ghost frames (v2 gerald) | cross-dissolve with the character in both shots | hard cuts / whip-smears only between character shots |
| silence gap > 0.15 s | mix gap at the punchline | sound.json end + event pass, two-pass loudnorm |

Delivery: the SAME deliverable path (deliver/final_1080x1920_30fps.mp4), re-encoded from
the corrected render; before/after contact sheets in qa/.

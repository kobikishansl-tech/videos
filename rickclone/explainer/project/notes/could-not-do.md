# What I could not do — and what I need from you

## Blocked on missing inputs

1. **`refs/Ref-1.mp4 … Ref-6.mp4` do not exist in this workspace.** Direct downloads of the
   reference channel return HTTP 403. Section 1 was therefore measured against our own
   Phase 1–4 teardown corpus (`research/ricks-clips-3000/`, 137 films) — same channel, same
   style era, measured with code. If you can attach the six files (or a working URL), I will
   re-run the measurement suite on the actual media and reconcile any numbers.
2. **Reference audio is unmeasurable** (frames-only corpus). Loudness (−16.8…−17.0 dB), peaks
   and SFX-per-10 s counts in the brief are user-supplied and marked unverified in
   `notes/reference-analysis.md` §7. With the ref files I can measure SFX event rates with
   silencedetect/onset detection.
3. **No voiceover source named for future episodes.** M1 reuses the existing Gerald take.
   For M2+ I need your voice file (or your OK for a specific local TTS voice) — per the brief
   I will not generate voice without your choice of voice file.

## Deviations (deliberate, documented)

4. **Blender 4.x is not used.** Rendering runs on our existing three.js + Remotion kit
   (`rickclone/explainer/src/engine`), which already produces the measured style (luma_p50
   0.380 vs corpus band 0.30–0.57; sat 0.593 vs 0.37–0.62). Blender headless + EEVEE on this
   6 GB sandbox is untested and likely to OOM at 1080×1920; the mapping table in
   `notes/reusable-pipeline.md` shows every brief stage has an equivalent here. If you want
   Blender EEVEE/Cycles output specifically, say so and I will benchmark it before proposing
   a cloud GPU plan with a cost cap (per your step-3 rule).
5. **Remotion render concurrency is capped at 4** (chrome OOMs on this box at higher; a full
   render is ~22–25 min).

## Known remaining style deltas (measured, not fixed)

6. **Words per caption.** Refs majority 1–3 word clusters per frame; v2.1 uses meaning-based
   phrase chunks of 1–4 words (the brief allows multi-word chunks explicitly). Single-word
   mode is a one-line change in `index.ts` (`chunks` → none, `words: 1`) + re-render if you
   prefer the reference default.
7. **Twist position.** v2.1 lands the punchline at 78 % of runtime vs the refs' 50–70 % band
   — a 12 s form compresses differently than the 60 s refs; flagged for the 60 s M2.

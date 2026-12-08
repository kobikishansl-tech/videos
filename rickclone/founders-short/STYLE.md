# STYLE.md — measured targets for the loop (founders-short)

Each target tagged: **(sb)** storyboard-measured from `research/ricks-clips-3000/`,
**(md)** metadata this fetch, **(inf)** inferred, **(kit)** kit capability.

## Story shape (targets)
| param | target | tag |
|---|---|---|
| length | 55–60s | (sb) film band 60–67s; Shorts safe |
| views/shots | 20–27 (median view 1.0–2.2s; visible-shot floor 12–13) | (sb) |
| opening hold | 2.0–7.8s, subject near center | (sb) |
| montage | dense cuts (≤3s views) first 40%; 8–20s holds in core; accelerate last 12s | (sb) |
| mood dip | exactly one engineered dark beat before the payoff | (sb) |
| transitions | hard cuts only, on narration beats | (sb) |
| VO talk share | ~80–90% of runtime | (inf) |

## Picture (targets)
| param | target | tag |
|---|---|---|
| per-shot luma | 0.30–0.57 mean; dips to 0.22–0.28 allowed ≤2× | (sb) |
| ink fraction | ≤0.05 | (sb) |
| saturation | 0.40–0.60, locked per film | (sb) |
| subject x | 0.43–0.55 | (sb) |
| change every 1s | diff ≥0.07: dolly/orbit/punch + character motion | (sb) |
| grade | dark violet/navy/brown-black grounds + warm accents | (sb) |

## Captions (targets)
~2–4 words/caption, bold geometric sans, low-center, lead VO slightly, high contrast. (inf)

## Sound (targets)
VO ~150–170 wpm; bed under voice with duck; SFX accents at cuts; one boom at the act turn. (inf)

## ours-measured-with (tool parity note)
Their numbers come from the storyboard pipeline (1s grid, ±0.5s); ours will be measured from
final renders with reverse-video `measure.py` at full fps. Luma/sat/ink/subject-x bands are
directly comparable; shot counts/views are comparable as floors. Audio measures run on ours only.

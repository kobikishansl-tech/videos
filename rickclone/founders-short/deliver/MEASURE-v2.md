# Measurements: measure2

 ·  · views None · likes None · comments None

## Hard numbers

| Metric | Measured |
|---|---|
| Format | 1080x1920 (9:16), 30.0 fps (real ~29.2), 58.8s |
| Shots / cuts | 33 shots, 32 cuts, **32.6 cuts/min** |
| Shot length | mean **1.78s**, median 0.53s, p10 0.13s, p90 4.49s, range 0.1-7.47s |
| Short / long shots | 54.5% under 1s, 18.2% over 4s |
| Shot length by quarter | Q1 2.75s (6), Q2 2.76s (5), Q3 4.78s (3), Q4 0.75s (19) |
| Opening | first cut at 2.3s, 2 cuts in the first 5s |
| Cut types | new 16, jump 8, punch 8 |
| Punch-in scales | x1.75, x0.58, x0.29, x0.89, x1.27, x0.54, x0.49, x0.79 |
| Cuts vs speech | 75.0% on a word start (±0.12s), 15.6% mid-word, 9.4% in a pause or with no speech |
| Split-layout changes | top half alone 7x, bottom half alone 20x |
| Camera (share of time) | push in 35.4%, handheld push/pull 30.6%, handheld 15.2%, locked 11.6%, too short 7.3% |
| Zooms | push rate median 2.67%/s, 0 snap zooms inside shots |
| Face | on screen 3.0%, typical medium, centre x 0.497, eyeline y 0.557 (0 top, 1 bottom) |
| Palette | `#5E466D` 27% `#30223F` 19% `#846EA1` 16% `#A1564A` 10% `#EDCFB5` 9% `#918F9A` 9% |
| Look | brightness 0.398, black 0.167, white 0.717, saturation 0.397, warmth -0.01, dark frames 0.9%, light frames 6.4% |
| On-screen text | 100.0% of frames, 150 pieces (text 23, title 74, caption 53) |
| Captions | 53 captions (54.1/min), on screen 98.6% of the time; **3 words each** (max 8, single word 9.4%); held **0.9s** (p10 0.52s, p90 1.89s); 1 line(s), centre y 70.5%, text height 3.91% of frame (~54 px caps at 1080 wide); all caps 0.0%; vs the voice -0.107s, 72.7% appear before the word |
| Caption colours | `#F9FAF8` 56% `#110D12` 25% `#A99F95` 11% `#593E45` 8% |
| Speech | 126 words, **155 wpm while talking** (129 overall), talking 83.1% of the time, first word at 0.0s, 5 words in 3s |
| Pace by tenth (wpm) | 92 133 153 133 153 122 133 122 92 153 |
| Pauses | 12.2/min over 0.25s, median 0.89s, 9 over 0.7s, longest 1.06s |
| Sentences | 13 sentences, 9.7 words each, 0 questions |
| Address | you 0.0 / I 0.0 / we 0.0 per 100 words, 17 numbers |
| Loudness | -14.1 LUFS integrated, LRA 2.6 LU, true peak -1.0 dBFS |
| Under the voice | continuous non-voice layer (music or room tone: listen.py says which), -14.0 dB vs voice, +0.4 dB in pauses, present 98.6% of the time |
| Tempo | ~189.3 BPM (confidence 0.288), cuts on beat 37.5% vs chance 31.6% |
| Effect candidates | 12 (12.2/min, before listen.py sorts music notes and room sounds out), 25.0% just after a cut, 25.0% with text, kinds {'hit/pop': 3, 'click/tick': 8, 'whoosh/riser': 1}, by quarter [5, 0, 5, 2], median -0.1 dB vs voice |
| Voice tone | low +2.3 dB, presence -1.7 dB, air -11.8 dB re 1 kHz, crest 11.3 dB |

## Shot list

| # | In | Length | Cut | Camera | Face | Text | Words |
|---|---|---|---|---|---|---|---|
| 1 | 0:00.0 | 2.30s | start | push in | - | caption,text,title | 4 |
| 2 | 0:02.3 | 2.10s | new | handheld push/pull | - | caption,title | 2 |
| 3 | 0:04.4 | 2.27s | jump | handheld push/pull | - | caption,title | 4 |
| 4 | 0:06.7 | 2.40s | new | push in | medium 60% | caption,title | 10 |
| 5 | 0:09.1 | 4.53s | new | push in | - | caption | 5 |
| 6 | 0:13.6 | 2.90s | new | handheld | - | caption | 8 |
| 7 | 0:16.5 | 0.83s | new | handheld | - | caption,title | 3 |
| 8 | 0:17.3 | 3.73s | new | handheld push/pull | - | caption,title | 7 |
| 9 | 0:21.1 | 1.57s | new | handheld push/pull | - | caption | 7 |
| 10 | 0:22.6 | 2.47s | new | locked | - | caption,title | 4 |
| 11 | 0:25.1 | 5.20s | new | handheld | - | caption,title | 13 |
| 12 | 0:30.3 | 4.10s | new | push in | - | caption | 6 |
| 13 | 0:34.4 | 4.33s | new | locked | - | caption,title | 13 |
| 14 | 0:38.7 | 5.90s | new | handheld push/pull | medium 4% | caption,title | 11 |
| 15 | 0:44.6 | 7.47s | new | push in | - | caption,text,title | 10 |
| 16 | 0:52.1 | 0.23s | punch x1.75 | too short | - | caption,title | 1 |
| 17 | 0:52.3 | 0.13s | punch x0.58 | too short | - | caption,title | 1 |
| 18 | 0:52.5 | 0.10s | jump | too short | - | caption,title | 1 |
| 19 | 0:52.6 | 0.20s | punch x0.29 | too short | - | caption,title | 1 |
| 20 | 0:52.8 | 0.20s | jump | too short | - | caption,title | 1 |
| 21 | 0:53.0 | 0.30s | new | too short | - | caption,title | 1 |
| 22 | 0:53.3 | 0.13s | punch x0.89 | too short | - | caption,title | 0 |
| 23 | 0:53.4 | 0.50s | punch x1.27 | too short | - | caption,title | 2 |
| 24 | 0:53.9 | 0.20s | jump | too short | - | caption,title | 1 |
| 25 | 0:54.1 | 0.13s | punch x0.54 | too short | - | caption,title | 1 |
| 26 | 0:54.2 | 0.50s | jump | too short | - | caption,title | 0 |
| 27 | 0:54.7 | 0.20s | punch x0.49 | too short | - | caption,title | 0 |
| 28 | 0:54.9 | 0.10s | jump | too short | - | caption,title | 0 |
| 29 | 0:55.0 | 0.20s | jump | too short | - | caption,title | 1 |
| 30 | 0:55.2 | 0.10s | new | too short | - | caption,title | 0 |
| 31 | 0:55.3 | 0.53s | new | too short | - | caption,title | 2 |
| 32 | 0:55.9 | 0.53s | jump | too short | - | caption,title | 2 |
| 33 | 0:56.4 | 2.43s | punch x0.79 | handheld push/pull | - | caption,text,title | 4 |

## Sound effect candidates

| t | kind | dur | vs voice | after cut | after text | on beat |
|---|---|---|---|---|---|---|
| 0:03.2 | hit/pop | 2.01s | -5.9 dB | None | None |  |
| 0:05.4 | click/tick | 0.07s | -2.6 dB | None | 0.19 |  |
| 0:12.7 | click/tick | 0.09s | -4.2 dB | None | None |  |
| 0:13.7 | click/tick | 0.48s | 5.9 dB | 0.07 | None |  |
| 0:13.8 | whoosh/riser | 0.47s | 8.6 dB | 0.22 | None | yes |
| 0:31.0 | hit/pop | 0.07s | 5.2 dB | None | None |  |
| 0:40.8 | click/tick | 0.07s | -1.4 dB | None | None | yes |
| 0:42.7 | click/tick | 0.07s | -1.0 dB | None | None |  |
| 0:43.1 | click/tick | 0.06s | -0.4 dB | None | None |  |
| 0:43.3 | click/tick | 0.06s | 0.3 dB | None | None | yes |
| 0:44.8 | click/tick | 0.4s | 5.1 dB | 0.14 | 0.02 |  |
| 0:49.0 | hit/pop | 0.1s | 11.8 dB | None | 0.05 |  |

## Files

- shot_boards: `img/shots_01.jpg`
- contact_sheets: `img/sheet_01.jpg`
- contact_sheets: `img/sheet_02.jpg`
- contact_sheets: `img/sheet_03.jpg`
- contact_sheets: `img/sheet_04.jpg`
- contact_sheets: `img/sheet_05.jpg`
- hook_sheet: `img/hook_5s.jpg`
- palette: `img/palette.jpg`
- text_crops: `img/text_crops.jpg`
- pacing_map: `img/pacing_map.png`

Measured by .claude/skills/reverse-video/scripts/measure.py. Cut detection covers hard cuts and fast transitions; dissolves and slow wipes need eyes. Face sizes, OCR and SFX are candidates: check them on the boards.

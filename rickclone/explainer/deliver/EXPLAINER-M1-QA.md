# QA report - gerald

picture: `out/gerald/final_1080x1920.mp4` | audio measured on: `out/gerald/mix.wav`

| check | result | measured |
|---|---|---|
| resolution | PASS | 1080x1920 |
| fps | PASS | 30.00 (spec 30, not 24) |
| video codec | PASS | h264/yuv420p |
| duration +-1s | PASS | 10.23s vs 10.23s requested |
| loudness -14 LUFS | PASS | -14.2 LUFS |
| true peak <= -1.5 dBTP | PASS | -1.77 dBTP |
| no black frames | PASS | 0 black intervals |
| no freeze frames | PASS | 0 freezes |
| no silence > 0.6s (outside deliberate pauses) | PASS | 0 unexpected gaps |
| caption timing coverage | PASS | 23 timed words / 23 script words, last ends 9.78s |
| contact sheet | PASS | 10 frames at 1 fps -> out/gerald/contact.jpg |

ALL GREEN

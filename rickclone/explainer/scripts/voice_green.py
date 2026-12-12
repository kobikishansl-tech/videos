#!/usr/bin/env python3
"""Free local narration for the green film: piper-tts (MIT) -> public/green/voice_raw.wav,
then ffmpeg to voice.wav (mono 44.1k). No account, no credits. Word timing comes from
scripts/words.py (faster-whisper), exactly as for a human recording."""
import wave
from pathlib import Path
from piper import PiperVoice
from piper.config import SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'green'
text = (ROOT / 'src' / 'films' / 'green' / 'script.txt').read_text(encoding='utf-8').strip()

v = PiperVoice.load('/tmp/en_US-lessac-medium.onnx')
cfg = SynthesisConfig(length_scale=1.25)
chunks = list(v.synthesize(text, syn_config=cfg))
raw = OUT / 'voice_raw.wav'
with wave.open(str(raw), 'wb') as w:
    w.setnchannels(chunks[0].sample_channels)
    w.setsampwidth(chunks[0].sample_width)
    w.setframerate(chunks[0].sample_rate)
    for ch in chunks:
        w.writeframes(ch.audio_int16_bytes)
print('raw written', raw)

"""Export captions.srt for a film: one cue per caption chunk, timed by whisper words.

python scripts/srt.py --film green [out.srt]
"""
import json, re, sys
from pathlib import Path

name = 'green'
args = sys.argv[1:]
if '--film' in args:
    name = args[args.index('--film') + 1]
rest = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--film')]
out = rest[0] if rest else f'out/{name}/captions.srt'

base = Path(__file__).resolve().parent.parent
words = json.loads((base / 'src' / 'films' / name / 'words.json').read_text())
idx = (base / 'src' / 'films' / name / 'index.ts').read_text()
i0 = idx.index('chunks:') + len('chunks:')
i1 = idx.index('[', i0)
depth = 0; i2 = i1
for j in range(i1, len(idx)):
    if idx[j] == '[': depth += 1
    elif idx[j] == ']':
        depth -= 1
        if depth == 0: i2 = j + 1; break
pairs = re.findall(r'\[\s*(\d+)\s*,\s*(\d+)\s*\]', idx[i1:i2])
if not pairs:
    # single-word captions (words:1, the refs' measured style): one cue per word.
    pairs = [(k, k) for k in range(len(words))]

def ts(t):
    ms = round(t * 1000)
    h, ms = divmod(ms, 3600000); mn, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02d}:{mn:02d}:{s:02d},{ms:03d}'

cues = []
for a, b in pairs:
    a, b = int(a), int(b)
    text = ' '.join(w['w'] for w in words[a:b + 1])
    cues.append((words[a]['s'], max(words[b]['e'], words[a]['s'] + 0.6), text))

out = Path(out); out.parent.mkdir(parents=True, exist_ok=True)
with open(out, 'w') as f:
    for i, (s, e, text) in enumerate(cues, 1):
        f.write(f'{i}\n{ts(s)} --> {ts(e)}\n{text}\n\n')
print(out, len(cues), 'cues')

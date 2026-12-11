#!/usr/bin/env python3
"""Scan a draft render's qa_head.jsonl manifest for gate violations (all heads, all frames).
Usage: scan_manifest.py <manifest.jsonl> <scale> [glyph_top_px_at_full_res]
Manifest boxes are at render scale (e.g. 0.5 -> 540x960); gate thresholds are full-res 1080x1920.
"""
import json, sys
from collections import Counter

man, scale = sys.argv[1], float(sys.argv[2])
GLYPH_TOP = float(sys.argv[3]) if len(sys.argv) > 3 else 1245.0
W, H = 1080, 1920
SAFE = dict(x0=0.08 * W, x1=(1 - 0.08) * W, y0=0.12 * H, y1=(1 - 0.20) * H)

rows = {}
for line in open(man):
    line = line.strip()
    if 'QA_HEAD' in line:
        line = line[line.index('QA_HEAD'):]
    try:
        d = json.loads(line[len('QA_HEAD'):] if line.startswith('QA_HEAD') else line)
    except Exception:
        continue
    rows[d['f']] = d['heads']

have = sorted(rows)
print(f'frames {have[0]}-{have[-1]} ({len(have)} rows)')

# shot boundaries at 30 fps (t -> frame)
BOUNDS = [(4.62, 'street'), (5.4, 'door'), (8.77, 'parlour'), (12.2, 'gag1'), (15.14, 'family'),
          (19.15, 'follow'), (24.28, 'gas'), (26.74, 'pov'), (30.18, 'gag2'), (33.86, 'dark'),
          (38.04, 'payoff'), (41.3, 'stamp'), (42.95, 'card')]

def shot_of(f):
    t = f / 30.0
    cur = 'open/hook'
    for tt, name in BOUNDS:
        if t >= tt:
            cur = name
    return cur

# FIX PASS 2: the gate counts ALL heads (qa.py does); the old heads[0]-only check
# missed 29 violations in draft5 (mother out-of-safe in parlour/gag2 while heads[0]
# was the doctor). Report all-head violations; keep the first-head id for context.
h0_bad, cap_bad = [], []
for f in have:
    hs = rows[f]
    if not hs:
        continue
    for hi, h in enumerate(hs):
        b = [c / scale for c in h['box']]
        if b[0] < SAFE['x0'] or b[2] > SAFE['x1'] or b[1] < SAFE['y0'] or b[3] > SAFE['y1']:
            h0_bad.append((f, round(f / 30, 2), shot_of(f), h['id'], [round(x) for x in b]))
    for h in hs:
        bb = [c / scale for c in h['box']]
        if bb[3] > GLYPH_TOP:
            cap_bad.append((f, round(f / 30, 2), shot_of(f), h['id'], round(bb[3]), round(bb[0]), round(bb[2])))

print(f'\nheads (ALL) out-of-safe: {len(h0_bad)}')
for x in h0_bad[:15]:
    print('  ', x)
print(f'head below glyph top ({GLYPH_TOP:.0f}): {len(cap_bad)}')
per = Counter(x[2] for x in cap_bad)
print('  per shot:', dict(per))
seen = set()
for x in cap_bad:
    if x[2] not in seen:
        seen.add(x[2])
        print('   first in', x)
# heads[0]-only cap violations (the gate counts ALL heads, so report both)
per0 = Counter(x[2] for x in cap_bad if x[3] == rows[x[0]][0]['id'])
print('  per shot (heads[0] only):', dict(per0))

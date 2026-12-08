"""WF025 M1 - Script import system.

Parses four script formats into one segments structure:

    {"format": str, "source": path, "segments": [ {"i", "t_start", "t_start_raw",
        "t_end", "t_end_raw", "text", "words_hint"} ]}

IRON RULE: every timestamp the user supplied goes into *_raw VERBATIM and into
t_start / t_end parsed to seconds WITHOUT change (no rounding, no normalising, no
splitting, no gap padding). Segment text is verbatim. The only derived field is
"words_hint" (a word count; never used to change supplied times).

Formats
-------
.srt/.vtt           SRT/VTT cues: HH:MM:SS,mmm --> HH:MM:SS,mmm (comma or dot)
.txt                plain narration; one blank-line paragraph = one segment; NO
                    timestamps exist here (t_* stay None; measured later from real
                    narration audio, never invented)
.timestamped.txt    narration with explicit [M:SS.mmm] or [M:SS.mmm..M:SS.mmm] times
.json               {"scenes":[...]} or a list; times as "H:MM:SS.f" / "M:SS.f" /
                    seconds; both text+narration accepted; kept verbatim in *_raw
"""
import json, os, re

TS = r"\d{1,2}(?::\d{1,2}){1,2}(?:[.,]\d{1,3})?|\d+(?:\.\d+)?"

def _to_s(tok):
    tok = tok.strip()
    m = re.fullmatch(r"(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?", tok)
    if m:
        s = int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
        fr = m.group(4)
        if fr: s += int((fr + "00")[:3]) / 1000
        return s, tok
    m = re.fullmatch(r"\d+(?:\.\d+)?", tok)
    if m:
        return float(tok), tok
    return None, tok

def parse_srt(path):
    segs = []
    blocks = re.split(r"\n\s*\n", open(path, encoding="utf-8-sig").read().strip())
    for b in blocks:
        lines = [l for l in b.strip().splitlines() if l.strip()]
        if not lines: continue
        ti = 1 if (re.match(r"^\s*\d+\s*$", lines[0]) and len(lines) > 1 and "-->" in lines[1]) else 0
        m = re.search(r"(\S+)\s*(?:-->|->|~)\s*(\S+)", lines[ti])
        if not m:
            raise ValueError(f"{path}: block without timing: {b.splitlines()[0][:60]!r}")
        raw0, raw1 = m.group(1), m.group(2)              # VERBATIM, including the comma
        t0, _ = _to_s(raw0.replace(",", "."))
        t1, _ = _to_s(raw1.replace(",", "."))
        segs.append({"i": len(segs) + 1, "t_start": t0, "t_start_raw": raw0,
                     "t_end": t1, "t_end_raw": raw1,
                     "text": " ".join(l.strip() for l in lines[ti + 1:])})
    return {"format": "srt", "source": os.path.basename(path), "segments": segs}

def parse_timestamped(path):
    segs = []
    for line in open(path, encoding="utf-8-sig"):
        line = line.strip()
        if not line: continue
        m = re.match(r"^\[([^\]]+)\]\s*(.*)$", line)
        if not m:
            raise ValueError(f"{path}: line without a leading [timestamp]: {line[:60]!r}")
        raw = m.group(1)
        toks = re.findall(TS, raw)
        t0 = t1 = None
        if toks:
            t0, _ = _to_s(toks[0])
        if len(toks) > 1:
            t1, _ = _to_s(toks[1])
        segs.append({"i": len(segs) + 1, "t_start": t0,
                     "t_start_raw": toks[0] if toks else raw,
                     "t_end": t1, "t_end_raw": toks[1] if len(toks) > 1 else None,
                     "raw_time_field": raw, "text": m.group(2).strip()})
    for a, b in zip(segs, segs[1:]):
        if a["t_end"] is None and b["t_start"] is not None:
            a["t_end"] = b["t_start"]; a["t_end_raw"] = str(b["t_start_raw"]) + " (next start, verbatim)"
    return {"format": "timestamped-txt", "source": os.path.basename(path), "segments": segs}

def _txt_seg(i, text):
    return {"i": i, "t_start": None, "t_start_raw": None, "t_end": None, "t_end_raw": None, "text": text}

def parse_txt(path):
    segs, para = [], ""
    for line in open(path, encoding="utf-8-sig"):
        if line.strip() == "":
            if para:
                segs.append(_txt_seg(len(segs) + 1, para)); para = ""
        else:
            para += (" " if para else "") + line.strip()
    if para:
        segs.append(_txt_seg(len(segs) + 1, para))
    return {"format": "txt", "source": os.path.basename(path), "segments": segs}

def parse_json(path):
    d = json.load(open(path, encoding="utf-8-sig"))
    items = d["scenes"] if isinstance(d, dict) and "scenes" in d else d
    segs = []
    for k, it in enumerate(items):
        t0 = t1 = None; r0 = r1 = None
        if it.get("t_start") is not None: t0, r0 = _to_s(str(it["t_start"]))
        if it.get("t_end") is not None: t1, r1 = _to_s(str(it["t_end"]))
        segs.append({"i": k + 1, "t_start": t0, "t_start_raw": r0, "t_end": t1, "t_end_raw": r1,
                     "text": it.get("text") or it.get("narration") or it.get("line") or "",
                     "scene_desc": it})
    return {"format": "json", "source": os.path.basename(path), "segments": segs}

def import_script(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".srt", ".vtt"): d = parse_srt(path)
    elif ext == ".json":        d = parse_json(path)
    else:
        head = open(path, encoding="utf-8-sig").read(4000)
        if "-->" in head:            d = parse_srt(path)
        elif re.search(r"^\s*\[[^\]]+\]", head, re.M): d = parse_timestamped(path)
        else:                        d = parse_txt(path)
    for s in d["segments"]:
        s["words_hint"] = len(s["text"].split())
        for k in ("t_start_raw", "t_end_raw"):
            if s[k] is not None: s[k] = str(s[k])
    d["n_segments"] = len(d["segments"])
    return d

if __name__ == "__main__":
    import sys
    d = import_script(sys.argv[1])
    if len(sys.argv) > 2:                      # write segments.json into the project dir
        out = os.path.join(sys.argv[2], "segments.json")
        with open(out, "w", encoding="utf-8") as f:
            json.dump(d, f, indent=1, ensure_ascii=False)
        print("script_io: %d segments (%s) -> %s" % (d["n_segments"], d["format"], out))
    else:
        print(json.dumps(d, indent=1, ensure_ascii=False))

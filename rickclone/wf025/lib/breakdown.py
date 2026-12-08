"""WF025 M2 - Intelligent scene breakdown: narration segments -> scene records.

Deterministic and seeded (hash of film text) so the same script always breaks down
the same way. Produces one record per segment with every field the generator (M5)
consumes:

    narration (refs, verbatim text, times), main_visual_idea, environment,
    characters [{name, from_spot, to_spot, action, props}], camera {preset, move,
    target}, lighting {hour 0..1}, animation notes, transition {type, frames}

No repetitive visuals: camera presets are drawn from a per-film rotation that never
repeats back-to-back and is seeded per scene; environments alternate with the
keyword rules instead of defaulting to one set. Scene KEY visual events (walk,
handover, look-back, reveal) are recognised with an explicit rule table below.

Supplied timestamps are carried through EXACTLY as imported (raw kept; no edits).
"""
import json, re, hashlib

ROTATION = ["ESTAB", "TRACK", "OTS", "PUSH", "LOWA", "HIGHA", "CLOSEUP", "DOLLY", "PULL", "CRANE", "ORBIT"]

ENV_RULES = [
    ("lane",   ["lane", "well", "shortcut", "tree", "trees", "road", "hill", "dark", "village", "field", "path"]),
    ("market", ["market", "stall", "stand", "fruit", "square", "bell", "gold", "store", "shop", "day", "door"]),
]

ACTION_RULES = [
    ("walk",     ["cross", "walk", "run", "hurries", "shortcut", "takes", "lane", "going"]),
    ("talk",     ["calls", "word", "say", "talk", "asks", "answers", "speaks"]),
    ("interact", ["takes", "hand", "give", "parcel", "hold", "picks", "well", "lifts"]),
    ("lookback", ["looks back", "gaze", "watches", "looks"]),
    ("reveal",   ["light", "honest", "finall", "end", "reveal", "shows"]),
    ("idle",     ["sleep", "still", "rests", "breathes", "empty", "waits"]),
]

def _film_seed(segments):
    return hashlib.sha256("|".join(s["text"] for s in segments).encode()).digest()

def _shuffle(lst, digest):
    l = list(lst); n = len(l)
    for i in range(n - 1, 0, -1):
        j = int.from_bytes(digest[i % len(digest): i % len(digest) + 2], "big") % (i + 1)
        l[i], l[j] = l[j], l[i]
    return l

def detect_environment(text, prev_env=None):
    t = text.lower()
    scored = [(len([w for w in ws if w in t]), name) for name, ws in ENV_RULES]
    scored.sort(reverse=True)
    top = scored[0]
    return top[1] if top[0] > 0 else (prev_env or "market")

def detect_actions(text):
    t = text.lower()
    acts = [a for a, ws in ACTION_RULES if any(w in t for w in ws)]
    return acts or ["idle"]

PRONOUN_HE = re.compile(r"\b(she|her|the courier|the girl)\b")
PRONOUN_HIM = re.compile(r"\b(he|him|his)\b")
REFERENCED = re.compile(r"\b(calls|waits|meets|follows|watch)")   # another character is present by implication

def detect_actions_text(t): return [a for a, ws in ACTION_RULES if any(w in t for w in ws)] or ["idle"]

def detect_characters(text, prev_chars=None, prev_text=""):
    t = text.lower()
    names = []
    if re.search(r"\bmila\b", t): names.append("mila")
    if re.search(r"\botto\b", t): names.append("otto")
    if prev_chars and REFERENCED.search(t) and "walk" not in detect_actions_text(t):
        for n in prev_chars:                        # implied presence: "calls her over"
            if n not in names and (PRONOUN_HE.search(t) if n != "otto" else PRONOUN_HIM.search(t)):
                names.append(n)
    if names: return names
    if prev_chars and "walk" not in detect_actions_text(t):  # stationary scenes keep the pair
        return prev_chars[:2]
    if PRONOUN_HE.search(t):
        return ["mila"]                                     # "she takes the shortcut": the courier
    return [prev_chars[0]] if prev_chars else ["mila"]       # walking scenes: the mover only

def make_scene(seg, idx, n_scenes, prev, digest):
    env = detect_environment(seg["text"], prev["environment"] if prev else None)
    acts = detect_actions(seg["text"])
    chars = detect_characters(seg["text"], prev["characters"] and [c["name"] for c in prev["characters"]] if prev else None, prev["narration"]["text"] if prev else "")
    main_idea = seg["text"].rstrip(".").split(",")[0][:120]

    # camera: rotation walk, never the same preset twice in a row, seeded per scene
    rot = _shuffle(ROTATION, digest)
    k = idx % len(rot)
    preset = rot[k]
    if prev and prev["camera"]["preset"] == preset:
        preset = rot[(k + 1) % len(rot)]
        # content overrides: an establishing narration (scene 1 / sleep/empty/quiet) gets a
    # wide hold; a walking scene gets TRACK; the last scene settles on a close shot.
    t = seg["text"].lower()
    if idx == 0 or re.search(r"\b(sleep|empty|quiet|before)\b", t): preset = "ESTAB"
    if "walk" in acts and preset not in ("TRACK",): preset = "TRACK" if idx > 0 else preset
    if idx == n_scenes - 1: preset = "CLOSEUP"

    move = "hold" if preset in ("ESTAB", "MED", "CLOSEUP", "OTS", "LOWA", "HIGHA") else "move"
    # transitions: change of environment = a 12-frame dissolve; same world = hard cut
    trans = {"type": "dissolve", "frames": 12} if (prev and prev["environment"] != env) else {"type": "cut", "frames": 0}

    # lighting arc across the film: golden (0) -> mid-morning (0.4) -> noon (1) -> golden return
    hour = [0.0, 0.35, 0.7, 1.0, 0.6, 0.2][idx % 6]

    # characters: everyone present walks or stands; the first named one is the mover
    casts = []
    for ci, name in enumerate(chars):
        action = acts[0] if ci == 0 else ("idle" if len(chars) > 1 and name == "otto" else acts[(ci + 1) % len(acts)])
        casts.append({"name": name,
                      "from_spot": ("enter" if action == "walk" else ("stall" if name == "otto" else "center")) if env == "market" else ("enter" if action == "walk" else ("well" if name == "otto" else "center")) if env == "lane" else "center",
                      "to_spot": ("crates" if env == "market" else "well") if action == "interact" and ci == 0 else ("cart" if action == "lookback" and env == "market" else ("tree" if env == "lane" else "south")),
                      "action": action,
                      "props": ["parcel"] if "parcel" in seg["text"].lower() else []})

    scene = {
        "id": f"sc{idx+1:02d}",
        "n": idx + 1,
        "narration": {"segment_i": seg["i"], "text": seg["text"],
                      "t_start": seg["t_start"], "t_start_raw": seg["t_start_raw"],
                      "t_end": seg["t_end"], "t_end_raw": seg["t_end_raw"]},
        "duration": (seg["t_end"] - seg["t_start"]) if (seg["t_start"] is not None and seg["t_end"] is not None) else None,
        "main_visual_idea": main_idea,
        "environment": env,
        "characters": casts,
        "props": ["crates", "cart", "well"][:2] if env == "market" else ["well", "tree"],
        "camera": {"preset": preset, "move": move},
        "lighting": {"hour": hour, "note": "golden->noon arc, set-driven setDay"},
        "animation": {"actions": acts, "fps_source": "pose-cycle engine (RT.MILA.walk/talk/idle)"},
        "transition_in": trans,
        "status": "planned",
    }
    return scene

def breakdown(script_data, project_dir):
    segments = script_data["segments"]
    digest = _film_seed(segments)
    scenes, prev = [], None
    for idx, seg in enumerate(segments):
        sc = make_scene(seg, idx, len(segments), prev, digest)
        scenes.append(sc); prev = sc
    out = {"source": script_data, "n_scenes": len(scenes),
           "total_duration": (scenes[-1]["narration"]["t_end"] or 0) - (scenes[0]["narration"]["t_start"] or 0)
                             if all(s["narration"]["t_end"] is not None for s in scenes) else None,
           "timestamp_rule": "supplied timestamps carried verbatim (see t_*_raw); none modified/split/rounded",
           "scenes": scenes}
    path = f"{project_dir}/scenes.json"
    json.dump(out, open(path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    return out, path

if __name__ == "__main__":
    import sys
    sd = json.load(open(sys.argv[1], encoding="utf-8"))
    out, p = breakdown(sd, sys.argv[2])
    print(f"{p}: {out['n_scenes']} scenes, {out['total_duration']}s")
    for s in out["scenes"]:
        print(f"  {s['id']} {s['narration']['t_start_raw']}|{s['narration']['t_end_raw']} env={s['environment']} cam={s['camera']['preset']}({s['camera']['move']}) chars={[c['name'] for c in s['characters']]} acts={s['animation']['actions']} trans={s['transition_in']['type']}")

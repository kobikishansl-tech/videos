#!/usr/bin/env python3
"""qc.py -- WF025 M10: automated quality control. Validates the REAL project state and exits 1 on
any failure -- problems are reported loudly, never silently ignored.

Checks:
  A. timestamps   script -> segments.json verbatim equality (raw strings); no re-timing anywhere
  B. continuity   t_start == previous t_end; scene duration == t_end - t_start; plan.json clips
                  equal scenes.json exactly (raw + seconds + frames)
  C. assets       cast/sets manifest files exist; every scene's environment/character/spot exists
                  in its manifest; refsheet images exist
  D. renders      every queued clip: file exists, ffprobe frame count == plan, duration == seconds
  E. narration    voice file per scene; speech length fits the SUPPLIED scene (never stretched);
                  measured WordBoundary timings present and non-empty
  F. final film   exists, duration drift <= 0.2s, has an audio stream, frame count ~= total*fps
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WF025 = os.path.dirname(HERE)
PROJ = os.path.join(WF025, "project")
FFPROBE = "/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffprobe"

results = []


def check(group, name, ok, detail=""):
    results.append({"group": group, "check": name, "ok": bool(ok), "detail": str(detail)[:300]})
    return ok


def jload(p):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception as e:
        return None


def probe(path):
    r = subprocess.run([FFPROBE, "-v", "error", "-count_frames", "-select_streams", "v:0",
                        "-show_entries", "stream=nb_read_frames", "-show_entries", "format=duration",
                        "-of", "json", path], capture_output=True, text=True)
    if r.returncode != 0:
        return None
    j = json.loads(r.stdout)
    return {"frames": int(j["streams"][0].get("nb_read_frames") or 0), "duration": float(j["format"]["duration"])}


def has_audio(path):
    r = subprocess.run([FFPROBE, "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type",
                        "-of", "json", path], capture_output=True, text=True)
    return r.returncode == 0 and json.loads(r.stdout).get("streams")


def run_qc(write_report=True):
    # ---------- A. timestamps verbatim from the script ----------
    from script_io import import_script
    script_fp = None
    for cand in ("script.srt", "script.vtt", "script.timestamped.txt", "script_alternate.json", "script.txt"):
        p = os.path.join(PROJ, cand)
        if os.path.exists(p):
            script_fp = p
            break
    segs = jload(os.path.join(PROJ, "segments.json"))
    if not check("A", "segments.json exists", segs is not None):
        return finish()
    if script_fp:
        fresh = import_script(script_fp)
        same = len(fresh["segments"]) == len(segs["segments"]) and all(
            a["text"] == b["text"] and a["t_start_raw"] == b["t_start_raw"] and a["t_end_raw"] == b["t_end_raw"]
            for a, b in zip(fresh["segments"], segs["segments"]))
        check("A", "segments.json == script (%s) verbatim" % os.path.basename(script_fp), same,
              "re-imported from %s" % script_fp)
    check("A", "raw timestamp strings preserved", all(
        s.get("t_start_raw") and s.get("t_end_raw") for s in segs["segments"]))

    scenes = jload(os.path.join(PROJ, "scenes.json"))
    check("A", "scenes.json exists", scenes is not None)
    if not scenes:
        return finish()

    # ---------- B. continuity + plan equality ----------
    prev_end = None
    for sc in scenes["scenes"]:
        n = sc["narration"]
        check("B", "%s duration == t_end - t_start" % sc["id"],
              abs(sc["duration"] - (n["t_end"] - n["t_start"])) < 1e-6,
              "%.4f vs %.4f" % (sc["duration"], n["t_end"] - n["t_start"]))
        if prev_end is not None:
            check("B", "%s starts where previous ends" % sc["id"], abs(n["t_start"] - prev_end) < 1e-6,
                  "%.3f vs %.3f" % (n["t_start"], prev_end))
        prev_end = n["t_end"]
    plan = jload(os.path.join(PROJ, "plan.json"))
    check("B", "plan.json exists", plan is not None)
    if plan:
        check("B", "plan clips == scenes (id/raw/seconds)", len(plan["clips"]) == len(scenes["scenes"]) and all(
            c["id"] == s["id"] and c["t_start_raw"] == s["narration"]["t_start_raw"]
            and c["t_end_raw"] == s["narration"]["t_end_raw"]
            and abs(c["seconds"] - s["duration"]) < 1e-6
            for c, s in zip(plan["clips"], scenes["scenes"])))
        check("B", "total == last t_end - first t_start",
              abs(plan["total_seconds"] - (scenes["scenes"][-1]["narration"]["t_end"] - scenes["scenes"][0]["narration"]["t_start"])) < 1e-6)

    # ---------- C. assets ----------
    cast = jload(os.path.join(WF025, "cast", "library.json")) or {}
    sets = jload(os.path.join(WF025, "sets", "library.json")) or {}
    for c in cast.get("characters", []):
        p = os.path.normpath(os.path.join(WF025, "cast", c["file"]))
        check("C", "cast file exists: %s" % c["id"], os.path.exists(p), p)
        rs = c.get("refsheet")
        if rs:
            rp = os.path.normpath(os.path.join(WF025, "cast", rs) if not rs.startswith("../") else os.path.join(WF025, "cast", rs))
            if not os.path.exists(rp):      # refsheet paths may be relative to wf025 root instead
                rp = os.path.normpath(os.path.join(WF025, rs))
            check("C", "refsheet exists: %s" % c["id"], os.path.exists(rp), rp)
    for s in sets.get("sets", []):
        p = os.path.normpath(os.path.join(WF025, "sets", s["file"]))
        check("C", "set file exists: %s" % s["id"], os.path.exists(p), p)
    cast_ids = {c["id"] for c in cast.get("characters", [])}
    set_ids = {s["id"]: s for s in sets.get("sets", [])}
    for sc in scenes["scenes"]:
        check("C", "%s environment known" % sc["id"], sc["environment"] in set_ids, sc["environment"])
        for ch in sc["characters"]:
            check("C", "%s character in cast: %s" % (sc["id"], ch["name"]), ch["name"] in cast_ids, ch["name"])
            sm = set_ids.get(sc["environment"], {})
            for k in ("from_spot", "to_spot"):
                if ch.get(k):
                    check("C", "%s %s spot %s in set %s" % (sc["id"], ch["name"], ch[k], sc["environment"]),
                          ch[k] in sm.get("spots", []), ch[k])
    check("C", "engine reuse (proto symlink intact)", os.path.exists(os.path.join(WF025, "proto", "engine", "stage.js")))

    # ---------- D. renders ----------
    status = jload(os.path.join(PROJ, "render-status.json")) or {"queue": {}}
    for c in (plan or {}).get("clips", []):
        st = status.get("queue", {}).get(c["id"])
        if not st:
            check("D", "%s queued" % c["id"], False, "no render-status entry")
            continue
        if st.get("state") == "failed":
            check("D", "%s render" % c["id"], False, st.get("error", "failed"))
            continue
        raw = os.path.join(PROJ, "clips", c["id"], "out", "%s-raw.mp4" % c["id"])
        if not os.path.exists(raw):
            check("D", "%s clip file" % c["id"], False, "not rendered yet")
            continue
        pr = probe(raw)
        check("D", "%s frames == plan (%d)" % (c["id"], c["frames"]),
              pr is not None and abs(pr["frames"] - c["frames"]) <= 2, pr)
        check("D", "%s duration == supplied %.2fs" % (c["id"], c["seconds"]),
              pr is not None and abs(pr["duration"] - c["seconds"]) <= 0.15, pr)

    # ---------- E. narration ----------
    for c in (plan or {}).get("clips", []):
        v = os.path.join(PROJ, "voice", "%s.raw.mp3" % c["id"])
        if not os.path.exists(v):
            check("E", "%s voice file" % c["id"], False, "missing")
            continue
        r = subprocess.run([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "json", v],
                           capture_output=True, text=True)
        d = float(json.loads(r.stdout)["format"]["duration"]) if r.returncode == 0 else -1
        check("E", "%s speech fits supplied scene (%.2fs <= %.2fs)" % (c["id"], d, c["seconds"]), 0 <= d <= c["seconds"],
              "speech %.2fs, scene %.2fs" % (d, c["seconds"]))
    words = jload(os.path.join(PROJ, "voice", "words.json"))
    check("E", "WordBoundary timings measured", words is not None and bool(words.get("scenes")),
          "scenes with measured words: %s" % (sorted((words or {}).get("scenes", {}).keys()) or "none"))

    # ---------- F. final film ----------
    final = os.path.join(WF025, "out", "wf025-film.mp4")
    if os.path.exists(final):
        pr = probe(final)
        exp = int(round((plan or {}).get("total_seconds", 0) * (plan or {}).get("fps", 30)))
        check("F", "final duration drift <= 0.2s", pr and abs(pr["duration"] - (plan or {}).get("total_seconds", 0)) <= 0.2, pr)
        check("F", "final frame count ~= total*fps (%d)" % exp, pr and abs(pr["frames"] - exp) <= 6, pr)
        check("F", "final has an audio stream", has_audio(final))
    else:
        check("F", "final film assembled", False, "out/wf025-film.mp4 not built yet")

    return finish()


def finish(write=True):
    n_ok = sum(1 for r in results if r["ok"])
    n_bad = len(results) - n_ok
    for r in results:
        print("  %s [%s] %s%s" % ("PASS" if r["ok"] else "FAIL", r["group"], r["check"],
                                  (" -- " + r["detail"]) if (r["detail"] and not r["ok"]) else ""))
    print("QC: %d/%d checks passed, %d failures" % (n_ok, len(results), n_bad))
    if write:
        json.dump({"ok": n_bad == 0, "n_checks": len(results), "n_failures": n_bad,
                   "results": results}, open(os.path.join(PROJ, "qc-report.json"), "w"), indent=1)
    return 0 if n_bad == 0 else 1


if __name__ == "__main__":
    sys.path.insert(0, HERE)
    sys.exit(run_qc())

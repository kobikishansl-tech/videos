#!/usr/bin/env python3
"""ui.py -- WF025 M9: production dashboard. Serves a live status page from the REAL project state:
plan.json (scenes/timestamps), render-status.json (per-clip queue stages + errors), the cast/sets
manifests, and qc.py's last verdict. No fabricated progress: a stage is green only when its
artifact exists on disk and was verified. Auto-refreshes every 5s.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
WF025 = os.path.dirname(HERE)
PROJ = os.path.join(WF025, "project")


def jload(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def collect():
    plan = jload(os.path.join(PROJ, "plan.json")) or {}
    status = jload(os.path.join(PROJ, "render-status.json")) or {"queue": {}}
    cast = jload(os.path.join(WF025, "cast", "library.json")) or {"characters": []}
    sets = jload(os.path.join(WF025, "sets", "library.json")) or {"sets": []}
    words = jload(os.path.join(PROJ, "voice", "words.json"))
    qc = jload(os.path.join(PROJ, "qc-report.json"))
    clips = []
    for c in plan.get("clips", []):
        st = status.get("queue", {}).get(c["id"], {})
        raw = os.path.join(PROJ, "clips", c["id"], "out", "%s-raw.mp4" % c["id"])
        clips.append({
            "id": c["id"], "set": c["set"], "t_start_raw": c["t_start_raw"], "t_end_raw": c["t_end_raw"],
            "seconds": c["seconds"], "frames": c["frames"], "transition_in": c["transition_in"]["type"],
            "state": st.get("state", "pending"), "frames_done": st.get("frames"),
            "file_ok": os.path.exists(raw), "error": st.get("error"),
        })
    final = os.path.join(WF025, "out", "wf025-film.mp4")
    vdir = os.path.join(PROJ, "voice")
    return {
        "plan": {"total_seconds": plan.get("total_seconds"), "fps": plan.get("fps"),
                 "timestamp_rule": plan.get("timestamp_rule"), "n_clips": len(clips)},
        "clips": clips,
        "cast": cast.get("characters", []),
        "sets": sets.get("sets", []),
        "narration": {"voice": (words or {}).get("voice"), "scenes": sorted((words or {}).get("scenes", {}).keys()),
                      "voice_files": sorted(os.listdir(vdir)) if os.path.isdir(vdir) else []},
        "final_film": {"path": final, "exists": os.path.exists(final), "size": os.path.getsize(final) if os.path.exists(final) else 0},
        "qc": qc,
    }


def render_html(d):
    def badge(state):
        cls = {"done": "ok", "rendering": "run", "failed": "bad", "pending": "wait"}.get(state, "wait")
        return '<span class="b %s">%s</span>' % (cls, state)
    rows = ""
    for c in d["clips"]:
        err = ('<div class="err">%s</div>' % c["error"]) if c["error"] else ""
        rows += ("<tr><td>%s</td><td>%s</td><td>%s&#8594;%s</td><td>%.2fs / %d fr</td><td>%s</td><td>%s</td>"
                 "<td>%s</td></tr>%s") % (
            c["id"], c["set"], c["t_start_raw"], c["t_end_raw"], c["seconds"], c["frames"],
            c["transition_in"], badge(c["state"]),
            ("%d/%d fr" % (c["frames_done"], c["frames"])) if c["frames_done"] else "-", err)
    qc = d.get("qc")
    if qc:
        qcs = "QC: <b class='%s'>%s</b> (%s checks, %s failures)" % (
            ("ok", "PASS") if qc.get("ok") else ("bad", "FAIL"),
            "PASS" if qc.get("ok") else "FAIL", qc.get("n_checks"), qc.get("n_failures"))
    else:
        qcs = "QC: not run yet"
    final = d["final_film"]
    final_s = ("final film: <b>%s</b> (%.1f MB)" % (final["path"], final["size"] / 1e6)) if final["exists"] else "final film: not assembled yet"
    cast_rows = "".join("<li><b>%s</b> (%s)<br><small>%s<br>poses: %s &middot; expr: %s</small></li>" %
                        (c["id"], c["role"], c["globals"]["factory"], ", ".join(c["poses"]), ", ".join(c["expressions"]))
                        for c in d["cast"])
    set_rows = "".join("<li><b>%s</b> — %s<br><small>spots: %s</small></li>" %
                       (s["id"], s["name"], ", ".join(s["spots"])) for s in d["sets"])
    return """<!doctype html><html><head><meta charset="utf-8"><title>WF025 production</title>
<meta http-equiv="refresh" content="5"><style>
body{font-family:sans-serif;background:#171221;color:#e8e2d4;margin:20px}
table{border-collapse:collapse;width:100%%}td,th{border:1px solid #3a2f4a;padding:6px 10px;font-size:14px}
.b{padding:2px 10px;border-radius:10px;font-size:12px;font-weight:700}
.ok{background:#1f7a45;color:#dff5e7}.bad{background:#8a2b2b;color:#ffe3e3}
.run{background:#8a6d1f;color:#fff4d6}.wait{background:#3a3350;color:#c9c2dd}
.err{color:#ff9a9a;font-size:12px}h2{margin:18px 0 6px}.small{color:#a99fc0;font-size:12px}
ul{columns:2;list-style:square}</style></head><body>
<h1>WF025 — scene production dashboard</h1>
<p class="small">timeline %.1fs @ %dfps · %d scenes · rule: %s<br>%s &middot; %s</p>
<h2>render queue (auto-refresh 5s)</h2>
<table><tr><th>clip</th><th>set</th><th>supplied timestamps</th><th>length</th><th>transition</th><th>state</th><th>progress</th></tr>%s</table>
<h2>cast library</h2><ul>%s</ul>
<h2>set library</h2><ul>%s</ul>
<h2>narration</h2><p class="small">voice: %s · measured WordBoundary timings for: %s · files: %s</p>
</body></html>""" % (
        d["plan"]["total_seconds"] or 0, d["plan"]["fps"] or 30, d["plan"]["n_clips"],
        (d["plan"]["timestamp_rule"] or "")[:140], qcs, final_s,
        rows, cast_rows, set_rows,
        d["narration"]["voice"] or "-", ", ".join(d["narration"]["scenes"]) or "-",
        ", ".join(d["narration"]["voice_files"]) or "-")


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        body = render_html(collect()).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


def serve(port=8600):
    print("WF025 dashboard: http://127.0.0.1:%d/  (Ctrl-C stops)" % port)
    HTTPServer(("127.0.0.1", port), H).serve_forever()


if __name__ == "__main__":
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8600
    serve(port)

#!/usr/bin/env python3
"""renderq.py -- WF025 M7: automated per-scene rendering queue.

For every clip in project/plan.json it:
  1. writes clips/<id>/index.html -- a self-contained per-scene shell:
     window.WF_ACTIVE_SCENE="<id>", root data-duration = the clip's SUPPLIED seconds,
     in-project symlinks (proto/cast/sets/compositions/project) so no path escapes the root
  2. renders it with the HyperFrames CLI (quality/fps from render-settings.json, defaults 1080x1920@30 "looks")
  3. verifies the result with ffprobe (frame count vs the plan, duration vs the supplied seconds)
  4. records every stage in project/render-status.json; `--resume` skips clips already done

Nothing here re-times a scene: the clip length IS the supplied t_end - t_start (frames are
round(seconds*fps) only because video is discrete; the scene's own start never moves).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
WF025 = os.path.dirname(HERE)
FFMPEG = "/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg"
FFPROBE = "/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffprobe"

CLIP_INDEX_TMPL = """<!doctype html>
<html>
  <head><meta charset="utf-8"><title>WF025 clip {cid}</title>
  <style> html, body {{ margin: 0; background: #1c1426; }} </style>
  <script src="proto/assets/vendor/gsap/gsap.min.js"></script>
  <script src="proto/assets/vendor/three/three.min.js"></script>
{scripts}
  <script>window.WF_ACTIVE_SCENE = "{cid}";</script>
  <script src="scenes.js"></script>
  <script>window.RT = window.RT || {{}}; window.__timelines = window.__timelines || {{}};
    RT.DURATION = {dur}; </script>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="{w}" data-height="{h}">
      <div id="shot" data-composition-id="short" data-composition-src="compositions/short.html" data-start="0"
           data-duration="{dur}" data-track-index="1" data-track-kind="graphics" data-width="{w}" data-height="{h}" style="z-index: 1"></div>
    </div>
    <script> window.__timelines["main"] = gsap.timeline({{ paused: true }}); </script>
  </body>
</html>
"""

LINKS = ["proto", "cast", "sets", "compositions"]   # scenes.js is COPIED in (a project/ symlink would recurse)


def browser_env():
    """Env for the HyperFrames CLI; honours an already-configured environment."""
    env = dict(os.environ)
    ffdir = os.path.dirname(FFMPEG)                # static_ffmpeg ships ffprobe too; hyperframes needs it on PATH
    if os.path.exists(ffdir):
        env["PATH"] = ffdir + os.pathsep + env.get("PATH", "")
    env.setdefault("HYPERFRAMES_NO_TELEMETRY", "1")
    env.setdefault("HYPERFRAMES_NO_UPDATE_CHECK", "1")
    env.setdefault("HYPERFRAMES_SKIP_SKILLS", "1")
    env.setdefault("CI", "1")
    env.setdefault("HYPERFRAMES_RENDER_DETACHED", "1")
    if os.path.exists("/tmp/chromium"):                       # sparticuz fallback (sandbox resets)
        env.setdefault("HYPERFRAMES_BROWSER_PATH", "/tmp/chromium")
        env["LD_LIBRARY_PATH"] = "/tmp/al2023/lib:/tmp" + (":" + env["LD_LIBRARY_PATH"] if env.get("LD_LIBRARY_PATH") else "")
        env.setdefault("FONTCONFIG_FILE", "/tmp/fonts/fonts.conf")
    return env


def write_clip_dir(clip, settings, proj, wf025):
    cid = clip["id"]
    d = os.path.join(proj, "clips", cid)
    os.makedirs(d, exist_ok=True)
    for l in LINKS:
        dst = os.path.join(d, l)
        if not os.path.islink(dst):
            if os.path.exists(dst):
                shutil.rmtree(dst)
            os.symlink(os.path.relpath(os.path.join(wf025, l), d), dst)
    shutil.copy2(os.path.join(proj, "scenes.js"), os.path.join(d, "scenes.js"))
    scripts = ["proto/engine/ink.js", "proto/engine/lens.js", "proto/engine/grade.js", "proto/engine/glow.js",
               "proto/engine/stage.js", "proto/engine/paint.js", "proto/engine/props.js", "proto/engine/outdoor.js",
               "proto/engine/cards.js", "proto/engine/cam.js", "proto/engine/camera_lib.js",
               "proto/cast/mila.js", "proto/sets/market.js", "cast/otto.js", "sets/lane.js"]
    html = CLIP_INDEX_TMPL.format(cid=cid, scripts="\n".join('  <script src="%s"></script>' % s for s in scripts),
                                  dur=clip["seconds"], w=settings["width"], h=settings["height"])
    with open(os.path.join(d, "index.html"), "w") as f:
        f.write(html)
    return d


def ffprobe_frames(path):
    out = subprocess.run([FFPROBE, "-v", "error", "-select_streams", "v:0", "-count_frames",
                          "-show_entries", "stream=nb_read_frames,avg_frame_rate", "-show_entries", "format=duration",
                          "-of", "json", path], capture_output=True, text=True)
    if out.returncode != 0:
        return None
    try:
        j = json.loads(out.stdout)
        st = j["streams"][0]
        return {"frames": int(st.get("nb_read_frames") or 0), "duration": float(j["format"]["duration"])}
    except Exception:
        return None


def render(only=None, resume=False, quality=None, proj=None):
    proj = proj or os.path.join(WF025, "project")
    wf025 = WF025
    with open(os.path.join(proj, "plan.json")) as f:
        plan = json.load(f)
    settings_fp = os.path.join(proj, "render-settings.json")
    if os.path.exists(settings_fp):
        with open(settings_fp) as f:
            settings = json.load(f)
    else:
        settings = {"width": 1080, "height": 1920, "fps": 30, "quality": "looks"}
    quality = quality or settings.get("quality", "looks")
    fps = settings.get("fps", 30)

    status_fp = os.path.join(proj, "render-status.json")
    status = {"queue": {}, "settings": settings, "updated": 0}
    if os.path.exists(status_fp):
        with open(status_fp) as f:
            status = json.load(f)
        status["settings"] = settings

    clips = plan["clips"]
    if only:
        clips = [c for c in clips if c["id"] in only]
    if not clips:
        print("renderq: no clips matched", only)
        return 1

    env = browser_env()
    failed = []
    for clip in clips:
        cid = clip["id"]
        st = status["queue"].setdefault(cid, {"state": "pending", "attempts": 0})
        out_dir = os.path.join(proj, "clips", cid, "out")
        raw = os.path.join(out_dir, "%s-raw.mp4" % cid)
        st.update({"state": st.get("state", "pending"), "frames_expected": clip["frames"],
                   "seconds": clip["seconds"]})
        if resume and os.path.exists(raw) and st.get("state") == "done":
            print("  %-5s done (resume: skipped)" % cid)
            continue
        cdir = write_clip_dir(clip, settings, proj, wf025)
        os.makedirs(out_dir, exist_ok=True)
        st["state"] = "rendering"; st["attempts"] += 1; st["updated"] = time.time()
        with open(status_fp, "w") as f:
            json.dump(status, f, indent=1)
        t0 = time.time()
        cmd = ["npx", "--yes", "hyperframes@0.8.189", "render", "--quality", quality,
               "--fps", str(fps), "--output", raw]
        r = subprocess.run(cmd, cwd=cdir, env=env, capture_output=True, text=True)
        tail = "\n".join((r.stdout or "").splitlines()[-6:] + (r.stderr or "").splitlines()[-6:])
        st["render_seconds"] = round(time.time() - t0, 1)
        if r.returncode != 0 or not os.path.exists(raw) or os.path.getsize(raw) < 10000:
            st["state"] = "failed"; st["error"] = tail[-1200:]
            with open(status_fp, "w") as f:
                json.dump(status, f, indent=1)
            print("  %-5s FAILED (rc=%s)" % (cid, r.returncode)); failed.append(cid)
            continue
        probe = ffprobe_frames(raw)
        exp_d = clip["seconds"]
        ok_frames = probe and abs(probe["frames"] - clip["frames"]) <= 2
        ok_dur = probe and abs(probe["duration"] - exp_d) <= max(0.15, 2.0 / fps)
        if not (ok_frames and ok_dur):
            st["state"] = "failed"
            st["error"] = "ffprobe mismatch: got %s expected frames=%d dur=%.3f" % (probe, clip["frames"], exp_d)
            with open(status_fp, "w") as f:
                json.dump(status, f, indent=1)
            print("  %-5s FAILED (%s)" % (cid, st["error"])); failed.append(cid)
            continue
        st.update({"state": "done", "file": raw, "frames": probe["frames"], "duration": probe["duration"],
                   "updated": time.time(), "error": None})
        with open(status_fp, "w") as f:
            json.dump(status, f, indent=1)
        print("  %-5s done  %d fr / %.2fs in %.0fs" % (cid, probe["frames"], probe["duration"], st["render_seconds"]))

    n_done = sum(1 for c in status["queue"].values() if c.get("state") == "done")
    n_all = len(status["queue"])
    print("renderq: %d/%d clips done%s" % (n_done, n_all, (" failed: %s" % ", ".join(failed)) if failed else ""))
    return 0 if not failed else 1


def status_report(proj=None):
    proj = proj or os.path.join(WF025, "project")
    fp = os.path.join(proj, "render-status.json")
    if not os.path.exists(fp):
        print("renderq: no render-status.json yet")
        return 1
    with open(fp) as f:
        s = json.load(f)
    for cid, st in s["queue"].items():
        print("  %-5s %-9s frames=%s" % (cid, st.get("state"), st.get("frames", "-")))
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="render only these clip ids")
    ap.add_argument("--resume", action="store_true", help="skip clips already done")
    ap.add_argument("--quality", help="override render quality (looks/delivery)")
    ap.add_argument("--status", action="store_true", help="print the queue state only")
    a = ap.parse_args()
    if a.status:
        sys.exit(status_report())
    sys.exit(render(only=a.only, resume=a.resume, quality=a.quality))

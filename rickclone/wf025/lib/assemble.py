#!/usr/bin/env python3
"""assemble.py -- WF025 M8: assemble the finished film. Audio is built on the SUPPLIED timeline.

Narration:
  * one edge-tts clip per scene (voice from render-settings.json, default en-US-AriaNeural),
    written to project/voice/<id>.raw.mp3
  * WordBoundary events are CAPTURED as they stream -> project/voice/words.json. Word times are
    MEASURED, never invented, and never used to stretch anything.

Timeline (iron rule: only the user's timestamps move anything):
  * each narration clip is placed at its scene's t_start with an adelay -- no stretching, no
    re-timing, no padding of scenes. If a scene's speech is longer than its scene, assemble
    FAILS LOUDLY (exit 1) instead of speeding the audio up.

Video (two modes, decided by the plan):
  * any clip with transition_in.type == "dissolve"  -> the final film comes from the FULL single
    render (wf025/index.html), because a cross-dissolve needs both sides' frames; the full render
    already contains them at the exact timeline positions.
  * no dissolves -> the scene clips are concat-joined in exact order (all cuts).
    (--mode concat|full overrides the automatic choice.)

Music: music bed (default ../proto/music/ambience.wav) looped to the film length and ducked under
the narration (sidechain), then a 2-pass loudnorm to -14 LUFS (TP <= -1.5). Output out/<name>.
"""
import argparse
import asyncio
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
WF025 = os.path.dirname(HERE)
FFMPEG = "/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffmpeg"
FFPROBE = "/home/appuser/.local/lib/python3.12/site-packages/static_ffmpeg/bin/linux/ffprobe"
LUFS, TP_AIM, TP_MAX = -14.0, -2.0, -1.5


def sh(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError("cmd failed: %s\n%s\n%s" % (" ".join(args), r.stdout[-800:], r.stderr[-1200:]))
    return r


def field(name, txt):     # a value from loudnorm's json report
    import re
    m = re.findall(r'"%s"\s*:\s*"([^"]+)"' % name, txt)
    return m[-1] if m else None


def ffprobe_dur(path):
    r = sh([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "json", path])
    return float(json.loads(r.stdout)["format"]["duration"])


# ---------------- narration (M8a) ----------------
async def tts_one(text, out_mp3, voice):
    import edge_tts
    words = []
    # boundary="WordBoundary" is REQUIRED in edge-tts >= 7.4 (default is SentenceBoundary,
    # which yields no per-word timing events). Measured word offsets feed QC group E.
    tts = edge_tts.Communicate(text, voice, boundary="WordBoundary")
    with open(out_mp3, "wb") as f:
        async for chunk in tts.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "word": chunk.get("text", ""),
                    "offset_s": round(chunk.get("offset", 0) / 1e7, 3),     # 100ns ticks -> s
                    "duration_s": round(chunk.get("duration", 0) / 1e7, 3),
                })
    return words


def narration(proj, voice=None, force=False):
    with open(os.path.join(proj, "plan.json")) as f:
        plan = json.load(f)
    settings_fp = os.path.join(proj, "render-settings.json")
    settings = json.load(open(settings_fp)) if os.path.exists(settings_fp) else {}
    voice = voice or settings.get("voice", "en-US-AriaNeural")
    vdir = os.path.join(proj, "voice")
    os.makedirs(vdir, exist_ok=True)
    words_all = {}
    wp = os.path.join(vdir, "words.json")
    if os.path.exists(wp):
        words_all = json.load(open(wp)).get("scenes", {})
    for clip in plan["clips"]:
        cid = clip["id"]
        raw = os.path.join(vdir, "%s.raw.mp3" % cid)
        if force or not os.path.exists(raw) or os.path.getsize(raw) < 1000:
            for attempt in (1, 2, 3):
                try:
                    words_all[cid] = asyncio.run(tts_one(clip["narration_text"], raw, voice))
                    break
                except Exception as e:
                    if attempt == 3:
                        raise RuntimeError("edge-tts failed for %s: %s" % (cid, e))
                    time.sleep(2 * attempt)
            with open(wp, "w") as f:
                json.dump({"voice": voice, "measured": "WordBoundary offsets captured while streaming", "scenes": words_all}, f, indent=1)
        dur = ffprobe_dur(raw)
        slack = clip["seconds"] - dur
        flag = ""
        if slack < 0:
            # the speech does not fit the SUPPLIED scene length: fail loudly, never stretch
            raise RuntimeError(
                "assemble: narration for %s is %.2fs but the scene (from the supplied timestamps) is %.2fs -- "
                "%+.2fs over. Re-cut the script or the timing; assemble never stretches audio to fit."
                % (cid, dur, clip["seconds"], -slack))
        if slack < 0.35:
            flag = " (tight: %.2fs slack)" % slack
        print("  voice %-5s %.2fs in %.2fs scene%s" % (cid, dur, clip["seconds"], flag))
    return plan, settings


# ---------------- video mode ----------------
def pick_video_mode(plan, force_mode=None):
    if force_mode in ("concat", "full"):
        return force_mode
    if any(c["transition_in"].get("type") == "dissolve" for c in plan["clips"]):
        return "full"
    return "concat"


def full_render(proj, quality=None):
    """Render wf025/index.html (the whole timeline, dissolves native) once."""
    out = os.path.join(WF025, "out", "film-raw.mp4")
    if os.path.exists(out) and os.path.getsize(out) > 10000:
        print("  full render exists, reusing %s" % out)
        return out
    os.makedirs(os.path.dirname(out), exist_ok=True)
    from renderq import browser_env
    env = browser_env()
    settings = json.load(open(os.path.join(proj, "render-settings.json"))) if os.path.exists(os.path.join(proj, "render-settings.json")) else {}
    fps = settings.get("fps", 30)
    q = quality or settings.get("quality", "looks")
    print("  full render -> %s (this is the long one)" % out)
    subprocess.run(["npx", "--yes", "hyperframes@0.8.189", "render", "--quality", q, "--fps", str(fps), "--output", out],
                   cwd=WF025, env=env, check=False)
    if not os.path.exists(out) or os.path.getsize(out) < 10000:
        raise RuntimeError("full render failed (no output)")
    return out


def concat_clips(proj, plan):
    """Concat the per-scene clips in exact order (all-cut films)."""
    parts = []
    for clip in plan["clips"]:
        p = os.path.join(proj, "clips", clip["id"], "out", "%s-raw.mp4" % clip["id"])
        if not os.path.exists(p):
            raise RuntimeError("concat: missing clip %s (run renderq first)" % clip["id"])
        parts.append(p)
    lst = os.path.join(proj, "clips", "concat.txt")
    with open(lst, "w") as f:
        for p in parts:
            f.write("file '%s'\n" % p)
    out = os.path.join(WF025, "out", "film-raw.mp4")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sh([FFMPEG, "-y", "-hide_banner", "-nostats", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
        "-c", "copy", out])
    return out


# ---------------- audio mix ----------------
def mix_audio(proj, plan, settings):
    """Narration at each scene's t_start + ducked music bed -> project/audio/mix.wav (exact timeline)."""
    adir = os.path.join(proj, "audio")
    os.makedirs(adir, exist_ok=True)
    bed = settings.get("music_bed") or os.path.join(WF025, "proto", "music", "ambience.wav")
    if not os.path.exists(bed):
        bed = None
    total = plan["total_seconds"]
    inputs, filters = [], []
    idx = 0
    # adelay takes ONE input (its delay list is per-CHANNEL, not per-input), so each
    # voice stream gets its own adelay BEFORE amix — chaining delays onto one filter
    # with 6 input labels fails to link ("More input link labels ... than it has inputs").
    for clip in plan["clips"]:
        src = os.path.join(proj, "voice", "%s.raw.mp3" % clip["id"])
        inputs += ["-i", src]
        filters.append("[%d:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=%d:all=1[d%d]"
                       % (idx, int(round(clip["t_start"] * 1000)), idx))
        idx += 1
    n_voice = idx
    mix_in = "".join("[d%d]" % i for i in range(n_voice))
    filters.append("%samix=inputs=%d:normalize=0[vx]" % (mix_in, n_voice))
    if bed:
        inputs += ["-stream_loop", "-1", "-i", bed]
        bed_idx = idx
        filters.append("[%d:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:%.3f,asetpts=N/SR/TB[bedraw]" % (bed_idx, total))
        filters.append("[vx]asplit=2[vk][vm]")
        filters.append("[bedraw][vk]sidechaincompress=threshold=0.05:ratio=3:attack=20:release=350[bedd]")
        filters.append("[vm][bedd]amix=inputs=2:duration=first:normalize=0[premix]")
    else:
        filters.append("[vx]anull[premix]")
    out = os.path.join(adir, "mix.wav")
    cmd = [FFMPEG, "-y", "-hide_banner", "-nostats", "-loglevel", "error"] + inputs + [
        "-filter_complex", ";".join(filters), "-map", "[premix]", "-t", "%.3f" % total, "-c:a", "pcm_s16le", out]
    sh(cmd)
    return out


def loudnorm_mux(video, audio, out_path, total):
    """2-pass loudnorm to -14 LUFS on the mix, muxed under the (copied) picture."""
    t = os.path.join(os.path.dirname(out_path), ".sound")
    os.makedirs(t, exist_ok=True)
    r = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", audio, "-vn",
                        "-af", "loudnorm=I=%.0f:TP=%.1f:LRA=11:print_format=json" % (LUFS, TP_AIM), "-f", "null", "-"],
                       capture_output=True, text=True)
    with open(os.path.join(t, "pass1.txt"), "w") as f:
        f.write(r.stderr)
    ln = ("loudnorm=I=%.0f:TP=%.1f:LRA=11:"
          "measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s:linear=true"
          % (LUFS, TP_AIM, field("input_i", r.stderr), field("input_tp", r.stderr),
             field("input_lra", r.stderr), field("input_thresh", r.stderr), field("target_offset", r.stderr)))
    sh([FFMPEG, "-y", "-hide_banner", "-nostats", "-loglevel", "error", "-i", video, "-i", audio,
        "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", ln,
        "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-t", "%.3f" % total,
        "-movflags", "+faststart", out_path])
    r2 = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", out_path, "-vn", "-af", "ebur128=peak=true",
                         "-f", "null", "-"], capture_output=True, text=True)
    lines = r2.stderr.splitlines()
    i_lufs = tp = None
    # ebur128's summary puts "Peak:" (under "True peak:") ~12 lines after
    # "Integrated loudness:" — scan the whole stderr, not a 6-line window.
    for m in lines:
        if i_lufs is None and "I:" in m and "LUFS" in m and "TARGET" not in m:
            try: i_lufs = float(m.split("I:")[1].split("LUFS")[0].strip())
            except Exception: pass
        if tp is None and "Peak:" in m and "dBFS" in m:
            try: tp = float(m.split("Peak:")[1].split("dBFS")[0].strip())
            except Exception: pass
    ok = i_lufs is not None and abs(i_lufs - LUFS) <= 0.5 and tp is not None and tp <= TP_MAX
    return {"integrated_lufs": i_lufs, "true_peak": tp, "ok": ok}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", default="wf025-film.mp4")
    ap.add_argument("--mode", choices=["concat", "full"], help="override the automatic video mode")
    ap.add_argument("--voice", help="override narration voice")
    ap.add_argument("--renarrate", action="store_true", help="re-run edge-tts even if clips exist")
    ap.add_argument("--skip-narration", action="store_true", help="reuse existing voice clips (offline)")
    a = ap.parse_args()
    proj = os.path.join(WF025, "project")
    with open(os.path.join(proj, "plan.json")) as f:
        plan = json.load(f)
    settings_fp = os.path.join(proj, "render-settings.json")
    settings = json.load(open(settings_fp)) if os.path.exists(settings_fp) else {"width": 1080, "height": 1920, "fps": 30, "quality": "looks"}
    if not os.path.exists(settings_fp):
        with open(settings_fp, "w") as f:
            json.dump(settings, f, indent=1)

    if not a.skip_narration:
        print("assemble: narration (edge-tts, WordBoundary timings measured)")
        plan, settings = narration(proj, voice=a.voice, force=a.renarrate)
    else:
        missing = [c["id"] for c in plan["clips"]
                   if not os.path.exists(os.path.join(proj, "voice", "%s.raw.mp3" % c["id"]))]
        if missing:
            print("assemble: --skip-narration but missing voice for %s" % ", ".join(missing))
            return 1

    mode = pick_video_mode(plan, a.mode)
    print("assemble: video mode = %s" % mode)
    if mode == "full":
        video = full_render(proj, quality=settings.get("quality"))
    else:
        video = concat_clips(proj, plan)

    print("assemble: audio mix (narration at supplied t_start + ducked bed)")
    audio = mix_audio(proj, plan, settings)

    out = os.path.join(WF025, "out", a.name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    print("assemble: loudnorm + mux -> %s" % out)
    res = loudnorm_mux(video, audio, out, plan["total_seconds"])
    print("assemble: loudness %s LUFS (aim %.0f), TP %s dBFS (max %.1f) -> %s"
          % (res["integrated_lufs"], LUFS, res["true_peak"], TP_MAX, "OK" if res["ok"] else "OUT OF RANGE"))
    d = ffprobe_dur(out)
    print("assemble: final duration %.3fs (plan %.3fs, drift %+.3fs)" % (d, plan["total_seconds"], d - plan["total_seconds"]))
    if not res["ok"] or abs(d - plan["total_seconds"]) > 0.2:
        print("assemble: FAILED verification")
        return 1
    print("assemble: OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())

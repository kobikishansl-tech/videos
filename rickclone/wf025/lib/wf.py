#!/usr/bin/env python3
"""wf.py -- WF025 scene production engine: one CLI for the whole pipeline (M1-M10).

  python3 lib/wf.py import     project/script.srt          # M1 (or .vtt/.txt/.json)
  python3 lib/wf.py breakdown                              # M2: scenes.json
  python3 lib/wf.py plan                                   # M5: scenes.js + index.html + plan.json
  python3 lib/wf.py render  [--resume] [--only sc03]      # M7: per-scene queue
  python3 lib/wf.py assemble [--name x.mp4] [--mode full]  # M8: narration + music + final film
  python3 lib/wf.py qc                                     # M10: validators (exit 1 on any failure)
  python3 lib/wf.py ui [--port 8600]                       # M9: production dashboard
  python3 lib/wf.py presets                                # M6: the camera move library
  python3 lib/wf.py all                                    # import->breakdown->plan->qc (no renders)

IRON RULE: every stage treats the script's supplied timestamps as verbatim; nothing re-times,
stretches, or pads. Failures exit non-zero with the reason -- never silently ignored.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WF025 = os.path.dirname(HERE)
PROJ = os.path.join(WF025, "project")


def _import(args):
    src = args[0] if args else os.path.join(PROJ, "script.srt")
    out = args[1] if len(args) > 1 else PROJ
    r = subprocess.run([sys.executable, os.path.join(HERE, "script_io.py"), src, out])
    return r.returncode


def _breakdown(args):
    seg = os.path.join(PROJ, "segments.json")
    if not os.path.exists(seg):
        print("wf: no segments.json -- run `wf.py import` first")
        return 1
    r = subprocess.run([sys.executable, os.path.join(HERE, "breakdown.py"), seg, PROJ])
    return r.returncode


def _plan(args):
    r = subprocess.run([sys.executable, os.path.join(HERE, "plan.py")])
    return r.returncode


def _render(args):
    cmd = [sys.executable, os.path.join(HERE, "renderq.py")]
    if "--resume" in args:
        cmd.append("--resume"); args = [a for a in args if a != "--resume"]
    if "--only" in args:
        i = args.index("--only")
        cmd += ["--only"] + args[i + 1:]
    r = subprocess.run(cmd)
    return r.returncode


def _assemble(args):
    r = subprocess.run([sys.executable, os.path.join(HERE, "assemble.py")] + args)
    return r.returncode


def _qc(args):
    r = subprocess.run([sys.executable, os.path.join(HERE, "qc.py")] + args)
    return r.returncode


def _ui(args):
    port = 8600
    if "--port" in args:
        port = int(args[args.index("--port") + 1])
    from ui import serve
    serve(port)
    return 0


PRESET_BANDS_JS = """
global.window = global; global.THREE = {};
require('%s/proto/engine/camera_lib.js');
const CL = RT.CAMERA_LIB;
const bands = {
  ESTAB:'wide composed hold 2..7.8s, settle drift', MED:'medium static, dist~2.6, fov 42',
  CLOSEUP:'close static, dist~1.4, fov 36', XCU:'extreme close-up, dist~0.8, fov 30, breathing drift',
  LOWA:'low angle, below eye line', HIGHA:'high angle, dist~5.5, fov 46',
  TRACK:'follow the subject, sampled keys', DOLLY:'distance ramp from~3.0 to~1.6',
  ORBIT:'arc a0..a1 around target, r~2.6', CRANE:'rise+retreat 1.5->5.5m',
  OTS:'over-the-shoulder, dist~1.9, fov 38', PUSH:'fast punch-in 3.2->1.9',
  PULL:'slow reveal 1.9->3.2', WHIP:'4-8 frame blur-as-cut marker',
  FROZEN:'near-hold with wobble >= 0.066/s', POSTCARD:'ending frame, dist settle 6.0->5.2',
};
for (const m of CL.MOVES) console.log('  ' + m.padEnd(9) + (bands[m] || ''));
console.log('');
console.log('16 moves registered: ' + (CL.MOVES.length === 16 ? 'OK' : 'MISMATCH (' + CL.MOVES.length + ')'));
""" % WF025


def _presets(args):
    """M6: print the camera move library (reads it from the actual JS with node)."""
    r = subprocess.run(["node", "-e", PRESET_BANDS_JS], capture_output=True, text=True)
    print(r.stdout or r.stderr)
    return r.returncode


def _all(args):
    rc = 0
    for step in (_import, _breakdown, _plan, _qc):
        rc = step([])
        if rc != 0:
            return rc
    print("wf: plan ready. next: `wf.py render` (per-scene queue) then `wf.py assemble`")
    return 0


def main():
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help", "help"):
        print(__doc__)
        return 0
    cmd = sys.argv[1]
    args = sys.argv[2:]
    table = {"import": _import, "breakdown": _breakdown, "plan": _plan, "render": _render,
             "assemble": _assemble, "qc": _qc, "ui": _ui, "presets": _presets, "all": _all}
    if cmd not in table:
        print("wf: unknown command %r -- see `wf.py help`" % cmd)
        return 2
    return table[cmd](args)


if __name__ == "__main__":
    sys.exit(main())

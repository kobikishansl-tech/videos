/* film.js -- WF025 M5: cinematic scene generator. DATA-DRIVEN over window.PROJECT.
 *
 * For every scene record (from scenes.js, produced by the Python plan step from the user's
 * script) this file configures: set + mood, character placement/paths, props (via the cast
 * propN hook), camera shots (RT.CAMERA_LIB presets), and transitions (SF.cam cut/dissolve).
 *
 * Contract with window.PROJECT.scenes[i]:
 *   id, duration, environment, camera{preset, params?}, characters[{name, from_spot, to_spot,
 *   action, props}], lighting{hour}, transition_in{type, frames}
 *
 * window.WF_ACTIVE_SCENE (optional): if set (per-clip renders write their own index.html that
 * defines it), only that scene is staged, with its local time starting at 0.
 *
 * Protected timestamps: t_start/t_end are used ONLY as read; nothing is stretched to fit --
 * a character that cannot reach its to_spot in time simply walks slower (the path function
 * is clamped by duration, never the other way round).
 */
(() => { try {
  const $ = (s) => document.querySelector(s);
  const PR = window.PROJECT;
  if (!PR || !PR.scenes || !PR.scenes.length) throw new Error("film.js: window.PROJECT missing or empty");
  const active = window.WF_ACTIVE_SCENE || null;
  const scenes = active ? PR.scenes.filter((s) => s.id === active) : PR.scenes;
  if (!scenes.length) throw new Error("film.js: no scene " + active + " in PROJECT");

  const T0 = active ? 0 : scenes[0].narration.t_start;   // film-time of scene[0] start in this render
  const DUR = active ? scenes[0].duration : PR.total_duration;

  // ---------------- stage + sets ----------------
  const stage = SF.stage($("#stage"), { width: 1080, height: 1920, scale: 1, fov: 44, near: 0.1, far: 200 });
  if (active) document.title = "WF025 clip " + active;
  const envNames = scenes.map((s) => s.environment).filter((v, i, a) => a.indexOf(v) === i);
  const sets = {};
  for (const name of envNames) {
    if (!RT.sets || !RT.sets[name]) throw new Error("film.js: no set factory RT.sets." + name);
    sets[name] = RT.sets[name](stage);
    stage.addSet(sets[name]);
  }
  const spot = (setName, spotName, thrown) => {
    const st = sets[setName];
    if (!st.spots || !(spotName in st.spots)) throw new Error("film.js: set " + setName + " has no spot " + spotName + " (scene " + thrown.id + ")");
    return st.spots[spotName].slice();
  };

  // ---------------- character runners: pos(t) + pose(t) per scene ----------------
  const easeIO = (u) => u * u * (3 - 2 * u);
  const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function makeRunner(sc, c) {   // time in SECONDS, local to the scene (translate outside)
    const rig = RT[c.name.toUpperCase()];
    if (!rig || !RT.cast[c.name]) throw new Error("film.js: no character " + c.name + " in the cast library");
    let from = spot(sc.environment, c.from_spot || "center", sc);
    const to = c.to_spot ? spot(sc.environment, c.to_spot, sc) : from.slice();
    // auto two-shot staging: stationary talk scenes pull subjects to a measured
    // conversational distance (2.4 m) so both fit a portrait lens -- staging, not timestamps
    if (sc.characters.length >= 2 && (c.action === "talk" || c.action === "idle")) {
      const all = sc.characters.map((o) => spot(sc.environment, o.from_spot || "center", sc));
      const mid = all.reduce((a, p) => [a[0] + p[0] / all.length, a[1] + p[1] / all.length, a[2] + p[2] / all.length], [0, 0, 0]);
      const PULL = 1.2, d = Math.hypot(from[0] - mid[0], from[2] - mid[2]);   // each side 1.2m => 2.4m apart
      if (d > PULL) { const k = PULL / d; from = [mid[0] + (from[0] - mid[0]) * k, from[1], mid[2] + (from[2] - mid[2]) * k]; }
    }
    const walking = (c.action === "walk" || c.action === "interact");
    // hand props declared by the scene (e.g. the courier's parcel): drawn at the near hand
    const propN = (c.props && c.props.indexOf("parcel") >= 0) || (sc.props && sc.props.indexOf("parcel") >= 0)
      ? (g, D, h) => {
        g.save(); g.translate(h[0], h[1] + 0.02);
        g.beginPath(); g.ellipse(0, 0, 0.085, 0.055, -0.35, 0, Math.PI * 2); g.fillStyle = "#c8a05a"; g.fill(); D.stroke(g, 0.011);
        g.beginPath(); g.moveTo(-0.055, -0.01); g.lineTo(0.06, 0.012); D.stroke(g, 0.008, "#8a6a30");
        g.beginPath(); g.moveTo(0.0, -0.055); g.lineTo(0.005, 0.05); D.stroke(g, 0.007, "#8a6a30");
        g.restore();
      }
      : null;
    return {
      name: c.name, private_rig: rig, scene: sc,
      pos(tLocal) {
        const u = clamp01(tLocal / Math.max(0.2, sc.duration));
        if (!walking) return from.slice();
        return lerp3(from, to, easeIO(u));
      },
      pose(tLocal) {
        let p;
        if (c.action === "walk") p = rig.walk(tLocal, { face: null });
        else if (c.action === "interact") {
          const u = clamp01(tLocal / Math.max(0.2, sc.duration));
          if (u < 0.55) p = rig.walk(tLocal, { bps: 2.0 });
          else { p = rig.talk(Math.max(0, tLocal - 0.55 * sc.duration), {}); p.profile = 0.35; p.faceDir = -1; }
        }
        else if (c.action === "talk") { p = rig.talk(tLocal, {}); }
        else if (c.action === "lookback") {
          const u = clamp01(tLocal / Math.max(0.2, sc.duration));
          const k = clamp01((u - 0.45) / 0.35);
          p = rig.walk(tLocal, { bps: 2.0 });
          p.profile = 0.5 * k; p.faceDir = -1;
          p.face = k > 0.5 ? rig.EXPR.focused : null;
        }
        else if (c.action === "reveal") {
          const u = clamp01(tLocal / Math.max(0.2, sc.duration));
          const k = clamp01((u - 0.3) / 0.4);
          p = rig.idle(tLocal, {});
          p.profile = 0.5 * k; p.faceDir = -1; p.tilt = -0.05 * k;
          p.face = k > 0.5 ? rig.EXPR.warm : rig.EXPR.focused;
        }
        else p = rig.idle(tLocal, {});
        if (propN && !p.propN) p.propN = propN;
        return p;
      },
    };
  }

  // ---------------- scenes, keys, runners ----------------
  const keys = [];        // SF.cam keys, accumulated across scenes in order
  const runners = [];     // every runner ever staged; onFrame drives only the CURRENT span's
  const sceneSpan = scenes.map((s) => {
    const t0 = active ? 0 : s.narration.t_start;
    return { scene: s, t0, t1: t0 + s.duration };
  });

  // ---------------- camera shot builders (host-side composition of the CAMERA_LIB bands) ----------------
  // aimFor(runners, t) -> [aim point, head point, isTwoShot] in world metres.
  function aimFor(rs, t) {
    const p = rs[0].pos(t);
    const head = [p[0], p[1] + 1.45, p[2]];
    if (rs.length >= 2) {
      const q = rs[1].pos(t);
      return [[(p[0] + q[0]) / 2, p[1] + 1.0, (p[2] + q[2]) / 2], head, true];
    }
    return [[p[0], p[1] + 1.0, p[2]], head, false];
  }

  const SHOTS = {
    ESTAB(sc, rs, t1, set) {
      const tgt = aimFor(rs, 0)[0];
      const v = set.views && set.views.aWide ? set.views.aWide : null;
      const pos = v ? v.pos : [tgt[0] + 2.2, 3.1, tgt[2] + 8.5];
      const look = v ? v.look : [tgt[0], 1.7, tgt[2] - 1.0];
      return RT.CAMERA_LIB.build("ESTAB", { pos, look, fov: v && v.fov ? v.fov : 44, t0: 0, t1 });
    },
    TRACK(sc, rs, t1) {
      const follow = (t) => { const p = rs[0].pos(t); return [p[0], p[1] + 1.0, p[2]]; };
      return RT.CAMERA_LIB.build("TRACK", { follow, dist: 2.8, height: 2.65, fov: 42, back: 3.2, t0: 0, t1 });
    },
    MED(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("MED", { target: c, look: [c[0], c[1], c[2] + 2.4], dist: 2.6, fov: 42, t0: 0, t1 });
    },
    CLOSEUP(sc, rs, t1) {
      const head = aimFor(rs, t1 / 2)[1];
      return RT.CAMERA_LIB.build("CLOSEUP", { target: head, look: [head[0], head[1], head[2] + 1.9], dist: 1.4, fov: 36, t0: 0, t1 });
    },
    XCU(sc, rs, t1) {
      const head = aimFor(rs, t1 / 2)[1];
      return RT.CAMERA_LIB.build("XCU", { target: head, look: [head[0], head[1], head[2] + 1.5], dist: 0.8, fov: 30, t0: 0, t1 });
    },
    LOWA(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      const tgt = [c[0], 0.55, c[2]];                            // aim low: the subject looms over the lens
      return RT.CAMERA_LIB.build("LOWA", { target: tgt, look: [c[0], 0.55, c[2] + 2.2], dist: sc.characters.length >= 2 ? 4.2 : 2.2, fov: 40, t0: 0, t1 });
    },
    HIGHA(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      // high angle looking down onto the subject (explicit keys; camera above the eye-line band)
      return { _direct: true,
        k0: { pos: [c[0], 4.6, c[2] + 4.4], look: [c[0], 0.95, c[2]], fov: 46 },
        k1: { pos: [c[0], 5.1, c[2] + 4.8], look: [c[0], 0.95, c[2]], fov: 46 } };
    },
    DOLLY(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("DOLLY", { target: [c[0], 1.2, c[2]], back: [0, 0, 1], from: 3.0, to: 1.6, height: 1.45, fov: 42, t0: 0, t1 });
    },
    ORBIT(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("ORBIT", { target: [c[0], 1.2, c[2]], a0: -0.7, a1: 0.7, radius: 2.6, fov: 42, t0: 0, t1 });
    },
    CRANE(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("CRANE", { target: [c[0], 1.2, c[2]], back: [0, 0, 1], fromY: 1.5, toY: 5.2, fromD: 3.2, toD: 8.0, fov: 46, t0: 0, t1 });
    },
    OTS(sc, rs, t1) {
      const p = rs[0].pos(t1 / 2);
      return RT.CAMERA_LIB.build("OTS", { target: [p[0], 1.2, p[2]], shoulder: [p[0], 1.2, p[2]], dist: 1.9, fov: 38, t0: 0, t1 });
    },
    PUSH(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("PUSH", { target: [c[0], 1.2, c[2]], back: [0, 0, 1], from: 3.2, to: 1.9, height: 1.42, fov: 40, t0: 0, t1 });
    },
    PULL(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("PULL", { target: [c[0], 1.2, c[2]], back: [0, 0, 1], from: 1.9, to: 3.2, height: 1.42, fov: 40, t0: 0, t1 });
    },
    FROZEN(sc, rs, t1) {
      const c = aimFor(rs, t1 / 2)[0];
      return RT.CAMERA_LIB.build("FROZEN", { target: [c[0], 1.2, c[2]], look: [c[0], 1.2, c[2] + 2.4], dist: 2.4, hz: 2.0, fov: 42, t0: 0, t1 });
    },
    POSTCARD(sc, rs, t1, set) {
      const c = aimFor(rs, t1 / 2)[0];
      const v = set.views && set.views.eBack ? set.views.eBack : null;
      if (v) return { _direct: true, k0: { pos: v.pos, look: v.look, fov: v.fov || 44 }, k1: null };
      return RT.CAMERA_LIB.build("POSTCARD", { target: [c[0], 1.2, c[2]], dist0: 6.0, dist: 5.2, fov0: 46, fov: 44, t0: 0, t1 });
    },
    WHIP(sc, rs, t1) {
      const head = aimFor(rs, t1 / 2)[1];
      return RT.CAMERA_LIB.build("WHIP", { pos: [head[0] + 0.8, head[1], head[2] + 2.3], look: head, fov: 42 });
    },
  };

  // sample a move into SF.cam keys (SF.cam interpolates linearly between keys, so moves that
  // sweep -- TRACK -- are sampled every 0.4 s like the Phase 4 composition did)
  function pushMove(sc, move, t0, t1, isFirst) {
    const trans = sc.transition_in || { type: "cut", frames: 0 };
    const setName = sc.environment;
    const startEase = t0 <= 0 ? undefined : (trans.type === "cut" ? "cut" : "dissolve");
    const mk = (lt, point, opt) => {
      const k = { t: t0 + lt, pos: point.pos, look: point.look, fov: point.fov, set: setName, ease: opt.ease || "push" };
      const d = Math.hypot(k.pos[0] - k.look[0], k.pos[1] - k.look[1], k.pos[2] - k.look[2]);
      if (isFinite(d) && d > 0.1) k.focus = d;
      return k;
    };
    if (move._direct) {   // explicit key pair (HIGHA / POSTCARD views)
      const k0 = mk(0, move.k0, { ease: startEase });
      if (trans.type === "dissolve") k0.dur = Math.min((sc.transition_in.frames || 12) / 30, t1 - t0);
      keys.push(k0);
      if (move.k1) keys.push(mk(t1 - t0, move.k1, {}));
      return;
    }
    const span = t1 - t0;
    const sampling = (sc.camera.preset === "TRACK" || sc.camera.preset === "ORBIT");
    if (sampling) {
      const n = Math.max(2, Math.ceil(span / 0.4));
      for (let i = 0; i <= n; i++) {
        const lt = span * i / n, pt = move(lt);
        keys.push(mk(lt, pt, { ease: i === 0 ? startEase : "push" }));
      }
      return;
    }
    keys.push(mk(0, move(0), { ease: startEase }));
    keys.push(mk(span / 2, move(span / 2), {}));
    keys.push(mk(span, move(span), {}));
  }

  // walk scenes: TRACK keys are built from a follow() that must know each runner's path; the
  // TRACK builder takes rs[0], so scenes are built in order and runners exist before their keys
  for (let si = 0; si < scenes.length; si++) {
    const sc = scenes[si];
    const t0 = active ? 0 : sc.narration.t_start;
    const set = sets[sc.environment];
    const rs = sc.characters.map((c) => {
      const r = makeRunner(sc, c);
      // the card: the cast factory places it on the ground at the from-spot (world->local via parent)
      r.card = RT.cast[c.name](stage, r.pos(0), { parent: set.group, name: sc.id + ":" + c.name });
      runners.push(r);
      return r;
    });
    if (!rs.length) throw new Error("film.js: scene " + sc.id + " has no characters to stage");
    const preset = sc.camera.preset;
    if (!SHOTS[preset]) throw new Error("film.js: no camera shot builder for preset " + preset);
    pushMove(sc, SHOTS[preset](sc, rs, t0 + sc.duration, set), t0, t0 + sc.duration, si === 0);
  }

  SF.cam(stage, keys, {
    moodAt: function (setName, t) {
      const st = sets[setName]; if (!st || !st.mood) return null;
      // lighting: the ACTIVE scene's hour applies within its own span (scene-scoped arc)
      let sp = null;
      for (const s of sceneSpan) { if (t >= s.t0 - 1e-6 && t < s.t1 + 1e-6) { sp = s; break; } }
      const hour = sp && sp.scene.lighting && sp.scene.lighting.hour != null ? sp.scene.lighting.hour : null;
      const m = Object.assign({}, st.mood);
      if (hour != null && st.setDay) { st.setDay(hour, stage); m.day = hour; }
      else if (st.setDay) st.setDay(m.day == null ? 0 : m.day, stage);
      return m;
    },
  });

  // ---------------- per-frame staging: only the current span's runners move ----------------
  stage.onFrame.push((t, st) => {
    let cur = null;
    for (const s of sceneSpan) { if (t >= s.t0 - 1e-6 && t < s.t1 + 1e-6) { cur = s; break; } }
    const live = cur ? cur.scene.id : null;
    const lt = cur ? Math.max(0, t - cur.t0) : 0;
    for (const r of runners) {
      const inScene = r.scene.id === live;
      if (r.card) r.card.group.visible = !!inScene;
      if (!inScene) continue;
      const pos = r.pos(lt), pose = r.pose(lt);
      r.card.group.position.set(pos[0], pos[1], pos[2]);
      r.card.set(pose);
    }
  });

  // ---------------- timeline ----------------
  stage.clock = { t: 0 };
  stage.renderAt(0);
  window.__short = { stage, sets, runners, sceneSpan };
  const tl = gsap.timeline({ paused: true });
  tl.to(stage.clock, { t: DUR, duration: DUR, ease: "none", onUpdate: () => stage.renderAt(stage.clock.t) }, 0);
  window.__timelines["short"] = tl;
} catch (err) {
  console.error("film build failed: " + err.message + " | " + (err.stack || "").split("\n").slice(0, 8).join(" ~ "));
} })();

/* otto.js — WF025 character library #2: "OTTO" (original design, no reference copying).
 *
 * An old fruit-stand keeper: grey flat cap, moustache, orange scarf, long brown coat.
 * Rounder, slightly shorter than Mila — reads as "settled, rooted" against her quick walk.
 *
 * Same rig family as mila.js: reuses SF.draw (D.*) primitives so he belongs to the
 * measured family look (ink lines, dark tube arms 0.03, ball hands, near-white head),
 * with the same pose language:
 *   pose.turn / pose.profile / pose.faceDir — same spin-squeeze + true-side blend
 *   bob, tilt, kick, step, sit/seatH, armN, armF, face expressions, shoeCol, talk
 *
 * Makers:
 *   RT.cast.otto(stage, pos, opts) -> card standing on the ground, contact shadow
 *   RT.OTTO.walk(t, o) / run / talk / idle -> pose makers, same o conventions as RT.MILA
 *   RT.OTTO.EXPR -> ready expression objects
 */
window.RT = window.RT || {};
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpA = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

  // palette — original colours, richer than Mila's to signal age and warmth:
  const CAP = "#8d949c";       // grey flat cap
  const CAP_D = "#6c7178";     // cap shade
  const HAIR = "#c9c4bd";      // grey hair tufts at the sides
  const COAT = "#8a5a42";      // brown coat
  const COAT_D = "#6d4534";    // coat shade
  const SCARF = "#d97b3a";     // orange scarf (his accent colour)
  const SCARF_D = "#b25c22";
  const PANTS = "#4a4d57";     // dark grey trousers
  const BOOTS = "#4a3226";     // dark brown boots
  const SKIN = "#f3d6c4";      // a touch duller than Mila's
  const LIMB = "#2b2027";

  // same conventions as mila.js: [upper, fore] radians, 0 = straight down
  const ARMS = {
    down: (s) => [s * 0.22, s * 0.08], out: (s) => [s * 1.45, s * 1.6], point: (s) => [s * 1.72, s * 1.85],
    up: (s) => [s * 2.85, s * 3.02], wide: (s) => [s * 2.0, s * 2.35], cheer: (s) => [s * 2.45, s * 2.95],
    carry: (s) => [s * 2.7, -s * 2.84], hips: (s) => [s * 0.75, -s * 0.55], shrug: (s) => [s * 0.5, s * 1.75],
    offer: (s) => [s * 1.05, s * 0.75], front: (s) => [s * 0.25, -s * 1.05],
  };
  const armOf = (name, s) => (Array.isArray(name) ? name : (ARMS[name] || ARMS.down)(s));

  function shape(g, D, pts, fill, w, seed) {
    D.tracePts(g, pts, true); g.fillStyle = fill; g.fill();
    D.inkLine(g, pts, w == null ? 0.016 : w, { closed: true, seed: seed == null ? 3 : seed });
  }
  function about(g, px, py, rot, fn) {
    if (!rot) { fn(); return; }
    g.save(); g.translate(px, py); g.rotate(rot); g.translate(-px, -py); fn(); g.restore();
  }

  // ---------------- legs (rounder stance: wider stance, straighter dark trousers) ----------------
  function legs(g, D, o) {
    const top = o.top == null ? 0.5 : o.top, x = 0.11, w = 0.055;
    const k = Math.max(-1, Math.min(1, o.kick || 0)), st = Math.max(-1, Math.min(1, o.step || 0));
    const shoe = (fx, fy, dir) => {
      D.limb(g, [[fx, fy + 0.03], [fx, fy - 0.02]], 0.055, PANTS);          // grey cuff
      g.beginPath(); g.ellipse(fx + dir * 0.05, fy - 0.045, 0.09, 0.047, 0, 0, TAU);
      g.fillStyle = o.shoeCol || BOOTS; g.fill(); D.stroke(g, 0.011);
      g.beginPath(); g.ellipse(fx + dir * 0.08, fy - 0.062, 0.032, 0.013, 0, 0, TAU);
      g.fillStyle = "rgba(255,255,255,0.28)"; g.fill();
    };
    if (!k && !st) {   // standing: both feet planted
      D.limb(g, [[-x, top], [-x - 0.01, 0.09]], w);
      D.limb(g, [[x, top], [x + 0.02, 0.09]], w);
      shoe(-x - 0.02, 0.06, -1); shoe(x + 0.03, 0.06, 1); return;
    }
    // stride — same math family as MILA so walk timing stays in sync
    const kl = k < 0 ? -k : 0, kr = k > 0 ? k : 0, span = 2 * x + 0.12;
    const nx = -x - 0.01 - 0.22 * kl + span * Math.max(0, st), ny = 0.09 + 0.18 * kl;
    const fx = x + 0.02 + 0.22 * kr - span * Math.max(0, -st), fy = 0.09 + 0.18 * kr;
    const near = () => { D.limb(g, [[-x, top], [(-x + nx) / 2 - 0.05 * kl, top * 0.5 + 0.06 * kl], [nx, ny]], w); shoe(nx, ny - 0.02, -1); };
    const far = () => { D.limb(g, [[x, top], [(x + fx) / 2 + 0.05 * kr, top * 0.5 + 0.06 * kr], [fx, fy]], w); shoe(fx, fy - 0.02, 1); };
    if (st > 0) { far(); near(); } else { near(); far(); }
  }

  // ---------------- body: long brown coat (hem below hips), orange scarf at the collar ----------------
  function body(g, D, p, sh, k) {
    const bob = p.bob || 0;
    // the coat: one long panel, slightly flared at the hem — Otto's silhouette line
    const hem = 0.5 + 0.03 * (p.kick || 0 ? Math.abs(Math.sin(p.stepPhase || 0)) : 0);
    const coat = [[-0.2, 1.3 + bob], [(0.24 - 0.12 * k), 1.27 + bob], [(0.27 - 0.12 * k), 0.52], [0, hem - 0.02], [-(0.27 - 0.12 * k), 0.52]];
    shape(g, D, coat, COAT, 0.017, 11);
    // coat closure: a vertical placket + buttons down the front
    D.inkLine(g, [[-0.02 - 0.02 * k, 1.26 + bob], [-0.03 - 0.02 * k, hem]], 0.004, { seed: 20 });
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.arc(-0.05, 1.1 - i * 0.22 + bob, 0.013, 0, TAU);
      g.fillStyle = "#5b3826"; g.fill(); D.stroke(g, 0.005);
    }
    // scarf: a rolled band at the collar + one hanging tail (his accent, echoes nothing in Mila)
    const band = D.blobPts(0, sh - 0.02, 0.15, 0.045, 14, 0.12, 24);
    shape(g, D, band, SCARF, 0.011, 8);
    let tailX = -0.2 + 0.03 * (p.bob ? p.bob * 30 : 0);       // tail sways with the bob
    if (p.kick || p.step) tailX -= 0.05 * Math.sin(p.stepPhase || 0);
    const tail = D.quadPts([tailX, sh - 0.05], [tailX - 0.05, sh - 0.3], [tailX + 0.03, sh - 0.5], 8);
    shape(g, D, tail, SCARF_D, 0.011, 9);
    // scarf knot
    g.beginPath(); g.arc(tailX + 0.08, sh - 0.12, 0.032, 0, TAU);
    g.fillStyle = SCARF; g.fill(); D.stroke(g, 0.008);
  }

  // ---------------- head: cap + grey side hair + moustache ----------------
  function head(g, D, p, k) {
    const fd = p.faceDir == null ? 1 : (Math.sign(p.faceDir) || 1);   // profile facing: +1 screen right
    const bob = p.bob || 0, H = { y: 1.52, r: 0.24 };
    const hy = H.y + bob, r = H.r;
    const hxo = fd * r * 0.16 * k;                                     // head shifts toward facing side in profile
    about(g, 0, hy - r, p.tilt || 0, () => {
      g.translate(hxo, 0);
      const hx = 0;
      // grey hair tufts poking out at the sides under the cap
      const tuftL = D.blobPts(hx - fd * r * 0.75, hy - r * 0.25, 0.05, 0.035, 10, 0.2, 24);
      shape(g, D, tuftL, HAIR, 0.009, 6);
      if (k < 0.4) {
        const tuftR = D.blobPts(hx + r * 0.75, hy - r * 0.25, 0.05, 0.035, 10, 0.2, 24);
        shape(g, D, tuftR, HAIR, 0.009, 6);
      }
      // ---- skull ----
      D.head(g, hx, hy, r, { seed: 31, fill: SKIN });
      // ---- flat cap: brim (front) + crown dome + a small pip on top ----
      const capBrim = [[hx - r * 1.05, hy + r * 0.25], [hx + r * 1.05, hy + r * 0.25], [hx - fd * 0, hy - r * 0.25]];
      const brimPts = [].concat(
        D.quadPts([hx - r * 1.0 - fd * 0.25, hy + r * 0.28], [hx + fd * r * 0.2, hy + r * 0.42], [hx + r * 1.05 + fd * 0.25 * (1 - k), hy + r * 0.2], 10),
        D.quadPts([hx + r * 1.05 + fd * 0.25, hy + r * 0.25], [hx, hy + r * 0.05], [hx - r * 1.0, hy + r * 0.28], 8)
      );
      shape(g, D, brimPts, CAP, 0.013, 12);
      const crown = [].concat(
        D.quadPts([hx - r * 0.95, hy + r * 0.25], [hx - r * 0.25, hy + r * 0.75], [hx, hy + r * 0.75], 8),
        D.quadPts([hx, hy + r * 0.75], [hx + r * 0.25, hy + r * 0.75], [hx + r * 0.95, hy + r * 0.25], 8),
        D.quadPts([hx + r * 0.95, hy + r * 0.25], [hx + r * 0.25, hy + r * 0.25], [hx - r * 0.95, hy + r * 0.25], 6)
      );
      shape(g, D, crown, CAP_D, 0.013, 13);
      // ---- face ----
      const f = Object.assign({ look: [0, 0] }, p.face || {});
      if (k > 0.25) {
        // profile face: features slide forward, the nose is a rounded wedge
        f.look = [fd * (1.4 + k), f.look[1] || 0];
        const nx = hx + fd * r * (0.8 + 0.14 * k), ny = hy - r * 0.25;
        const nose = [[hx + fd * r * 0.25, ny + r * 0.12], [nx, ny - r * 0.2], [hx + fd * r * 0.25, ny - r * 0.25]];
        shape(g, D, nose, SKIN, 0.011, 15);
      }
      D.face(g, hx + fd * r * 0.1 * k, hy - 0.05, r, f);
      // ---- moustache (his signature): two lobes under the nose, covering the mouth band ----
      const mx = hx - fd * r * 0.1 * k, my = hy - r * 0.52;
      const mo = [].concat(
        D.quadPts([mx - fd * r * 0.1, my], [-fd, my], [mx - fd * r * 0.25, my - r * 0.25], 8),
        D.quadPts([mx + fd * r * 0.1, my], [fd, my], [mx + fd * r * 0.25, my - r * 0.25], 8)
      );
      shape(g, D, mo, HAIR, 0.009, 16);
      // jowl/cheek hint lines (age, kept subtle)
      g.beginPath(); g.moveTo(hx - fd * r * 0.55, hy - r * 0.35); g.quadraticCurveTo(hx - fd * r * 0.62, hy - r * 0.5, hx - fd * r * 0.5, hy - r * 0.6);
      D.stroke(g, 0.007, "rgba(60,40,50,0.35)");
    });
  }

  // ---------------- full profile head (side-on) ----------------
  function headProfileFull(g, D, p, k) {
    const fd = p.faceDir == null ? 1 : (Math.sign(p.faceDir) || 1);
    const bob = p.bob || 0, hy = 1.52 + bob, r = 0.24, hx = fd * r * 0.1;
    about(g, 0, hy - r, p.tilt || 0, () => {
      g.translate(hx, 0);
      const tuft = D.blobPts(-fd * r * 0.75, hy - r * 0.25, 0.05, 0.035, 10, 0.2, 24);
      shape(g, D, tuft, HAIR, 0.009, 6);
      D.head(g, 0, hy, r, { seed: 31, fill: SKIN });
      // cap dome, then the front brim sticking forward past the brow
      const crown = [].concat(
        D.quadPts([fd * r * 0.25, hy + r * 0.3], [fd * r * 0.6, hy + r * 0.75], [0, hy + r * 0.75], 8),
        D.quadPts([0, hy + r * 0.75], [-fd * r * 0.75, hy + r * 0.6], [-fd * r * 0.25, hy + r * 0.3], 8),
        D.quadPts([fd * r * 0.25, hy + r * 0.25], [-fd * r * 0.25, hy + r * 0.25], [fd * r * 0.25, hy + r * 0.3], 6)
      );
      shape(g, D, crown, CAP_D, 0.013, 13);
      const brim = [[fd * r * 0.2, hy + r * 0.28], [fd * r * 1.35, hy + r * 0.18], [fd * r * 0.25, hy + r * 0.05]];
      shape(g, D, brim, CAP, 0.011, 12);
      // nose
      const nose = [[fd * r * 0.3, hy - r * 0.25], [fd * r * 1.05, hy - r * 0.4], [fd * r * 0.3, hy - r * 0.5]];
      shape(g, D, nose, SKIN, 0.011, 15);
      // eye near the facing edge + heavy brow
      const fx = fd * r * 0.42, fy = hy + r * 0.02;
      const f = Object.assign({ mouth: "line", mouthW: 0.7 }, p.face || {});
      g.beginPath(); g.ellipse(fx, fy, r * 0.13, r * 0.09, 0, 0, TAU); g.fillStyle = "#221a22"; g.fill();
      g.beginPath(); g.arc(fx - fd * r * 0.03, fy + r * 0.25, Math.max(1, 0.012), 0, TAU); g.fillStyle = "rgba(255,255,255,0.85)"; g.fill();
      const by = fy + r * 0.32;
      g.beginPath(); g.moveTo(fx - fd * r * 0.25, by - r * 0.25); g.lineTo(fx + fd * r * 0.28, by - r * 0.25); D.stroke(g, r * 0.25, "rgba(60,40,50,0.6)");
      // mouth set forward, moustache over it
      g.beginPath(); g.arc(fx + fd * r * 0.28, hy - r * 0.25, r * 0.05 * (1 + (f.mouthOpen || 0)), 0, TAU);
      g.fillStyle = (f.mouthOpen || 0) > 0.25 ? "#5a2430" : "#221a22"; g.fill(); D.stroke(g, 0.008);
      const mo = [].concat(
        D.quadPts([fx - fd * r * 0.1, hy - r * 0.3], [fx + fd * r * 0.75, hy - r * 0.35], [fx + fd * r * 0.75, hy - r * 0.55], 8),
        D.quadPts([fx + fd * r * 0.75, hy - r * 0.55], [fx + fd * r * 0.2, hy - r * 0.6], [fx - fd * r * 0.1, hy - r * 0.3], 8)
      );
      shape(g, D, mo, HAIR, 0.009, 16);
    });
  }

  // ---------------- the rig (same contract as milaRig) ----------------
  function ottoRig(g, p, D) {
    const turn = p.turn ? Math.cos(TAU * p.turn) : 1;
    if (turn !== 1) { g.save(); g.scale(Math.sign(turn || 1) * Math.max(0.06, Math.abs(turn)), 1); }
    rig(g, p, D);
    if (turn !== 1) g.restore();

    function rig(g, p, D) {
      const k = clamp01(p.profile || 0);
      const bob = p.bob || 0, sh = 1.26 + bob, shx = 0.21 - 0.1 * k, L = 0.6;   // rounder: shoulders narrower feel via shorter arms
      const sit = clamp01(p.sit) > 0.5, seatH = p.seatH == null ? 0.46 : p.seatH;
      if (sit) {
        for (const s of [-1, 1]) { D.limb(g, [[s * 0.13, seatH], [s * 0.14, 0.09]], 0.055); g.beginPath(); g.ellipse(s * 0.18, 0.045, 0.085, 0.04, 0, 0, TAU); g.fillStyle = p.shoeCol || BOOTS; g.fill(); D.stroke(g, 0.01); }
        g.save(); g.translate(0, seatH - 0.5);
      } else legs(g, D, { top: 0.5, kick: p.kick, step: p.step, shoeCol: p.shoeCol });
      const walkAmp = p.kick || p.step ? 1 : 0;
      // far arm behind the body
      const armF = p.armF == null ? (walkAmp ? downSwing(p, 1) : "down") : p.armF;
      if (!p.profile || k < 0.6) {                                       // profile: the far arm hides behind the body
        const af = armOf(armF, 1), hf = D.arm(g, shx, sh, af[0], af[1], L, 0.03);
        if (p.propF) p.propF(g, D, hf, p);
        coatSleeve(g, D, shx, sh, af[0], COAT_D);
        D.hand(g, hf[0], hf[1], 0.035);
      }
      body(g, D, p, sh, k);
      if (k < 0.55) head(g, D, p, k); else headProfileFull(g, D, p, k);
      // near arm in front
      const armN = p.armN == null ? (walkAmp ? downSwing(p, -1) : "down") : p.armN;
      const an = armOf(armN, -1), hn = D.arm(g, -shx, sh, an[0], an[1], L, 0.03);
      if (p.propN) p.propN(g, D, hn, p);
      coatSleeve(g, D, -shx, sh, an[0], COAT);
      D.hand(g, hn[0], hn[1], 0.035);
      if (sit) g.restore();
    }
  }

  function downSwing(p, s) {   // same as MILA: arms pendulum against the legs
    const ph = p.stepPhase || 0;
    const w = Math.sin(ph + (s < 0 ? 0 : Math.PI));
    return [s * (0.22 + 0.42 * w), s * (0.08 + 0.3 * w)];
  }

  function coatSleeve(g, D, sx, sy, a1, col) {  // long coat sleeve — extends further than mila's cropped jacket
    const ex = sx + Math.sin(a1) * 0.25, ey = sy - Math.cos(a1) * 0.25;
    D.limb(g, [[sx, sy], [ex, ey]], 0.092, col);
  }

  // ---------------- card def ----------------
  const otto = {
    w: 1.7, h: 2.0, px: 1000,
    pose: { face: null },
    draw: ottoRig,
  };

  // ---------------- pose makers (same o-convensions as RT.MILA) ----------------
  function walk(t, o) {
    o = o || {}; const bps = o.bps || 1.85, amp = clamp01(o.amp == null ? 1 : o.amp), ph = o.ph || 0;   // Otto walks slower
    const b = t * bps + ph, w = TAU * b;
    return {
      kick: 0.45 * amp * Math.sin(w), step: 0.45 * amp * Math.cos(w), bob: 0.025 * amp * Math.abs(Math.sin(w)),
      tilt: 0.025 * amp * Math.sin(w * 0.5), stepPhase: w, face: o.face, talk: o.talk,
    };
  }
  function run(t, o) {  // he rarely runs — a stiff, hurried shuffle
    o = o || {}; const bps = o.bps || 3.0, amp = clamp01(o.amp == null ? 1 : o.amp), ph = o.ph || 0;
    const b = t * bps + ph, w = TAU * b;
    const p = walk(t, { bps, amp, ph, face: o.face, talk: o.talk });
    p.kick = 0.7 * amp * Math.sin(w); p.step = 0.3 * amp * Math.cos(w);
    p.bob = 0.04 * amp * Math.abs(Math.sin(w)); p.tilt = 0.13 * amp;
    p.armN = lerpA(ARMS.down(-1), [1.0, 1.5], 0.5 + 0.5 * Math.sin(w));
    p.armF = lerpA(ARMS.down(1), [1.0, 1.5], 0.5 + 0.5 * Math.sin(w + Math.PI));
    return p;
  }
  function talk(t, o) {
    o = o || {}; const flap = Math.abs(Math.sin(t * (o.hz || 8)));
    return {
      face: Object.assign({ mouth: "open", mouthOpen: 0.15 + 0.5 * flap }, o.face || {}),
      armN: lerpA(ARMS.down(-1), ARMS.offer(-1), 0.35 + 0.3 * Math.sin(t * 2.1)),  // offers rather than shrugs
      bob: 0.012 * Math.sin(t * 1.5),
    };
  }
  function idle(t, o) {
    o = o || {};
    return { bob: 0.011 * Math.sin(t * (o.hz || 1.4)), face: o.face, armN: o.armN, armF: o.armF };
  }

  const EXPR = {
    focused: { browL: 0.5, browR: 0.3, browY: -0.03, eyeStyle: "lid", lid: 0.35, eye: 1.05, look: [0.5, -0.2], mouth: "line", mouthW: 0.7 },
    warm:    { browL: -0.5, browR: -0.5, eyeStyle: "happy", eye: 1.05, mouth: "open", mouthOpen: 0.5, mouthW: 1.15 },
    gruff:   { browL: 0.7, browR: 0.6, eyeStyle: "lid", lid: 0.5, eye: 1, mouth: "line", mouthW: 0.75 },
    surprise:{ browL: -1.0, browR: -1.0, browY: 0.1, eyeStyle: "wide", eye: 1.2, mouth: "open", mouthOpen: 0.85, mouthW: 0.7 },
    agree:   { browL: -0.4, browR: 0.1, eyeStyle: "lid", lid: 0.25, eye: 1, mouth: "smirk", mouthW: 1.0 },
    blink:   { eyeStyle: "shut", eye: 0.1, mouth: "line", mouthW: 0.9 },
  };

  // ---------------- registration (same contract as mila.js) ----------------
  window.RT.OTTO = Object.assign({ def: otto, walk, run, talk, idle, ARMS, EXPR }, {});
  RT.cast = RT.cast || {};
  RT.cast.otto = function (stage, pos, opts) {
    opts = opts || {}; pos = pos || [0, 0, 0];
    const base = Object.assign({}, otto.pose, opts.pose || {});
    const card = window.SF.card(stage, Object.assign({ pos, parent: opts.parent, scale: opts.scale, posLocal: opts.posLocal }, otto, { pose: base, groundY: pos[1], contact: opts.contact || [1.0, 0.4] }));
    card.name = opts.name || "otto";
    return card;
  };
})();

// The M1 test film: 10 s, one location, Gerald walks and talks, captions, overlays (DAY 1 + the
// ALMOST TRUE stamp), mixed audio. Shot rules from the master prompt, enforced here: no shot over
// 4 s, a visual change every ~2 s, a cut on a word start, the character's head in the upper-middle
// third in every medium/close, motivated moves only (push on the hook, track with the walk, punch
// on the punchline + a camera kick on the stamp).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Face, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { PIANO, PORCH, VAN_SIDE, WALK_FROM, WALK_TO, buildWorld, World } from './world';
import { EnvKind, Look, LOOKS, TRIM, skyLight } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

export interface Shot {
  id: string; a: number; b: number; look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  hand?: number; aperture?: number;
}

const WORDS = words as Word[];
const bare = (w: string) => w.replace(/[.,!?;:]/g, '').toLowerCase();
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => bare(x.w) === bare(w))[n];
  if (!hit) throw new Error(`gerald: "${w}" (#${n}) is not in words.json`);
  return hit.s;
}
const W = {
  open: 0,
  couchEnd: WORDS.filter((x) => bare(x.w) === 'couch')[0].e,
  day: at('Day'),
  gerald: at('Gerald', 0),
  alone: WORDS.filter((x) => bare(x.w) === 'alone')[0].e,
  cut4: at('The') - 0.14, // cut during the pause; a whoosh + foley fill it (fix #23: no dead air)
  piano2: at('piano', 1),
  complaint: at('complaint'),
  compEnd: WORDS.filter((x) => bare(x.w) === 'complaint')[0].e,
  stamp: 10.15, // 11-frame deadpan stare AFTER the punchline, then the stamp (fix #17)
  card: 10.9, // end beat: tagline card + sting (fix #26)
  end: 12.0,
};

// deterministic blink times (never Math.random at render time: frames must be pure functions of t)
const BLINKS = [1.35, 3.9, 5.9, 8.6, 10.35];
function blink(t: number) {
  return BLINKS.some((b) => t >= b && t < b + 0.12);
}
/** Lip sync from the measured word times (fix #14): the word's letters map to phoneme classes,
 *  classes map onto the kit's 4 mouth states (1 closed, 2 open-A, 3 teeth-E, 4 O/U), and every
 *  state holds >= 2 frames (0.075 s segments). M/B/P close, F/V reads as teeth, O/U round. */
function viseme(t: number) {
  const hit = WORDS.find((x) => t >= x.s && t < x.e);
  if (!hit) return 1; // closed
  const w = bare(hit.w);
  const cls: number[] = [];
  if ('mbp'.includes(w[0])) cls.push(1);
  for (const ch of w) {
    if (!'aeiou'.includes(ch)) continue;
    cls.push(ch === 'e' || ch === 'i' ? 3 : ch === 'o' || ch === 'u' ? 4 : 2);
  }
  if (!cls.length) cls.push(2);
  const k = Math.floor((t - hit.s) / 0.075);
  return cls[Math.min(k, cls.length - 1)] ?? 2;
}

function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}

function shots(): Shot[] {
  const S: Shot[] = [
    {
      // 1 HOOK (fixes #2, #27): 3/4 medium-wide on Gerald, face readable in the first 15 frames,
      // van as background at the rule of thirds, slow push-in. turn 0.75 (the -1..1 three-quarter
      // head value - the old 2.6 turned his back to the lens, which read as "no face, no arms").
      id: 'hook',
      a: W.open, b: W.couchEnd, look: LOOKS.day,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.open, W.couchEnd));
        return { pos: drift(V(0.5, 1.9, 10.6).lerp(V(0.2, 1.75, 9.8), k), t), tgt: V(-3.8, 1.05, 4.6), fov: lerp(40, 37, k) };
      },
      act: (t, f) => {
        const g = at('never') - 0.05, ge = at('dropped') + 0.3;
        f.put('gerald', VAN_SIDE, {
          face: 'smug', arms: 'point', armsFrom: 'hips', turn: 0.75, look: 0.3,
          armsK: smoothstep(g, g + 0.3, t) * (1 - smoothstep(ge, ge + 0.25, t)),
        });
      },
    },
    {
      // 2 DAY 1 medium (fixes #3, #21): a different motivated angle closer on the tag, 5-frame
      // whip smear into the cut, the DAY 1 badge lands bigger at the shot start.
      id: 'day-tag',
      a: W.couchEnd, b: W.gerald, look: LOOKS.day,
      hand: 0.7, aperture: 2.6,
      cam: (t) => {
        const wk = Math.min(1, (t - W.couchEnd) / 0.17); // whip smear: 5-frame swing out then settle
        const whip = (1 - easeOutCubic(wk)) * 1.4;
        const c = drift(V(-3.0, 1.5, 9.4), t);
        return { pos: c, tgt: V(VAN_SIDE.x + whip, 1.1, VAN_SIDE.z), fov: 40 };
      },
      act: (t, f) => f.put('gerald', VAN_SIDE, { face: 'determined', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.day, W.day + 0.4, t), turn: 0.85, look: 0.35 }),
    },
    {
      // 3 the walk (fixes #16): lateral track, walk cycle, head tilt on "four flights"
      id: 'walk',
      a: W.gerald, b: W.cut4, look: LOOKS.day,
      hand: 0.8,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.gerald, W.cut4));
        const p = V(WALK_FROM.x, 0, WALK_FROM.z).lerp(V(WALK_TO.x, 0, WALK_TO.z), k);
        return { pos: drift(V(p.x + 0.6, 1.7, p.z + 3.8), t), tgt: V(p.x + 0.1, 1.25, p.z - 0.4), fov: 46 };
      },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.gerald + 0.1, W.cut4 - 0.35));
        const p = V(WALK_FROM.x, 0, WALK_FROM.z).lerp(V(WALK_TO.x, 0, WALK_TO.z), k);
        const tiltK = smoothstep(at('four') - 0.1, at('four') + 0.28, t) * (1 - smoothstep(at('flights') + 0.2, at('alone'), t));
        f.put('gerald', p, {
          face: 'determined', walk: k > 0 && k < 1 ? t * 1.7 : undefined, arms: 'down', turn: 0.5,
          tilt: 0.09 * tiltK, // head tilt on the emphasis (fix #16)
        });
      },
    },
    {
      // 4 PUNCHLINE (fixes #3, #17, #22): SE camera past both posts, piano hero centre-right;
      // flinch on "The piano", DEADPAN HOLD after the line (11 frames), THEN the stamp slam with
      // a camera kick; whip smear into the cut.
      id: 'punchline',
      a: W.cut4, b: W.card, look: LOOKS.day,
      hand: 0.9, aperture: 2.4,
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - W.stamp) / 0.1);
        const shake = kick > 0 ? V(noise1(t * 60, 31) * 0.05 * kick, noise1(t * 55, 32) * 0.04 * kick, 0) : V(0, 0, 0);
        const wk = Math.min(1, (t - W.cut4) / 0.17);
        const whip = (1 - easeOutCubic(wk)) * 1.2;
        const k = easeOutCubic(remap(t, W.piano2, W.piano2 + 0.5));
        return { pos: drift(V(PORCH.x + 2.6, 1.8, PORCH.z + 5.0).lerp(V(PORCH.x + 2.4, 1.75, PORCH.z + 4.6), k), t).add(shake), tgt: V(6.6 + whip, 1.0, 1.4), fov: 46 };
      },
      act: (t, f) => {
        const face: Face = t < W.complaint ? 'shock' : t < W.stamp ? 'neutral' : 'smirk'; // deadpan stare between line and stamp
        const squashing = t >= W.stamp && t < W.stamp + 0.1 ? 0.94 : 1; // 3-frame body flinch on the slam
        f.put('gerald', V(PIANO.x - 1.45, 0.66, PIANO.z + 0.6), {
          face, squash: squashing,
          arms: t < W.complaint ? 'flail' : t < W.stamp ? 'down' : 'shrug',
          armsFrom: 'down', armsK: smoothstep(W.piano2, W.piano2 + 0.3, t),
          turn: 0.7, look: 0.45, blink: blink(t),
        });
        // the piano lid drops a little on the complaint (overlapping action, deterministic)
        f.world.pianoLid.rotation.x = -0.9 + 0.12 * smoothstep(W.complaint, W.complaint + 0.4, t);
      },
    },
    {
      // 5 END CARD (fixes #26): 1.0 s end beat - Gerald smirks, the tagline card bounces in,
      // the sting plays; then 4 frames of the opening framing so the Short loops cleanly.
      id: 'end-card',
      a: W.card, b: W.end - 0.15, look: LOOKS.day,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.card, W.end - 0.15));
        return { pos: drift(V(PORCH.x + 1.7, 1.6, PORCH.z + 3.7).lerp(V(PORCH.x + 1.5, 1.55, PORCH.z + 3.4), k), t), tgt: V(PIANO.x - 1.1, 1.15, PIANO.z + 0.7), fov: 38 };
      },
      act: (t, f) => f.put('gerald', V(PIANO.x - 1.45, 0.66, PIANO.z + 0.6), { face: 'smirk', arms: 'hips', turn: 0.7, look: 0.4, blink: blink(t) }),
    },
    {
      // 6 LOOP (fix #26): the last 4 frames replay the opening framing -> seamless replay
      id: 'loop',
      a: W.end - 0.15, b: W.end, look: LOOKS.day,
      hand: 0,
      cam: () => ({ pos: V(0.5, 1.9, 10.6), tgt: V(-3.8, 1.05, 4.6), fov: 40 }),
      act: (t, f) => f.put('gerald', VAN_SIDE, { face: 'smug', arms: 'hips', turn: 0.75, look: 0.3 }),
    },
  ];
  return S;
}

type Who = 'gerald';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  private placed = new Set<Who>();
  private curT = 0;
  private redraw = true;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.trim = TRIM.day;
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 60;
    this.sky.mat.uniforms.uMoonDir.value.copy(V(-0.2, 0.4, -0.9).normalize());
    this.world = buildWorld(s);
    // Gerald: ORIGINAL design for this channel - round head, orange jumpsuit, blue cap (not any
    // reference character: the genre's format is what we study, the design is ours)
    this.cast = {
      gerald: new Actor({ body: '#e07a3f', shirt: '#f2ead8', hat: 'cap', hatColor: '#2e5a8a', hair: '#3a2a20', blush: true, height: 1.52, seed: 7 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    const q: Pose = { ...pose, blink: blink(this.curT), talk: viseme(this.curT) };
    if (this.redraw) a.draw(q);
    this.placed.add(who);
  }

  private shotsAt(t: number): Shot[] {
    return this.shots.filter((s) => t >= s.a && t < s.b);
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    this.world.porchLight.intensity = 3.2 * look.lamp;
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const p: Shot = shot;
    const cam = handheld(p.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.curT = t;
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    this.core.begin();
    const n = quality > 0 ? 2 : 1;
    for (let s = 0; s < n; s++) {
      this.redraw = s === 0;
      const tt = n > 1 ? t + ((s + 0.5) / n - 0.5) / fps : t;
      for (const shot of shots) this.renderShot(shot, tt, 1 / n);
    }
    const g: Grade = { ...DEFAULT_GRADE, ...shots[0].look.grade };
    for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
    this.core.finish(g);
  }

  dispose() {
    this.core.dispose();
  }
}

export const DURATION = W.end;

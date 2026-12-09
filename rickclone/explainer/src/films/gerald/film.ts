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
  piano2: at('piano', 1),
  complaint: at('complaint'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};

// deterministic blink times (never Math.random at render time: frames must be pure functions of t)
const BLINKS = [1.35, 3.9, 5.9, 8.6];
function blink(t: number) {
  return BLINKS.some((b) => t >= b && t < b + 0.12);
}
/** viseme 1-4 while a word is sounding: cycles with time so the mouth shapes change (the kit's 4 states). */
function viseme(t: number) {
  const hit = WORDS.find((x) => t >= x.s && t < x.e);
  if (!hit) return 1; // closed
  const k = Math.floor(((t - hit.s) / Math.max(0.08, hit.e - hit.s)) * 4);
  return [2, 3, 2, 4][k % 4] ?? 2;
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
      // 1 hook wide: the street + van + Gerald, slow push-in (deliberate wide establish)
      id: 'hook-wide',
      a: W.open, b: W.couchEnd, look: LOOKS.day,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.open, W.couchEnd));
        // Camera from the lawn side (+x): from (-9, 11) the sight-line to Gerald crossed the van
        // cab (cab x -6.45..-4.55, z 5.25..6.95) and hid him. From here the ray passes x ~ -3.4
        // at the cab plane - clear. Push-in on the hook, fov tight enough to keep him ~20% high.
        return { pos: drift(V(2.8, 2.3, 12.6).lerp(V(2.2, 2.15, 11.5), k), t), tgt: V(-4.5, 1.05, 6.0), fov: lerp(50, 46, k) };
      },
      act: (t, f) => f.put('gerald', VAN_SIDE, { face: 'smug', arms: 'hips', turn: 2.6, look: 0.3 }),
    },
    {
      // 2 DAY 1 medium: Gerald at the van's back, the tag slams on "Day"
      id: 'day-tag',
      a: W.couchEnd, b: W.gerald, look: LOOKS.day,
      hand: 0.7, aperture: 2.6,
      cam: (t) => ({ pos: drift(V(-2.6, 1.55, 8.6), t), tgt: V(VAN_SIDE.x, 1.1, VAN_SIDE.z), fov: 44 }),
      act: (t, f) => f.put('gerald', VAN_SIDE, { face: 'determined', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.day, W.day + 0.4, t), turn: 2.9, look: 0.4 }),
    },
    {
      // 3 the walk: lateral track with him to the porch (character large in frame, head upper third)
      id: 'walk',
      a: W.gerald, b: W.piano2, look: LOOKS.day,
      hand: 0.8,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.gerald, W.piano2));
        const p = V(WALK_FROM.x, 0, WALK_FROM.z).lerp(V(WALK_TO.x, 0, WALK_TO.z), k);
        return { pos: drift(V(p.x + 0.6, 1.7, p.z + 3.8), t), tgt: V(p.x + 0.1, 1.25, p.z - 0.4), fov: 46 };
      },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.gerald + 0.1, W.piano2 - 0.35));
        const p = V(WALK_FROM.x, 0, WALK_FROM.z).lerp(V(WALK_TO.x, 0, WALK_TO.z), k);
        f.put('gerald', p, { face: 'determined', walk: k > 0 && k < 1 ? t * 1.7 : undefined, arms: 'down', turn: 0.35 });
      },
    },
    {
      // 4 punchline close at the piano: flinch on "The piano", the stamp slams on "complaint"
      id: 'punchline',
      a: W.piano2, b: W.end, look: LOOKS.day,
      hand: 0.9, aperture: 2.4,
      cam: (t) => {
        // the stamp's camera kick: a 3-frame jolt starting at the stamp (master prompt #8)
        const kick = Math.max(0, 1 - (t - W.complaint) / 0.1);
        const shake = kick > 0 ? V(noise1(t * 60, 31) * 0.05 * kick, noise1(t * 55, 32) * 0.04 * kick, 0) : V(0, 0, 0);
        const k = easeOutCubic(remap(t, W.piano2, W.piano2 + 0.5));
        // The piano is the joke's hero prop and MUST read. Two staging bugs fixed here: it was
        // buried in the house wall (world.ts), and from the old angle Gerald shared the piano's
        // sight-line. This framing keeps the piano centre-right and Gerald left, both in the
        // 24 deg h-fov, both ~48% frame height.
        // Verified with diagnostic renders: from west/south-west camera positions the west porch
        // post (5.5, 3.1) sits between camera and porch and hides piano/character. From the
        // south-east both posts fall outside the frame, the deck front and the piano's key side
        // face the camera, piano centre-right, Gerald left, both clear.
        return { pos: drift(V(PORCH.x + 2.6, 1.8, PORCH.z + 5.0).lerp(V(PORCH.x + 2.4, 1.75, PORCH.z + 4.6), k), t).add(shake), tgt: V(6.6, 1.0, 1.4), fov: 46 };
      },
      act: (t, f) => {
        const face: Face = t > W.complaint + 0.15 ? 'smirk' : 'shock';
        // Gerald is ON the deck (top y 0.66), left of the piano
        f.put('gerald', V(PIANO.x - 1.45, 0.66, PIANO.z + 0.6), { face, arms: t > W.complaint ? 'shrug' : 'flail', armsFrom: 'down', armsK: smoothstep(W.complaint, W.complaint + 0.3, t), turn: 2.5, look: 0.45 });
        // the piano lid drops a little on the complaint (overlapping action, deterministic)
        f.world.pianoLid.rotation.x = -0.9 + 0.12 * smoothstep(W.complaint, W.complaint + 0.4, t);
      },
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

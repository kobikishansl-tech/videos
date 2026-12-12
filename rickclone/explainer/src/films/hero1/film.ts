// HERO-1: the 8 s vertical-slice hero shot. Shot 1: low-angle orbit around Gerald moving the
// piano (golden-hour key from the west, dust in the shaft, foreground fence frames the move).
// Shot 2: reaction close-up over the open lid. Camera never static; every frame a pure
// function of t (deterministic - the render rule).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Face, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { GERALD, PIANO, buildWorld, World } from './world';
import { EnvKind, Look, LOOKS, TRIM, skyLight } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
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
  if (!hit) throw new Error(`hero1: "${w}" (#${n}) is not in words.json`);
  return hit.s;
}
const W = {
  open: 0,
  piano: at('piano'),      // 0.94 - the lift lands on the word
  up: at('up'),            // 1.22 - piano tips up
  alone: at('alone'),      // 2.36 - effort peak, lid rocks
  cut: 5.5,                // reaction close-up
  end: 8.0,
};

const BLINKS = [0.9, 3.4, 5.9, 7.3];
function blink(t: number) {
  return BLINKS.some((b) => t >= b && t < b + 0.12);
}
function viseme(t: number) {
  const hit = WORDS.find((x) => t >= x.s && t < x.e);
  if (!hit) return 1;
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

// orbit centre: the piano's keyboard end
const C = V(PIANO.x, 1.45, PIANO.z);

function shots(): Shot[] {
  return [
    {
      // 1 ORBIT (0-5.5): low angle (y 0.85 -> 1.35 abs), azimuth 74 deg of sweep around the
      // piano, radius pulls in 4.4 -> 3.9, fov 46 -> 42. The fence post + boxes cross the
      // foreground as parallax frames; the glowing window rakes across the background.
      id: 'orbit',
      a: W.open, b: W.cut, look: LOOKS.golden,
      hand: 0.6, aperture: 2.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.open, W.cut));
        const az = lerp(1.32, 0.55, k);
        const r = lerp(4.4, 3.85, k);
        const h = lerp(0.85, 1.35, k);
        return {
          pos: drift(V(C.x + Math.sin(az) * r, h, C.z + Math.cos(az) * r), t),
          tgt: drift(V(C.x - 0.1, 1.4, C.z), t),
          fov: lerp(46, 42, k),
        };
      },
      act: (t, f) => {
        const liftK = smoothstep(W.piano - 0.1, W.piano + 0.5, t);
        const effort = smoothstep(W.alone - 0.2, W.alone + 0.3, t);
        // the piano rocks on its casters while he works it
        f.world.piano.rotation.z = (0.022 * Math.sin(t * 2.1) * liftK + 0.03 * effort) ;
        f.world.piano.rotation.x = 0.012 * Math.sin(t * 1.6 + 1.3) * liftK;
        f.world.pianoLid.rotation.x = -1.05 + 0.05 * Math.sin(t * 2.4) * liftK;
        f.put('gerald', GERALD, {
          face: (t < W.alone ? 'determined' : 'shock') as Face,
          arms: 'up', armsFrom: 'down', armsK: liftK,
          turn: 0.55, look: 0.4, tilt: 0.06 * effort,
          squash: t >= W.alone && t < W.alone + 0.12 ? 0.95 : 1,
          blink: blink(t),
        });
      },
    },
    {
      // 2 REACTION (5.5-8.0): close on the face over the lid, slow dolly-in, wide aperture
      // melts the background; dust drifts through the rim light.
      id: 'react',
      a: W.cut, b: W.end, look: LOOKS.golden,
      hand: 0.5, aperture: 2.0,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.cut, W.end));
        return {
          pos: drift(V(GERALD.x - 0.45, 1.74, GERALD.z + 1.7).lerp(V(GERALD.x - 0.4, 1.72, GERALD.z + 1.45), k), t),
          tgt: drift(V(GERALD.x + 0.05, 1.9, GERALD.z - 0.25), t),
          fov: 34,
        };
      },
      act: (t, f) => {
        const face: Face = t < 6.6 ? 'shock' : 'smirk';
        f.put('gerald', GERALD, {
          face, arms: 'up', armsFrom: 'up', armsK: 1,
          turn: 0.35, look: 0.5, blink: blink(t),
        });
        f.world.piano.rotation.z = 0.05 + 0.008 * Math.sin(t * 1.8);
      },
    },
  ];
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
  rim = new THREE.DirectionalLight('#ffffff', 0);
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
    this.trim = TRIM.golden;
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.rim, this.rim.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 60;
    this.rim.castShadow = false; // rim is a pure kicker
    this.sky.mat.uniforms.uMoonDir.value.copy(V(-0.88, 0.22, -0.34).normalize());
    this.world = buildWorld(s);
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
    // rim: opposite the key, low from behind the subject
    this.rim.color.set(look.rimColor);
    this.rim.intensity = look.rim;
    this.rim.position.copy(cam.tgt).addScaledVector(look.keyDir, -30).setY(6);
    this.rim.target.position.copy(cam.tgt);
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
    this.world.porchLight.intensity = 14 * look.lamp;
    this.world.dustUpdate(this.curT);
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0.35, 0.22, 0.1);
    }
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const cam = handheld(shot.cam(t), t, shot.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.curT = t;
    shot.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(shot.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(shot.look.clear),
      ink: shot.look.ink,
      inkFar: 60,
      bloom: shot.look.bloom,
      bloomThreshold: shot.look.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: shot.aperture ?? 0,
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

  /** FIX PASS 2 QA: rig head boxes for the frame just drawn (see green/film.ts). */
  qaBoxes(): { id: string; box: [number, number, number, number] }[] {
    const cam = this.core.camera;
    const W = this.core.W;
    const H = this.core.H;
    const v = new THREE.Vector3();
    const out: { id: string; box: [number, number, number, number] }[] = [];
    for (const k of Object.keys(this.cast) as Who[]) {
      if (!this.placed.has(k)) continue;
      const { c, r } = this.cast[k].headSphere(v);
      const dist = cam.position.distanceTo(c);
      const p = c.clone().project(cam);
      if (p.z > 1 || p.z < -1) continue;
      const cx = (p.x * 0.5 + 0.5) * W;
      const cy = (0.5 - p.y * 0.5) * H;
      // a head whose CENTRE is off-frame is not in the shot (end cards, cutaways) - skip it;
      // a head whose centre is in frame but whose BOX crosses the safe line IS a gate failure
      if (cx < -0.05 * W || cx > 1.05 * W || cy < -0.05 * H || cy > 1.05 * H) continue;
      const rp = (r / (dist * Math.tan((cam.fov * Math.PI) / 360))) * (H / 2) * 1.15;
      out.push({ id: k, box: [cx - rp, cy - rp, cx + rp, cy + rp] });
    }
    return out;
  }
}

export const DURATION = W.end;

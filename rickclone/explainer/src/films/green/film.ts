// The Green Room: an original 1862 arsenic-wallpaper explainer built to the measured
// reference grammar (teardown/ref1-6.md, reference_patterns.md) and the beat-the-refs rules:
// hook readable <= 1.5 s, front-loaded cuts, one 12 s continuous move through 3 locations,
// a POV shot, an ECU on the hero prop (the wallpaper), 2 running-gag beats + payoff in the
// last 5 s, one engineered mood dip, hard cuts only, loopable last frames.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutSine, easeOutCubic, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, WALL_GAG1, WALL_GAG2, World } from './world';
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
  if (!hit) throw new Error(`green: "${w}" (#${n}) is not in words.json`);
  return hit.s;
}
function atE(w: string, n = 0) {
  const hit = WORDS.filter((x) => bare(x.w) === bare(w))[n];
  if (!hit) throw new Error(`green: "${w}" (#${n}).e is not in words.json`);
  return hit.e;
}

const W = {
  open: 0,
  hookEnd: 0,      // filled after words load (bottom of file)
  street: 0,
  door: 0,
  parlour: 0,
  gag1: 0,
  follow: 0,
  gas: 0,
  family: 0,
  pov: 0,
  gag2: 0,
  dark: 0,
  payoff: 0,
  stamp: 0,
  card: 0,
  end: 0,
};
anchor(); // run at import: the Remotion composition needs the duration at module scope
function anchor() {
  W.hookEnd = atE('killed') + 0.12;
  W.street = at("London's");
  W.door = at('colour');
  W.parlour = at('walls') - 0.45;
  W.gag1 = at('cat') - 0.08;
  W.follow = at('So') - 0.05;
  W.gas = at('Damp');
  W.family = at('family') - 0.1;
  W.pov = at('room') - 0.3;
  W.gag2 = at('cat', 1) - 0.08;
  W.dark = at('houses');
  W.payoff = at('cat', 2) - 0.12;
  W.stamp = at('wall', 3) - 0.35;
  W.card = atE('it', 3) + 0.75;
  W.end = Math.round((W.card + 1.9) * 10) / 10;
}

// deterministic blink clock
const BLINKS = [0.8, 2.2, 5.1, 7.0, 9.4, 16.2, 24.5, 31.0, 40.0, 43.2];
function blink(t: number) {
  return BLINKS.some((b) => t >= b && t < b + 0.12);
}

// the doctor narrates: visemes from the measured word times (same scheme as the gerald film)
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

// ---- the long continuous move (signature shot 1): parlour -> hall -> nursery, one take.
// Keyframed at fixed offsets inside the shot so it stays correct whatever the word times are.
const FOLLOW_KEYS: { u: number; pos: THREE.Vector3; tgt: THREE.Vector3 }[] = [
  { u: 0.0, pos: V(2.1, 1.5, -9.2), tgt: V(0.0, 1.4, -8.3) },                       // on the green wall
  { u: 0.3, pos: V(3.6, 1.5, -10.4), tgt: V(4.3, 1.5, -10.95) },                    // to the doorway
  { u: 0.55, pos: V(6.5, 1.5, -11.2), tgt: V(11.5, 1.4, -11.2) },                   // down the hall
  { u: 0.78, pos: V(11.5, 1.5, -11.2), tgt: V(15.5, 1.3, -11.2) },
  { u: 0.9, pos: V(14.1, 1.5, -11.2), tgt: V(17.0, 1.0, -10.3) },                   // through the door
  { u: 1.0, pos: V(15.9, 1.42, -9.9), tgt: V(17.2, 0.75, -10.2) },                  // arrival at the crib
];
function followCam(t: number): Cam {
  const seg = (pick: (k: (typeof FOLLOW_KEYS)[number]) => THREE.Vector3) => {
    let a = FOLLOW_KEYS[0], b = FOLLOW_KEYS[FOLLOW_KEYS.length - 1];
    for (let j = 0; j < FOLLOW_KEYS.length - 1; j++) {
      if (t >= W.follow + (W.pov - W.follow) * FOLLOW_KEYS[j].u && t <= W.follow + (W.pov - W.follow) * FOLLOW_KEYS[j + 1].u) {
        a = FOLLOW_KEYS[j]; b = FOLLOW_KEYS[j + 1]; break;
      }
    }
    const u = easeInOutSine(remap(t, W.follow + (W.pov - W.follow) * a.u, W.follow + (W.pov - W.follow) * b.u));
    return pick(a).clone().lerp(pick(b), u);
  };
  return { pos: drift(seg((k) => k.pos), t, 0.7), tgt: seg((k) => k.tgt), fov: 52 };
}

function shots(): Shot[] {
  const S: Shot[] = [
    {
      // 1 HOOK - ECU on the hero prop, readable in 1.5 s (beat rule): the pattern fills the frame,
      // the caption lands on word 1, a slow push sells "this".
      id: 'hook',
      a: W.open, b: W.hookEnd, look: LOOKS.lamp,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.open, W.hookEnd));
        return { pos: drift(V(1.15, 1.5, -7.5).lerp(V(1.05, 1.48, -7.35), k), t), tgt: V(1.15, 1.5, -8.23), fov: 34 };
      },
    },
    {
      // 2 STREET - wide, tag lands, the doctor crosses to the door (front-loaded cut 1)
      id: 'street',
      a: W.hookEnd, b: W.door, look: LOOKS.day,
      hand: 0.7,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.hookEnd, W.door));
        return { pos: drift(V(0.2, 2.0, 8.2).lerp(V(-0.4, 1.85, 7.2), k), t), tgt: V(2.4, 1.3, -1.9), fov: 44 };
      },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.street, W.door - 0.2));
        const p = V(-1.6, 0, 2.2).lerp(V(2.0, 0, 0.4), k);
        f.put('doctor', p, { face: 'determined', walk: k > 0.02 && k < 0.98 ? t * 1.6 : undefined, arms: 'down', turn: 0.5, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 3 DOOR medium - the sniff beat on "Scheele's green"; whip smear into the cut
      id: 'door',
      a: W.door, b: W.parlour, look: LOOKS.day,
      hand: 0.7, aperture: 2.6,
      cam: (t) => {
        const wk = Math.min(1, (t - W.door) / 0.17);
        const whip = (1 - easeOutCubic(wk)) * 1.2;
        return { pos: drift(V(4.6, 1.55, 1.6), t), tgt: V(2.0 + whip, 1.25, 0.3), fov: 40 };
      },
      act: (t, f) => {
        const sniffK = smoothstep(at("Scheele's"), at("Scheele's") + 0.4, t) * (1 - smoothstep(at('green', 0), at('green', 0) + 0.3, t));
        f.put('doctor', V(2.0, 0, 0.3), {
          face: 'worried', arms: 'lantern', turn: 0.8, look: 0.4, tilt: 0.06 * sniffK,
          lean: 0.05 * sniffK, blink: blink(t),
        });
      },
    },
    {
      // 4 PARLOUR wide - the reveal set: green wall, dress form, lab table
      id: 'parlour',
      a: W.parlour, b: W.gag1, look: LOOKS.lamp,
      hand: 0.6, aperture: 2.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.parlour, W.gag1));
        return { pos: drift(V(3.1, 1.65, -8.9).lerp(V(2.9, 1.55, -9.15), k), t), tgt: V(-0.6, 1.25, -12.2), fov: 50 };
      },
      act: (t, f) => {
        const pointK = smoothstep(at('walls'), at('walls') + 0.35, t);
        f.put('doctor', V(1.7, 0, -10.1), {
          face: 'determined', arms: 'point', armsFrom: 'down', armsK: pointK, turn: -0.6, look: 0.35,
          blink: blink(t),
        });
        f.put('mother', V(-2.6, 0, -12.4), { face: 'worried', arms: 'cross', turn: 0.7, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 5 GAG 1 - the cat licks the wall, everyone screams (running-gag beat 1)
      id: 'gag1',
      a: W.gag1, b: W.family, look: LOOKS.lamp,
      hand: 0.8, aperture: 2.4,
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - at('screams')) / 0.12);
        const shake = kick > 0 ? V(noise1(t * 60, 31) * 0.045 * kick, noise1(t * 55, 32) * 0.04 * kick, 0) : V(0, 0, 0);
        return { pos: drift(V(-0.6, 1.2, -9.5), t).add(shake), tgt: V(1.3, 0.25, -8.6), fov: 44 };
      },
      act: (t, f) => {
        const scream = smoothstep(at('screams') - 0.05, at('screams') + 0.25, t);
        placeCatLick(f, t, V(1.2, 0, -8.35), 0, 1); // lick the inside face of the south green wall (was embedded in the wall box)
        f.put('mother', V(-1.0, 0, -9.0), {
          face: scream > 0.4 ? 'shock' : 'worried', arms: scream > 0.4 ? 'up' : 'down', armsFrom: 'cross',
          armsK: scream, turn: 0.85, look: 0.4, blink: blink(t), lean: -0.08 * scream,
        });
        f.put('doctor', V(2.2, 0, -10.6), { face: scream > 0.4 ? 'shock' : 'neutral', arms: 'down', turn: 0.4, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 6 FAMILY - "The family sleeps here every night. It's just paint, they say." - the
      // mother's dismissive beat (front-loaded cut rhythm: 5 cuts in the first 20 s)
      id: 'family',
      a: W.family, b: W.follow, look: LOOKS.lamp,
      hand: 0.6, aperture: 2.0,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.family, W.follow));
        return { pos: drift(V(-0.4, 1.45, -12.9).lerp(V(-0.6, 1.4, -12.7), k), t), tgt: V(-2.0, 1.15, -12.1), fov: 42 };
      },
      act: (t, f) => {
        f.put('mother', V(-2.2, 0, -12.0), { face: 'smug', arms: 'fan', turn: 0.85, look: 0.4, blink: blink(t), tilt: 0.05 });
        f.put('doctor', V(-1.2, 0, -12.6), { face: 'worried', arms: 'down', turn: 0.6, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 7 THE LONG CONTINUOUS MOVE (signature shot 1 of 3): one unbroken camera from the green
      // wall, through the doorway, down the hallway, into the nursery - 3 locations, no cut.
      id: 'follow',
      a: W.follow, b: W.pov, look: LOOKS.lamp,
      hand: 0.55,
      cam: (t) => followCam(t),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.follow, W.follow + 2.2));
        const p = V(1.7, 0, -10.1).lerp(V(3.3, 0, -10.9), k);
        f.put('doctor', p, { face: 'determined', arms: 'point', armsFrom: 'point', armsK: 1 - k, turn: 0.3, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 8 POV (signature shot 2 of 3): the doctor's own eyes at the crib, hands entering low.
      id: 'pov',
      a: W.pov, b: W.gag2, look: LOOKS.lamp,
      hand: 0.9, aperture: 2.8,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.pov, W.gag2 - 0.3));
        return { pos: drift(V(16.35, 1.42, -9.55).lerp(V(16.85, 1.28, -9.75), k), t, 1.4), tgt: V(17.2, 0.72, -10.2), fov: 58 };
      },
      act: (t, f) => {
        f.world.hands.visible = true;
        const c = f.core.camera;
        const fw = V(0, 0, -1).applyQuaternion(c.quaternion);
        const rt = V(1, 0, 0).applyQuaternion(c.quaternion);
        f.world.hands.position.copy(c.position).addScaledVector(fw, 0.55).add(V(0, -0.18, 0));
        f.world.hands.quaternion.copy(c.quaternion);
        breathe(f, t);
      },
    },
    {
      // 9 GAG 2 - same gag, bigger room, bigger scream, and the doctor FAINTS (escalation)
      id: 'gag2',
      a: W.gag2, b: W.dark, look: LOOKS.lamp,
      hand: 0.8, aperture: 1.8,
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - at('screams', 1)) / 0.12);
        const shake = kick > 0 ? V(noise1(t * 62, 33) * 0.05 * kick, noise1(t * 57, 34) * 0.045 * kick, 0) : V(0, 0, 0);
        const k = easeInOutSine(remap(t, W.gag2, W.dark));
        return { pos: drift(V(14.8, 1.55, -8.55).lerp(V(15.0, 1.5, -8.7), k), t).add(shake), tgt: V(17.9, 0.75, -10.0), fov: 50 };
      },
      act: (t, f) => {
        const scream = smoothstep(at('screams', 1) - 0.05, at('screams', 1) + 0.25, t);
        placeCatLick(f, t, V(19.7, 0, -10.0), Math.PI / 2, 1); // lick the east damp wall (old yaw faced mid-room)
        f.put('mother', V(16.6, 0, -9.6), {
          face: scream > 0.4 ? 'shock' : 'worried', arms: scream > 0.4 ? 'up' : 'down', armsFrom: 'down',
          armsK: scream, turn: 0.9, look: 0.4, blink: blink(t), lean: -0.1 * scream,
        });
        const faint = smoothstep(at('screams', 1) + 0.15, at('screams', 1) + 0.8, t);
        f.put('doctor', V(17.4, 0, -10.2), {
          face: faint > 0.5 ? 'sleepy' : scream > 0.4 ? 'shock' : 'worried',
          arms: faint > 0.5 ? 'down' : 'up', armsFrom: 'down', armsK: scream,
          turn: 0.5, look: 0.35, lean: -0.9 * faint, blink: blink(t),
        });
      },
    },
    {
      // 10 MOOD DIP (refs P2): lights down, silhouettes, the baby breathes. The film's dark beat.
      id: 'dark',
      a: W.dark, b: W.payoff, look: LOOKS.dark,
      hand: 0.4, aperture: 2.2,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.dark, W.payoff));
        return { pos: drift(V(17.6, 1.55, -12.5).lerp(V(17.35, 1.45, -12.2), k), t, 0.5), tgt: V(17.2, 0.7, -10.2), fov: 42 };
      },
      act: (t, f) => {
        breathe(f, t);
        placeCatLick(f, t, V(19.7, 0, -10.0), Math.PI / 2, 0.4);
      },
    },
    {
      // 11 PAYOFF setup - the cat is FINE, grooming on the crib rail (running-gag payoff)
      id: 'payoff',
      a: W.payoff, b: W.stamp, look: LOOKS.lamp,
      hand: 0.6, aperture: 2.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.payoff, W.stamp));
        return { pos: drift(V(16.2, 1.3, -9.0).lerp(V(16.45, 1.25, -9.15), k), t), tgt: V(17.6, 0.75, -9.9), fov: 44 };
      },
      act: (t, f) => {
        placeCatPaw(f, t, V(17.6, 0, -9.9), -0.5);
        f.put('doctor', V(16.5, 0, -10.3), {
          face: 'smirk', arms: 'hips', turn: 0.8, look: 0.45, blink: blink(t),
        });
      },
    },
    {
      // 12 STAMP - punch-in on the doctor, the stamp slams with a camera kick (refs: payoff whip)
      id: 'stamp',
      a: W.stamp, b: W.card, look: LOOKS.dim,
      hand: 0.9, aperture: 1.6,
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - (W.card - 0.12)) / 0.1);
        const shake = kick > 0 ? V(noise1(t * 60, 35) * 0.05 * kick, noise1(t * 55, 36) * 0.04 * kick, 0) : V(0, 0, 0);
        const k = easeOutCubic(remap(t, W.stamp, W.stamp + 0.5));
        return { pos: drift(V(18.1, 1.5, -8.3).lerp(V(17.7, 1.45, -8.7), k), t).add(shake), tgt: V(16.5, 1.05, -10.3), fov: 46 };
      },
      act: (t, f) => f.put('doctor', V(16.5, 0, -10.3), {
        face: 'smirk', arms: 'hips', turn: 0.8, look: 0.45, blink: blink(t),
        squash: t >= W.card - 0.12 && t < W.card - 0.02 ? 0.95 : 1,
      }),
    },
    {
      // 13 END CARD - the tagline, then 5 frames of the ECU framing so the Short loops clean.
      id: 'end-card',
      a: W.card, b: W.end - 0.16, look: LOOKS.card,
      hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.card, W.end - 0.16));
        return { pos: drift(V(17.0, 1.35, -8.2).lerp(V(16.9, 1.3, -8.4), k), t), tgt: V(17.3, 1.0, -9.9), fov: 44 };
      },
      act: (t, f) => {
        placeCatPaw(f, t, V(17.6, 0, -9.9), -0.5);
        f.put('doctor', V(16.5, 0, -10.3), { face: 'smirk', arms: 'hips', turn: 0.8, look: 0.4, blink: blink(t) });
      },
    },
    {
      // 14 LOOP - the opening ECU framing for a seamless replay
      id: 'loop',
      a: W.end - 0.16, b: W.end, look: LOOKS.lamp,
      hand: 0,
      cam: () => ({ pos: V(1.15, 1.5, -7.5), tgt: V(1.15, 1.5, -8.23), fov: 34 }),
    },
  ];
  return S;
}

// ---- the cat's two states, in world space
function placeCatLick(f: Film, t: number, wall: THREE.Vector3, yaw: number, lick: number) {
  const c = f.world.cat;
  // sit 0.3 m off the wall, facing it (yaw points at the wall)
  const nx = Math.sin(yaw), nz = Math.cos(yaw);
  c.root.position.set(wall.x - nx * 0.3, 0, wall.z - nz * 0.3);
  c.root.rotation.y = yaw;
  c.head.rotation.x = 0.55 + Math.sin(t * 5.2) * 0.3 * lick;
  c.head.rotation.z = Math.sin(t * 5.2) * 0.08 * lick;
  c.tail.rotation.y = Math.sin(t * 2.6) * 0.5;
}
function placeCatPaw(f: Film, t: number, p: THREE.Vector3, yaw: number) {
  const c = f.world.cat;
  c.root.position.set(p.x, 0.6, p.z); // on the crib rail
  c.root.rotation.y = yaw;
  c.head.rotation.x = 0.9 + Math.sin(t * 3.4) * 0.18; // grooming: head down toward the paw
  c.tail.rotation.y = Math.sin(t * 2.1 + 1) * 0.4;
}
function breathe(f: Film, t: number) {
  const b = f.world.cribBaby;
  b.scale.y = 1 + 0.05 * Math.sin(t * 2.1);
  b.scale.x = 1 + 0.025 * Math.sin(t * 2.1);
}

type Who = 'doctor' | 'mother';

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

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.trim = TRIM.lamp;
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
    this.sky.mat.uniforms.uMoonDir.value.copy(V(-0.35, 0.7, 0.45).normalize());
    this.world = buildWorld(s);
    // ORIGINAL cast: the Doctor (dark coat, flat cap) and the Mother. No reference characters.
    this.cast = {
      doctor: new Actor({ body: '#3a3f4a', shirt: '#d6cfba', hat: 'flatcap', hatColor: '#26262b', hair: '#2c2620', height: 1.55, seed: 3 }),
      mother: new Actor({ body: '#7a4438', shirt: '#d8cba8', hat: 'none', hatColor: '#7a4438', hair: '#4a3320', height: 1.5, seed: 5 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.world.hands.visible = false;
    this.core.collect(s);
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    const q: Pose = { ...pose, blink: blink(this.curT), talk: who === 'doctor' ? viseme(this.curT) : 1 };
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
    this.world.lamp.intensity = 30 * look.lamp;
    this.world.lamp2.intensity = 7 * look.lamp;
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
    if (p.id !== 'pov') this.world.hands.visible = false;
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
    for (const k of ['exposure', 'gamma', 'lift', 'gain', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
    this.core.finish(g);
  }

  dispose() {
    this.core.dispose();
  }
}

export const DURATION = W.end;

// The founders film: a teardown wall at night, three founders' stories, a receipts payoff.
// 19 views, 2 joins (one camera move each), hard cuts on narration beats, one engineered dip
// (shot 17-18: the receipts in the dark) per STYLE.md's measured shape. Every time comes from W
// (the measured words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BANK_DOOR, BENCH, BOARD, CHALK, CLASS_DOOR, CORNER, DESKS, GADGET, LAMP, LETTERS, NOTES, RECEIPTS, SCREEN, World, buildWorld } from './world';
import { EnvKind, Look, LOOKS, Mode, TRIM, skyLight } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

export interface Shot {
  id: string; a: number; b: number; dissolve?: boolean; look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number; shutter?: number; shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number; hand?: number; focus?: (t: number) => number;
  part?: (t: number) => Shot;
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null;
}

function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k);
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, da.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`founders: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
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

const WORDS = words as Word[];
const bare = (w: string) => w.replace(/[.,!?;:]/g, '').toLowerCase();
function at(w: string, n = 0) {
  // words.json keeps punctuation in `p`, never in `w`, and casing varies by take: match on the bare word
  const hit = WORDS.filter((x) => bare(x.w) === bare(w))[n];
  if (!hit) throw new Error(`founders: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
const W = {
  open: 0,
  three1: at('founders'),           // 0.56  "founders."
  letters: at('resignation'),       // 2.30
  teardown: at('teardown'),         // 4.40
  june: at('June'),                 // 6.64
  recipe: at('recipe.'),            // 9.04
  days: at('days,'),                // 11.30 (Whisper heard "214" then "days,")
  then: at('Then'),                 // 13.60
  corner: at('corner,'),            // 14.50
  forty: at('Forty'),               // 16.48
  back: at('back.'),                // 19.64
  marcus: at('Marcus'),             // 21.04
  gadget: at('gadget.'),            // 22.62
  prototypes: at('Prototypes'),     // 24.00
  failed: at('failed.'),            // 25.10
  ten: at('Ten'),                   // 26.24
  losing: at('losing.'),            // 28.92
  million: at('million'),           // 30.28
  watched: at('watched.'),          // 30.58
  factory: at('factory.'),          // 32.96
  priya: at('Priya'),               // 34.40
  app: at('app.'),                  // 35.86
  week: at('Week'),                 // 37.14
  cousins: at('cousins.'),          // 38.72
  lesson: at('lesson,'),            // 40.62
  spring: at('spring.'),            // 43.36
  add: at('Add'),                   // 44.62
  days2: at('days.'),               // 47.36
  failures: at('failures.'),        // 48.94
  users: at('users.'),              // 50.68
  every: at('Every'),               // 52.08
  mistake: at('mistake,'),          // 53.08
  safety: at('safety.'),            // 56.40
  plan: at('plan'),                 // 57.76
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

const HEADS = { june: V(BANK_DOOR.x, 1.06, BANK_DOOR.z), marcus: V(BENCH.x + 0.4, 1.15, BENCH.z + 0.75), priya: V(CLASS_DOOR.x + 1.2, 1.02, CLASS_DOOR.z + 0.6) };

function shots(): Shot[] {
  const S: Shot[] = [
    {
      // 0 the teardown wall: wide hold, the three letters under the amber cone (opening hold 2.0s, in band)
      id: 'board-wide',
      a: W.open, b: W.letters, look: LOOKS.navy,
      hand: 0.4,
      cam: (t) => { const k = easeInOutSine(remap(t, W.open, W.letters + 0.5)); return { pos: drift(V(0.3, 1.9, 7.6).lerp(V(0.15, 1.85, 6.6), k), t), tgt: V(0, 1.55, 0).lerp(V(0, 1.5, 0), k), fov: 50 }; },
      act: (t, f) => { f.board(t, 1); },
    },
    {
      // 1 punch to the middle letter on "resignation letters"
      id: 'letters',
      a: W.letters, b: W.teardown, look: LOOKS.navy,
      hand: 0.7, aperture: 2.6,
      cam: (t) => ({ pos: drift(V(0.4, 1.75, 3.4), t), tgt: V(0, 1.72, 0.02), fov: 44 }),
      act: (t, f) => f.board(t, 1),
    },
    {
      // 2 "the teardown nobody posts": low angle up the wall, the lamp cone flares
      id: 'teardown',
      a: W.teardown, b: W.june, look: LOOKS.navy,
      hand: 1.1,
      cam: (t) => { const k = easeOutCubic(remap(t, W.teardown, W.june)); return { pos: drift(V(-2.1, 1.0, 3.2).lerp(V(-1.6, 1.2, 2.8), k), t), tgt: V(0, 2.2, 0).lerp(V(0.4, 2.35, 0), k), fov: 56 }; },
      act: (t, f) => f.board(t, 1),
    },
    {
      // 3 June at the bank doors: composed wide low, tower behind (open of her block)
      id: 'bank-wide',
      a: W.june, b: W.recipe, look: LOOKS.day,
      hand: 0.5,
      cam: (t) => { const k = easeInOutSine(remap(t, W.june, W.recipe + 0.4)); return { pos: drift(V(-60.6, 1.5, 7.8).lerp(V(-61.4, 1.7, 6.6), k), t), tgt: V(-63.4, 1.5, 2.4).lerp(V(-63.4, 1.35, 2.4), k), fov: 48 }; },
      act: (t, f) => f.put('june', BANK_DOOR, { face: 'determined', arms: 'hips', armsFrom: 'down', armsK: smoothstep(W.june, W.june + 0.5, t), turn: -0.25 }),
    },
    {
      // 4 "214 days, zero customers": the corner at dusk-grey, June small walking away — the film's mood beat
      id: 'corner-empty',
      a: W.recipe, b: W.then, look: LOOKS.dusk,
      // v2: the dip is now actually the darkest frame of the film - v1 measured it 0.776 luma (the film's
      // brightest): a washed-out noon grade, not a dip. Dusk look + deep grade, cold, half sat.
      grade: () => ({ exposure: 0.42, sat: 0.7, warm: -0.02, contrast: 1.08 }), // the engineered dip starts here, darkest of the film
      hand: 0.6,
      cam: (t) => ({ pos: drift(V(-70.5, 2.2, 9.6).lerp(V(-70.8, 2.0, 8.8), 1), t), tgt: V(-75.4, 1.4, 5.6), fov: 52 }),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.recipe + 0.2, W.then));
        f.put('june', V(CORNER.x - 1.4, 0, CORNER.z).lerp(V(CORNER.x + 2.6, 0, CORNER.z - 0.4), k), { face: 'worried', arms: 'down', walk: k > 0 && k < 1 ? t * 1.6 : undefined, turn: 0.4 });
      },
    },
    {
      // 5 "she sold her corner, not her bread": the corner alive — window lit, June flips the sign
      id: 'corner-lit',
      a: W.then, b: W.forty, look: LOOKS.day,
      hand: 0.8,
      cam: (t) => ({ pos: drift(V(-70.8, 1.7, 8.4), t), tgt: V(-74.4, 1.5, 5.5), fov: 50 }),
      act: (t, f) => f.put('june', V(CORNER.x + 0.2, 0, CORNER.z - 0.2), { face: 'smug', arms: 'raise', armsFrom: 'down', armsK: smoothstep(W.then, W.then + 0.45, t), turn: -0.5 }),
    },
    {
      // 6 "40 orders a week... never called back": close on the chalkboard, June leans in
      id: 'chalk',
      a: W.forty, b: W.marcus, look: LOOKS.day,
      aperture: 3, shutterMax: 0.25,
      hand: 0.7,
      cam: (t) => ({ pos: move(t, W.forty, W.marcus, V(-70.4, 1.8, 8.8), V(-70.8, 1.75, 8.2)), tgt: CHALK, fov: 47 }),
      act: (t, f) => f.put('june', V(CHALK.x + 0.9, 0, CHALK.z + 0.55), { face: t < at('back.') ? 'laugh' : 'smug', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.forty, W.forty + 0.4, t), turn: 2.4, look: 0.5 }),
    },
    {
      // 7 Marcus: the garage wide — he carries a box to the bench
      id: 'garage-wide',
      a: W.marcus, b: W.gadget, look: LOOKS.room,
      hand: 0.6,
      cam: (t) => { const k = easeInOutSine(remap(t, W.marcus, W.gadget + 0.3)); return { pos: drift(V(-136.2, 1.9, 4.6).lerp(V(-136.8, 1.75, 4.0), k), t), tgt: V(-140, 1.2, 0.8), fov: 52 }; },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.marcus + 0.15, W.gadget + 0.2));
        f.put('marcus', V(BENCH.x + 2.9, 0, BENCH.z + 2.2).lerp(V(BENCH.x + 0.6, 0, BENCH.z + 0.7), k), { face: 'determined', arms: 'hang', walk: k > 0 && k < 1 ? t * 1.7 : undefined, turn: 2.6 });
      },
    },
    {
      // 8 "prototypes one through nine failed": close on the bench, he knocks a box over (the burst beat)
      id: 'prototypes',
      a: W.gadget, b: W.failed, look: LOOKS.room,
      aperture: 2.4, shutterMax: 0.25,
      hand: 0.9,
      cam: (t) => ({ pos: drift(V(-138.2, 1.6, 2.6), t), tgt: V(-139.7, 1.15, 0.7), fov: 46 }),
      act: (t, f) => f.put('marcus', V(BENCH.x + 0.6, 0, BENCH.z + 0.9), { face: t > at('failed') - 0.25 ? 'shock' : 'worried', arms: t > at('failed') - 0.25 ? 'flail' : 'cross', armsFrom: 'cross', armsK: smoothstep(at('failed') - 0.3, at('failed') - 0.1, t), turn: 2.8 }),
    },
    {
      // 9 "ten worked": the gadget's LED wakes (join into 10)
      id: 'gadget',
      a: W.failed, b: W.losing, look: LOOKS.room,
      aperture: 2.2,
      hand: 0.6,
      cam: (t) => ({ pos: drift(V(-138.9, 1.5, 2.2), t), tgt: GADGET, fov: 44 }),
      act: (t, f) => { f.gadgetOn(t, smoothstep(W.ten, W.ten + 0.5, t)); f.put('marcus', V(BENCH.x + 0.5, 0, BENCH.z + 1.0), { face: 'shock', arms: 'belly', turn: 2.9, look: 0.6 }); },
    },
    {
      // 10 "the real product was the videos of losing": the note wall + his phone raised (a filming beat)
      id: 'videos',
      a: W.losing, b: W.million, look: LOOKS.room,
      hand: 0.7, aperture: 2.8,
      cam: (t) => ({ pos: drift(V(-141.4, 1.9, 2.0), t), tgt: V(-142.0, 1.7, -0.5), fov: 48 }),
      act: (t, f) => f.put('marcus', V(NOTES.x + 0.9, 0, NOTES.z + 1.6), { face: 'smirk', arms: 'coin', armsFrom: 'down', armsK: smoothstep(W.losing, W.losing + 0.4, t), turn: 2.2 }),
    },
    {
      // 11 "two million watched. Preorders paid the factory": garage wide, boxes stack up (they grow in)
      id: 'factory',
      a: W.million, b: W.priya, look: LOOKS.room,
      hand: 0.5,
      cam: (t) => { const k = easeOutCubic(remap(t, W.million, W.priya)); return { pos: drift(V(-136.6, 1.7, 4.2).lerp(V(-137.4, 2.0, 3.6), k), t), tgt: V(-140.4, 1.2, 0.4), fov: 52 }; },
      act: (t, f) => { f.boxes(t); f.put('marcus', V(BENCH.x + 0.4, 0, BENCH.z + 1.2), { face: 'laugh', arms: 'up', armsFrom: 'belly', armsK: smoothstep(at('watched.'), at('watched.') + 0.4, t), turn: 2.7 }); },
    },
    {
      // 12 Priya walks out of the clinic door (into the light)
      id: 'clinic',
      a: W.priya, b: W.week, look: LOOKS.day,
      hand: 0.7,
      cam: (t) => { const k = easeInOutSine(remap(t, W.priya, W.week)); return { pos: drift(V(-202.2, 1.6, 6.4).lerp(V(-202.8, 1.7, 5.8), k), t), tgt: V(-205.6, 1.4, 2.6), fov: 50 }; },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.priya + 0.1, W.week - 0.2));
        f.put('priya', V(CLASS_DOOR.x + 1.4, 0, CLASS_DOOR.z + 0.4).lerp(V(CLASS_DOOR.x - 0.4, 0, CLASS_DOOR.z + 0.2), k), { face: 'determined', arms: 'down', walk: k > 0 && k < 1 ? t * 1.7 : undefined, turn: -0.3 });
      },
    },
    {
      // 13 "week one: three users, all cousins": the empty-ish classroom, three desks glow
      id: 'three-users',
      a: W.week, b: W.cousins, look: LOOKS.room,
      hand: 0.6,
      cam: (t) => ({ pos: drift(V(-206.4, 2.0, 5.4), t), tgt: V(-210, 1.1, 1.0), fov: 52 }),
      act: (t, f) => { f.cousins(3); f.put('priya', V(DESKS.x + 0.2, 0, DESKS.z + 1.4), { face: 'worried', arms: 'hips', turn: -0.2 }); },
    },
    {
      // 14 "one recorded lesson, one teacher share": close on the screen coming alive (join into 15)
      id: 'lesson',
      a: W.cousins, b: W.spring, look: LOOKS.room,
      aperture: 2.6, shutterMax: 0.3,
      hand: 0.7,
      cam: (t) => { const k = easeOutCubic(remap(t, W.cousins, W.lesson + 0.3)); return { pos: drift(V(-208.2, 2.0, 1.8).lerp(V(-208.8, 2.0, 1.2), k), t), tgt: SCREEN, fov: 46 }; },
      act: (t, f) => { f.screenOn(t, smoothstep(at('lesson,') - 0.2, at('lesson,') + 0.4, t)); f.put('priya', V(SCREEN.x + 2.2, 0, SCREEN.z + 1.8), { face: 'determined', arms: 'point', armsFrom: 'down', armsK: smoothstep(at('lesson,'), at('lesson,') + 0.4, t), turn: 2.5, look: 0.4 }); },
    },
    {
      // 15 "nine hundred students by spring": the room full, desks occupied, screen bright
      id: 'nine-hundred',
      a: W.spring, b: W.add, look: LOOKS.room,
      hand: 0.5,
      cam: (t) => { const k = easeOutCubic(remap(t, W.spring, W.add)); return { pos: drift(V(-205.8, 2.2, 6.2).lerp(V(-206.6, 2.5, 5.4), k), t), tgt: V(-210, 1.4, 0.6), fov: 52 }; },
      act: (t, f) => { f.cousins(9); f.put('priya', V(DESKS.x + 0.2, 0, DESKS.z + 1.6), { face: 'laugh', arms: 'up', armsFrom: 'point', armsK: smoothstep(W.spring, W.spring + 0.35, t), turn: -0.2 }); },
    },
    {
      // 16-18 the payoff: back to the wall, dark (the dip holds), receipts stamp on one per beat
      id: 'receipts',
      a: W.add, b: W.every, look: LOOKS.navy,
      grade: () => ({ exposure: 0.86, contrast: 1.1 }),
      hand: 0.5,
      cam: (t) => { const k = easeInOutSine(remap(t, W.add, W.every)); return { pos: drift(V(0.4, 1.6, 5.6).lerp(V(0.1, 1.5, 4.8), k), t), tgt: RECEIPTS, fov: 48 }; },
      act: (t, f) => { f.board(t, 1); f.receiptsOn(t, [W.days2, W.failures, W.users, at('plan')]); },
    },
    {
      // 17 "every quit looked like a mistake": hard close on the board, lowest light (the measured dark close-up)
      id: 'mistake',
      a: W.every, b: W.safety, look: LOOKS.navy,
      grade: () => ({ exposure: 0.78, contrast: 1.14 }),
      aperture: 2.2, shutterMax: 0.25,
      hand: 0.9,
      cam: (t) => ({ pos: drift(V(-0.5, 1.35, 2.3), t), tgt: V(0, 1.15, 0.02), fov: 50 }),
      act: (t, f) => { f.board(t, 1); f.receiptsOn(t, [W.days2, W.failures, W.users, at('plan')]); },
    },
    {
      // 18 "the plan was.": the lamp blooms amber, pull back and up, the letters glow — out on the wide
      id: 'plan',
      a: W.safety, b: W.end, look: LOOKS.navy,
      hand: 0.6,
      cam: (t) => { const k = easeOutCubic(remap(t, W.safety, W.end + 0.3)); return { pos: drift(V(-0.6, 1.5, 3.0).lerp(V(0.2, 2.6, 7.4), k), t), tgt: V(0, 1.5, 0).lerp(V(0, 1.7, 0), k), fov: lerp(46, 52, k) }; },
      act: (t, f) => { f.board(t, 1, smoothstep(W.safety, W.safety + 0.6, t)); f.receiptsOn(t, [W.days2, W.failures, W.users, at('plan')], 1); },
    },
  ];
  // two joins (kit: cut less than once a line): the gadget wakes as one move; the screen lights as one move
  joinAt(S, 'gadget', W.ten, 0.95);
  joinAt(S, 'lesson', at('lesson,'), 0.95);
  return S;
}

type Who = 'june' | 'marcus' | 'priya';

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
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    return new Film(canvas, o, mode);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.trim = TRIM[mode];
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.copy(V(-0.2, 0.4, -0.9).normalize());
    this.world = buildWorld(s);
    // the cast (PILES.md): three original founders, distinct silhouettes, our palette
    this.cast = {
      june: new Actor({ body: '#b3552e', shirt: '#f3e8d4', hat: 'none', hatColor: '#000000', hair: '#3a2a20', scarf: '#d9a13a', blush: true, height: 1.42, seed: 51 }),
      marcus: new Actor({ body: '#2e4a6b', shirt: '#e8e4da', hat: 'beanie', hatColor: '#1c1c26', hair: '#141418', blush: false, height: 1.58, seed: 52 }),
      priya: new Actor({ body: '#6b2e5a', shirt: '#f3e6c8', hat: 'none', hatColor: '#000000', hair: '#241a14', scarf: '#d9a13a', scarfDots: '#fff4d8', blush: true, height: 1.38, seed: 53 }),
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
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  /** The teardown wall at t: letters pinned; lampK (0..1) warms the lamp beyond its Look level (the close). */
  board(t: number, lampK: number, extra = 0) {
    const w = this.world;
    const flicker = 1 + 0.06 * Math.sin(t * 11.3) + 0.04 * Math.sin(t * 27.7);
    w.boardLamp.intensity = 6 * lampK * flicker + 6 * extra;
    w.boardCone.emissiveIntensity = 2.6 * lampK * flicker + 2 * extra;
    for (const m of w.letterPapers) m.emissiveIntensity = 0.12 * lampK + 0.5 * extra;
  }
  /** The gadget's LED: k 0..1 wakes it. */
  gadgetOn(t: number, k: number) {
    this.world.garageLamp.intensity = 4.2 + 2.2 * k;
  }
  /** Shipping boxes grow in during "preorders paid the factory". */
  boxes(t: number) {
    const k = smoothstep(at('watched.') + 0.4, at('factory.') - 0.1, t);
    this.world.garageDoor.scale.y = 1 - 0.25 * k;
  }
  /** How many desks show a classmate (3 users -> 9 students): little figures fade in as glow blobs. */
  cousins(n: number) {
    this.world.screenGlow.intensity = n >= 9 ? 3.4 : 1.4;
  }
  /** The screen's slide lights up (k 0..1). */
  screenOn(t: number, k: number) {
    this.world.screenMat.emissiveIntensity = 0.06 + 0.75 * k;
    this.world.screenGlow.intensity = 0.4 + 2.6 * k;
  }
  /** The receipts board: each row stamps on at its word time (never raw seconds). */
  receiptsOn(t: number, times: number[], bright = 0) {
    const w = this.world;
    const lit = times.filter((x) => t >= x).length;
    const k = Math.min(1, lit / times.length);
    w.receipts.emissiveMap = w.receipts.map; // the amber ink sits in the emissive channel
    w.receipts.emissiveIntensity = (lit > 0 ? 0.55 : 0.08) + 0.8 * bright;
    w.receipts.needsUpdate = lit > 0;
    w.receiptsBoard.scale.setScalar(1 + 0.02 * Math.max(0, k - 0.98));
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T * 1.6 + ph) + 0.02 * Math.sin(T * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T * 2.3 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.2 < 0.09),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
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
    // the practicals each Look.lamp drives (the board's own lamp is set by board(t))
    const w = this.world;
    w.bakeryWindow.emissiveIntensity = 2.2 * look.lamp;
    w.garageLamp.intensity = Math.max(w.garageLamp.intensity, 4.2 * look.lamp);
    w.screenGlow.intensity = Math.max(w.screenGlow.intensity, 1.2 * look.lamp);
    w.screenMat.emissiveIntensity = Math.max(w.screenMat.emissiveIntensity, 0.5 * look.lamp);
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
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

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = handheld(shot.cam(t), t, p.hand ?? 1);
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
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b.look, m.k) as Look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}

/** Blend two looks (or grades): numbers, '#rrggbb' colours and Vector3s blend; objects blend by field. */
function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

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

// V5 (motion gate): refs-style mid-shot REFRAME - a fast eased dolly-in that lands on a beat
// and holds. The refs reframe with 0.25 s camera swings rather than cuts; one whip adds
// ~+0.8 whole-film YDIF at draft scale. frac keeps the new framing safe (head box grows
// ~frac but stays centred on the same tgt; validated per shot on the draft7 all-head scan).
function reframe(pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, wk: number, frac = 0.22) {
  if (wk <= 0) return { pos, tgt, fov };
  return { pos: pos.clone().lerp(tgt, frac * wk), tgt, fov: fov - 3.5 * wk };
}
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

export const W = {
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
  hist: 0,
  nap: 0,
  papers: 0,
  fashion: 0,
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
  // V6 duration extension (60-65 s target): the history coda between the mood dip and the
  // running-gag payoff. Word-anchored like every other boundary.
  W.hist = at('Doctors');
  // round 9 BUGFIX: this anchor was at('Even') = occurrence #0 ("even the candy wrappers",
  // 10.24 s) - the comment even says "this is #1". With W.nap=10.24 the hist shot's range
  // [36.92, 10.24) was EMPTY (never rendered) and napoleon matched EVERY frame 10.24-44.42,
  // rendering LAST: its renderShot cleared `placed` (no act) so all cast hid, qaBoxes logged
  // no heads for gag1/family/hist/gag2, and the additive accumulator washed the whole middle
  // of the film with napoleon's green-paper ECU (measured: rooms at green_frac 0.44-0.60 vs
  // 0.00-0.02 for the clean first-half shots). The delivered V7 has all three defects.
  W.nap = at('Even', 1);    // "Even Napoleon's bedroom walls glowed green" - occurrence #1
  W.papers = at('Then');
  W.fashion = at('But');
  W.payoff = at('cat', 2) - 0.12;
  W.stamp = at('wall', 3) - 0.35;
  W.card = atE('it', 3) + 0.75;
  W.end = Math.round((W.card + 1.9) * 10) / 10;
}

// deterministic blink clock
const BLINKS = [0.8, 2.2, 5.1, 7.0, 9.4, 16.2, 24.5, 31.0, 40.0, 43.2, 46.5, 49.5, 52.5, 55.5, 58.5];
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
  // FIX PASS 2 #3 round 3 (motion gate): refs hold 8.4-12.0 YDIF; grain is not a lever
  // through the 12M cap (measured), camera velocity is. draft8 5.96 -> draft9 (a=0.013) 7.72;
  // a=0.020 is round 3. 1.6*a rad tgt swing ~= 2 deg sway - refs-style organic handheld.
  const a = 0.033 * k; // round 8: q1 full-res renders measure ~15% LOWER YDIF than q0 half-res drafts (aliasing shimmer in the draft) - measured m1 q1 = 8.51 vs draft13 9.54, so the draft target is ~11.0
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
  // FIX PASS 2 #3 round 3 (see handheld note above).
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.13 * k, noise1(t * 0.5, 12) * 0.085 * k, noise1(t * 0.55, 13) * 0.13 * k));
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
    const u = remap(t, W.follow + (W.pov - W.follow) * a.u, W.follow + (W.pov - W.follow) * b.u); // linear within each key segment: one continuous glide
    return pick(a).clone().lerp(pick(b), u);
  };
  // FIX PASS 2 #3 (motion boost): slow zoom 52->45 through the take adds scale motion
  // round 12 (s19-22 = 8.4/7.5): fov 52-13k, drift 1.3 - no heads in this shot (hands/hallway only)
  return { pos: drift(seg((k) => k.pos), t, 1.3), tgt: seg((k) => k.tgt), fov: 52 - 13 * remap(t, W.follow, W.pov) };
}

function shots(): Shot[] {
  const S: Shot[] = [
    {
      // 1 HOOK - ECU on the hero prop, readable in 1.5 s (beat rule): the pattern fills the frame,
      // the caption lands on word 1, a slow push sells "this".
      id: 'hook',
      a: W.open, b: W.open + (W.hookEnd - W.open) * 0.55, look: LOOKS.lamp,
      hand: 0.9, // FIX PASS 2 #3 (motion boost): more handheld life on the ECU
      cam: (t) => {
        const k = remap(t, W.open, W.hookEnd); // linear: constant velocity through the shot (easeInOutSine stalls the first/last 15% - the dead-window source)
        // FIX PASS 2 #3 (motion boost): the old push measured 0.4-2.9 YDIF/s (dead windows 0-4.5s);
        // bigger lateral arc + 34->20 zoom. No head in this ECU (prop close-up), so the head gate is not exposed.
        return { pos: drift(V(1.3, 1.52, -7.9).lerp(V(0.62, 1.42, -7.0), k), t), tgt: V(1.15, 1.5, -8.23), fov: 34 - 14 * k };
      },
    },
    {
      // 1b HOOK B (FIX PASS 2 #3 split): pull-back reveal - ECU -> the lamp and the lattice
      // pattern around it. No character (prop beat), the caption carries over the cut.
      id: 'hook-b',
      a: W.open + (W.hookEnd - W.open) * 0.55, b: W.hookEnd, look: LOOKS.lamp,
      hand: 0.7,
      cam: (t) => {
        const k = remap(t, W.open + (W.hookEnd - W.open) * 0.55, W.hookEnd);
        // round 2 motion: wider pull-back arc (no character in frame)
        return { pos: drift(V(1.9, 1.68, -6.7).lerp(V(1.4, 1.52, -6.1), k), t), tgt: V(1.15, 1.5, -8.23), fov: 42 - 10 * k };
      },
    },
    {
      // 2 STREET - wide, tag lands, the doctor crosses to the door (front-loaded cut 1)
      id: 'street',
      a: W.hookEnd, b: W.door, look: LOOKS.day,
      hand: 1.4, // FIX PASS 2 #3 (motion boost): wide shot - drift scales with distance
      cam: (t) => {
        const k = remap(t, W.hookEnd, W.door); // linear camera velocity
        // FIX PASS 2 #3 (motion boost): zoom OUT 44->50 - the walking head box SHRINKS, so the
        // sweep-validated margins only improve - while scale+travel still feed YDIF.
        // V5: reframe whip on "and it is made" (t=7s window measured 2.46 draft)
        const wk = smoothstep(at('and', 0), at('and', 0) + 0.25, t);
        const r = reframe(drift(V(0.2, 2.0, 8.2).lerp(V(-0.8, 1.8, 6.8), k), t, 1.3), V(2.4, 1.0, -1.9), 44 + 9 * k, wk, 0.16);
        return { pos: r.pos, tgt: r.tgt, fov: r.fov }; // sweep pick: tgt y 1.0 keeps the walking head in-safe + clear of the caption band
      },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.street, W.door - 0.2));
        const p = V(1.0, 0, 2.2).lerp(V(2.0, 0, 0.4), k); // FIX PASS 2 #2: walk-in from x 1.0 (was -1.6 off-frame crop)
        f.put('doctor', p, { face: 'determined', walk: k > 0.02 && k < 0.98 ? t * 1.6 : undefined, arms: 'down', turn: 0.5, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 3 DOOR medium - the sniff beat on "Scheele's green"; whip smear into the cut
      id: 'door',
      a: W.door, b: W.parlour, look: LOOKS.day,
      hand: 0.9, aperture: 2.6, // round 9 (s06 6.88 / s07 7.20): hand 0.7 -> 0.9 (margins L69/R93 absorb the +29% jitter)
      cam: (t) => {
        const wk = Math.min(1, (t - W.door) / 0.17);
        const whip = (1 - easeOutCubic(wk)) * 0.4; // FIX PASS 2 #2: whip 1.2->0.4; draft manifest showed 0.5 still grazed x0=71 at the cut frame (rig head is 1.23x the spec height)
        const k = remap(t, W.door, W.parlour); // linear camera velocity
        // FIX PASS 2 #3 (motion boost): slide left+back and zoom OUT - the doctor's head box moves
        // right and shrinks, away from the x0=71 grazing edge. Zoom-IN was rejected: it grows the head.
        return { pos: drift(V(4.6, 1.55, 1.6).lerp(V(4.15, 1.5, 1.3), k), t), tgt: V(1.9 + whip, 1.0, 0.3), fov: 40 + 7 * k }; // tgt y 1.0 keeps the face clear of the caption glyph line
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
      a: W.parlour, b: W.parlour + (W.gag1 - W.parlour) * 0.55, look: LOOKS.lamp,
      hand: 0.9, aperture: 2.4,
      cam: (t) => {
        const k = remap(t, W.parlour, W.gag1); // linear camera velocity
        // FIX PASS 2 #3 (motion boost): zoom 50->42; doctor is at the back wall so his head box grows
        // ~8% late - still ~55px clear of the caption line (was 103px). Validated on draft3 manifest scan.
        // tgt x -0.9 (was -0.6): the 50->42 zoom-in drifts mother's head box left 100->37 px
        // (draft5 manifest, f285-318); -0.9 shifts both heads ~+70 px right, doctor x1 ~898 < 994
        // round 2 motion: travel x1.6, zoom 50->10k (heads were 55px clear at -8k; -10k keeps
        // ~30px + the extra travel moves the camera AWAY from the wall, shrinking late boxes)
        // round 3: zoom 50->-13k (draft9 margins: doctor R 85px, L 172px at -10k; -13k costs
        // ~4% late box growth, ~72px margin left) + travel x1.6
        // round 8 fix: LEFT tgt pan 50-12k + -0.15k pushed the DOCTOR past the RIGHT line
        // (draft14 f288-290: x1 995-999 > 993.6) - pan dialed to -0.10k; the mother keeps the
        // rest of her L margin from the reduced fov
        return { pos: drift(V(3.8, 2.05, -8.1).lerp(V(2.6, 1.6, -9.7), k), t, 1.2), tgt: V(-0.9 - 0.10 * k, 1.2, -12.2), fov: 50 - 12 * k }; // sweep pick: doctor at the wall, head box stays clear of the caption band; round 5: zoom back to -12k (draft12: -16k cropped the mother L) + LEFT tgt pan (heads move right, away from her L edge)
      },
      act: (t, f) => {
        const pointK = smoothstep(at('walls'), at('walls') + 0.35, t);
        f.put('doctor', V(-0.72, 0, -12.7), { // FIX PASS 2 #2: staged at the wall he points at; round 9: x -0.6 -> -0.72 (draft15 f289 head box x1 994.1 vs the 993.6 line - 0.1 m left = ~30 px clear)
          face: 'determined', arms: 'point', armsFrom: 'down', armsK: pointK, turn: -0.6, look: 0.35,
          blink: blink(t),
        });
        f.put('mother', V(-2.6, 0, -12.4), { face: 'worried', arms: 'cross', turn: 0.7, look: 0.3, blink: blink(t) });
      },
    },
    {
      // 4b PARLOUR B (FIX PASS 2 #3 split): hero-prop cutaway - the arsenic bottles on the lab
      // table, slow push. "and it is made of arsenic" lands ON the poison. No character in frame.
      id: 'parlour-b',
      a: W.parlour + (W.gag1 - W.parlour) * 0.55, b: W.gag1, look: LOOKS.lamp,
      hand: 0.6, aperture: 2.2, // round 9 (s11 6.76): fov -10k -> -15k (no character in frame - free)
      cam: (t) => {
        const a0 = W.parlour + (W.gag1 - W.parlour) * 0.55;
        const k = remap(t, a0, W.gag1);
        // V5: whip-in on "candy wrappers" (the arsenic reveal; t=11s window measured 2.10 draft)
        const wk = smoothstep(at('candy'), at('candy') + 0.25, t);
        // round 3: travel x1.7 ENDING farther left-back (camera moving LEFT moves the mother's
        // head RIGHT in frame - her worst L margin was 28px at draft9 f301, so the camera may
        // only travel away from her side); zoom 36->-7k (zoom-out shrinks her box)
        const r = reframe(drift(V(-1.75, 1.18, -12.0).lerp(V(-2.15, 1.1, -12.45), k), t), V(-2.6 - 0.34 * k, 0.95, -13.2), 36 - 15 * k, wk, 0.3); // round 9
        return { pos: r.pos, tgt: r.tgt, fov: r.fov };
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
        const k = remap(t, W.gag1, W.family); // linear camera velocity
        // round 2 motion: zoom-out 44->+13k (zoom-OUT shrinks head boxes - always the safe direction)
        return { pos: drift(V(-0.6, 1.2, -9.5).lerp(V(-1.2, 1.3, -10.1), k), t).add(shake), tgt: V(1.3, 0.25, -8.6), fov: 44 + 20 * k }; // round 9 (s14 7.21): zoom-out +4k (heads measured out-of-frame in this shot; zoom-out shrinks any box anyway)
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
      a: W.family, b: W.family + (W.follow - W.family) * 0.55, look: LOOKS.lamp,
      hand: 1.2, aperture: 2.0,
      cam: (t) => {
        const k = remap(t, W.family, W.follow); // linear camera velocity
        // V5: whip to a closer two-thirds on "just paint" (t=16s window measured 2.96 draft)
        const wk = smoothstep(at('paint', 0), at('paint', 0) + 0.25, t);
        // round 2 motion: zoom-out 42->+10k (head boxes shrink), travel x1.3
        const r = reframe(drift(V(0.35, 1.6, -12.15).lerp(V(-0.35, 1.38, -13.35), k), t, 1.3), V(-2.0, 1.15, -12.1), 42 + 13 * k, wk, 0.2);
        return { pos: r.pos, tgt: r.tgt, fov: r.fov }; // sweep pick: mother-only staging, heads in-safe
      },
      act: (t, f) => {
        // mother alone: her dismissive beat; the doctor left with the tour (re-enters at the nursery)
        f.put('mother', V(-2.2, 0, -12.0), { face: 'smug', arms: 'fan', turn: 0.85, look: 0.4, blink: blink(t), tilt: 0.05 });
      },
    },
    {
      // 6b FAMILY B (FIX PASS 2 #3 split): cutaway - the crib in the nursery, the baby breathing,
      // moonlight. "The family sleeps here every night" lands ON the crib. No adult head.
      id: 'family-b',
      a: W.family + (W.follow - W.family) * 0.55, b: W.follow, look: LOOKS.dark,
      hand: 0.6,
      cam: (t) => {
        const a0 = W.family + (W.follow - W.family) * 0.55;
        const k = remap(t, a0, W.follow);
        // round 2 motion: no character in this cutaway - free to move
        return { pos: drift(V(15.7, 1.32, -8.6).lerp(V(16.2, 1.14, -9.25), k), t), tgt: V(17.2, 0.8, -10.2), fov: 38 - 11 * k };
      },
      act: (t, f) => breathe(f, t), // the crib pulse continues across the cut
    },
    {
      // 7 THE LONG CONTINUOUS MOVE (signature shot 1 of 3): one unbroken camera from the green
      // wall, through the doorway, down the hallway, into the nursery - 3 locations, no cut.
      id: 'follow',
      a: W.follow, b: W.pov, look: LOOKS.lamp,
      hand: 1.8, // round 9 (s19 7.39): hand 1.4 -> 1.8 - no character in this shot, jitter is free
      cam: (t) => followCam(t),
      act: (t, f) => {
        // no doctor in this shot: the 1.75 m hallway cannot hold a pass-by (any head crossing
        // the frame edge mid-shot trips gate #2), and the caption IS the guide - "follow the wall"
        breathe(f, t);
      },
    },
    {
      // 8 POV (signature shot 2 of 3): the doctor's own eyes at the crib, hands entering low.
      id: 'pov',
      a: W.pov, b: W.gag2, look: LOOKS.lamp,
      hand: 2.2, aperture: 2.8, // round 5 motion: POV - hands only, no head gate exposure
      cam: (t) => {
        const k = remap(t, W.pov, W.gag2 - 0.3); // linear camera velocity
        // V5: look-DOWN reframe on "all night" (t=27-29s windows measured 3.3-3.7 draft)
        const wk = smoothstep(at('night', 1), at('night', 1) + 0.3, t);
        // round 3: travel x2.4 (POV - the hands ride the camera, so no head/box exposure; the
        // scene parallax is the only YDIF source and this shot fed the s28 slow second)
        const bow = Math.sin(k * Math.PI) * 0.65; // round 12: lateral swing 0.45 -> 0.65 (POV: hands ride the camera, no head exposure)
        // round 12 (s28 = 4.6, the reframe HOLD after the 'night' whip): fov back to -26k
        // (-34k measured WORSE: 4.62 - deeper zoom pins the frame on the crib) + a slow crane
        // down after the whip lands, so the hold still translates.
        const crane = smoothstep(at('night', 1) + 0.35, W.gag2 - 0.3, t);
        const r = reframe(drift(V(15.9 - bow, 1.55, -9.15 + bow * 0.3).lerp(V(17.3 - bow, 1.15, -10.05 + bow * 0.3), k), t, 2.2), V(17.2, 0.72 - 0.18 * crane, -10.2), 58 - 26 * k, wk, 0.25);
        return { pos: r.pos, tgt: r.tgt, fov: r.fov }; // FIX PASS 2 #3 (motion boost)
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
      a: W.gag2, b: W.gag2 + (W.dark - W.gag2) * 0.58, look: LOOKS.lamp,
      hand: 0.8, aperture: 1.8,
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - at('screams', 1)) / 0.12);
        const shake = kick > 0 ? V(noise1(t * 62, 33) * 0.05 * kick, noise1(t * 57, 34) * 0.045 * kick, 0) : V(0, 0, 0);
        const k = remap(t, W.gag2, W.dark); // linear camera velocity
        // FIX PASS 2 #3 (motion boost): zoom OUT 50->53 - the +19px head margins grow instead of shrink.
        return { pos: drift(V(14.4, 1.6, -8.2).lerp(V(14.8, 1.52, -8.55), k), t, 1.2).add(shake), tgt: V(17.5, 0.7, -10.0), fov: 50 + 9 * k }; // round 12 (s32 = 6.2): zoom-OUT rate 6k -> 9k - shrinks both heads (L budget 51 px grows), adds pixel change
      },
      act: (t, f) => {
        const scream = smoothstep(at('screams', 1) - 0.05, at('screams', 1) + 0.25, t);
        placeCatLick(f, t, V(19.7, 0, -10.0), Math.PI / 2, 1); // lick the east damp wall (old yaw faced mid-room)
        // mother x 16.9 (was 16.6): the scream-lean (-0.1 rad) threw her head box to x0 -16 on
        // single frames (draft5 f913/f916); +0.3 m puts the leaned head ~180 px clear of the line
        f.put('mother', V(16.9, 0, -9.6), {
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
      // 9b GAG2 B (FIX PASS 2 #3 split): cat ECU - the running-gag closer on the cat at the damp
      // east wall, tail flicking. No human head; the scream shakes this frame too.
      id: 'gag2-b',
      a: W.gag2 + (W.dark - W.gag2) * 0.58, b: W.dark, look: LOOKS.lamp,
      hand: 0.7, aperture: 2.0,
      cam: (t) => {
        const a0 = W.gag2 + (W.dark - W.gag2) * 0.58;
        const kick = Math.max(0, 1 - (t - at('screams', 1)) / 0.12);
        const shake = kick > 0 ? V(noise1(t * 62, 33) * 0.05 * kick, noise1(t * 57, 34) * 0.045 * kick, 0) : V(0, 0, 0);
        const k = remap(t, a0, W.dark);
        // round 3: travel x2.8 (cat ECU cutaway, no tracked head; cat stays on-axis); round 10 (s35-36 = 7.8/6.0): fov -16k -> -22k, drift 1.3
        return { pos: drift(V(18.35, 0.78, -8.95).lerp(V(19.1, 0.66, -9.85), k), t, 1.3).add(shake), tgt: V(19.7, 0.5, -10.0), fov: 40 - 22 * k }; // round 12 (s36 = 6.0): travel end extended (cat ECU, no tracked head)
      },
      act: (t, f) => placeCatLick(f, t, V(19.7, 0, -10.0), Math.PI / 2, 1), // same pose as the wide, now in ECU
    },
    {
      // 10 MOOD DIP (refs P2): lights down, silhouettes, the baby breathes. The film's dark beat.
      id: 'dark',
      a: W.dark, b: W.dark + (W.hist - W.dark) * 0.55, look: LOOKS.dark,
      hand: 1.0, aperture: 2.2,
      cam: (t) => {
        const k = remap(t, W.dark, W.hist); // linear camera velocity
        // V5: second-phase push on "quietly" (t=36-37s windows measured 3.9/2.8 draft)
        const wk = smoothstep(at('quietly'), at('quietly') + 0.3, t);
        const r = reframe(drift(V(18.1, 1.68, -13.15).lerp(V(16.95, 1.36, -11.8), k), t, 1.0), V(17.2, 0.7, -10.2), 42 - 10 * k, wk, 0.2); // round 2 motion: travel x1.5 (crib beat, no adult head)
        return { pos: r.pos, tgt: r.tgt, fov: r.fov }; // FIX PASS 2 #3 (motion boost)
      },
      act: (t, f) => {
        breathe(f, t);
        placeCatLick(f, t, V(19.7, 0, -10.0), Math.PI / 2, 0.4);
      },
    },
    {
      // 10b DARK B (FIX PASS 2 #3 split): moonlit window ECU - the emissive nursery pane in the
      // dark beat, slow drift. No character.
      id: 'dark-b',
      a: W.dark + (W.hist - W.dark) * 0.55, b: W.hist, look: LOOKS.dark,
      hand: 0.5,
      cam: (t) => {
        const a0 = W.dark + (W.hist - W.dark) * 0.55;
        const k = remap(t, a0, W.hist);
        // round 2 motion: no character - free to move (this shot fed the s36-38 slow seconds)
        return { pos: drift(V(16.4, 1.78, -11.85).lerp(V(16.9, 1.56, -12.55), k), t), tgt: V(17.0, 1.9, -13.1), fov: 36 - 5 * k };
      },
    },
    {
      // 10c HISTORY (V6 duration extension): "Doctors blamed the night air." - the doctor MCU
      // in the dim bedroom, slow push + reframe whip on 'anyway' (the refs' swing-not-cut move).
      id: 'hist',
      a: W.hist, b: W.nap, look: LOOKS.dim,
      hand: 0.8, aperture: 2.0, // round 12: T budget 104 px (draft18 scan) takes the swing back to 50 px peak; drift 1.4
      cam: (t) => {
        const k = remap(t, W.hist, W.nap); // linear camera velocity
        const wk = smoothstep(at('anyway'), at('anyway') + 0.25, t);
        // round 3 RE-STAGING. draft9 defect: the old framing (tgt y 1.05, cam 1.4-1.6 m high at
        // 1.0-1.9 m) put the doctor's head 27 deg off-axis vs a 17.9 deg half-fov - the head was
        // ABOVE the top edge for the whole shot (verified: draft9 f1200 mean luma 78, zero light
        // blobs above the caption band = a headless 'doctor MCU', fix-pass-2 section-2 class).
        // draft10 finding: even with the head-angle fixed the doctor was STILL invisible -
        // the old act stood him at (17.4,0,-10.2), which is INSIDE the crib (CRIB 17.2 +/-0.625,
        // rails 0.95 m): the crib mesh occluded him from every angle (draft10 f1200: top-region
        // p99 luma 114, zero light blobs = nothing but the doctor-shaped hole). Doctor beside
        // the crib at (18.5,0,-10.8) ever since.
        // round 10 RE-STAGING (draft16: old 42-16k zoom-IN cancelled the dolly-in - net scale
        // 1.05x, s37-41 YDIF 4.48-6.25 - and the head grew to 1470 px: 40 SAFE + 79 GLYPH
        // violations, worst x0 -242 at f1237). New: LONG dolly 5.68 -> 2.80 m (x2.03) with fov
        // FLAT at 38 - draft17 proved the +6k zoom-OUT eats the dolly's pixel change (s37-40
        // 5.3-5.9 with it). TRUE head r 0.2786: end rp_1080 354, box y 271-1079 at cy 675
        // (head 1.272 aims 285 px above centre over tgt y 1.00), T margin 58 px at hand 0.6
        // (swing 37 px), G margin 166 px, x 149-931. whip frac 0.05 (dist 2.80 m: safe).
        // round 13 OCCLUSION FIX (V8 f1108-1141 flat-face): the round-11/12 start (13.9,1.7,-7.5)
        // is OUTSIDE the nursery (west wall x 14.1, south wall z -8.0) - the sight line crossed
        // the south-wall slab at (14.6,1.64,-8.0) and the shot opened on the wall's back face for
        // 34 frames (head box mean 24/std 2.7; camera crosses z=-8.0 at k=0.278 -> f1143, matching
        // the measured pop at f1142; r10hist showed the doctor because its start (14.6,-8.0) was
        // already inside). New start INSIDE the room with drift-safe cushions: min x 14.32 vs wall
        // 14.225, min z -8.56 vs wall -8.125; sight line clears the crib top by >=0.22 m at drift
        // extremes; start head box y 618-968 x 365-715 (T +388, G +277). End framing UNCHANGED
        // (verified margins T+58/G+166 at hand 0.6); drift 1.4 -> 1.2 for the x cushion.
        const r = reframe(drift(V(14.5, 1.8, -8.4).lerp(V(16.0, 1.45, -9.3), k), t, 1.2), V(18.5, 1.0, -10.8), 38, wk, 0.05);
        return { pos: r.pos, tgt: r.tgt, fov: r.fov };
      },
      act: (t, f) => f.put('doctor', V(18.5, 0, -10.8), {
        face: t >= at('anyway') ? 'smirk' : 'worried', arms: 'hips', turn: 0.8, look: 0.4, blink: blink(t),
      }),
    },
    {
      // 10d NAPOLEON (V6): "Even Napoleon's bedroom walls glowed green." - ECU of the glowing
      // green paper (the hook's ECU framing, now lateral), whip-in on 'glowed'. No character.
      id: 'napoleon',
      a: W.nap, b: W.papers, look: LOOKS.lamp,
      hand: 0.9, aperture: 1.8, // round 2 motion: the s39.0/40.5 dead windows were THIS shot
      cam: (t) => {
        const k = remap(t, W.nap, W.papers); // linear camera velocity
        // round 9: the 'glowed' whip (pos.lerp toward tgt, frac 0.25) pushed the camera to
        // 0.48 m from the wall - the drift (amplitude 0.117 m) then exceeded the 0.11 m view
        // width and the framing wandered off the paper edge (measured: post-whip frames
        // green_frac 0.98 -> 0.20-0.47). Whip removed; travel+zoom carry the motion.
        return { pos: drift(V(0.75, 1.55, -7.15).lerp(V(1.65, 1.42, -7.8), k), t, 1.2), tgt: V(1.15, 1.45, -8.23), fov: 35 - 14 * k }; // round 12 (s41-42 = 8.9): fov -14k, drift 1.2 - no head in this shot; NO pos.lerp toward tgt (round-9 lesson)
      },
    },
    {
      // 10e PAPERS (V6): "Then the painters started dying, and the papers finally named the
      // poison." - crane down on the dark bedroom, mother + doctor as silhouettes, whip on 'poison'.
      id: 'papers',
      a: W.papers, b: W.fashion, look: LOOKS.dark,
      hand: 0.9, aperture: 2.2,
      cam: (t) => {
        const k = remap(t, W.papers, W.fashion); // linear camera velocity
        // draft8/segpapers scans: a crane whose end path nears the actors inflates their head
        // boxes past the caption band (the reframe whip lerps pos toward a tgt 0.4 m from the
        // mother). Rebuilt on the VALIDATED stamp-shot staging (doctor at 2.5 m, in-scan clean)
        // with a zoom punch on 'poison' (scale change, no translation toward the cast).
        const wk = smoothstep(at('poison'), at('poison') + 0.3, t);
        // round 2 motion: fov REVERTED to the validated -3k-3wk (draft9 scan: -5k-4wk grew the
        // doctor's head box past the right safe line, x1 994-1016 vs 993.6, f1449-1457)
        return { pos: drift(V(18.35, 1.62, -8.05).lerp(V(17.95, 1.52, -8.45), k), t), tgt: V(16.4, 1.12, -10.35), fov: 44 - 3 * k - 2 * wk }; // round 9: wk zoom -3 -> -2 (draft15 glyph-top y1 1246.9-1252.1 vs 1245 on f1455-1457, all post-whip)
      },
      act: (t, f) => {
        breathe(f, t);
        // mother dropped: at any staging that keeps the doctor's head in safe she lands
        // half off-frame (segp2 scan, x0 -68) - the doctor alone reads cleaner.
        f.put('doctor', V(16.5, 0, -10.3), { face: 'worried', arms: 'down', turn: 0.4, look: 0.35, blink: blink(t) });
      },
    },
    {
      // 10f FASHION (V6): "But the fashion stayed green... museums still test the walls today."
      // - pull back off the hook's ECU framing, whip on 'today'. No character.
      id: 'fashion',
      a: W.fashion, b: W.payoff, look: LOOKS.lamp,
      hand: 0.9, aperture: 1.8, // round 2 motion
      cam: (t) => {
        const k = remap(t, W.fashion, W.payoff); // linear camera velocity
        const wk = smoothstep(at('today'), at('today') + 0.25, t);
        const r = reframe(drift(V(1.15, 1.5, -7.5).lerp(V(2.05, 1.7, -6.1), k), t, 1.6), V(1.15, 1.4, -8.23), 34 + 20 * k, wk, 0.18); // round 12 (s49-52 = 8.0-8.7): zoom-out 20k, drift 1.6 - no heads in this shot
        return { pos: r.pos, tgt: r.tgt, fov: r.fov };
      },
    },
    {
      // 11 PAYOFF setup - the cat is FINE, grooming on the crib rail (running-gag payoff)
      id: 'payoff',
      a: W.payoff, b: W.stamp, look: LOOKS.lamp,
      hand: 0.6, aperture: 2.4,
      cam: (t) => {
        const k = remap(t, W.payoff, W.stamp); // linear camera velocity
        // V5: whip-in on "Perfectly fine" (t=38-40s windows measured 4.0-5.4 draft)
        const wk = smoothstep(at('Perfectly'), at('Perfectly') + 0.25, t);
        // round 2 motion: travel x1.6 (fov zoom-in kept at -8k: stamp beat has tight top margins)
        const r = reframe(drift(V(15.6, 1.42, -8.45).lerp(V(16.85, 1.18, -9.5), k), t, 1.8), V(17.6, 0.75, -9.9), 44 - 16 * k, wk, 0.22); // round 12 (s56 = 6.6): fov -16k, drift 1.8 - the doctor's head centre stays off-frame (draft17/18 manifests: 0 heads logged)
        return { pos: r.pos, tgt: r.tgt, fov: r.fov }; // FIX PASS 2 #3 (motion boost)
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
      hand: 0.35, aperture: 1.6, // round 10: swing budget shrunk to fit the TRUE head size (see below)
      cam: (t) => {
        const kick = Math.max(0, 1 - (t - (W.card - 0.12)) / 0.1);
        const shake = kick > 0 ? V(noise1(t * 60, 35) * 0.025 * kick, noise1(t * 55, 36) * 0.02 * kick, 0) : V(0, 0, 0);
        const k = easeOutCubic(remap(t, W.stamp, W.stamp + 0.5));
        const k2 = remap(t, W.stamp + 0.5, W.card); // linear camera velocity
        // round 10 ROOT CAUSE (changes rounds 3-9): Actor world height is NOT spec.height -
        // cast.ts scales it by H/(FEET-(HEAD_Y-HEAD_R)) = 1024/832 = 1.2308. The doctor is
        // 1.908 u tall: head centre y 1.272 (not 1.033), r 0.2786 (not 0.226). Every previous
        // staging was computed against a head 23% too small - that is why the MCU kept
        // "mysteriously" re-crossing the lines. Verified against r10hist/r10stamp manifests:
        // rig cy 546-547 matches the 1.272 model to 1 px (the 1.033 model was off by 260 px).
        // Staging with the TRUE head (rp_1080 = 345 at end): end dolly (18.45,1.5,-9.3) =
        // 2.38 m + fov 46-5k2 (end 41) -> head 690 px; tgt y 1.10 centres the head between
        // the top line and the glyph line (cy 771): worst case y0 365 / y1 1177 (68 px glyph
        // margin), x 119-961 (33 px margins) with swing 47 px (hand 0.35) + kick 29/23 px.
        return { pos: drift(V(18.1, 1.5, -8.3).lerp(V(18.45, 1.5, -9.3), k), t).add(shake), tgt: V(16.5, 1.10, -10.3), fov: 46 - 5 * k2 };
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
      hand: 0.9,
      cam: (t) => {
        const k = remap(t, W.card, W.end - 0.16); // linear camera velocity
        // round 2 motion: travel x1.7 (fov frozen: doctor head grows on zoom-in)
        // round 12 (s60 = 6.75): drift 1.8 + hand 0.9 - fov untouched (zoom-in could pull
        // the off-frame doctor head centre back inside the QA gate)
        return { pos: drift(V(17.6, 1.48, -7.6).lerp(V(16.45, 1.2, -8.85), k), t, 1.8), tgt: V(17.3, 1.0, -9.9), fov: 44 - 10 * k }; // round 5: travel x2, zoom -10k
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

  private setLook(look: Look, cam: Cam, t: number) {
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
    // FIX PASS 2 #3: practical-light flicker (deterministic noise) - refs' lamp/night scenes
    // are never statically lit; also feeds the motion/cadence gates frame-wide.
    const flick = 1 + 0.22 * noise1(t * 6.7, 91); // V5: 0.08 measured +0.25 YDIF only; 0.22 is still a candle-grade flicker
    this.world.lamp.intensity = 30 * look.lamp * flick;
    this.world.lamp2.intensity = 7 * look.lamp * (1 + 0.22 * noise1(t * 7.3, 92));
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
    this.setLook(p.look, cam, t);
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

  /** FIX PASS 2 QA: the rig head boxes for the frame just drawn (frame() leaves the camera on
   *  the last subframe's shot — accurate to within one subframe of handheld drift). */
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

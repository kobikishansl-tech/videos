// The Green Room's world: an 1862 London row-house - a street facade, a parlour, a hallway,
// and a nursery, all in the original film palette (target_spec: warm copper + restrained
// Scheele-green). Everything procedural (kit paint.ts / canvasTexture), no external assets.
// Layout (metres, y up):
//   street:   road along x, facade at z -2 (faces +z)
//   parlour:  x -4..4,  z -14..-8   (doorway east -> hall)
//   hallway:  x 4..14,  z -12..-10.4
//   nursery:  x 14..20, z -13..-8   (doorway west from hall)
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(23);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- named spots
export const STREET_CAM = V(0, 1.9, 7.5);      // street wide reference
export const FACADE_DOOR = V(0, 0, -2);        // front door
export const PARLOUR = V(0, 0, -11);           // parlour centre
export const WALL_GAG1 = V(1.2, 0, -8.15);     // cat lick spot 1 (parlour south wall, inside)
export const HALL_MID = V(9, 0, -11.2);
export const NURSERY_DOOR = V(14, 0, -11.2);
export const CRIB = V(17.2, 0, -10.2);         // the crib (camera + POV reference)
export const WALL_GAG2 = V(19.6, 0, -10.0);    // cat lick spot 2 (nursery east wall)
export const LAB_TABLE = V(-2.6, 0, -13.2);    // doctor's sample table (parlour NW)

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z);
}

// ---------------------------------------------------------------- textures
/** THE HERO PROP: Scheele-green wallpaper - a diamond lattice with a small motif. */
export function wallpaperTex() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#5b7d51';
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#7fa86c'; // +contrast so the lattice survives the warm lamp grade
    c.lineWidth = 7;
    for (let x = -64; x < 576; x += 128) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 256, 256); c.lineTo(x, 512); c.stroke();
      c.beginPath(); c.moveTo(x + 256, 0); c.lineTo(x, 256); c.lineTo(x + 256, 512); c.stroke();
    }
    const r = rng(4);
    for (let x = 64; x < 512; x += 128) {
      for (let y = 64; y < 512; y += 128) {
        c.fillStyle = '#88aa73';
        c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#33502e';
        c.beginPath(); c.arc(x + 3, y + 3, 6, 0, Math.PI * 2); c.fill();
      }
    }
    for (let i = 0; i < 5; i++) { // damp stains near the skirting
      c.fillStyle = 'rgba(30,34,24,0.16)';
      const x = r() * 512, y = 380 + r() * 120;
      c.beginPath(); c.ellipse(x, y, 20 + r() * 40, 12 + r() * 26, 0, 0, Math.PI * 2); c.fill();
    }
  }, [9, 6]); // FIX PASS 2 #3/#10: the motif was ~0.67 m per diamond - the hook ECU framed LESS
  // than one repeat and read as a flat green field. At 3x density (~0.22 m) the lattice reads in
  // close-up, and every wall shot gains the fine edges the refs' motion comes from.
}
/** damp variant for the nursery wall (grimmer) */
function wallpaperDampTex() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#4a6642';
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#5f8053';
    c.lineWidth = 6;
    for (let x = -64; x < 576; x += 128) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 256, 256); c.lineTo(x, 512); c.stroke();
      c.beginPath(); c.moveTo(x + 256, 0); c.lineTo(x, 256); c.lineTo(x + 256, 512); c.stroke();
    }
    const r = rng(9);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = 'rgba(24,28,18,0.20)';
      c.beginPath(); c.ellipse(r() * 512, 300 + r() * 200, 24 + r() * 60, 16 + r() * 40, 0, 0, Math.PI * 2); c.fill();
    }
  }, [9, 6]); // same 3x density as the hero wallpaper
}
function pictureTex(seed: number) {
  return canvasTexture(128, 160, (c) => {
    c.fillStyle = '#5a4a34'; c.fillRect(0, 0, 128, 160);
    c.fillStyle = '#c9bd9a'; c.fillRect(10, 10, 108, 140);
    const r = rng(seed);
    c.fillStyle = '#4a5a48';
    c.beginPath(); c.ellipse(64, 90, 30 + r() * 12, 40 + r() * 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2c352c';
    c.beginPath(); c.arc(64 + (r() - 0.5) * 20, 60, 10, 0, Math.PI * 2); c.fill();
  });
}

export interface World {
  lamp: THREE.PointLight;          // the parlour gaslight (look.lamp drives intensity)
  lamp2: THREE.PointLight;         // nursery lamp
  windowGlow: THREE.MeshStandardMaterial[]; // emissive window panes (day/night swap via look)
  cat: CatRig;
  cribBaby: THREE.Group;
  hands: THREE.Group;              // the POV hands (hidden unless a shot poses them)
}

export interface CatRig {
  root: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
}

function makeCat(): CatRig {
  const root = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: '#5c4f3e', roughness: 0.9 }); // warm tabby - near-black vanished in the lamp scenes
  const white = new THREE.MeshStandardMaterial({ color: '#d8d4c8', roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 6, 12), fur);
  body.rotation.z = Math.PI / 2; body.position.set(0, 0.17, 0);
  body.castShadow = true; root.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), white);
  chest.position.set(0, 0.15, 0.07); root.add(chest);
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), fur);
  skull.castShadow = true; head.add(skull);
  const earG = new THREE.ConeGeometry(0.035, 0.07, 6);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earG, fur);
    ear.position.set(0.055 * s, 0.085, 0); ear.rotation.z = -0.25 * s;
    head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), new THREE.MeshStandardMaterial({ color: '#b0787f' }));
  nose.position.set(0, 0.0, 0.095); head.add(nose);
  head.position.set(0.24, 0.28, 0);
  root.add(head);
  const tail = new THREE.Group();
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.26, 4, 8), fur);
  t1.rotation.z = Math.PI / 2 + 0.5; t1.position.set(-0.16, 0.06, 0);
  tail.add(t1); tail.position.set(-0.22, 0.2, 0);
  root.add(tail);
  return { root, head, tail };
}

function makeHands(): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#e8c8a8', roughness: 0.85 });
  const sleeve = new THREE.MeshStandardMaterial({ color: '#3a3f4a', roughness: 0.9 });
  for (const s of [-1, 1]) {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), skin);
    palm.scale.set(1, 0.6, 1.15);
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.07, 3, 6), skin);
      f.position.set(-0.045 + i * 0.03, 0.01, 0.075);
      f.rotation.x = 1.2;
      hand.add(f);
    }
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), sleeve);
    arm.rotation.x = Math.PI / 2 - 0.5;
    arm.position.set(0, -0.08, -0.2);
    hand.add(arm);
    hand.position.set(0.24 * s, -0.42, 0.1);
    hand.rotation.y = -0.15 * s;
    g.add(hand);
  }
  return g;
}

export function buildWorld(s: THREE.Scene): World {
  const root = new THREE.Group();
  s.add(root);

  const wall = new THREE.MeshStandardMaterial({ map: wallpaperTex(), roughness: 0.95 });
  const wallDamp = new THREE.MeshStandardMaterial({ map: wallpaperDampTex(), roughness: 0.95 });
  const plaster = paint('plaster', { base: '#d8cdb2', seed: 13 });
  const wood = paint('wood', { base: '#8a6a44', seed: 12 });
  const brick = paint('brick', { base: '#7a5138', seed: 14 });
  const stone = paint('stone', { base: '#8f8a7c', seed: 15 });
  const road = paint('slabs', { base: '#585a5c', seed: 16 });

  // ------------------------------------------------ street (exterior)
  const street = new THREE.Group();
  root.add(street);
  const roadG = new THREE.PlaneGeometry(60, 14);
  planeUVs(roadG, 60, 14);
  const roadM = mesh(roadG, road, street, 0, 0, 9, false);
  roadM.rotation.x = -Math.PI / 2;
  const walkG = new THREE.PlaneGeometry(60, 2.2);
  planeUVs(walkG, 60, 2.2);
  const walk = mesh(walkG, stone, street, 0, 0.06, 1.2, false);
  walk.rotation.x = -Math.PI / 2;
  // row-house facade: three bays, tall windows, a door
  box(22, 7.5, 1.2, brick, street, 0, 3.75, -2.6);
  for (const bx of [-6, 0, 6]) {
    box(5.4, 1.0, 1.5, stone, street, bx, 7.2, -2.55); // cornice
    box(1.6, 2.6, 0.2, wood, street, bx - 1.7, 1.9, -1.95); // window (lower)
    box(1.6, 2.6, 0.2, wood, street, bx + 1.7, 1.9, -1.95);
    box(1.6, 2.2, 0.2, wood, street, bx, 5.4, -1.95); // window (upper)
  }
  box(1.5, 2.6, 0.25, wood, street, 2.6, 1.3, -1.9); // the front door (right bay)
  const lamppost = new THREE.Group();
  box(0.12, 4.2, 0.12, new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.8 }), lamppost, 8, 2.1, 2.5);
  const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffdf9a', emissive: '#ffca66', emissiveIntensity: 1.6 }));
  lampHead.position.set(8, 4.3, 2.5); lamppost.add(lampHead);
  street.add(lamppost);

  // ------------------------------------------------ parlour
  const parlour = new THREE.Group();
  root.add(parlour);
  const flG = new THREE.PlaneGeometry(8, 6);
  planeUVs(flG, 8, 6);
  const fl = mesh(flG, wood, parlour, 0, 0.01, -11, false);
  fl.rotation.x = -Math.PI / 2;
  // north wall (z -14) with fireplace, south wall (z -8) with the green feature wall + window
  box(8, 3.2, 0.25, plaster, parlour, 0, 1.6, -14.1);
  box(2.2, 1.4, 0.5, stone, parlour, 0, 0.7, -13.85); // fireplace
  box(2.6, 0.18, 0.7, wood, parlour, 0, 1.5, -13.8);  // mantle
  box(1.4, 0.9, 0.1, new THREE.MeshStandardMaterial({ color: '#0e0d0c' }), parlour, 0, 0.62, -13.7);
  box(8, 3.2, 0.25, wall, parlour, 0, 1.6, -8.1);     // THE green wall
  box(3.0, 0.25, 6, wall, parlour, -4.1, 1.6, -11);   // west wall
  // east wall with doorway gap (z -11.5..-10.4)
  box(0.25, 3.2, 2.4, wall, parlour, 4.1, 1.6, -12.8);
  box(0.25, 3.2, 2.3, wall, parlour, 4.1, 1.6, -9.2);
  box(0.25, 1.1, 1.1, wall, parlour, 4.1, 2.65, -10.95); // door lintel
  // skirting + picture rail (the era's decor rhythm)
  box(7.9, 0.22, 0.06, wood, parlour, 0, 0.11, -7.95);
  box(7.9, 0.1, 0.06, wood, parlour, 0, 2.3, -7.95);
  // ceiling (no shadow cast - the sun key stays stylized)
  const clG = new THREE.PlaneGeometry(8, 6);
  planeUVs(clG, 8, 6);
  const cl = mesh(clG, plaster, parlour, 0, 3.2, -11, false);
  cl.rotation.x = Math.PI / 2;
  // window on the south wall (west side), emissive pane
  box(1.5, 1.9, 0.15, wood, parlour, -2.2, 1.75, -8.2);
  const paneMat = new THREE.MeshStandardMaterial({ color: '#cfe0e6', emissive: '#d8e6ea', emissiveIntensity: 1.1 });
  mesh(new THREE.PlaneGeometry(1.2, 1.55), paneMat, parlour, -2.2, 1.75, -8.1, false);
  // furniture: two armchairs, small table, rug, dress form w/ green dress, picture
  for (const [cx, cz, rot] of [[-1.4, -9.6, 0.4], [1.8, -12.6, -2.6]] as [number, number, number][]) {
    const ch = new THREE.Group();
    box(0.85, 0.5, 0.8, new THREE.MeshStandardMaterial({ color: '#6a4a30', roughness: 0.9 }), ch, 0, 0.35, 0);
    box(0.85, 0.8, 0.22, new THREE.MeshStandardMaterial({ color: '#6a4a30', roughness: 0.9 }), ch, 0, 0.85, -0.3);
    for (const [lx, lz] of [[-0.36, -0.32], [0.36, -0.32], [-0.36, 0.32], [0.36, 0.32]] as [number, number][])
      box(0.09, 0.32, 0.09, wood, ch, lx, 0.16, lz);
    ch.position.set(cx, 0, cz); ch.rotation.y = rot;
    parlour.add(ch);
  }
  const rugG = new THREE.PlaneGeometry(3.4, 2.2);
  planeUVs(rugG, 3.4, 2.2);
  const rug = mesh(rugG, new THREE.MeshStandardMaterial({ color: '#7a4438', roughness: 1 }), parlour, 0.4, 0.02, -11, false);
  rug.rotation.x = -Math.PI / 2;
  // dress form with the arsenic-green dress (the fashion beat)
  const form = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 8), wood);
  pole.position.y = 0.65; form.add(pole);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 14), new THREE.MeshStandardMaterial({ color: '#5d8f52', roughness: 0.9 }));
  skirt.position.y = 0.95; skirt.castShadow = true; form.add(skirt);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), new THREE.MeshStandardMaterial({ color: '#5d8f52', roughness: 0.9 }));
  torso.position.y = 1.68; form.add(torso);
  form.position.set(2.8, 0, -13.0);
  parlour.add(form);
  // lab table (the doctor's samples)
  const lab = new THREE.Group();
  box(1.6, 0.08, 0.8, wood, lab, 0, 0.95, 0);
  for (const [lx, lz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]] as [number, number][])
    box(0.08, 0.95, 0.08, wood, lab, lx, 0.475, lz);
  const bottleG = new THREE.CylinderGeometry(0.06, 0.075, 0.22, 10);
  for (const [bx, col] of [[-0.45, '#5d8f52'], [-0.15, '#b8ad8a'], [0.2, '#3f5a8a']] as [number, string][]) {
    const b = new THREE.Mesh(bottleG, new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
    b.position.set(bx, 1.1, 0); b.castShadow = true; lab.add(b);
  }
  lab.position.set(LAB_TABLE.x, 0, LAB_TABLE.z);
  parlour.add(lab);
  // parlour gaslight
  const lamp = new THREE.PointLight('#ffc97a', 0, 14, 2);
  lamp.position.set(0.5, 2.6, -11);
  parlour.add(lamp);

  // ------------------------------------------------ hallway
  const hall = new THREE.Group();
  root.add(hall);
  const hflG = new THREE.PlaneGeometry(10, 1.6);
  planeUVs(hflG, 10, 1.6);
  const hfl = mesh(hflG, wood, hall, 9, 0.01, -11.2, false);
  hfl.rotation.x = -Math.PI / 2;
  box(10, 2.6, 0.25, wallDamp, hall, 9, 1.3, -12.2); // north wall
  box(10, 2.6, 0.25, wall, hall, 9, 1.3, -10.2);     // south wall (doorway at nursery end)
  // the west end stays open: the doorway gap in the parlour's east wall IS the hall entrance
  box(0.25, 0.5, 1.8, plaster, hall, 4.1, 2.85, -11.2); // door head only
  // east end with doorway to the nursery (gap z -11.6..-10.6)
  box(0.25, 2.6, 0.6, plaster, hall, 14.1, 1.3, -11.9);
  box(0.25, 2.6, 0.6, plaster, hall, 14.1, 1.3, -10.5);
  box(0.25, 0.6, 1.0, plaster, hall, 14.1, 2.8, -11.2);
  const hclG = new THREE.PlaneGeometry(10, 1.6);
  planeUVs(hclG, 10, 1.6);
  const hcl = mesh(hclG, plaster, hall, 9, 2.6, -11.2, false);
  hcl.rotation.x = Math.PI / 2;
  // pictures along the hall + a runner
  for (const px of [6.2, 8.0, 9.8, 11.6]) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), new THREE.MeshStandardMaterial({ map: pictureTex(Math.floor(px * 7)), roughness: 0.9 }));
    pic.position.set(px, 1.6, -12.05);
    pic.rotation.y = 0;
    hall.add(pic);
  }
  const runG = new THREE.PlaneGeometry(9, 0.8);
  planeUVs(runG, 9, 0.8);
  const runner = mesh(runG, new THREE.MeshStandardMaterial({ color: '#6a3a34', roughness: 1 }), hall, 9, 0.02, -11.2, false);
  runner.rotation.x = -Math.PI / 2;

  // ------------------------------------------------ nursery
  const nursery = new THREE.Group();
  root.add(nursery);
  const nflG = new THREE.PlaneGeometry(6, 5);
  planeUVs(nflG, 6, 5);
  const nfl = mesh(nflG, wood, nursery, 17, 0.01, -10.5, false);
  nfl.rotation.x = -Math.PI / 2;
  box(6, 3.0, 0.25, wallDamp, nursery, 17, 1.5, -13.1);  // north wall (window)
  box(0.25, 3.0, 5, wallDamp, nursery, 14.1, 1.5, -10.5); // west wall
  box(6, 3.0, 0.25, wallDamp, nursery, 17, 1.5, -8.0);   // south wall
  box(0.25, 3.0, 5, wallDamp, nursery, 19.9, 1.5, -10.5); // east wall (the damp corner: WALL_GAG2)
  const nclG = new THREE.PlaneGeometry(6, 5);
  planeUVs(nclG, 6, 5);
  const ncl = mesh(nclG, plaster, nursery, 17, 3.0, -10.5, false);
  ncl.rotation.x = Math.PI / 2;
  // window (north), moonlit
  box(1.4, 1.8, 0.15, wood, nursery, 15.6, 1.7, -12.95);
  const pane2 = new THREE.MeshStandardMaterial({ color: '#9ab4cc', emissive: '#a8c0d8', emissiveIntensity: 0.9 });
  mesh(new THREE.PlaneGeometry(1.1, 1.45), pane2, nursery, 15.6, 1.7, -12.85, false);
  // the crib
  const crib = new THREE.Group();
  for (const [lx, lz] of [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.35], [0.55, 0.35]] as [number, number][])
    box(0.07, 0.95, 0.07, wood, crib, lx, 0.475, lz);
  box(1.25, 0.09, 0.8, wood, crib, 0, 0.5, 0);
  for (let i = -5; i <= 5; i++) box(0.03, 0.55, 0.03, wood, crib, i * 0.11, 0.82, -0.36);
  for (let i = -5; i <= 5; i++) box(0.03, 0.55, 0.03, wood, crib, i * 0.11, 0.82, 0.36);
  box(1.25, 0.06, 0.7, new THREE.MeshStandardMaterial({ color: '#c9bd9a', roughness: 1 }), crib, 0, 0.57, 0);
  // the baby: a bundle with a cap
  const baby = new THREE.Group();
  const blanket = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 6, 10), new THREE.MeshStandardMaterial({ color: '#d8cba8', roughness: 1 }));
  blanket.rotation.z = Math.PI / 2; blanket.position.y = 0.13; blanket.castShadow = true; baby.add(blanket);
  const bface = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({ color: '#f0d4b8', roughness: 0.85 }));
  bface.position.set(0.18, 0.17, 0); baby.add(bface);
  baby.position.set(0, 0.6, 0);
  crib.add(baby);
  crib.position.set(CRIB.x, 0, CRIB.z);
  crib.rotation.y = 0.2;
  nursery.add(crib);
  // nursery lamp
  const lamp2 = new THREE.PointLight('#ffc07a', 0, 10, 2);
  lamp2.position.set(18.2, 2.5, -10.5);
  nursery.add(lamp2);

  // ------------------------------------------------ the cat (a rig, placed by shots)
  const cat = makeCat();
  root.add(cat.root);

  const hands = makeHands();
  hands.visible = false;
  root.add(hands);

  return { lamp, lamp2, windowGlow: [paneMat, pane2], cat, cribBaby: baby, hands };
}

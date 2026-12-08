// The founders set: four zones along -x, fog-hidden from each other, one world (mill's pattern):
// BOARD (x 0) the teardown wall: dark brick, three pinned letters, a receipts board, one amber cone lamp;
// STREET (x -70) a bank tower beside June's small bakery corner (awning, amber window, chalkboard);
// GARAGE (x -140) Marcus's workbench: three prototype boxes, a note wall, one warm desk lamp;
// CLASS (x -210) Priya's little classroom: a glowing screen, four desks.
// Units are metres, y up. Spots the shots aim at are exported below.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(77);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- spots
export const BOARD = V(0, 0, 0);            // the receipts wall's centre
export const LETTERS = [V(-1.5, 1.75, 0.02), V(0, 1.75, 0.02), V(1.5, 1.75, 0.02)] as const;
export const RECEIPTS = V(0, 0.95, 0.02);   // the receipts board's centre
export const LAMP = V(0, 2.9, 1.15);        // the amber cone lamp over the board
export const BANK_DOOR = V(-63.4, 0, 2.4);  // June at the bank's doors
export const CORNER = V(-75.4, 0, 5.6);     // the pavement under the bakery awning (v2: was inside the shop box)
export const CHALK = V(-72.5, 1.45, 5.35);  // the "40 THIS WEEK" chalkboard, shopfront (wall behind it)
export const BENCH = V(-140, 0, 0.8);       // Marcus at the workbench
export const GADGET = V(-140, 1.06, 0.55);  // the working prototype on the bench
export const NOTES = V(-142.2, 1.7, -0.8);  // the sticky-note wall
export const CLASS_DOOR = V(-206.2, 0, 3.0);
export const SCREEN = V(-210, 1.9, -1.6);   // the classroom screen's centre
export const DESKS = V(-210, 0, 1.2);       // the desk rows' front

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

// ---------------------------------------------------------------- painted things
/** A pinned resignation letter: paper, a header line, ruled writing, a big signature. */
function letterTex(n: number) {
  return canvasTexture(220, 300, (c) => {
    c.fillStyle = '#e9e2d2';
    c.fillRect(0, 0, 220, 300);
    c.fillStyle = '#c9c0aa';
    c.fillRect(0, 0, 220, 8);
    c.fillStyle = '#2a2a34';
    c.font = 'bold 30px sans-serif';
    c.fillText(['BANK', 'TECH', 'CLINIC'][n], 16, 44);
    c.strokeStyle = 'rgba(40,40,60,0.55)';
    c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(16, 78 + i * 26);
      c.lineTo(16 + [170, 150, 180, 120, 165, 140, 90][(i + n) % 7], 78 + i * 26);
      c.stroke();
    }
    c.strokeStyle = '#20202c';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(30, 268 - n * 8);
    c.bezierCurveTo(70, 250 - n * 10, 120, 282 - n * 8, 180, 262 - n * 8);
    c.stroke();
  });
}
/** The receipts board: a dark panel whose lines stamp on in the payoff (emissive map swapped by the film). */
function receiptsTex(on: boolean) {
  return canvasTexture(560, 220, (c) => {
    c.fillStyle = '#121627';
    c.fillRect(0, 0, 560, 220);
    c.strokeStyle = on ? '#ffc27a' : '#232a44';
    c.lineWidth = 3;
    c.strokeRect(8, 8, 544, 204);
    c.fillStyle = on ? '#ffd9a0' : '#2c3352';
    c.font = 'bold 34px monospace';
    const rows: [string, number][] = [['214 DAYS NO PAY', 48], ['9 PROTOTYPES DEAD', 98], ['3 USERS, ALL COUSINS', 148], ['1 PLAN THAT HELD', 190]];
    for (const [t, y] of rows) c.fillText(t, 24, y);
  });
}
/** The bakery's chalkboard. */
function chalkTex() {
  return canvasTexture(300, 220, (c) => {
    c.fillStyle = '#1a2028';
    c.fillRect(0, 0, 300, 220);
    c.strokeStyle = '#8a6a44';
    c.lineWidth = 10;
    c.strokeRect(5, 5, 290, 210);
    c.fillStyle = '#f2e8d4';
    c.font = 'bold 92px sans-serif';
    c.fillText('40', 84, 96);
    c.font = 'bold 40px sans-serif';
    c.fillText('THIS WEEK', 52, 158);
  });
}
/** The garage's sticky-note wall. */
function notesTex() {
  return canvasTexture(512, 320, (c) => {
    c.fillStyle = '#4a4438';
    c.fillRect(0, 0, 512, 320);
    const cols = ['#f2c94c', '#f2994a', '#e2e8f0', '#f2c94c'];
    for (let i = 0; i < 26; i++) {
      const x = 14 + (i % 7) * 70 + R() * 8;
      const y = 14 + Math.floor(i / 7) * 72 + R() * 8;
      c.fillStyle = cols[i % 4];
      c.fillRect(x, y, 56, 58);
      c.strokeStyle = 'rgba(40,40,50,0.5)';
      c.lineWidth = 2;
      for (let l = 0; l < 3; l++) {
        c.beginPath();
        c.moveTo(x + 8, y + 16 + l * 14);
        c.lineTo(x + 40 + R() * 8, y + 16 + l * 14);
        c.stroke();
      }
    }
  });
}
/** The classroom screen: a lesson slide (bright when on). */
function screenTex(on: boolean) {
  return canvasTexture(512, 288, (c) => {
    c.fillStyle = on ? '#f4ead2' : '#1a2030';
    c.fillRect(0, 0, 512, 288);
    if (on) {
      c.fillStyle = '#b3552e';
      c.fillRect(0, 0, 512, 54);
      c.fillStyle = '#fff6e4';
      c.font = 'bold 34px sans-serif';
      c.fillText('LESSON 1 — ALGEBRA', 24, 38);
      c.fillStyle = '#20283c';
      c.font = '52px serif';
      c.fillText('x + 14 = 31', 150, 150);
      c.fillStyle = '#6a7458';
      c.fillRect(150, 190, 212, 12);
      c.fillStyle = '#20283c';
      c.font = 'bold 40px sans-serif';
      c.fillText('x = 17', 190, 250);
    } else {
      c.fillStyle = '#2c3352';
      c.font = 'bold 30px monospace';
      c.fillText('— no signal —', 150, 150);
    }
  });
}

export interface World {
  /** practicals, scaled by Look.lamp: the board lamp, the bakery window, the garage lamp, the screen glow */
  boardLamp: THREE.PointLight;
  boardCone: THREE.MeshStandardMaterial;
  letterPapers: THREE.MeshStandardMaterial[];
  bakeryWindow: THREE.MeshStandardMaterial;
  garageLamp: THREE.PointLight;
  screenGlow: THREE.PointLight;
  screenMat: THREE.MeshStandardMaterial;
  receipts: THREE.MeshStandardMaterial;
  receiptsBoard: THREE.Mesh;
  garageDoor: THREE.Mesh;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const nightBrick = paint('brick', { base: '#20263e', seed: 21, grime: 0.45 });
  const plaster = paint('plaster', { base: '#d8c9a8', seed: 22, grime: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: '#26324e', roughness: 0.15, metalness: 0.7 });
  const wood = paint('wood', { base: '#6a4a30', seed: 23, grime: 0.15 });
  const stone = paint('stone', { base: '#4a4a56', seed: 24, grime: 0.3 });
  const ground = paint('cobbles', { seed: 25, grime: 0.2, bump: 1.2 });

  // ground strips under each zone (single planes, no overlap)
  for (const [cx, w] of [[0, 26], [-70, 34], [-140, 30], [-210, 26]] as [number, number][]) {
    const g = new THREE.PlaneGeometry(w, 30);
    planeUVs(g, w, 30);
    g.rotateX(-Math.PI / 2);
    mesh(g, ground, root, cx, 0, 2, false);
  }

  // ---------------- BOARD zone: a dark brick wall facing +z, three letters, receipts board, cone lamp
  box(14, 6, 0.5, nightBrick, root, 0, 3, -0.3);
  const letterPapers: THREE.MeshStandardMaterial[] = [];
  LETTERS.forEach((p, i) => {
    const m = new THREE.MeshStandardMaterial({ map: letterTex(i), roughness: 0.9 });
    letterPapers.push(m);
    const g = new THREE.PlaneGeometry(1.15, 1.6);
    mesh(g, m, root, p.x, p.y, p.z, false);
  });
  const receipts = new THREE.MeshStandardMaterial({ map: receiptsTex(false), roughness: 0.8, emissive: new THREE.Color('#ffc27a'), emissiveMap: receiptsTex(false), emissiveIntensity: 0 });
  const receiptsBoard = mesh(new THREE.PlaneGeometry(4.6, 1.8), receipts, root, RECEIPTS.x, RECEIPTS.y, RECEIPTS.z, false);
  // the amber cone lamp + its light
  const coneG = new THREE.CylinderGeometry(0.06, 0.34, 0.42, 16, 1, true);
  const boardCone = new THREE.MeshStandardMaterial({ color: '#3a3a44', emissive: new THREE.Color('#ffb066'), emissiveIntensity: 0, side: THREE.DoubleSide });
  mesh(coneG, boardCone, root, LAMP.x, LAMP.y, LAMP.z, false);
  const boardLamp = new THREE.PointLight('#ffb066', 0, 9, 2);
  boardLamp.position.set(LAMP.x, LAMP.y - 0.2, LAMP.z);
  root.add(boardLamp);
  // two alley walls closing the frame's sides
  box(0.5, 5, 10, nightBrick, root, -7.2, 2.5, 3.2);
  box(0.5, 5, 10, nightBrick, root, 7.2, 2.5, 3.2);

  // ---------------- STREET zone (x -70): bank tower behind, bakery corner in front
  const S = -70;
  const tower = new THREE.Group();
  tower.position.set(S + 8.6, 0, -3.4);
  root.add(tower);
  box(9, 17, 9, glass, tower, 0, 8.5, 0);
  box(9.6, 0.7, 9.6, stone, tower, 0, 0.35, 0);
  for (let i = 0; i < 6; i++) box(9.2, 0.18, 9.2, stone, tower, 0, 3.4 + i * 2.4, 0);
  // bank doors
  box(2.6, 3.2, 0.4, new THREE.MeshStandardMaterial({ color: '#1a2238', roughness: 0.3, metalness: 0.5 }), tower, -4.6, 1.6, 4.62);
  // the bakery: small corner shop
  const shop = new THREE.Group();
  shop.position.set(S - 5.4, 0, 2.2);
  root.add(shop);
  box(7.6, 4.4, 5.4, plaster, shop, 0, 2.2, 0);
  box(8.2, 0.5, 6, paint('tiles', { base: '#8a4a3a', seed: 26, rotate: true }), shop, 0, 4.55, 0);
  const bakeryWindow = new THREE.MeshStandardMaterial({ color: '#3a2c1c', emissive: new THREE.Color('#ffbf78'), emissiveIntensity: 0, roughness: 0.4 });
  mesh(new THREE.PlaneGeometry(3.4, 1.9), bakeryWindow, shop, 1.2, 1.55, 2.72, false);
  // striped awning
  const awn = canvasTexture(256, 64, (c) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#b3552e' : '#f2e8d4'; c.fillRect(i * 32, 0, 32, 64); }
  });
  const awnG = new THREE.PlaneGeometry(4.6, 1.0);
  awnG.rotateX(-0.5);
  mesh(awnG, new THREE.MeshStandardMaterial({ map: awn, roughness: 0.8 }), shop, 1.2, 2.75, 3.4, false);
  // sign + chalkboard on a post in front of the shopfront (v2: the corner-post version never had the
  // wall behind it from any street angle - the sign read as floating in the sky)
  box(0.14, 2.6, 0.14, wood, shop, 2.9, 1.3, 2.9);
  mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshStandardMaterial({ map: chalkTex(), roughness: 0.9 }), shop, 2.9, 1.45, 3.05, false);
  const awnLight = new THREE.PointLight('#ffbf78', 0, 7, 2);
  awnLight.position.set(S - 4.2, 2.4, 5.5); // under the awning, on the pavement (v2: was inside the shop wall)
  root.add(awnLight);

  // ---------------- GARAGE zone (x -140): interior shell, workbench, prototypes, note wall, desk lamp
  const G = -140;
  box(11, 4.6, 8.5, paint('brick', { base: '#3a3630', seed: 27, grime: 0.5 }), root, G, 2.3, -3.2);
  const garageDoor = box(5.4, 3.4, 0.3, new THREE.MeshStandardMaterial({ color: '#54503e', roughness: 0.7, metalness: 0.3 }), root, G + 3.2, 1.7, 1.0);
  const bench = new THREE.Group();
  bench.position.set(G, 0, 0.8);
  root.add(bench);
  box(4.4, 0.16, 1.5, wood, bench, 0, 0.98, 0);
  box(0.24, 0.98, 1.3, wood, bench, -1.95, 0.49, 0);
  box(0.24, 0.98, 1.3, wood, bench, 1.95, 0.49, 0);
  // three prototype boxes (the failures) + the working one
  const protoM = ['#7a7a82', '#8a6a4a', '#6a7a8a'].map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.4 }));
  protoM.forEach((m, i) => box(0.55, 0.4, 0.4, m, bench, -1.3 + i * 0.75, 1.26, 0.1));
  const gadget = new THREE.MeshStandardMaterial({ color: '#3a3f4c', emissive: new THREE.Color('#7ad0a0'), emissiveIntensity: 0, roughness: 0.4, metalness: 0.5 });
  box(0.5, 0.3, 0.36, gadget, bench, 1.5, 1.21, 0.35);
  // the sticky-note wall
  mesh(new THREE.PlaneGeometry(4.2, 2.6), new THREE.MeshStandardMaterial({ map: notesTex(), roughness: 0.95 }), root, NOTES.x - 0.2, 1.7, NOTES.z + 0.28, false);
  // desk lamp: arm + head, its light
  box(0.1, 1.1, 0.1, new THREE.MeshStandardMaterial({ color: '#2a2a30' }), bench, 1.9, 1.6, -0.4);
  const headG = new THREE.ConeGeometry(0.28, 0.3, 14, 1, true);
  const lampHead = new THREE.MeshStandardMaterial({ color: '#2a2a30', emissive: new THREE.Color('#ffb066'), emissiveIntensity: 0, side: THREE.DoubleSide });
  mesh(headG, lampHead, bench, 1.75, 2.05, -0.2, false);
  const garageLamp = new THREE.PointLight('#ffb066', 0, 8, 2);
  garageLamp.position.set(G + 1.6, 1.9, 0.4);
  root.add(garageLamp);
  // stacked shipping boxes (preorders paid the factory)
  for (let i = 0; i < 5; i++) box(0.8, 0.6, 0.8, new THREE.MeshStandardMaterial({ color: '#a8865a', roughness: 0.85 }), root, G - 2.6 + (i % 2) * 0.9, 0.3 + Math.floor(i / 2) * 0.62, -1.6);

  // ---------------- CLASS zone (x -210): room, glowing screen, desks
  const C = -210;
  box(12, 4.8, 9, paint('plaster', { base: '#c9bfa4', seed: 32, grime: 0.25 }), root, C, 2.4, -3.4);
  box(12, 0.4, 9, paint('tiles', { base: '#8a7a5a', seed: 33 }), root, C, 4.75, -3.4);
  const screenMat = new THREE.MeshStandardMaterial({ map: screenTex(true), emissive: new THREE.Color('#fff2d0'), emissiveMap: screenTex(true), emissiveIntensity: 0.55, roughness: 0.6 });
  mesh(new THREE.PlaneGeometry(4.6, 2.6), screenMat, root, SCREEN.x, SCREEN.y, SCREEN.z + 0.06, false);
  box(4.9, 2.9, 0.2, wood, root, SCREEN.x, SCREEN.y, SCREEN.z - 0.06);
  const screenGlow = new THREE.PointLight('#fff2d0', 0, 12, 2);
  screenGlow.position.set(SCREEN.x, SCREEN.y, SCREEN.z + 1.4);
  root.add(screenGlow);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 3; i++)
      box(1.5, 0.1, 0.8, wood, root, C - 2.4 + i * 2.4, 0.72, 0.2 + r * 1.7),
        box(0.1, 0.72, 0.7, wood, root, C - 2.4 + i * 2.4, 0.36, 0.2 + r * 1.7);
  // clinic door (where Priya walks out of)
  box(2.2, 3.0, 0.25, new THREE.MeshStandardMaterial({ color: '#e6e0d2', roughness: 0.5 }), root, CLASS_DOOR.x + 3.2, 1.5, 1.2);

  return { boardLamp, boardCone, letterPapers, bakeryWindow, garageLamp, screenGlow, screenMat, receipts, receiptsBoard, garageDoor };
}

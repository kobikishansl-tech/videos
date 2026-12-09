// One location for the M1 test: a moving-day suburban street. Low-poly, flat-shaded, painted
// surfaces, one warm sun. Everything procedural (kit paint.ts) - no external assets yet (M2 adds the
// CC0 library). Layout (metres, y up): road runs along x at z ~ 4; lawn z < 3; house + porch at x 7;
// the van at x -5; boxes by the van; the piano on the porch.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(11);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- spots
export const VAN = V(-5.5, 0, 3.4);        // the truck at the curb
export const VAN_SIDE = V(-4.4, 0, 5.9);   // Gerald at the ramp, road side (clear of the cab from every camera)
export const WALK_FROM = V(-4.2, 0, 5.4);  // Gerald leaves the van...
export const WALK_TO = V(4.6, 0, 2.3);     // ...and walks to the porch
export const PORCH = V(6.4, 0, 0.6);       // the porch edge (camera reference)
// The piano sits ON the porch deck (deck top y = 0.66, world z 0.7..3.3, x 5.3..9.9) and clear of
// the house front (house body spans z -5.8..0.6): the old z 0.2 buried it inside the house wall.
export const PIANO = V(7.4, 0.66, 1.6);    // the piano on the porch deck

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

function cardboardTex() {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = '#c8963c'; c.fillRect(0, 0, 256, 256);
    const r = rng(5);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(120,80,20,0.10)' : 'rgba(255,230,180,0.08)';
      c.fillRect(r() * 256, r() * 256, 30 + r() * 90, 8 + r() * 20);
    }
    c.strokeStyle = '#7a5a24'; c.lineWidth = 6;
    c.strokeRect(0, 128, 256, 4); // the tape seam
  });
}

export interface World {
  porchLight: THREE.PointLight;
  pianoLid: THREE.Mesh;
}

export function buildWorld(s: THREE.Scene): World {
  const root = new THREE.Group();
  s.add(root);

  const plaster = paint('plaster', { base: '#efe3c8', seed: 3 });
  const tiles = paint('tiles', { base: '#c05a3a', seed: 4 });
  const grass = paint('grass', { base: '#79a83f', seed: 6 });
  const asphalt = paint('slabs', { base: '#63636b', seed: 8 });
  const wood = paint('wood', { base: '#a8794c', seed: 9 });
  const concrete = paint('stone', { base: '#b9b4a8', seed: 10 });

  // ground: lawn to the camera side, road behind, sidewalk strip between
  mesh(new THREE.PlaneGeometry(90, 40), grass, root, 0, 0, -12).rotation.x = -Math.PI / 2;
  const road = mesh(new THREE.PlaneGeometry(90, 7), asphalt, root, 0, 0.015, 6.4);
  road.rotation.x = -Math.PI / 2;
  const walk = mesh(new THREE.PlaneGeometry(90, 1.6), concrete, root, 0, 0.01, 2.9);
  walk.rotation.x = -Math.PI / 2;
  // centre dashes on the road
  const dashM = new THREE.MeshStandardMaterial({ color: '#e8e4d4', roughness: 0.8 });
  for (let i = -8; i < 9; i++) {
    const d = mesh(new THREE.PlaneGeometry(1.6, 0.16), dashM, root, i * 4.5, 0.02, 6.4, false);
    d.rotation.x = -Math.PI / 2;
  }

  // the house (right of frame), porch, door, windows
  const house = new THREE.Group();
  house.position.set(8.4, 0, -2.6);
  root.add(house);
  box(7.2, 4.4, 6.4, plaster, house, 0, 2.2, 0);
  box(8.0, 0.5, 7.0, tiles, house, 0, 4.6, 0);
  const roof = box(6.4, 2.2, 5.6, tiles, house, 0, 5.9, 0);
  roof.rotation.x = 0; roof.scale.y = 0.55; // low-poly mansard hint
  const doorM = new THREE.MeshStandardMaterial({ color: '#2e5a8a', roughness: 0.5 });
  box(1.3, 2.4, 0.2, doorM, house, -1.6, 1.2, 3.25);
  const winM = new THREE.MeshStandardMaterial({ color: '#9cc8e0', roughness: 0.2, metalness: 0.2 });
  box(1.5, 1.3, 0.16, winM, house, 1.2, 2.0, 3.25);
  box(1.1, 1.1, 0.16, winM, house, -0.2, 2.1, 3.25);
  // porch: deck + posts + little roof
  box(4.6, 0.22, 2.6, wood, house, -0.8, 0.55, 4.6);
  box(0.16, 2.2, 0.16, wood, house, -2.9, 1.7, 5.7);
  box(0.16, 2.2, 0.16, wood, house, 1.1, 1.7, 5.7);
  box(4.9, 0.18, 2.9, tiles, house, -0.8, 2.9, 4.7);
  // porch steps
  box(1.8, 0.18, 0.5, wood, house, 1.6, 0.38, 5.9);
  box(1.8, 0.18, 0.5, wood, house, 1.6, 0.19, 6.15);

  // the piano on the porch (the joke's hero prop): white body, black keys, open lid
  const piano = new THREE.Group();
  piano.position.copy(PIANO);
  piano.rotation.y = -0.35;
  root.add(piano);
  const pianoWhite = new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.35 });
  box(2.1, 0.85, 1.15, pianoWhite, piano, 0, 0.42, 0);
  box(2.1, 0.3, 1.0, pianoWhite, piano, 0, 1.0, -0.1);
  const keys = box(1.9, 0.08, 0.4, new THREE.MeshStandardMaterial({ color: '#fdfdf6', roughness: 0.3 }), piano, 0, 0.88, 0.55);
  keys.name = 'keys';
  const blackM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.4 });
  for (let i = 0; i < 9; i++) box(0.09, 0.05, 0.22, blackM, piano, -0.8 + i * 0.2, 0.94, 0.5);
  const pianoLid = box(2.0, 0.08, 1.05, pianoWhite, piano, 0.15, 1.28, -0.35);
  pianoLid.rotation.x = -0.9;
  const bench = box(1.0, 0.45, 0.45, wood, piano, 1.7, 0.22, 0.35); // east of the piano: clear of Gerald's spot

  // the moving van at the curb: cab + box + wheels + open back
  const van = new THREE.Group();
  van.position.copy(VAN);
  van.rotation.y = 0.12;
  root.add(van);
  const vanWhite = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.4 });
  const vanBox = box(2.6, 2.3, 5.4, vanWhite, van, 0, 1.55, -1.2);
  box(1.9, 1.5, 1.7, vanWhite, van, 0, 1.05, 2.6);
  box(1.7, 0.7, 0.1, winM, van, 0, 1.35, 3.46);
  box(2.6, 0.9, 5.5, new THREE.MeshStandardMaterial({ color: '#e07a3f', roughness: 0.5 }), van, 0, 0.55, -1.2); // the orange stripe
  const wheelM = new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: 0.9 });
  for (const [wx, wz] of [[-1.25, 2.4], [1.25, 2.4], [-1.25, -2.2], [1.25, -2.2]] as const) {
    const wheel = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), wheelM, van, wx, 0.42, wz);
    wheel.rotation.z = Math.PI / 2;
  }
  // ramp + boxes by the van
  const ramp = box(1.4, 0.08, 2.2, vanWhite, van, 0, 0.55, 4.0);
  ramp.rotation.x = -0.42;
  const card = paint('burlap', { base: '#c8963c', seed: 12 });
  const cardM = new THREE.MeshStandardMaterial({ map: cardboardTex(), roughness: 0.9 });
  const boxAt = (x: number, z: number, s: number, ry = 0) => {
    const b = box(s, s, s, cardM, root, x, s / 2, z);
    b.rotation.y = ry;
    return b;
  };
  boxAt(-8.6, 1.2, 0.7, 0.3); boxAt(-8.9, 0.3, 0.55, 0.8); boxAt(-8.2, 0.1, 0.5, 0.1);
  boxAt(-7.6, 1.6, 0.65, 0.5); boxAt(-8.5, 0.4, 0.45, 0.2);
  boxAt(2.9, -0.4, 0.6, 0.4); boxAt(3.6, -0.9, 0.5, 0.15); // a couple by the porch steps

  // street dressing: mailbox, tree, fence, lamp
  box(0.12, 1.1, 0.12, wood, root, -1.6, 0.55, 1.6);
  box(0.5, 0.35, 0.35, doorM, root, -1.6, 1.2, 1.6);
  const trunk = mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.6, 10), wood, root, -11.5, 1.3, -0.5);
  const crown = mesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshStandardMaterial({ color: '#5e9440', roughness: 0.9, flatShading: true }), root, -11.5, 3.4, -0.5);
  crown.scale.y = 1.25;
  for (let i = 0; i < 6; i++) {
    const picket = box(0.16, 1.0, 0.05, wood, root, -13.5 + i * 0.42, 0.5, 1.8);
    picket.rotation.y = 0;
  }
  box(2.6, 0.08, 0.06, wood, root, -12.45, 0.86, 1.8);
  const lampPole = mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), wheelM, root, 12.4, 1.8, 2.2);
  const lampHead = mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffe8b0', emissive: new THREE.Color('#ffbf78'), emissiveIntensity: 0.4, roughness: 0.4 }), root, 12.4, 3.7, 2.2);
  const porchLight = new THREE.PointLight('#ffbf78', 0, 6, 2);
  porchLight.position.set(6.8, 2.6, 1.2);
  root.add(porchLight);

  void bench; void card; void trunk;
  return { porchLight, pianoLid };
}

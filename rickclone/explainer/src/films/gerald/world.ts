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
export const VAN_SIDE = V(-3.8, 0, 4.55);  // Gerald beside the box, south of the decal (van-local x 1.55, z 1.35:
                                           // the old (-4.4, 5.9) was INSIDE the rebuilt cab - van-local x 0.79,
                                           // z 2.61 - so the cab wall hid him in every van-side shot)
export const WALK_FROM = V(-3.85, 0, 4.75); // Gerald leaves the van (a step south of VAN_SIDE)...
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

function vanDecalTex() {
  return canvasTexture(1024, 320, (c) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, 1024, 320);
    c.fillStyle = '#e07a3f'; c.fillRect(0, 258, 1024, 22);
    c.fillStyle = '#2b2b30';
    c.font = '900 108px Archivo Black, Inter, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText("GERALD'S MOVING", 512, 120);
    c.font = '700 52px Inter, sans-serif';
    c.fillText('CAREFUL-ish SINCE DAY 1', 512, 215);
  });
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
  mesh(new THREE.PlaneGeometry(120, 52), grass, root, 0, 0, -9).rotation.x = -Math.PI / 2; // z -34..16: past every camera (the old plane ended at z=8 and the hook camera sat at z 12.6 -> pale-blue void)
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
  // rebuilt (fix #8): dark wood body on legs with a bold keyboard - a white slab read as furniture
  const pianoWood = new THREE.MeshStandardMaterial({ color: '#4a3226', roughness: 0.55 });
  const pianoKey = new THREE.MeshStandardMaterial({ color: '#f6f3ea', roughness: 0.3 });
  const blackM = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.4 });
  for (const [lx, lz] of [[-0.85, 0.35], [0.85, 0.35], [-0.85, -0.35], [0.85, -0.35]] as const)
    box(0.14, 0.55, 0.14, pianoWood, piano, lx, 0.275, lz);
  box(2.1, 0.72, 1.15, pianoWood, piano, 0, 0.91, 0);
  box(2.1, 0.18, 1.0, pianoWood, piano, 0, 1.36, -0.08);
  const keys = box(1.9, 0.1, 0.42, pianoKey, piano, 0, 1.16, 0.55);
  keys.name = 'keys';
  for (let i = 0; i < 10; i++) if (i % 3 !== 2) box(0.09, 0.07, 0.24, blackM, piano, -0.81 + i * 0.18, 1.245, 0.56);
  const pianoLid = box(2.0, 0.08, 1.05, pianoWood, piano, 0.15, 1.72, -0.35); // open lid, propped
  pianoLid.rotation.x = -0.9;
  box(0.44, 0.07, 0.14, new THREE.MeshStandardMaterial({ color: '#c9a54a', roughness: 0.3, metalness: 0.5 }), piano, 0, 0.62, 0.68); // pedals
  const bench = box(1.0, 0.45, 0.45, wood, piano, 1.7, 0.22, 0.35); // east of the piano: clear of Gerald's spot

  // the moving van at the curb: cab + box + wheels + open back
  const van = new THREE.Group();
  van.position.copy(VAN);
  van.rotation.y = 0.12;
  root.add(van);
  const vanWhite = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.4 });
  const wheelM = new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: 0.9 });
  const hubM = new THREE.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.35, metalness: 0.4 });
  const vanBox = box(2.6, 2.3, 5.4, vanWhite, van, 0, 1.55, -1.2);
  // cab with real proportions + detail (fix #4): hood, windshield, side glass, mirrors, bumper
  box(2.1, 1.7, 1.9, vanWhite, van, 0, 1.15, 2.6);
  box(2.1, 0.75, 0.8, vanWhite, van, 0, 0.68, 3.85); // hood
  box(1.7, 0.7, 0.1, winM, van, 0, 1.5, 3.58); // windshield
  box(0.1, 0.6, 1.1, winM, van, 1.06, 1.5, 2.45); // side glass (camera side)
  box(0.1, 0.6, 1.1, winM, van, -1.06, 1.5, 2.45);
  box(0.08, 0.3, 0.08, wheelM, van, 1.12, 1.85, 3.35); // mirror
  box(0.08, 0.3, 0.08, wheelM, van, -1.12, 1.85, 3.35);
  box(2.2, 0.32, 0.18, wheelM, van, 0, 0.42, 4.18); // bumper
  box(2.6, 0.9, 5.5, new THREE.MeshStandardMaterial({ color: '#e07a3f', roughness: 0.5 }), van, 0, 0.55, -1.2); // the orange stripe
  // the brand decal on the box's camera side (fix #4: the brand reads without captions)
  const decal = mesh(new THREE.PlaneGeometry(4.6, 1.5), new THREE.MeshStandardMaterial({ map: vanDecalTex(), roughness: 0.5 }), van, 1.315, 1.75, -1.2);
  decal.rotation.y = Math.PI / 2;
  for (const [wx, wz] of [[-1.25, 2.4], [1.25, 2.4], [-1.25, -2.2], [1.25, -2.2]] as const) {
    const wheel = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), wheelM, van, wx, 0.42, wz);
    wheel.rotation.z = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 12), hubM, van, wx, 0.42, wz); // hub detail (fix #6)
    hub.rotation.z = Math.PI / 2;
    box(0.1, 0.32, 0.95, wheelM, van, wx > 0 ? 1.34 : -1.34, 0.92, wz); // wheel arch (fix #6)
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

  // neighbour house + hedge west of the van: depth behind the DAY-1 medium (fix #10)
  const nb = new THREE.Group();
  nb.position.set(-16.5, 0, 0.5);
  root.add(nb);
  box(6.0, 3.6, 5.0, paint('plaster', { base: '#e2d4b4', seed: 13 }), nb, 0, 1.8, 0);
  box(6.6, 0.5, 5.4, tiles, nb, 0, 3.85, 0);
  box(4.2, 0.95, 0.6, new THREE.MeshStandardMaterial({ color: '#6f8f3f', roughness: 0.9 }), root, -12.5, 0.48, 3.4); // hedge

  // street dressing: mailbox, tree, fence, lamp
  box(0.12, 1.1, 0.12, wood, root, -1.6, 0.55, 1.6);
  box(0.5, 0.35, 0.35, doorM, root, -1.6, 1.2, 1.6);
  const trunk = mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.6, 10), wood, root, -15.5, 1.3, 10.5);
  const crown = mesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshStandardMaterial({ color: '#5e9440', roughness: 0.9, flatShading: true }), root, -15.5, 3.4, 10.5);
  crown.scale.y = 1.25;
  for (let i = 0; i < 6; i++) {
    const picket = box(0.16, 1.0, 0.05, wood, root, -14.6 + i * 0.42, 0.5, 10.9);
    picket.rotation.y = 0;
  }
  box(2.6, 0.08, 0.06, wood, root, -14.3, 0.86, 10.9);
  const lampPole = mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), wheelM, root, 12.4, 1.8, 2.2);
  const lampHead = mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffe8b0', emissive: new THREE.Color('#ffbf78'), emissiveIntensity: 0.4, roughness: 0.4 }), root, 12.4, 3.7, 2.2);
  const porchLight = new THREE.PointLight('#ffbf78', 0, 6, 2);
  porchLight.position.set(6.8, 2.6, 1.2);
  root.add(porchLight);

  void bench; void card; void trunk;
  return { porchLight, pianoLid };
}

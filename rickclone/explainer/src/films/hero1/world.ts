// HERO-1: the vertical-slice hero shot set. One porch corner at golden hour, dressed in three
// depth layers (foreground fence post + boxes as dark frames, midground piano + Gerald,
// background house wall + warm window + tree canopy). Everything procedural.
import * as THREE from 'three';
import { boxUVs, canvasTexture, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(23);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// spots
export const PIANO = V(7.4, 0.66, 1.6);   // on the porch deck (deck top y = 0.66)
export const GERALD = V(6.9, 0.66, 2.75); // at the piano's south-west corner, hands on it - >= 1.2 m
                                          // clear of the camera->piano sightline at BOTH orbit ends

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

function woodTex(base: string, dark: string, light: string, seed: number) {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    const r = rng(seed);
    for (let i = 0; i < 70; i++) { // grain streaks
      c.fillStyle = r() > 0.5 ? dark : light;
      c.globalAlpha = 0.06 + r() * 0.1;
      const y = r() * 512;
      c.fillRect(0, y, 512, 1 + r() * 3);
    }
    for (let i = 0; i < 5; i++) { // knots
      c.globalAlpha = 0.12;
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, 4 + r() * 7, 2 + r() * 4, 0, 0, Math.PI * 2);
      c.fillStyle = dark; c.fill();
    }
    c.globalAlpha = 1;
  });
}

export interface World {
  porchLight: THREE.PointLight;
  piano: THREE.Group;
  pianoLid: THREE.Mesh;
  dust: THREE.Points;
  dustUpdate: (t: number) => void;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  const wood = new THREE.MeshStandardMaterial({ color: '#8a6844', roughness: 0.8 });
  const deckWood = new THREE.MeshStandardMaterial({ map: woodTex('#9a7a52', '#6a4a2c', '#c09a6a', 31), roughness: 0.85 });
  const houseM = new THREE.MeshStandardMaterial({ map: woodTex('#b8a284', '#8a7458', '#d8c8a8', 32), roughness: 0.9 });

  // ground: lawn + path
  const lawn = mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ map: woodTex('#5d7a44', '#465e30', '#79965c', 33), roughness: 1 }), root, 0, 0, 0);
  lawn.rotation.x = -Math.PI / 2;
  // porch deck (three plank strips so shadows break it up)
  for (let i = 0; i < 3; i++) box(4.8, 0.2, 0.85, deckWood, root, 7.4, 0.56, 0.75 + i * 0.9);
  box(4.8, 0.18, 0.35, deckWood, root, 7.4, 0.38, 3.35); // nose board
  // deck posts + rail (background layer)
  for (const px of [5.2, 9.6]) {
    box(0.14, 0.9, 0.14, wood, root, px, 1.1, 3.4);
    box(0.12, 0.08, 0.12, wood, root, px, 1.56, 3.4);
  }

  // house wall (background): siding planks + two windows, one glowing warm
  const house = new THREE.Group();
  root.add(house);
  for (let i = 0; i < 9; i++) box(12, 0.3, 0.12, houseM, house, 7.4, 0.35 + i * 0.32, 0.5);
  box(0.14, 3.2, 0.14, wood, house, 3.4, 1.7, 0.62); // corner trim
  box(0.14, 3.2, 0.14, wood, house, 11.4, 1.7, 0.62);
  const winM = new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.25, metalness: 0.3 });
  const glowM = new THREE.MeshStandardMaterial({ color: '#ffca6e', emissive: '#ff9a2e', emissiveIntensity: 2.2, roughness: 0.4 });
  // window frames + glow panes
  box(1.5, 1.5, 0.1, wood, house, 4.9, 1.7, 0.6);
  mesh(new THREE.PlaneGeometry(1.3, 1.3), winM, house, 4.9, 1.7, 0.67).name = 'win1';
  box(1.5, 1.5, 0.1, wood, house, 9.9, 1.7, 0.6);
  const glowPane = mesh(new THREE.PlaneGeometry(1.3, 1.3), glowM, house, 9.9, 1.7, 0.67);
  glowPane.name = 'win2';
  const porchLight = new THREE.PointLight('#ffb45e', 14, 9, 2);
  porchLight.position.set(9.9, 1.7, 1.6);
  root.add(porchLight);
  // wall lamp fixture by the door
  box(0.16, 0.4, 0.16, new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6, roughness: 0.4 }), house, 10.9, 1.9, 0.62);

  // tree canopy top-right (backlit silhouette layers)
  const leafM = new THREE.MeshStandardMaterial({ color: '#3d5a2e', roughness: 1 });
  for (const [lx, ly, lz, s] of [[11.8, 3.4, 1.4, 1.5], [12.6, 2.9, 0.4, 1.1], [11.2, 3.9, 0.8, 0.9]] as const) {
    const b = mesh(new THREE.IcosahedronGeometry(s, 1), leafM, root, lx, ly, lz);
    b.scale.y = 0.75;
  }
  // hedge along the left depth edge
  const hedgeM = new THREE.MeshStandardMaterial({ color: '#46603a', roughness: 1 });
  for (let i = 0; i < 4; i++) {
    const b = mesh(new THREE.IcosahedronGeometry(0.55, 1), hedgeM, root, 4.6, 0.45, 4.6 + i * 1.0);
    b.scale.set(1.2, 0.8, 1.2);
  }

  // foreground frames (dark, close to lens): fence post right + boxes left
  const postM = new THREE.MeshStandardMaterial({ color: '#4a3826', roughness: 0.95 });
  box(0.22, 1.5, 0.22, postM, root, 9.9, 0.75, 5.4);
  box(0.22, 1.2, 0.22, postM, root, 10.4, 0.6, 6.1);
  const cardM = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 256, (c) => {
    c.fillStyle = '#b8863c'; c.fillRect(0, 0, 256, 256);
    const r = rng(9);
    for (let i = 0; i < 34; i++) { c.fillStyle = r() > 0.5 ? 'rgba(120,80,20,0.10)' : 'rgba(255,230,180,0.08)'; c.fillRect(r() * 256, r() * 256, 30 + r() * 90, 8 + r() * 20); }
    c.strokeStyle = '#7a5a24'; c.lineWidth = 6; c.strokeRect(0, 128, 256, 4);
  }), roughness: 0.95 });
  box(0.85, 0.85, 0.85, cardM, root, 4.9, 0.43, 5.0).rotation.y = 0.35;
  box(0.65, 0.65, 0.65, cardM, root, 4.55, 0.33, 5.8).rotation.y = -0.2;

  // ---- the hero piano (upright, detailed) ----
  const piano = new THREE.Group();
  piano.position.copy(PIANO);
  piano.rotation.y = -0.18; // slightly angled to the orbit
  root.add(piano);
  const bodyTex = woodTex('#5a3a26', '#3a2416', '#8a6038', 41);
  const bodyM = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.45 });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTex('#4a2e1e', '#2e1c10', '#6a462c', 42), roughness: 0.5 });
  const keyM = new THREE.MeshStandardMaterial({ color: '#f6f3ea', roughness: 0.28 });
  const blackM = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.35 });
  const feltM = new THREE.MeshStandardMaterial({ color: '#8a2430', roughness: 0.9 });
  const brassM = new THREE.MeshStandardMaterial({ color: '#c9a54a', roughness: 0.3, metalness: 0.6 });
  // legs with casters
  for (const [lx, lz] of [[-1.0, 0.42], [1.0, 0.42], [-1.0, -0.42], [1.0, -0.42]] as const) {
    box(0.13, 0.62, 0.13, darkWood, piano, lx, 0.31, lz);
    const caster = mesh(new THREE.SphereGeometry(0.055, 10, 8), brassM, piano, lx, 0.055, lz);
    caster.castShadow = false;
  }
  // lower body + upper panel + toe rail
  box(2.3, 0.62, 0.72, bodyM, piano, 0, 0.93, 0);
  box(2.3, 0.78, 0.68, bodyM, piano, 0, 1.62, -0.02);
  box(2.34, 0.07, 0.74, darkWood, piano, 0, 1.27, 0);       // toe rail between the panels
  box(2.34, 0.06, 0.72, darkWood, piano, 0, 2.04, -0.02);   // crown
  // keyboard bed: felt + 14 white keys + black keys
  box(2.1, 0.05, 0.46, darkWood, piano, 0, 1.30, 0.4);
  mesh(new THREE.PlaneGeometry(2.06, 0.1), feltM, piano, 0, 1.335, 0.26).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 14; i++) box(0.128, 0.045, 0.34, keyM, piano, -0.966 + i * 0.144, 1.355, 0.42).castShadow = false;
  for (let i = 0; i < 14; i++) if (i % 7 !== 2 && i % 7 !== 6 && i < 13) box(0.08, 0.06, 0.2, blackM, piano, -0.895 + i * 0.144, 1.395, 0.36).castShadow = false;
  // music desk + open lid (propped)
  box(1.7, 0.03, 0.16, darkWood, piano, 0, 1.95, 0.28).rotation.x = -0.4;
  mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ color: '#f2ecda', roughness: 0.9 }), piano, 0, 1.9, 0.2).rotation.x = -0.4;
  const pianoLid = box(2.24, 0.07, 0.78, bodyM, piano, 0, 2.16, -0.18);
  pianoLid.rotation.x = -1.05; // open, leaning back
  box(0.05, 0.5, 0.05, darkWood, piano, 0.8, 2.0, -0.3).rotation.x = -0.5; // prop stick
  // pedals
  for (const px of [-0.18, 0, 0.18]) mesh(new THREE.BoxGeometry(0.07, 0.03, 0.16), brassM, piano, px, 0.72, 0.42);
  box(0.5, 0.05, 0.2, darkWood, piano, 0, 0.7, 0.4);
  // side handle plates
  for (const px of [-1.16, 1.16]) box(0.05, 0.5, 0.3, darkWood, piano, px, 1.6, 0);

  // ---- dust motes in the key-light shaft (deterministic) ----
  const N = 260;
  const base = new Float32Array(N * 3);
  const pr = rng(77);
  for (let i = 0; i < N; i++) {
    base[i * 3] = 4.6 + pr() * 6.4;       // x over the porch
    base[i * 3 + 1] = 0.5 + pr() * 2.6;   // y band
    base[i * 3 + 2] = 0.6 + pr() * 4.2;   // z
  }
  const pos = new Float32Array(base);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(g, new THREE.PointsMaterial({
    color: '#ffd9a0', size: 0.035, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  root.add(dust);
  const phases = new Float32Array(N);
  for (let i = 0; i < N; i++) phases[i] = pr() * Math.PI * 2;
  const dustUpdate = (t: number) => {
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      p.array[i * 3] = base[i * 3] + Math.sin(t * 0.5 + phases[i]) * 0.18;
      p.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.32 + phases[i] * 1.7) * 0.12;
      p.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.41 + phases[i]) * 0.18;
    }
    p.needsUpdate = true;
  };

  return { porchLight, piano, pianoLid, dust, dustUpdate };
}

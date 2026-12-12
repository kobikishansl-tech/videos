// The Green Room's three light rigs (target_spec: refs P2/P3 - one grade per film, 1-2 engineered
// mood dips). DAY: cold street daylight. LAMP: warm gaslight interiors. DARK: the mood dip
// (luma <= 0.25 band, silhouettes, one candle). Saturation is carried by TRIM like the gerald film.
import * as THREE from 'three';
import { Grade } from '../../engine/core';

export type Mode = 'day' | 'lamp' | 'dark' | 'dim' | 'card';
export type EnvKind = Mode;

export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
}

const DAY_DIR = new THREE.Vector3(0.4, 0.75, 0.55).normalize();
const LAMP_DIR = new THREE.Vector3(-0.25, 0.8, 0.35).normalize();
const MOON_DIR = new THREE.Vector3(-0.35, 0.7, 0.45).normalize();

export const DAY: Look = {
  hemiSky: '#c7dfe8', hemiGround: '#6d6a58', hemi: 1.15, envKind: 'day', env: 0.95,
  key: 2.7, keyColor: '#f4ecd8', keyDir: DAY_DIR,
  fog: '#a8c4ce', fogDensity: 0.006, clear: '#93b7c4', tint: [1, 1, 1],
  ink: 0.55, bloom: 0.15, bloomThreshold: 1.2,
  grade: { exposure: 1.0, lift: 0.06, gain: 1.0, sat: 1.42, contrast: 1.02 },
  shadow: [0, 0, 22],
  sky: { top: '#43789c', horizon: '#b8c9c4', bottom: '#a8c0b8', clouds: 0.55, cloudCol: '#e8e4da', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};

export const LAMP: Look = {
  hemiSky: '#6a5638', hemiGround: '#332617', hemi: 1.0, envKind: 'lamp', env: 0.7,
  key: 2.2, keyColor: '#ffca7a', keyDir: LAMP_DIR,
  fog: '#241a10', fogDensity: 0.028, clear: '#1d1409', tint: [1.04, 0.98, 0.9],
  ink: 0.5, bloom: 0.15, bloomThreshold: 1.05, // FIX PASS 2 #1: thr>=1.0, strength<=0.15 - the white head must never feed bloom
  grade: { exposure: 0.98, lift: 0.05, gain: 1.0, sat: 1.35, contrast: 1.06 },
  shadow: [8, -10, 20],
  sky: { top: '#0d1420', horizon: '#26303a', bottom: '#141a1e', clouds: 0.2, cloudCol: '#3a424c', stars: 0.35, moon: 0.8, bands: 0 },
  lamp: 1,
};

export const DARK: Look = {
  hemiSky: '#20242e', hemiGround: '#0c0d10', hemi: 1.2, envKind: 'dark', env: 0.55,
  key: 1.75, keyColor: '#9ab4d8', keyDir: MOON_DIR,
  fog: '#0a0c10', fogDensity: 0.05, clear: '#08090c', tint: [0.9, 0.95, 1.12],
  ink: 0.62, bloom: 0.15, bloomThreshold: 1.0, // FIX PASS 2 #1
  grade: { exposure: 0.92, lift: 0.045, gain: 1.0, sat: 0.9, contrast: 1.12 },
  shadow: [17, -10, 10],
  sky: { top: '#070b14', horizon: '#1a2330', bottom: '#0c1014', clouds: 0.12, cloudCol: '#2a323c', stars: 0.6, moon: 1, bands: 0 },
  lamp: 0.95,
};

// Dimmed lamp rig for the close-up stamp + end-card shots (the doctor fills the frame and
// reads ~0.78 mean luma on plain LAMP - refs P2 cap is 0.57). Everything else is shared.
export const LAMP_DIM: Look = {
  ...LAMP,
  hemi: 0.48, env: 0.34, key: 0.92, lamp: 0.38, // ACES compresses highlight cuts - dim the lights, not just exposure
  grade: { ...LAMP.grade, exposure: 0.78 }, bloomThreshold: 1.0, // FIX PASS 2 #1
};

// Mid rig for the end-card: dark enough to sit under the tagline, bright enough to stay
// above the 0.22 dip floor of the spec.
export const LAMP_CARD: Look = { ...LAMP, hemi: 0.78, env: 0.5, key: 1.3, lamp: 0.7, grade: { ...LAMP.grade, exposure: 0.95 } };

export const LOOKS: Record<Mode, Look> = { day: DAY, lamp: LAMP, dark: DARK, dim: LAMP_DIM, card: LAMP_CARD };

export const TRIM: Record<Mode, Partial<Grade>> = {
  day: { sat: 1.2 },    // sat total x1.70 - the founders v1 lesson
  lamp: { sat: 1.18 },
  dark: { sat: 1.0 },
  dim: { sat: 1.18 },
  card: { sat: 1.18 },
};

/** Image-based light domes: overcast day, warm night, dark night. */
export function skyLight(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const dome = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color('#5b7a88') }, uHor: { value: new THREE.Color('#c2ccc4') }, uGround: { value: new THREE.Color('#5c5a4a') } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
      void main(){ float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8ded0').multiplyScalar(2.2) }));
  sun.position.copy(DAY_DIR).setLength(40);
  s.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return { day: tex, lamp: tex, dark: tex, dim: tex, card: tex };
}

// HERO-1 golden-hour look: low warm key from the west (long shadows + rim on the orbit),
// cool sky fill for warm/cool contrast, glowing window, bloom up, warm fog depth.
import * as THREE from 'three';
import { Grade } from '../../engine/core';

export type Mode = 'golden';
export type EnvKind = Mode;

export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  rim: number; rimColor: string;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
}

// sun 12 degrees above the western horizon
export const SUN_DIR = new THREE.Vector3(-0.88, 0.22, 0.34).normalize();

export const GOLDEN: Look = {
  hemiSky: '#9ab4e0', hemiGround: '#5a4630', hemi: 0.95, envKind: 'golden', env: 1.0,
  key: 3.0, keyColor: '#ffc78a', keyDir: SUN_DIR,
  rim: 2.2, rimColor: '#ffe0b0',
  fog: '#d8b088', fogDensity: 0.0038, clear: '#d8b088', tint: [1.02, 1.0, 0.97],
  ink: 0.4, bloom: 0.15, bloomThreshold: 1.0, // FIX PASS 2 #1: thr>=1.0, strength<=0.15
  grade: { exposure: 1.0, lift: 0.04, gain: 1.0, sat: 1.0, contrast: 1.05 },
  shadow: [7.4, 1.6, 14],
  sky: { top: '#3a5a9a', horizon: '#f0a860', bottom: '#d8b088', clouds: 0.5, cloudCol: '#ffe2c8', stars: 0, moon: 0, bands: 3 },
  lamp: 1.0,
};
export const LOOKS: Record<Mode, Look> = { golden: GOLDEN };

export const TRIM: Record<Mode, Partial<Grade>> = { golden: {} };

/** Image-based light: a golden-hour dome with a low sun glow. */
export function skyLight(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const dome = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color('#35569a') }, uHor: { value: new THREE.Color('#ffb066') }, uGround: { value: new THREE.Color('#6a5a40') } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
      void main(){ float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.5)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(4.0) }));
  sun.position.copy(SUN_DIR).setLength(40);
  s.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return { golden: tex };
}

// The explainer's light: one bright comedy DAY look (config/style.yaml palette) and the film trim.
// Targets from config: luma 0.30-0.57, sat 0.40-0.60 (we learned on the founders film that sat needs
// an explicit lever - TRIM sat carries it).
import * as THREE from 'three';
import { Grade } from '../../engine/core';
export type Mode = 'day';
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

export const SUN_DIR = new THREE.Vector3(0.45, 0.8, 0.55).normalize();

export const DAY: Look = {
  hemiSky: '#cfe8f4', hemiGround: '#7a6a52', hemi: 1.1, envKind: 'day', env: 0.9,
  key: 2.6, keyColor: '#fff1dc', keyDir: SUN_DIR,
  fog: '#b4d8ea', fogDensity: 0.0035, clear: '#9fcde6', tint: [1, 1, 1],
  ink: 0.55, bloom: 0.15, bloomThreshold: 1.2,
  grade: { exposure: 1.0, lift: 0.07, gain: 1.0, sat: 1.5, contrast: 1.0 },
  shadow: [0, 2, 14],
  sky: { top: '#2f86d0', horizon: '#9ccfe6', bottom: '#b4d8ea', clouds: 0.45, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};
export const LOOKS: Record<Mode, Look> = { day: DAY };

export const TRIM: Record<Mode, Partial<Grade>> = {
  day: { exposure: 1, gamma: 1, lift: 1, contrast: 1, sat: 1.25 }, // sat total x1.87 - the founders v1 lesson
};

/** The image-based light: one day dome with a sun glow. */
export function skyLight(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const dome = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color('#4a9ad8') }, uHor: { value: new THREE.Color('#e2f0f8') }, uGround: { value: new THREE.Color('#6a7458') } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
      void main(){ float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2d8').multiplyScalar(3.0) }));
  sun.position.copy(SUN_DIR).setLength(40);
  s.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return { day: tex };
}

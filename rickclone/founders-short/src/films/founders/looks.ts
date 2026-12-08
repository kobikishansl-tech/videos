// The founders' light, from our palette (PILES.md: ink navy + amber) inside the measured bands (STYLE.md:
// luma 0.30-0.57 per shot, sat 0.40-0.60, one engineered dip). One look per zone; the payoff's dip is a grade
// override on the shot, not a new look.
// NIGHT is adapted from the starter's: navy grounds, amber practicals, blacks lifted violet-navy.
import * as THREE from 'three';
import { Grade } from '../../engine/core';

export type Mode = 'navy';
export type EnvKind = 'night' | 'day' | 'warm';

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
  lamp: number; // 0..1, scales the zone's practicals
}

/** The moon/sun direction per zone: the key light must light the face the camera sees (cameras look towards -z
 *  at the board and +z/x at the zones), so each look carries its own keyDir. */
export const KEY_BOARD = new THREE.Vector3(-0.25, 0.6, 0.75).normalize(); // over the camera's shoulder
export const KEY_DAY = new THREE.Vector3(0.5, 0.75, 0.55).normalize();
export const KEY_WARM = new THREE.Vector3(-0.3, 0.65, 0.6).normalize();

/** The teardown wall at night: ink navy brick, the amber cone lamp does the work, cold moon fill. */
export const NAVY: Look = {
  hemiSky: '#2c3a66', hemiGround: '#141a30', hemi: 0.55, envKind: 'night', env: 0.75,
  key: 1.15, keyColor: '#9fb2ff', keyDir: KEY_BOARD,
  fog: '#10162c', fogDensity: 0.014, clear: '#10162c', tint: [0.88, 0.9, 1.05],
  ink: 0.9, bloom: 0.5, bloomThreshold: 0.92,
  grade: { exposure: 0.94, lift: 0.1, gain: 0.95, sat: 1.22, contrast: 1.04, liftTint: [0.88, 0.9, 1.16] },
  shadow: [0, 2, 11],
  sky: { top: '#0c1330', horizon: '#22305e', bottom: '#10162c', clouds: 0.25, cloudCol: '#2c3a70', stars: 1, moon: 0.6, bands: 0.35 },
  lamp: 1,
};
/** Morning street: pale cool day, the bank's glass reads navy, warm awning below. */
export const DAY: Look = {
  hemiSky: '#cfe0ee', hemiGround: '#5a5a6a', hemi: 1.05, envKind: 'day', env: 0.85,
  key: 2.4, keyColor: '#fff1dc', keyDir: KEY_DAY,
  // v2: fog halved and sat raised - the v1 day frames measured washed-out (sat 0.24-0.32, REVISIONS.md)
  fog: '#b4c8d8', fogDensity: 0.0032, clear: '#a4bcd0', tint: [1, 1, 1],
  ink: 0.5, bloom: 0.12, bloomThreshold: 1.2,
  grade: { exposure: 1.0, lift: 0.07, gain: 1.0, sat: 1.55, contrast: 1.0 },
  shadow: [-70, 2, 14],
  sky: { top: '#2f6ec0', horizon: '#9cc4e0', bottom: '#b4c8d8', clouds: 0.4, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0.25, // the bakery window glows faintly even at noon
};
/** Lamp-lit interiors (garage, classroom): warm amber pool, plum-navy shade, little fill. */
export const ROOM: Look = {
  // v2: key/hemi/exposure up - the v1 rooms measured 0.24-0.28 luma, under the 0.30 band floor
  hemiSky: '#4a3a4a', hemiGround: '#181420', hemi: 0.5, envKind: 'warm', env: 0.4,
  key: 1.2, keyColor: '#a9b8ff', keyDir: KEY_WARM,
  fog: '#241a20', fogDensity: 0.016, clear: '#241a20', tint: [1.05, 0.96, 0.88],
  ink: 0.9, bloom: 0.4, bloomThreshold: 1.05,
  grade: { exposure: 1.16, lift: 0.11, gain: 0.92, sat: 1.3, contrast: 1.0, liftTint: [1.03, 0.9, 1.06] },
  shadow: [-140, 1, 9],
  sky: NAVY.sky,
  lamp: 1,
};
/** Dusk overcast (the corner-empty mood beat): cold grey sky, dim key, the town drained - the cut to the
 *  lit corner that follows reads as the payoff. v2: the v1 dip just dimmed the noon sky (0.66 luma);
 *  a dip needs a dark sky, not a dark grade on a bright one. */
export const DUSK: Look = {
  hemiSky: '#5a6478', hemiGround: '#2a2830', hemi: 0.6, envKind: 'day', env: 0.4,
  key: 0.9, keyColor: '#c8d4e8', keyDir: KEY_DAY,
  fog: '#7a8494', fogDensity: 0.006, clear: '#6a7484', tint: [0.8, 0.82, 0.92],
  ink: 0.6, bloom: 0.15, bloomThreshold: 1.1,
  grade: { exposure: 0.85, lift: 0.06, gain: 0.95, sat: 0.75, contrast: 1.05 },
  shadow: [-70, 2, 14],
  sky: { top: '#26344e', horizon: '#74829a', bottom: '#8a92a2', clouds: 0.2, cloudCol: '#5a6478', stars: 0, moon: 0, bands: 0 },
  lamp: 0.1,
};
export const LOOKS = { navy: NAVY, day: DAY, room: ROOM, dusk: DUSK } as const;

/** Film-wide trim (starter's night trim, re-measured later against our renders): */
export const TRIM: Record<Mode, Partial<Grade>> = {
  // sat 1.8: v1 measured sat 0.228 against the 0.40-0.60 band (REVISIONS.md) - this is the measured fix
  navy: { exposure: 1.42, gamma: 0.88, lift: 0.92, contrast: 1.02, sat: 1.8 },
};

/** The image-based light (starter's skyLight, re-keyed to our three key directions): a gradient dome with a glow
 *  where the key sits, PMREM'd into an env map. night = the board's cold moon fill, day = pale street sky,
 *  warm = the amber pool for the garage and classroom interiors. */
export function skyLight(renderer: THREE.WebGLRenderer) {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    night: env('#16204a', '#3a4880', '#1a1a2a', [[KEY_BOARD, '#dfe6ff', 2.5, 3.0], [new THREE.Vector3(1, 0.1, 0.4), '#ffc27a', 2.0, 1.2]]),
    day: env('#4a9ad8', '#e2f0f8', '#6a7458', [[KEY_DAY, '#fff2d8', 4, 3.0]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [new THREE.Vector3(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
  };
}

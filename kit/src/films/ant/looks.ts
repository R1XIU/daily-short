// The ant film's light: one Look per place. The garden is a pastel afternoon; down at Otto's size the same light, warmer,
// with pollen drifting; the city a clear blue-lilac sky; the rain a cool grey-lilac; the cold a pale blue.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { SUN_DIR } from './world';

export type EnvKind = 'space' | 'glow' | 'dark' | 'warm' | 'metal';
/** the dome (world.ts SpaceSky): its colours, nebulae, stars; dark/band unused here */
export interface SkyLook { top: string; bottom: string; neb: number; nebA: string; nebB: string; stars: number; dark: number; darkY: number; band: number; bandCol: string; bandY: number; cells: number }
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number, number?];
  sky: SkyLook;
  /** drifting motes round the camera (the Snow points); snowSpeed under 0 rises (he falls past them), over 0 falls */
  snow: number; snowSpeed: number; snowColor: string; snowSize?: number;
  shadows?: boolean;
}
const SKY: SkyLook = { top: '#7d8ee0', bottom: '#f6d2c4', neb: 0, nebA: '#c3b1e1', nebB: '#f6b89a', stars: 0, dark: 0, darkY: -0.05, band: 0, bandCol: '#ffcf9a', bandY: 0.05, cells: 0 };
/** the garden at our size: a pastel afternoon */
export const GARDEN: Look = {
  hemiSky: '#e8ecff', hemiGround: '#a8c890', hemi: 0.85, envKind: 'glow', env: 0.7,
  key: 2.0, keyColor: '#fff0d8', keyDir: SUN_DIR,
  fog: '#e8dcec', fogDensity: 0.006, clear: '#e8dcec',
  tint: [1, 0.98, 0.96],
  ink: 0.9, bloom: 0.25, bloomThreshold: 1.0,
  grade: { exposure: 0.55, lift: 0.04, gain: 1.0, sat: 1.1, contrast: 1.05, liftTint: [1.0, 0.95, 1.05] },
  shadow: [0, -1, 12, 0],
  sky: SKY,
  snow: 0.0, snowSpeed: 0.0, snowColor: '#ffffff', snowSize: 0.8,
};
/** down at his size: the same afternoon, warmer, pollen drifting; the grass far off fades into a soft green haze */
export const MICRO: Look = {
  ...GARDEN,
  hemiSky: '#fff0d8', hemiGround: '#b08a60', hemi: 0.85,
  key: 2.1, keyColor: '#fff0d0',
  fog: '#d8e8c8', fogDensity: 0.006, clear: '#d8e8c8',
  grade: { exposure: 0.56, lift: 0.04, gain: 1.0, sat: 1.1, contrast: 1.05, liftTint: [1.05, 1.0, 0.95] },
  shadow: [3000, 0, 40, 0],
  sky: { ...SKY, top: '#8aa0e8', bottom: '#f8e0c8' },
  snow: 0.18, snowSpeed: 0.15, snowColor: '#fff4c8', snowSize: 0.7,
};
/** up on the picnic table */
export const TABLE: Look = { ...MICRO, shadow: [2940, -8, 60, 231] };
/** the city: a clear blue-lilac sky over glass towers */
export const CITY: Look = {
  ...GARDEN,
  hemiSky: '#e0e8ff', hemiGround: '#9a90b0', hemi: 0.85,
  key: 2.0, keyColor: '#fff4e0', keyDir: new THREE.Vector3(-0.4, 0.7, 0.6).normalize(),
  fog: '#d8d8f0', fogDensity: 0.003, clear: '#d8d8f0',
  grade: { exposure: 0.55, lift: 0.04, gain: 1.0, sat: 1.1, contrast: 1.05, liftTint: [0.95, 0.95, 1.1] },
  shadow: [0, 3000, 40, 0],
  sky: { ...SKY, top: '#6f86e0', bottom: '#f2d8d0' },
};
/** the rain at his size: a cool grey-lilac, the sun gone, drizzle round the camera */
export const RAIN: Look = {
  ...MICRO,
  hemiSky: '#e0e4f8', hemiGround: '#8a82a4', hemi: 1.15, envKind: 'glow', env: 0.6,
  key: 1.4, keyColor: '#dce4ff', keyDir: new THREE.Vector3(-0.2, 1, 0.3).normalize(),
  fog: '#b4b8d8', fogDensity: 0.012, clear: '#b4b8d8',
  grade: { exposure: 1.05, lift: 0.05, gain: 1.0, sat: 1.04, contrast: 1.04, liftTint: [0.9, 0.95, 1.2] },
  sky: { ...SKY, top: '#7a80b8', bottom: '#c8cce4' },
  snow: 0.5, snowSpeed: 6, snowColor: '#e8f4ff', snowSize: 0.5,
};
/** cold: a pale ice-blue, the colour drained */
export const COLD: Look = {
  ...RAIN,
  hemiSky: '#e4f2ff', hemiGround: '#7a8ab0', hemi: 1.15,
  key: 1.4, keyColor: '#e0f0ff',
  fog: '#b8cce8', clear: '#b8cce8',
  grade: { exposure: 1.0, lift: 0.05, gain: 1.0, sat: 0.85, contrast: 1.06, liftTint: [0.85, 0.95, 1.3] },
  snow: 0.4, snowSpeed: 3, snowColor: '#ffffff', snowSize: 0.5,
};

/** The film-wide trim (the Earth film's v5, measured against the references); each look sets its own exposure on top. */
// round 7 (range): v4 whites 0.785 and blacks 0.127 (Ricks 0.89-0.94 and 0.09-0.11) with the mean already right (0.449):
// white point up (gain 1.19) and the mids back down (gamma x1.35), so the range opens and the mean stays
// round 1 (brightness): gamma 1.92 -> 2.15 as well (exposure sits before the tone curve and moves the mean little)
// round 3 (range): v2 whites 0.754 and blacks 0.058 (Ricks 0.89-0.94, 0.09-0.11) with the mean in range (0.433):
// white point up (gain 1.19 -> 1.4), blacks up (lift 0.6 -> 1.3), mids down (gamma 2.15 -> 2.6) to hold the mean
// round 2 (range): v2 brightness 0.543, blacks 0.183, whites 0.843 (Ricks 0.25-0.48, 0.09-0.11, 0.89-0.94): the Earth trim
// lifted the blacks for its dark space shots; this film is daylight. Exposure down, lift down, contrast and mids down,
// white point up, saturation down (tried on 19 stills: 0.415 / 0.120 / 0.806 / 0.562 before the last gain and sat step)
export const TRIM: Partial<Grade> = { exposure: 0.8, gamma: 3.5, lift: 0.2, contrast: 1.35, sat: 0.7, gain: 1.9 };

/** The image-based light, one map per kind (soft fill and gloss). */
export function skyLight(renderer: THREE.WebGLRenderer): Record<EnvKind, THREE.Texture> {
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
    space: env('#4a3a8a', '#2a2460', '#120e30', [[SUN_DIR, '#fff0d0', 7, 2.4], [new THREE.Vector3(0.3, -0.6, -0.5), '#f6b89a', 9, 1.0]]),
    glow: env('#b9c4f0', '#ffe2b8', '#e8a07e', [[new THREE.Vector3(0.3, 0.8, 0.4), '#fff2d0', 9, 2.4], [new THREE.Vector3(0, -1, 0), '#f6b89a', 12, 1.2]]),
    dark: env('#4a1a2a', '#2a0e1a', '#0a0408', [[new THREE.Vector3(0, 1, 0), '#ff9a6a', 8, 1.2]]),
    metal: env('#fff4dc', '#ffd8a0', '#e0a060', [[new THREE.Vector3(0.2, 1, 0.3), '#ffffff', 9, 2.4], [new THREE.Vector3(0, -1, 0), '#fff0c0', 9, 2.0]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [new THREE.Vector3(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
  };
}

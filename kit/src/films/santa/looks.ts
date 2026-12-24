// The Santa film's light: a snowy village under the aurora, the night side of the Earth, a sky that goes from dusk to
// space, a firelit room, days that race past a cookie mountain, a lamplit workshop.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
const SUN_DIR = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();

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
const SKY: SkyLook = { top: '#28306e', bottom: '#6a68b0', neb: 0, nebA: '#c3b1e1', nebB: '#f6b89a', stars: 0, dark: 0, darkY: -0.05, band: 0, bandCol: '#ffcf9a', bandY: 0.05, cells: 0 };
const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
const BASE: Look = {
  hemiSky: '#9ad0e8', hemiGround: '#7a80c8', hemi: 1.05, envKind: 'space', env: 0.6,
  key: 1.05, keyColor: '#c4dcff', keyDir: dir(-0.4, 0.8, 0.6),
  fog: '#2a3a78', fogDensity: 0.008, clear: '#2a3a78',
  tint: [1.0, 0.95, 0.94],
  ink: 0.9, bloom: 0.25, bloomThreshold: 1.0,
  grade: { exposure: 1.02, lift: 0.5, gain: 1.3, gamma: 0.8, sat: 0.85, contrast: 0.95, liftTint: [1.0, 0.95, 1.05] },
  shadow: [0, 0, 16, 1], sky: { ...SKY, top: '#141c54', bottom: '#4a6a9c', stars: 1.0, neb: 0.4 },
  snow: 0.8, snowSpeed: 0.5, snowColor: '#f4f8ff', snowSize: 0.7,
};
/** the village at night: snow light, lit windows */
export const VILL_L: Look = { ...BASE, shadow: [0, 2, 17, 2] };
/** the plain from above */
export const PLAIN_L: Look = { ...BASE, fogDensity: 0.0052, fog: '#33458c', shadow: [400, -16, 40, 0], snow: 0.35 };
/** out in space beside the Earth: the sun at the left */
export const GLOBE_L: Look = { ...BASE, hemiSky: '#a8b8f0', hemiGround: '#6a62a8', hemi: 0.75, key: 2.2, keyColor: '#fff0d0', keyDir: dir(-1, 0.3, 0.42), fogDensity: 0, shadow: [800, 0, 8, 1], snow: 0, sky: { ...SKY, top: '#1a1c5c', bottom: '#3a2c74', stars: 1.0, neb: 1.0 } };
/** the speed ruler: dusk at the bottom, space at the top (film.ts blends by height) */
export const RULER_L: Look = { ...BASE, hemiGround: '#8a88d0', key: 1.4, fogDensity: 0.004, shadow: [1200, 0, 9, 2], snow: 0.3, sky: { ...SKY, top: '#26307c', bottom: '#8a7ac0', stars: 0.8, neb: 0.5 } };
export const HIGH_L: Look = { ...RULER_L, shadow: [1200, 0, 9, 30], snow: 0, sky: { ...SKY, top: '#141850', bottom: '#3c3a8c', stars: 1.0, neb: 0.9 } };
export const AIR_L: Look = { ...HIGH_L, shadow: [1200, 0, 9, 72], key: 1.5, keyColor: '#fff0dc', keyDir: dir(-0.4, 0.7, 0.7) };
export const BLOCK_L: Look = { ...BASE, shadow: [1600, 1, 13, 7], key: 1.15, hemi: 1.1, snow: 0.7 };
/** the living room: firelight and a tree */
export const LIVING_L: Look = { ...BASE, hemiSky: '#ffe8dc', hemiGround: '#d09a88', hemi: 0.9, envKind: 'warm', env: 0.6, key: 1.25, keyColor: '#ffe6c4', keyDir: dir(0.4, 0.8, 0.75), fog: '#28306e', fogDensity: 0, clear: '#28306e', tint: [1.0, 0.97, 0.94], grade: { ...BASE.grade, exposure: 0.74 }, shadow: [2000, -0.5, 6, 1.5], snow: 0.1, snowSpeed: 0.05, snowColor: '#ffe0a8', snowSize: 0.35, sky: SKY };
/** the cookie mountain by day and by night (the days race past: film.ts blends) */
export const HEAP_D: Look = { ...BASE, hemiSky: '#eaf4ff', hemiGround: '#d8c4b0', hemi: 1.0, envKind: 'glow', key: 1.7, keyColor: '#fff2dc', keyDir: dir(-0.45, 0.75, 0.75), tint: [1, 0.99, 0.97], fog: '#cfe4f8', fogDensity: 0.005, clear: '#cfe4f8', grade: { ...BASE.grade, exposure: 0.62 }, shadow: [2400, -4, 21, 4], snow: 0.3, sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' } };
export const HEAP_N: Look = { ...HEAP_D, hemiSky: '#9ad0e8', hemiGround: '#8a80c8', hemi: 1.05, key: 1.1, keyColor: '#c4dcff', tint: [1, 0.96, 0.96], fog: '#33458c', clear: '#33458c', grade: { ...BASE.grade, exposure: 0.95 }, sky: { ...SKY, top: '#141c54', bottom: '#4a6a9c', stars: 1.0, neb: 0.4 } };
export const HALL_L: Look = { ...LIVING_L, hemiGround: '#d0a080', key: 1.35, shadow: [2800, -0.5, 6, 1.5], grade: { ...BASE.grade, exposure: 0.76 } };
/** the yard at the pole */
export const YARD_L: Look = { ...BASE, hemi: 1.15, shadow: [3200, 0, 12, 1], fogDensity: 0.0075, fog: '#3a4e98' };
/** The film-wide trim (the tunnel film's, already measured against the references). */
export const TRIM: Partial<Grade> = { exposure: 0.8, gamma: 2.35, lift: 0.134, contrast: 1.35, sat: 0.8, gain: 0.95 };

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

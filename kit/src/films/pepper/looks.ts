// The pepper film's light: a sunny festival, the inside of a mouth, a brain on alert, a desert evening, a hospital at night, a jungle.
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
/** the festival in the sun; the same with a fire's glow */
export const DAY_L: Look = { ...BASE, hemiSky: '#eaf4ff', hemiGround: '#d8c4b0', hemi: 1.0, envKind: 'glow', key: 1.7, keyColor: '#fff2dc', keyDir: dir(-0.45, 0.75, 0.75), tint: [1, 0.99, 0.97], fog: '#cfe4f8', fogDensity: 0.005, clear: '#cfe4f8', grade: { ...BASE.grade, exposure: 0.6 }, shadow: [0, -1, 9, 1], snow: 0.12, snowSpeed: 0.12, snowSize: 0.35, sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' } };
export const HOT_L: Look = { ...DAY_L, hemiSky: '#ffd8b8', hemiGround: '#e08a70', key: 1.45, keyColor: '#ffc890', fog: '#f0a088', clear: '#f0a088', sky: { ...SKY, top: '#f08a90', bottom: '#ffd8a0' } };
export const EVE_L: Look = { ...DAY_L, hemiSky: '#ffe4d8', hemiGround: '#b090b8', keyColor: '#ffd0a0', keyDir: dir(-0.65, 0.5, 0.6), fog: '#f8c8b8', clear: '#f8c8b8', sky: { ...SKY, top: '#7a94e4', bottom: '#ffdcb0' } };
export const BOARD_L: Look = { ...BASE, hemiSky: '#fff2e4', hemiGround: '#d8a890', hemi: 0.95, envKind: 'glow', env: 0.6, key: 1.6, keyColor: '#fff0d4', keyDir: dir(0.4, 0.8, 0.75), fog: '#cfe4f8', fogDensity: 0, clear: '#cfe4f8', tint: [1.0, 0.98, 0.95], grade: { ...BASE.grade, exposure: 0.62 }, shadow: [400, -0.5, 6, 1.5], snow: 0.08, snowSpeed: 0.05, snowColor: '#fff0c8', snowSize: 0.3, sky: SKY };
export const MOUTH_L: Look = { ...BOARD_L, hemiSky: '#ffe0dc', hemiGround: '#c86a84', hemi: 0.95, key: 1.3, keyColor: '#fff0e0', keyDir: dir(-0.25, 0.55, 1), shadow: [800, -0.5, 6, 1.5], snow: 0.1, sky: { ...SKY, top: '#c86a84', bottom: '#8a3a58' }, fog: '#a84a68', clear: '#8a3a58' };
export const BRAIN_L: Look = { ...BOARD_L, hemiSky: '#fff0f4', hemiGround: '#d890b8', keyDir: dir(-0.35, 0.75, 0.85), shadow: [1200, -0.5, 6, 2], fog: '#e8a0b4', clear: '#e8a0b4' };
export const BRAIN_F: Look = { ...BRAIN_L, hemiSky: '#ffb0a0', hemiGround: '#a04a70', hemi: 0.95, key: 1.05, keyColor: '#ff9a80' };
export const BRAIN_J: Look = { ...BRAIN_L, hemiSky: '#fff0c8', hemiGround: '#f0a890', key: 1.6, keyColor: '#ffe4a0' };
export const VOLC_L: Look = { ...EVE_L, hemiSky: '#ffe8d8', hemiGround: '#d89a80', shadow: [1600, -2, 9, 1], fog: '#f4b8a0', clear: '#f4b8a0', fogDensity: 0.004, sky: { ...SKY, top: '#7a70c8', bottom: '#ffc890' } };
export const WARD_L: Look = { ...BOARD_L, hemiSky: '#c4d0fc', hemiGround: '#8a80c0', hemi: 1.0, key: 1.0, keyColor: '#d4dcff', keyDir: dir(-0.4, 0.75, 0.8), shadow: [2000, -0.5, 6, 2], grade: { ...BASE.grade, exposure: 0.74 } };
export const JUNGLE_L: Look = { ...DAY_L, hemiSky: '#e4fce0', hemiGround: '#8ab88c', keyColor: '#fff4c4', shadow: [2400, -1, 8, 1], fog: '#c4ecd0', fogDensity: 0.03, clear: '#c4ecd0', sky: { ...SKY, top: '#8cd4c0', bottom: '#f4fcd4' }, snow: 0.4 };
export const VALLEY_L: Look = { ...DAY_L, grade: { ...BASE.grade, exposure: 0.5 }, shadow: [2800, 0, 8, 1], sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' } };
/** The film-wide trim (the tunnel film's, already measured against the references). */
export const TRIM: Partial<Grade> = { exposure: 0.70, gamma: 2.35, lift: 0.108, contrast: 1.35, sat: 0.84, gain: 0.98 };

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

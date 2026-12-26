// The lightning remake's light: a bright hill, a violet storm and its flashes, space, a kitchen, the inside of the body.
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
/** the hilltop: a bright day, the storm, the flash inside it, the morning after */
export const DAY_L: Look = { ...BASE, hemiSky: '#eaf4ff', hemiGround: '#d8c4b0', hemi: 1.0, envKind: 'glow', key: 1.7, keyColor: '#fff2dc', keyDir: dir(-0.45, 0.75, 0.75), tint: [1, 0.99, 0.97], fog: '#cfe4f8', fogDensity: 0.005, clear: '#cfe4f8', grade: { ...BASE.grade, exposure: 0.6 }, shadow: [0, -1, 11, 1], snow: 0.12, snowSpeed: 0.12, snowSize: 0.35, sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' } };
export const STORM_L: Look = { ...DAY_L, hemiSky: '#a8b4ec', hemiGround: '#7a70b0', hemi: 1.05, key: 1.15, keyColor: '#ccd4ff', tint: [0.96, 0.95, 1], fog: '#6a68a8', fogDensity: 0.007, clear: '#6a68a8', grade: { ...BASE.grade, exposure: 0.95 }, sky: { ...SKY, top: '#3a3a80', bottom: '#a08cc4' } };
export const FLASH_L: Look = { ...STORM_L, hemiSky: '#e4dcff', hemi: 1.2, key: 1.35, keyColor: '#f0e8ff', fog: '#a498e0', clear: '#a498e0', sky: { ...SKY, top: '#6a5cc0', bottom: '#d0c0f4' } };
export const DAWN_L: Look = { ...DAY_L, hemiSky: '#ffe4d8', hemiGround: '#b090b8', key: 1.7, keyColor: '#ffd0a0', keyDir: dir(-0.65, 0.5, 0.6), fog: '#f8c8b8', clear: '#f8c8b8', sky: { ...SKY, top: '#7ab4f4', bottom: '#ffdcb0' } };
export const ROAD_L: Look = { ...STORM_L, shadow: [1200, -1, 10, 1] };
export const ROAD_F: Look = { ...FLASH_L, shadow: [1200, -1, 10, 1] };
export const SUN_L: Look = { ...BASE, hemiSky: '#ffe0d0', hemiGround: '#8a70c0', hemi: 1.0, key: 1.6, keyColor: '#ffe8c8', keyDir: dir(-0.4, 0.6, 0.9), fogDensity: 0, grade: { ...BASE.grade, exposure: 0.9 }, shadow: [400, -1, 8, 2.5], snow: 0.3, snowSpeed: 0.05, snowSize: 0.4, sky: { ...SKY, top: '#241c60', bottom: '#5a4898', stars: 1.0, neb: 0.9 } };
export const PAN_L: Look = { ...BASE, hemiSky: '#fff2e4', hemiGround: '#d8a890', hemi: 0.95, envKind: 'glow', env: 0.6, key: 1.6, keyColor: '#fff0d4', keyDir: dir(0.4, 0.8, 0.75), fog: '#cfe4f8', fogDensity: 0, clear: '#cfe4f8', tint: [1.0, 0.98, 0.95], grade: { ...BASE.grade, exposure: 0.62 }, shadow: [800, -0.5, 6, 1.5], snow: 0.08, snowSpeed: 0.05, snowColor: '#fff0c8', snowSize: 0.3, sky: SKY };
export const SKIN_L: Look = { ...DAY_L, hemiSky: '#e8e4ff', hemiGround: '#e0a0a8', key: 1.5, keyDir: dir(-0.35, 0.6, 0.9), shadow: [1600, -1, 7, 1], fogDensity: 0, sky: { ...SKY, top: '#7a80c8', bottom: '#d8c8f0' }, snow: 0 };
export const ARM_L: Look = { ...DAY_L, hemiSky: '#f0ecff', key: 1.6, shadow: [2000, -0.5, 7, 2], grade: { ...BASE.grade, exposure: 0.58 }, sky: { ...SKY, top: '#8a94d8', bottom: '#f4dcec' } };
export const HEART_L: Look = { ...PAN_L, hemiSky: '#fff0ec', hemiGround: '#e08a94', keyDir: dir(-0.4, 0.7, 0.85), shadow: [2400, 0, 7, 2.5], fog: '#e88f9a', clear: '#e88f9a' };
export const HEART_D: Look = { ...HEART_L, hemiSky: '#9a94c8', hemiGround: '#7a5078', hemi: 0.8, key: 0.75, keyColor: '#b8b4e8', grade: { ...BASE.grade, exposure: 0.62 } };
export const TEN_L: Look = { ...STORM_L, shadow: [2800, -1, 9, 2], fogDensity: 0.003 };
/** The film-wide trim (the tunnel film's, already measured against the references). */
export const TRIM: Partial<Grade> = { exposure: 0.71, gamma: 2.35, lift: 0.108, contrast: 1.35, sat: 0.86, gain: 0.94 };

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

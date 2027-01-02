// The screaming film's light: a bright slope, a night fair, a warm bakery, a grey storm, a blue hole in the snow, a violet dusk.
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
const IN: Look = { ...BASE, hemiSky: '#fff2e4', hemiGround: '#d8a890', hemi: 0.95, envKind: 'glow', env: 0.6, key: 1.6, keyColor: '#fff0d4', keyDir: dir(-0.35, 0.75, 0.85), fog: '#cfe4f8', fogDensity: 0, clear: '#cfe4f8', tint: [1.0, 0.98, 0.95], grade: { ...BASE.grade, exposure: 0.6 }, shadow: [0, -0.5, 7, 1.5], snow: 0.06, snowSpeed: 0.05, snowColor: '#fff0c8', snowSize: 0.3, sky: SKY };
const AIR: Look = { ...IN, hemiSky: '#eaf4ff', hemiGround: '#d0d0dc', key: 1.65, keyColor: '#fff2dc', fog: '#a8cce8', fogDensity: 0.0022, clear: '#a8cce8', sky: { ...SKY, top: '#3c7cc8', bottom: '#d8e8f0' }, grade: { ...BASE.grade, exposure: 0.48 } };
const at = (x: number, L: Partial<Look> = {}): Look => ({ ...IN, shadow: [x, -0.5, 7, 1.5], ...L });
const DAY: Look = { ...AIR, hemiGround: '#c8d0ec', key: 1.45, fog: '#ccd8ec', fogDensity: 0.006, clear: '#ccd8ec', sky: { ...AIR.sky, top: '#70b0e8', bottom: '#dce8f0' }, grade: { ...BASE.grade, exposure: 0.49 }, snow: 0.3, snowSpeed: 0.35, snowColor: '#ffffff', snowSize: 0.5 };
const out = (x: number, L: Partial<Look> = {}): Look => ({ ...DAY, shadow: [x, -1, 8, 1.5], ...L });
/** light from the side, so every shape has a bright and a dark face */
const SIDE: Partial<Look> = { keyDir: dir(-0.62, 0.7, 0.62) };
const ROOM: Partial<Look> = { ...SIDE, hemi: 1.7, hemiSky: '#fff6ea', hemiGround: '#ecc8b0', key: 1.5, fog: '#e8e0e4', fogDensity: 0.012, clear: '#ccd8ec', sky: { ...SKY, top: '#70b0e8', bottom: '#e4ecf4' } };
const OPEN: Partial<Look> = { ...SIDE, hemi: 0.95, fogDensity: 0.011 };
export const SLOPE_L = out(0, { ...OPEN, keyColor: '#fff8ee', hemiSky: '#e4f0ff', hemiGround: '#ccd6f4' });
/** the same slope at the end of the day */
export const DUSK_L = out(0, { hemiSky: '#ffdcd0', hemiGround: '#b0a8dc', keyColor: '#ffc890', keyDir: dir(0.55, 0.5, 0.75), fog: '#f0c4b8', clear: '#f0c4b8', sky: { ...SKY, top: '#9498e0', bottom: '#ffd0a8' }, snow: 0.15 });
export const FAIR_L = out(400, { hemiSky: '#a8b4f0', hemiGround: '#8c88cc', hemi: 0.85, key: 0.85, keyColor: '#ffd8b4', fog: '#3c4488', clear: '#3c4488', sky: { ...SKY, top: '#2c3884', bottom: '#7070c0', stars: 1.0, neb: 0.3 }, grade: { ...BASE.grade, exposure: 0.66 }, snow: 0.6, ...OPEN });
export const CAKE_L = at(800, { hemiSky: '#fff4e8', grade: { ...BASE.grade, exposure: 0.46 }, ...ROOM });
export const RIDGE_L = out(1200, { hemiSky: '#dce4f4', key: 1.15, keyColor: '#ffe8d4', fog: '#a8b0d0', clear: '#a8b0d0', sky: { ...SKY, top: '#8c9ccc', bottom: '#d4d8e8' }, grade: { ...BASE.grade, exposure: 0.55 }, snow: 0.5, ...OPEN });
export const RUN_L = out(1600, { hemiSky: '#dce4f4', key: 1.2, keyColor: '#ffe8d4', fog: '#b0b8d8', clear: '#b0b8d8', sky: { ...SKY, top: '#8c9ccc', bottom: '#d4d8e8' }, grade: { ...BASE.grade, exposure: 0.52 }, snow: 0.6, snowSpeed: 0.8, ...OPEN });
export const LINE_L = at(2000, { hemiSky: '#e8eef4', keyColor: '#ffecd0', grade: { ...BASE.grade, exposure: 0.5 }, ...ROOM });
export const UNDER_L = at(2400, { hemiSky: '#c4d4ff', hemiGround: '#8c98d0', hemi: 0.95, key: 1.0, keyColor: '#dce4ff', shadow: [2400, -0.5, 7, 2], sky: { ...SKY, top: '#8c9ccc', bottom: '#d4d8e8' }, grade: { ...BASE.grade, exposure: 0.6 }, ...SIDE });
export const STAND_L = out(2800, { sky: { ...SKY, top: '#5c94cc', bottom: '#e8e0dc' }, ...OPEN, keyColor: '#fff8ee', hemiGround: '#ccd6f4' });
export const SHOP_L = at(3200, { hemiSky: '#f4f4ff', keyColor: '#ffeed8', grade: { ...BASE.grade, exposure: 0.46 }, ...ROOM, hemi: 1.45 });
// the white dog stands right under the lamp: less light, so its nose keeps its shading
export const NOSE_L: Look = { ...SHOP_L, key: 1.15, hemi: 1.3, grade: { ...SHOP_L.grade, exposure: 0.44 } };
export const SEARCH_L = out(3600, { hemiSky: '#c8c4f0', hemiGround: '#9c9cd8', hemi: 0.95, key: 1.05, keyColor: '#ffc8a0', shadow: [3600, -1, 8, 3], fog: '#8c88c0', clear: '#8c88c0', sky: { ...SKY, top: '#5860b4', bottom: '#d8a0a8', stars: 0.5 }, grade: { ...BASE.grade, exposure: 0.58 }, snow: 0.7, ...OPEN });
/** The film-wide trim (the tunnel film's, already measured against the references). */
export const TRIM: Partial<Grade> = { exposure: 0.70, gamma: 2.35, lift: 0.07, contrast: 1.35, sat: 0.84, gain: 1.15 };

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

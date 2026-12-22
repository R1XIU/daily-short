// The T. rex film's light: a mint morning on the track, a coral sunset beach, a lilac canyon, green forest shade, studios.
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
const D3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
/** the track: a bright mint morning */
export const TRACK_L: Look = {
  hemiSky: '#eaf6ff', hemiGround: '#b8dca8', hemi: 0.9, envKind: 'glow', env: 0.7,
  key: 2.0, keyColor: '#fff0d0', keyDir: SUN_DIR,
  fog: '#d8efe6', fogDensity: 0.006, clear: '#d8efe6',
  tint: [1, 0.98, 0.95],
  ink: 0.9, bloom: 0.25, bloomThreshold: 1.0,
  grade: { exposure: 0.44, lift: 0.5, gain: 1.4, gamma: 1.22, sat: 0.91, contrast: 1.05, liftTint: [1.0, 0.95, 1.05] },
  shadow: [0, -4, 22, 0],
  sky: { ...SKY, top: '#58b4c8', bottom: '#fbeccc' },
  snow: 0.25, snowSpeed: 0.3, snowColor: '#fffbe8', snowSize: 0.5,
};
/** the beach: a low coral sun behind, lilac shade */
export const BEACH_L: Look = {
  ...TRACK_L,
  hemiSky: '#ffd8d8', hemiGround: '#e8a890', hemi: 1.0,
  key: 1.9, keyColor: '#ffd0a0', keyDir: D3(-0.75, 0.5, 0.5),
  fog: '#f8b8a8', fogDensity: 0.005, clear: '#f8b8a8',
  tint: [1.02, 0.96, 0.92],
  shadow: [800, -3, 20, 0],
  sky: { ...SKY, top: '#8a78c8', bottom: '#ffc49a' },
  snow: 0.3, snowSpeed: 0.2, snowColor: '#fff0d8', snowSize: 0.5,
};
/** the canyon road: noon, peach and lilac */
export const ROAD_L: Look = {
  ...TRACK_L,
  hemiSky: '#f4ecff', hemiGround: '#f0c0a0', hemi: 0.9,
  key: 2.0, keyColor: '#fff2dc', keyDir: D3(-0.5, 0.7, 0.6),
  fog: '#f6dcd8', fogDensity: 0.005, clear: '#f6dcd8',
  shadow: [1200, -4, 20, 0],
  sky: { ...SKY, top: '#7fa4e4', bottom: '#fbe0d0' },
  snow: 0.2, snowSpeed: 0.3, snowColor: '#ffeedd', snowSize: 0.5,
};
/** the flower meadow from above */
export const MEADOW_L: Look = { ...TRACK_L, shadow: [1600, 0, 16, 0], keyDir: D3(-0.6, 0.7, 0.3), fogDensity: 0.0, hemiGround: '#f4c0cc', snow: 0 };
/** the forest: green shade with warm shafts */
export const FOREST_L: Look = {
  ...TRACK_L,
  hemiSky: '#d8f4e4', hemiGround: '#7ab89a', hemi: 1.0,
  key: 1.7, keyColor: '#ffeebc', keyDir: D3(-0.35, 0.85, 0.5),
  fog: '#9ad0b8', fogDensity: 0.018, clear: '#9ad0b8',
  shadow: [2000, -4, 20, 0],
  grade: { ...TRACK_L.grade, exposure: 0.5 },
  sky: { ...SKY, top: '#8ccfb4', bottom: '#c4e8cc' },
  snow: 0.7, snowSpeed: 0.4, snowColor: '#fff6c8', snowSize: 0.7,
};
/** the butter studio round the seesaw */
export const SCALES_L: Look = {
  ...TRACK_L,
  hemiSky: '#ffffff', hemiGround: '#f0d8a0', hemi: 1.0,
  key: 1.7, keyColor: '#fff6e4', keyDir: D3(-0.4, 0.7, 0.7),
  fog: '#f8e4a8', fogDensity: 0.0, clear: '#f8e4a8',
  shadow: [3000, -2, 14, 2],
  grade: { ...TRACK_L.grade, exposure: 0.4, sat: 0.86 },
  sky: { ...SKY, top: '#ffe49c', bottom: '#fff4d8' },
  snow: 0,
};
/** the outdoor cinema: a lilac night */
export const CINEMA_L: Look = {
  ...TRACK_L,
  hemiSky: '#a8b0f4', hemiGround: '#7a70b8', hemi: 1.1, envKind: 'space', env: 0.7,
  key: 1.3, keyColor: '#ffe6c0', keyDir: D3(0.2, 0.6, 0.8),
  fog: '#3a3a78', fogDensity: 0.012, clear: '#3a3a78',
  tint: [0.96, 0.95, 1.04],
  shadow: [3300, 0, 12, 0],
  grade: { ...TRACK_L.grade, exposure: 0.8 },
  sky: { ...SKY, top: '#2a2a70', bottom: '#8a6ab8', stars: 1.0, neb: 0.6 },
  snow: 0.5, snowSpeed: -0.2, snowColor: '#ffeaa0', snowSize: 0.8,
};
/** the lab */
export const LAB_L: Look = {
  ...TRACK_L,
  hemiSky: '#ffffff', hemiGround: '#b8dccc', hemi: 1.0,
  key: 1.6, keyColor: '#fff8ec', keyDir: D3(-0.4, 0.7, 0.8),
  fog: '#c8ecdc', fogDensity: 0.0, clear: '#c8ecdc',
  shadow: [3600, 0, 8, 0],
  grade: { ...TRACK_L.grade, exposure: 0.42 },
  snow: 0,
};
/** the X-ray: deep blue, the bones bright */
export const XRAY_L: Look = {
  ...TRACK_L,
  hemiSky: '#c8dcff', hemiGround: '#5a6ac8', hemi: 1.0, envKind: 'space', env: 0.6,
  key: 1.4, keyColor: '#f0f6ff', keyDir: D3(-0.4, 0.6, 0.8),
  fog: '#141e54', fogDensity: 0.012, clear: '#141e54',
  shadow: [3900, 0, 12, 0],
  grade: { ...TRACK_L.grade, exposure: 0.8 },
  sky: { ...SKY, top: '#101a50', bottom: '#2a3a88' },
  snow: 0.3, snowSpeed: 0.2, snowColor: '#a8d4ff', snowSize: 0.6,
};
/** The film-wide trim (the Earth film's v5, measured against the references); each look sets its own exposure on top. */
// This film's own trim: gentler than the tunnel's (its gamma turned the lilac hide navy), so the pastels stay pastel.
export const TRIM: Partial<Grade> = { exposure: 1.32, gamma: 2.9, lift: 0.035, contrast: 1.4, sat: 0.7, gain: 0.725 };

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

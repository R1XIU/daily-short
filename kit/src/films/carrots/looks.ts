// The carrots film's light: a sunny kitchen, a moonlit hall, a market whose days race past, warm soil, the inside of the
// body, a lagoon at sunset, a night sky, a lamplit corner of 1940, a garden from day to night.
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
/** rooms by day: the kitchen, the bathroom */
export const KITCH_L: Look = { ...BASE, hemiSky: '#fff2e4', hemiGround: '#d8a890', hemi: 0.95, envKind: 'glow', env: 0.6, key: 1.6, keyColor: '#fff0d4', keyDir: dir(0.4, 0.8, 0.75), fog: '#cfe4f8', fogDensity: 0, clear: '#cfe4f8', tint: [1.0, 0.98, 0.95], grade: { ...BASE.grade, exposure: 0.62 }, shadow: [0, -0.5, 6, 1.5], snow: 0.08, snowSpeed: 0.05, snowColor: '#fff0c8', snowSize: 0.3, sky: SKY };
export const BATH_L: Look = { ...KITCH_L, hemiSky: '#eef6ff', hemiGround: '#c8b8d8', keyColor: '#fff6e6', keyDir: dir(-0.35, 0.8, 0.8), shadow: [1200, -0.5, 6, 1.5] };
/** the hall at night: moonlight on the stripes */
export const HALL_L: Look = { ...BASE, hemiSky: '#a8b4f4', hemiGround: '#7a6ab8', hemi: 0.95, env: 0.55, key: 1.25, keyColor: '#c0ccff', keyDir: dir(-0.5, 0.75, 0.7), fogDensity: 0, tint: [0.92, 0.9, 1.0], grade: { ...BASE.grade, exposure: 1.0 }, shadow: [400, -0.3, 7, 1.5], snow: 0.1, snowSpeed: 0.05, snowSize: 0.3 };
/** outdoors by day: the market, the garden, the lagoon */
export const MARKET_D: Look = { ...BASE, hemiSky: '#eaf4ff', hemiGround: '#d8c4b0', hemi: 1.0, envKind: 'glow', key: 1.7, keyColor: '#fff2dc', keyDir: dir(-0.45, 0.75, 0.75), tint: [1, 0.99, 0.97], fog: '#cfe4f8', fogDensity: 0.005, clear: '#cfe4f8', grade: { ...BASE.grade, exposure: 0.6 }, shadow: [800, -2, 12, 2], snow: 0.12, snowSpeed: 0.12, snowSize: 0.35, sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' } };
export const MARKET_N: Look = { ...MARKET_D, hemiSky: '#9ad0e8', hemiGround: '#8a80c8', hemi: 1.05, key: 1.1, keyColor: '#c4dcff', tint: [0.96, 0.95, 1], fog: '#33458c', clear: '#33458c', grade: { ...BASE.grade, exposure: 0.85 }, sky: { ...SKY, top: '#141c54', bottom: '#4a6a9c', stars: 1.0, neb: 0.4 } };
export const GARDEN_D: Look = { ...MARKET_D, shadow: [1600, -0.5, 10, 0] };
export const GARDEN_E: Look = { ...GARDEN_D, hemiSky: '#ffd8c4', hemiGround: '#b088b0', key: 1.7, keyColor: '#ffbe88', keyDir: dir(0.7, 0.42, 0.6), fog: '#f0a88c', clear: '#f0a88c', sky: { ...SKY, top: '#7a6ac0', bottom: '#ffc48c' } };
export const GARDEN_N: Look = { ...MARKET_N, grade: { ...BASE.grade, exposure: 0.62 }, shadow: [1600, -0.5, 10, 0] };
/** the soil: warm, lit from the front */
export const SOIL_L: Look = { ...GARDEN_D, hemiSky: '#ffe8d0', hemiGround: '#d0906c', keyDir: dir(-0.35, 0.5, 0.9), shadow: [1600, 1, 7, -2] };
export const BODY_L: Look = { ...KITCH_L, hemiSky: '#fff0ec', hemiGround: '#e08a94', keyDir: dir(-0.4, 0.7, 0.85), shadow: [2005, 0, 12, 3], fog: '#e88f9a', clear: '#e88f9a', snow: 0.25, snowColor: '#ffd8d0' };
export const LAG_L: Look = { ...MARKET_D, hemiSky: '#ffe4e0', hemiGround: '#a8a0d0', key: 1.8, keyColor: '#ffd8a8', keyDir: dir(-0.6, 0.55, 0.65), fog: '#f8c8c0', fogDensity: 0.012, clear: '#f8c8c0', shadow: [2400, -2, 10, 1], sky: { ...SKY, top: '#8a7ac8', bottom: '#ffd0a0' } };
export const EYE_L: Look = { ...KITCH_L, hemiSky: '#ffeef8', hemiGround: '#a890d0', shadow: [2800, -0.5, 7, 2.5], grade: { ...BASE.grade, exposure: 0.68 } };
/** the night sky over the clouds; the lamplit newspaper corner; inside the plane */
export const SKY_L: Look = { ...BASE, shadow: [800, -14, 16, 62], key: 1.7, hemi: 1.1, fogDensity: 0.004, fog: '#4a569c', clear: '#3a4a8c', snow: 0.3, snowSpeed: 0.3, sky: { ...SKY, top: '#1a2468', bottom: '#5a70b0', stars: 1.0, neb: 0.6 } };
export const PRESS_L: Look = { ...BASE, hemiSky: '#c8b8e8', hemiGround: '#a080a8', hemi: 1.0, envKind: 'warm', key: 1.35, keyColor: '#e0d8ff', keyDir: dir(0.4, 0.8, 0.75), fogDensity: 0, tint: [1, 0.96, 0.95], grade: { ...BASE.grade, exposure: 0.95 }, shadow: [3200, 0, 7, 2] };
export const PLANE_L: Look = { ...BASE, hemiSky: '#c8e0e0', hemiGround: '#7a80a8', hemi: 1.0, key: 1.35, keyColor: '#ffeeda', keyDir: dir(-0.3, 0.75, 0.9), fogDensity: 0, tint: [0.98, 0.99, 0.96], grade: { ...BASE.grade, exposure: 0.84 }, shadow: [3600, 0, 7, 1.5], snow: 0.1, snowSpeed: 0.05, snowSize: 0.3 };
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

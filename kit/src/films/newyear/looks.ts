// The New Year film's light: a blue square full of lamps, warm rooms, two islands at night, a beach at sundown, open sky.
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
/** a night with a party in it: a blue sky, stars, warm light from the lamps */
const EVE: Look = { ...IN, hemiSky: '#c8ccfc', hemiGround: '#b890b0', hemi: 1.0, key: 1.35, keyColor: '#ffe0c4', keyDir: dir(-0.35, 0.75, 0.85), fog: '#8088c8', fogDensity: 0.006, clear: '#8088c8', sky: { ...SKY, top: '#38449c', bottom: '#a898d4', stars: 0.8 }, grade: { ...BASE.grade, exposure: 0.76 } };
export const SQUARE_L: Look = { ...EVE, shadow: [0, -1, 9, 1.5] };
export const LIVING_L: Look = { ...IN, shadow: [400, -0.5, 7, 1.5], key: 1.35, keyColor: '#ffe4c4' };
export const GLOBE_L: Look = { ...IN, hemiSky: '#d4dcff', hemiGround: '#a898d0', key: 1.7, keyColor: '#fff0dc', keyDir: dir(-0.4, 0.55, 0.9), shadow: [800, -1, 7, 2.5], fog: '#5058a8', clear: '#5058a8', sky: { ...SKY, top: '#38408c', bottom: '#7c78c4', stars: 1.0, neb: 0.4, nebA: '#c3b1e1', nebB: '#f6b89a' }, grade: { ...BASE.grade, exposure: 0.68 } };
export const NIGHT_L = (x: number): Look => ({ ...EVE, shadow: [x, -1, 8, 1.5], sky: { ...EVE.sky, top: '#3c50a4', bottom: '#b8a4d8' } });
export const TOKYO_L: Look = { ...EVE, hemiGround: '#d09098', shadow: [2000, -1, 8, 1.5], sky: { ...EVE.sky, top: '#40409c', bottom: '#d8a0c0' } };
export const CABIN_L: Look = { ...IN, shadow: [2400, -0.5, 7, 1.5] };
export const AIRPORT_L: Look = { ...IN, hemiSky: '#eef4ff', shadow: [2800, -0.5, 8, 1.5] };
export const HAWAII_L: Look = { ...IN, hemiSky: '#f4e0f4', hemiGround: '#e8b498', key: 1.55, keyColor: '#ffe4c0', shadow: [3200, -1, 8, 1.5], fog: '#f0c0b0', fogDensity: 0.004, clear: '#f0c0b0', sky: { ...SKY, top: '#7c84d4', bottom: '#fcc8a0' }, grade: { ...BASE.grade, exposure: 0.6 } };
export const SEA_L: Look = { ...IN, hemiSky: '#eaf4ff', hemiGround: '#b8d0e0', key: 1.7, keyColor: '#fff2dc', shadow: [3600, -1, 9, 1], fogDensity: 0.004, sky: { ...SKY, top: '#58a4dc', bottom: '#fbeccc' }, grade: { ...BASE.grade, exposure: 0.55 } };
export const STATION_L: Look = { ...IN, hemiSky: '#e8ecff', hemiGround: '#c4b0d0', shadow: [4000, -0.5, 7, 2] };
export const DATES_L: Look = { ...IN, shadow: [4400, -0.5, 7, 1.5] };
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

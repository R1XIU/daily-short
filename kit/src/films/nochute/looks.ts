// The no-parachute film's light: thin blue air, warm low air, a night with a fire in it, a park, a lake, snow, a desert.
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
export const SKY_L: Look = { ...AIR, shadow: [0, 0, 8, 1.5], sky: { ...AIR.sky, top: '#2c60b8', bottom: '#8cc4ec' } };
export const SKY2_L: Look = { ...AIR, shadow: [0, 0, 8, 1.5], fogDensity: 0.0026, fog: '#b8d4e4', clear: '#b8d4e4', keyColor: '#ffe8c8', sky: { ...AIR.sky, top: '#3c88d8', bottom: '#f4dcb8' } };
export const NIGHT_L = (x: number): Look => ({ ...IN, hemiSky: '#c8ccfc', hemiGround: '#a890b8', hemi: 1.0, key: 1.35, keyColor: '#ffdcc0', fog: '#6870b0', fogDensity: 0.007, clear: '#6870b0', shadow: [x, -1, 8, 1.5], sky: { ...SKY, top: '#38449c', bottom: '#a090cc', stars: 0.8 }, grade: { ...BASE.grade, exposure: 0.74 } });
export const CABIN_L: Look = { ...IN, shadow: [700, -0.5, 7, 1.5] };
export const SCALE_L: Look = { ...AIR, shadow: [1100, -0.5, 7, 1.5], fogDensity: 0.002, sky: { ...AIR.sky, top: '#3464b4', bottom: '#e4ecec' } };
export const TOWER_L: Look = { ...AIR, shadow: [1500, 0, 8, 1.5], fogDensity: 0.012, fog: '#e4d4d4', clear: '#e4d4d4', keyColor: '#ffe4c0', sky: { ...AIR.sky, top: '#6c9cd8', bottom: '#f8d8c0' } };
export const PARK_L: Look = { ...AIR, shadow: [1900, -1, 8, 1.5], keyColor: '#ffeccc', fogDensity: 0.004 };
export const LAKE_L: Look = { ...AIR, shadow: [2300, -1, 8, 1.5], sky: { ...AIR.sky, top: '#6ca4d8', bottom: '#fce4d0' } };
export const WOODS_L: Look = { ...AIR, hemiGround: '#c8d0ec', shadow: [2700, -1, 8, 1.5], key: 1.45, fog: '#ccd8ec', fogDensity: 0.012, clear: '#ccd8ec', sky: { ...AIR.sky, top: '#8cb0d8', bottom: '#e8e4ec' }, grade: { ...BASE.grade, exposure: 0.46 } };
export const WNIGHT_L: Look = { ...NIGHT_L(2700), hemiGround: '#8c90cc', hemi: 0.75, key: 0.95, fogDensity: 0.012, grade: { ...BASE.grade, exposure: 0.62 } };
export const NET_L: Look = { ...AIR, hemiGround: '#e8b498', keyColor: '#ffe4bc', shadow: [3100, -1, 8, 1.5], fog: '#f0d0b0', fogDensity: 0.004, clear: '#f0d0b0', sky: { ...AIR.sky, top: '#5c98d4', bottom: '#fcdcb4' }, grade: { ...BASE.grade, exposure: 0.48 } };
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

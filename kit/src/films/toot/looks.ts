// The held-in fart film's light: a warm library, a pink gut, a red vein, a mint clinic, a blue night, a bright cabin, 1969, a capsule, a garden.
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
const DAYSKY: SkyLook = { ...SKY, top: '#4c94d8', bottom: '#f0e4d8' };
const RM = (x: number, L: Partial<Look> = {}): Look => at(x, { sky: DAYSKY, shadow: [x, -3, 12, 1.5], keyDir: dir(-0.62, 0.8, 0.62), fog: '#e8d4c4', fogDensity: 0.016, clear: '#cfe4f8', ...L });
export const LIB_L = RM(0, { hemiSky: '#fff4e4', hemiGround: '#f0c8a8', hemi: 1.9, keyColor: '#ffe4b8', key: 1.5, grade: { ...BASE.grade, exposure: 0.56 } });
export const GUT_L = RM(400, { hemiSky: '#ffe8e0', hemiGround: '#e8a0a8', hemi: 1.6, clear: '#c87480', sky: { ...SKY, top: '#c87480', bottom: '#c87480' }, keyColor: '#ffe8d8', key: 1.5, fog: '#d88890', fogDensity: 0.03, grade: { ...BASE.grade, exposure: 0.56 } });
export const JARS_L = RM(800, { hemiSky: '#f4f0ff', hemiGround: '#c8b8e0', hemi: 1.8, key: 1.5, fog: '#d4cce8', grade: { ...BASE.grade, exposure: 0.54 } });
export const VEIN_L = RM(1200, { hemiSky: '#ffe4dc', hemiGround: '#d88080', hemi: 1.6, clear: '#a84048', sky: { ...SKY, top: '#a84048', bottom: '#a84048' }, keyColor: '#ffe4d4', key: 1.4, fog: '#c85c60', fogDensity: 0.035, grade: { ...BASE.grade, exposure: 0.6 } });
export const CLINIC_L = RM(1600, { hemiSky: '#f4fcf4', hemiGround: '#c8d8d0', hemi: 1.7, keyColor: '#fff0d8', key: 1.5, fog: '#dcece4', grade: { ...BASE.grade, exposure: 0.5 } });
export const BED_L = RM(2000, { hemiSky: '#b8bcf0', hemiGround: '#9c90c4', hemi: 1.35, key: 1.0, keyColor: '#ffd8b4', keyDir: dir(-0.7, 0.7, 0.6), fog: '#7078b0', fogDensity: 0.014, clear: '#5058a0', sky: { ...SKY, top: '#1c2466', bottom: '#6a68b0', stars: 1.0, neb: 0.3 }, grade: { ...BASE.grade, exposure: 0.66 } });
export const PLANE_L = RM(2400, { hemiSky: '#f0f4ff', hemiGround: '#d4dcf4', hemi: 1.7, keyColor: '#fff0dc', key: 1.4, fog: '#dce4f4', grade: { ...BASE.grade, exposure: 0.54 } });
export const TEST_L = RM(2800, { hemiSky: '#fff0d8', hemiGround: '#e0b890', hemi: 1.6, keyColor: '#ffe4b4', key: 1.5, fog: '#f0dcc0', grade: { ...BASE.grade, exposure: 0.54 } });
export const SHIP_L = RM(3200, { hemiSky: '#dce4ff', hemiGround: '#b0a8d0', hemi: 1.4, key: 1.3, keyColor: '#ffe8d8', fog: '#8c98c0', fogDensity: 0.012, clear: '#101840', sky: { ...SKY, top: '#0c1238', bottom: '#1c2458', stars: 1.4, neb: 0.5 }, grade: { ...BASE.grade, exposure: 0.58 } });
export const GARDEN_L: Look = { ...AIR, shadow: [3600, -3, 12, 1.5], keyDir: dir(-0.6, 0.75, 0.6), keyColor: '#ffe8c0', hemi: 1.3, fogDensity: 0.01, fog: '#c4dcec', sky: { ...AIR.sky, top: '#4c94d8', bottom: '#e4eef0' } };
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

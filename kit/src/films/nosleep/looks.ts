// The no-sleep film's light: a lamplit den at night and by morning, the inside of a head, a studio, a kitchen, a sunset, a ward, a hall, a moonlit bedroom.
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
/** the den at night: blue from the window side, a warm lamp on the right */
export const DEN_L: Look = {
  hemiSky: '#c4ccf4', hemiGround: '#c08a70', hemi: 0.95, envKind: 'warm', env: 0.55,
  key: 1.25, keyColor: '#ffe0b4', keyDir: dir(0.5, 0.75, 0.75),
  fog: '#28306e', fogDensity: 0, clear: '#28306e',
  tint: [1.0, 0.96, 0.92],
  ink: 0.9, bloom: 0.25, bloomThreshold: 1.0,
  grade: { exposure: 0.8, lift: 0.5, gain: 1.3, gamma: 0.8, sat: 0.85, contrast: 0.95, liftTint: [1.0, 0.95, 1.05] },
  shadow: [0, -0.5, 5, 1.5], sky: SKY,
  snow: 0.15, snowSpeed: 0.05, snowColor: '#ffe0a8', snowSize: 0.35,
};
/** the den the next morning: pale, too bright */
export const DAYDEN_L: Look = { ...DEN_L, hemiSky: '#fff4e4', hemi: 1.0, envKind: 'glow', env: 0.6, key: 1.15, keyColor: '#fff0d4', keyDir: dir(-0.45, 0.7, 0.7), tint: [1, 0.98, 0.96], grade: { ...DEN_L.grade, exposure: 0.6 } };
/** inside the head: deep indigo, the lamps of the brain the brightest thing */
export const XRAY_L: Look = {
  ...DEN_L, hemiSky: '#e6e0ff', hemiGround: '#8a7ad0', hemi: 1.1, envKind: 'space', env: 0.6, key: 1.4, keyColor: '#fff0ec', keyDir: dir(-0.4, 0.6, 0.8),
  fog: '#1e1f5a', clear: '#1e1f5a', tint: [1, 1, 1], shadow: [1000, 0, 7, 0],
  grade: { ...DEN_L.grade, exposure: 0.9 }, sky: { ...SKY, top: '#20225e', bottom: '#4a3f8c', stars: 0.8, neb: 0.9 }, snow: 0,
};
/** the gumball studio: peach and even */
export const JAR_L: Look = { ...DAYDEN_L, hemiSky: '#ffffff', hemiGround: '#f0c0b0', hemi: 1.0, key: 1.6, keyDir: dir(-0.5, 0.75, 0.7), tint: [1, 1, 1], shadow: [1400, 0, 7, 2], grade: { ...DEN_L.grade, exposure: 0.52 }, snow: 0 };
export const KITCHEN_L: Look = { ...DAYDEN_L, hemiGround: '#f0d0a8', hemi: 0.95, key: 1.25, keyDir: dir(-0.6, 0.7, 0.75), shadow: [1800, -0.5, 5, 1.5], grade: { ...DEN_L.grade, exposure: 0.58, sat: 0.78 } };
/** 1964: a low orange sun behind, everything warm */
export const BEACH_L: Look = {
  ...DAYDEN_L, hemiSky: '#ffd9b8', hemiGround: '#e8a878', hemi: 1.2, env: 0.6, key: 1.8, keyColor: '#ffd29a', keyDir: dir(-0.6, 0.55, 0.65),
  fog: '#ffb98a', fogDensity: 0.004, clear: '#ffb98a', tint: [1.02, 0.95, 0.88], shadow: [2201, 0, 9, 1],
  grade: { ...DEN_L.grade, exposure: 0.62 }, sky: { ...SKY, top: '#6f7fd0', bottom: '#ffb27c' }, snow: 0,
};
export const WARD_L: Look = { ...DAYDEN_L, hemiSky: '#f4fffa', hemiGround: '#c8dcd0', hemi: 1.0, key: 1.5, keyDir: dir(0.5, 0.75, 0.75), shadow: [2600, -0.3, 5, 1.5], grade: { ...DEN_L.grade, exposure: 0.58 } };
export const HALL_L: Look = { ...DEN_L, hemiSky: '#ffe8d8', hemiGround: '#b06a5c', hemi: 0.9, key: 1.5, keyColor: '#fff0d8', keyDir: dir(-0.35, 0.8, 0.8), shadow: [3000, 0, 6, 1.8], tint: [1, 0.98, 0.95], grade: { ...DEN_L.grade, exposure: 0.85 } };
/** the bedroom: moonlight, and the lamp by the bed */
export const BED_L: Look = {
  ...DEN_L, hemiSky: '#a8b4f6', hemiGround: '#8a78b8', hemi: 1.15, envKind: 'space', env: 0.6, key: 1.35, keyColor: '#d4dcff', keyDir: dir(0.5, 0.7, 0.75), tint: [0.96, 0.95, 1.02],
  shadow: [3400, 0, 5, 1.5], grade: { ...DEN_L.grade, exposure: 1.05, sat: 0.7 }, snow: 0,
};
/** The film-wide trim (the tunnel film's, already measured against the references). */
export const TRIM: Partial<Grade> = { exposure: 0.8, gamma: 2.35, lift: 0.145, contrast: 1.35, sat: 0.8, gain: 0.95 };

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

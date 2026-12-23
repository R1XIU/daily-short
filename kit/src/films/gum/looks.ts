// The gum film's light: a warm shop on a wet evening, neon rain, snow light, a rosy stomach, a lecture hall, a clear zoo, tiles, an aurora, a lab, a clinic.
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
/** the sweet shop on a wet evening: warm lamps, pink walls */
export const SHOP_L: Look = {
  hemiSky: '#ffe8dc', hemiGround: '#d09a88', hemi: 0.95, envKind: 'warm', env: 0.6,
  key: 1.35, keyColor: '#ffe6c4', keyDir: dir(0.4, 0.8, 0.75),
  fog: '#28306e', fogDensity: 0, clear: '#28306e',
  tint: [1.0, 0.97, 0.94],
  ink: 0.9, bloom: 0.25, bloomThreshold: 1.0,
  grade: { exposure: 0.72, lift: 0.5, gain: 1.3, gamma: 0.8, sat: 0.85, contrast: 0.95, liftTint: [1.0, 0.95, 1.05] },
  shadow: [0, -0.5, 6, 1.5], sky: SKY,
  snow: 0.12, snowSpeed: 0.05, snowColor: '#ffe0a8', snowSize: 0.35,
};
const DAY: Look = { ...SHOP_L, hemiSky: '#fffaf0', hemiGround: '#e0c4b0', hemi: 1.0, envKind: 'glow', env: 0.6, key: 1.5, keyColor: '#fff2dc', keyDir: dir(-0.45, 0.75, 0.75), tint: [1, 0.99, 0.97], grade: { ...SHOP_L.grade, exposure: 0.56 }, snow: 0 };
/** the street in the rain: violet dusk, pink neon */
export const STREET_L: Look = {
  ...SHOP_L, hemiSky: '#a8b0f6', hemiGround: '#8a7ab8', hemi: 1.15, envKind: 'space', env: 0.7, key: 1.0, keyColor: '#c8d0ff', keyDir: dir(0.35, 0.8, 0.7),
  fog: '#3a3a78', fogDensity: 0.012, clear: '#3a3a78', tint: [0.97, 0.95, 1.02], shadow: [600, 0, 9, 1.5],
  grade: { ...SHOP_L.grade, exposure: 1.0 }, sky: { ...SKY, top: '#2a2c68', bottom: '#8a6ab0' }, snow: 0,
};
/** the same street after the rain: a washed blue morning */
export const SUNNY_L: Look = { ...DAY, hemiSky: '#eaf4ff', hemiGround: '#c8b8d0', key: 1.7, keyDir: dir(-0.5, 0.75, 0.7), fog: '#cfe8f6', fogDensity: 0.006, clear: '#cfe8f6', shadow: [600, 0, 9, 1.5], grade: { ...SHOP_L.grade, exposure: 0.85 }, sky: { ...SKY, top: '#5fa8e4', bottom: '#fbe8cc' } };
/** Otto's room: snow light from the window */
export const ROOM_L: Look = { ...DAY, hemiSky: '#eef6ff', hemiGround: '#d8b8a0', key: 1.3, keyColor: '#f4f8ff', keyDir: dir(0.5, 0.75, 0.8), shadow: [1000, -0.5, 6, 1.5], grade: { ...SHOP_L.grade, exposure: 0.74 } };
/** the stomach: rosy, lit from the pool */
export const STOM_L: Look = { ...SHOP_L, hemiSky: '#ffd8d8', hemiGround: '#d8c870', hemi: 0.95, env: 0.55, key: 1.1, keyColor: '#fff0e0', keyDir: dir(-0.3, 0.85, 0.7), fog: '#7a2848', clear: '#7a2848', tint: [1, 0.98, 0.96], shadow: [1400, -0.5, 8, 1.5], grade: { ...SHOP_L.grade, exposure: 0.95 }, snow: 0.2, snowColor: '#ffe8c0', snowSpeed: -0.2 };
/** the lecture hall round the body chart */
export const CHART_L: Look = { ...SHOP_L, hemiSky: '#f4ecff', hemiGround: '#a890a8', key: 1.5, keyDir: dir(-0.3, 0.6, 0.9), shadow: [1800, 0, 8, 4], tint: [1, 0.98, 0.96], grade: { ...SHOP_L.grade, exposure: 0.85 } };
export const TUBE_L: Look = { ...STOM_L, hemiGround: '#e08090', hemi: 0.85, key: 0.5, fog: '#8a2c50', fogDensity: 0.045, clear: '#8a2c50', shadow: [2200, -8, 14, 0], grade: { ...SHOP_L.grade, exposure: 1.1 }, snow: 0 };
/** the zoo: a clear noon */
export const ZOO_L: Look = { ...DAY, hemiSky: '#eaf6ff', hemiGround: '#c8dc98', key: 1.8, keyDir: dir(-0.5, 0.8, 0.65), fog: '#d8f0f4', fogDensity: 0.006, clear: '#d8f0f4', shadow: [2600, -0.5, 9, 2.5], grade: { ...SHOP_L.grade, exposure: 0.6 }, sky: { ...SKY, top: '#58acdc', bottom: '#fbf0cc' } };
export const BATH_L: Look = { ...DAY, hemiSky: '#f2fffc', hemiGround: '#c8d8e0', keyDir: dir(0.45, 0.75, 0.8), shadow: [3000, -0.5, 6, 1.5], grade: { ...SHOP_L.grade, exposure: 0.6 } };
/** the Stone Age night: aurora green above, the fire's orange below */
export const STONE_L: Look = {
  ...SHOP_L, hemiSky: '#9ad0e8', hemiGround: '#7a80c8', hemi: 1.05, envKind: 'space', env: 0.6, key: 1.05, keyColor: '#c4dcff', keyDir: dir(-0.4, 0.8, 0.6),
  fog: '#2a3a78', fogDensity: 0.016, clear: '#2a3a78', tint: [1.0, 0.95, 0.94], shadow: [3400, -1, 9, 1.5],
  grade: { ...SHOP_L.grade, exposure: 1.02 }, sky: { ...SKY, top: '#141c54', bottom: '#4a6a9c', stars: 1.0, neb: 0.4 },
  snow: 0.8, snowSpeed: 0.5, snowColor: '#f4f8ff', snowSize: 0.7,
};
export const LAB_L: Look = { ...SHOP_L, hemiSky: '#eaf0ff', hemiGround: '#a8b0d0', key: 1.4, keyColor: '#fff6e4', keyDir: dir(-0.35, 0.8, 0.8), shadow: [3800, -0.5, 6, 1.8], tint: [1, 0.99, 0.98], grade: { ...SHOP_L.grade, exposure: 0.86 } };
export const CLINIC_L: Look = { ...DAY, hemiSky: '#f4fffa', hemiGround: '#d8c4b8', keyDir: dir(0.4, 0.75, 0.85), shadow: [4200, -0.5, 6, 1.5], grade: { ...SHOP_L.grade, exposure: 0.6 } };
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

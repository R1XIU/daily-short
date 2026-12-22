// The moon film's light: a moonlit pier, the same pier with the Moon off, space, a morning beach, the reef lit and unlit,
// a gallery, a block of ocean, Mabel's study, a winter and a summer.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { MOON_DIR, SUN_DIR } from './world';
export type EnvKind = 'space' | 'glow' | 'dark' | 'warm' | 'metal';
/** the dome (world.ts SpaceSky): its colours, nebulae, stars; dark/band unused here */
export interface SkyLook { top: string; bottom: string; neb: number; nebA: string; nebB: string; stars: number; dark: number; darkY: number; band: number; bandCol: string; bandY: number; cells: number; milky: number }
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
const SKY: SkyLook = { top: '#7d8ee0', bottom: '#f6d2c4', neb: 0, nebA: '#c3b1e1', nebB: '#f6b89a', stars: 0, dark: 0, darkY: -0.05, band: 0, bandCol: '#ffcf9a', bandY: 0.05, cells: 0, milky: 0 };
const G: Partial<Grade> = { exposure: 0.46, lift: 0.5, gain: 1.4, gamma: 1.22, sat: 0.91, contrast: 1.05, liftTint: [1.0, 0.95, 1.05] };
const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
/** the pier under a full moon: a blue night you can read a book in */
export const MOONLIT: Look = {
  hemiSky: '#a9b8ff', hemiGround: '#5a6aa0', hemi: 1.5, envKind: 'space', env: 0.8,
  key: 2.2, keyColor: '#e6ecff', keyDir: dir(-0.35, 0.75, 0.5),
  fog: '#4a5cae', fogDensity: 0.006, clear: '#4a5cae',
  tint: [0.95, 0.97, 1.06],
  ink: 0.9, bloom: 0.3, bloomThreshold: 1.0,
  grade: { ...G, exposure: 0.95 },
  shadow: [0, 1, 16, 0],
  sky: { ...SKY, top: '#2f3c86', bottom: '#7f8cc8', stars: 0.5, neb: 0.35 },
  snow: 0, snowSpeed: 0, snowColor: '#ffffff',
};
/** the Moon off: only stars. The whole picture drops, the sky comes alive */
export const MOONLESS: Look = {
  ...MOONLIT,
  hemiSky: '#7680cc', hemiGround: '#3c4274', hemi: 1.0, env: 0.35,
  key: 0.45, keyColor: '#a8b4ff',
  fog: '#1c2350', clear: '#1c2350',
  tint: [0.42, 0.46, 0.72],
  sky: { ...SKY, top: '#1a1f50', bottom: '#343c7c', stars: 1.4, neb: 0.5, milky: 0.16, cells: 0.5 },
};
/** the same, once the eyes are used to it (and the Milky Way is the subject) */
export const STARRY: Look = { ...MOONLESS, hemi: 1.1, key: 0.8, tint: [0.62, 0.66, 0.95], sky: { ...MOONLESS.sky, stars: 1.8, neb: 0.8, milky: 0.42, cells: 0.5, top: '#1a1f58', bottom: '#4a4a9c' } };
export const SPACE_L: Look = {
  ...MOONLIT,
  hemiSky: '#ffffff', hemiGround: '#9a8ad0', hemi: 1.0, env: 0.6,
  key: 1.6, keyColor: '#fff4ec', keyDir: dir(-0.4, 0.5, 0.75),
  fog: '#2a2460', fogDensity: 0, clear: '#2a2460', tint: [1, 1, 1],
  shadow: [2000, 0, 10, 0],
  grade: { ...G, exposure: 0.72 },
  sky: { ...SKY, top: '#2a2a78', bottom: '#5a3a8a', stars: 1.5, neb: 1.0, cells: 0.5 },
};
export const BEACH_L: Look = {
  ...MOONLIT,
  hemiSky: '#eef4ff', hemiGround: '#f0d0a8', hemi: 0.9, envKind: 'glow', env: 0.7,
  key: 2.0, keyColor: '#fff0d0', keyDir: SUN_DIR,
  fog: '#fbdcc8', fogDensity: 0.004, clear: '#fbdcc8', tint: [1, 0.98, 0.95],
  bloom: 0.25,
  shadow: [600, 1, 12, 0],
  grade: { ...G, exposure: 0.47 },
  sky: { ...SKY, top: '#8cc0f0', bottom: '#fcd9bc' },
};
export const REEF_LIT: Look = {
  ...MOONLIT,
  hemiSky: '#c4ecff', hemiGround: '#6a8ac0', hemi: 1.3, envKind: 'glow', env: 0.5,
  key: 1.9, keyColor: '#e4f6ff', keyDir: dir(0.2, 0.9, 0.45),
  fog: '#3a8ec4', fogDensity: 0.075, clear: '#3a8ec4',
  shadow: [900, -1, 8, 0],
  grade: { ...G, exposure: 0.5 },
  sky: { ...SKY, top: '#5cb6e0', bottom: '#2f74b4' },
  snow: 0.5, snowSpeed: 0.15, snowColor: '#d8f4ff', snowSize: 0.5,
};
export const REEF_DARK: Look = { ...REEF_LIT, hemiSky: '#7c9ae0', hemiGround: '#3a4a88', hemi: 1.5, env: 0.5, key: 1.1, keyColor: '#a8c0ff', fog: '#22407c', clear: '#22407c', sky: { ...SKY, top: '#26488a', bottom: '#1b3068' } };
export const GALLERY_L: Look = { ...BEACH_L, hemiGround: '#f0c8d0', keyDir: dir(-0.3, 0.6, 0.8), fogDensity: 0, shadow: [1500, 0, 8, 2.5], grade: { ...G, exposure: 0.42 } };
export const BLOCK_L: Look = { ...BEACH_L, hemiGround: '#c8b4e8', keyDir: dir(-0.4, 0.7, 0.7), fogDensity: 0, shadow: [2400, 0, 8, 0], grade: { ...G, exposure: 0.45 }, sky: { ...SKY, top: '#8a86dc', bottom: '#f4c4d4', stars: 0.35, neb: 0.4 } };
export const STUDY_L: Look = { ...BEACH_L, hemiSky: '#fff0dc', hemiGround: '#b890a8', hemi: 0.85, envKind: 'warm', env: 0.7, key: 1.9, keyColor: '#ffe2b8', keyDir: dir(-0.5, 0.7, 0.75), fogDensity: 0, shadow: [1200, 0, 8, 1], grade: { ...G, exposure: 0.78 } };
export const WINTER_L: Look = { ...BEACH_L, hemiSky: '#e4eeff', hemiGround: '#b8c8ec', hemi: 0.85, key: 1.1, keyColor: '#eaf2ff', fog: '#b4c6ea', fogDensity: 0.03, clear: '#b4c6ea', tint: [0.86, 0.95, 1.1], shadow: [1800, 0, 9, 0], grade: { ...G, exposure: 0.42 }, sky: { ...SKY, top: '#8aa4d8', bottom: '#c8d6f0' }, snow: 1, snowSpeed: 3.5, snowColor: '#ffffff', snowSize: 2.4 };
export const SUMMER_L: Look = { ...BEACH_L, hemiSky: '#ffe8c0', hemiGround: '#f0a870', key: 2.6, keyColor: '#ffdc9a', fog: '#fcb878', fogDensity: 0.012, clear: '#fcb878', tint: [1.08, 0.95, 0.85], shadow: [1800, 0, 9, 0], grade: { ...G, exposure: 0.4 }, sky: { ...SKY, top: '#f59a5a', bottom: '#fde0a0' } };
void MOON_DIR;
/** The film-wide trim (the Earth film's v5, measured against the references); each look sets its own exposure on top. */
// white point up (gain 1.19) and the mids back down (gamma x1.35), so the range opens and the mean stays
// white point up (gain 1.19 -> 1.4), blacks up (lift 0.6 -> 1.3), mids down (gamma 2.15 -> 2.6) to hold the mean
// lifted the blacks for its dark space shots; this film is daylight. Exposure down, lift down, contrast and mids down,
// white point up, saturation down (tried on 19 stills: 0.415 / 0.120 / 0.806 / 0.562 before the last gain and sat step)
export const TRIM: Partial<Grade> = { exposure: 0.8, gamma: 2.3, lift: 0.17, contrast: 1.15, sat: 0.715, gain: 1.52 };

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

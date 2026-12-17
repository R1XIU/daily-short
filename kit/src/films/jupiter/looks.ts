// The Jupiter film's light: one Look per place. Space is never black (the reference's darks sit on a colour); inside
// the planet the light follows the fall: pastel sky and cream clouds, peach winds, a coral heat, a dark plum liquid,
// then silver-lilac metal shining round him.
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
const SKY: SkyLook = { top: '#2a1f5e', bottom: '#120c2e', neb: 0.8, nebA: '#c3b1e1', nebB: '#f6b89a', stars: 1, dark: 0, darkY: -0.05, band: 0, bandCol: '#ffcf9a', bandY: 0.05, cells: 0 };
/** open space by the planet: the Sun's key, a lilac fill */
export const SPACE: Look = {
  hemiSky: '#b9a6e6', hemiGround: '#5a3a5a', hemi: 0.9, envKind: 'space', env: 0.8,
  key: 2.2, keyColor: '#fff0d8', keyDir: SUN_DIR,
  fog: '#120c2e', fogDensity: 0.0, clear: '#160f36',
  tint: [1, 0.98, 0.96],
  ink: 0.9, bloom: 0.28, bloomThreshold: 1.0, // round 4 (detail): bolder ink everywhere (v1 1.57% edge pixels, Ricks 2.5-5%)
  grade: { exposure: 1.0, lift: 0.07, gain: 1.0, sat: 1.08, contrast: 1.0, liftTint: [0.85, 0.75, 1.4] },
  shadow: [0, 0, 12, 0],
  sky: SKY,
  snow: 0.0, snowSpeed: 0.0, snowColor: '#d8ccff', snowSize: 0.8,
};
/** above the clouds: a pastel blue-lilac sky over a butter haze, the Sun high */
export const ABOVE: Look = {
  ...SPACE,
  hemiSky: '#fff0d8', hemiGround: '#e8a888', hemi: 0.85, envKind: 'glow', env: 0.75,
  key: 1.9, keyColor: '#fff2dc', keyDir: new THREE.Vector3(-0.4, 0.8, 0.45).normalize(),
  fog: '#e6b48e', fogDensity: 0.0045, clear: '#e6b48e',
  // v1 measured 0.8-0.9 luma through the whole sky section (the film 0.541, Ricks 0.25-0.48): darker, a little richer
  grade: { exposure: 0.6, lift: 0.04, gain: 1.0, sat: 1.12, contrast: 1.04, liftTint: [1, 0.95, 1.05] },
  sky: { ...SKY, top: '#7484d0', bottom: '#eab88e', neb: 0, stars: 0.12 },
  snow: 0.15, snowSpeed: -2, snowColor: '#fffaf0', snowSize: 1.2,
};
/** in the clouds: a cream-white fog, wisps rushing up past him */
export const CLOUDS: Look = {
  ...ABOVE,
  fog: '#ecc8a0', fogDensity: 0.018, clear: '#ecc8a0',
  hemi: 1.0, key: 1.6,
  sky: { ...ABOVE.sky, top: '#f0d4b0', bottom: '#ecc8a0', cells: 0.5 },
  snow: 0.8, snowSpeed: -9, snowColor: '#fffaf0', snowSize: 1.4,
};
/** below the first deck, in the winds: peach haze */
export const WINDS: Look = {
  ...CLOUDS,
  fog: '#e4a080', fogDensity: 0.008, clear: '#e4a080',
  hemiSky: '#ffe0c0', hemiGround: '#c87a6a',
  sky: { ...ABOVE.sky, top: '#eeb894', bottom: '#e4a080', cells: 0.6 },
  snow: 0.6, snowSpeed: -6, snowColor: '#fff0e0', snowSize: 1.0,
};
/** the hook's endless haze: the winds' peach, thick enough that nothing shows below */
export const HAZE: Look = { ...WINDS, fogDensity: 0.02, sky: { ...WINDS.sky, top: '#e8ac8a', bottom: '#e4a080', cells: 0.6 } };
/** deeper: thick, hot, coral going to a dark red */
export const HOT: Look = {
  ...WINDS,
  hemiSky: '#ffb08a', hemiGround: '#6a2030', hemi: 0.8, envKind: 'dark', env: 0.8,
  key: 1.2, keyColor: '#ffb48a', keyDir: new THREE.Vector3(0, 1, 0.2).normalize(),
  fog: '#a84a48', fogDensity: 0.03, clear: '#a84a48',
  grade: { exposure: 1.05, lift: 0.07, gain: 1.0, sat: 1.1, contrast: 1.0, liftTint: [1.3, 0.8, 0.9] },
  sky: { ...ABOVE.sky, top: '#d0705c', bottom: '#5a2030', stars: 0, cells: 0.6 },
  snow: 0.7, snowSpeed: -3, snowColor: '#ffc89a', snowSize: 0.6,
  shadows: false,
};
/** the liquid: a deep plum dark, slow bubbles rising */
export const LIQUID: Look = {
  ...HOT,
  hemiSky: '#c070a0', hemiGround: '#100410', hemi: 0.6, env: 0.6,
  key: 0.8, keyColor: '#ff9a7a',
  fog: '#2a1030', fogDensity: 0.03, clear: '#2a1030',
  grade: { exposure: 1.1, lift: 0.08, gain: 1.0, sat: 1.1, contrast: 1.0, liftTint: [1.1, 0.7, 1.4] },
  sky: { ...HOT.sky, top: '#3a1840', bottom: '#120818', cells: 0.7 },
  snow: 0.6, snowSpeed: -1.5, snowColor: '#d0a0ff', snowSize: 0.5,
};
/** the metal: silver-lilac light all round, sparks */
export const METAL: Look = {
  ...LIQUID,
  hemiSky: '#d8dcff', hemiGround: '#4a4a8a', hemi: 0.75, envKind: 'metal', env: 0.55,
  key: 1.2, keyColor: '#eef0ff', keyDir: new THREE.Vector3(0.3, 1, 0.4).normalize(),
  fog: '#6a70b0', fogDensity: 0.02, clear: '#6a70b0',
  bloom: 0.3, bloomThreshold: 1.0,
  grade: { exposure: 0.92, lift: 0.05, gain: 1.0, sat: 1.08, contrast: 1.04, liftTint: [0.9, 0.95, 1.2] },
  sky: { ...HOT.sky, top: '#aab0e8', bottom: '#4a4a8a', cells: 0.5 },
  snow: 0.7, snowSpeed: -1.0, snowColor: '#ffffff', snowSize: 0.5,
};
/** inside Mabel's ship: her cockpit's warm lamp, the pastel sky outside */
export const COCKPIT: Look = {
  ...ABOVE,
  hemiSky: '#ffe2b8', hemiGround: '#6a4a40', hemi: 1.0, envKind: 'warm', env: 0.6, key: 1.4,
  tint: [1.02, 0.97, 0.92],
};
/** the cutaway, in space */
export const DIAGRAM: Look = { ...SPACE, key: 2.0, keyDir: new THREE.Vector3(-0.5, 0.6, 0.6).normalize() };

/** The film-wide trim (the brain film's, measured on its pastel daylight renders against the references); the deep
 *  looks set their own exposure and lift on top. */
// round 7 (range): v4 whites 0.785 and blacks 0.127 (Ricks 0.89-0.94 and 0.09-0.11) with the mean already right (0.449):
// white point up (gain 1.19) and the mids back down (gamma x1.35), so the range opens and the mean stays
export const TRIM: Partial<Grade> = { exposure: 1, gamma: 1.92, lift: 0.6, contrast: 1.07, sat: 0.95, gain: 1.19 };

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
    metal: env('#e8ecff', '#a8b0e8', '#5a60a0', [[new THREE.Vector3(0.2, 1, 0.3), '#ffffff', 9, 2.4], [new THREE.Vector3(-1, 0, 0.2), '#a8fff4', 6, 1.4]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [new THREE.Vector3(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
  };
}

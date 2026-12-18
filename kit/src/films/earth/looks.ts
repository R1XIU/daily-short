// The Earth film's light: one Look per place. Space is never black (the reference's darks sit on a colour). The ice
// is a pastel day, the rig a peach evening; down the tunnel the light follows the fall: grey-brown rock, a red and
// orange heat, bright liquid iron, then the white-gold centre.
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
// round 1 (brightness): v1 measured 0.506 (Ricks 0.25-0.48); the tunnel's heat, iron and centre ran 0.6-0.8 a frame,
// the ice 0.45-0.69: exposure down on ICE 0.52->0.47, TUNNEL 0.95->0.85, HOT 0.85->0.72, IRON 0.72->0.6, CORE 0.6->0.42
/** the ice at the poles: a pastel blue-lilac sky over white snow, a low Sun (snow is bright: exposure down) */
export const ICE: Look = {
  ...SPACE,
  hemiSky: '#e8ecff', hemiGround: '#b8b0d8', hemi: 0.8, envKind: 'glow', env: 0.7,
  key: 1.8, keyColor: '#fff0dc', keyDir: new THREE.Vector3(-0.5, 0.45, 0.6).normalize(),
  fog: '#d8d0ec', fogDensity: 0.004, clear: '#d8d0ec',
  grade: { exposure: 0.47, lift: 0.04, gain: 1.0, sat: 1.14, contrast: 1.06, liftTint: [0.95, 0.95, 1.1] },
  shadow: [0, 0, 22, 0],
  sky: { ...SKY, top: '#6f80d0', bottom: '#f2cfc4', neb: 0, stars: 0.0 },
  snow: 0.25, snowSpeed: 0.6, snowColor: '#ffffff', snowSize: 0.9,
};
/** the rig on the tundra: a peach evening */
export const RIG: Look = {
  ...ICE,
  hemiSky: '#ffe0c0', hemiGround: '#8a6a5a', hemi: 0.8,
  key: 1.9, keyColor: '#ffd8b0', keyDir: new THREE.Vector3(0.6, 0.35, 0.5).normalize(),
  fog: '#e8b49a', fogDensity: 0.005, clear: '#e8b49a',
  grade: { exposure: 0.62, lift: 0.04, gain: 1.0, sat: 1.1, contrast: 1.04, liftTint: [1.05, 0.95, 1.0] },
  sky: { ...SKY, top: '#7a7ccc', bottom: '#f6b89a', neb: 0, stars: 0.0 },
  snow: 0.0,
};
/** in the tunnel, through the crust: the pod's lamps, grey-brown rock rushing up */
export const TUNNEL: Look = {
  ...SPACE,
  hemiSky: '#e8d8d0', hemiGround: '#3a2a3a', hemi: 0.75, envKind: 'dark', env: 0.8,
  key: 1.3, keyColor: '#fff0dc', keyDir: new THREE.Vector3(0.2, 1, 0.3).normalize(),
  fog: '#3a2a3a', fogDensity: 0.0, clear: '#3a2a3a',
  grade: { exposure: 0.85, lift: 0.06, gain: 1.0, sat: 1.08, contrast: 1.02, liftTint: [1.05, 0.9, 1.1] },
  sky: { ...SKY, stars: 0 },
  snow: 0.8, snowSpeed: -14, snowColor: '#e8dcd0', snowSize: 0.6,
  shadows: false,
};
/** deeper: the rock glowing red, then orange */
export const HOT: Look = {
  ...TUNNEL,
  hemiSky: '#ffb08a', hemiGround: '#6a2030', hemi: 0.85, envKind: 'warm', env: 0.7,
  key: 1.2, keyColor: '#ffb48a',
  grade: { exposure: 0.72, lift: 0.07, gain: 1.0, sat: 1.06, contrast: 1.0, liftTint: [1.3, 0.8, 0.9] },
  snow: 0.7, snowSpeed: -16, snowColor: '#ffc89a', snowSize: 0.6,
};
/** the liquid iron of the outer core: bright orange and butter */
export const IRON: Look = {
  ...HOT,
  hemiSky: '#ffd090', hemiGround: '#8a3a20', hemi: 0.9,
  key: 1.3, keyColor: '#ffd8a0',
  grade: { exposure: 0.6, lift: 0.06, gain: 1.0, sat: 1.04, contrast: 1.04, liftTint: [1.2, 0.85, 0.85] },
  snow: 0.8, snowSpeed: -20, snowColor: '#fff0c0', snowSize: 0.5,
};
/** the centre: white-gold light from every side */
export const CORE: Look = {
  ...IRON,
  hemiSky: '#fff4d8', hemiGround: '#c89a60', hemi: 0.9, envKind: 'metal', env: 0.6,
  key: 1.2, keyColor: '#fff6e0',
  bloom: 0.3, bloomThreshold: 1.0,
  grade: { exposure: 0.42, lift: 0.05, gain: 1.0, sat: 1.0, contrast: 1.08, liftTint: [1.1, 0.95, 0.9] },
  snow: 0.5, snowSpeed: -2, snowColor: '#ffffff', snowSize: 0.5,
};
/** the cutaway, in space */
export const DIAGRAM: Look = { ...SPACE, key: 2.0, keyDir: new THREE.Vector3(-0.5, 0.6, 0.6).normalize() };

/** The film-wide trim (the brain film's, measured on its pastel daylight renders against the references); the deep
 *  looks set their own exposure and lift on top. */
// round 7 (range): v4 whites 0.785 and blacks 0.127 (Ricks 0.89-0.94 and 0.09-0.11) with the mean already right (0.449):
// white point up (gain 1.19) and the mids back down (gamma x1.35), so the range opens and the mean stays
// round 1 (brightness): gamma 1.92 -> 2.15 as well (exposure sits before the tone curve and moves the mean little)
// round 3 (range): v2 whites 0.754 and blacks 0.058 (Ricks 0.89-0.94, 0.09-0.11) with the mean in range (0.433):
// white point up (gain 1.19 -> 1.4), blacks up (lift 0.6 -> 1.3), mids down (gamma 2.15 -> 2.6) to hold the mean
export const TRIM: Partial<Grade> = { exposure: 1, gamma: 2.6, lift: 1.3, contrast: 1.07, sat: 0.95, gain: 1.4 };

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

// The whale film's light: a bright day at sea, a golden evening on the pier, sunlit water, the dark deep, a lamp-lit
// mouth, two stomachs, a studio for the posters. The grade's base and trim are the tunnel film's (its v5 met the range).
import * as THREE from 'three';
import { DAY_L as BASE, Look, skyLight, TRIM as TRIM0 } from '../tunnel/looks';
import { SUN_DIR } from './world';
export type { EnvKind, Look } from '../tunnel/looks';
export { skyLight };
// a softer curve than the tunnel's (its darks were heavy for a film at sea): less gamma and contrast
export const TRIM: typeof TRIM0 = { ...TRIM0, gamma: 2.8, contrast: 1.27, exposure: 0.73, lift: 0.15, sat: 0.62 };
const SKY = BASE.sky;
export const SEA_L: Look = {
  ...BASE, ink: 1, keyDir: SUN_DIR, key: 1.9, hemiSky: '#eef8ff', hemiGround: '#9fdce0',
  fog: '#d4f0f4', fogDensity: 0.007, clear: '#d4f0f4', shadow: [0, 0, 16, 0],
  sky: { ...SKY, top: '#5fa8e8', bottom: '#e4f4ee' },
};
export const PIER_L: Look = { ...SEA_L, shadow: [-800, 0, 12, 0] };
/** the pier in the evening */
export const DUSK_L: Look = {
  ...PIER_L, hemiSky: '#ffe2d0', hemiGround: '#c8a0c0', key: 1.9, keyColor: '#ffcf98', tint: [1, 0.95, 0.9],
  fog: '#f9cdb8', fogDensity: 0.008, clear: '#f9cdb8', sky: { ...SKY, top: '#9a86d8', bottom: '#ffd2a4' },
};
/** under water, near the top */
export const UNDER_L: Look = {
  ...BASE, hemiSky: '#e4fbff', hemiGround: '#6fb0d0', hemi: 1.25, key: 1.4, keyColor: '#e8fbff', keyDir: new THREE.Vector3(-0.3, 0.8, 0.5).normalize(),
  fog: '#69c2dc', fogDensity: 0.022, clear: '#69c2dc', tint: [0.93, 1, 1.02], shadow: [800, 0, 18, 0],
  grade: { ...BASE.grade, exposure: 0.56 }, sky: { ...SKY, top: '#a4ecf2', bottom: '#3f8fc4' },
  snow: 0.5, snowSpeed: 0.15, snowColor: '#eaffff', snowSize: 0.6,
};
/** a kilometre down */
export const DEEP_L: Look = {
  ...UNDER_L, envKind: 'space', env: 0.75, hemiSky: '#b4b8ff', hemiGround: '#3f3c86', hemi: 1.35, key: 1.5, keyColor: '#c0ccff',
  fog: '#262a66', fogDensity: 0.02, clear: '#262a66', tint: [0.9, 0.93, 1.05],
  grade: { ...BASE.grade, exposure: 1.35 }, sky: { ...SKY, top: '#30388a', bottom: '#161846' },
  snow: 0.9, snowSpeed: 0.2, snowColor: '#c8d4ff',
};
export const DIVE_L: Look = { ...DEEP_L, snowSpeed: -9 };
export const MOUTH_L: Look = {
  ...BASE, envKind: 'warm', env: 0.5, hemiSky: '#ffd0cc', hemiGround: '#a05878', hemi: 0.95, key: 0.35, keyColor: '#ffe6c8', keyDir: new THREE.Vector3(0.1, 0.5, 1).normalize(),
  fog: '#7a2f50', fogDensity: 0.05, clear: '#7a2f50', tint: [1, 0.95, 0.92], shadow: [2000, 0, 6, 0], shadows: false,
  grade: { ...BASE.grade, exposure: 0.8 }, sky: { ...SKY, top: '#7a2f50', bottom: '#7a2f50' }, snow: 0,
};
export const BELLY1_L: Look = { ...MOUTH_L, grade: { ...BASE.grade, exposure: 0.85 }, hemi: 1.3, key: 0.8, fogDensity: 0.03, fog: '#8a3050', clear: '#8a3050', shadow: [2300, 0, 6, 0] };
export const BELLY2_L: Look = { ...MOUTH_L, grade: { ...BASE.grade, exposure: 0.85 }, hemiSky: '#e8d0ff', hemiGround: '#a8e060', hemi: 1.1, key: 0.6, keyColor: '#f0ffd8', fog: '#4c3070', fogDensity: 0.04, clear: '#4c3070', tint: [0.96, 1, 0.92], shadow: [2600, 0, 6, 0] };
export const CHART_L: Look = {
  ...BASE, hemiSky: '#ffffff', hemiGround: '#f0d8d0', hemi: 1.0, key: 1.5, keyColor: '#fff6ec', keyDir: new THREE.Vector3(-0.4, 0.6, 0.8).normalize(),
  fog: '#fbe0cc', fogDensity: 0, clear: '#fbe0cc', shadow: [3000, 0, 10, 0], shadows: false, grade: { ...BASE.grade, exposure: 0.46 },
};
export const CHART2_L: Look = { ...CHART_L, shadow: [3100, 0, 10, 0] };
export const DEPTH_L: Look = { ...CHART_L, hemi: 0.7, key: 0.6, fog: '#cdeef6', clear: '#cdeef6', shadow: [3400, -16, 26, -16], shadows: false, grade: { ...BASE.grade, exposure: 0.72 } };

// The no-sleep film's world (an original story and cast: films/12-nosleep/PILES.md). Built once; the shots move things.
// The places, far apart:
//   DEN      Otto's den: teal wallpaper, a tall window, a lamp, the house of cards, a stepladder, a wall clock, a day card
//   XRAY     inside Otto's head: a dark outline of the head, the pink brain with its little lamps (awake or asleep)
//   JAR      a mint studio: Otto's head as a gumball machine that fills with lilac balls of adenosine
//   KITCHEN  a yellow morning kitchen: a counter, the toaster and the shoe
//   BEACH    1964: an orange sunset by the sea, palms, a street sign that turns into a person
//   WARD     a pale green sickroom: a bed and a clock
//   HALL     a coral hall: the record book on its stand and a stamp
//   BED      Otto's bedroom, blue moonlight: the bed, the window, a lamp
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from '../../engine/paint';
import { clamp01, easeOutBack, lerp, rng, smoothstep } from '../../engine/util';
import { halo, SpaceSky } from './sky';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const PAL = { mint: '#9fd8c4', peach: '#f6b89a', butter: '#f5dc8a', lilac: '#c3b1e1', coral: '#ef7a6a', cream: '#fbf3e4', ink: '#2a2230', rose: '#f4a3b5' };
export const DEN = V(0, 0, 0);
export const XRAY = V(1000, 0, 0);
export const JAR = V(1400, 0, 0);
export const KITCHEN = V(1800, 0, 0);
export const BEACH = V(2200, 0, 0);
export const WARD = V(2600, 0, 0);
export const HALL = V(3000, 0, 0);
export const BED = V(3400, 0, 0);
/** marks inside the places */
export const TOWER = V(0.35, 0, -0.9);
export const CLOCK = V(-1.42, 3.0, -2.86);
export const LADDER = V(-0.78, 0, -0.5);
export const LADDER_TOP = 1.2;
export const TOASTER = KITCHEN.clone().add(V(0.75, 1.12, -1.25));
export const PAGE = HALL.clone().add(V(0, 2.15, 0));
export const SIGNPOST = BEACH.clone().add(V(2.6, 0, 0));
export const BED_Y = 0.78; // the mattress top

type P3 = THREE.Object3D;
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: P3, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const flat = (color: string, rough = 0.75, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const basic = (color: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
const box = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (a: number, b: number, h: number, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, maxW = 1e9) {
  c.font = `700 ${size}px Fredoka`;
  const w = c.measureText(s).width;
  if (w > maxW) c.font = `700 ${(size * maxW) / w}px Fredoka`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;
/** a cut-out picture on a plane, sized in metres */
function pic(w: number, h: number, px: number, draw: Draw, parent: P3, x: number, y: number, z: number, glow = 0) {
  const W = px, H = Math.round((px * h) / w);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true, alphaTest: 0.5, emissive: glow > 0 ? '#ffffff' : '#000000', emissiveMap: glow > 0 ? tex : null, emissiveIntensity: glow });
  return mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
}
const tag = (label: string, bg: string, fg = PAL.ink): Draw => (c, W, H) => {
  rr(c, 8, 8, W - 16, H - 16, H * 0.3);
  c.fillStyle = bg;
  c.fill();
  c.lineWidth = H * 0.07;
  c.strokeStyle = PAL.ink;
  c.stroke();
  text(c, label, W / 2, H * 0.53, H * 0.6, fg, W - H * 0.55);
};
/** wallpaper: a plain colour with a small repeated motif in a second one */
function wallpaper(base: string, ink: string, motif: 'suits' | 'stripes' | 'tiles' | 'dots' | 'damask', rep: [number, number]) {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = c.strokeStyle = ink;
    if (motif === 'stripes') for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 64, 512);
    else if (motif === 'tiles') {
      c.lineWidth = 7;
      for (let k = 0; k < 512; k += 128) { c.strokeRect(k, -9, 128, 530); c.strokeRect(-9, k, 530, 128); }
    } else
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const x = i * 128 + (j % 2 ? 96 : 32), y = j * 128 + 64;
          c.beginPath();
          if (motif === 'dots') c.arc(x, y, 13, 0, 7);
          else if ((i + j) % 2 || motif === 'damask') { c.moveTo(x, y - 25); c.lineTo(x + 18, y); c.lineTo(x, y + 25); c.lineTo(x - 18, y); }
          else { c.moveTo(x, y + 22); c.bezierCurveTo(x - 40, y - 8, x - 14, y - 32, x, y - 10); c.bezierCurveTo(x + 14, y - 32, x + 40, y - 8, x, y + 22); }
          c.fill();
        }
  }, rep);
}
function boards(a: string, b: string, rep: [number, number]) {
  return canvasTexture(512, 512, (c) => {
    const r = rng(3);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? a : b;
      c.fillRect(0, i * 128, 512, 128);
      c.strokeStyle = 'rgba(42,34,48,0.55)';
      c.lineWidth = 5;
      c.strokeRect(((i * 197) % 400) - 512, i * 128, 512, 128);
      c.strokeRect((i * 197) % 400, i * 128, 512, 128);
      c.strokeStyle = 'rgba(42,34,48,0.16)';
      c.lineWidth = 3;
      for (let k = 0; k < 5; k++) { const y = i * 128 + 14 + r() * 100, x = r() * 380; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 40, y - 6, x + 80, y + 6, x + 60 + r() * 90, y); c.stroke(); }
    }
  }, rep);
}
const mapped = (map: THREE.Texture, rough = 0.85) => new THREE.MeshStandardMaterial({ map, roughness: rough });
/** three walls and a floor, open towards the camera (+z) */
function room(p: THREE.Vector3, w: number, h: number, back: number, wall: THREE.Texture, floor: THREE.Texture, trim: string, parent: P3) {
  const g = new THREE.Group();
  g.position.copy(p);
  parent.add(g);
  mesh(new THREE.PlaneGeometry(w, h), mapped(wall), g, 0, h / 2, -back, false).castShadow = false;
  const sideW = wall.clone();
  sideW.repeat.set((wall.repeat.x * 11) / w, wall.repeat.y);
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(11, h), mapped(sideW), g, (s * w) / 2, h / 2, -back + 5.5, false).rotation.y = (-s * Math.PI) / 2;
  mesh(new THREE.PlaneGeometry(w, 11), mapped(floor), g, 0, 0, -back + 5.5, false).rotation.x = -Math.PI / 2;
  mesh(new THREE.BoxGeometry(w, 0.26, 0.07), flat(trim), g, 0, 0.13, -back + 0.04, false);
  mesh(new THREE.BoxGeometry(w, 0.16, 0.12), flat(trim), g, 0, h - 0.4, -back + 0.06, false);
  return g;
}
/** a window with two skies: night (stars, a moon) and morning; returns a setter */
function windowAt(g: P3, x: number, y: number, z: number, w: number, h: number, frame: string) {
  const sky = (day: boolean): Draw => (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H);
    for (const [k, col] of (day ? [[0, '#8cc8f0'], [0.7, '#fbe0b8'], [1, '#f8c49a']] : [[0, '#28306e'], [1, '#6a68b0']]) as [number, string][]) gr.addColorStop(k, col);
    c.fillStyle = gr;
    c.fillRect(0, 0, W, H);
    const r = rng(8);
    if (!day) for (let i = 0; i < 46; i++) { c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(r() * W, r() * H * 0.8, 1.5 + r() * 3, 0, 7); c.fill(); }
    c.fillStyle = day ? '#fff2b0' : '#fff4d4';
    c.beginPath();
    c.arc(W * 0.66, H * (day ? 0.62 : 0.27), W * 0.13, 0, 7);
    c.fill();
    if (!day) { c.fillStyle = '#343c80'; c.beginPath(); c.arc(W * 0.72, H * 0.25, W * 0.11, 0, 7); c.fill(); }
    c.fillStyle = day ? '#9cc88c' : '#2c3466';
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.86); c.quadraticCurveTo(W * 0.3, H * 0.74, W * 0.6, H * 0.88); c.quadraticCurveTo(W * 0.8, H * 0.8, W, H * 0.86); c.lineTo(W, H); c.fill();
  };
  const night = pic(w, h, 512, sky(false), g, x, y, z + 0.02, 0.35);
  const day = pic(w, h, 512, sky(true), g, x, y, z + 0.02, 0.05);
  const fm = flat(frame);
  for (const s of [-1, 1]) { mesh(box(0.1, h + 0.16, 0.12), fm, g, x + (s * w) / 2, y, z + 0.05, false); mesh(box(w + 0.16, 0.1, 0.12), fm, g, x, y + (s * h) / 2, z + 0.05, false); }
  mesh(box(0.05, h, 0.07), fm, g, x, y, z + 0.05, false);
  mesh(box(w, 0.05, 0.07), fm, g, x, y, z + 0.05, false);
  mesh(box(w + 0.35, 0.09, 0.26), fm, g, x, y - h / 2 - 0.05, z + 0.12);
  return (isDay: boolean) => { night.visible = !isDay; day.visible = isDay; };
}
/** curtains: a row of rounded folds */
function curtain(g: P3, x: number, y0: number, y1: number, z: number, w: number, color: string) {
  const n = Math.max(2, Math.round(w / 0.13));
  for (let i = 0; i < n; i++) mesh(cyl(0.075, 0.09, y1 - y0, 10), flat(color), g, x - w / 2 + ((i + 0.5) * w) / n, (y0 + y1) / 2, z + 0.02 * (i % 2), false);
}
function clockAt(g: P3, x: number, y: number, z: number, R: number, rim: string) {
  const c0 = new THREE.Group();
  c0.position.set(x, y, z);
  g.add(c0);
  mesh(cyl(R * 1.12, R * 1.12, 0.1, 40), flat(rim), c0).rotation.x = Math.PI / 2;
  pic(R * 2, R * 2, 512, (c, W) => {
    c.fillStyle = PAL.cream;
    c.beginPath(); c.arc(W / 2, W / 2, W / 2 - 4, 0, 7); c.fill();
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; text(c, String(i), W / 2 + Math.sin(a) * W * 0.385, W / 2 - Math.cos(a) * W * 0.385, W * 0.125, PAL.ink); }
  }, c0, 0, 0, 0.06);
  const hand = (len: number, w: number, col: string, zz: number) => {
    const h = new THREE.Group();
    h.position.z = zz;
    c0.add(h);
    mesh(box(w, len, 0.02, 0.01), flat(col), h, 0, len * 0.42, 0, false);
    return h;
  };
  const hh = hand(R * 0.5, R * 0.1, PAL.ink, 0.08), mh = hand(R * 0.78, R * 0.065, PAL.coral, 0.1);
  mesh(ball(R * 0.08), flat(PAL.ink), c0, 0, 0, 0.1, false);
  return (hours: number) => { hh.rotation.z = -(hours / 12) * Math.PI * 2; mh.rotation.z = -hours * Math.PI * 2; };
}
/** a bed along x, the pillow at -x; the sleeper's plane stands at z = 0 and the blanket covers it from in front */
function bedAt(p: THREE.Vector3, frame: string, blanket: string, dots: string, parent: P3) {
  const g = new THREE.Group();
  g.position.copy(p);
  parent.add(g);
  const fm = flat(frame);
  mesh(box(0.14, 1.75, 1.7, 0.07), fm, g, -1.42, 0.88, -0.1);
  mesh(box(0.14, 1.05, 1.7, 0.07), fm, g, 1.42, 0.53, -0.1);
  mesh(box(2.8, 0.24, 1.6), fm, g, 0, 0.36, -0.1);
  mesh(box(2.7, 0.32, 1.56, 0.12), flat(PAL.cream), g, 0, BED_Y - 0.16, -0.1);
  const pil = mesh(box(0.78, 0.28, 1.2, 0.14), flat('#ffffff'), g, -0.98, BED_Y + 0.1, -0.15);
  pil.rotation.z = 0.06;
  const bt = wallpaper(blanket, dots, 'dots', [1.6, 0.9]);
  const cover = mesh(box(1.72, 0.95, 1.72, 0.3), mapped(bt, 0.95), g, 0.52, BED_Y + 0.02, -0.02);
  const fold = mesh(box(0.26, 0.99, 1.76, 0.13), flat(PAL.cream), g, -0.33, BED_Y + 0.02, -0.02);
  return {
    g, pil,
    /** flat (made) or with somebody in it; breath swells it */
    set: (inBed: boolean, t: number) => {
      const b = inBed ? 1.13 + 0.03 * Math.sin(t * 1.9) : 0.36;
      cover.scale.y = fold.scale.y = b;
      cover.position.y = fold.position.y = BED_Y - 0.02 + (inBed ? 0.04 : 0);
    },
  };
}

// ---------------------------------------------------------------- the house of cards
const CH = 0.34, CW = 0.24, ROWS = 8, TILT = 0.34;
export const ROW_H = CH * Math.cos(TILT) + 0.012;
interface CardP { p: THREE.Vector3; q: THREE.Quaternion; row: number; fp: THREE.Vector3; fq: THREE.Quaternion; delay: number; vx: number; vz: number; spin: THREE.Vector3 }
function cardTower() {
  const r = rng(99);
  const list: CardP[] = [];
  const half = CH * Math.sin(TILT) + 0.006;
  const put = (x: number, y: number, rz: number, row: number) => {
    const p = V(x, y, (r() - 0.5) * 0.02);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)));
    const a = r() * Math.PI * 2, d = 0.2 + r() * 1.5;
    list.push({
      p, q, row, delay: 0.05 * row + r() * 0.16, vx: 0, vz: 0, spin: V(3 + r() * 7, r() * 5, 2 + r() * 6),
      fp: V(x * 0.7 + Math.cos(a) * d, 0.015 + r() * 0.09, Math.sin(a) * d * 0.8 + 0.25),
      fq: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() > 0.5 ? 1 : -1) * Math.PI / 2 + (r() - 0.5) * 0.24, 0, r() * 6.28)),
    });
  };
  for (let k = 0; k < ROWS; k++) {
    const n = ROWS - k, y = k * ROW_H + ROW_H / 2;
    for (let i = 0; i < n; i++) {
      const cx = (i - (n - 1) / 2) * 4 * half * 0.5 * 1.04;
      put(cx - half / 2 * 1.0, y, -TILT, k);
      put(cx + half / 2 * 1.0, y, TILT, k);
    }
    for (let i = 0; i < n - 1; i++) put((i - (n - 2) / 2) * 2.08 * half, (k + 1) * ROW_H, Math.PI / 2, k);
  }
  return list;
}
export const NCARDS = ROWS * (ROWS + 1) + (ROWS * (ROWS - 1)) / 2;

// ---------------------------------------------------------------- the big faces (the gumball head and the X-ray head)
function bigFace(g: P3, z: number, s: number, ringCol: string, tacheCol: string) {
  const eyes: { pupil: THREE.Mesh; lid: THREE.Mesh; line: THREE.Mesh; white: THREE.Mesh; whiteM: THREE.Material }[] = [];
  for (const k of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(k * 0.52 * s, 0, z);
    g.add(e);
    const white = mesh(new THREE.CircleGeometry(0.4 * s, 40), basic('#fbf9f4', 0.95), e, 0, 0, 0, false);
    const pupil = mesh(new THREE.CircleGeometry(0.13 * s, 28), basic(PAL.ink), e, 0, 0, 0.02, false);
    // the lid: a half disc that unrolls down over the eye, with an ink edge
    const lid = mesh(new THREE.CircleGeometry(0.41 * s, 40), basic('#8fd0ba', 0.9), e, 0, 0, 0.035, false);
    const line = mesh(box(0.8 * s, 0.1 * s, 0.02, 0.01), basic(PAL.ink), e, 0, 0, 0.05, false);
    mesh(new THREE.TorusGeometry(0.42 * s, 0.055 * s, 10, 48), flat(ringCol), e, 0, 0, 0.06, false);
    eyes.push({ pupil, lid, line, white, whiteM: white.material as THREE.Material });
  }
  mesh(new THREE.TorusGeometry(0.1 * s, 0.045 * s, 8, 20, Math.PI), flat(ringCol), g, 0, 0, z + 0.06, false);
  const m = new THREE.Shape();
  m.moveTo(0, 0.06 * s);
  m.bezierCurveTo(0.2 * s, 0.2 * s, 0.45 * s, 0.1 * s, 0.66 * s, 0.2 * s);
  m.bezierCurveTo(0.6 * s, -0.12 * s, 0.25 * s, -0.16 * s, 0, -0.04 * s);
  m.bezierCurveTo(-0.25 * s, -0.16 * s, -0.6 * s, -0.12 * s, -0.66 * s, 0.2 * s);
  m.bezierCurveTo(-0.45 * s, 0.1 * s, -0.2 * s, 0.2 * s, 0, 0.06 * s);
  mesh(new THREE.ExtrudeGeometry(m, { depth: 0.08, bevelEnabled: false }), flat(tacheCol), g, 0, -0.68 * s, z, false);
  return (lidK: number, look: number, lookY = 0) => {
    for (const e of eyes) {
      e.pupil.position.set(look * 0.17 * s, lookY * 0.15 * s, 0.02);
      const k = clamp01(lidK);
      e.lid.visible = e.line.visible = k > 0.02;
      // clip the lid to its top part: a circle segment from the top down to y
      const y = lerp(0.4, -0.2, k);
      const shut = k > 0.97; // the last of it: no white left under the lash line
      e.white.material = shut ? e.lid.material : e.whiteM;
      e.pupil.visible = !shut;
      const half = Math.sqrt(Math.max(0.0004, 0.164 - y * y));
      const a0 = Math.asin(Math.max(-1, Math.min(1, y / 0.41)));
      const pts = e.lid.geometry.attributes.position as THREE.BufferAttribute;
      pts.setXYZ(0, 0, y * s, 0);
      for (let i = 1; i < pts.count; i++) { const a = lerp(a0, Math.PI - a0, (i - 1) / (pts.count - 2)); pts.setXYZ(i, Math.cos(a) * 0.41 * s, Math.sin(a) * 0.41 * s, 0); }
      pts.needsUpdate = true;
      e.line.position.y = y * s;
      e.line.scale.x = (half * 2) / 0.8;
    }
  };
}

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
export interface World {
  den: (o: { cards?: number; crash?: number | null; hour: number; day: boolean; dayCard?: number; cardUp?: number; title?: boolean; t: number; tower?: boolean; ladder?: boolean; ruler?: number | null }) => void;
  xray: (o: { asleep: number; lid: number; look: number; t: number }) => void;
  jar: (o: { fill: number; lid: number; t: number }) => void;
  kitchen: (o: { shoe: number; popK: number; t: number }) => void;
  beach: (o: { person: number; t: number; day: number }) => void;
  ward: (o: { hour: number; t: number }) => void;
  hall: (o: { stamp: number; t: number }) => void;
  bed: (o: { inBed: boolean; lamp: number; t: number; pillow?: { pos: THREE.Vector3; rz: number } | null }) => void;
  label: (o: Label, slot?: number) => void;
  /** a little shop sign that drops onto his forehead */
  home: (pos: THREE.Vector3, k: number) => void;
  /** three Zs drifting up from a sleeper */
  zs: (pos: THREE.Vector3, t: number, size: number, k?: number) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}
const LABELS: [string, string][] = [
  ['ADENOSINE', PAL.lilac], ['17 HOURS AWAKE', PAL.butter], ['TOO SLOW', PAL.rose], ['MICROSLEEP', PAL.lilac], ['3 SECONDS', PAL.butter],
  ['ASLEEP', '#a9b4ea'], ['STILL AWAKE', PAL.butter], ['14 HOURS', PAL.butter], ['1964', PAL.butter],
];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const billboards: THREE.Object3D[] = [];

  // ================================================================ DEN
  const den = room(DEN, 6.4, 7.6, 2.95, wallpaper('#8cc9c4', '#b2e4dc', 'suits', [5, 5.9]), boards('#c98f6c', '#b98060', [3, 4]), '#f3dfc4', root);
  const denWin = windowAt(den, 1.75, 2.75, -2.95, 1.5, 2.1, PAL.cream);
  curtain(den, 0.82, 1.35, 4.15, -2.72, 0.38, PAL.coral);
  curtain(den, 2.68, 1.35, 4.15, -2.72, 0.38, PAL.coral);
  mesh(cyl(0.05, 0.05, 2.6, 10), flat('#a8744f'), den, 1.75, 4.18, -2.66).rotation.z = Math.PI / 2;
  const denClock = clockAt(den, CLOCK.x, CLOCK.y, CLOCK.z, 0.42, PAL.coral);
  // the plan: a crayon drawing of the tower, pinned up
  // (two prints: with its title, and the drawing alone for shots where the title would be cut or covered)
  const plans = [true, false].map((titled) => { const plan = pic(0.98, 1.25, 512, (c, W, H) => {
    c.fillStyle = '#fdf6e6'; c.fillRect(0, 0, W, H);
    c.strokeStyle = PAL.ink; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10);
    if (titled) text(c, 'MY PLAN', W / 2, H * 0.11, 84, PAL.coral);
    c.lineWidth = 9; c.lineJoin = 'round';
    for (let k = 0; k < 6; k++) for (let i = 0; i < 6 - k; i++) { const x = W / 2 + (i - (5 - k) / 2) * 62, y = H * 0.88 - k * 68; c.strokeStyle = [PAL.coral, '#5fa894', '#8b78c8'][(i + k) % 3]; c.beginPath(); c.moveTo(x - 27, y); c.lineTo(x, y - 62); c.lineTo(x + 27, y); c.stroke(); }
    c.fillStyle = '#e8b93a'; c.beginPath(); const sx = W / 2, sy = H * 0.24; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? 15 : 34; c.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d); } c.fill();
  }, den, -0.35, 2.55, -2.9);
  plan.rotation.z = 0.04; return plan; });
  // the day card: DAY 1 / DAY 2 on a hook; the third is a wordless page of squares
  const dayCards = [1, 2, 3].map((n) => pic(0.7, 0.62, 400, (c, W, H) => {
    rr(c, 6, 6, W - 12, H - 12, 34); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.stroke();
    c.fillStyle = PAL.coral; c.fillRect(12, 12, W - 24, H * 0.26);
    if (n < 3) text(c, `DAY ${n}`, W / 2, H * 0.64, H * 0.42, PAL.ink, W * 0.84);
    else { c.lineWidth = 7; for (let i = 0; i < 8; i++) { c.strokeStyle = PAL.ink; c.strokeRect(W * (0.13 + (i % 4) * 0.195), H * (0.4 + Math.floor(i / 4) * 0.27), W * 0.15, H * 0.2); } }
  }, den, CLOCK.x, 2.0, -2.9));
  // a bookcase on the left, a lamp on the right, a rug, mugs and a pile of card boxes
  {
    const wood = flat('#a8744f');
    mesh(box(1.15, 1.35, 0.42), wood, den, -2.45, 0.68, -2.65);
    for (const y of [0.5, 1.0]) mesh(box(1.0, 0.36, 0.1), flat('#7f563c'), den, -2.45, y, -2.45, false);
    for (let i = 0; i < 16; i++) mesh(box(0.09, 0.26 + r() * 0.08, 0.2, 0.015), flat([PAL.coral, PAL.butter, PAL.lilac, PAL.mint, PAL.rose][i % 5]), den, -2.87 + (i % 8) * 0.12, (i < 8 ? 0.47 : 0.97), -2.4);
    mesh(cyl(0.16, 0.11, 0.24), flat(PAL.rose), den, -2.6, 1.48, -2.6);
    for (let i = 0; i < 7; i++) { const l = mesh(ball(0.13, 10), flat(['#5fa87c', '#74bd8c'][i % 2]), den, -2.6 + 0.2 * Math.cos(i * 0.9), 1.72 + 0.09 * (i % 3), -2.6 + 0.1 * Math.sin(i * 0.9)); l.scale.set(0.8, 1.6, 0.5); l.rotation.z = -Math.cos(i * 0.9) * 0.7; }
    const rug = canvasTexture(512, 512, (c) => { [PAL.cream, PAL.coral, '#f7d9b4', '#5f9f98', PAL.cream].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(256, 256, 254 - i * 46, 0, 7); c.fill(); }); });
    const rm = mapped(rug, 0.98); rm.transparent = true; rm.alphaTest = 0.5;
    mesh(new THREE.CircleGeometry(2.1, 56), rm, den, 0.1, 0.012, -0.3, false).rotation.x = -Math.PI / 2;
    mesh(cyl(0.2, 0.24, 0.06), flat('#5a4a5c'), den, 2.55, 0.03, -1.7);
    mesh(cyl(0.028, 0.028, 1.9, 10), flat('#5a4a5c'), den, 2.55, 0.95, -1.7);
    mesh(cyl(0.2, 0.38, 0.46, 28), new THREE.MeshStandardMaterial({ color: '#ffdf9c', emissive: '#ffb860', emissiveIntensity: 0.75, roughness: 0.8 }), den, 2.55, 2.05, -1.7, false);
    halo('#ffcf86', 2.6, den, V(2.55, 2.0, -1.5), 0.34);
    for (let i = 0; i < 5; i++) mesh(cyl(0.075, 0.06, 0.15), flat([PAL.cream, PAL.mint, PAL.rose][i % 3]), den, 1.75 + (i % 3) * 0.22, 0.09, -1.95 + Math.floor(i / 3) * 0.26);
    for (let i = 0; i < 4; i++) mesh(box(0.3, 0.13, 0.22, 0.02), flat([PAL.coral, PAL.lilac, PAL.butter, PAL.coral][i]), den, -1.95 + (i % 2) * 0.03, 0.075 + i * 0.13, -1.55).rotation.y = i * 0.3;
  }
  const denLamp = new THREE.PointLight('#ffd49a', 6, 9, 1.6);
  denLamp.position.set(2.2, 2.2, -1.2);
  den.add(denLamp);
  // the stepladder
  const ladder = new THREE.Group();
  ladder.position.copy(LADDER);
  den.add(ladder);
  {
    const lm = flat(PAL.butter), H = LADDER_TOP - 0.03;
    for (const s of [-1, 1]) { const a = mesh(box(0.06, H + 0.05, 0.06, 0.02), lm, ladder, s * 0.27, H / 2, 0.16); a.rotation.x = -0.14; const b = mesh(box(0.05, H + 0.05, 0.05, 0.02), lm, ladder, s * 0.25, H / 2, -0.28); b.rotation.x = 0.2; }
    for (let i = 1; i < 4; i++) mesh(box(0.56, 0.05, 0.13, 0.02), lm, ladder, 0, i * 0.3, 0.25 - i * 0.042);
    mesh(box(0.66, 0.07, 0.4, 0.02), lm, ladder, 0, H, 0);
  }
  const cards = cardTower();
  const cardFront = canvasTexture(256, 362, (c) => {
    c.fillStyle = PAL.ink; c.fillRect(0, 0, 256, 362); rr(c, 9, 9, 238, 344, 20); c.fillStyle = '#ffffff'; c.fill();
    c.fillStyle = '#e8594c'; const x = 128, y = 196; c.beginPath(); c.moveTo(x, y + 62); c.bezierCurveTo(x - 112, y - 20, x - 40, y - 92, x, y - 30); c.bezierCurveTo(x + 40, y - 92, x + 112, y - 20, x, y + 62); c.fill();
    text(c, 'A', 44, 54, 66, '#e8594c'); text(c, 'A', 212, 314, 66, '#e8594c');
  });
  const cardBack = canvasTexture(256, 362, (c) => {
    c.fillStyle = PAL.ink; c.fillRect(0, 0, 256, 362); rr(c, 9, 9, 238, 344, 20); c.fillStyle = '#ffffff'; c.fill(); rr(c, 26, 26, 204, 310, 12); c.fillStyle = '#ee8d7e'; c.fill();
    c.save(); c.clip(); c.strokeStyle = '#fdf0e4'; c.lineWidth = 7; for (let k = -400; k < 700; k += 40) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 362, 362); c.moveTo(k, 362); c.lineTo(k + 362, 0); c.stroke(); } c.restore();
  });
  const edge = flat('#ffffff');
  const cardG = new THREE.BoxGeometry(CW, CH, 0.008);
  const cardM = [edge, edge, edge, edge, mapped(cardFront, 0.6), mapped(cardBack, 0.6)];
  const tower = new THREE.InstancedMesh(cardG, cardM, NCARDS);
  tower.castShadow = tower.receiveShadow = true;
  tower.frustumCulled = false;
  tower.position.copy(TOWER);
  tower.rotation.y = -0.62;
  cards.forEach((_, i) => tower.setColorAt(i, col.set(['#ffffff', '#fff0d2', '#e4f6ee', '#efe6fb'][i % 4])));
  den.add(tower);
  // the ruler of the reaction test
  const ruler = pic(0.15, 0.85, 128, (c, W, H) => {
    c.fillStyle = PAL.butter; c.fillRect(0, 0, W, H); c.strokeStyle = PAL.ink; c.lineWidth = 9; c.strokeRect(4, 4, W - 8, H - 8);
    c.lineWidth = 6; for (let i = 1; i < 24; i++) { c.beginPath(); c.moveTo(4, (i * H) / 24); c.lineTo(i % 4 ? W * 0.36 : W * 0.62, (i * H) / 24); c.stroke(); }
  }, den, 0, 0, 0, 0.1);

  // ================================================================ XRAY: Otto's head from inside
  const xr = new THREE.Group();
  xr.position.copy(XRAY);
  root.add(xr);
  const HR = 2.55;
  mesh(new THREE.CircleGeometry(HR, 80), basic('#5a5cb0', 0.8), xr, 0, 0, -0.5, false);
  mesh(new THREE.TorusGeometry(HR, 0.11, 12, 96), basic('#fbf3e4', 0.92), xr, 0, 0, -0.45, false);
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 30, Math.PI * 1.2), basic('#fbf3e4', 0.92), xr, s * (HR + 0.12), -0.5, -0.5, false).rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 0.4;
  // his waistcoat below the head, drawn as Otto's own: the shirt's V, stitches, buttons and the watch chain
  pic(4.6, 5.6, 768, (c, w, h0) => {
    const h = h0 * (3.6 / 5.6);
    const x0 = w * 0.13, x1 = w * 0.87, m = w / 2;
    c.strokeStyle = PAL.ink; c.lineCap = 'round'; c.lineWidth = 34;
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(m + k * w * 0.33, h * 0.17); c.quadraticCurveTo(m + k * w * 0.47, h * 0.4, m + k * w * 0.44, h0 * 1.05); c.stroke(); }
    c.beginPath(); c.moveTo(x0 + 60, 22); c.lineTo(x1 - 60, 22); c.quadraticCurveTo(x1, 26, x1, 90); c.lineTo(x1, h0 + 40); c.lineTo(x0, h0 + 40); c.lineTo(x0, 90); c.quadraticCurveTo(x0, 26, x0 + 60, 22); c.closePath();
    c.fillStyle = '#9fd8c4'; c.fill(); c.lineWidth = 26; c.stroke();
    c.beginPath(); c.moveTo(m - 92, 34); c.lineTo(m + 92, 34); c.lineTo(m + 34, h * 0.42); c.lineTo(m - 34, h * 0.42); c.closePath(); c.fillStyle = '#fbf3e4'; c.fill(); c.lineWidth = 14; c.stroke();
    c.setLineDash([26, 20]); c.lineWidth = 8; c.strokeStyle = '#fbf3e4'; c.beginPath(); c.moveTo(x0 + 34, h0); c.lineTo(x0 + 34, 100); c.moveTo(x1 - 34, h0); c.lineTo(x1 - 34, 100); c.stroke(); c.setLineDash([]);
    for (const y of [0.52, 0.7, 0.88, 1.06]) { c.beginPath(); c.arc(m, h * y, 17, 0, 7); c.fillStyle = PAL.butter; c.fill(); c.lineWidth = 8; c.strokeStyle = PAL.ink; c.stroke(); }
    c.lineWidth = 10; c.strokeStyle = PAL.butter; c.beginPath(); c.moveTo(m - 20, h * 0.72); c.quadraticCurveTo(m - 110, h * 0.88, m - 190, h * 0.66); c.stroke();
  }, xr, 0, -5.4, -0.6, 0.25);
  const xface = bigFace((() => { const g = new THREE.Group(); g.position.set(0, -0.95, 0); xr.add(g); return g; })(), 0.1, 0.95, '#e8a45a', '#8a6248');
  const brain = new THREE.Group();
  brain.position.set(0, 0.98, 0);
  xr.add(brain);
  interface Cell { awake: THREE.Mesh; asleep: THREE.Mesh; x: number; y: number; th: number; glow: THREE.Mesh }
  const cells: Cell[] = [];
  {
    const A = 1.92, B = 1.18, s = new THREE.Shape();
    for (let i = 0; i <= 220; i++) { const a = (i / 220) * Math.PI * 2, k = 0.93 + 0.085 * Math.abs(Math.sin(a * 7.5)), x = Math.cos(a) * A * k, y = Math.sin(a) * B * k + (Math.sin(a) < 0 ? 0.12 * Math.sin(a) ** 2 : 0); if (i) s.lineTo(x, y); else s.moveTo(x, y); }
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.08, bevelSegments: 5 }), flat('#f09cae', 0.55), brain, 0, 0, -0.2, false);
    // the folds: fat darker worms over the front
    const fm = flat('#d97790', 0.6);
    const fr = rng(12);
    for (let i = 0; i < 17; i++) {
      const a = fr() * 6.28, d = Math.sqrt(fr()) * 0.74, x0 = Math.cos(a) * A * d, y0 = Math.sin(a) * B * d, pts: THREE.Vector3[] = [];
      let th = fr() * 6.28;
      let x = x0, y = y0;
      for (let k = 0; k < 6; k++) { pts.push(V(x, y, 0.15)); th += (fr() - 0.5) * 2.2; const nx = x + Math.cos(th) * 0.2, ny = y + Math.sin(th) * 0.17; if ((nx / A) ** 2 + (ny / B) ** 2 < 0.72) { x = nx; y = ny; } else th += 2; }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.036, 6), fm, brain, 0, 0, 0, false);
    }
    const cellTex = (awake: boolean): Draw => (c, W) => {
      const m = W / 2, R = W * 0.36;
      c.fillStyle = awake ? '#ffe08a' : '#93a0e6'; c.strokeStyle = PAL.ink; c.lineWidth = 13;
      c.beginPath(); c.arc(m, m + 18, R, 0, 7); c.fill(); c.stroke();
      c.fillStyle = PAL.ink; c.lineCap = 'round'; c.lineWidth = 11;
      for (const k of [-1, 1]) { c.beginPath(); if (awake) { c.ellipse(m + k * 32, m + 10, 10, 15, 0, 0, 7); c.fill(); } else { c.arc(m + k * 32, m + 8, 15, 0.25, Math.PI - 0.25); c.stroke(); } }
      c.beginPath(); if (awake) c.arc(m, m + 34, 22, 0.2, Math.PI - 0.2); else c.arc(m, m + 52, 8, 0, 7); c.stroke();
      if (!awake) { c.fillStyle = PAL.coral; c.beginPath(); c.moveTo(m - 72, m - 38); c.quadraticCurveTo(m, m - 128, m + 100, m - 66); c.quadraticCurveTo(m + 40, m - 72, m + 74, m - 34); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(m + 98, m - 60, 17, 0, 7); c.fill(); c.lineWidth = 8; c.stroke(); }
    };
    const pts: [number, number][] = [];
    const cr = rng(41);
    for (let k = 0; k < 4000 && pts.length < 21; k++) { const x = (cr() - 0.5) * 2 * A, y = (cr() - 0.5) * 2 * B; if ((x / A) ** 2 + (y / B) ** 2 < 0.68 && pts.every(([u, v]) => Math.hypot(u - x, v - y) > 0.47)) pts.push([x, y]); }
    const order = pts.map((_, i) => i).sort((i, j) => ((i * 7919) % 23) - ((j * 7919) % 23));
    pts.forEach(([x, y], i) => {
      const awake = pic(0.5, 0.5, 256, cellTex(true), brain, x, y, 0.26, 0.5), asleep = pic(0.5, 0.5, 256, cellTex(false), brain, x, y, 0.27, 0.22);
      const glow = halo('#ffd86a', 0.95, brain, V(x, y - 0.03, 0.3), 0.32);
      cells.push({ awake, asleep, glow, x, y, th: (order.indexOf(i) + 0.5) / pts.length });
    });
  }

  // ================================================================ JAR: the head as a gumball machine
  const jar = new THREE.Group();
  jar.position.copy(JAR);
  root.add(jar);
  const JR = 1.5, JY = 2.75;
  const NB = 330;
  let jarFace: (lid: number, look: number, y?: number) => void;
  let needle: THREE.Group;
  const ballP: { p: THREE.Vector3; th: number }[] = [];
  const balls = new THREE.InstancedMesh(ball(0.155, 14), new THREE.MeshStandardMaterial({ roughness: 0.35 }), NB);
  {
    mesh(new THREE.PlaneGeometry(60, 40), flat('#f0b9a6'), jar, 0, 0, 0, false).rotation.x = -Math.PI / 2;
    const back = wallpaper('#fbdcca', '#f2bea4', 'stripes', [10, 1]);
    mesh(new THREE.PlaneGeometry(40, 16), mapped(back), jar, 0, 8, -5, false);
    // the base: his waistcoat with a dial on it
    mesh(cyl(1.02, 1.3, 1.15, 40), flat(PAL.mint), jar, 0, 0.66, 0);
    mesh(cyl(1.38, 1.38, 0.16, 40), flat('#5fa894'), jar, 0, 0.08, 0);
    mesh(cyl(1.14, 1.06, 0.2, 40), flat('#e8c35a', 0.4), jar, 0, 1.3, 0);
    for (const s of [-1, 1]) { const f = mesh(ball(0.24), flat(PAL.ink), jar, s * 0.6, 0.12, 1.42); f.scale.set(1, 0.6, 1.5); }
    pic(1.3, 0.9, 512, (c, W, H) => {
      rr(c, 8, 8, W - 16, H - 16, 60); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 16; c.strokeStyle = PAL.ink; c.stroke();
      const x = W / 2, y = H * 0.7; ['#7cc4a4', PAL.butter, '#ef7a6a'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 48; c.beginPath(); c.arc(x, y, 160, Math.PI * (1 + i / 3) + 0.03, Math.PI * (1 + (i + 1) / 3) - 0.03); c.stroke(); });
      text(c, 'SLEEPY', x, H * 0.85, 74, PAL.ink);
    }, jar, 0, 0.72, 1.27).rotation.x = -0.2;
    needle = new THREE.Group();
    needle.position.set(0, 0.6, 1.36);
    needle.rotation.x = -0.2;
    jar.add(needle);
    mesh(box(0.06, 0.42, 0.03, 0.012), flat(PAL.ink), needle, 0, 0.18, 0, false);
    mesh(ball(0.07), flat(PAL.ink), needle, 0, 0, 0, false);
    // the glass
    const glass = mesh(ball(JR, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.17, depthWrite: false }), jar, 0, JY, 0, false);
    glass.layers.set(1);
    const shine = pic(0.9, 0.9, 256, (c, W) => { c.strokeStyle = '#ffffff'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.arc(W * 0.95, W * 0.95, W * 0.8, Math.PI * 1.08, Math.PI * 1.42); c.stroke(); }, jar, -0.72, JY + 0.78, 1.12, 0.4);
    shine.layers.set(1);
    const ring = mesh(new THREE.TorusGeometry(JR, 0.035, 8, 80), basic(PAL.ink), jar, 0, JY, 0, false);
    ring.userData.billboard = true;
    billboards.push(ring);
    // the pipe the balls drop from
    mesh(cyl(0.42, 0.34, 0.3), flat('#e8c35a', 0.4), jar, 0, JY + JR + 0.05, 0);
    mesh(cyl(0.27, 0.27, 5), flat('#5fa894'), jar, 0, JY + JR + 2.75, 0);
    const fg = new THREE.Group();
    fg.position.set(0, JY + 0.12, 0);
    jar.add(fg);
    jarFace = bigFace(fg, JR + 0.02, 0.92, '#e8a45a', '#8a6248');
    // where the balls rest: layers of a hexagonal packing inside the sphere, bottom up, a little shaken
    const br = rng(61), all: THREE.Vector3[] = [];
    for (let ly = 0, y = -JR + 0.2; y < JR; y += 0.245, ly++) for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = i * 0.31 + (j % 2) * 0.155 + (ly % 2) * 0.1, z = j * 0.27 + (ly % 2) * 0.12; if (x * x + y * y + z * z < (JR - 0.19) ** 2) all.push(V(x + (br() - 0.5) * 0.05, y + (br() - 0.5) * 0.07, z + (br() - 0.5) * 0.05)); }
    all.slice(0, NB).forEach((p, i) => ballP.push({ p, th: (i + 1) / NB }));
    ballP.forEach((_, i) => balls.setColorAt(i, col.set(['#b49ae0', '#c3b1e1', '#a386d6', '#d6c4f0'][(i * 7) % 4])));
    balls.castShadow = false;
    balls.frustumCulled = false;
    balls.position.y = JY;
    jar.add(balls);
  }

  // ================================================================ KITCHEN: a yellow morning
  const kit = room(KITCHEN, 6, 7, 2, wallpaper('#f3d384', '#fdf0c8', 'tiles', [6, 7]), wallpaper('#f6ead8', '#e8937e', 'damask', [3, 5]), PAL.cream, root);
  windowAt(kit, -0.75, 2.55, -2, 1.5, 1.45, '#ffffff')(true);
  curtain(kit, -1.42, 2.75, 3.45, -1.8, 0.4, PAL.mint);
  curtain(kit, -0.08, 2.75, 3.45, -1.8, 0.4, PAL.mint);
  let shoe: THREE.Group, slot: THREE.Group;
  const puffs: THREE.Mesh[] = [];
  {
    const cab = flat('#7fc0ac');
    mesh(box(5.6, 1.02, 0.9), cab, kit, 0, 0.51, -1.5);
    mesh(box(5.8, 0.1, 1.04), flat(PAL.cream), kit, 0, 1.07, -1.46);
    for (let i = -2; i <= 2; i++) { mesh(box(0.92, 0.76, 0.05), flat('#93d0bc'), kit, i * 1.05, 0.52, -1.04); mesh(ball(0.05), flat(PAL.butter, 0.4), kit, i * 1.05 + 0.32, 0.68, -0.98); }
    // the shelf: plates and mugs, a hanging lamp, pans
    mesh(box(1.7, 0.07, 0.34), flat('#c98f6c'), kit, 1.5, 2.75, -1.82);
    for (let i = 0; i < 4; i++) mesh(cyl(0.11, 0.09, 0.2), flat([PAL.coral, PAL.cream, PAL.lilac, PAL.mint][i]), kit, 0.95 + i * 0.36, 2.89, -1.8);
    for (let i = 0; i < 3; i++) mesh(cyl(0.24, 0.24, 0.03, 32), flat([PAL.cream, PAL.rose, PAL.cream][i]), kit, 1.0 + i * 0.52, 3.5, -1.94, false).rotation.x = Math.PI / 2;
    mesh(cyl(0.02, 0.02, 1.4, 8), flat(PAL.ink), kit, 0.2, 4.5, -0.9);
    mesh(new THREE.ConeGeometry(0.42, 0.36, 32, 1, true), new THREE.MeshStandardMaterial({ color: PAL.coral, side: THREE.DoubleSide, roughness: 0.6 }), kit, 0.2, 3.7, -0.9);
    mesh(ball(0.12), basic('#fff0c0', 1.2), kit, 0.2, 3.58, -0.9, false);
    // a kettle and a jar of jam
    mesh(ball(0.24), flat(PAL.coral, 0.35), kit, -1.55, 1.33, -1.4).scale.y = 0.9;
    mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 24, Math.PI), flat(PAL.ink), kit, -1.55, 1.5, -1.4);
    mesh(cyl(0.035, 0.06, 0.26), flat(PAL.coral, 0.35), kit, -1.3, 1.42, -1.4).rotation.z = -0.8;
    mesh(cyl(0.1, 0.1, 0.2), flat('#d9576a', 0.3), kit, 1.65, 1.22, -1.3);
    mesh(cyl(0.11, 0.11, 0.05), flat(PAL.cream), kit, 1.65, 1.34, -1.3);
    // the toaster, bigger than life so it reads
    const t0 = new THREE.Group();
    t0.position.copy(TOASTER).sub(KITCHEN);
    kit.add(t0);
    mesh(box(0.82, 0.5, 0.42, 0.13), flat('#a9dbe8', 0.3), t0, 0, 0.27, 0);
    mesh(box(0.86, 0.07, 0.46, 0.03), flat('#5a4a5c'), t0, 0, 0.035, 0);
    mesh(box(0.6, 0.03, 0.13, 0.01), basic('#2a1e28'), t0, 0, 0.52, 0, false);
    slot = new THREE.Group();
    t0.add(slot);
    mesh(box(0.1, 0.07, 0.12, 0.02), flat(PAL.coral), slot, 0.45, 0, 0);
    mesh(ball(0.05), flat(PAL.coral), t0, -0.2, 0.16, 0.21, false);
    shoe = new THREE.Group();
    t0.add(shoe);
    const sm = flat('#b98260', 0.6);
    // a boot seen from its side, toe down in the slot: a leg, a foot, a sole, laces
    mesh(box(0.27, 0.42, 0.16, 0.07), sm, shoe, 0, 0.18, 0);
    mesh(box(0.5, 0.2, 0.17, 0.08), sm, shoe, 0.12, -0.06, 0);
    mesh(box(0.53, 0.06, 0.18, 0.02), flat(PAL.cream), shoe, 0.12, -0.17, 0);
    mesh(box(0.3, 0.07, 0.18, 0.03), flat(PAL.coral), shoe, 0, 0.39, 0);
    for (let i = 0; i < 3; i++) mesh(box(0.15, 0.025, 0.19, 0.01), flat(PAL.cream), shoe, 0.09, 0.09 + i * 0.08, 0, false);
    for (let i = 0; i < 9; i++) { const p = mesh(ball(0.12, 12), new THREE.MeshStandardMaterial({ color: '#d9d2de', roughness: 1 }), t0, 0, 0.6, 0, false); puffs.push(p); }
  }

  // ================================================================ BEACH: 1964, sunset
  const beach = new THREE.Group();
  beach.position.copy(BEACH);
  root.add(beach);
  const waves: THREE.Mesh[] = [];
  let ghost: THREE.Group, ghostArm: THREE.Group;
  const dayN: THREE.Mesh[] = [];
  {
    const sand = canvasTexture(1024, 1024, (c) => { const q = rng(2); c.fillStyle = '#f3cf98'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 2600; i++) { c.fillStyle = ['#e2b67c', '#fbe2b6', '#d9a870'][i % 3]; c.beginPath(); c.arc(q() * 1024, q() * 1024, 1.5 + q() * 3, 0, 7); c.fill(); } }, [12, 12]);
    mesh(new THREE.PlaneGeometry(120, 26), mapped(sand, 1), beach, 0, 0, 5, false).rotation.x = -Math.PI / 2;
    mesh(new THREE.PlaneGeometry(300, 120), flat('#3f9aa8', 0.35), beach, 0, -0.12, -66, false).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 16; i++) waves.push(mesh(box(5 + r() * 9, 0.05, 0.12), basic(i % 3 ? '#8fd0cc' : '#ffe2b0', 0.8), beach, -20 + r() * 40, -0.08, -9 - i * 2.2, false));
    mesh(new THREE.CircleGeometry(7, 64), basic('#ffe39a', 1.05), beach, -5, 9, -92, false);
    halo('#ffb070', 36, beach, V(-5, 9, -90), 0.5);
    for (let i = 0; i < 5; i++) { const h = 4 + r() * 1.6, x = [-4.4, 4.6, 7.2, -8, 2.9][i], z = [-5, -4.6, -7, -8, -7.4][i]; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = (r() - 0.5) * 0.18; beach.add(g); mesh(cyl(0.1, 0.17, h, 9), flat('#a8704e'), g, 0, h / 2, 0); for (let k = 0; k < 8; k++) { const l = mesh(ball(0.8, 12), flat(['#3f8f78', '#56a88a'][k % 2]), g, Math.cos(k * 0.785) * 0.72, h - 0.05, Math.sin(k * 0.785) * 0.72); l.scale.set(1, 0.13, 0.26); l.rotation.set(0, -k * 0.785, -0.42); } }
    // a boardwalk and a pastel surf shack
    for (let i = 0; i < 26; i++) mesh(box(0.58, 0.08, 2.4, 0.02), flat(['#d99c72', '#cc8c64', '#e2aa80'][i % 3]), beach, -7.8 + i * 0.61, 0.0, 0.1);
    mesh(box(2.2, 2.3, 1.8), flat('#6fbfb8'), beach, -3.0, 1.15, -3.6);
    mesh(box(2.6, 0.18, 2.3), flat(PAL.coral), beach, -3.0, 2.4, -3.4);
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.SphereGeometry(0.3, 20, 14), flat([PAL.butter, PAL.rose, PAL.cream][i]), beach, -3.6 + i * 0.6, 1.0, -2.55); b.scale.set(0.75, 3.3, 0.18); b.rotation.z = 0.06 * (i - 1); }
    // the street sign
    const sp = new THREE.Group();
    sp.position.copy(SIGNPOST).sub(BEACH);
    beach.add(sp);
    mesh(cyl(0.045, 0.05, 2.35, 12), flat('#d8d4de', 0.4), sp, 0, 1.17, 0);
    mesh(box(1.24, 0.36, 0.05, 0.02), flat('#2f7d6b'), sp, 0, 2.28, 0);
    pic(1.2, 0.33, 512, (c, W, H) => { rr(c, 8, 8, W - 16, H - 16, 26); c.fillStyle = '#2f7d6b'; c.fill(); c.lineWidth = 8; c.strokeStyle = PAL.cream; c.stroke(); text(c, 'PALM STREET', W / 2, H * 0.54, H * 0.52, PAL.cream, W * 0.86); }, sp, 0, 2.28, 0.05, 0.25);
    // what he sees: a round face, a tie and a waving arm on the post
    ghost = new THREE.Group();
    sp.add(ghost);
    pic(0.78, 0.78, 512, (c, W) => {
      const m = W / 2; c.fillStyle = '#fff6de'; c.strokeStyle = PAL.ink; c.lineWidth = 24; c.beginPath(); c.arc(m, m, W * 0.45, 0, 7); c.fill(); c.stroke();
      c.fillStyle = PAL.ink; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(m + k * 66, m - 20, 19, 30, 0, 0, 7); c.fill(); }
      c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.arc(m, m + 32, 74, 0.2, Math.PI - 0.2); c.stroke();
      c.fillStyle = PAL.rose; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(m + k * 126, m + 40, 30, 19, 0, 0, 7); c.fill(); }
    }, ghost, 0, 1.72, 0.08, 0.2);
    const tie = mesh(new THREE.ConeGeometry(0.11, 0.5, 4), flat(PAL.coral), ghost, 0, 1.05, 0.1);
    tie.scale.z = 0.3;
    const am = basic('#1c161e');
    const la = mesh(cyl(0.035, 0.035, 0.62, 8), am, ghost, 0.24, 1.02, 0.06, false);
    la.rotation.z = 0.8;
    mesh(ball(0.065), am, ghost, 0.47, 0.8, 0.06, false);
    ghostArm = new THREE.Group();
    ghostArm.position.set(-0.02, 1.2, 0.06);
    ghost.add(ghostArm);
    mesh(cyl(0.035, 0.035, 0.6, 8), am, ghostArm, 0, 0.3, 0, false);
    mesh(ball(0.065), am, ghostArm, 0, 0.62, 0, false);
    // the count of days: a flip board on two legs
    const fb = new THREE.Group();
    fb.position.set(-0.95, 0, -0.75);
    beach.add(fb);
    for (const s of [-1, 1]) mesh(box(0.07, 1.6, 0.07), flat('#a8704e'), fb, s * 0.5, 0.8, -0.05);
    mesh(box(1.36, 0.98, 0.08), flat('#a8704e'), fb, 0, 1.98, -0.05);
    for (let n = 1; n <= 11; n++) dayN.push(pic(1.24, 0.86, 512, (c, W, H) => { rr(c, 6, 6, W - 12, H - 12, 30); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.stroke(); text(c, 'DAY', W / 2, H * 0.22, H * 0.26, PAL.coral); text(c, String(n), W / 2, H * 0.65, H * 0.62, PAL.ink); }, fb, 0, 1.98, 0.02, 0.2));
  }

  // ================================================================ WARD and BED: two rooms with a bed
  const ward = room(WARD, 6.2, 7.4, 1.7, wallpaper('#c4e2d0', '#e2f4e8', 'stripes', [5, 1]), wallpaper('#eef2ec', '#b8d8cc', 'tiles', [5, 6]), '#ffffff', root);
  const wardBed = bedAt(V(0, 0, 0), '#ffffff', '#f3a08e', '#f9c4b4', ward);
  windowAt(ward, 1.75, 2.65, -1.7, 1.3, 1.6, '#ffffff')(true);
  const wardClock = clockAt(ward, 0.0, 3.0, -1.62, 0.55, '#5fa894');
  mesh(box(0.95, 0.75, 0.05), flat('#ffffff'), ward, -1.75, 2.6, -1.66, false);
  pic(0.86, 0.66, 256, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = PAL.coral; c.fillRect(W / 2 - 24, 24, 48, H - 48); c.fillRect(W / 2 - 76, H / 2 - 24, 152, 48); }, ward, -1.75, 2.6, -1.62);
  const bedR = room(BED, 6.2, 7.2, 1.9, wallpaper('#97a2dc', '#b8c2f2', 'damask', [5, 5.5]), boards('#8a74a8', '#7c689c', [3, 4]), '#cfc4ea', root);
  const bed = bedAt(V(0, 0, 0), '#a8744f', '#c3b1e1', '#e4daf4', bedR);
  windowAt(bedR, 0.95, 2.85, -1.9, 1.5, 1.8, PAL.cream)(false);
  curtain(bedR, 0.02, 1.7, 4.0, -1.68, 0.4, PAL.rose);
  curtain(bedR, 1.88, 1.7, 4.0, -1.68, 0.4, PAL.rose);
  pic(0.8, 0.8, 256, (c, W) => { c.fillStyle = PAL.butter; c.fillRect(0, 0, W, W); c.strokeStyle = PAL.ink; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, W - 10); for (let i = 0; i < 3; i++) { const x = 78 + (i % 2) * 96, y = 98 + i * 52; c.lineWidth = 7; for (const k of [-16, 14]) { c.beginPath(); c.moveTo(x + k, y + 14); c.lineTo(x + k, y + 34); c.stroke(); } c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, y, 36, 22, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.ellipse(x + 36, y - 8, 14, 11, 0.4, 0, 7); c.fill(); } text(c, '1, 2, 3...', W / 2, 40, 42, PAL.ink); }, bedR, -1.35, 3.0, -1.86).rotation.z = -0.05;
  mesh(box(0.62, 0.66, 0.55), flat('#a8744f'), bedR, -1.95, 0.33, -0.75);
  mesh(cyl(0.05, 0.13, 0.34), flat(PAL.coral), bedR, -1.95, 0.83, -0.75);
  const shadeM = new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffbe6a', emissiveIntensity: 0.9 });
  mesh(cyl(0.15, 0.29, 0.34, 28), shadeM, bedR, -1.95, 1.15, -0.75, false);
  const shadeHalo = halo('#ffcf86', 2.2, bedR, V(-1.95, 1.12, -0.4), 0.4);
  const bedLamp = new THREE.PointLight('#ffd49a', 4, 7, 1.6);
  bedLamp.position.set(-1.7, 1.5, 0.2);
  bedR.add(bedLamp);
  const bigPillow = mesh(box(1.5, 0.5, 1.0, 0.24), flat('#ffffff'), bedR, 0, 0, 0);
  bigPillow.rotation.order = 'ZYX';

  // ================================================================ HALL: the record book
  const hall = room(HALL, 9, 6.4, 3.2, wallpaper('#d97868', '#eea08c', 'damask', [6, 4.4]), wallpaper('#f2dcc0', '#c86a5c', 'tiles', [5, 6]), '#e8c35a', root);
  let stampG: THREE.Group, mark: THREE.Mesh;
  {
    for (const s of [-1, 1]) curtain(hall, s * 2.6, 0.1, 5.8, -2.8, 1.5, '#a8475a');
    mesh(cyl(0.16, 0.26, 1.5), flat('#a8744f'), hall, 0, 0.75, -0.35);
    mesh(cyl(0.6, 0.7, 0.12, 40), flat('#a8744f'), hall, 0, 0.06, -0.35);
    const bookG = new THREE.Group();
    bookG.position.set(0, 2.15, -0.12);
    bookG.rotation.x = -0.14;
    hall.add(bookG);
    mesh(box(2.42, 1.62, 0.1, 0.05), flat('#5f7fc0'), bookG, 0, 0, -0.14);
    for (const s of [-1, 1]) {
      const pg = mesh(box(1.12, 1.46, 0.12, 0.04), flat(PAL.cream), bookG, s * 0.565, 0, -0.04);
      pg.rotation.y = -s * 0.07;
    }
    // left page: a drawing of somebody awake among clocks; right page: the record that's closed
    const page = (title: string, lines: string[], art: Draw): Draw => (c, W, H) => {
      c.fillStyle = PAL.cream; c.fillRect(0, 0, W, H);
      text(c, title, W / 2, H * 0.1, 66, PAL.coral, W * 0.9);
      lines.forEach((l, i) => text(c, l, W / 2, H * (0.2 + i * 0.085), 52, PAL.ink, W * 0.9));
      art(c, W, H);
    };
    pic(1.02, 1.36, 640, page('TALLEST HAT', [], (c, W, H) => { c.strokeStyle = PAL.ink; c.lineWidth = 14; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(W / 2, H * 0.76, 92, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#8b78c8'; c.fillRect(W / 2 - 62, H * 0.24, 124, H * 0.42); c.strokeRect(W / 2 - 62, H * 0.24, 124, H * 0.42); c.fillRect(W / 2 - 120, H * 0.65, 240, 30); c.strokeRect(W / 2 - 120, H * 0.65, 240, 30); c.fillStyle = PAL.ink; for (const k of [-1, 1]) { c.beginPath(); c.arc(W / 2 + k * 32, H * 0.76, 12, 0, 7); c.fill(); } c.beginPath(); c.arc(W / 2, H * 0.785, 28, 0.2, Math.PI - 0.2); c.stroke(); }), bookG, -0.565, 0, 0.05).rotation.y = 0.07;
    pic(1.02, 1.36, 640, page('LONGEST TIME', ['WITHOUT SLEEP'], (c, W, H) => { c.strokeStyle = PAL.ink; c.lineWidth = 14; const y = H * 0.62; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(W / 2, y, 170, 0, 7); c.fill(); c.stroke(); for (const k of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(W / 2 + k * 62, y - 26, 48, 0, 7); c.fill(); c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.arc(W / 2 + k * 62, y - 26, 12, 0, 7); c.fill(); c.beginPath(); c.arc(W / 2 + k * 62, y - 16, 66, 0.6, Math.PI - 0.6); c.lineWidth = 7; c.stroke(); c.lineWidth = 14; } c.beginPath(); c.moveTo(W / 2 - 60, y + 86); c.bezierCurveTo(W / 2 - 20, y + 56, W / 2 + 20, y + 116, W / 2 + 60, y + 80); c.stroke(); }), bookG, 0.565, 0, 0.05).rotation.y = -0.07;
    mark = pic(1.0, 0.46, 512, (c, W, H) => { rr(c, 16, 16, W - 32, H - 32, 34); c.fillStyle = '#fff4ea'; c.fill(); c.strokeStyle = '#d8392f'; c.lineWidth = 24; c.stroke(); text(c, 'CLOSED', W / 2, H * 0.54, H * 0.62, '#d8392f', W * 0.8); }, bookG, 0.565, -0.1, 0.14);
    mark.rotation.z = 0.2;
    stampG = new THREE.Group();
    bookG.add(stampG);
    mesh(box(1.0, 0.46, 0.16), flat('#d8392f'), stampG, 0, 0, 0.1);
    mesh(cyl(0.09, 0.13, 0.42), flat('#a8744f'), stampG, 0, 0, 0.36).rotation.x = Math.PI / 2;
    mesh(ball(0.17), flat('#c98f6c'), stampG, 0, 0, 0.62);
    // ropes on brass posts
    for (const s of [-1, 1]) { mesh(cyl(0.04, 0.05, 1.0), flat('#e8c35a', 0.4), hall, s * 1.75, 0.5, 0.35); mesh(ball(0.09), flat('#e8c35a', 0.4), hall, s * 1.75, 1.03, 0.35); mesh(cyl(0.17, 0.2, 0.05), flat('#e8c35a', 0.4), hall, s * 1.75, 0.03, 0.35); const rp = mesh(new THREE.TorusGeometry(0.9, 0.04, 8, 30, 2.2), flat('#a8475a'), hall, s * 2.55, 1.5, 0.35); rp.rotation.z = Math.PI * 1.5 - 1.1; }
    const spot = new THREE.PointLight('#ffe2b0', 2, 9, 1.6);
    spot.position.set(0, 3.8, 1.8);
    hall.add(spot);
  }

  // ================================================================ labels and Zs
  const labels = [0, 1].map(() => {
    const m = new Map<string, THREE.Mesh>();
    for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); }
    return m;
  });
  const zPool = Array.from({ length: 24 }, () => {
    const z = pic(1, 1, 192, (c, W) => { c.font = `700 ${W * 0.92}px Fredoka`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = PAL.ink; c.strokeText('Z', W / 2, W * 0.53); c.fillStyle = '#ffffff'; c.fillText('Z', W / 2, W * 0.53); }, root, 0, 0, 0, 0.2);
    billboards.push(z);
    return z;
  });
  const homeS = pic(0.64, 0.44, 512, (c, W, H) => {
    c.strokeStyle = PAL.ink; c.lineWidth = 9; c.beginPath(); c.moveTo(W * 0.14, H * 0.4); c.lineTo(W / 2, H * 0.06); c.lineTo(W * 0.86, H * 0.4); c.stroke();
    rr(c, 8, H * 0.36, W - 16, H * 0.6, 34); c.fillStyle = PAL.coral; c.fill(); c.lineWidth = 15; c.stroke();
    text(c, 'NOBODY', W / 2, H * 0.53, H * 0.26, PAL.cream, W * 0.8); text(c, 'HOME', W / 2, H * 0.79, H * 0.26, PAL.cream, W * 0.8);
  }, root, 0, 0, 0);
  billboards.push(homeS);
  let zi = 0;

  const face = (cam: THREE.Camera) => {
    const pq = new THREE.Quaternion();
    for (const b of billboards) {
      if (!b.visible) continue;
      b.parent?.getWorldQuaternion(pq);
      b.quaternion.copy(pq.invert().multiply(cam.quaternion));
      if (b.userData.rz) b.rotateZ(b.userData.rz);
    }
    dome.mesh.position.copy(cam.position);
  };
  const Q = new THREE.Quaternion(), Qs = new THREE.Quaternion(), P = V(0, 0, 0), S1 = V(1, 1, 1);

  const W: World = {
    den: (o) => {
      denWin(o.day);
      denClock(o.hour);
      dayCards.forEach((d, i) => { d.visible = i + 1 === (o.dayCard ?? 1); d.position.set(o.cardUp ?? CLOCK.x, o.cardUp !== undefined ? 3.62 : 2.0, -2.9); });
      plans[0].visible = o.title !== false;
      plans[1].visible = o.title === false;
      ladder.visible = o.ladder ?? true;
      tower.visible = o.tower ?? true;
      denLamp.intensity = o.day ? 0 : 6;
      ruler.visible = o.ruler !== undefined && o.ruler !== null;
      if (ruler.visible) ruler.position.set(0.04, o.ruler!, 0.68);
      const n = (o.cards ?? 1) * NCARDS;
      cards.forEach((c, i) => {
        const on = clamp01(n - i);
        if (on <= 0) m4.makeScale(0.0001, 0.0001, 0.0001);
        else if (o.crash === undefined || o.crash === null || o.crash < c.delay) {
          // a tall, thin thing sways a little; the newest card settles from above
          const sway = 0.006 * c.row * Math.sin(o.t * 2.1 + c.row * 0.35);
          P.copy(c.p);
          P.x += sway;
          P.y += 0.3 * (1 - on) ** 2;
          m4.compose(P, c.q, S1);
        } else {
          const d = o.crash - c.delay;
          const tf = Math.sqrt((2 * Math.max(0.02, c.p.y - c.fp.y)) / 6.5) + 0.12; // when it lands
          const u = clamp01(d / tf);
          P.set(lerp(c.p.x, c.fp.x, u), lerp(c.p.y, c.fp.y, u * u) + 0.35 * Math.sin(Math.PI * u) * (c.row % 3) * 0.33, lerp(c.p.z, c.fp.z, u));
          Q.copy(c.q).slerp(c.fq, smoothstep(0, 1, u));
          const w = Math.sin(Math.PI * u);
          Qs.setFromEuler(new THREE.Euler(c.spin.x * w * 0.35, c.spin.y * w * 0.35, c.spin.z * w * 0.35));
          m4.compose(P, Q.multiply(Qs), S1);
        }
        tower.setMatrixAt(i, m4);
      });
      tower.instanceMatrix.needsUpdate = true;
    },
    xray: (o) => {
      xface(o.lid, o.look);
      brain.scale.setScalar(1 + 0.012 * Math.sin(o.t * 3));
      for (const c of cells) {
        const k = smoothstep(c.th - 0.02, c.th + 0.03, o.asleep * 1.05 - 0.03);
        c.awake.visible = k < 0.5;
        c.asleep.visible = k >= 0.5;
        c.glow.visible = k < 0.5;
        const s = 1 + 0.35 * Math.sin(Math.PI * k) + 0.05 * Math.sin(o.t * (k < 0.5 ? 6 : 2) + c.th * 40);
        c.awake.scale.setScalar(s);
        c.asleep.scale.setScalar(s * 0.96);
      }
    },
    jar: (o) => {
      jarFace(o.lid, 0.35 * Math.sin(o.t * 0.9), 0.75 - 1.1 * o.lid);
      needle.rotation.z = lerp(1.25, -1.25, clamp01(o.fill * 1.15)) + 0.05 * Math.sin(o.t * 9);
      const top = 0.95; // the share of the balls that fall at full
      ballP.forEach((b, i) => {
        const age = (o.fill * top - b.th) * 9; // about 0.4 s of falling
        if (age < -1) m4.makeScale(0.0001, 0.0001, 0.0001);
        else { const u = clamp01(1 + age); m4.compose(P.set(b.p.x * u, lerp(JR + 0.1, b.p.y, u * u), b.p.z * u), Q.identity(), S1); }
        balls.setMatrixAt(i, m4);
      });
      balls.instanceMatrix.needsUpdate = true;
    },
    kitchen: (o) => {
      // shoe 0: held above, 1: down in the slot; popK 0..1: it jumps out with smoke
      const pk = clamp01(o.popK);
      shoe.visible = o.shoe >= 0;
      shoe.position.set(lerp(-0.12, 0, smoothstep(0, 1, o.shoe)), lerp(0.86, 0.6, smoothstep(0, 1, o.shoe)) + 0.42 * Math.sin(Math.PI * Math.min(1, pk * 1.05)) * (pk > 0 ? 1 : 0), 0);
      shoe.rotation.z = -0.5 * (1 - clamp01(o.shoe)) + 1.4 * pk * (pk < 1 ? 1 : 1);
      slot.position.y = lerp(0.38, 0.16, clamp01(o.shoe)) + (pk > 0 ? 0.22 : 0);
      puffs.forEach((p, i) => {
        const u = o.popK > 0 ? (o.popK * 1.3 + i / 9) % 1 : 0;
        p.visible = o.popK > 0;
        p.position.set((((i * 37) % 9) / 9 - 0.5) * 0.7 + 0.1 * Math.sin(o.t * 3 + i), 0.45 + u * 0.8, -0.3);
        p.scale.setScalar(0.2 + 1.1 * Math.sin(Math.PI * u));
      });
    },
    beach: (o) => {
      const k = clamp01(o.person);
      ghost.visible = k > 0.01;
      ghost.scale.setScalar(Math.max(0.01, easeOutBack(k)));
      ghost.position.y = 1.5 * (1 - easeOutBack(k));
      ghostArm.rotation.z = 0.98 + 0.16 * Math.sin(o.t * 8);
      dayN.forEach((d, i) => (d.visible = i + 1 === Math.round(o.day)));
      waves.forEach((w, i) => { w.position.x += 0; w.position.z = -9 - i * 2.2 + 0.5 * Math.sin(o.t * 1.1 + i * 1.7); w.scale.x = 0.8 + 0.25 * Math.sin(o.t * 0.9 + i * 2.3); });
    },
    ward: (o) => { wardClock(o.hour); wardBed.set(true, o.t); },
    hall: (o) => {
      const k = clamp01(o.stamp); // 0 raised, 0.5 on the page, 1 lifted away
      stampG.position.set(0.565 + (k > 0.5 ? (k - 0.5) * 2.4 : 0), -0.1 + (k > 0.5 ? (k - 0.5) * 1.2 : 0), k <= 0.5 ? lerp(1.25, 0.16, (k * 2) ** 3) : 0.16 + (k - 0.5) * 1.6);
      stampG.rotation.z = 0.2;
      stampG.visible = k > 0.01 && k < 1;
      mark.visible = k >= 0.5;
    },
    bed: (o) => {
      bed.set(o.inBed, o.t);
      shadeM.emissiveIntensity = 0.9 * o.lamp;
      bedLamp.intensity = 4 * o.lamp;
      (shadeHalo.material as THREE.MeshBasicMaterial).color.set('#ffcf86').multiplyScalar(0.4 * o.lamp);
      bigPillow.visible = !!o.pillow;
      if (o.pillow) { bigPillow.position.copy(o.pillow.pos).sub(BED); bigPillow.rotation.z = o.pillow.rz; }
    },
    label: (o, slotN = 0) => {
      const s = labels[slotN].get(o.text);
      if (!s) throw new Error(`nosleep: no label "${o.text}"`);
      const k = clamp01(o.k);
      s.visible = k > 0.01;
      s.position.copy(o.pos);
      s.scale.setScalar((o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)));
      const m = s.material as THREE.MeshStandardMaterial;
      m.color.setScalar(o.dim ?? 1);
      m.emissiveIntensity = 0.3 * (o.dim ?? 1);
    },
    home: (pos, k) => {
      homeS.visible = k > 0.01;
      const e = easeOutBack(clamp01(k));
      homeS.position.set(pos.x, pos.y + 0.7 * (1 - e), pos.z);
      homeS.userData.rz = 0.25 * (1 - clamp01(k)) + 0.03;
    },
    zs: (pos, t, size, k = 1) => {
      for (let i = 0; i < 3; i++) {
        const z = zPool[zi++ % zPool.length];
        const u = (((t * 0.45 + i / 3) % 1) + 1) % 1;
        z.visible = k > 0.05;
        z.position.set(pos.x + size * (0.9 * u + 0.35 * Math.sin(u * 7)), pos.y + size * 3.0 * u, pos.z);
        z.scale.setScalar(size * k * (0.45 + 0.8 * u) * Math.min(1, u * 6, (1 - u) * 5));
        z.userData.rz = 0.25 * Math.sin(u * 6 + i);
      }
    },
    dome,
    face,
    reset: (t) => {
      zi = 0;
      homeS.visible = false;
      for (const z of zPool) z.visible = false;
      for (const m of labels) for (const s of m.values()) s.visible = false;
      W.den({ hour: 22, day: false, t });
      W.xray({ asleep: 0, lid: 0, look: 0, t });
      W.jar({ fill: 0.3, lid: 0, t });
      W.kitchen({ shoe: 0, popK: 0, t });
      W.beach({ person: 0, day: 1, t });
      W.ward({ hour: 8, t });
      W.hall({ stamp: 0, t });
      W.bed({ inBed: false, lamp: 1, t, pillow: null });
    },
  };
  W.reset(0);
  return W;
}

// The carrots film's own creatures and things: a carrot, heaps of them, the rabbit who wants one, flamingos, a night
// fighter. Drawn from scratch.
import * as THREE from 'three';
import { clamp01, rng } from '../../engine/util';
import { ball, box, cyl, Draw, flat, mesh, P3, PAL, pic, V } from './setkit';

const INK = PAL.ink;
export const ORANGE = '#ff9a40';
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];

// ---------------------------------------------------------------- carrots
const carrotGeo = (n = 18) => { const p: THREE.Vector2[] = [V2(0.001, -0.5)]; for (let i = 1; i <= 14; i++) { const u = i / 14; p.push(V2(0.135 * Math.pow(u, 0.62) * (1 + 0.025 * Math.sin(u * 40)), -0.5 + u * 0.94)); } p.push(V2(0.09, 0.485), V2(0.001, 0.5)); return new THREE.LatheGeometry(p, n); };
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const leafGeo = () => { const g = new THREE.ConeGeometry(0.035, 0.34, 6); g.translate(0, 0.17, 0); return g; };
/** a carrot 1 m long before scaling, the crown up, its middle at the group's origin */
export function carrot(parent: P3, x: number, y: number, z: number, len: number, rz = 0, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz); g.scale.setScalar(len); parent.add(g);
  mesh(carrotGeo(), flat(ORANGE, 0.55), g);
  for (let i = 0; i < 5; i++) { const l = mesh(leafGeo(), flat(i % 2 ? '#5fa868' : '#78bf78'), g, 0, 0.47, 0); l.rotation.set(0.5 * Math.cos(i * 1.256), 0, 0.5 * Math.sin(i * 1.256)); l.scale.set(1.3, i ? 1 : 1.25, 1.3); }
  return g;
}
/** a heap: n carrots over a dome of radius R and height h */
export function heap(parent: P3, x: number, y: number, z: number, n: number, R: number, h: number, len = 0.42, seed = 5) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); const r = rng(seed);
  const a = new THREE.InstancedMesh(carrotGeo(12), new THREE.MeshStandardMaterial({ roughness: 0.55 }), n), b = new THREE.InstancedMesh(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.8 }), n * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), s = V(len, len, len);
  for (let i = 0; i < n; i++) {
    const u = Math.sqrt((i + 0.5) / n), th = i * 2.4, p = V(Math.cos(th) * R * u, h * (1 - u * u) + len * 0.1, Math.sin(th) * R * u);
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, Math.PI / 2 + (r() - 0.5) * 0.9)); m.compose(p, q, s); a.setMatrixAt(i, m); a.setColorAt(i, c.set(['#ff9a40', '#ffac58', '#f58c30'][i % 3]));
    for (let k = 0; k < 2; k++) { const lp = V(0, 0.46, 0).multiplyScalar(len).applyQuaternion(q).add(p), lq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, k ? 0.4 : -0.35))); m.compose(lp, lq, s); b.setMatrixAt(i * 2 + k, m); b.setColorAt(i * 2 + k, c.set(k ? '#5fa868' : '#78bf78')); }
  }
  for (const o of [a, b]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
  const base = mesh(ball(1, 24), flat('#ee8a38'), g, 0, -h * 0.12, 0); base.scale.set(R * 0.9, h * 1.02, R * 0.9);
  return g;
}

// ---------------------------------------------------------------- the rabbit
export type RabMood = 'sit' | 'want' | 'chew' | 'shock' | 'runA' | 'runB' | 'hold' | 'pilot';
const rabbit = (k: RabMood, F: string): Draw => (c, W) => {
  c.scale(W / 512, W / 512); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; const D = 'rgba(70,50,90,0.16)', P = '#f4a3b5';
  const sh = (fill: string, f: () => void, lw = 12) => { c.beginPath(); f(); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); };
  const car = (x: number, y: number, a: number, s = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); for (const [w, q] of [[22, INK], [11, '#5fa868']] as [number, string][]) { c.strokeStyle = q; c.lineWidth = w; for (const d of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(0, -44); c.lineTo(Math.sin(d) * 40, -86); c.stroke(); } } sh('#f08a32', () => { c.moveTo(-24, -44); c.quadraticCurveTo(0, -56, 24, -44); c.quadraticCurveTo(20, 30, 0, 84); c.quadraticCurveTo(-20, 30, -24, -44); }, 9); c.restore(); };
  const run = k === 'runA' || k === 'runB'; let hx = 256, hy = 232;
  if (run) {
    hx = 360; hy = 262; const s = k === 'runA' ? 1 : -1;
    for (const [x, d] of [[150, -s], [310, s]] as [number, number][]) { for (const [w, q] of [[46, INK], [26, F]] as [number, string][]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.moveTo(x, 390); c.lineTo(x + d * 46, 456); c.stroke(); } }
    sh('#ffffff', () => c.arc(70, 350, 30, 0, 7)); sh(F, () => c.ellipse(210, 362, 140, 78, -0.08, 0, 7));
  } else {
    sh('#ffffff', () => c.arc(372, 440, 32, 0, 7)); sh(F, () => c.ellipse(256, 412, 112, 88, 0, 0, 7)); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(256, 420, 62, 62, 0, 0, 7); c.fill();
    for (const d of [-1, 1]) sh(F, () => c.ellipse(256 + d * 66, 484, 50, 22, 0, 0, 7), 11);
  }
  // ears: up, or flat back when he runs, or one bent when he wants something
  for (const d of [-1, 1]) { c.save(); c.translate(hx + d * 42, hy - 66); c.rotate(run ? -0.95 + d * 0.12 : k === 'shock' ? d * 0.08 : d * 0.2); sh(F, () => c.ellipse(0, -74, 30, 88, 0, 0, 7)); c.fillStyle = P; c.beginPath(); c.ellipse(0, -70, 13, 62, 0, 0, 7); c.fill(); c.restore(); }
  sh(F, () => c.ellipse(hx, hy, 104, 90, 0, 0, 7)); c.fillStyle = D; c.beginPath(); c.ellipse(hx + 30, hy + 40, 66, 40, -0.3, 0, 7); c.fill();
  c.fillStyle = '#ffffff'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(hx + d * 24, hy + 34, 30, 24, 0, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(244,140,160,0.55)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(hx + d * 70, hy + 24, 17, 11, 0, 0, 7); c.fill(); }
  if (k === 'pilot') { c.strokeStyle = INK; c.lineWidth = 26; c.beginPath(); c.moveTo(hx - 104, hy - 14); c.lineTo(hx + 104, hy - 14); c.stroke(); for (const d of [-1, 1]) { sh('#e8c35a', () => c.arc(hx + d * 42, hy - 12, 40, 0, 7), 10); sh('#a8e0f4', () => c.arc(hx + d * 42, hy - 12, 27, 0, 7), 7); } }
  c.fillStyle = INK; for (const d of [-1, 1]) { const x = hx + d * 42, y = hy - 12; if (k === 'shock') { sh('#ffffff', () => c.arc(x, y, 24, 0, 7), 8); c.fillStyle = INK; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); } else if (k === 'chew') { c.lineWidth = 11; c.beginPath(); c.arc(x, y + 6, 17, Math.PI + 0.25, -0.25); c.stroke(); } else { c.beginPath(); c.ellipse(x, y, 13, k === 'want' ? 23 : 19, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 4, y - 8, k === 'want' ? 7 : 5, 0, 7); c.fill(); c.fillStyle = INK; } }
  sh('#fffdf6', () => { c.rect(hx - 15, hy + 44, 15, 24); c.rect(hx, hy + 44, 15, 24); }, 6); c.fillStyle = '#e0607e'; c.beginPath(); c.ellipse(hx, hy + 20, 15, 11, 0, 0, 7); c.fill();
  c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(hx - 34, hy + 38); c.quadraticCurveTo(hx - 14, hy + 54, hx, hy + 34); c.quadraticCurveTo(hx + 14, hy + 54, hx + 34, hy + 38); c.stroke();
  if (k === 'hold') car(256, 408, 0.5, 1.2); if (k === 'chew') car(312, 352, 2.2, 1.0); if (run) car(446, 330, -1.5, 0.85);
  if (!run) for (const d of [-1, 1]) sh(F, () => c.ellipse(256 + d * (k === 'want' ? 92 : 52), k === 'want' ? 360 : 402, 25, 20, 0, 0, 7), 10);
};
export interface RabPose { pos: THREE.Vector3; size?: number; mood: RabMood; flip?: boolean; rz?: number; tan?: number }
export class Rabbit {
  readonly g = new THREE.Group(); private a = new Map<RabMood, THREE.Mesh>(); private b = new Map<RabMood, THREE.Mesh>();
  constructor(parent: P3) {
    parent.add(this.g); for (const k of ['sit', 'want', 'chew', 'shock', 'runA', 'runB', 'hold', 'pilot'] as RabMood[]) { const m = pic(1, 1, 640, rabbit(k, '#f6f0fa'), this.g, 0, 0.485, 0, 0.1); m.castShadow = true; this.a.set(k, m); }
    for (const k of ['chew', 'shock', 'sit'] as RabMood[]) { const m = pic(1, 1, 640, rabbit(k, '#ffb65c'), this.g, 0, 0.485, 0, 0.1); m.castShadow = true; this.b.set(k, m); }
  }
  hide() { this.g.visible = false; }
  set(o: RabPose, cam: THREE.Vector3) {
    const g = this.g, k = o.size ?? 0.7; g.visible = true; g.position.copy(o.pos); g.scale.set(k * (o.flip ? -1 : 1), k, k); g.rotation.order = 'YXZ'; g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.rz ?? 0);
    const tan = (o.tan ?? 0) > 0.5 && this.b.has(o.mood); for (const [m, x] of this.a) x.visible = !tan && m === o.mood; for (const [m, x] of this.b) x.visible = tan && m === o.mood;
  }
}

// ---------------------------------------------------------------- flamingos: head up, head down in the water, and a chick
const flam = (down: boolean, F: string, D: string): Draw => (c, W, H) => {
  const s = W / 500; c.scale(s, s); const h = H / s; c.lineJoin = c.lineCap = 'round'; const line = (col: string, w: number, f: () => void) => { c.strokeStyle = INK; c.lineWidth = w + 18; c.beginPath(); f(); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); f(); c.stroke(); };
  line(D, 11, () => { c.moveTo(262, 520); c.lineTo(262, h - 10); }); line(D, 11, () => { c.moveTo(226, 520); c.lineTo(190, 640); c.lineTo(258, 700); });
  const neck = () => { c.moveTo(330, 420); if (down) c.bezierCurveTo(440, 330, 470, 560, 440, 700); else c.bezierCurveTo(440, 400, 400, 260, 340, 220); if (!down) c.bezierCurveTo(280, 170, 310, 80, 380, 90); }; line(F, 34, neck);
  c.beginPath(); c.moveTo(60, 470); c.bezierCurveTo(120, 350, 300, 340, 360, 430); c.bezierCurveTo(380, 520, 240, 570, 160, 530); c.bezierCurveTo(110, 520, 80, 500, 60, 470); c.closePath(); c.fillStyle = F; c.fill(); c.strokeStyle = INK; c.lineWidth = 11; c.stroke();
  for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(110 + i * 50, 470 + i * 6); c.quadraticCurveTo(160 + i * 50, 520, 230 + i * 40, 470); c.strokeStyle = D; c.lineWidth = 11; c.stroke(); }
  const [hx, hy] = down ? [440, 712] : [386, 92]; c.save(); c.translate(hx, hy); if (down) c.rotate(1.5); c.beginPath(); c.ellipse(0, 0, 40, 34, 0, 0, 7); c.fillStyle = F; c.fill(); c.strokeStyle = INK; c.lineWidth = 11; c.stroke();
  c.beginPath(); c.moveTo(30, -14); c.quadraticCurveTo(82, -6, 74, 48); c.quadraticCurveTo(52, 40, 28, 20); c.closePath(); c.fillStyle = '#fff2d8'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(70, 18); c.quadraticCurveTo(80, 34, 74, 50); c.lineTo(58, 36); c.closePath(); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(4, -4, 7, 0, 7); c.fill(); c.restore();
};
const chick = (F: string, D: string): Draw => (c, W) => { c.scale(W / 400, W / 400); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 26; for (const x of [176, 226]) { c.beginPath(); c.moveTo(x, 300); c.lineTo(x, 388); c.stroke(); } c.strokeStyle = D; c.lineWidth = 11; for (const x of [176, 226]) { c.beginPath(); c.moveTo(x, 300); c.lineTo(x, 388); c.stroke(); } const fl = (x: number, y: number, R: number) => { c.beginPath(); for (let i = 0; i <= 36; i++) { const a = (i / 36) * 6.283, q = R * (1 + 0.05 * (i % 2)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = F; c.fill(); c.strokeStyle = INK; c.lineWidth = 12; c.stroke(); }; fl(200, 230, 104); fl(226, 108, 72); c.fillStyle = '#fff'; for (const x of [212, 262]) { c.fillStyle = INK; c.beginPath(); c.arc(x, 100, 12, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 4, 95, 4, 0, 7); c.fill(); } c.beginPath(); c.moveTo(228, 116); c.quadraticCurveTo(286, 112, 278, 158); c.quadraticCurveTo(250, 150, 228, 136); c.closePath(); c.fillStyle = '#d8d2e0'; c.fill(); c.lineWidth = 9; c.stroke(); c.strokeStyle = D; c.lineWidth = 12; c.beginPath(); c.arc(166, 236, 44, 0.4, 2.4); c.stroke(); };
export const FLAM = { up: flam(false, '#f58fa8', '#e06a8c'), down: flam(true, '#f79fb2', '#e06a8c'), chick: chick('#b9b6c6', '#908ca4'), chickPink: chick('#f7a3b6', '#e06a8c') };
export function flamingo(parent: P3, x: number, y: number, z: number, h: number, k: 'up' | 'down', flip = false) { const m = pic(h * 0.55, h, 420, FLAM[k], parent, x, y + h / 2, z, 0.1); m.castShadow = true; if (flip) m.scale.x = -1; return m; }

// ---------------------------------------------------------------- a twin-engined night fighter, nose towards +x
export function plane(parent: P3, col: string, belly: string, own: boolean) {
  const g = new THREE.Group(); parent.add(g); const m = flat(col, 0.6), b = flat(belly, 0.7);
  const fg = new THREE.CapsuleGeometry(0.72, 5.0, 10, 28); fg.rotateZ(Math.PI / 2); const f = mesh(fg, m, g); f.scale.set(1, 1, 0.9); const n = mesh(ball(0.7, 24), b, g, 2.62, -0.05, 0); n.scale.set(1.15, 0.96, 0.88);
  const w = mesh(box(1.7, 0.16, 11, 0.08), m, g, 0.5, -0.12, 0); w.scale.set(1, 1, 1); mesh(box(0.95, 0.12, 4.0, 0.05), m, g, -3.0, 0.25, 0); mesh(box(1.05, 1.7, 0.14, 0.07), m, g, -3.05, 0.95, 0).rotation.z = 0.12;
  const props = [-2.1, 2.1].map((z) => { const e = new THREE.CapsuleGeometry(0.42, 1.5, 8, 20); e.rotateZ(Math.PI / 2); mesh(e, b, g, 1.05, -0.1, z); mesh(new THREE.ConeGeometry(0.2, 0.4, 16), flat('#f5dc8a'), g, 2.4, -0.1, z).rotation.z = -Math.PI / 2; const p = new THREE.Group(); p.position.set(2.3, -0.1, z); g.add(p); for (let i = 0; i < 3; i++) { const q = mesh(box(0.05, 1.3, 0.16, 0.02), flat('#3a3450'), p); q.rotation.x = (i * Math.PI) / 3; } const d = mesh(new THREE.CircleGeometry(0.72, 30), new THREE.MeshBasicMaterial({ color: '#dfe6ff', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), p, 0.02, 0, 0, false); d.rotation.y = Math.PI / 2; d.layers.set(1); return p; });
  if (own) for (const z of [0.66, -0.66]) { const r = pic(0.85, 0.85, 200, (c, W) => { for (const [q, k] of [[0.48, '#f5dc8a'], [0.42, '#3f5fa8'], [0.28, '#fbf3e4'], [0.15, '#d3503c']] as [number, string][]) { c.fillStyle = k; c.beginPath(); c.arc(W / 2, W / 2, W * q, 0, 7); c.fill(); } }, g, -1.35, 0.05, z, 0.05); if (z < 0) r.rotation.y = Math.PI; }
  return { g, props };
}
export const birdPic = (g: P3, s = 0.6) => pic(s, s / 2, 128, (c, W, H) => { c.strokeStyle = INK; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, H * 0.35); c.quadraticCurveTo(W * 0.3, 0, W / 2, H * 0.75); c.quadraticCurveTo(W * 0.7, 0, W - 8, H * 0.35); c.stroke(); }, g, 0, 0, 0);
/** passers-by, drawn */
export const person = (coat: string, hair: string, hat?: string): Draw => (c, W, H) => { c.lineWidth = 11; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.42, H * 0.8); c.lineTo(W * 0.38, H * 0.97); c.moveTo(W * 0.58, H * 0.8); c.lineTo(W * 0.62, H * 0.97); c.stroke(); c.fillStyle = coat; c.beginPath(); c.roundRect(W * 0.27, H * 0.42, W * 0.46, H * 0.42, 40); c.fill(); c.stroke(); c.fillStyle = '#fffaf2'; c.beginPath(); c.arc(W * 0.5, H * 0.26, W * 0.27, 0, 7); c.fill(); c.stroke(); c.fillStyle = hair; c.beginPath(); c.arc(W * 0.5, H * 0.24, W * 0.28, Math.PI * 1.02, -0.06); c.quadraticCurveTo(W * 0.5, H * 0.2, W * 0.22, H * 0.23); c.fill(); c.stroke(); c.fillStyle = INK; for (const k of [0.42, 0.58]) { c.beginPath(); c.ellipse(W * k, H * 0.29, 6, 9, 0, 0, 7); c.fill(); } c.lineWidth = 6; c.beginPath(); c.arc(W * 0.5, H * 0.32, W * 0.07, 0.3, 2.8); c.stroke(); if (hat) { c.lineWidth = 11; c.fillStyle = hat; c.beginPath(); c.ellipse(W * 0.5, H * 0.14, W * 0.38, H * 0.03, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.roundRect(W * 0.3, H * 0.03, W * 0.4, H * 0.11, 16); c.fill(); c.stroke(); } };
void cyl; void clamp01;
/** the chick on its nest: gray, then pink */
export function chickNest(parent: P3, x: number, y: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); const a = pic(0.95, 0.95, 400, FLAM.chick, g, 0, 0.46, 0, 0.1), b = pic(0.95, 0.95, 400, FLAM.chickPink, g, 0, 0.46, 0, 0.1); a.castShadow = b.castShadow = true;
  return { set: (pink: boolean, s: number, t: number) => { a.visible = !pink; b.visible = pink; g.scale.setScalar(s); g.rotation.z = 0.05 * Math.sin(t * 5); } };
}

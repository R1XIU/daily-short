// The lightning remake's own creatures and things: a sheep with a life of its own, jagged bolts, boots, a kite, ferns,
// rain, a lilac car, passers-by under umbrellas. Drawn from scratch.
import * as THREE from 'three';
import { rng } from '../../engine/util';
import { ball, basic, box, cyl, Draw, flat, mesh, P3, PAL, pic, rr, text, V } from './setkit';

const INK = PAL.ink;
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];
export const RED = '#e8503f';

// ---------------------------------------------------------------- the sheep
export type Mood = 'calm' | 'chew' | 'shock' | 'brolly' | 'boots' | 'astro' | 'runA' | 'runB' | 'back';
const sheep = (k: Mood): Draw => (c, W) => {
  c.scale(W / 512, W / 512); c.lineJoin = c.lineCap = 'round'; const F = '#5f5068', wool = '#fff8ee', wide = k === 'shock' || k === 'boots';
  const leg = (x: number, d: number) => { for (const [w, q] of [[34, INK], [16, F]] as [number, string][]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.moveTo(x, 390); c.lineTo(x + d, 474); c.stroke(); } if (k === 'boots') { c.fillStyle = RED; c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.moveTo(x + d - 24, 424); c.lineTo(x + d + 24, 424); c.lineTo(x + d + 26, 466); c.quadraticCurveTo(x + d + 58, 470, x + d + 52, 500); c.lineTo(x + d - 26, 500); c.closePath(); c.fill(); c.stroke(); } };
  const s = k === 'runA' ? 1 : k === 'runB' ? -1 : 0; for (const [x, d] of (k === 'boots' ? [[190, 0], [330, 0]] : [[176, -26 * s], [226, 26 * s], [300, -26 * s], [348, 26 * s]]) as [number, number][]) leg(x, d);
  if (k === 'brolly') { c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.moveTo(330, 330); c.lineTo(330, 70); c.stroke(); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fff6e0' : '#ef7a6a'; c.beginPath(); c.moveTo(330, 20); c.quadraticCurveTo(170 + i * 85, 30, 150 + i * 90, 124); c.quadraticCurveTo(195 + i * 90, 96, 240 + i * 90, 124); c.quadraticCurveTo(260 + i * 85 - (i < 2 ? 0 : 20), 30, 330, 20); c.closePath(); c.fill(); c.lineWidth = 9; c.stroke(); } }
  // wool: a scalloped cloud, or spikes when the air is charged
  const n = wide && k === 'shock' ? 26 : 12, R = 128; c.beginPath(); if (k === 'shock') { for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * 6.283, q = i % 2 ? 1.0 : 1.32; c.lineTo(262 + Math.cos(a) * R * 1.12 * q, 318 + Math.sin(a) * R * 0.76 * q); } } else for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; const p = (z: number, q: number) => [262 + Math.cos(z) * R * 1.16 * q, 318 + Math.sin(z) * R * 0.78 * q]; if (!i) { const [x, y] = p(a, 1); c.moveTo(x, y); } const [mx, my] = p((a + b) / 2, 1.34), [x, y] = p(b, 1); c.quadraticCurveTo(mx, my, x, y); } c.closePath(); c.fillStyle = wool; c.fill(); c.strokeStyle = INK; c.lineWidth = 12; c.stroke();
  c.strokeStyle = 'rgba(120,100,140,0.35)'; c.lineWidth = 9; for (const [x, y] of [[230, 290], [300, 340], [340, 280], [240, 360], [290, 252]]) { c.beginPath(); c.arc(x, y, 18, 0.3, 3.6); c.stroke(); }
  if (k === 'back') return;
  // the head at the left, over the wool
  const hx = 168, hy = 236; for (const d of [-1, 1]) { c.save(); c.translate(hx + d * 62, hy - 18); c.rotate(d * (k === 'shock' ? -0.35 : 0.45)); c.beginPath(); c.ellipse(d * 20, 0, 34, 17, 0, 0, 7); c.fillStyle = F; c.fill(); c.lineWidth = 10; c.strokeStyle = INK; c.stroke(); c.restore(); }
  c.beginPath(); c.ellipse(hx, hy + 10, 66, 80, 0, 0, 7); c.fillStyle = F; c.fill(); c.lineWidth = 12; c.strokeStyle = INK; c.stroke();
  c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5) * Math.PI; c.arc(hx + Math.cos(a) * 44, hy - 48 + Math.sin(a) * 22, k === 'shock' ? 27 : 23, 0, 7); } c.fillStyle = wool; c.lineWidth = 16; c.strokeStyle = INK; c.stroke(); c.fill();
  for (const d of [-1, 1]) { const x = hx + d * 27, y = hy + 4; c.lineWidth = 8; if (k === 'chew') { c.strokeStyle = '#fff'; c.beginPath(); c.arc(x, y + 6, 14, Math.PI + 0.2, -0.2); c.stroke(); } else { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, k === 'shock' ? 24 : 19, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x + 4, y + 2, k === 'shock' ? 6 : 10, 0, 7); c.fill(); } }
  c.fillStyle = '#f4a3b5'; c.beginPath(); c.ellipse(hx, hy + 44, 15, 10, 0, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); if (k === 'shock') c.ellipse(hx, hy + 68, 9, 12, 0, 0, 7); else c.arc(hx, hy + 54, 18, 0.4, 2.7); c.stroke();
  if (k === 'chew') { c.strokeStyle = '#6fb860'; c.lineWidth = 10; for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(hx + 12, hy + 66); c.lineTo(hx - 34 + d * 16, hy + 92 + d * 6); c.stroke(); } }
  if (k === 'astro') { c.fillStyle = 'rgba(190,230,255,0.35)'; c.strokeStyle = '#ffffff'; c.lineWidth = 12; c.beginPath(); c.arc(hx, hy, 112, 0, 7); c.fill(); c.stroke(); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(hx, hy, 119, 0, 7); c.stroke(); }
};
export interface SheepPose { pos: THREE.Vector3; size?: number; mood: Mood; flip?: boolean; rz?: number }
export class Sheep {
  readonly g = new THREE.Group(); private a = new Map<Mood, THREE.Mesh>();
  constructor(parent: P3) { parent.add(this.g); for (const k of ['calm', 'chew', 'shock', 'brolly', 'boots', 'astro', 'runA', 'runB', 'back'] as Mood[]) { const m = pic(1, 1, 640, sheep(k), this.g, 0, 0.475, 0, 0.1); m.castShadow = true; this.a.set(k, m); } }
  hide() { this.g.visible = false; }
  set(o: SheepPose, cam: THREE.Vector3) { const g = this.g, k = o.size ?? 0.9; g.visible = true; g.position.copy(o.pos); g.scale.set(k * (o.flip ? -1 : 1), k, k); g.rotation.order = 'YXZ'; g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.rz ?? 0); for (const [m, x] of this.a) x.visible = m === o.mood; }
}

// ---------------------------------------------------------------- bolts: jagged tubes, a white core in a violet glow
export function zig(a: THREE.Vector3, b: THREE.Vector3, seed: number, amp: number, n: number) {
  const r = rng(seed), d = b.clone().sub(a), side = V(0, 0, 1).cross(d).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0);
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return a.clone().addScaledVector(d, u).addScaledVector(side, (i && i < n ? (r() - 0.5) * 2 : 0) * amp).add(V(0, 0, (i && i < n ? r() - 0.5 : 0) * amp * 0.4)); });
}
const CORE = basic('#fffbe0', 1.12), GLOW = () => new THREE.MeshBasicMaterial({ color: '#9a86ff', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
export function rope(parent: P3, pts: THREE.Vector3[], r: number, glow = 2.6, core: THREE.Material = CORE) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.02), g = new THREE.Group(); parent.add(g); const n = pts.length * 4;
  mesh(new THREE.TubeGeometry(c, n, r, 6), core, g, 0, 0, 0, false).receiveShadow = false; if (glow) { const o = mesh(new THREE.TubeGeometry(c, n, r * glow, 8), GLOW(), g, 0, 0, 0, false); o.layers.set(1); } return g;
}
/** a bolt from a to b with side branches, in three shapes that flicker; set(k, t): k 0 hides it */
export function bolt(parent: P3, a: THREE.Vector3, b: THREE.Vector3, r: number, seed = 1, amp = 0.9, n = 9, branches = 4) {
  const v = [0, 1, 2].map((i) => { const g = new THREE.Group(); parent.add(g); const p = zig(a, b, seed + i * 7, amp, n); rope(g, p, r); const q = rng(seed + i); for (let j = 0; j < branches; j++) { const s = p[1 + Math.floor(((j + 0.5) / branches) * (n - 2))], len = a.distanceTo(b) * (0.16 + 0.14 * q()); rope(g, zig(s, s.clone().add(V((j % 2 ? 1 : -1) * len * 0.8, -len * 0.75, 0)), seed + j * 3 + i, amp * 0.35, 5), r * 0.45); } return g; });
  return (k: number, t: number) => v.forEach((g, i) => (g.visible = k > 0.02 && i === Math.floor(t * 16) % 3));
}
/** the current over a figure 1.85 m tall, feet at the group's origin, facing the camera */
export function aura(parent: P3) {
  const g = new THREE.Group(); parent.add(g); const side = [[0.02, 1.95], [0.24, 1.86], [0.41, 1.6], [0.36, 1.32], [0.3, 1.1], [0.32, 0.85], [0.27, 0.6], [0.2, 0.35], [0.22, 0.1], [0.55, 0.02], [0.95, -0.02]];
  const v = [0, 1, 2].map((i) => { const h = new THREE.Group(); g.add(h); const q = rng(40 + i); for (const s of [-1, 1]) { rope(h, side.map(([x, y], j) => V(s * (x + (q() - 0.5) * 0.09), y + (q() - 0.5) * 0.05, 0.12 + 0.02 * (j % 2))), 0.02, 2.8); rope(h, [V(s * 0.42, 1.95, 0.1), ...[0.5, 0.3, 0.42].map((x, j) => V(s * (x + 0.08 * q()), 1.7 - 0.25 * j, 0.1))], 0.012, 2.6); } return h; });
  return (o: { pos: THREE.Vector3; k: number; t: number; cam: THREE.Vector3 } | null) => { g.visible = !!o && o.k > 0.02; if (!o) return; g.position.copy(o.pos); g.rotation.y = Math.atan2(o.cam.x - o.pos.x, o.cam.z - o.pos.z); v.forEach((h, i) => (h.visible = i === Math.floor(o.t * 18) % 3)); };
}

// ---------------------------------------------------------------- weather
export function rain(parent: P3) {
  const N = 620, m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.46, 0.014), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.5, depthWrite: false, fog: false }), N); m.layers.set(1); m.frustumCulled = false; parent.add(m); const r = rng(77), s = Array.from({ length: N }, () => [r(), r(), r(), 0.8 + 0.5 * r()]), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.12)), one = V(1, 1, 1);
  return (k: number, t: number, c: THREE.Vector3) => { m.visible = k > 0.02; if (!m.visible) return; m.count = Math.floor(N * Math.min(1, k)); for (let i = 0; i < m.count; i++) { const [x, y, z, v] = s[i], fy = (((y - t * v * 1.25) % 1) + 1) % 1; M.compose(V(c.x - 5 + 10 * x + fy * -0.9, c.y - 4 + 9 * fy, c.z - 3.2 - 9 * z), Q, one); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; };
}
export function puffs(parent: P3, n: number, r: number, color = '#ffffff', op = 0.7) { return Array.from({ length: n }, (_, i) => { const m = mesh(ball(r * (0.7 + 0.2 * (i % 4)), 14), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: op, roughness: 1, depthWrite: false }), parent, 0, 0, 0, false); m.layers.set(1); return m; }); }
export function cloud(parent: P3, x: number, y: number, z: number, s: number, m: THREE.Material) { const c = new THREE.Group(); parent.add(c); c.position.set(x, y, z); c.scale.setScalar(s); for (let k = 0; k < 5; k++) { const b = mesh(ball(1.0 - 0.13 * Math.abs(k - 2), 16), m, c, (k - 2) * 0.95, 0.35 * (k % 2), 0, false); b.scale.y = 0.62; b.receiveShadow = false; } return c; }

// ---------------------------------------------------------------- things
export const bootPic: Draw = (c, W, H) => { c.lineJoin = 'round'; c.fillStyle = RED; c.strokeStyle = INK; c.lineWidth = W * 0.05; c.beginPath(); c.moveTo(W * 0.2, H * 0.08); c.lineTo(W * 0.56, H * 0.08); c.lineTo(W * 0.58, H * 0.56); c.quadraticCurveTo(W * 0.96, H * 0.6, W * 0.94, H * 0.86); c.lineTo(W * 0.16, H * 0.86); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff0d8'; c.fillRect(W * 0.13, H * 0.84, W * 0.84, H * 0.1); c.strokeRect(W * 0.13, H * 0.84, W * 0.84, H * 0.1); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(W * 0.32, H * 0.32, W * 0.04, H * 0.15, 0, 0, 7); c.fill(); };
export const kitePic: Draw = (c, W, H) => { c.lineJoin = 'round'; const P = [[W / 2, H * 0.03], [W * 0.95, H * 0.38], [W / 2, H * 0.97], [W * 0.05, H * 0.38]]; ['#ef5a4a', '#f5c84a', '#ef5a4a', '#f5c84a'].forEach((k, i) => { const [a, b] = [P[i], P[(i + 1) % 4]]; c.fillStyle = k; c.beginPath(); c.moveTo(W / 2, H * 0.38); c.lineTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.closePath(); c.fill(); }); c.strokeStyle = INK; c.lineWidth = W * 0.045; c.beginPath(); P.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.moveTo(P[0][0], P[0][1]); c.lineTo(P[2][0], P[2][1]); c.moveTo(P[1][0], P[1][1]); c.lineTo(P[3][0], P[3][1]); c.stroke(); };
/** a fern: every stroke with its distance from the root, so it can grow */
export function fernSegs(seed: number) { const r = rng(seed), out: [number, number, number, number, number, number][] = []; const go = (x: number, y: number, a: number, len: number, w: number, d: number, lv: number) => { const n = lv === 0 ? 15 : lv === 1 ? 9 : 5; for (let i = 0; i < n; i++) { const s = len / n, x1 = x + Math.cos(a) * s, y1 = y + Math.sin(a) * s, ww = w * (1 - 0.75 * (i / n)); out.push([x, y, x1, y1, ww, d]); d += s; x = x1; y = y1; a += (r() - 0.5) * 0.24; if (lv < 2 && i > 0) for (const q of [-1, 1]) go(x, y, a + q * (0.75 + 0.25 * r()), len * (lv ? 0.34 : 0.4) * (1 - 0.72 * (i / n)) * (0.8 + 0.4 * r()), ww * 0.62, d, lv + 1); } }; go(0, 0, 0, 1, 0.026, 0, 0); return out; }
export const fernDraw = (segs: ReturnType<typeof fernSegs>, k: number, col: string): Draw => (c, W, H) => { c.lineCap = 'round'; c.strokeStyle = col; for (const [x0, y0, x1, y1, w, d] of segs) { if (d > k * 1.5) continue; c.lineWidth = w * W * 0.9 + 1.5; c.beginPath(); c.moveTo(W * (0.03 + x0 * 0.92), H * 0.5 + y0 * W * 0.92); c.lineTo(W * (0.03 + x1 * 0.92), H * 0.5 + y1 * W * 0.92); c.stroke(); } };
export const person = (coat: string, hair: string, grey = false): Draw => (c, W, H) => { c.lineWidth = 11; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(W * (0.5 + d * 0.08), H * 0.8); c.lineTo(W * (0.5 + d * 0.12), H * 0.97); c.stroke(); } c.fillStyle = coat; c.beginPath(); c.roundRect(W * 0.27, H * 0.46, W * 0.46, H * 0.38, 40); c.fill(); c.stroke(); c.fillStyle = grey ? '#c8c4d0' : '#fffaf2'; c.beginPath(); c.arc(W * 0.5, H * 0.3, W * 0.28, 0, 7); c.fill(); c.stroke(); c.fillStyle = hair; c.beginPath(); c.arc(W * 0.5, H * 0.28, W * 0.29, Math.PI * 1.02, -0.06); c.quadraticCurveTo(W * 0.5, H * 0.22, W * 0.21, H * 0.27); c.fill(); c.stroke(); c.fillStyle = INK; for (const k of [0.41, 0.59]) { if (grey) { c.lineWidth = 7; c.beginPath(); c.arc(W * k, H * 0.32, 12, 0.2, 2.9); c.stroke(); } else { c.beginPath(); c.ellipse(W * k, H * 0.33, 7, 11, 0, 0, 7); c.fill(); } } c.lineWidth = 7; c.beginPath(); if (grey) { c.moveTo(W * 0.44, H * 0.4); c.lineTo(W * 0.56, H * 0.4); } else c.arc(W * 0.5, H * 0.37, W * 0.07, 0.3, 2.8); c.stroke(); };
export const brolly = (a: string): Draw => (c, W, H) => { c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(W / 2, H * 0.2); c.lineTo(W / 2, H * 0.97); c.stroke(); for (let i = 0; i < 4; i++) { const x0 = W * (0.04 + i * 0.23), x1 = x0 + W * 0.23; c.fillStyle = i % 2 ? '#fff6e0' : a; c.beginPath(); c.moveTo(W / 2, H * 0.06); c.quadraticCurveTo(x0 + (i < 2 ? 4 : 34), H * 0.14, x0, H * 0.52); c.quadraticCurveTo((x0 + x1) / 2, H * 0.4, x1, H * 0.52); c.quadraticCurveTo(x1 - (i < 2 ? 34 : 4), H * 0.14, W / 2, H * 0.06); c.closePath(); c.fill(); c.stroke(); } };
/** LIKE and SUBSCRIBE, our own two buttons on a board */
export const likeBoard: Draw = (c, W, H) => {
  c.lineJoin = c.lineCap = 'round'; rr(c, 10, 10, W - 20, H - 20, 40); c.fillStyle = '#fff6e0'; c.fill(); c.lineWidth = 15; c.strokeStyle = INK; c.stroke();
  rr(c, W * 0.07, H * 0.1, W * 0.86, H * 0.36, 40); c.fillStyle = '#7cc8a4'; c.fill(); c.lineWidth = 11; c.stroke(); text(c, 'LIKE', W * 0.6, H * 0.29, H * 0.25, '#ffffff', W * 0.5);
  c.save(); c.translate(W * 0.23, H * 0.285); c.scale(H * 0.0031, H * 0.0031); c.fillStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.moveTo(-14, 34); c.lineTo(-14, -4); c.lineTo(6, -44); c.quadraticCurveTo(24, -44, 20, -12); c.lineTo(42, -12); c.quadraticCurveTo(52, -8, 48, 6); c.lineTo(40, 32); c.quadraticCurveTo(36, 38, 26, 38); c.lineTo(-8, 38); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-42, -8, 24, 48, 6); c.fill(); c.stroke(); c.restore();
  rr(c, W * 0.07, H * 0.54, W * 0.86, H * 0.36, 40); c.fillStyle = '#ef5a4a'; c.fill(); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); text(c, 'SUBSCRIBE', W * 0.5, H * 0.73, H * 0.25, '#ffffff', W * 0.74);
};
export const batteryPic: Draw = (c, W, H) => { c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = W * 0.045; c.fillStyle = '#fff6e0'; c.beginPath(); c.roundRect(W * 0.05, H * 0.12, W * 0.8, H * 0.76, 24); c.fill(); c.stroke(); c.fillStyle = '#c8c0d8'; c.beginPath(); c.roundRect(W * 0.86, H * 0.34, W * 0.1, H * 0.32, 8); c.fill(); c.stroke(); c.fillStyle = '#ef7a6a'; c.beginPath(); c.roundRect(W * 0.11, H * 0.24, W * 0.07, H * 0.52, 6); c.fill(); };

// ---------------------------------------------------------------- the lilac car, its nose towards +x, wheels on the group's y 0
const HOT = basic('#fff48a', 1.15);
export function car(parent: P3) {
  const g = new THREE.Group(); parent.add(g); const m = flat('#b79ae0', 0.3), d = flat('#8d72bc', 0.35), k = flat('#3a3450', 0.6), cr = flat('#f5eef8', 0.2);
  mesh(box(3.5, 0.62, 1.55, 0.2), m, g, 0, 0.72, 0); mesh(box(0.95, 0.24, 1.42, 0.12), m, g, 1.2, 1.08, 0); mesh(box(0.6, 0.2, 1.42, 0.1), m, g, -1.42, 1.05, 0); mesh(box(3.6, 0.12, 1.6, 0.05), d, g, 0, 0.48, 0);
  mesh(box(1.95, 0.14, 1.46, 0.07), m, g, -0.22, 2.02, 0); for (const z of [-0.66, 0.66]) { for (const [x, r] of [[-1.17, 0.06], [-0.2, 0], [0.78, -0.13]]) mesh(box(0.09, 1.05, 0.09, 0.03), m, g, x, 1.52, z).rotation.z = -r; mesh(box(0.2, 0.06, 0.03, 0.01), cr, g, -0.45, 0.88, z * 1.19); }
  const gl = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }); const w = mesh(box(1.86, 0.94, 0.02, 0.005), gl, g, -0.2, 1.5, 0.68, false); w.layers.set(1);
  for (const x of [-1.1, 1.12]) for (const z of [-0.76, 0.76]) { const q = mesh(cyl(0.36, 0.36, 0.22, 26), k, g, x, 0.36, z); q.rotation.x = Math.PI / 2; mesh(cyl(0.19, 0.19, 0.25, 20), cr, g, x, 0.36, z, false).rotation.x = Math.PI / 2; }
  for (const z of [-0.5, 0.5]) { mesh(ball(0.14, 14), basic('#fff0b0', 1.1), g, 1.72, 0.82, z, false); mesh(box(0.05, 0.12, 0.2, 0.02), flat('#ef5a4a'), g, -1.75, 0.82, z, false); } mesh(box(0.1, 0.12, 1.5, 0.04), cr, g, 1.76, 0.52, 0); mesh(cyl(0.012, 0.012, 0.7, 6), k, g, -1.0, 2.4, -0.5); mesh(box(0.5, 0.55, 1.2, 0.1), flat('#f5dc8a'), g, -0.95, 1.1, 0); const st = mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 22), k, g, 0.5, 1.22, 0.2); st.rotation.y = Math.PI / 2 - 0.4;
  // the current in the shell: over the roof, down the pillars, along the sills, off the wheels
  const arcs = [0, 1, 2].map((i) => { const h = new THREE.Group(); g.add(h); const q = rng(60 + i), j = (x: number, y: number) => V(x + (q() - 0.5) * 0.1, y + (q() - 0.5) * 0.08, 0.86); rope(h, [j(-1.2, 2.12), j(-0.7, 2.1), j(-0.2, 2.14), j(0.3, 2.1), j(0.75, 2.05), j(0.88, 1.6), j(1.0, 1.25), j(1.5, 1.2), j(1.72, 0.9), j(1.5, 0.5), j(1.2, 0.2), j(1.3, 0.02)], 0.026, 3, HOT); rope(h, [j(-1.18, 2.1), j(-1.25, 1.6), j(-1.4, 1.2), j(-1.7, 0.95), j(-1.5, 0.5), j(-1.2, 0.2), j(-1.3, 0.02)], 0.026, 3, HOT); rope(h, [j(-0.2, 2.1), j(-0.15, 1.5), j(-0.3, 1.05), j(0.3, 0.7), j(0.9, 0.55)], 0.018, 3, HOT); return h; });
  return { g, set: (k2: number, t: number) => arcs.forEach((h, i) => (h.visible = k2 > 0.02 && i === Math.floor(t * 17) % 3)) };
}

// The no-parachute film's own creatures: a squirrel who wears the wrong backpack, an airman of 1944, a skydiver, a duck,
// passers-by (round figures, no real person). Drawn from scratch.
import * as THREE from 'three';
import { ball, Draw, mesh, P3, PAL, pic, rr, text } from './setkit';

const INK = PAL.ink;
type C = CanvasRenderingContext2D;
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];
export const RED = '#e8503f', YEL = '#ffd24a';
const base = (c: C, W: number, k = 512) => { c.scale(W / k, W / k); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 12; };
export const fs = (c: C, k: string) => { c.fillStyle = k; c.fill(); c.stroke(); };
export const el = (c: C, x: number, y: number, a: number, b: number, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); };
const line = (c: C, w: number, ...p: number[]) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
/** a limb: an ink line with a colour inside */
const limb = (c: C, k: string, w: number, ...p: number[]) => { c.strokeStyle = INK; line(c, w + 22, ...p); c.strokeStyle = k; line(c, w, ...p); c.strokeStyle = INK; c.lineWidth = 12; };

export interface SpritePose<K extends string> { pos: THREE.Vector3; size?: number; mood: K; flip?: boolean; rz?: number; sy?: number }
/** a cut-out with moods, standing on its feet (its picture's bottom), turned to the camera; turned about its middle when mid is set */
export class Sprite<K extends string> {
  readonly g = new THREE.Group(); private a = new Map<K, THREE.Mesh>();
  constructor(parent: P3, moods: K[], draw: (k: K) => Draw, w = 1, h = 1, px = 512, glow = 0.12) { parent.add(this.g); for (const k of moods) { const m = pic(w, h, px, draw(k), this.g, 0, h / 2 - 0.02, 0, glow); m.castShadow = true; this.a.set(k, m); } this.g.visible = false; }
  hide() { this.g.visible = false; }
  set(o: SpritePose<K> & { mid?: boolean }, cam: THREE.Vector3) { const g = this.g, k = o.size ?? 0.9, a = o.rz ?? 0; g.visible = true; g.position.copy(o.pos); if (o.mid) { const r = 0.48 * k, yaw = Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z); g.position.y -= r * Math.cos(a); g.position.x += r * Math.sin(a) * Math.cos(yaw); g.position.z -= r * Math.sin(a) * Math.sin(yaw); } g.scale.set(k * (o.flip ? -1 : 1), k * (o.sy ?? 1), k); g.rotation.order = 'YXZ'; g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), a); for (const [m, x] of this.a) x.visible = m === o.mood; }
}

// ---------------------------------------------------------------- the squirrel (faces +x), in somebody's parachute
export type Squirrel = 'stand' | 'wide' | 'happy' | 'walkA' | 'walkB' | 'fly' | 'flyB' | 'hang';
const F = '#c8794a', F2 = '#e8a878', BEL = '#ecd8b8';
const tail = (c: C, x: number, y: number, s: number, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.beginPath(); c.moveTo(20, 20); c.bezierCurveTo(-150, 40, -190, -110, -120, -210); c.bezierCurveTo(-60, -290, 60, -250, 40, -170); c.bezierCurveTo(24, -120, -30, -140, -24, -90); c.bezierCurveTo(-20, -50, 20, -40, 20, 20); c.closePath(); fs(c, F); c.strokeStyle = F2; c.lineWidth = 22; c.beginPath(); c.moveTo(-50, 0); c.bezierCurveTo(-120, -60, -110, -160, -40, -206); c.stroke(); c.strokeStyle = INK; c.lineWidth = 12; c.restore(); };
const sqHead = (c: C, x: number, y: number, k: Squirrel, front = false) => {
  for (const d of front ? [-1, 1] : [-0.75, 0.35]) { c.beginPath(); c.moveTo(x + d * 62 - 26, y - 62); c.lineTo(x + d * 72, y - 136); c.lineTo(x + d * 62 + 32, y - 58); c.closePath(); fs(c, F); }
  el(c, x, y, 98, 84); fs(c, F); el(c, x + (front ? 0 : 34), y + 34, 62, 40); c.fillStyle = BEL; c.fill();
  const ex = front ? [x - 38, x + 38] : [x + 4, x + 62], w = k === 'wide', shut = k === 'happy' || k === 'fly' || k === 'hang';
  for (const q of ex) { if (shut) { c.lineWidth = 11; c.beginPath(); c.arc(q, y + 2, 17, 3.4, 6.0); c.stroke(); } else { el(c, q, y - 8, w ? 26 : 20, w ? 28 : 22); c.lineWidth = 9; fs(c, '#f4f0e8'); c.fillStyle = INK; el(c, q + (front ? 0 : 5), y - 6, 10, 12); c.fill(); } }
  c.fillStyle = INK; const nx = x + (front ? 0 : 42); el(c, nx, y + 24, 13, 9); c.fill(); c.lineWidth = 9; c.beginPath(); if (w) { el(c, nx, y + 52, 13, 15); fs(c, '#6a1c28'); } else { c.arc(nx, y + 34, 22, 0.4, 2.74); c.stroke(); } el(c, nx, y + (w ? 76 : 62), 0.1, 0.1);
  c.fillStyle = '#ef9a8a'; for (const q of front ? [x - 72, x + 72] : [x - 38, x + 84]) { el(c, q, y + 28, 13, 9); c.fill(); }
};
const packPic = (c: C, x: number, y: number, w: number, h: number) => { rr(c, x, y, w, h, 24); c.lineWidth = 12; fs(c, RED); rr(c, x + w * 0.16, y + h * 0.42, w * 0.68, h * 0.4, 12); c.lineWidth = 9; fs(c, YEL); c.lineWidth = 12; };
const squirrel = (k: Squirrel): Draw => (c, W) => {
  base(c, W);
  if (k === 'fly' || k === 'flyB') { // from the front, spread like a kite
    const q = k === 'fly' ? 0 : 14; tail(c, 256, 420, 0.62, 0.35 + q * 0.01); packPic(c, 176, 170, 160, 150); for (const d of [-1, 1]) { limb(c, F, 40, 256 + d * 50, 262, 256 + d * 190, 190 - q); limb(c, F, 44, 256 + d * 50, 370, 256 + d * 170, 440 + q); } el(c, 256, 316, 92, 106); fs(c, F); el(c, 256, 330, 60, 76); c.fillStyle = BEL; c.fill(); for (const d of [-1, 1]) { c.strokeStyle = RED; line(c, 20, 256 + d * 70, 244, 256 + d * 34, 330, 256 + d * 60, 384); } c.strokeStyle = INK; sqHead(c, 256, 176, k, true); return;
  }
  if (k === 'hang') { tail(c, 268, 330, 0.55, -2.6); for (const d of [-1, 1]) limb(c, F, 36, 256 + d * 60, 270, 256 + d * 100, 90); for (const d of [-1, 1]) limb(c, F, 42, 256 + d * 40, 390, 256 + d * 54, 460); el(c, 256, 326, 90, 100); fs(c, F); el(c, 256, 340, 58, 72); c.fillStyle = BEL; c.fill(); for (const d of [-1, 1]) { c.strokeStyle = RED; line(c, 20, 256 + d * 74, 250, 256 + d * 40, 330, 256 + d * 62, 390); } c.strokeStyle = INK; sqHead(c, 256, 186, k, true); return; }
  const a = k === 'walkA' ? 1 : k === 'walkB' ? -1 : 0; tail(c, 170, 440, 0.95, 0.1 + a * 0.05); limb(c, F, 46, 236, 410, 226 + a * 34, 484, 262 + a * 34, 486); limb(c, F, 46, 292, 410, 300 - a * 34, 484, 336 - a * 34, 486);
  packPic(c, 126, 236, 108, 156); el(c, 270, 344, 84, 98); fs(c, F); el(c, 296, 356, 48, 72); c.fillStyle = BEL; c.fill(); c.strokeStyle = RED; line(c, 20, 226, 262, 288, 306, 236, 392); c.strokeStyle = INK;
  limb(c, F, 34, 310, 310, k === 'happy' ? 400 : 356, k === 'happy' ? 262 : 366, k === 'happy' ? 420 : 380, k === 'happy' ? 210 : 340); if (k !== 'happy') { el(c, 384, 334, 26, 30); fs(c, '#a8744f'); c.beginPath(); c.ellipse(384, 316, 32, 16, 0, 3.14, 6.28); c.closePath(); fs(c, '#7a5238'); } sqHead(c, 290, 176, k);
};
export const newSquirrel = (p: P3) => new Sprite<Squirrel>(p, ['stand', 'wide', 'happy', 'walkA', 'walkB', 'fly', 'flyB', 'hang'], squirrel, 1, 1, 600, 0.1);

// ---------------------------------------------------------------- an airman (1944) and a skydiver: round figures
export type Diver = 'fall' | 'fallB' | 'sit' | 'thumb' | 'cheer';
const diver = (k: Diver, suit: string, cap: string, modern: boolean): Draw => (c, W) => {
  base(c, W); const L = (...p: number[]) => { limb(c, suit, 42, ...p); }; const hand = (x: number, y: number) => { el(c, x, y, 28, 28); fs(c, modern ? INK : '#8a6a50'); };
  const q = k === 'fallB' ? 16 : 0;
  if (k === 'sit') { L(236, 420, 340, 440, 420, 462); L(276, 430, 380, 404, 470, 400); c.fillStyle = '#ece4d4'; rr(c, 372, 376, 74, 50, 16); c.fill(); c.lineWidth = 9; c.stroke(); line(c, 7, 390, 380, 398, 422); line(c, 7, 414, 378, 422, 420); el(c, 480, 392, 24, 34); fs(c, '#5a4438'); el(c, 432, 466, 34, 24); fs(c, '#5a4438'); }
  else if (k === 'fall' || k === 'fallB') { L(226, 380, 160, 440 - q, 120, 490 - q); L(288, 380, 350, 440 + q, 392, 480 - q); }
  else { L(226, 390, 220, 486); L(288, 390, 296, 486); }
  if (k === 'fall' || k === 'fallB' || k === 'cheer') { L(190, 270, 110, 230 + q, 70, 160 + q); hand(66, 148 + q); L(322, 270, 402, 230 - q, 442, 160 - q); hand(446, 148 - q); }
  else { L(190, 280, 130, 340, 150, 400); hand(152, 408); L(322, 280, 392, 300, 400, 230); hand(402, 214); c.lineWidth = 10; rr(c, 392, 156, 24, 56, 12); fs(c, '#8a6a50'); }
  c.lineWidth = 13; rr(c, 172, 232, 168, 176, 50); fs(c, suit); c.strokeStyle = INK; line(c, 8, 256, 240, 256, 400); if (!modern) { rr(c, 166, 226, 180, 46, 22); c.lineWidth = 12; fs(c, '#e8d0a8'); } else { c.fillStyle = YEL; rr(c, 196, 300, 120, 26, 8); c.fill(); }
  c.lineWidth = 13; el(c, 256, 146, 104, 96); fs(c, '#ece4d8'); c.beginPath(); c.ellipse(256, 138, 110, 100, 0, 2.95, 6.47); c.closePath(); fs(c, cap); if (!modern) for (const d of [-1, 1]) { rr(c, 256 + d * 98 - 20, 128, 40, 74, 18); fs(c, cap); }
  c.lineWidth = 10; for (const d of [-1, 1]) { el(c, 256 + d * 42, 92, 34, 26); fs(c, modern ? '#6fb4e4' : '#a8cce0'); } line(c, 10, 246, 92, 266, 92);
  c.fillStyle = INK; const hurt = k === 'sit'; for (const d of [-1, 1]) { el(c, 256 + d * 36, 156, 11, 14); c.fill(); } c.lineWidth = 9; c.beginPath(); if (k === 'cheer') { c.arc(256, 180, 28, 0, 3.14); c.closePath(); fs(c, '#6a1c28'); } else if (k === 'thumb' || modern || hurt) { c.arc(256, 176, 24, 0.35, 2.79); c.stroke(); } else { el(c, 256, 196, 14, 18); fs(c, '#6a1c28'); }
};
export const newAirman = (p: P3) => new Sprite<Diver>(p, ['fall', 'fallB', 'sit', 'thumb', 'cheer'], (k) => diver(k, '#8a7458', '#7a5238', false), 1, 1, 520, 0.12);
export const newDiver = (p: P3) => new Sprite<Diver>(p, ['fall', 'fallB', 'sit', 'thumb', 'cheer'], (k) => diver(k, '#5cae9c', '#ef7a6a', true), 1, 1, 520, 0.1);

/** a passer-by: a round figure in a coat, arms up or down */
export const guest = (coat: string, hair: string, up: boolean): Draw => (c, W) => {
  base(c, W, 420); c.translate(0, 330); const arm = (...p: number[]) => { line(c, 24, ...p); el(c, p[p.length - 2], p[p.length - 1], 17, 17); c.fillStyle = INK; c.fill(); };
  for (const d of [-1, 1]) line(c, 22, 210 + d * 30, 300, 210 + d * 34, 384, 210 + d * 58, 388); if (up) { arm(160, 160, 90, 90, 70, 10); arm(260, 160, 330, 90, 350, 10); } else { arm(160, 160, 104, 220, 120, 270); arm(260, 160, 316, 220, 300, 270); }
  c.lineWidth = 12; c.beginPath(); c.moveTo(152, 130); c.lineTo(268, 130); c.lineTo(296, 320); c.lineTo(124, 320); c.closePath(); fs(c, coat); el(c, 210, 50, 100, 96); fs(c, '#ece4d8'); c.beginPath(); c.moveTo(112, 46); c.quadraticCurveTo(108, -62, 210, -60); c.quadraticCurveTo(312, -62, 308, 46); c.quadraticCurveTo(270, -14, 210, -10); c.quadraticCurveTo(150, -14, 112, 46); c.closePath(); fs(c, hair);
  c.fillStyle = INK; for (const d of [-1, 1]) { el(c, 210 + d * 34, 50, 11, 14); c.fill(); } c.lineWidth = 9; c.beginPath(); if (up) { c.arc(210, 78, 24, 0, 3.14); c.closePath(); fs(c, '#6a1c28'); } else { c.arc(210, 74, 22, 0.35, 2.79); c.stroke(); }
};
export const duckPic: Draw = (c, W) => { base(c, W, 300); c.beginPath(); c.moveTo(40, 170); c.quadraticCurveTo(10, 130, 30, 110); c.quadraticCurveTo(80, 150, 140, 140); c.quadraticCurveTo(230, 130, 236, 190); c.quadraticCurveTo(220, 250, 130, 250); c.quadraticCurveTo(60, 246, 40, 170); fs(c, '#f0d070'); el(c, 200, 100, 56, 52); fs(c, '#f0d070'); c.beginPath(); c.moveTo(248, 88); c.lineTo(292, 108); c.lineTo(246, 122); c.closePath(); fs(c, '#ef8a4a'); el(c, 214, 90, 9, 11); c.fillStyle = INK; c.fill(); c.lineWidth = 9; c.beginPath(); c.arc(128, 180, 40, 0.3, 2.6); c.stroke(); };
export const starPic: Draw = (c, W) => { base(c, W, 200); c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? 36 : 92; c[i ? 'lineTo' : 'moveTo'](100 + Math.cos(a) * r, 100 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffd24a'; c.fill(); c.lineWidth = 7; c.strokeStyle = '#e0702a'; c.stroke(); el(c, 100, 100, 26, 26); c.fillStyle = '#fffbe0'; c.fill(); };
/** many small pictures (sparks), each placed by its own clock u */
export function swarm(parent: P3, n: number, w: number, h: number, draw: Draw, glow = 0.8) {
  const g = new THREE.Group(); parent.add(g); const a = Array.from({ length: n }, () => pic(w, h, 90, draw, g, 0, 0, 0, glow));
  return { hide: () => { g.visible = false; }, run: (from: number, count: number, t: number, rate: number, cam: THREE.Vector3, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => { if (!g.visible) { g.visible = true; a.forEach((m) => (m.visible = false)); } for (let i = 0; i < count; i++) { const m = a[from + i]; if (!m) return; const [p, s, r] = at((((t * rate + i * 0.618) % 1) + 1) % 1, i); m.visible = s > 0.02; m.position.copy(p); m.scale.setScalar(Math.max(0.01, s)); m.rotation.set(0, Math.atan2(cam.x - p.x, cam.z - p.z), r ?? 0); } } };
}
export function cloud(parent: P3, x: number, y: number, z: number, s: number, m: THREE.Material) { const c = new THREE.Group(); parent.add(c); c.position.set(x, y, z); c.scale.setScalar(s); [[-1.55, 0.55], [-0.8, 0.9], [0.1, 1.2], [1.0, 0.85], [1.65, 0.5]].forEach(([dx, r], k) => { const b = mesh(ball(r, 20), m, c, dx, r * 0.72, 0.12 * (k % 2), false); b.scale.y = 0.86; b.receiveShadow = false; }); const f = mesh(ball(1, 20), m, c, 0.05, 0.3, 0.25, false); f.scale.set(2.05, 0.36, 0.8); f.receiveShadow = false; return c; }
/** LIKE and SUBSCRIBE, our own two buttons on a board */
export const likeBoard: Draw = (c, W, H) => {
  c.lineJoin = c.lineCap = 'round'; rr(c, 10, 10, W - 20, H - 20, 40); c.fillStyle = '#fff6e0'; c.fill(); c.lineWidth = 15; c.strokeStyle = INK; c.stroke();
  rr(c, W * 0.07, H * 0.1, W * 0.86, H * 0.36, 40); c.fillStyle = '#7cc8a4'; c.fill(); c.lineWidth = 11; c.stroke(); text(c, 'LIKE', W * 0.6, H * 0.29, H * 0.25, '#e2dccd', W * 0.5);
  c.save(); c.translate(W * 0.23, H * 0.285); c.scale(H * 0.0031, H * 0.0031); c.fillStyle = '#e2dccd'; c.lineWidth = 9; c.beginPath(); c.moveTo(-14, 34); c.lineTo(-14, -4); c.lineTo(6, -44); c.quadraticCurveTo(24, -44, 20, -12); c.lineTo(42, -12); c.quadraticCurveTo(52, -8, 48, 6); c.lineTo(40, 32); c.quadraticCurveTo(36, 38, 26, 38); c.lineTo(-8, 38); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-42, -8, 24, 48, 6); c.fill(); c.stroke(); c.restore();
  rr(c, W * 0.07, H * 0.54, W * 0.86, H * 0.36, 40); c.fillStyle = '#ef5a4a'; c.fill(); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); text(c, 'SUBSCRIBE', W * 0.5, H * 0.73, H * 0.25, '#e2dccd', W * 0.74);
};

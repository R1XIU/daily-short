// The screaming film's own creatures: a marmot who wants to sleep, a rescue dog, the snow's own face, a snowman, passers-by
// (round figures, no real person). Drawn from scratch.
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


// ---------------------------------------------------------------- the marmot (faces the camera): it only wants to sleep
export type Mar = 'sleep' | 'cross' | 'plugs' | 'wide' | 'board' | 'helmet' | 'tip' | 'shh' | 'pray';
const FUR = '#c89868', BELLY = '#ecd4ac';
const marmot = (k: Mar): Draw => (c, W) => {
  base(c, W); const arm = (...p: number[]) => { limb(c, FUR, 30, ...p); };
  if (k === 'board') { c.save(); c.translate(256, 470); c.rotate(-0.08); rr(c, -200, -18, 400, 40, 20); fs(c, '#ef7a6a'); c.fillStyle = YEL; rr(c, -60, -10, 120, 22, 8); c.fill(); c.restore(); }
  const y0 = k === 'board' ? -26 : 0; c.save(); c.translate(0, y0);
  limb(c, '#a87848', 34, 150, 430, 90, 440, 62, 400); for (const d of [-1, 1]) { el(c, 256 + d * 62, 478, 48, 22); fs(c, FUR); }
  c.beginPath(); c.moveTo(150, 250); c.bezierCurveTo(96, 360, 110, 482, 256, 484); c.bezierCurveTo(402, 482, 416, 360, 362, 250); c.closePath(); c.lineWidth = 14; fs(c, FUR); el(c, 256, 380, 84, 90); c.fillStyle = BELLY; c.fill();
  for (const d of [-1, 1]) { el(c, 256 + d * 104, 76, 32, 32); fs(c, FUR); el(c, 256 + d * 104, 78, 15, 15); c.fillStyle = '#a87848'; c.fill(); }
  c.lineWidth = 14; el(c, 256, 168, 142, 124); fs(c, FUR); el(c, 256, 212, 78, 58); c.fillStyle = BELLY; c.fill(); el(c, 256, 176, 26, 19); c.fillStyle = INK; c.fill();
  rr(c, 234, 232, 44, 42, 8); c.lineWidth = 9; fs(c, '#f8f6ee'); line(c, 7, 256, 234, 256, 272); c.lineWidth = 10; c.beginPath(); if (k === 'cross' || k === 'shh') { c.moveTo(206, 236); c.quadraticCurveTo(256, 208, 306, 236); } else { c.moveTo(206, 220); c.quadraticCurveTo(256, 244, 306, 220); } c.stroke();
  const wide = k === 'wide' || k === 'board' || k === 'tip';
  if (k === 'sleep') { rr(c, 138, 96, 236, 66, 30); fs(c, '#a78be0'); c.lineWidth = 9; for (const d of [-1, 1]) { c.beginPath(); c.arc(256 + d * 56, 118, 24, 0.4, 2.74); c.stroke(); } } else if (k === 'pray') { c.lineWidth = 12; for (const d of [-1, 1]) { c.beginPath(); c.arc(256 + d * 58, 140, 24, 3.5, 5.9); c.stroke(); } }
  else for (const d of [-1, 1]) { const x = 256 + d * 58; el(c, x, 132, wide ? 36 : 28, wide ? 40 : 30); c.lineWidth = 10; fs(c, '#f8f6ee'); el(c, x + (k === 'tip' ? 10 : 0), 136, wide ? 12 : 13, 15); c.fillStyle = INK; c.fill(); if (k === 'cross' || k === 'shh') { c.beginPath(); c.moveTo(x - 40, 96 + (d < 0 ? 0 : 26)); c.lineTo(x + 40, 96 + (d < 0 ? 26 : 0)); c.lineWidth = 15; c.stroke(); } }
  if (k === 'plugs') for (const d of [-1, 1]) { rr(c, 256 + d * 138 - 20, 138, 40, 54, 16); c.lineWidth = 10; fs(c, RED); }
  if (k === 'helmet') { c.beginPath(); c.moveTo(108, 120); c.bezierCurveTo(108, -24, 404, -24, 404, 120); c.closePath(); c.lineWidth = 14; fs(c, RED); c.fillStyle = '#f8f6ee'; c.fillRect(238, 20, 36, 92); }
  if (k === 'board') { c.lineWidth = 14; rr(c, 146, 90, 220, 84, 36); c.globalAlpha = 0.55; c.fillStyle = '#6fb4e4'; c.fill(); c.globalAlpha = 1; c.stroke(); }
  if (k === 'cross') { arm(166, 300, 200, 372, 318, 350); arm(346, 300, 312, 378, 196, 358); } else if (k === 'shh') { arm(346, 300, 372, 340, 262, 276); arm(166, 300, 130, 370, 180, 410); } else if (k === 'board') { arm(160, 300, 80, 290, 40, 240); arm(352, 300, 432, 290, 472, 240); } else if (k === 'tip') { arm(164, 300, 110, 330, 120, 260); arm(348, 300, 402, 330, 392, 260); } else if (k === 'pray') { arm(166, 300, 190, 360, 250, 330); arm(346, 300, 322, 360, 262, 330); } else if (k === 'wide') { arm(164, 300, 118, 260, 138, 190); arm(348, 300, 394, 260, 374, 190); } else { arm(166, 300, 150, 380, 206, 420); arm(346, 300, 362, 380, 306, 420); }
  c.restore();
};
export const newMar = (p: P3) => new Sprite<Mar>(p, ['sleep', 'cross', 'plugs', 'wide', 'board', 'helmet', 'tip', 'shh', 'pray'], marmot, 1, 1, 560, 0.12);

// ---------------------------------------------------------------- the rescue dog (faces +x), in its orange vest
export type Dog = 'sit' | 'sniff' | 'dig' | 'dig2' | 'happy';
const COAT = '#f0dcc0', EAR = '#a8683c', MUZ = '#fbf3e4', VEST = '#f0803c';
const dogHead = (c: C, x: number, y: number, k: Dog, a = 0) => {
  c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = 13; el(c, 0, 0, 104, 90); fs(c, COAT); c.save(); el(c, 0, 0, 98, 84); c.clip(); el(c, 34, -26, 48, 52); c.fillStyle = EAR; c.fill(); c.restore(); el(c, 0, 0, 104, 90); c.stroke(); el(c, 84, 34, 66, 46); fs(c, MUZ); el(c, 134, 10, 25, 19); c.fillStyle = INK; c.fill();
  c.beginPath(); c.moveTo(-66, -70); c.bezierCurveTo(-150, -60, -150, 70, -104, 104); c.bezierCurveTo(-50, 96, -40, 10, -30, -66); c.closePath(); fs(c, EAR);
  for (const q of [-2, 56]) { if (k === 'happy') { c.lineWidth = 11; c.beginPath(); c.arc(q, -12, 17, 3.5, 5.9); c.stroke(); } else { el(c, q, -18, 21, 24); c.lineWidth = 9; fs(c, '#f4f0e8'); el(c, q + 7, -13, 11, 13); c.fillStyle = INK; c.fill(); } } c.lineWidth = 10; c.beginPath(); c.arc(92, 40, 28, 0.2, 2.6); if (k === 'happy') { c.closePath(); fs(c, '#6a1c28'); } else c.stroke(); c.restore();
};
const vest = (c: C, x: number, y: number, w: number, h: number, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); rr(c, -w / 2, -h / 2, w, h, 26); c.lineWidth = 12; fs(c, VEST); c.fillStyle = '#fff2b0'; c.fillRect(-w / 2 + 8, -9, w - 16, 18); c.restore(); };
const dog = (k: Dog): Draw => (c, W) => {
  base(c, W);
  if (k === 'sit' || k === 'happy') { limb(c, COAT, 26, 130, 440, 60, 420, 50, 350); el(c, 206, 404, 110, 86); fs(c, COAT); el(c, 282, 360, 72, 108); fs(c, COAT); c.fillStyle = COAT; el(c, 236, 400, 70, 66); c.fill(); el(c, 204, 484, 74, 22); fs(c, COAT); for (const x of [272, 326]) { limb(c, COAT, 36, x, 400, x + 2, 478); el(c, x + 14, 488, 36, 17); fs(c, COAT); } vest(c, 262, 352, 150, 104, -0.25); dogHead(c, 268, 168, k); return; }
  const d = k === 'dig' ? 1 : k === 'dig2' ? -1 : 0; limb(c, COAT, 26, 90, 250, 50, 190, 70, 130); for (const [x, q] of [[120, 0], [170, 6]]) { limb(c, COAT, 38, x, 340, x - 6, 410, x + 4, 474); el(c, x + 16, 486, 34, 16); fs(c, COAT); } el(c, 210, 300, 150, 82, 0.2); fs(c, COAT); for (const [x, s] of [[300, 1], [344, -1]]) { const u = 28 * d * s; limb(c, COAT, 38, x, 360, x + 20, 420 + u * 0.4, x + 34 + u, 470 - Math.abs(u) * 0.4); el(c, x + 46 + u, 484 - Math.abs(u) * 0.4, 32, 15); fs(c, COAT); } vest(c, 210, 290, 190, 120, 0.2); dogHead(c, 330, d ? 300 : 352, k, d ? 0.35 : 0.55);
};
export const newDog = (p: P3) => new Sprite<Dog>(p, ['sit', 'sniff', 'dig', 'dig2', 'happy'], dog, 1, 1, 620, 0.1);

// ---------------------------------------------------------------- the snow on the mountain: a big sleepy face
export type Snowy = 'sleep' | 'peek' | 'wide' | 'mad';
export const snowFace = (k: Snowy): Draw => (c, W) => {
  base(c, W); c.lineWidth = 11; c.strokeStyle = '#3a3c64'; for (const d of [-1, 1]) { const x = 256 + d * 92, open = k === 'wide' || k === 'mad' || (k === 'peek' && d > 0); if (open) { const r = k === 'peek' ? 38 : 50; el(c, x, 210, r, r * (k === 'peek' ? 0.8 : 1.1)); c.lineWidth = 12; fs(c, '#fffdf6'); el(c, x - (k === 'peek' ? 8 : 0), 216, 17, 21); c.fillStyle = '#3a3c64'; c.fill(); if (k === 'mad') { c.lineWidth = 20; c.beginPath(); c.moveTo(x - d * 54, 166); c.lineTo(x + d * 52, 130); c.stroke(); } } else { c.lineWidth = 15; c.beginPath(); c.arc(x, 196, 42, 0.3, 2.84); c.stroke(); for (const q of [0.7, 1.57, 2.44]) line(c, 9, x + 44 * Math.cos(q), 196 + 44 * Math.sin(q), x + 62 * Math.cos(q), 196 + 62 * Math.sin(q)); } }
  c.lineWidth = 14; c.fillStyle = 'rgba(240,150,170,0.6)'; for (const d of [-1, 1]) { el(c, 256 + d * 168, 292, 40, 24); c.fill(); } c.beginPath(); if (k === 'sleep') { el(c, 256, 322, 20, 15); fs(c, '#5a5c8c'); } else if (k === 'peek') { c.moveTo(226, 322); c.lineTo(286, 314); c.stroke(); } else if (k === 'wide') { el(c, 256, 340, 32, 38); fs(c, '#5a5c8c'); } else { c.moveTo(170, 300); c.quadraticCurveTo(256, 290, 342, 300); c.quadraticCurveTo(330, 420, 256, 420); c.quadraticCurveTo(182, 420, 170, 300); c.closePath(); fs(c, '#5a5c8c'); }
};
export const newFace = (p: P3) => new Sprite<Snowy>(p, ['sleep', 'peek', 'wide', 'mad'], snowFace, 1, 1, 620, 0.2);
/** a ring of sound: three arcs going right */
export const ringPic: Draw = (c, W) => { base(c, W, 200); for (const [k, w] of [[INK, 24], ['#ffe08a', 12]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(20, 100, 120, -0.62, 0.62); c.stroke(); } };
/** the smell of somebody, going up through the snow */
export const whiffPic: Draw = (c, W) => { base(c, W, 200); for (const [k, w] of [['rgba(42,34,48,0.6)', 20], ['#f5b04a', 11]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = w; for (const x of [60, 130]) { c.beginPath(); c.moveTo(x, 180); c.bezierCurveTo(x - 36, 130, x + 36, 80, x, 24); c.stroke(); } } };
export const snowman = (k = 0): Draw => (c, W) => { base(c, W); c.lineWidth = 14; el(c, 256, 400, 150, 108); fs(c, '#eef0f6'); el(c, 256, 236, 108, 92); fs(c, '#eef0f6'); el(c, 256, 112, 80, 74); fs(c, '#eef0f6'); c.strokeStyle = INK; line(c, 14, 160, 230, 70, 170, 50, 120); line(c, 14, 352, 230, 442, 180, 470, 130); for (const d of [-1, 1]) { el(c, 256 + d * 28, 100, 9, 11); c.fillStyle = INK; c.fill(); } c.beginPath(); c.moveTo(254, 112); c.lineTo(338, 130); c.lineTo(254, 138); c.closePath(); c.lineWidth = 9; fs(c, '#f08c3c'); c.lineWidth = 9; c.beginPath(); c.arc(256, k ? 176 : 136, 24, k ? 3.6 : 0.5, k ? 5.8 : 2.6); c.stroke(); c.strokeStyle = INK; line(c, 46, 184, 180, 328, 180); c.strokeStyle = RED; line(c, 28, 184, 180, 328, 180); c.strokeStyle = INK; for (const y of [230, 272]) { el(c, 256, y, 9, 9); c.fillStyle = INK; c.fill(); } rr(c, 190, 6, 132, 42, 8); c.lineWidth = 12; fs(c, '#6a5a78'); };
export const jetPic: Draw = (c, W, H) => { c.scale(W / 512, H / 200); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.moveTo(30, 96); c.quadraticCurveTo(60, 60, 150, 62); c.lineTo(400, 60); c.lineTo(450, 12); c.lineTo(488, 12); c.lineTo(470, 92); c.quadraticCurveTo(440, 130, 300, 130); c.lineTo(110, 128); c.quadraticCurveTo(50, 128, 30, 96); c.closePath(); fs(c, '#eef0f6'); c.beginPath(); c.moveTo(220, 104); c.lineTo(330, 104); c.lineTo(390, 186); c.lineTo(340, 186); c.closePath(); fs(c, '#ef7a6a'); c.fillStyle = '#5a7cb4'; for (let i = 0; i < 7; i++) { el(c, 130 + i * 38, 86, 9, 11); c.fill(); } };
/** a passer-by: a round figure in a coat, arms up or down */
export const guest = (coat: string, hair: string, up: boolean): Draw => (c, W) => {
  base(c, W, 420); c.translate(0, 330); const arm = (...p: number[]) => { line(c, 24, ...p); el(c, p[p.length - 2], p[p.length - 1], 17, 17); c.fillStyle = INK; c.fill(); };
  for (const d of [-1, 1]) line(c, 22, 210 + d * 30, 300, 210 + d * 34, 384, 210 + d * 58, 388); if (up) { arm(160, 160, 90, 90, 70, 10); arm(260, 160, 330, 90, 350, 10); } else { arm(160, 160, 104, 220, 120, 270); arm(260, 160, 316, 220, 300, 270); }
  c.lineWidth = 12; c.beginPath(); c.moveTo(152, 130); c.lineTo(268, 130); c.lineTo(296, 320); c.lineTo(124, 320); c.closePath(); fs(c, coat); el(c, 210, 50, 100, 96); fs(c, '#ece4d8'); c.beginPath(); c.moveTo(112, 46); c.quadraticCurveTo(108, -62, 210, -60); c.quadraticCurveTo(312, -62, 308, 46); c.quadraticCurveTo(270, -14, 210, -10); c.quadraticCurveTo(150, -14, 112, 46); c.closePath(); fs(c, hair);
  c.fillStyle = INK; for (const d of [-1, 1]) { el(c, 210 + d * 34, 50, 11, 14); c.fill(); } c.lineWidth = 9; c.beginPath(); if (up) { c.arc(210, 78, 24, 0, 3.14); c.closePath(); fs(c, '#6a1c28'); } else { c.arc(210, 74, 22, 0.35, 2.79); c.stroke(); }
};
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

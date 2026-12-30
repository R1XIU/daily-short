// The New Year film's own creatures: a turtle who is late for every party, birds in paper hats, two astronauts, the guests
// (round figures, no real person). Drawn from scratch.
import * as THREE from 'three';
import { ball, Draw, mesh, P3, PAL, pic, rr, text } from './setkit';

const INK = PAL.ink;
type C = CanvasRenderingContext2D;
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];
export const RED = '#e8503f', YEL = '#ffd24a', STEEL = '#b8bccc';
const base = (c: C, W: number, k = 512) => { c.scale(W / k, W / k); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 12; };
export const fs = (c: C, k: string) => { c.fillStyle = k; c.fill(); c.stroke(); };
export const el = (c: C, x: number, y: number, a: number, b: number, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); };
const eyes = (c: C, x: number, y: number, gap: number, r: number, p = 0.45, dx = 0) => { for (const d of [-1, 1]) { el(c, x + d * gap, y, r, r * 1.15); fs(c, '#fff'); c.fillStyle = INK; el(c, x + d * gap + dx, y, r * p, r * p * 1.1); c.fill(); } };
const line = (c: C, w: number, ...p: number[]) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

export interface SpritePose<K extends string> { pos: THREE.Vector3; size?: number; mood: K; flip?: boolean; rz?: number; sy?: number }
/** a cut-out with moods, standing on its feet (its picture's bottom), turned to the camera */
export class Sprite<K extends string> {
  readonly g = new THREE.Group(); private a = new Map<K, THREE.Mesh>();
  constructor(parent: P3, moods: K[], draw: (k: K) => Draw, w = 1, h = 1, px = 512, glow = 0.12) { parent.add(this.g); for (const k of moods) { const m = pic(w, h, px, draw(k), this.g, 0, h / 2 - 0.02, 0, glow); m.castShadow = true; this.a.set(k, m); } this.g.visible = false; }
  hide() { this.g.visible = false; }
  set(o: SpritePose<K>, cam: THREE.Vector3) { const g = this.g, k = o.size ?? 0.9; g.visible = true; g.position.copy(o.pos); g.scale.set(k * (o.flip ? -1 : 1), k * (o.sy ?? 1), k); g.rotation.order = 'YXZ'; g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.rz ?? 0); for (const [m, x] of this.a) x.visible = m === o.mood; }
}



/** a paper party hat, drawn at (x, y), its base w wide */
const hat = (c: C, x: number, y: number, w: number, r: number, k: string) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(w / 100, w / 100); const p = () => { c.beginPath(); c.moveTo(-50, 0); c.quadraticCurveTo(0, 18, 50, 0); c.lineTo(3, -118); c.closePath(); }; p(); c.fillStyle = k; c.fill(); c.save(); p(); c.clip(); c.strokeStyle = '#f0e6d0'; c.lineWidth = 15; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-60, 8 - i * 36); c.lineTo(60, -18 - i * 36); c.stroke(); } c.restore(); p(); c.strokeStyle = INK; c.lineWidth = 11; c.stroke(); el(c, 3, -120, 17, 17); c.lineWidth = 9; fs(c, YEL); c.restore(); };

// ---------------------------------------------------------------- the turtle (faces +x): late for every party
export type Turtle = 'walkA' | 'walkB' | 'blink' | 'wide' | 'sad' | 'eat' | 'eatB' | 'happy';
const turtle = (k: Turtle): Draw => (c, W) => {
  base(c, W); const F = '#a8cc78', D = '#7ca858', S = '#4f9a84', S2 = '#78bca0'; const a = k === 'walkB' ? 1 : -1;
  c.beginPath(); c.moveTo(60, 400); c.lineTo(18, 430); c.lineTo(76, 440); c.closePath(); fs(c, F);
  for (const [x, d] of [[110, a], [270, -a]]) { c.save(); c.translate(x, 420); c.rotate(d * 0.22); rr(c, -28, -20, 58, 96, 26); fs(c, x < 200 ? D : F); c.restore(); }
  c.beginPath(); c.moveTo(300, 420); c.bezierCurveTo(360, 420, 340, 300, 372, 262); c.lineTo(440, 320); c.bezierCurveTo(420, 400, 400, 460, 320, 462); c.closePath(); fs(c, F);
  c.lineWidth = 13; c.beginPath(); c.moveTo(44, 416); c.bezierCurveTo(40, 220, 330, 200, 352, 416); c.closePath(); fs(c, S); c.save(); c.clip(); c.lineWidth = 9; for (const [x, y, r] of [[196, 316, 54], [96, 366, 42], [296, 366, 42], [120, 258, 34], [272, 258, 34]]) { c.beginPath(); for (let i = 0; i < 6; i++) c[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(i * 1.047), y + r * 0.86 * Math.sin(i * 1.047)); c.closePath(); fs(c, S2); } c.restore(); c.lineWidth = 12; rr(c, 34, 398, 330, 34, 17); fs(c, '#d8c890');
  c.strokeStyle = INK; c.lineWidth = 12; el(c, 410, 246, 82, 76); fs(c, F); c.fillStyle = '#e8a890'; el(c, 380, 284, 16, 10); c.fill(); hat(c, 400, 176, 92, -0.16, RED);
  const R = k === 'wide' ? 33 : 26; for (const x of [396, 452]) { if (k === 'blink' || k === 'eat' || k === 'eatB' || k === 'happy') { c.lineWidth = 11; c.beginPath(); c.arc(x, k === 'blink' ? 226 : 246, 20, k === 'blink' ? 0.3 : 3.5, k === 'blink' ? 2.84 : 5.9); c.stroke(); } else { el(c, x, 236, R, R * 1.1); c.lineWidth = 10; fs(c, '#f4f0e8'); c.fillStyle = INK; el(c, x + 7, k === 'sad' ? 246 : 238, 10, 12); c.fill(); if (k !== 'wide') { c.strokeStyle = D; c.lineWidth = 16; c.beginPath(); c.moveTo(x - 24, 216); c.lineTo(x + 24, 216 + (k === 'sad' ? (x < 420 ? -8 : 10) : 0)); c.stroke(); c.strokeStyle = INK; } } }
  c.lineWidth = 10; c.beginPath(); if (k === 'wide') { el(c, 440, 294, 13, 16); fs(c, '#6a1c28'); } else if (k === 'sad') { c.arc(436, 312, 22, 3.6, 5.8); c.stroke(); } else if (k === 'eat' || k === 'eatB') { el(c, 440, 288, k === 'eat' ? 34 : 26, k === 'eat' ? 24 : 14); fs(c, '#f4a3b5'); c.fillStyle = '#f0e6d8'; for (const [x, y] of [[470, 270], [476, 300], [446, 312]]) { el(c, x, y, 11, 9); c.fill(); } } else { c.arc(436, 272, 28, 0.3, 2.5); c.stroke(); }
};
export const newTurtle = (p: P3) => new Sprite<Turtle>(p, ['walkA', 'walkB', 'blink', 'wide', 'sad', 'eat', 'eatB', 'happy'], turtle, 1, 1, 560, 0.1);

// ---------------------------------------------------------------- the birds of an island where nobody lives (they face +x)
export type Bird = 'stand' | 'blow' | 'wide' | 'look';
const bird = (k: Bird, hue: number): Draw => (c, W) => {
  base(c, W); for (const x of [214, 272]) { c.strokeStyle = INK; line(c, 26, x, 400, x, 480); c.strokeStyle = '#6fb4d4'; line(c, 11, x, 400, x, 478, x + 26, 482); c.strokeStyle = INK; } c.lineWidth = 13;
  c.beginPath(); c.moveTo(150, 330); c.lineTo(40, 392); c.lineTo(160, 396); c.closePath(); fs(c, '#7a6a80'); c.beginPath(); c.moveTo(190, 210); c.bezierCurveTo(90, 270, 110, 420, 240, 424); c.bezierCurveTo(360, 420, 366, 290, 326, 210); c.closePath(); fs(c, '#ece4d8'); c.beginPath(); c.moveTo(170, 262); c.quadraticCurveTo(130, 350, 200, 392); c.quadraticCurveTo(272, 350, 244, 262); c.closePath(); fs(c, hue ? '#8a7a94' : '#7c90a8');
  el(c, 262, 166, 84, 78); fs(c, '#ece4d8'); const o = k === 'blow'; c.beginPath(); c.moveTo(336, 150); c.lineTo(436, 184); c.lineTo(334, 204); c.closePath(); fs(c, '#6fb4d4'); if (o) { c.beginPath(); c.moveTo(420, 176); c.lineTo(500, 140); c.lineTo(500, 226); c.closePath(); fs(c, YEL); line(c, 7, 462, 158, 462, 206); }
  const R = k === 'wide' ? 34 : 26, x = 292, dx = k === 'look' ? -9 : 7; c.lineWidth = 10; if (o) { c.beginPath(); c.arc(x, 156, 20, 3.4, 6.0); c.stroke(); } else { el(c, x, 150, R, R); fs(c, '#fffaf0'); c.fillStyle = INK; el(c, x + dx, 152, 11, 12); c.fill(); } hat(c, 246, 98, 96, -0.14, hue ? '#a78be0' : RED);
};
export const newBird = (p: P3, hue: number) => new Sprite<Bird>(p, ['stand', 'blow', 'wide', 'look'], (k) => bird(k, hue), 1, 1, 420, 0.1);

// ---------------------------------------------------------------- the crew of the station, round figures in suits
export type Astro = 'float' | 'cheer' | 'dizzy';
const astro = (k: Astro, hue: number): Draw => (c, W) => {
  base(c, W); const S = '#e4dccc', B = hue ? '#ef9a7a' : '#6fb4d4'; const limb = (...p: number[]) => { c.strokeStyle = INK; line(c, 62, ...p); c.strokeStyle = S; line(c, 38, ...p); c.strokeStyle = B; c.lineWidth = 38; const n = p.length; line(c, 38, p[n - 2], p[n - 1], p[n - 2] + 1, p[n - 1]); c.strokeStyle = INK; };
  limb(218, 400, 186, 450, 210, 480); limb(294, 400, 330, 440, 372, 440); if (k === 'cheer') { limb(190, 300, 110, 240, 100, 170); limb(322, 300, 402, 240, 412, 170); } else { limb(190, 300, 110, 330, 76, 290); limb(322, 300, 400, 340, 440, 310); }
  c.lineWidth = 13; rr(c, 172, 260, 168, 164, 44); fs(c, S); rr(c, 214, 312, 84, 48, 10); c.lineWidth = 9; fs(c, B); c.fillStyle = YEL; el(c, 236, 336, 9, 9); c.fill(); c.fillStyle = RED; el(c, 264, 336, 9, 9); c.fill();
  c.lineWidth = 14; el(c, 256, 168, 128, 118); fs(c, S); el(c, 256, 172, 100, 88); fs(c, '#f4ece0'); c.fillStyle = INK; if (k === 'dizzy') for (const d of [-1, 1]) { c.lineWidth = 7; c.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 0.55, r = 2 + i; c[i ? 'lineTo' : 'moveTo'](256 + d * 40 + Math.cos(a) * r, 164 + Math.sin(a) * r); } c.stroke(); } else for (const d of [-1, 1]) { el(c, 256 + d * 36, 164, 13, 17); c.fill(); }
  c.lineWidth = 9; c.beginPath(); if (k === 'cheer') { c.arc(256, 196, 30, 0, 3.14); c.closePath(); fs(c, '#6a1c28'); } else { c.arc(256, 190, 24, 0.35, 2.79); c.stroke(); } hat(c, 256, 58, 100, hue ? 0.12 : -0.12, hue ? '#7cc8a4' : RED);
};
export const newAstro = (p: P3, hue: number) => new Sprite<Astro>(p, ['float', 'cheer', 'dizzy'], (k) => astro(k, hue), 1, 1, 480, 0.12);

/** a guest at a party: a round figure in a coat, arms up or down, a paper hat */
export const guest = (coat: string, hair: string, up: boolean, hatK: string): Draw => (c, W) => {
  base(c, W, 420); c.translate(0, 330); const arm = (...p: number[]) => { line(c, 24, ...p); el(c, p[p.length - 2], p[p.length - 1], 17, 17); c.fillStyle = INK; c.fill(); };
  for (const d of [-1, 1]) line(c, 22, 210 + d * 30, 300, 210 + d * 34, 384, 210 + d * 58, 388); if (up) { arm(160, 160, 90, 90, 70, 10); arm(260, 160, 330, 90, 350, 10); } else { arm(160, 160, 104, 220, 120, 270); arm(260, 160, 316, 220, 300, 270); }
  c.lineWidth = 12; c.beginPath(); c.moveTo(152, 130); c.lineTo(268, 130); c.lineTo(296, 320); c.lineTo(124, 320); c.closePath(); fs(c, coat); el(c, 210, 50, 100, 96); fs(c, '#ece4d8'); c.beginPath(); c.moveTo(112, 46); c.quadraticCurveTo(108, -62, 210, -60); c.quadraticCurveTo(312, -62, 308, 46); c.quadraticCurveTo(270, -14, 210, -10); c.quadraticCurveTo(150, -14, 112, 46); c.closePath(); fs(c, hair);
  c.fillStyle = INK; for (const d of [-1, 1]) { el(c, 210 + d * 34, 50, 11, 14); c.fill(); } c.lineWidth = 9; c.beginPath(); if (up) { c.arc(210, 78, 24, 0, 3.14); c.closePath(); fs(c, '#6a1c28'); } else { c.arc(210, 74, 22, 0.35, 2.79); c.stroke(); } hat(c, 204, -52, 92, 0.1, hatK);
};

export const puffPic: Draw = (c, W) => { base(c, W, 200); c.beginPath(); for (const [x, y, r] of [[70, 116, 44], [128, 120, 42], [100, 78, 46]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.lineWidth = 12; c.strokeStyle = 'rgba(42,34,48,0.55)'; c.stroke(); c.fillStyle = '#b8acb6'; c.fill(); };
export const person = (coat: string, hair: string, hat = 0): Draw => (c, W, H) => { c.lineWidth = 11; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(W * (0.5 + d * 0.08), H * 0.8); c.lineTo(W * (0.5 + d * 0.12), H * 0.97); c.stroke(); } c.beginPath(); c.roundRect(W * 0.27, H * 0.46, W * 0.46, H * 0.38, 40); fs(c, coat); c.beginPath(); c.arc(W * 0.5, H * 0.3, W * 0.26, 0, 7); fs(c, '#fffaf2'); c.beginPath(); c.arc(W * 0.5, H * 0.28, W * 0.26, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); fs(c, hair); if (hat === 1) { rr(c, W * 0.3, H * 0.0 + 6, W * 0.4, H * 0.18, 8); fs(c, coat); rr(c, W * 0.18, H * 0.17, W * 0.64, H * 0.035, 8); fs(c, coat); } if (hat === 2) { el(c, W * 0.5, H * 0.18, W * 0.4, H * 0.07); fs(c, coat); el(c, W * 0.68, H * 0.13, W * 0.1, H * 0.045); fs(c, '#f58fb4'); } c.fillStyle = INK; for (const d of [-1, 1]) { c.beginPath(); c.arc(W * (0.5 + d * 0.09), H * 0.31, 8, 0, 7); c.fill(); } c.lineWidth = 7; c.beginPath(); c.arc(W * 0.5, H * 0.34, W * 0.07, 0.3, 2.84); c.stroke(); };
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

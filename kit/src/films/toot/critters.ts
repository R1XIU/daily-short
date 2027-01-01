// The held-in fart film's own creatures: a dog who is always blamed, the gas itself, bacteria at dinner, readers, astronauts,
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

// ---------------------------------------------------------------- the dog (faces +x): always blamed, never heard
export type Dog = 'sit' | 'blink' | 'wide' | 'peg' | 'smug' | 'sad' | 'sleep' | 'up';
const COAT = '#ead4b0', EAR = '#b87850', MUZ = '#f4ead8';
const dogHead = (c: C, x: number, y: number, k: Dog) => {
  c.lineWidth = 13; el(c, x, y, 104, 90); fs(c, COAT); c.save(); el(c, x, y, 98, 84); c.clip(); el(c, x + 34, y - 26, 48, 52); c.fillStyle = EAR; c.fill(); c.restore(); el(c, x, y, 104, 90); c.stroke();
  el(c, x + 84, y + 34, 66, 46); fs(c, MUZ); el(c, x + 132, y + 10, 23, 17); c.fillStyle = INK; c.fill();
  c.beginPath(); c.moveTo(x - 66, y - 70); c.bezierCurveTo(x - 150, y - 60, x - 150, y + 70, x - 104, y + 104); c.bezierCurveTo(x - 50, y + 96, x - 40, y + 10, x - 30, y - 66); c.closePath(); fs(c, EAR);
  const shut = k === 'blink' || k === 'smug' || k === 'sleep'; for (const q of [x - 2, x + 56]) { if (shut) { c.lineWidth = 11; c.beginPath(); c.arc(q, y - 14, 17, k === 'smug' ? 3.5 : 0.3, k === 'smug' ? 5.9 : 2.84); c.stroke(); } else { const w = k === 'wide' || k === 'peg'; el(c, q, y - 18, w ? 27 : 20, w ? 30 : 23); c.lineWidth = 9; fs(c, '#f4f0e8'); el(c, q + 7, y - 15, 10, 13); c.fillStyle = INK; c.fill(); } }
  if (k === 'sad' || k === 'peg') { c.lineWidth = 10; for (const [q, d] of [[x - 4, -1], [x + 58, 1]]) { c.beginPath(); c.moveTo(q - 20, y - 54 + (d < 0 ? 12 : -6)); c.lineTo(q + 20, y - 54 + (d < 0 ? -6 : 12)); c.stroke(); } }
  c.lineWidth = 10; c.beginPath(); if (k === 'sad' || k === 'peg') c.arc(x + 92, y + 72, 22, 3.6, 5.8); else c.arc(x + 92, y + 40, 26, 0.3, 2.5); c.stroke();
  if (k === 'peg') { for (const d of [-1, 1]) { c.save(); c.translate(x + 130 + d * 15, y - 18); c.rotate(d * 0.16); rr(c, -12, -62, 24, 92, 8); c.lineWidth = 9; fs(c, YEL); c.restore(); } c.lineWidth = 8; c.strokeStyle = '#8a8aa0'; c.beginPath(); c.moveTo(x + 108, y - 26); c.lineTo(x + 152, y - 26); c.stroke(); c.strokeStyle = INK; }
};
const collar = (c: C, ...p: number[]) => { c.strokeStyle = INK; line(c, 36, ...p); c.strokeStyle = RED; line(c, 20, ...p); c.strokeStyle = INK; c.lineWidth = 9; };
const dog = (k: Dog): Draw => (c, W) => {
  base(c, W);
  if (k === 'sleep') { limb(c, COAT, 26, 76, 440, 40, 470, 84, 492); el(c, 210, 430, 160, 68); fs(c, COAT); el(c, 170, 400, 60, 34); c.fillStyle = EAR; c.fill(); limb(c, COAT, 36, 300, 480, 420, 484); collar(c, 300, 372, 316, 448); dogHead(c, 346, 392, k); return; }
  if (k === 'up') { limb(c, COAT, 28, 190, 410, 110, 400, 84, 340); for (const d of [-1, 1]) { limb(c, COAT, 46, 250 + d * 42, 400, 250 + d * 46, 476); el(c, 262 + d * 46, 490, 44, 18); fs(c, COAT); } el(c, 250, 350, 86, 102); fs(c, COAT); el(c, 262, 364, 50, 72); c.fillStyle = MUZ; c.fill(); limb(c, COAT, 36, 196, 310, 300, 352, 400, 320); limb(c, COAT, 36, 310, 290, 360, 300, 410, 262); collar(c, 190, 262, 320, 262); dogHead(c, 238, 170, k); return; }
  limb(c, COAT, 26, 130, 440, 60, 420, 50, 350); el(c, 206, 404, 110, 86); fs(c, COAT); el(c, 160, 372, 46, 38); c.fillStyle = EAR; c.fill(); el(c, 282, 360, 72, 108); fs(c, COAT); c.fillStyle = COAT; el(c, 236, 400, 70, 66); c.fill(); el(c, 204, 484, 74, 22); fs(c, COAT); for (const x of [272, 326]) { limb(c, COAT, 36, x, 400, x + 2, 478); el(c, x + 14, 488, 36, 17); fs(c, COAT); } collar(c, 220, 270, 338, 286); el(c, 300, 306, 16, 18); fs(c, YEL); dogHead(c, 268, 168, k);
};
export const newDog = (p: P3) => new Sprite<Dog>(p, ['sit', 'blink', 'wide', 'peg', 'smug', 'sad', 'sleep', 'up'], dog, 1, 1, 620, 0.1);

// ---------------------------------------------------------------- the gas: a puff with a face; hue 0 smells, hue 1 doesn't
export type Gas = 'calm' | 'grin' | 'wide' | 'shut' | 'wink' | 'bored' | 'push' | 'case';
const gas = (k: Gas, hue: number): Draw => (c, W) => {
  base(c, W); const G = hue ? '#c4dcec' : '#b4d470', D = hue ? '#9cc0dc' : '#90b84c'; const bl: [number, number, number][] = [[130, 300, 92], [212, 196, 104], [330, 214, 104], [392, 318, 88], [290, 356, 104], [186, 364, 90]];
  c.lineWidth = 26; for (const [x, y, r] of bl) { el(c, x, y, r, r); c.stroke(); } for (const [x, y, r] of bl) { el(c, x, y, r, r); c.fillStyle = G; c.fill(); } c.fillStyle = D; for (const [x, y, a, b] of [[176, 420, 60, 20], [320, 424, 74, 20], [420, 360, 22, 40]]) { el(c, x, y, a, b); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.6)'; el(c, 176, 160, 34, 18, -0.5); c.fill();
  c.fillStyle = INK; const shut = k === 'shut' || k === 'grin', w = k === 'wide'; for (const d of [-1, 1]) { const x = 262 + d * 58; if (shut || (k === 'wink' && d > 0) || k === 'push') { c.lineWidth = 14; c.beginPath(); if (k === 'push') { c.moveTo(x - d * 20, 236); c.lineTo(x + d * 16, 254); c.lineTo(x - d * 20, 272); } else c.arc(x, 264, 24, 3.5, 5.9); c.stroke(); } else { el(c, x, 252, w ? 36 : 28, w ? 40 : 32); c.lineWidth = 10; fs(c, '#f8f6ee'); el(c, x + 6, 258, 13, 16); c.fillStyle = INK; c.fill(); if (k === 'bored') { c.beginPath(); c.ellipse(x, 252, 34, 38, 0, 3.1, 6.3); c.closePath(); fs(c, D); } } }
  c.lineWidth = 12; c.beginPath(); if (k === 'grin' || k === 'wink' || k === 'case') { c.arc(262, 304, 40, 0.1, 3.04); c.closePath(); fs(c, '#6a1c28'); } else if (w) { el(c, 262, 334, 18, 24); fs(c, '#6a1c28'); } else if (k === 'push') { c.moveTo(232, 326); c.lineTo(292, 326); c.stroke(); } else if (k === 'bored') { c.moveTo(240, 330); c.lineTo(286, 322); c.stroke(); } else { c.arc(262, 304, 26, 0.4, 2.74); c.stroke(); }
  c.fillStyle = hue ? '#e8b4c4' : '#e8a878'; for (const d of [-1, 1]) { el(c, 262 + d * 108, 306, 20, 13); c.fill(); }
  if (k === 'case') { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(262, 392); c.lineTo(262 + d * 56, 364); c.lineTo(262 + d * 56, 424); c.closePath(); fs(c, RED); } el(c, 262, 394, 15, 17); fs(c, RED); rr(c, 380, 372, 112, 84, 14); fs(c, '#b8784c'); c.lineWidth = 11; c.beginPath(); c.arc(436, 372, 24, 3.14, 6.28); c.stroke(); c.fillStyle = YEL; rr(c, 424, 400, 24, 22, 4); c.fill(); }
};
export const newGas = (p: P3, hue: number) => new Sprite<Gas>(p, ['calm', 'grin', 'wide', 'shut', 'wink', 'bored', 'push', 'case'], (k) => gas(k, hue), 1, 1, 440, 0.16);
export const gasPic = (k: Gas, hue: number): Draw => gas(k, hue);

// ---------------------------------------------------------------- a bacterium at dinner: a little capsule with a fork
export type Germ = 'eat' | 'eatB' | 'cheer';
const germ = (k: Germ, hue: number): Draw => (c, W) => {
  base(c, W); const G = ['#8cc8b8', '#b8a0e0', '#f0b060', '#7cb4e0', '#f08c9c'][hue]; c.lineWidth = 16; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 190 + i * 76; c.beginPath(); c.moveTo(256 + d * 112, y); c.quadraticCurveTo(256 + d * 150, y - 24, 256 + d * 166, y + 12); c.stroke(); } c.lineWidth = 14; rr(c, 136, 60, 240, 430, 118); fs(c, G); c.save(); rr(c, 142, 66, 228, 418, 112); c.clip(); c.fillStyle = 'rgba(255,255,255,0.4)'; el(c, 190, 130, 24, 54, 0.4); c.fill(); c.fillStyle = 'rgba(42,34,48,0.18)'; for (const [x, y, r] of [[330, 110, 18], [190, 440, 22], [320, 420, 14]]) { el(c, x, y, r, r); c.fill(); } c.restore();
  for (const d of [-1, 1]) { const x = 256 + d * 50; if (k === 'cheer') { c.lineWidth = 12; c.beginPath(); c.arc(x, 208, 22, 3.5, 5.9); c.stroke(); } else { el(c, x, 200, 30, 34); c.lineWidth = 10; fs(c, '#f8f6ee'); el(c, x, 212, 13, 15); c.fillStyle = INK; c.fill(); } } c.lineWidth = 12; if (k === 'eatB') { el(c, 256, 280, 26, 12); fs(c, '#6a1c28'); } else { c.beginPath(); c.arc(256, 262, 42, 0.05, 3.09); c.closePath(); fs(c, '#6a1c28'); } rr(c, 190, 326, 132, 96, 20); c.lineWidth = 10; fs(c, '#f4ead8'); c.strokeStyle = RED; line(c, 9, 210, 350, 302, 350); c.strokeStyle = INK;
  const fy = k === 'eatB' ? 250 : k === 'cheer' ? 120 : 340; limb(c, G, 24, 372, 360, 430, 350, 440, fy + 60); c.strokeStyle = '#7c8098'; line(c, 14, 440, fy + 90, 440, fy - 20); for (const d of [-18, 0, 18]) line(c, 9, 440 + d, fy - 16, 440 + d, fy - 66); line(c, 9, 422, fy - 16, 458, fy - 16); c.strokeStyle = INK;
};
export const newGerm = (p: P3, hue: number) => new Sprite<Germ>(p, ['eat', 'eatB', 'cheer'], (k) => germ(k, hue), 1, 1, 380, 0.14);

// ---------------------------------------------------------------- a reader, a passenger, a man fed on space food: somebody sitting, seen to the waist
export type Man = 'read' | 'look' | 'gasp' | 'ease' | 'tube' | 'bored';
const man = (k: Man, hue: number): Draw => (c, W) => {
  base(c, W); const coat = ['#7ab8dc', '#e0a050', '#a78be0', '#7cc8a4'][hue], hair = ['#7a4a34', '#d8d0d4', '#3a2620', '#c87840'][hue]; c.lineWidth = 14; c.beginPath(); c.moveTo(178, 330); c.quadraticCurveTo(256, 290, 334, 330); c.lineTo(372, 512); c.lineTo(140, 512); c.closePath(); fs(c, coat); c.beginPath(); c.moveTo(216, 314); c.lineTo(256, 366); c.lineTo(296, 314); c.closePath(); fs(c, '#f4ead8');
  if (hue % 2 === 1) { el(c, 256, 176, 142, 130); fs(c, hair); } el(c, 256, 190, 118, 112); fs(c, '#ece4d8'); c.beginPath(); c.moveTo(138, 196); c.quadraticCurveTo(128, 56, 256, 58); c.quadraticCurveTo(384, 56, 374, 196); c.quadraticCurveTo(344, 118, 256, 122); c.quadraticCurveTo(168, 118, 138, 196); c.closePath(); fs(c, hair);
  const g = k === 'gasp', sh = k === 'ease'; for (const d of [-1, 1]) { const x = 256 + d * 42; if (sh) { c.lineWidth = 11; c.beginPath(); c.arc(x, 200, 18, 3.5, 5.9); c.stroke(); } else { el(c, x, 192, g ? 27 : 22, g ? 31 : 25); c.lineWidth = 9; fs(c, '#fbf8f0'); el(c, x + (k === 'look' ? 9 : 0), 196 + (k === 'read' ? 8 : 0), 10, 13); c.fillStyle = INK; c.fill(); if (k === 'bored') { c.beginPath(); c.ellipse(x, 192, 26, 29, 0, 3.1, 6.3); c.closePath(); fs(c, '#d8ccc0'); } if (k === 'look') { c.lineWidth = 11; c.beginPath(); c.moveTo(x - 24, 158 + (d < 0 ? -6 : 12)); c.lineTo(x + 24, 158 + (d < 0 ? 12 : -6)); c.stroke(); } } }
  if (hue === 1) { c.lineWidth = 8; for (const d of [-1, 1]) { el(c, 256 + d * 42, 192, 35, 35); c.stroke(); } } c.lineWidth = 10; c.beginPath(); if (g) { el(c, 256, 262, 18, 22); fs(c, '#6a1c28'); } else if (sh) { c.arc(256, 242, 30, 0.1, 3.04); c.closePath(); fs(c, '#6a1c28'); } else if (k === 'look' || k === 'bored') { c.arc(256, 276, 20, 3.5, 5.9); c.stroke(); } else { c.arc(256, 240, 20, 0.4, 2.74); c.stroke(); }
  const arm = (...p: number[]) => { c.strokeStyle = INK; line(c, 26, ...p); el(c, p[p.length - 2], p[p.length - 1], 20, 20); c.fillStyle = INK; c.fill(); };
  if (k === 'read' || k === 'look') { c.lineWidth = 12; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(256, 356); c.lineTo(256 + d * 108, 332); c.lineTo(256 + d * 108, 474); c.lineTo(256, 496); c.closePath(); fs(c, RED); } c.fillStyle = YEL; for (const d of [-1, 1]) { el(c, 256 + d * 56, 412, 20, 20); c.fill(); } arm(160, 380, 140, 420); arm(352, 380, 372, 420); } else if (g) { arm(176, 350, 90, 330, 110, 236); arm(336, 350, 422, 330, 402, 236); } else if (k === 'tube') { arm(336, 360, 400, 400, 340, 300); c.save(); c.translate(326, 268); c.rotate(-0.7); rr(c, -24, -14, 100, 46, 12); c.lineWidth = 10; fs(c, '#d8dce8'); c.fillStyle = RED; c.fillRect(14, -6, 40, 30); c.restore(); arm(176, 360, 130, 430, 170, 480); } else { arm(176, 360, 120, 430, 190, 480); arm(336, 360, 392, 430, 322, 480); }
};
export const newMan = (p: P3, hue: number) => new Sprite<Man>(p, ['read', 'look', 'gasp', 'ease', 'tube', 'bored'], (k) => man(k, hue), 1, 1, 460, 0.1);

// ---------------------------------------------------------------- an astronaut, a scientist
export type Astro = 'float' | 'wide';
const astro = (k: Astro, hue: number): Draw => (c, W) => {
  base(c, W); const S = '#e8e0d0', B = hue ? '#ef9a7a' : '#6fb4d4'; limb(c, S, 40, 218, 400, 186, 450, 210, 480); limb(c, S, 40, 294, 400, 330, 440, 372, 440); if (k === 'wide') { limb(c, S, 40, 190, 300, 110, 240, 100, 170); limb(c, S, 40, 322, 300, 402, 240, 412, 170); } else { limb(c, S, 40, 190, 300, 110, 330, 76, 290); limb(c, S, 40, 322, 300, 400, 340, 440, 310); }
  c.lineWidth = 13; rr(c, 172, 260, 168, 164, 44); fs(c, S); rr(c, 214, 312, 84, 48, 10); c.lineWidth = 9; fs(c, B); c.fillStyle = YEL; el(c, 236, 336, 9, 9); c.fill(); c.fillStyle = RED; el(c, 264, 336, 9, 9); c.fill(); c.lineWidth = 14; el(c, 256, 160, 130, 120); fs(c, S); el(c, 256, 166, 102, 90); fs(c, '#f4ece0'); for (const d of [-1, 1]) { if (k === 'wide') { el(c, 256 + d * 38, 156, 24, 28); c.lineWidth = 8; fs(c, '#fbf8f0'); } el(c, 256 + d * 38, 158, 11, 14); c.fillStyle = INK; c.fill(); } c.lineWidth = 9; if (k === 'wide') { el(c, 256, 212, 15, 18); fs(c, '#6a1c28'); } else { c.beginPath(); c.arc(256, 186, 24, 0.35, 2.79); c.stroke(); }
};
export const newAstro = (p: P3, hue: number) => new Sprite<Astro>(p, ['float', 'wide'], (k) => astro(k, hue), 1, 1, 480, 0.12);
export type Sci = 'hold' | 'shrug';
const sci = (k: Sci): Draw => (c, W) => {
  base(c, W); const arm = (...p: number[]) => { c.strokeStyle = INK; line(c, 22, ...p); el(c, p[p.length - 2], p[p.length - 1], 18, 18); c.fillStyle = INK; c.fill(); }; for (const d of [-1, 1]) line(c, 22, 256 + d * 30, 400, 256 + d * 36, 492, 256 + d * 62, 496);
  c.lineWidth = 13; c.beginPath(); c.moveTo(196, 236); c.lineTo(316, 236); c.lineTo(340, 430); c.lineTo(172, 430); c.closePath(); fs(c, '#ece4d8'); line(c, 8, 256, 246, 256, 424); c.fillStyle = '#6fb4e4'; c.beginPath(); c.moveTo(226, 238); c.lineTo(286, 238); c.lineTo(256, 282); c.closePath(); fs(c, '#6fb4e4'); if (k === 'hold') { arm(200, 262, 130, 270, 110, 190); arm(312, 262, 382, 270, 402, 190); } else { arm(200, 262, 110, 320, 70, 260); arm(312, 262, 402, 320, 442, 260); }
  c.lineWidth = 13; el(c, 256, 132, 104, 98); fs(c, '#ece4d8'); for (const d of [-1, 1]) { c.beginPath(); for (const [x, y, r] of [[256 + d * 100, 96, 34], [256 + d * 112, 140, 32]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } fs(c, '#d4ccd8'); el(c, 256 + d * 40, 126, 33, 33); c.lineWidth = 9; fs(c, '#f4f8fc'); el(c, 256 + d * 40, 130, 11, 14); c.fillStyle = INK; c.fill(); } c.lineWidth = 9; line(c, 9, 248, 126, 264, 126); c.beginPath(); c.arc(256, 168, 26, 0.3, 2.84); c.stroke();
};
export const newSci = (p: P3) => new Sprite<Sci>(p, ['hold', 'shrug'], sci, 1, 1, 480, 0.1);
/** Otto's belly when the gas waits: his waistcoat blown up like a ball, its buttons hanging on */
export const bellyPic: Draw = (c, W) => { base(c, W); c.lineWidth = 15; el(c, 256, 256, 236, 228); const q = c.createRadialGradient(190, 170, 20, 256, 256, 250); q.addColorStop(0, '#a4dce4'); q.addColorStop(1, '#4c9cb0'); c.fillStyle = q; c.fill(); c.stroke(); c.beginPath(); c.moveTo(236, 30); c.quadraticCurveTo(300, 250, 240, 482); c.lineWidth = 9; c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 16; c.beginPath(); c.arc(256, 256, 186, 3.5, 4.3); c.stroke(); c.strokeStyle = INK; for (const y of [120, 220, 320, 410]) { el(c, 256 + 22 * Math.sin(y / 150), y, 17, 17); c.lineWidth = 8; fs(c, YEL); } };
/** smell lines, three wavy strokes */
export const whiffPic: Draw = (c, W) => { base(c, W, 200); for (const [k, w] of [['rgba(42,34,48,0.6)', 20], ['#b4d470', 11]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = w; for (const x of [50, 100, 150]) { c.beginPath(); c.moveTo(x, 180); c.bezierCurveTo(x - 36, 130, x + 36, 80, x, 24); c.stroke(); } } };
export const flamePic: Draw = (c, W) => { base(c, W, 200); c.lineWidth = 10; c.beginPath(); c.moveTo(100, 12); c.quadraticCurveTo(180, 96, 158, 150); c.quadraticCurveTo(140, 192, 100, 192); c.quadraticCurveTo(60, 192, 42, 150); c.quadraticCurveTo(30, 110, 70, 76); c.quadraticCurveTo(80, 100, 90, 96); c.quadraticCurveTo(104, 60, 100, 12); fs(c, '#f08c3c'); c.beginPath(); c.moveTo(104, 90); c.quadraticCurveTo(144, 140, 128, 166); c.quadraticCurveTo(100, 192, 74, 166); c.quadraticCurveTo(66, 136, 104, 90); c.fillStyle = YEL; c.fill(); };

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

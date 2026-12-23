// The two silent characters: the gum (a pink wad with an easy-going face) and the ginger cat with a story of its own.
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, easeOutBack } from '../../engine/util';
import { ball, Draw, mesh, P3, PAL, pic, V } from './setkit';

const INK = '#1c161e';
export type GumFace = 'calm' | 'smug' | 'shock' | 'happy' | 'sleep';
const gumFace = (k: GumFace): Draw => (c, W) => {
  const m = W / 2;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = c.fillStyle = INK;
  for (const s of [-1, 1]) {
    const x = m + s * W * 0.17, y = m - W * 0.06;
    c.lineWidth = W * 0.035;
    if (k === 'sleep' || k === 'happy') { c.beginPath(); if (k === 'happy') c.arc(x, y + W * 0.03, W * 0.07, Math.PI * 1.1, Math.PI * 1.9); else c.arc(x, y - W * 0.02, W * 0.07, 0.3, Math.PI - 0.3); c.stroke(); continue; }
    const big = k === 'shock' ? 1.35 : 1;
    c.beginPath(); c.ellipse(x, y, W * 0.085 * big, W * 0.115 * big, 0, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = W * 0.024; c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(x + (k === 'smug' ? W * 0.03 : 0), y + (k === 'shock' ? 0 : W * 0.02), W * (k === 'shock' ? 0.03 : 0.045), 0, 7); c.fill();
    if (k === 'smug' || k === 'calm') { c.save(); c.beginPath(); c.rect(x - W * 0.12, y - W * 0.14, W * 0.24, W * (k === 'smug' ? 0.13 : 0.09)); c.clip(); c.beginPath(); c.ellipse(x, y, W * 0.09, W * 0.12, 0, 0, 7); c.fillStyle = '#e0709a'; c.fill(); c.restore(); c.lineWidth = W * 0.026; const yy = y - W * (k === 'smug' ? 0.01 : 0.05); c.beginPath(); c.moveTo(x - W * 0.09, yy); c.lineTo(x + W * 0.09, yy); c.stroke(); }
  }
  c.lineWidth = W * 0.03;
  c.beginPath();
  if (k === 'shock') { c.ellipse(m, m + W * 0.2, W * 0.05, W * 0.075, 0, 0, 7); c.fill(); }
  else if (k === 'happy') { c.arc(m, m + W * 0.08, W * 0.13, 0.1, Math.PI - 0.1); c.closePath(); c.fillStyle = '#a03058'; c.fill(); c.stroke(); }
  else if (k === 'smug') { c.moveTo(m - W * 0.1, m + W * 0.15); c.quadraticCurveTo(m + W * 0.04, m + W * 0.2, m + W * 0.13, m + W * 0.09); c.stroke(); }
  else { c.arc(m, m + W * 0.1, W * 0.075, 0.25, Math.PI - 0.25); c.stroke(); }
  c.fillStyle = 'rgba(224,80,130,0.95)';
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(m + s * W * 0.31, m + W * 0.08, W * 0.055, W * 0.035, 0, 0, 7); c.fill(); }
};
export interface GumPose { pos: THREE.Vector3; size?: number; face?: GumFace; rz?: number; shell?: number; sugar?: number; arms?: 'down' | 'behind' | 'up' | 'wave' | 'none'; t: number; squash?: number; look?: number }
export class Gum {
  readonly g = new THREE.Group();
  private body: THREE.Mesh;
  private faces = new Map<GumFace, THREE.Mesh>();
  private shell: THREE.Mesh[] = [];
  private grains: THREE.Mesh[] = [];
  private arm: THREE.Group[] = [];
  constructor(parent: P3) {
    parent.add(this.g);
    // a lumpy wad
    const geo = new THREE.SphereGeometry(0.5, 40, 28), p = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); v.multiplyScalar(1 + 0.05 * Math.sin(n.x * 7 + 1) * Math.sin(n.y * 6) + 0.035 * Math.sin(n.z * 9 + n.y * 5)); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    this.body = mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffb4d0', roughness: 0.38, emissive: '#f078a8', emissiveIntensity: 0.22 }), this.g);
    for (const k of ['calm', 'smug', 'shock', 'happy', 'sleep'] as GumFace[]) this.faces.set(k, pic(0.92, 0.92, 384, gumFace(k), this.g, 0, 0.02, 0.56, 0.12));
    // the coral candy shell in pieces that lift away
    const sm = new THREE.MeshStandardMaterial({ color: '#ef5a5a', roughness: 0.2 });
    for (let i = 0; i < 8; i++) { const s = mesh(new THREE.SphereGeometry(0.56, 14, 10, (i % 4) * (Math.PI / 2) + 0.03, Math.PI / 2 - 0.06, i < 4 ? 0.02 : Math.PI / 2 + 0.03, Math.PI / 2 - 0.05), sm, this.g); (s.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; this.shell.push(s); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y); const s = mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), this.g, 0, 0, 0, false); s.userData.d = V(Math.cos(a) * r, y, Math.sin(a) * r); this.grains.push(s); }
    for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.46, 0, 0.1); this.g.add(a); mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), new THREE.MeshBasicMaterial({ color: INK }), a, 0, 0.21, 0, false); mesh(ball(0.06, 10), new THREE.MeshBasicMaterial({ color: INK }), a, 0, 0.44, 0, false); this.arm.push(a); }
  }
  hide() { this.g.visible = false; }
  set(o: GumPose, cam?: THREE.Vector3) {
    const g = this.g;
    g.visible = true;
    g.position.copy(o.pos).sub(g.parent!.position);
    const q = o.squash ?? 1;
    g.scale.set((o.size ?? 1) * (2 - q), (o.size ?? 1) * q, (o.size ?? 1) * (2 - q));
    g.rotation.set(0, cam ? Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z) : 0, o.rz ?? 0);
    const sh = clamp01(o.shell ?? 0); // 1 whole, falling to 0: the pieces lift off
    const bare = sh < 0.999;
    for (const [k, m] of this.faces) m.visible = k === (o.face ?? 'calm');
    this.shell.forEach((s, i) => { const u = clamp01((1 - sh) * 1.6 - i * 0.07); s.visible = sh > 0 && u < 0.98; const a = ((i % 4) + 0.5) * (Math.PI / 2); s.position.set(-Math.cos(a) * u * 1.1, (i < 4 ? 0.7 : -0.5) * u, Math.sin(a) * u * 0.9 - (bare ? 0 : 0.0)); s.scale.setScalar(Math.max(0.01, 1 - 0.8 * u)); s.rotation.set(u * 2, 0, u * (i % 2 ? 2 : -2)); });
    const su = o.sugar ?? -1; // 0 stuck on, 1 all gone; below 0 none
    this.grains.forEach((s, i) => { const u = clamp01(su * 1.5 - (i % 9) * 0.055), d = s.userData.d as THREE.Vector3; s.visible = su >= 0 && u < 0.97; s.position.copy(d).multiplyScalar(0.53 + 0.75 * u); s.position.y += 0.4 * u; s.scale.setScalar(Math.max(0.01, 1 - u)); s.rotation.set(i, i * 2 + u * 4, 0); });
    const A = { down: [2.5, 2.5], behind: [0.55, 0.55], up: [0.35, 0.35], wave: [2.4, 0.4 + 0.35 * Math.sin(o.t * 9)], none: [0, 0] }[o.arms ?? 'down'];
    this.arm.forEach((a, i) => { a.visible = o.arms !== 'none'; const s = i ? 1 : -1; a.rotation.z = -s * (A[i] + 0.06 * Math.sin(o.t * 2.3 + i)); a.position.z = o.arms === 'behind' ? -0.12 : 0.12; });
  }
}

// ---------------------------------------------------------------- the cat
export type CatMood = 'sit' | 'bat' | 'stuck' | 'tail' | 'chew' | 'shock' | 'peg' | 'float' | 'walkA' | 'walkB' | 'wild';
const cat = (k: CatMood): Draw => (c, W) => {
  const s = W / 512;
  c.scale(s, s);
  c.lineJoin = c.lineCap = 'round';
  const wild = k === 'wild', F = wild ? '#a8794f' : '#f0a04a', D = wild ? '#7c5636' : '#d97a2c', L = '#fff8ee';
  const shape = (fill: string, f: () => void, lw = 13) => { c.beginPath(); f(); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); };
  const fat = (col: string, w: number, f: () => void) => { c.strokeStyle = INK; c.lineWidth = w + 22; c.beginPath(); f(); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); f(); c.stroke(); };
  const walk = k === 'walkA' || k === 'walkB';
  let hx = 250, hy = 170;
  if (walk) {
    hx = 350; hy = 190;
    const a = k === 'walkA' ? 1 : -1;
    fat(F, 26, () => { c.moveTo(110, 300); c.bezierCurveTo(40, 270, 60, 190, 84 + a * 8, 140); });
    for (const [x, d] of [[150, -a], [330, a], [190, a], [300, -a]] as [number, number][]) fat(d === a ? F : D, 26, () => { c.moveTo(x, 350); c.lineTo(x + d * 26, 456); });
    shape(F, () => c.ellipse(235, 320, 150, 76, 0, 0, 7));
    c.strokeStyle = D; c.lineWidth = 15; for (const x of [150, 200, 250]) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 8, 304); c.stroke(); }
  } else {
    const up = k === 'float';
    fat(F, 28, () => { c.moveTo(350, 420); c.bezierCurveTo(470, 430, 470, 320, k === 'shock' ? 440 : 420, k === 'shock' ? 230 : 290); });
    if (k === 'tail') { shape(PAL.gum, () => c.ellipse(424, 268, 34, 26, 0.3, 0, 7), 10); shape(PAL.cream, () => c.rect(392, 178, 84, 84), 9); c.fillStyle = PAL.coral; c.fillRect(397, 183, 74, 20); c.fillStyle = INK; c.font = '700 48px Fredoka'; c.textAlign = 'center'; c.fillText('2', 434, 250); }
    shape(F, () => { c.moveTo(180, 230); c.bezierCurveTo(110, 330, 120, 470, 160, 474); c.lineTo(345, 474); c.bezierCurveTo(385, 470, 390, 330, 320, 230); c.closePath(); });
    c.fillStyle = L; c.beginPath(); c.ellipse(250, 370, 52, 84, 0, 0, 7); c.fill();
    c.strokeStyle = D; c.lineWidth = 15; for (const [x, d] of [[146, 1], [354, -1]]) for (const y of [330, 375, 420]) { c.beginPath(); c.moveTo(x + (y - 330) * -0.06 * d, y); c.lineTo(x + d * 40, y + 6); c.stroke(); }
    if (up) for (const x of [205, 295]) fat(F, 30, () => { c.moveTo(x, 440); c.lineTo(x + (x - 250) * 0.5, 496); });
    else for (const x of [205, 295]) shape(L, () => c.ellipse(x, 470, 40, 22, 0, 0, 7), 11);
    if (k === 'bat') fat(F, 30, () => { c.moveTo(180, 330); c.quadraticCurveTo(100, 330, 70, 270); });
    if (k === 'stuck') {
      c.strokeStyle = INK; c.lineWidth = 34; c.beginPath(); c.moveTo(84, 250); c.quadraticCurveTo(96, 380, 56, 478); c.stroke(); c.strokeStyle = PAL.gum; c.lineWidth = 18; c.stroke();
      shape(PAL.gum, () => c.ellipse(56, 482, 48, 16, 0, 0, 7), 9);
      fat(F, 30, () => { c.moveTo(180, 330); c.quadraticCurveTo(110, 320, 86, 250); });
      shape(PAL.gum, () => c.ellipse(84, 240, 32, 24, 0.2, 0, 7), 10);
    }
  }
  // the head
  if (k === 'shock') { c.strokeStyle = INK; c.lineWidth = 10; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + (0.9 * i) / 8); c.beginPath(); c.moveTo(hx + Math.cos(a) * 138, hy + Math.sin(a) * 122); c.lineTo(hx + Math.cos(a) * 160, hy + Math.sin(a) * 144); c.stroke(); } }
  for (const d of [-1, 1]) { shape(F, () => { c.moveTo(hx + d * 112, hy - 34); c.lineTo(hx + d * 112, hy - 138); c.lineTo(hx + d * 30, hy - 92); c.closePath(); }); c.fillStyle = PAL.rose; c.beginPath(); c.moveTo(hx + d * 94, hy - 62); c.lineTo(hx + d * 95, hy - 108); c.lineTo(hx + d * 56, hy - 84); c.fill(); }
  const cheek = k === 'chew' ? 1 : 0;
  shape(F, () => c.ellipse(hx, hy, 124, 104, 0, 0, 7));
  c.strokeStyle = D; c.lineWidth = 14; for (const d of [-26, 0, 26]) { c.beginPath(); c.moveTo(hx + d, hy - 96); c.lineTo(hx + d * 0.8, hy - 60); c.stroke(); }
  c.fillStyle = L; c.beginPath(); c.ellipse(hx, hy + 42, 66, 46, 0, 0, 7); c.fill();
  if (cheek) shape(F, () => c.ellipse(hx + 92, hy + 40, 40, 36, 0, 0, 7), 11);
  c.fillStyle = INK; c.strokeStyle = INK;
  for (const d of [-1, 1]) {
    const x = hx + d * 48, y = hy - 4;
    c.lineWidth = 11;
    if (k === 'shock' || k === 'stuck' || k === 'float') { c.beginPath(); c.arc(x, y, 25, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 8; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x + (k === 'stuck' ? -10 : 0), y + (k === 'stuck' || k === 'float' ? 9 : 0), 9, 0, 7); c.fill(); }
    else if (k === 'chew' || k === 'peg') { c.beginPath(); c.arc(x, y, 18, 0.2, Math.PI - 0.2, k === 'chew'); c.stroke(); }
    else { c.beginPath(); c.ellipse(x, y, 13, 21, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 4, y - 9, 5, 0, 7); c.fill(); c.fillStyle = INK; }
    c.lineWidth = 6; for (const w of [-8, 10]) { c.beginPath(); c.moveTo(hx + d * 74, hy + 36 + w * 0.4); c.lineTo(hx + d * 146, hy + 28 + w * 1.6); c.stroke(); }
  }
  c.fillStyle = '#e0607e'; c.beginPath(); c.moveTo(hx - 15, hy + 22); c.lineTo(hx + 15, hy + 22); c.lineTo(hx, hy + 39); c.fill();
  c.lineWidth = 8; c.beginPath();
  if (k === 'shock') { c.ellipse(hx, hy + 64, 13, 17, 0, 0, 7); c.fillStyle = INK; c.fill(); }
  else { c.moveTo(hx - 27, hy + 48); c.quadraticCurveTo(hx - 12, hy + 64, hx, hy + 41); c.quadraticCurveTo(hx + 12, hy + 64, hx + 27, hy + 48); c.stroke(); }
  if (k === 'peg') { for (const s of [-1, 1]) { c.save(); c.translate(hx + s * 12, hy + 6); c.rotate(-s * 0.16); shape('#58b4e8', () => c.roundRect(-10, -58, 20, 96, 7), 8); c.restore(); } shape('#e8e4dc', () => c.roundRect(hx - 25, hy - 8, 50, 13, 6), 7); }
  if (wild) shape('#4a3024', () => c.ellipse(hx + 4, hy + 26, 26, 20, 0, 0, 7), 9);
};
export interface CatPose { pos: THREE.Vector3; size?: number; mood: CatMood; bubble?: number; flip?: boolean; rz?: number }
export class Cat {
  readonly g = new THREE.Group();
  private moods = new Map<CatMood, THREE.Mesh>();
  private bub: THREE.Mesh;
  private shine: THREE.Mesh;
  constructor(parent: P3) {
    parent.add(this.g);
    for (const k of ['sit', 'bat', 'stuck', 'tail', 'chew', 'shock', 'peg', 'float', 'walkA', 'walkB', 'wild'] as CatMood[]) { const m = pic(1, 1, 768, cat(k), this.g, 0, 0.47, 0, 0.12); m.castShadow = true; this.moods.set(k, m); }
    this.bub = mesh(ball(0.5, 36), new THREE.MeshStandardMaterial({ color: '#ff9cc0', roughness: 0.18 }), this.g);
    this.shine = pic(0.4, 0.4, 128, (c, W) => { c.strokeStyle = '#ffffff'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.arc(W * 0.92, W * 0.92, W * 0.72, Math.PI * 1.1, Math.PI * 1.4); c.stroke(); }, this.g, 0, 0, 0, 0.5);
  }
  hide() { this.g.visible = false; }
  set(o: CatPose, cam: THREE.Vector3) {
    const g = this.g, k = o.size ?? 0.62;
    g.visible = true;
    g.position.copy(o.pos).sub(g.parent!.position);
    g.scale.set(k * (o.flip ? -1 : 1), k, k);
    g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.rz ?? 0);
    for (const [m, x] of this.moods) x.visible = m === o.mood;
    const b = Math.max(0, o.bubble ?? 0);
    this.bub.visible = this.shine.visible = b > 0.02;
    const walk = o.mood === 'walkA' || o.mood === 'walkB', hx = walk ? 0.18 : -0.01, hy = walk ? 0.5 : 0.545;
    const r = b * 0.5, up = o.mood === 'float';
    this.bub.scale.setScalar(Math.max(0.01, b));
    this.bub.position.set(hx, hy + (up ? r * 0.95 : -r * 0.72), 0.05 + r);
    if (up) this.bub.position.z = 0.02 + r * 0.25;
    this.shine.scale.setScalar(Math.max(0.01, b * 1.3));
    this.shine.position.copy(this.bub.position).add(V(-0.16 * b, 0.17 * b, r * 0.98));
  }
}
void easeOutBack; void canvasTexture;

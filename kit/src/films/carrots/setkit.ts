// Set-building helpers of the gum film (the no-sleep film's, copied so this film stands alone).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from '../../engine/paint';
import { rng } from '../../engine/util';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const PAL = { mint: '#9fd8c4', peach: '#f6b89a', butter: '#f5dc8a', lilac: '#c3b1e1', coral: '#ef7a6a', cream: '#fbf3e4', ink: '#2a2230', rose: '#f4a3b5', gum: '#f58fb4' };
export type P3 = THREE.Object3D;
export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: P3, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
export const flat = (color: string, rough = 0.75, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const basic = (color: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
export const box = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a: number, b: number, h: number, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

export function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, maxW = 1e9) {
  c.font = `700 ${size}px Fredoka`;
  const w = c.measureText(s).width;
  if (w > maxW) c.font = `700 ${(size * maxW) / w}px Fredoka`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
export type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;
/** a cut-out picture on a plane, sized in metres */
export function pic(w: number, h: number, px: number, draw: Draw, parent: P3, x: number, y: number, z: number, glow = 0) {
  const W = px, H = Math.round((px * h) / w);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true, alphaTest: 0.5, emissive: glow > 0 ? '#ffffff' : '#000000', emissiveMap: glow > 0 ? tex : null, emissiveIntensity: glow });
  return mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
}
export const tag = (label: string, bg: string, fg = PAL.ink): Draw => (c, W, H) => {
  rr(c, 8, 8, W - 16, H - 16, H * 0.3);
  c.fillStyle = bg;
  c.fill();
  c.lineWidth = H * 0.07;
  c.strokeStyle = PAL.ink;
  c.stroke();
  text(c, label, W / 2, H * 0.53, H * 0.6, fg, W - H * 0.55);
};
/** wallpaper: a plain colour with a small repeated motif in a second one */
export function wallpaper(base: string, ink: string, motif: 'suits' | 'stripes' | 'tiles' | 'dots' | 'damask', rep: [number, number]) {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = c.strokeStyle = ink;
    if (motif === 'stripes') { for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 64, 512); c.fillStyle = 'rgba(236,240,255,0.8)'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + 96, y = j * 128 + (i % 2 ? 100 : 36); c.beginPath(); c.moveTo(x, y - 20); c.lineTo(x + 12, y); c.lineTo(x, y + 20); c.lineTo(x - 12, y); c.fill(); } }
    else if (motif === 'tiles') {
      c.lineWidth = 7;
      for (let k = 0; k < 512; k += 128) { c.strokeRect(k, -9, 128, 530); c.strokeRect(-9, k, 530, 128); } for (const [x, y, k] of [[64, 64, '#ef9a8a'], [320, 192, '#6fa8d8'], [192, 448, '#f0c050'], [448, 320, '#8b78c8']] as [number, number, string][]) { c.fillStyle = k; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + 22 * Math.cos(i * 1.257), y + 22 * Math.sin(i * 1.257), 13, 0, 7); c.fill(); } c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); }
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
export function boards(a: string, b: string, rep: [number, number]) {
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
export const mapped = (map: THREE.Texture, rough = 0.85) => new THREE.MeshStandardMaterial({ map, roughness: rough });
/** three walls and a floor, open towards the camera (+z) */
export function room(p: THREE.Vector3, w: number, h: number, back: number, wall: THREE.Texture, floor: THREE.Texture, trim: string, parent: P3) {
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
export function windowAt(g: P3, x: number, y: number, z: number, w: number, h: number, frame: string) {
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
export function curtain(g: P3, x: number, y0: number, y1: number, z: number, w: number, color: string) {
  const n = Math.max(2, Math.round(w / 0.13));
  for (let i = 0; i < n; i++) mesh(cyl(0.075, 0.09, y1 - y0, 10), flat(color), g, x - w / 2 + ((i + 0.5) * w) / n, (y0 + y1) / 2, z + 0.02 * (i % 2), false);
}
export function clockAt(g: P3, x: number, y: number, z: number, R: number, rim: string) {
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

/** Lamps: every place registers its own, but only the two nearest the camera are real lights (each real light is paid
 *  for on every pixel of every material). */
export interface Lamp { o: THREE.Object3D; position: THREE.Vector3; intensity: number; color: string; dist: number; decay: number }
export const LAMPS: Lamp[] = [];
export function lampAt(parent: P3, color: string, intensity: number, dist: number, decay: number): Lamp {
  const o = new THREE.Object3D(); parent.add(o);
  const l: Lamp = { o, position: o.position, intensity, color, dist, decay };
  LAMPS.push(l);
  return l;
}

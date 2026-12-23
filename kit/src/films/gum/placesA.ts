// The gum film's places, first half: the sweet shop, the rainy street, Otto's room in the snow, inside the stomach.
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, rng, smoothstep } from '../../engine/util';
import { Rain } from '../../engine/vfx';
import { halo } from './sky';
import { lampAt, ball, basic, boards, box, clockAt, curtain, cyl, Draw, flat, mapped, mesh, P3, PAL, pic, room, rr, text, V, wallpaper, windowAt } from './setkit';

export const SHOP = V(0, 0, 0);
export const STREET = V(600, 0, 0);
export const ROOM = V(1000, 0, 0);
export const STOM = V(1400, 0, 0);
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];
/** the gumball machine's mouth and the lamp post's arm */
export const MACHINE = V(0.95, 0, -0.55);
export const LAMP = STREET.clone().add(V(-0.55, 0, 0.2));
export const ARM_Y = 3.55;

/** a glowing tube sign: letters with a halo */
export function neon(g: P3, s: string, w: number, h: number, x: number, y: number, z: number, col: string, frame = true) {
  const p = pic(w, h, 768, (c, W, H) => {
    if (frame) { rr(c, 10, 10, W - 20, H - 20, H * 0.24); c.fillStyle = '#2c2040'; c.fill(); c.lineWidth = H * 0.045; c.strokeStyle = PAL.ink; c.stroke(); rr(c, 30, 30, W - 60, H - 60, H * 0.17); c.lineWidth = H * 0.04; c.strokeStyle = '#8fe0d8'; c.stroke(); }
    c.shadowColor = col; c.shadowBlur = H * 0.12; text(c, s, W / 2, H * 0.54, H * 0.52, col, W * 0.78); c.shadowBlur = 0;
  }, g, x, y, z, 1.0);
  const h1 = halo(col, w * 1.5, g, V(x, y, z + 0.06), 0.24);
  return (k: number) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2 + 0.5 * k; h1.visible = k > 0.4; };
}
export const poster = (bg: string, lines: [string, number, number, string][], art: Draw): Draw => (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); art(c, W, H); for (const [s, y, size, col] of lines) text(c, s, W / 2, H * y, H * size, col, W * 0.84); c.lineWidth = W * 0.035; c.strokeStyle = PAL.ink; c.strokeRect(W * 0.017, W * 0.017, W * 0.966, H - W * 0.034); };

const SOUP: Draw = poster('#cfe8dc', [['SOUP', 0.16, 0.17, '#c9466a'], ['GUM', 0.86, 0.17, '#c9466a']], (c, W, H) => { c.fillStyle = '#ffffff'; c.strokeStyle = PAL.ink; c.lineWidth = 12; c.beginPath(); c.arc(W / 2, H * 0.48, W * 0.3, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 9; for (const k of [-60, 0, 60]) { c.beginPath(); for (let i = 0; i < 12; i++) c.lineTo(W / 2 + k + 9 * Math.sin(i), H * 0.43 - i * 7); c.stroke(); } });
function jars(g: P3, list: [number, number, number, number, number][], seed: number) {
  const r = rng(seed), per = 34, n = list.length * per;
  const im = new THREE.InstancedMesh(ball(0.062, 10), new THREE.MeshStandardMaterial({ roughness: 0.3 }), n), m = new THREE.Matrix4(), col = new THREE.Color();
  im.frustumCulled = false; im.receiveShadow = true;
  list.forEach(([x, y, z, R, H], j) => {
    const a = CANDY[Math.floor(r() * 6)], b = CANDY[Math.floor(r() * 6)];
    for (let i = 0; i < per; i++) { const th = i * 2.4, d = (R - 0.07) * (i % 3 ? 1 : 0.4); im.setMatrixAt(j * per + i, m.makeTranslation(x + Math.cos(th) * d, y + 0.06 + (i / per) * H * 0.76, z + Math.sin(th) * d)); im.setColorAt(j * per + i, col.set(i % 2 ? a : b)); }
    const gl = mesh(cyl(R, R, H, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false }), g, x, y + H / 2, z, false);
    gl.layers.set(1);
    mesh(cyl(R * 0.94, R * 0.94, 0.07, 20), flat(j % 2 ? '#c98f6c' : PAL.cream), g, x, y + H + 0.03, z, false);
    mesh(ball(0.04, 8), flat(PAL.coral), g, x, y + H + 0.09, z, false);
  });
  g.add(im);
}
/** a gumball machine; the globe's centre is at y 1.72 */
function machine(g: P3, p: THREE.Vector3, k: number) {
  const m = new THREE.Group(); m.position.copy(p); m.scale.setScalar(k); g.add(m);
  mesh(cyl(0.34, 0.42, 0.1, 32), flat('#b8433e'), m, 0, 0.05, 0); mesh(cyl(0.09, 0.12, 0.8), flat('#e8c35a', 0.35), m, 0, 0.48, 0);
  mesh(cyl(0.3, 0.38, 0.42, 32), flat('#e0564c', 0.4), m, 0, 1.05, 0); mesh(cyl(0.4, 0.36, 0.08, 32), flat('#e8c35a', 0.35), m, 0, 1.3, 0);
  const knob = new THREE.Group(); knob.position.set(0, 1.1, 0.36); m.add(knob);
  mesh(cyl(0.11, 0.11, 0.05, 20), flat('#d8d4de', 0.3), knob, 0, 0, 0).rotation.x = Math.PI / 2; mesh(box(0.2, 0.045, 0.05, 0.02), flat('#8f8a98', 0.3), knob, 0, 0, 0.04, false);
  mesh(box(0.2, 0.13, 0.09, 0.03), flat('#5a2028'), m, 0, 0.92, 0.36, false);
  const n = 190, im = new THREE.InstancedMesh(ball(0.068, 12), new THREE.MeshStandardMaterial({ roughness: 0.25 }), n), mm = new THREE.Matrix4(), col = new THREE.Color(), r = rng(9);
  let i = 0;
  for (let ly = 0; ly < 12 && i < n; ly++) for (let a = -5; a <= 5 && i < n; a++) for (let b = -5; b <= 5 && i < n; b++) { const x = a * 0.128 + (ly % 2) * 0.064 + (r() - 0.5) * 0.02, z = b * 0.12 + (ly % 2) * 0.05, y = -0.36 + ly * 0.082; if (x * x + y * y + z * z < 0.36 ** 2 && y < 0.17) { im.setMatrixAt(i, mm.makeTranslation(x, 1.72 + y, z)); im.setColorAt(i, col.set(CANDY[Math.floor(r() * 6)])); i++; } }
  im.count = i; im.frustumCulled = false; m.add(im);
  const gl = mesh(ball(0.44, 36), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false }), m, 0, 1.72, 0, false); gl.layers.set(1);
  const sh = pic(0.3, 0.3, 128, (c, W) => { c.strokeStyle = '#ffffff'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.arc(W * 0.95, W * 0.95, W * 0.78, Math.PI * 1.08, Math.PI * 1.42); c.stroke(); }, m, -0.2, 1.93, 0.36, 0.5); sh.layers.set(1);
  mesh(new THREE.TorusGeometry(0.44, 0.012, 6, 60), basic(PAL.ink), m, 0, 1.72, 0, false);
  mesh(cyl(0.2, 0.28, 0.1, 28), flat('#e0564c', 0.4), m, 0, 2.18, 0); mesh(ball(0.07), flat('#e8c35a', 0.35), m, 0, 2.27, 0);
  pic(0.34, 0.15, 256, (c, W, H) => { rr(c, 5, 5, W - 10, H - 10, 20); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 9; c.strokeStyle = PAL.ink; c.stroke(); text(c, 'GUM', W / 2, H * 0.55, H * 0.72, '#e0564c'); }, m, 0, 1.42, 0.41, 0.1);
  return knob;
}
function lolly(g: P3, x: number, y: number, z: number, R: number, a: string, b: string, h: number, rz = 0) {
  const l = new THREE.Group(); l.position.set(x, y, z); l.rotation.z = rz; g.add(l);
  mesh(cyl(0.022 * (R / 0.2), 0.022 * (R / 0.2), h, 8), flat('#fffaf0'), l, 0, h / 2, 0);
  mesh(cyl(R, R, R * 0.28, 32), flat(a, 0.3), l, 0, h + R * 0.9, 0).rotation.x = Math.PI / 2;
  pic(R * 1.9, R * 1.9, 192, (c, W) => { c.strokeStyle = b; c.lineWidth = W * 0.085; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 90; i++) { const th = i * 0.19, d = (i / 90) * W * 0.44; c.lineTo(W / 2 + Math.cos(th) * d, W / 2 + Math.sin(th) * d); } c.stroke(); }, l, 0, h + R * 0.9, R * 0.16);
  return l;
}

// ================================================================ the sweet shop
export function buildShop(root: P3) {
  const g = room(SHOP, 7.6, 6.6, 2.7, wallpaper('#f6b9c2', '#fbd9d4', 'stripes', [7, 1]), wallpaper('#f8ecd8', '#7fc4b4', 'tiles', [7, 9]), PAL.cream, root);
  // chequers on the floor
  mesh(new THREE.PlaneGeometry(7.6, 8), mapped(canvasTexture(256, 256, (c) => { c.fillStyle = '#fbeedd'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#e88f86'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); }, [5, 5.3]), 0.5), g, 0, 0.012, 1.3, false).rotation.x = -Math.PI / 2;
  const wood = flat('#b87a52'), list: [number, number, number, number, number][] = [];
  const r = rng(4);
  for (const [i, y] of [2.0, 2.85, 3.7].entries()) { mesh(box(4.5, 0.09, 0.5, 0.02), wood, g, -1.2, y, -2.42); for (let k = 0; k < 8; k++) list.push([-3.15 + k * 0.56, y + 0.05, -2.42, 0.17 + 0.04 * r(), 0.44 + 0.14 * ((i + k) % 3) * 0.6]); }
  for (const x of [-3.4, -1.2, 1.0]) mesh(box(0.1, 2.6, 0.46, 0.02), wood, g, x, 2.85, -2.44);
  // the counter, with its own things
  mesh(box(3.7, 1.05, 0.8), flat('#8ad6c8'), g, -1.75, 0.52, -1.55); mesh(box(3.9, 0.1, 0.96), flat(PAL.cream), g, -1.75, 1.09, -1.52);
  for (let i = 0; i < 4; i++) { mesh(box(0.78, 0.76, 0.05), flat('#a4e6da'), g, -3.15 + i * 0.92, 0.52, -1.13); pic(0.34, 0.34, 128, (c, W) => { c.fillStyle = CANDY[i]; c.beginPath(); c.arc(W / 2, W / 2, W * 0.27, 0, 7); c.fill(); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(W / 2 + s * W * 0.2, W / 2); c.lineTo(W / 2 + s * W * 0.48, W * 0.3); c.lineTo(W / 2 + s * W * 0.48, W * 0.7); } c.fill(); }, g, -3.15 + i * 0.92, 0.55, -1.09); }
  const reg = new THREE.Group(); reg.position.set(-2.75, 1.14, -1.6); g.add(reg);
  mesh(box(0.62, 0.34, 0.46), flat('#a3527a'), reg, 0, 0.17, 0); mesh(box(0.56, 0.34, 0.2), flat('#c06a92'), reg, 0, 0.46, -0.1); for (let i = 0; i < 9; i++) mesh(ball(0.032, 8), flat(PAL.cream), reg, -0.14 + (i % 3) * 0.14, 0.36 + Math.floor(i / 3) * 0.0, 0.0 + Math.floor(i / 3) * 0.09, false);
  for (let i = 0; i < 6; i++) lolly(g, -1.55 + i * 0.13, 1.2, -1.75 + 0.05 * (i % 2), 0.115, CANDY[i], PAL.cream, 0.42 + 0.12 * (i % 3), (i - 2.5) * -0.07);
  mesh(cyl(0.38, 0.3, 0.16, 24), flat('#fff4e4'), g, -1.22, 1.2, -1.74);
  jars(g, [...list, [-2.05, 1.14, -1.42, 0.17, 0.36]], 21);
  mesh(cyl(0.24, 0.24, 0.08, 24), flat('#ef7a6a'), g, -0.88, 0.58, -0.76); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; mesh(cyl(0.025, 0.03, 0.56, 8), flat(PAL.cream), g, -0.88 + 0.16 * Math.cos(a), 0.28, -0.76 + 0.14 * Math.sin(a)); }
  const knob = machine(g, MACHINE, 1);
  // a window on the rain, the sign, posters, lamps, bunting, a barrel
  windowAt(g, 2.45, 2.75, -2.7, 1.7, 2.3, PAL.cream)(false);
  curtain(g, 1.52, 1.3, 4.1, -2.5, 0.3, '#c9566a'); curtain(g, 3.4, 1.3, 4.1, -2.5, 0.3, '#c9566a');
  const drops: THREE.Mesh[] = []; for (let i = 0; i < 26; i++) { const d = mesh(ball(0.022, 6), new THREE.MeshBasicMaterial({ color: '#cfe4ff' }), g, 1.65 + r() * 1.6, 1.7 + r() * 2.1, -2.62, false); d.scale.y = 2.4; d.layers.set(1); drops.push(d); }
  for (const x of [-2.6, 0.15, 2.3]) { mesh(cyl(0.015, 0.015, 1.3, 6), flat(PAL.ink), g, x, 6.0, -0.9); mesh(new THREE.ConeGeometry(0.34, 0.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#5fb0a4', side: THREE.DoubleSide }), g, x, 5.3, -0.9); mesh(ball(0.1), basic('#fff0c0', 1.2), g, x, 5.2, -0.9, false); halo('#ffcf86', 1.7, g, V(x, 5.18, -0.8), 0.4); }
  for (let i = 0; i < 17; i++) { const x = -3.6 + i * 0.45, f = mesh(new THREE.ConeGeometry(0.17, 0.3, 3), flat(CANDY[i % 6]), g, x, 5.72 - 0.22 * Math.sin((i / 16) * Math.PI), -2.3, false); f.rotation.x = Math.PI; f.scale.z = 0.1; }
  mesh(cyl(0.42, 0.36, 0.8, 24), flat('#b87a52'), g, 2.75, 0.4, -1.7); for (const y of [0.18, 0.62]) mesh(cyl(0.43, 0.42, 0.06, 24), flat('#7a4a34'), g, 2.75, y, -1.7, false);
  for (let i = 0; i < 9; i++) lolly(g, 2.55 + (i % 3) * 0.2, 0.6, -1.85 + Math.floor(i / 3) * 0.16, 0.13, CANDY[(i * 2) % 6], CANDY[(i * 2 + 3) % 6], 0.5 + 0.1 * (i % 2), (i % 3 - 1) * -0.2);
  // near the camera, at the side
  const near = new THREE.Group(); g.add(near); lolly(near, 0, 0, 0, 0.36, '#ef7a6a', PAL.cream, 1.5, 0.08); lolly(near, 0.42, -0.35, -0.2, 0.3, '#7cc8a4', PAL.cream, 1.4, -0.12);
  const lamp = lampAt(g, '#ffd49a', 9, 11, 1.5); lamp.position.set(-0.4, 4.6, 0.4);
  const loose = mesh(ball(0.07, 16), new THREE.MeshStandardMaterial({ color: '#ef5a5a', roughness: 0.2 }), g);
  const pile: THREE.Mesh[] = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, ly = i < 15 ? 0 : i < 23 ? 1 : 2, d = [0.3, 0.17, 0.06][ly] * Math.sqrt(((i * 7) % 10) / 10 + 0.1); pile.push(mesh(ball(0.075, 14), new THREE.MeshStandardMaterial({ color: CANDY[i % 6], roughness: 0.25 }), g, 0.05 + Math.cos(a) * d * 1.5, 1.21 + ly * 0.12, -1.35 + Math.sin(a) * d)); }
  return (o: { t: number; turn?: number; ball?: THREE.Vector3 | null; near?: THREE.Vector3 | null; pile?: number }) => {
    knob.rotation.z = -(o.turn ?? 0);
    loose.visible = !!o.ball; if (o.ball) loose.position.copy(o.ball);
    near.visible = !!o.near; if (o.near) near.position.copy(o.near);
    drops.forEach((d, i) => { d.position.y = 1.65 + ((((i * 0.37 - o.t * (0.25 + (i % 5) * 0.09)) % 2.1) + 2.1) % 2.1); });
    pile.forEach((p, i) => (p.visible = i < (o.pile ?? 0)));
  };
}

// ================================================================ the street
export function buildStreet(root: P3) {
  const g = new THREE.Group(); g.position.copy(STREET); root.add(g);
  const r = rng(6);
  const cob = canvasTexture(1024, 1024, (c) => { c.fillStyle = '#5d5a7c'; c.fillRect(0, 0, 1024, 1024); const q = rng(2); for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) { c.fillStyle = ['#8d8aae', '#9a96ba', '#807da2', '#a7a1c0'][Math.floor(q() * 4)]; c.beginPath(); c.roundRect(i * 86 + (j % 2) * 43 - 20, j * 64 + 5, 76, 54, 20); c.fill(); } }, [9, 7]);
  mesh(new THREE.PlaneGeometry(30, 20), mapped(cob, 0.35), g, 0, 0, 4, false).rotation.x = -Math.PI / 2;
  mesh(box(30, 0.16, 1.7, 0.04), flat('#b9b2cc'), g, 0, 0.0, -2.9);
  const brick = (a: string, b: string) => canvasTexture(512, 512, (c) => { c.fillStyle = b; c.fillRect(0, 0, 512, 512); const q = rng(5); for (let j = 0; j < 10; j++) for (let i = -1; i < 5; i++) { c.fillStyle = a; c.globalAlpha = 0.75 + 0.25 * q(); c.fillRect(i * 110 + (j % 2) * 55 + 4, j * 51 + 4, 102, 43); } c.globalAlpha = 1; });
  const house = (x: number, w: number, h: number, a: string, b: string, lit: number) => {
    const tx = brick(a, b); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(w / 1.7, h / 1.7);
    mesh(new THREE.BoxGeometry(w, h, 2), mapped(tx), g, x, h / 2, -4.7); mesh(box(w + 0.24, 0.24, 2.3), flat(PAL.cream), g, x, h, -4.7);
    for (let j = 0; j < Math.floor((h - 3.6) / 1.7); j++) for (let i = 0; i < Math.floor(w / 1.5); i++) { const wx = x - w / 2 + 0.95 + i * 1.5, wy = 4.75 + j * 1.75, on = r() < lit; mesh(box(0.86, 1.16, 0.12, 0.03), flat(PAL.cream), g, wx, wy, -3.68, false); mesh(box(0.7, 1.0, 0.13, 0.02), on ? new THREE.MeshStandardMaterial({ color: '#ffdf9c', emissive: '#ffb860', emissiveIntensity: 0.4 }) : flat('#4a5688', 0.3), g, wx, wy, -3.66, false); mesh(box(0.04, 1.0, 0.14, 0.01), flat(PAL.cream), g, wx, wy, -3.65, false); mesh(box(0.98, 0.09, 0.26, 0.02), flat('#c98f6c'), g, wx, wy - 0.62, -3.6); if ((i + j) % 2) for (let k = 0; k < 5; k++) mesh(ball(0.075, 8), flat(CANDY[(k + i) % 6]), g, wx - 0.3 + k * 0.15, wy - 0.5, -3.52, false); }
  };
  house(0, 6.0, 8.2, '#c9708a', '#e8a8b4', 0.7); house(-6.1, 5.8, 10, '#6f9fb8', '#9fc8d4', 0.6); house(6.0, 5.6, 9.2, '#d0985a', '#ecc48c', 0.6);
  // the shop front: a lit window of jars, a door, a striped awning, the neon sign
  const front = (x: number, inner: string, aw: string) => {
    mesh(box(2.7, 1.9, 0.12, 0.03), flat(PAL.cream), g, x - 0.75, 1.72, -3.64); mesh(box(2.46, 1.66, 0.13, 0.02), new THREE.MeshStandardMaterial({ color: inner, emissive: '#ffb860', emissiveIntensity: 0.3 }), g, x - 0.75, 1.72, -3.62, false);
    mesh(box(5.0, 0.7, 0.2, 0.03), flat('#7c5a8c'), g, x, 0.42, -3.6);
    for (let i = 0; i < 13; i++) { const s = mesh(box(0.42, 0.06, 1.25, 0.01), flat(i % 2 ? PAL.cream : aw), g, x - 2.52 + i * 0.42, 3.02, -3.05); s.rotation.x = 0.42; mesh(cyl(0.21, 0.21, 0.05, 16), flat(i % 2 ? PAL.cream : aw), g, x - 2.52 + i * 0.42, 2.74, -2.47, false).rotation.x = Math.PI / 2; }
  };
  front(0, '#ffe2a8', '#e0566c'); front(6.0, '#ffe8c0', '#5fa894'); front(-6.1, '#ffd8b0', '#8b78c8');
  const jl: [number, number, number, number, number][] = []; for (let i = 0; i < 5; i++) jl.push([-1.75 + i * 0.5, 0.95, -3.36, 0.17, 0.42 + 0.1 * (i % 2)]); jars(g, jl, 33);
  mesh(box(1.15, 2.5, 0.12, 0.03), flat('#5fb0a4'), g, 1.55, 1.3, -3.6); pic(0.86, 1.32, 384, SOUP, g, 1.55, 1.72, -3.52, 0.25); mesh(ball(0.06), flat('#e8c35a', 0.3), g, 1.98, 1.2, -3.5, false);
  const sign = neon(g, 'GUM DROP', 3.3, 0.86, 0, 3.86, -3.5, '#ff8fc0');
  pic(2.9, 0.62, 640, (c, W, H) => { rr(c, 8, 8, W - 16, H - 16, 24); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.stroke(); text(c, 'LEFT SOCKS', W / 2, H * 0.55, H * 0.62, '#3f8f78'); }, g, 6.0, 3.8, -3.55, 0.25);
  // the lamp post with an arm to hang from
  const L = LAMP.clone().sub(STREET), pm = flat('#3d3a5c', 0.4);
  mesh(cyl(0.06, 0.09, 4.3, 12), pm, g, L.x - 0.9, 2.15, L.z); mesh(cyl(0.17, 0.22, 0.4, 16), pm, g, L.x - 0.9, 0.2, L.z); mesh(cyl(0.045, 0.045, 1.9, 10), pm, g, L.x - 0.1, ARM_Y, L.z).rotation.z = Math.PI / 2;
  mesh(box(0.42, 0.56, 0.42, 0.08), new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffc870', emissiveIntensity: 0.6 }), g, L.x - 0.9, 4.55, L.z, false); mesh(new THREE.ConeGeometry(0.36, 0.3, 4), pm, g, L.x - 0.9, 4.98, L.z).rotation.y = Math.PI / 4;
  const lh = halo('#ffd890', 2.4, g, V(L.x - 0.9, 4.55, L.z + 0.3), 0.3);
  const pl = lampAt(g, '#ffd49a', 3.5, 10, 1.5); pl.position.set(L.x - 0.6, 4.2, L.z + 0.9);
  const shopL = lampAt(g, '#ff9cc8', 2, 9, 1.5); shopL.position.set(0.2, 2.9, -1.9);
  // hydrant, bin, crates, flower tub
  mesh(cyl(0.16, 0.19, 0.62, 18), flat('#e0564c', 0.4), g, 2.35, 0.31, -1.6); mesh(ball(0.17), flat('#e0564c', 0.4), g, 2.35, 0.64, -1.6); for (const s of [-1, 1]) mesh(cyl(0.07, 0.07, 0.12, 12), flat('#f5c84a'), g, 2.35 + s * 0.2, 0.44, -1.6).rotation.z = Math.PI / 2;
  mesh(cyl(0.3, 0.25, 0.8, 20), flat('#5f8f8c'), g, -2.75, 0.45, -2.5); mesh(cyl(0.33, 0.33, 0.07, 20), flat('#3f6f6c'), g, -2.75, 0.87, -2.5);
  for (let i = 0; i < 3; i++) mesh(box(0.62, 0.42, 0.5, 0.03), flat(['#c98f6c', '#b87a52', '#d8a47c'][i]), g, 2.95 + (i % 2) * 0.1, 0.28 + (i === 2 ? 0.42 : 0), -2.7 + (i % 2) * 0.55);
  // puddles with rings, the rain, people under umbrellas
  const pud: THREE.Mesh[] = [], rings: THREE.Mesh[] = [];
  for (const [x, z, k] of [[0.6, 1.5, 1], [-1.5, 2.6, 1.2], [1.8, 0.1, 0.8], [-1.9, -0.6, 0.7], [0.2, 4.0, 1.2]] as [number, number, number][]) { const p = mesh(new THREE.CircleGeometry(0.62 * k, 36), new THREE.MeshStandardMaterial({ color: '#8f9ce0', roughness: 0.08, metalness: 0.1 }), g, x, 0.012, z, false); p.rotation.x = -Math.PI / 2; p.scale.x = 1.7; pud.push(p); for (let i = 0; i < 3; i++) { const q = mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 30), basic('#e8f0ff'), g, x + (i - 1) * 0.35 * k, 0.03, z + 0.12 * (i % 2), false); q.rotation.x = -Math.PI / 2; q.layers.set(1); rings.push(q); } }
  const rain = new Rain(1500, 5); g.parent!.add(rain.mesh); rain.mat.uniforms.uAmount.value = 0.4;
  const people = [['#e0566c', '#5a6ab0'], ['#f5c84a', '#8b5a8c'], ['#6fc0b0', '#b8604c'], ['#a78be0', '#4a7a6c']].map(([u, co], i) => { const w = new THREE.Group(); g.add(w); const m = pic(1.5, 2.1, 384, (c, W, H) => { c.lineWidth = 11; c.strokeStyle = PAL.ink; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.42, H * 0.8); c.lineTo(W * 0.36, H * 0.97); c.moveTo(W * 0.56, H * 0.8); c.lineTo(W * 0.62, H * 0.97); c.stroke(); c.fillStyle = co; c.beginPath(); c.roundRect(W * 0.32, H * 0.45, W * 0.34, H * 0.38, 40); c.fill(); c.stroke(); c.fillStyle = '#fffaf2'; c.beginPath(); c.arc(W * 0.49, H * 0.36, W * 0.155, 0, 7); c.fill(); c.stroke(); c.fillStyle = PAL.ink; for (const k of [0.45, 0.55]) { c.beginPath(); c.arc(W * k, H * 0.38, 7, 0, 7); c.fill(); } c.fillStyle = u; c.beginPath(); c.moveTo(W * 0.04, H * 0.3); c.quadraticCurveTo(W * 0.1, H * 0.03, W / 2, H * 0.03); c.quadraticCurveTo(W * 0.9, H * 0.03, W * 0.96, H * 0.3); for (let k = 0; k < 4; k++) c.quadraticCurveTo(W * (0.96 - 0.23 * (k + 0.5)), H * 0.24, W * (0.96 - 0.23 * (k + 1)), H * 0.3); c.closePath(); c.fill(); c.stroke(); }, w, 0, 1.02, 0, 0.06); m.userData.i = i; return w; });
  // the other weather: a rainbow, bunting of light, birds
  for (let i = 0; i < 5; i++) { const x = -3.5 - i * 3.1, z = 4.6 + (i % 2) * 0.8; mesh(cyl(0.1, 0.14, 1.7, 9), flat('#9a6a4c'), g, x, 0.85, z); for (let k = 0; k < 3; k++) mesh(ball(0.72 - 0.12 * k, 16), flat(['#6fb87c', '#84c98a', '#9ad89a'][k]), g, x + 0.2 * (k - 1), 1.95 + 0.5 * k, z + 0.1 * k); mesh(box(2.6, 0.5, 0.12, 0.03), flat(PAL.cream), g, x + 1.5, 0.3, 5.4); }
  for (let i = 0; i < 5; i++) { const c = mesh(box(3, 3 + (i % 3), 3), flat(['#ef9a8a', '#f5dc8a', '#9fc8d4', '#c9b2e8', '#a8d8b4'][i]), g, -19, 1.5 + (i % 3) / 2, -4 + i * 3.4); const roof = mesh(new THREE.ConeGeometry(2.4, 1.6, 4), flat('#b8604c'), g, -19, 3.8 + (i % 3), -4 + i * 3.4); roof.rotation.y = Math.PI / 4; void c; }
  const bow = pic(18, 9, 1024, (c, W, H) => { ['#ef7a6a', '#f6a860', '#f5dc6a', '#7cc8a4', '#6fb4e4', '#a78be0'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = H * 0.05; c.beginPath(); c.arc(W / 2, H, H * (0.95 - i * 0.05), Math.PI, 0); c.stroke(); }); }, g, -24, 5.6, 3.5, 0.45);
  bow.rotation.y = Math.PI / 2;
  const birds = [0, 1, 2].map((i) => pic(0.7, 0.35, 128, (c, W, H) => { c.strokeStyle = PAL.ink; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, H * 0.35); c.quadraticCurveTo(W * 0.3, 0, W / 2, H * 0.75); c.quadraticCurveTo(W * 0.7, 0, W - 8, H * 0.35); c.stroke(); }, g, i, 9, -6)); birds.forEach((b) => (b.rotation.y = Math.PI / 2));
  return (o: { t: number; rain: boolean; cam?: THREE.Vector3 }) => {
    rain.mesh.visible = o.rain; rain.mat.uniforms.uTime.value = o.t; rain.mat.uniforms.uCenter.value.copy(STREET).add(V(0, 1.5, 1.5));
    sign(o.rain ? (Math.sin(o.t * 19) > -0.95 ? 1 : 0.2) : 0.25); lh.visible = o.rain; pl.intensity = o.rain ? 3.5 : 0; shopL.intensity = o.rain ? 2 : 0; bow.visible = !o.rain;
    rings.forEach((q, i) => { const u = (o.t * 1.4 + i * 0.37) % 1; q.visible = o.rain; q.scale.setScalar(0.2 + 1.3 * u); });
    birds.forEach((b, i) => { b.visible = !o.rain; b.position.set(-7, 4.4 + i * 0.5 + 0.2 * Math.sin(o.t * 3 + i), 0.5 + ((o.t * 0.9 + i * 1.1) % 5)); b.scale.y = 0.6 + 0.6 * Math.abs(Math.sin(o.t * 9 + i)); });
    people.forEach((p, i) => { p.visible = o.rain; const s = i % 2 ? 1 : -1, x = (((o.t * 0.8 + i * 2.7) % 11) - 5.5) * s; p.position.set(x, 0.08 + 0.05 * Math.abs(Math.sin(o.t * 7 + i)), -2.35 + 0.3 * (i % 2)); p.rotation.z = 0.04 * Math.sin(o.t * 7 + i); });
  };
}

// ================================================================ Otto's room in the snow: seven years of calendar
export function buildRoom(root: P3) {
  const g = room(ROOM, 7.4, 6.8, 2.6, wallpaper('#9cc4d8', '#c4dfe8', 'damask', [6, 5.6]), boards('#c98f6c', '#b98060', [3, 4]), PAL.cream, root);
  windowAt(g, 2.2, 2.9, -2.6, 1.5, 2.0, PAL.cream)(true);
  const flakes: THREE.Mesh[] = []; for (let i = 0; i < 24; i++) { const f = mesh(ball(0.035, 8), basic('#ffffff'), g, 0, 0, -2.52, false); f.layers.set(1); flakes.push(f); }
  mesh(box(1.6, 0.14, 0.2, 0.07), flat('#ffffff'), g, 2.2, 1.98, -2.42, false);
  curtain(g, 1.3, 1.5, 4.25, -2.36, 0.34, '#e88f86'); curtain(g, 3.1, 1.5, 4.25, -2.36, 0.34, '#e88f86'); mesh(cyl(0.045, 0.045, 2.4, 10), flat('#a8744f'), g, 2.2, 4.28, -2.32).rotation.z = Math.PI / 2;
  // the sheets: YEAR 1 to YEAR 7
  const sheets = Array.from({ length: 7 }, (_, i) => { const s = pic(0.84, 0.98, 448, (c, W, H) => { rr(c, 6, 6, W - 12, H - 12, 18); c.fillStyle = PAL.cream; c.fill(); c.save(); c.clip(); c.fillStyle = CANDY[i % 6]; c.fillRect(0, 0, W, H * 0.24); c.restore(); rr(c, 6, 6, W - 12, H - 12, 18); c.lineWidth = 13; c.strokeStyle = PAL.ink; c.stroke(); text(c, `YEAR ${i + 1}`, W / 2, H * 0.135, H * 0.15, '#ffffff', W * 0.8); c.lineWidth = 5; for (let k = 0; k < 20; k++) c.strokeRect(W * (0.1 + (k % 5) * 0.165), H * (0.31 + Math.floor(k / 5) * 0.16), W * 0.14, H * 0.13); }, g, 0, 0, 0, 0.08); s.castShadow = true; return s; });
  const home = (i: number) => V([-0.95, 0, 0.95, -0.95, 0, 0.95, 0][i] - 0.35, [2.6, 2.6, 2.6, 3.68, 3.68, 3.68, 4.76][i], -2.52);
  const cross = pic(0.13, 0.13, 96, (c, W) => { c.strokeStyle = '#d8392f'; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, 14); c.lineTo(W - 14, W - 14); c.moveTo(W - 14, 14); c.lineTo(14, W - 14); c.stroke(); }, g, 0, 0, 0, 0.2);
  // a bed end, a desk with a globe and books, a plant, a stove that puffs, a rug, slippers, a shelf
  mesh(box(1.3, 0.85, 0.7), flat('#a8744f'), g, -2.75, 0.43, -2.1); mesh(box(1.45, 0.08, 0.84), flat('#c98f6c'), g, -2.75, 0.89, -2.08);
  mesh(ball(0.22, 24), flat('#6fb4e4', 0.4), g, -3.05, 1.27, -2.1); mesh(cyl(0.12, 0.16, 0.08), flat('#e8c35a', 0.4), g, -3.05, 0.97, -2.1); for (let i = 0; i < 4; i++) mesh(box(0.44, 0.085, 0.3, 0.015), flat(CANDY[(i + 1) % 6]), g, -2.45, 0.975 + i * 0.085, -2.05).rotation.y = 0.2 * i;
  mesh(cyl(0.2, 0.15, 0.36), flat(PAL.coral), g, 3.2, 0.18, -1.4); for (let i = 0; i < 9; i++) { const l = mesh(ball(0.16, 10), flat(['#5fa87c', '#74bd8c'][i % 2]), g, 3.2 + 0.24 * Math.cos(i * 0.7), 0.72 + 0.2 * (i % 3), -1.4 + 0.16 * Math.sin(i * 0.7)); l.scale.set(0.6, 1.9, 0.4); l.rotation.z = -Math.cos(i * 0.7) * 0.6; }
  mesh(new THREE.CircleGeometry(1.75, 56), (() => { const m = mapped(canvasTexture(512, 512, (c) => { ['#5f9f98', PAL.cream, '#e88f86', '#f5dc8a', '#5f9f98', PAL.cream].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(256, 256, 254 - i * 40, 0, 7); c.fill(); }); }), 0.98); m.transparent = true; m.alphaTest = 0.5; return m; })(), g, -0.1, 0.014, 0.2, false).rotation.x = -Math.PI / 2;
  mesh(box(1.25, 0.07, 0.32, 0.02), flat('#a8744f'), g, -2.75, 2.35, -2.42); for (let i = 0; i < 9; i++) mesh(box(0.1, 0.34 + 0.08 * (i % 3), 0.22, 0.015), flat(CANDY[(i * 5) % 6]), g, -3.25 + i * 0.115, 2.57 + 0.04 * (i % 3), -2.42); mesh(cyl(0.1, 0.08, 0.17), flat(PAL.butter), g, -2.12, 2.47, -2.42);
  const clock = clockAt(g, -2.75, 3.75, -2.54, 0.4, PAL.coral);
  // foreground: a lampshade at the side
  const near = new THREE.Group(); g.add(near); mesh(cyl(0.03, 0.03, 2.2, 10), flat('#5a4a5c'), near, 0, 1.1, 0); mesh(cyl(0.24, 0.42, 0.5, 28), new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffbe6a', emissiveIntensity: 0.6 }), near, 0, 2.3, 0); near.position.set(2.05, 0, 1.3);
  // a flying swirl of torn pages at the end
  const q = new THREE.Quaternion(); void q;
  return (o: { t: number; made: number; cross?: number; fall?: number | null; near?: boolean }) => {
    clock(8.2 + o.t * 0.02); near.visible = o.near !== false;
    flakes.forEach((f, i) => f.position.set(1.55 + ((i * 0.61) % 1.3) + 0.06 * Math.sin(o.t * 2 + i), 2.0 + ((((i * 0.47 - o.t * (0.4 + 0.1 * (i % 4))) % 1.85) + 1.85) % 1.85), -2.5));
    sheets.forEach((s, i) => {
      s.visible = o.made > i + 0.02; const h = home(i), k = clamp01(o.made - i);
      s.position.copy(h); s.rotation.set(0, 0, 0.03 * Math.sin(i * 5)); s.scale.setScalar(lerp(1.5, 1, smoothstep(0, 1, k)));
      s.position.z += 0.8 * (1 - smoothstep(0, 1, k));
      if (o.fall !== undefined && o.fall !== null && i > 0) { const u = Math.max(0, o.fall - (6 - i) * 0.1); s.position.set(h.x + 0.5 * Math.sin(u * 4 + i) * Math.min(1, u * 2) + (i % 2 ? -0.3 : 0.4) * u, h.y - 1.5 * u * u - 0.3 * u, h.z + 1.5 * Math.min(1, u * 1.4)); s.rotation.set(0.7 * Math.sin(u * 5), 0.5 * Math.sin(u * 4 + i) * Math.min(1, u * 1.5), 1.4 * u * (i % 2 ? 1 : -1)); if (s.position.y < 0.05) s.position.y = 0.05; }
    });
    const c = o.cross ?? 0; cross.visible = c > 0; const h0 = home(0); cross.position.set(h0.x - 0.275, h0.y + 0.12, h0.z + 0.03); cross.scale.setScalar(Math.max(0.01, c));
  };
}

// ================================================================ inside the stomach
export const EXIT = STOM.clone().add(V(3.9, 1.5, -2.6));
export function buildStomach(root: P3) {
  const g = new THREE.Group(); g.position.copy(STOM); root.add(g);
  // the wall: an open half shell with folds, and its inked wrinkles
  const tex = canvasTexture(1024, 1024, (c) => { c.fillStyle = '#e8798c'; c.fillRect(0, 0, 1024, 1024); const q = rng(3); for (let j = 0; j < 19; j++) { const y0 = j * 56 + 20; for (const [col, w, dy] of [['#f39cab', 22, -13], ['#8e2f4c', 6, 0], ['#d05f78', 15, 13]] as [string, number, number][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = -20; x <= 1044; x += 12) { const y = y0 + dy + 15 * Math.sin((x / 1024) * Math.PI * 6 + j * 1.7) + 7 * Math.sin((x / 1024) * Math.PI * 14 + j); if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } } for (let i = 0; i < 240; i++) { c.fillStyle = i % 2 ? '#f7b0bc' : '#c9566f'; c.beginPath(); c.ellipse(q() * 1024, q() * 1024, 5 + q() * 7, 3 + q() * 4, 0, 0, 7); c.fill(); } }, [2, 1]);
  const sg = new THREE.SphereGeometry(1, 110, 70, Math.PI, Math.PI), sp = sg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), k = 1 - 0.045 * Math.abs(Math.sin(y * 11 + 1.4 * Math.sin(x * 4))) ** 1.5; sp.setXYZ(i, x * 7.6 * k, y * 5.4 * k, -Math.abs(z) * 5.4 * k); }
  sg.computeVertexNormals();
  const wm = mapped(tex, 0.45); wm.side = THREE.DoubleSide;
  const wall = mesh(sg, wm, g, 0, 2.7, 0, false);
  // the acid: a lime pool with rolling bubbles
  const pt = canvasTexture(1024, 1024, (c) => { c.fillStyle = '#c9dc4a'; c.fillRect(0, 0, 1024, 1024); const q = rng(8); for (let i = 0; i < 90; i++) { const x = q() * 1024, y = q() * 1024, R = 14 + q() * 44; c.strokeStyle = i % 3 ? '#e6f08a' : '#94ae2c'; c.lineWidth = 7; c.beginPath(); c.ellipse(x, y, R * 1.6, R * 0.7, 0, q() * 6, q() * 6 + 4); c.stroke(); } }, [3, 3]);
  const pool = mesh(new THREE.PlaneGeometry(26, 16, 60, 40), mapped(pt, 0.5), g, 0, 0.35, 3, false); pool.rotation.x = -Math.PI / 2; const pp = pool.geometry.attributes.position as THREE.BufferAttribute;
  const bub: THREE.Mesh[] = []; for (let i = 0; i < 46; i++) bub.push(mesh(ball(0.09 + 0.08 * ((i * 7) % 5) / 4, 14), new THREE.MeshStandardMaterial({ color: i % 2 ? '#e4f07a' : '#d2e45a', roughness: 0.15 }), g, 0, 0, 0, false));
  // the gullet above, dripping; glands on the wall that squirt acid
  mesh(new THREE.TorusGeometry(0.95, 0.42, 18, 40), flat('#f39cab', 0.45), g, -0.5, 7.0, -2.2, false).rotation.x = Math.PI / 2.4; mesh(new THREE.CircleGeometry(0.9, 32), basic('#5a1830'), g, -0.5, 7.02, -2.25, false).rotation.x = Math.PI / 2.4;
  const glands: THREE.Vector3[] = []; for (const [x, y, z] of [[-2.0, 3.9, -3.7], [-0.9, 4.8, -4.3], [0.7, 4.4, -4.5], [1.9, 3.7, -4.0], [-2.7, 2.6, -3.7], [2.7, 2.5, -3.9]]) { const p = mesh(new THREE.TorusGeometry(0.26, 0.13, 12, 26), flat('#f7aebb', 0.4), g, x, y, z, false); p.lookAt(STOM.x + x * 0.2, 2, STOM.z + 5); mesh(new THREE.CircleGeometry(0.2, 20), basic('#7a2440'), p, 0, 0, 0.01, false); glands.push(V(x, y, z)); }
  const jets: THREE.Mesh[] = []; for (let i = 0; i < 60; i++) { const d = mesh(ball(0.085, 10), new THREE.MeshStandardMaterial({ color: '#d8ea58', roughness: 0.15 }), g, 0, 0, 0, false); d.scale.set(1, 1.5, 1); jets.push(d); }
  // leftovers afloat: peas, corn, a noodle, a carrot coin, a chip; each one is swept in the end
  const food: { o: THREE.Object3D; x: number; z: number; s: number }[] = []; const fd = (o: THREE.Object3D, x: number, z: number, s = 1) => { g.add(o); food.push({ o, x, z, s }); };
  const one = (geo: THREE.BufferGeometry, col: string) => { const m = new THREE.Mesh(geo, flat(col, 0.5)); m.castShadow = m.receiveShadow = true; return m; };
  for (const [x, z] of [[-1.7, -1.0], [-1.45, -1.25], [1.5, 0.6], [2.3, -1.6], [-0.9, 2.9]]) fd(one(ball(0.14, 18), '#7cbf5c'), x, z);
  for (const [x, z] of [[1.75, -0.9], [-2.2, 0.5], [0.3, -2.3], [-0.9, 1.7], [1.0, 2.6]]) { const c = one(ball(0.15, 14), '#f7cf4a'); c.scale.set(0.9, 1.15, 0.6); fd(c, x, z); }
  for (const [x, z] of [[-1.0, -2.2], [2.0, 1.5]]) { const c = one(cyl(0.3, 0.3, 0.1, 24), '#f28a3c'); mesh(cyl(0.17, 0.17, 0.11, 20), flat('#f8ab62'), c, 0, 0.005, 0, false); c.rotation.z = 0.2; fd(c, x, z); }
  { const pts = Array.from({ length: 12 }, (_, i) => V(-0.7 + i * 0.13, 0.04 * Math.sin(i * 2), 0.16 * Math.sin(i * 1.3))); fd(one(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 50, 0.05, 8), '#fbe6b0'), 0.9, -1.5); }
  // the odd things people swallow: a coin, a key, a button, a fish bone, a paper boat, half a biscuit
  const oddity = (w: number, h: number, x: number, z: number, d: Draw) => { const o = new THREE.Group(); const p = pic(w, h, 256, d, o, 0, h * 0.32, 0, 0.12); p.castShadow = true; fd(o, x, z); return o; };
  const flats = [
    oddity(0.42, 0.42, -2.3, -2.2, (c, W) => { c.fillStyle = '#f5c84a'; c.strokeStyle = PAL.ink; c.lineWidth = 15; c.beginPath(); c.arc(W / 2, W / 2, W * 0.42, 0, 7); c.fill(); c.stroke(); c.lineWidth = 7; c.beginPath(); c.arc(W / 2, W / 2, W * 0.32, 0, 7); c.stroke(); text(c, '1', W / 2, W * 0.54, W * 0.42, '#8a5a20'); }),
    oddity(0.62, 0.34, 1.35, -2.7, (c, W, H) => { c.strokeStyle = PAL.ink; c.lineCap = 'round'; for (const [k, lw] of [[PAL.ink, 40], ['#c9d0e0', 18]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = lw; c.beginPath(); c.arc(W * 0.2, H / 2, W * 0.12, 0, 7); c.moveTo(W * 0.33, H / 2); c.lineTo(W * 0.92, H / 2); c.moveTo(W * 0.78, H / 2); c.lineTo(W * 0.78, H * 0.82); c.moveTo(W * 0.9, H / 2); c.lineTo(W * 0.9, H * 0.76); c.stroke(); } }),
    oddity(0.36, 0.36, -1.3, 0.55, (c, W) => { c.fillStyle = '#6fb4e4'; c.strokeStyle = PAL.ink; c.lineWidth = 17; c.beginPath(); c.arc(W / 2, W / 2, W * 0.42, 0, 7); c.fill(); c.stroke(); c.fillStyle = PAL.ink; for (const [x, y] of [[0.4, 0.4], [0.6, 0.4], [0.4, 0.6], [0.6, 0.6]]) { c.beginPath(); c.arc(W * x, W * y, W * 0.055, 0, 7); c.fill(); } }),
    oddity(0.8, 0.4, -0.55, -2.9, (c, W, H) => { c.lineCap = c.lineJoin = 'round'; for (const [k, lw] of [[PAL.ink, 30], ['#fffaf0', 12]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = lw; c.beginPath(); c.moveTo(W * 0.28, H / 2); c.lineTo(W * 0.84, H / 2); for (let i = 0; i < 4; i++) { c.moveTo(W * (0.38 + i * 0.12), H * (0.22 + 0.04 * i)); c.lineTo(W * (0.38 + i * 0.12), H * (0.78 - 0.04 * i)); } c.moveTo(W * 0.95, H * 0.22); c.lineTo(W * 0.84, H / 2); c.lineTo(W * 0.95, H * 0.78); c.stroke(); } c.fillStyle = '#fffaf0'; c.strokeStyle = PAL.ink; c.lineWidth = 11; c.beginPath(); c.moveTo(W * 0.3, H * 0.16); c.quadraticCurveTo(W * 0.02, H * 0.3, W * 0.03, H * 0.55); c.lineTo(W * 0.3, H * 0.84); c.closePath(); c.fill(); c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.arc(W * 0.19, H * 0.42, 9, 0, 7); c.fill(); }),
    oddity(0.8, 0.56, -1.95, -1.5, (c, W, H) => { c.fillStyle = '#ffffff'; c.strokeStyle = PAL.ink; c.lineWidth = 11; c.lineJoin = 'round'; c.beginPath(); c.moveTo(W * 0.5, H * 0.08); c.lineTo(W * 0.72, H * 0.58); c.lineTo(W * 0.28, H * 0.58); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(W * 0.04, H * 0.5); c.lineTo(W * 0.96, H * 0.5); c.lineTo(W * 0.76, H * 0.92); c.lineTo(W * 0.24, H * 0.92); c.closePath(); c.fillStyle = '#e8f0fa'; c.fill(); c.stroke(); }),
    oddity(0.5, 0.42, 1.5, 1.7, (c, W, H) => { c.fillStyle = '#d8a45c'; c.strokeStyle = PAL.ink; c.lineWidth = 13; c.beginPath(); c.arc(W / 2, H * 0.5, H * 0.42, 0.3, 5.2); c.lineTo(W * 0.56, H * 0.5); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#5a3424'; for (const [x, y] of [[0.36, 0.34], [0.3, 0.6], [0.5, 0.74], [0.46, 0.5]]) { c.beginPath(); c.arc(W * x, H * y, 13, 0, 7); c.fill(); } }),
  ];
  // the spanner that gets eaten away: two drawings, whole and bitten
  const spanner = [0, 1, 2].map((n) => pic(2.2, 0.8, 768, (c, W, H) => { c.lineWidth = 16; c.strokeStyle = PAL.ink; c.lineJoin = 'round'; c.beginPath(); const m = H / 2; c.moveTo(W * 0.2, m - H * 0.13); c.lineTo(W * 0.76, m - H * 0.13); c.quadraticCurveTo(W * 0.82, m - H * 0.42, W * 0.95, m - H * 0.32); c.lineTo(W * 0.87, m - H * 0.1); c.lineTo(W * 0.87, m + H * 0.1); c.lineTo(W * 0.95, m + H * 0.32); c.quadraticCurveTo(W * 0.82, m + H * 0.42, W * 0.76, m + H * 0.13); c.lineTo(W * 0.2, m + H * 0.13); c.arc(W * 0.14, m, H * 0.29, 0.5, Math.PI * 2 - 0.5); c.closePath(); c.fillStyle = '#b9c4d8'; c.fill(); c.stroke(); c.fillStyle = '#e4ebf6'; c.fillRect(W * 0.26, m - H * 0.07, W * 0.46, H * 0.05); text(c, 'STEEL', W * 0.5, m + H * 0.04, H * 0.17, PAL.ink); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(W * 0.14, m, H * 0.12, 0, 7); c.fill(); const q = rng(4); if (n) for (let i = 0; i < (n === 1 ? 9 : 17); i++) { const top = i % 2; c.beginPath(); c.arc(W * (0.05 + ((i * 0.618) % 1) * 0.9), m + (top ? -1 : 1) * H * (0.31 - 0.14 * q() * (n - 0.5)), H * (0.08 + 0.09 * q()), 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; }, g, 0, 0, 0, 0.12));
  // the way out: a ring of muscle with a neon EXIT
  const E = EXIT.clone().sub(STOM), ex = new THREE.Group(); ex.position.copy(E); ex.rotation.y = -0.85; g.add(ex);
  const ring = mesh(new THREE.TorusGeometry(0.95, 0.42, 20, 44), flat('#f7a3b4', 0.4), ex, 0, 0, 0); mesh(new THREE.CircleGeometry(0.95, 36), basic('#4a1430'), ex, 0, 0, -0.05, false); const exs = neon(ex, 'EXIT', 1.5, 0.62, 0, 1.95, 0.1, '#9ff0b0');
  // the gum at home: armchair, lamp, a rug on a raft of cracker, a picture, a telly
  const nest = new THREE.Group(); g.add(nest);
  { const cr = canvasTexture(256, 256, (c) => { c.fillStyle = '#e8b870'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#b8824a'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(32 + (i % 4) * 64, 32 + Math.floor(i / 4) * 64, 8, 0, 7); c.fill(); } }); mesh(new THREE.BoxGeometry(3.3, 0.16, 2.3), mapped(cr), nest, 0, 0, 0); for (let i = 0; i < 12; i++) mesh(cyl(0.14, 0.14, 0.17, 12), flat('#d8a45c'), nest, -1.65 + i * 0.3, 0, 1.15, false);
    const am = flat('#6f7fd0'); mesh(box(1.5, 0.42, 0.95, 0.16), am, nest, -0.1, 0.36, -0.2); mesh(box(1.5, 1.35, 0.34, 0.17), am, nest, -0.1, 0.9, -0.66); for (const s of [-1, 1]) mesh(box(0.32, 0.72, 1.0, 0.15), flat('#8290dc'), nest, -0.1 + s * 0.8, 0.52, -0.2);
    mesh(cyl(0.18, 0.22, 0.05), flat('#5a4a5c'), nest, -1.32, 0.11, -0.7); mesh(cyl(0.025, 0.025, 1.75, 8), flat('#5a4a5c'), nest, -1.32, 0.95, -0.7); mesh(cyl(0.17, 0.32, 0.38, 26), new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffbe6a', emissiveIntensity: 0.9 }), nest, -1.32, 1.98, -0.7, false); halo('#ffcf86', 2.2, nest, V(-1.32, 1.95, -0.4), 0.5);
    mesh(box(0.52, 0.5, 0.42), flat('#b87a52'), nest, 1.22, 0.33, -0.35); mesh(box(0.66, 0.5, 0.4, 0.08), flat('#e0564c'), nest, 1.22, 0.83, -0.35); pic(0.5, 0.36, 192, (c, W, H) => { rr(c, 4, 4, W - 8, H - 8, 34); c.fillStyle = '#cfe8f4'; c.fill(); c.lineWidth = 8; c.strokeStyle = PAL.ink; c.stroke(); c.fillStyle = PAL.gum; c.beginPath(); c.arc(W * 0.35, H * 0.62, 26, 0, 7); c.arc(W * 0.66, H * 0.62, 26, 0, 7); c.fill(); }, nest, 1.22, 0.84, -0.13, 0.5); for (const s of [-1, 1]) mesh(cyl(0.012, 0.012, 0.5, 6), flat(PAL.ink), nest, 1.22 + s * 0.12, 1.3, -0.35).rotation.z = -s * 0.4;
    mesh(cyl(0.13, 0.1, 0.22), flat(PAL.coral), nest, -0.95, 0.2, 0.75); for (let i = 0; i < 4; i++) { const l = mesh(ball(0.09, 8), flat('#74bd8c'), nest, -0.95 + 0.09 * (i - 1.5), 0.44 + 0.05 * (i % 2), 0.75); l.scale.set(0.6, 1.9, 0.5); l.rotation.z = -(i - 1.5) * 0.4; }
  }
  const pict = pic(1.15, 0.85, 384, (c, W, H) => { c.fillStyle = '#c98f3c'; c.fillRect(0, 0, W, H); c.fillStyle = PAL.cream; c.fillRect(28, 28, W - 56, H - 56); c.lineWidth = 11; c.strokeStyle = PAL.ink; c.strokeRect(6, 6, W - 12, H - 12); text(c, 'HOME', W / 2, H * 0.36, H * 0.25, '#c9466a'); text(c, 'SWEET HOME', W / 2, H * 0.64, H * 0.2, '#c9466a', W * 0.72); }, g, 0.55, 4.0, -3.6, 0.3);
  // the wave: a fat ring of wall that squeezes along, and the broom
  const wave = new THREE.Group(); g.add(wave); for (const [x, R, th] of [[-1.3, 4.7, 1.5], [0, 4.1, 1.7]]) { const w = mesh(new THREE.TorusGeometry(R, th, 24, 60, Math.PI).rotateZ(-Math.PI / 2), (() => { const m = mapped(tex, 0.45); return m; })(), wave, x, 2.7, -0.4, false); w.rotation.y = Math.PI / 2; w.scale.set(0.82, 1, 1); }
  const broom = new THREE.Group(); g.add(broom); broom.rotation.order = 'ZYX'; mesh(cyl(0.035, 0.035, 1.15, 10), flat('#c98f6c'), broom, 0, 0.58, 0); mesh(box(0.34, 0.16, 1.5, 0.05), flat('#5f7fc0'), broom, 0, 0.02, 0); for (let i = 0; i < 15; i++) mesh(box(0.3, 0.3, 0.075, 0.02), flat(i % 2 ? '#f5dc8a' : '#ecc868'), broom, 0, -0.18, -0.68 + i * 0.097);
  const clock = clockAt(g, -1.05, 5.0, -3.3, 0.72, '#f5c84a'); clockParts.push(g.children[g.children.length - 1]);
  const lt = lampAt(g, '#ffe0c0', 4, 14, 1.4); lt.position.set(-0.5, 5.4, 1.5); const glow = lampAt(g, '#d8f060', 0.8, 8, 1.6); glow.position.set(0, 1.9, 1.9);
  const rubber = new THREE.Group(); g.add(rubber); { const y = flat('#f7cf3c', 0.35); rubber.scale.setScalar(1.15); mesh(ball(0.3, 24), y, rubber, 0, 0.12, 0).scale.set(1.3, 0.8, 1); mesh(ball(0.2, 20), y, rubber, 0.24, 0.42, 0); mesh(new THREE.ConeGeometry(0.075, 0.18, 12), flat('#f28a3c'), rubber, 0.47, 0.4, 0).rotation.z = -Math.PI / 2; for (const e of [-1, 1]) mesh(ball(0.036, 8), basic(PAL.ink), rubber, 0.31, 0.47, e * 0.17, false); mesh(new THREE.ConeGeometry(0.12, 0.24, 10), y, rubber, -0.4, 0.26, 0).rotation.z = 0.8; }
  const umb = new THREE.Group(); g.add(umb); mesh(new THREE.SphereGeometry(0.78, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: '#5f8fd8', side: THREE.DoubleSide, roughness: 0.5 }), umb, 0, 0.35, 0).scale.y = 0.75; mesh(cyl(0.02, 0.02, 1.0, 8), basic(PAL.ink), umb, 0, 0.45, 0, false); mesh(ball(0.05, 8), flat('#f5dc8a'), umb, 0, 0.96, 0);
  return (o: { t: number; level?: number; jets?: number; target?: THREE.Vector3; spanner?: { pos: THREE.Vector3; k: number; rz: number } | null; nest?: THREE.Vector3 | null; nestK?: number; pict?: number; waveX?: number | null; broom?: { pos: THREE.Vector3; rz: number } | null; clock?: number | null; clockIn?: number; sweep?: number | null; duck?: THREE.Vector3 | null; duckLeft?: boolean; umbrella?: THREE.Vector3 | null; food?: boolean }) => {
    const t = o.t, lv = o.level ?? 0.35;
    pool.position.y = lv; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); pp.setZ(i, 0.07 * Math.sin(x * 1.3 + t * 2.2) + 0.05 * Math.sin(y * 1.9 - t * 1.7)); } pp.needsUpdate = true;
    glow.intensity = 0.8 * clamp01(lv / 0.35);
    wall.scale.set(1 + 0.012 * Math.sin(t * 1.6), 1 + 0.018 * Math.sin(t * 1.6 + 1), 1);
    bub.forEach((b, i) => { const u = (t * (0.5 + 0.13 * (i % 5)) + i * 0.317) % 1; b.visible = lv > 0.1; b.position.set(-3.6 + ((i * 1.37) % 7.2), lv - 0.1 + 0.22 * u, -3.3 + ((i * 0.93) % 7)); b.scale.setScalar(u > 0.93 ? 0.01 : 0.5 + 0.9 * u); });
    const jk = o.jets ?? 0, tg = (o.target ?? STOM).clone().sub(STOM);
    jets.forEach((d, i) => { const gl = glands[i % 6], u = (t * 1.5 + (Math.floor(i / 6) / 10) + (i % 6) * 0.13) % 1; d.visible = jk > 0.02 && Math.floor(i / 6) / 10 < jk; d.position.lerpVectors(gl, tg, u); d.position.y += 1.4 * Math.sin(Math.PI * u) * 0.55 - 0.3 * u; d.rotation.z = lerp(0.4, 2.4, u) * (gl.x > tg.x ? 1 : -1); });
    food.forEach((f, i) => { f.o.visible = o.food !== false; let x = f.x; if (o.sweep !== undefined && o.sweep !== null) x = Math.max(x, o.sweep + 0.15 + 0.12 * (i % 4)); const past = x - 3.2; f.o.position.set(Math.min(x, 4.4), lv + 0.06 + 0.05 * Math.sin(t * 2 + i) + Math.max(0, past) * 0.9, f.z - Math.max(0, past) * 1.2); if (past > 1.0) f.o.visible = false; f.o.rotation.y = i + 0.4 * t + (o.sweep ? x * 1.5 : 0); if (flats.includes(f.o as THREE.Group)) f.o.rotation.set(0, 0, 0.22 * Math.sin(t * 1.7 + i) - (o.sweep && past > -3 ? x : 0)); });
    spanner.forEach((s, i) => { s.visible = !!o.spanner && (o.spanner.k < 0.34 ? 0 : o.spanner.k < 0.68 ? 1 : 2) === i; if (o.spanner) { s.position.copy(o.spanner.pos).sub(STOM); s.rotation.z = o.spanner.rz; } });
    nest.visible = !!o.nest && (o.nestK ?? 1) > 0.03; pict.visible = !!o.nest; pict.position.y = 4.0 + 2.6 * (1 - (o.pict ?? 1)); if (o.nest) { nest.position.copy(o.nest).sub(STOM); nest.rotation.z = 0.02 * Math.sin(t * 1.7) - 0.5 * (1 - (o.nestK ?? 1)); nest.scale.setScalar(Math.max(0.01, o.nestK ?? 1)); }
    wave.visible = o.waveX !== undefined && o.waveX !== null; if (wave.visible) wave.position.x = o.waveX!;
    broom.visible = !!o.broom; if (o.broom) { broom.position.copy(o.broom.pos).sub(STOM); broom.rotation.set(0, 0.95, o.broom.rz); }
    clockG(clock, o.clock); ring.scale.setScalar(1 + 0.05 * Math.sin(t * 3)); exs(Math.sin(t * 17) > -0.94 ? 1 : 0.2);
    rubber.visible = !!o.duck; if (o.duck) { rubber.position.copy(o.duck).sub(STOM); rubber.rotation.set(0, o.duckLeft ? Math.PI : 0, 0.1 * Math.sin(t * 2.4)); }
    umb.visible = !!o.umbrella; if (o.umbrella) { umb.position.copy(o.umbrella).sub(STOM); umb.scale.setScalar(1.25); umb.rotation.z = 0.5 + 0.06 * Math.sin(t * 3); }
    clockParts.forEach((p) => { p.visible = o.clock !== undefined && o.clock !== null; p.position.y = 5.0 + 3.4 * (1 - (o.clockIn ?? 1)); });
  };
  function clockG(f: (h: number) => void, h?: number | null) { if (h !== undefined && h !== null) f(h); }
}
/** the stomach's clock group, found after building (hidden unless a shot sets the hour) */
export const clockParts: THREE.Object3D[] = [];

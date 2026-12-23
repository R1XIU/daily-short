// The gum film's places, second half: the big body chart, the small intestine, the zoo, the bathroom, the Stone Age
// birch wood, the laboratory, the clinic.
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, easeOutBack, lerp, rng } from '../../engine/util';
import { halo } from './sky';
import { lampAt, ball, basic, boards, box, clockAt, curtain, cyl, Draw, flat, mapped, mesh, P3, PAL, pic, room, rr, text, V, wallpaper, windowAt } from './setkit';
import { CANDY, poster } from './placesA';

export const CHART = V(1800, 0, 0);
export const TUBE = V(2200, 0, 0);
export const ZOO = V(2600, 0, 0);
export const BATH = V(3000, 0, 0);
export const STONE = V(3400, 0, 0);
export const LAB = V(3800, 0, 0);
export const CLINIC = V(4200, 0, 0);

// ================================================================ the body chart in a lecture hall
const CW = 4.4, CH = 7.4, CPX = 1200, CPY = Math.round((1200 * CH) / CW);
/** the way through him, in chart pixels: mouth, gullet, stomach, the small intestine's loops, the wide one, out */
const WAY: [number, number][] = [[600, 500], [600, 640], [598, 800], [610, 900], [700, 985], [735, 1070], [660, 1130], [540, 1110], [470, 1150], [430, 1230], [560, 1262], [760, 1258], [790, 1312], [700, 1345], [500, 1340], [430, 1390], [520, 1428], [740, 1424], [780, 1480], [690, 1510], [540, 1506], [600, 1580], [600, 1700], [600, 1800]];
const way = new THREE.CatmullRomCurve3(WAY.map(([x, y]) => V(x, y, 0)), false, 'centripetal');
export const chartAt = (u: number, z = 0.16) => { const p = way.getPointAt(clamp01(u)); return CHART.clone().add(V((p.x / CPX - 0.5) * CW, 0.75 + (1 - p.y / CPY) * CH, z)); };
export function buildChart(root: P3) {
  const g = room(CHART, 9, 9.6, 1.2, wallpaper('#4a5a9c', '#5a6cb4', 'damask', [7, 7.4]), boards('#a86f58', '#99634e', [3, 4]), '#e8c98a', root);
  mesh(box(CW + 0.34, CH + 0.34, 0.12, 0.05), flat('#a8744f'), g, 0, 0.75 + CH / 2, -0.12);
  pic(CW, CH, CPX, (c, W, H) => {
    c.fillStyle = '#f6e7c8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ecd6ac'; c.lineWidth = 3; for (let k = 0; k < H; k += 75) { c.beginPath(); c.moveTo(0, k); c.lineTo(W, k); c.moveTo(k, 0); c.lineTo(k, H); c.stroke(); }
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = PAL.ink;
    // the body: Otto's own shape, cut open
    c.lineWidth = 46; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(600 + s * 270, 800); c.quadraticCurveTo(600 + s * 430, 1080, 600 + s * 395, 1400); c.stroke(); c.beginPath(); c.moveTo(600 + s * 120, 1660); c.lineTo(600 + s * 130, H + 30); c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.arc(600 + s * 395, 1410, 44, 0, 7); c.fill(); }
    c.beginPath(); c.roundRect(300, 690, 600, 990, 130); c.fillStyle = '#9fd8c4'; c.fill(); c.lineWidth = 30; c.stroke(); c.beginPath(); c.roundRect(346, 740, 508, 890, 100); c.fillStyle = '#ffd6cc'; c.fill(); c.lineWidth = 12; c.stroke();
    c.beginPath(); c.arc(600, 400, 300, 0, 7); c.fillStyle = '#fffdf8'; c.fill(); c.lineWidth = 30; c.stroke();
    c.save(); c.beginPath(); c.arc(600, 400, 285, 0, 7); c.clip(); c.fillStyle = '#8a6248'; c.beginPath(); c.ellipse(885, 380, 60, 120, 0.1, 0, 7); c.fill(); c.lineWidth = 12; c.stroke(); c.restore();
    for (const s of [-1, 1]) { c.beginPath(); c.arc(600 + s * 105, 350, 78, 0, 7); c.lineWidth = 17; c.strokeStyle = '#e8a45a'; c.stroke(); c.strokeStyle = PAL.ink; c.fillStyle = PAL.ink; c.beginPath(); c.ellipse(600 + s * 98, 366, 20, 30, 0, 0, 7); c.fill(); c.lineWidth = 16; c.beginPath(); c.moveTo(600 + s * 58, 236); c.lineTo(600 + s * 150, 216 + 6); c.stroke(); }
    c.fillStyle = '#8a6248'; c.beginPath(); c.moveTo(600, 452); c.bezierCurveTo(540, 408, 470, 440, 440, 480); c.bezierCurveTo(500, 500, 560, 494, 600, 470); c.bezierCurveTo(640, 494, 700, 500, 760, 480); c.bezierCurveTo(730, 440, 660, 408, 600, 452); c.fill(); c.lineWidth = 9; c.stroke();
    // lungs and ribs behind
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(600 + s * 140, 880, 86, 118, s * 0.12, 0, 7); c.fillStyle = '#c9b2e8'; c.fill(); c.lineWidth = 9; c.stroke(); c.lineWidth = 7; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(600 + s * 70, 810 + k * 44); c.quadraticCurveTo(600 + s * 140, 796 + k * 44, 600 + s * 206, 830 + k * 44); c.stroke(); } }
    // the gullet and the stomach, then the tubes
    const run = (col: string, w: number, a: number, b: number) => { const pts = way.getPoints(500).slice(Math.floor(a * 500), Math.floor(b * 500)); for (const [k, lw] of [[PAL.ink, w + 20], [col, w]] as [string, number][]) { c.strokeStyle = k; c.lineWidth = lw; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); } c.strokeStyle = PAL.ink; };
    run('#d99ab0', 104, 0.85, 1); run('#f3909f', 44, 0, 0.18); run('#f7a9b4', 50, 0.3, 0.9);
    c.beginPath(); c.moveTo(560, 905); c.bezierCurveTo(660, 850, 850, 880, 838, 1040); c.bezierCurveTo(826, 1170, 640, 1190, 505, 1150); c.bezierCurveTo(500, 1110, 530, 1080, 580, 1086); c.bezierCurveTo(660, 1090, 600, 960, 560, 905); c.fillStyle = '#ef7a8c'; c.fill(); c.lineWidth = 14; c.stroke(); c.beginPath(); c.moveTo(575, 1130); c.bezierCurveTo(700, 1150, 800, 1110, 812, 1030); c.quadraticCurveTo(740, 1010, 690, 1040); c.quadraticCurveTo(650, 1100, 575, 1130); c.fillStyle = '#d8ea58'; c.fill(); c.lineWidth = 7; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 8; const hl = way.getPoints(500).slice(225, 440); c.beginPath(); hl.forEach((p, i) => (i ? c.lineTo(p.x - 6, p.y - 13) : c.moveTo(p.x - 6, p.y - 13))); c.stroke();
    // doodles round the edge
    const st = (x: number, y: number, k: number, col: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? k * 0.45 : k; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fill(); c.lineWidth = 7; c.stroke(); };
    c.strokeStyle = PAL.ink; st(130, 190, 60, '#f5c84a'); st(1070, 170, 50, '#ef7a6a'); st(1080, 1720, 56, '#7cc8a4'); st(120, 1700, 52, '#a78be0');
    for (const [x, y, k] of [[120, 620, '#6fb4e4'], [1085, 640, '#f58fb4'], [105, 1120, '#f5c84a'], [1095, 1130, '#7cc8a4']] as [number, number, string][]) { c.beginPath(); c.arc(x, y, 34, 0, 7); c.fillStyle = k; c.fill(); c.lineWidth = 8; c.stroke(); }
  }, g, 0, 0.75 + CH / 2, 0, 0.1);
  for (const s of [-1, 1]) curtain(g, s * 3.6, 0.1, 9.2, -0.85, 1.2, '#b84a62');
  mesh(box(0.8, 0.95, 0.7), flat('#c98f6c'), g, -1.55, 0.47, 1.5); mesh(box(0.92, 0.1, 0.8), flat('#a8744f'), g, -1.55, 0.95, 1.5);
  mesh(box(5.4, 0.14, 0.5), flat('#a8744f'), g, 0, 0.62, 0.05); for (let i = 0; i < 7; i++) mesh(cyl(0.035, 0.035, 0.24, 8), flat(CANDY[i % 6]), g, -2.0 + i * 0.16 + (i > 3 ? 2.6 : 0), 0.73, 0.18).rotation.z = Math.PI / 2;
  // a skeleton's friend on the left, a pile of books on the right, the heads of a class in front
  for (let i = 0; i < 6; i++) mesh(box(0.62, 0.13, 0.42, 0.02), flat(CANDY[(i * 2 + 1) % 6]), g, 2.3 + 0.03 * (i % 2), 0.07 + i * 0.13, 1.0).rotation.y = 0.18 * i;
  const heads = Array.from({ length: 5 }, (_, i) => { const h = new THREE.Group(); g.add(h); h.position.set(-2.3 + i * 1.15, 0.0, 3.1 + 0.2 * (i % 2)); const hair = flat(['#5a3a2a', '#e8b050', '#b8552e', '#3a3048', '#8a6248'][i]); mesh(ball(0.34, 24), hair, h, 0, 0.28, 0); if (i % 2) for (const s of [-1, 1]) mesh(ball(0.14, 12), hair, h, s * 0.33, 0.4, 0); else mesh(new THREE.ConeGeometry(0.1, 0.24, 8), hair, h, 0.05, 0.68, 0); return h; });
  const dots = Array.from({ length: 30 }, () => mesh(ball(0.055, 10), basic('#ff5f9a'), g, 0, 0, 0, false));
  return (o: { t: number; u: number }) => {
    dots.forEach((d, i) => { const v = (i / 30) * 0.985; d.visible = v < o.u - 0.02; d.position.copy(chartAt(v, 0.1)).sub(CHART); });
    heads.forEach((h, i) => { h.position.y = 0.04 * Math.abs(Math.sin(o.t * 2 + i * 1.3)); h.rotation.z = 0.06 * Math.sin(o.t * 1.4 + i * 2); });
  };
}

// ================================================================ the small intestine
const TL = 90;
export const tubePath = (d: number) => TUBE.clone().add(V(1.5 * Math.sin(d * 0.16), 1.0 * Math.sin(d * 0.11 + 1), -d));
export function buildTube(root: P3) {
  const R = 1.75, r = rng(7);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 61 }, (_, i) => tubePath((i / 60) * TL)));
  const tex = canvasTexture(512, 512, (c) => { c.fillStyle = '#f08d9c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) { c.fillStyle = '#d9687e'; c.fillRect(i * 128, 0, 22, 512); c.fillStyle = '#f9b3bc'; c.fillRect(i * 128 + 60, 0, 26, 512); } c.strokeStyle = '#8e2f4c'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); for (let y = 0; y <= 512; y += 16) c.lineTo(i * 128 + 11 + 7 * Math.sin((y / 512) * Math.PI * 6 + i), y); c.stroke(); } }, [36, 1]);
  mesh(new THREE.TubeGeometry(curve, 300, R, 40), (() => { const m = mapped(tex, 0.4); m.side = THREE.BackSide; return m; })(), root, 0, 0, 0, false);
  // villi: soft fingers all over the wall
  const n = 2600, vil = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), new THREE.MeshStandardMaterial({ roughness: 0.45 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), up = V(0, 1, 0);
  const vs = Array.from({ length: n }, (_, i) => ({ d: (i / n) * TL, a: i * 2.39996, k: 0.75 + 0.6 * r() }));
  vs.forEach((v, i) => { const p = tubePath(v.d), dir = V(Math.cos(v.a), Math.sin(v.a), 0); q.setFromUnitVectors(up, dir.clone().negate()); m.compose(p.addScaledVector(dir, R - 0.16 * v.k), q, V(1, v.k, 1)); vil.setMatrixAt(i, m); vil.setColorAt(i, col.set(['#ff9fb0', '#f27f94', '#ffb7a8', '#f6a0c0'][i % 4])); });
  vil.frustumCulled = false; vil.receiveShadow = true; root.add(vil);
  // day signs hung from the ceiling, like a motorway's; a "NO GUM" joke at the start
  const signs = [['DAY 1', 30], ['DAY 2', 36], ['DAY 3', 42.5]].map(([s, d]) => { const h = new THREE.Group(); h.position.copy(tubePath(d as number)).add(V(0, 0.55, 0)); root.add(h); h.scale.setScalar(0.85); pic(1.55, 0.6, 512, (c, W, H) => { rr(c, 8, 8, W - 16, H - 16, 34); c.fillStyle = '#2f8f6b'; c.fill(); c.lineWidth = 13; c.strokeStyle = PAL.ink; c.stroke(); rr(c, 24, 24, W - 48, H - 48, 24); c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.stroke(); text(c, s as string, W / 2, H * 0.55, H * 0.56, '#ffffff'); }, h, 0, 0, 0, 0.35); for (const x of [-0.55, 0.55]) mesh(cyl(0.02, 0.02, 0.7, 6), flat(PAL.ink), h, x, 0.6, -0.02, false); return h; });
  const pals = [['#7cbf5c', 0.2, 1], ['#f7cf4a', 0.2, 0.7], ['#7cbf5c', 0.17, 1], ['#f28a3c', 0.24, 0.35], ['#f7cf4a', 0.18, 0.7]].map(([k, R0, f]) => { const b = mesh(ball(R0 as number, 18), flat(k as string, 0.4), root); b.scale.y = f as number; return b; });
  const lt = lampAt(root, '#ffe6d8', 5, 12, 1.4), lt2 = lampAt(root, '#ff9a9a', 2.5, 12, 1.4);
  lt.position.copy(tubePath(6)); lt2.position.copy(tubePath(2)); // never left at the origin: that's the shop
  for (const s of signs) { const m = (s.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial; m.color.set('#000000'); m.emissiveIntensity = 0.62; }
  const beads = Array.from({ length: 34 }, (_, i) => mesh(ball(0.05 + 0.03 * (i % 3), 10), new THREE.MeshStandardMaterial({ color: i % 2 ? '#e8f0a0' : '#ffe0b8', roughness: 0.2 }), root, 0, 0, 0, false));
  return (o: { t: number; d: number; signs?: boolean; on: boolean }) => {
    pals.forEach((p, i) => { p.visible = o.on; const d = o.d + [-1.1, 1.6, 2.7, -0.5, 3.4][i], a = -Math.PI / 2 + [0.55, -0.6, 0.4, -0.75, 0.1][i] + 0.35 * Math.sin(o.t * 2.6 + i * 2); p.position.copy(tubePath(d)).add(V(Math.cos(a) * 1.0, Math.sin(a) * 1.0 + 0.12 * Math.abs(Math.sin(o.t * 6 + i)), 0)); p.rotation.set(-o.d * 2, 0, i); });
    // each sign swings up out of the lens as the camera comes under it
    signs.forEach((s, i) => { s.visible = o.on && o.signs === true; const ds = [30, 36, 42.5][i], near = clamp01((4.4 - (ds - (o.d - 3.1))) / 2.2); s.position.copy(tubePath(ds)).add(V(0, 0.55 + 2.0 * near * near, 0)); s.visible = s.visible && near < 0.98; });
    beads.forEach((b, i) => { b.visible = o.on; const d = o.d - 2 + ((i * 0.77 + o.t * 0.8) % 9); b.position.copy(tubePath(d)).add(V(1.22 * Math.sin(i * 2.4 + o.t), 1.22 * Math.cos(i * 2.4 + o.t), 0)); });
    lt.intensity = o.on ? 5 : 0; lt2.intensity = o.on ? 2.5 : 0; lt.position.copy(tubePath(o.d + 1.4)).add(V(0, 0.9, 0)); lt2.position.copy(tubePath(o.d - 4.5));
  };
}

// ================================================================ the zoo: six metres beside a giraffe
export function buildZoo(root: P3) {
  const g = new THREE.Group(); g.position.copy(ZOO); root.add(g); const r = rng(12);
  const gt = canvasTexture(1024, 1024, (c) => { const q = rng(2); c.fillStyle = '#b9d47a'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 1500; i++) { const x = q() * 1024, y = q() * 1024; c.strokeStyle = ['#94b858', '#d4e89a', '#a8c868'][i % 3]; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6 - q() * 12, y - 16 - q() * 14); c.stroke(); } for (let i = 0; i < 60; i++) { c.fillStyle = CANDY[i % 6]; c.beginPath(); c.arc(q() * 1024, q() * 1024, 9, 0, 7); c.fill(); } }, [6, 6]);
  mesh(new THREE.PlaneGeometry(60, 60), mapped(gt, 1), g, 0, 0, -10, false).rotation.x = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(60, 2.6), mapped(canvasTexture(256, 256, (c) => { c.fillStyle = '#f0d8a4'; c.fillRect(0, 0, 256, 256); const q = rng(3); for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#dcc088' : '#fbe8c0'; c.beginPath(); c.arc(q() * 256, q() * 256, 5, 0, 7); c.fill(); } }, [14, 1])), g, 0, 0.01, 2.3, false).rotation.x = -Math.PI / 2;
  const hills = [['#8fc08a', -34, 9, 0], ['#a6cf98', -26, 6, 3]] as [string, number, number, number][]; for (const [k, z, R, dx] of hills) for (let i = 0; i < 6; i++) { const h = mesh(ball(1, 26), flat(k), g, -22 + i * 9 + dx, -0.6, z, false); h.scale.set(8, R * 0.7, 3); }
  const tree = (x: number, z: number, h: number) => { mesh(cyl(0.12, 0.2, h, 9), flat('#9a6a4c'), g, x, h / 2, z).rotation.z = 0.06; for (let i = 0; i < 4; i++) { const l = mesh(ball(1, 16), flat(['#5fa868', '#78bc74'][i % 2]), g, x + (i - 1.5) * 0.8, h + 0.2 * (i % 2), z + 0.3 * (i % 2)); l.scale.set(1.0, 0.42, 0.8); } };
  tree(-4.2, -6, 4.2); tree(4.6, -7.5, 5.0); tree(-7.5, -11, 5.2); tree(1.4, -13, 4.4);
  for (let i = 0; i < 15; i++) { mesh(box(0.12, 1.05, 0.12, 0.03), flat('#c98f6c'), g, -7 + i, 0.52, -2.6); } for (const y of [0.42, 0.85]) mesh(box(14, 0.1, 0.07, 0.02), flat('#d8a47c'), g, 0, y, -2.52);
  // the giraffe, drawn; its head turns to look
  const gir = pic(3.1, 5.9, 1100, (c, W, H) => {
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = PAL.ink; const Y = '#f8d27a', B = '#c9813c';
    const leg = (x: number, d: number, k: string) => { c.beginPath(); c.moveTo(x - 38, H * 0.6); c.lineTo(x - 26 + d, H * 0.965); c.lineTo(x + 30 + d, H * 0.965); c.lineTo(x + 40, H * 0.6); c.closePath(); c.fillStyle = k; c.fill(); c.lineWidth = 17; c.stroke(); c.fillStyle = '#6a4a34'; c.fillRect(x - 28 + d, H * 0.95, 60, 34); c.strokeRect(x - 28 + d, H * 0.95, 60, 34); };
    leg(430, -10, '#e8bd62'); leg(800, 12, '#e8bd62');
    c.beginPath(); c.moveTo(900, H * 0.5); c.quadraticCurveTo(985, H * 0.55, 965, H * 0.66); c.lineWidth = 15; c.stroke(); c.fillStyle = '#6a4a34'; c.beginPath(); c.ellipse(965, H * 0.68, 24, 42, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(300, H * 0.155); c.bezierCurveTo(330, H * 0.3, 330, H * 0.42, 310, H * 0.56); c.bezierCurveTo(330, H * 0.66, 860, H * 0.68, 915, H * 0.57); c.bezierCurveTo(930, H * 0.46, 760, H * 0.45, 560, H * 0.44); c.bezierCurveTo(480, H * 0.36, 460, H * 0.24, 440, H * 0.12); c.closePath(); c.fillStyle = Y; c.fill(); c.save(); c.clip(); c.fillStyle = B; const q = rng(16); for (let j = 0; j < 22; j++) for (let i = 0; i < 9; i++) { const x = 270 + i * 82 + (j % 2) * 40, y = H * 0.17 + j * 48; c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28 + q(), d = 25 + q() * 9; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85); } c.closePath(); c.fill(); } c.restore(); c.lineWidth = 19; c.stroke();
    leg(350, 0, Y); leg(720, 0, Y);
    c.beginPath(); c.moveTo(445, H * 0.13); c.quadraticCurveTo(480, H * 0.26, 575, H * 0.42); c.lineWidth = 32; c.strokeStyle = '#8a5230'; c.stroke(); c.strokeStyle = PAL.ink;
    for (const x of [360, 430]) { c.lineWidth = 34; c.beginPath(); c.moveTo(x, 130); c.lineTo(x + 6, 48); c.stroke(); c.lineWidth = 16; c.strokeStyle = Y; c.stroke(); c.strokeStyle = PAL.ink; c.beginPath(); c.arc(x + 6, 42, 24, 0, 7); c.fillStyle = '#8a5230'; c.fill(); c.lineWidth = 11; c.stroke(); }
    c.beginPath(); c.ellipse(540, 180, 66, 30, -0.35, 0, 7); c.fillStyle = Y; c.fill(); c.lineWidth = 14; c.stroke();
    c.beginPath(); c.moveTo(470, 130); c.bezierCurveTo(400, 76, 300, 100, 270, 190); c.bezierCurveTo(200, 230, 120, 250, 110, 310); c.bezierCurveTo(110, 372, 220, 384, 300, 350); c.bezierCurveTo(400, 340, 500, 290, 470, 130); c.fillStyle = Y; c.fill(); c.lineWidth = 19; c.stroke(); c.save(); c.clip(); c.fillStyle = '#fbeccb'; c.beginPath(); c.ellipse(150, 330, 130, 76, -0.3, 0, 7); c.fill(); c.restore();
    c.fillStyle = PAL.ink; for (const [x, y] of [[142, 298], [176, 290]]) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } c.beginPath(); c.arc(340, 196, 38, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 11; c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.arc(326, 204, 18, 0, 7); c.fill(); c.lineWidth = 12; for (const k of [-0.9, -0.5, -0.1]) { c.beginPath(); c.moveTo(340 + 40 * Math.sin(k), 196 - 40 * Math.cos(k)); c.lineTo(340 + 64 * Math.sin(k), 196 - 64 * Math.cos(k)); c.stroke(); } c.beginPath(); c.moveTo(140, 344); c.quadraticCurveTo(200, 356, 250, 326); c.stroke();
  }, g, 1.0, 2.9, -1.0, 0.08); gir.castShadow = true;
  // the ruler and the tube run up beside it
  const RX = -1.35; pic(0.62, 6.3, 160, (c, W, H) => { c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, W, H); c.lineWidth = 9; c.strokeStyle = PAL.ink; c.strokeRect(5, 5, W - 10, H - 10); for (let i = 1; i <= 24; i++) { const y = H - 6 - (i / 25.2) * H; c.lineWidth = i % 4 ? 5 : 9; c.beginPath(); c.moveTo(5, y); c.lineTo(i % 4 ? W * 0.25 : W * 0.42, y); c.stroke(); if (i % 4 === 0) text(c, `${i / 4}`, W * 0.7, y + 4, 74, i === 24 ? '#d8392f' : PAL.ink); } }, g, RX, 3.15, -0.5, 0.06);
  mesh(box(0.1, 6.4, 0.08, 0.02), flat('#a8744f'), g, RX - 0.35, 3.2, -0.53); mesh(box(0.1, 6.4, 0.08, 0.02), flat('#a8744f'), g, RX + 0.35, 3.2, -0.53);
  const segs = Array.from({ length: 60 }, (_, i) => mesh(ball(0.13, 14), flat(i % 2 ? '#f7a3b4' : '#ef8ba0', 0.4), g, RX + 0.62, 0.05 + i * 0.1017, -0.35));
  // balloons, a fence sign, birds, clouds, a snack cart in front
  const clouds = Array.from({ length: 5 }, (_, i) => { const c = new THREE.Group(); g.add(c); for (let k = 0; k < 4; k++) mesh(ball(0.9 - 0.15 * Math.abs(k - 1.5), 16), flat('#ffffff', 1), c, (k - 1.5) * 0.9, 0.2 * (k % 2), 0, false).scale.y = 0.6; c.position.set(-9 + i * 4.5, 8.2 + (i % 3) * 1.6, -15 - (i % 2) * 4); return c; });
  const near = new THREE.Group(); g.add(near); near.position.set(1.62, 0, 2.6); near.scale.setScalar(0.8); mesh(box(1.1, 0.8, 0.6), flat('#ef7a6a'), near, 0, 0.55, 0); for (const s of [-1, 1]) mesh(cyl(0.2, 0.2, 0.08, 20), flat(PAL.ink), near, s * 0.38, 0.2, 0.34).rotation.x = Math.PI / 2; pic(0.92, 0.4, 320, (c, W, H) => { rr(c, 6, 6, W - 12, H - 12, 22); c.fillStyle = PAL.cream; c.fill(); c.lineWidth = 9; c.strokeStyle = PAL.ink; c.stroke(); text(c, 'LEAVES', W / 2, H * 0.54, H * 0.55, '#3f8f4c', W * 0.82); }, near, 0, 0.6, 0.32, 0.15); for (let i = 0; i < 8; i++) { const l = mesh(ball(0.13, 10), flat(i % 2 ? '#5fa868' : '#78bc74'), near, -0.4 + i * 0.115, 1.02 + 0.08 * (i % 3), 0.05 * (i % 2)); l.scale.set(0.7, 1.5, 0.6); }
  const bal = CANDY.slice(0, 5).map((k, i) => { const b = mesh(ball(0.26, 20), flat(k, 0.25), g, 0, 0, 0); b.scale.y = 1.2; mesh(cyl(0.008, 0.008, 1.3, 5), flat(PAL.ink), b, 0, -0.85, 0, false); b.userData.i = i; return b; });
  const flies = [0, 1, 2, 3].map((i) => pic(0.2, 0.16, 96, (c, W, H) => { c.fillStyle = CANDY[i + 1]; c.strokeStyle = PAL.ink; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(W / 2 + s * W * 0.22, H / 2, W * 0.2, H * 0.38, s * 0.4, 0, 7); c.fill(); c.stroke(); } }, g, 0, 0, 0, 0.1)); void r;
  return (o: { t: number; k: number }) => {
    const n = clamp01(o.k) * 60; segs.forEach((s, i) => { s.visible = i < n; s.position.x = RX + 0.62 + 0.035 * Math.sin(i * 0.5 + o.t * 3); });
    gir.rotation.z = 0.012 * Math.sin(o.t * 1.8); clouds.forEach((c, i) => (c.position.x = -9 + i * 4.5 + 0.35 * o.t % 5)); bal.forEach((b, i) => b.position.set(-3.0 + 0.36 * i, 3.2 + 0.32 * (i % 3) + 0.08 * Math.sin(o.t * 2 + i), -2.0 + 0.2 * (i % 2)));
    flies.forEach((f, i) => { f.position.set(-0.6 + i * 0.7 + 0.3 * Math.sin(o.t * 1.7 + i * 2), 1.0 + 0.5 * i * 0.6 + 0.25 * Math.sin(o.t * 2.3 + i), 0.9); f.scale.x = 0.35 + 0.65 * Math.abs(Math.sin(o.t * 12 + i)); });
  };
}

// ================================================================ the bathroom
export const BOWL = BATH.clone().add(V(0.35, 0.62, -0.75));
export function buildBath(root: P3) {
  const g = room(BATH, 6.4, 6.2, 2.3, wallpaper('#a8dcd8', '#e4f6f2', 'tiles', [7, 6.8]), canvasTexture(256, 256, (c) => { c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#5f7fc0'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); }, [6, 10]), '#ffffff', root);
  mesh(box(6.4, 0.16, 0.06, 0.02), flat('#ef9a8a'), g, 0, 2.35, -2.26, false);
  // the door he comes through
  const door = new THREE.Group(); door.position.set(-2.3, 0, -2.2); g.add(door); mesh(box(0.12, 2.9, 0.14), flat('#ffffff'), g, -2.38, 1.45, -2.22); mesh(box(0.12, 2.9, 0.14), flat('#ffffff'), g, -0.92, 1.45, -2.22); mesh(box(1.6, 0.14, 0.14), flat('#ffffff'), g, -1.65, 2.9, -2.22);
  mesh(new THREE.PlaneGeometry(1.36, 2.8), basic('#ffe6a8'), g, -1.65, 1.42, -2.26, false); mesh(box(1.34, 2.78, 0.08), flat('#ef9a8a'), door, 0.67, 1.4, 0); for (const y of [0.8, 2.0]) mesh(box(0.9, 0.86, 0.1, 0.03), flat('#f6b4a6'), door, 0.67, y, 0, false); mesh(ball(0.06), flat('#e8c35a', 0.3), door, 1.2, 1.35, 0.08, false);
  // the toilet, its cistern and seat
  const wh = flat('#ffffff', 0.25), T = BOWL.clone().sub(BATH); mesh(cyl(0.44, 0.3, 0.5, 36), wh, g, T.x, 0.42, T.z); mesh(cyl(0.3, 0.36, 0.2, 30), wh, g, T.x, 0.1, T.z - 0.05); mesh(new THREE.TorusGeometry(0.38, 0.085, 14, 44), flat('#f5c84a', 0.3), g, T.x, 0.7, T.z).rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(0.36, 32), new THREE.MeshStandardMaterial({ color: '#7cc4ec', roughness: 0.1 }), g, T.x, 0.63, T.z, false).rotation.x = -Math.PI / 2;
  mesh(box(1.0, 0.72, 0.34, 0.08), wh, g, T.x, 1.24, T.z - 0.72); mesh(box(1.08, 0.1, 0.42, 0.04), wh, g, T.x, 1.63, T.z - 0.72); mesh(box(0.2, 0.07, 0.07, 0.02), flat('#e8c35a', 0.3), g, T.x - 0.3, 1.42, T.z - 0.52); const lid = mesh(cyl(0.42, 0.42, 0.06, 36), flat('#f5c84a', 0.3), g, T.x, 1.13, T.z - 0.45); lid.rotation.x = Math.PI / 2 - 0.12;
  // a shelf, a window, a tub with a curtain, a roll, plunger, brush, towels
  windowAt(g, 1.95, 3.5, -2.3, 1.2, 1.4, '#ffffff')(true);
  mesh(box(1.5, 0.07, 0.3, 0.02), flat('#c98f6c'), g, 0.35, 2.55, -2.12); for (let i = 0; i < 6; i++) mesh(cyl(0.075, 0.085, 0.22 + 0.1 * (i % 3), 16), flat(CANDY[i], 0.3), g, -0.25 + i * 0.23, 2.71 + 0.05 * (i % 3), -2.1);
  pic(0.8, 0.98, 384, poster('#fbe8b8', [['PLEASE', 0.14, 0.12, '#3f6fa8'], ['WASH PAWS', 0.88, 0.12, '#3f6fa8']], (c, W, H) => { c.fillStyle = '#f0a04a'; c.strokeStyle = PAL.ink; c.lineWidth = 12; c.beginPath(); c.ellipse(W / 2, H * 0.56, W * 0.19, H * 0.13, 0, 0, 7); c.fill(); c.stroke(); for (const [x, y] of [[0.27, 0.42], [0.42, 0.33], [0.58, 0.33], [0.73, 0.42]]) { c.beginPath(); c.ellipse(W * x, H * y, W * 0.07, H * 0.07, 0, 0, 7); c.fill(); c.stroke(); } }), g, -0.3, 3.46, -2.24).rotation.z = -0.03;
  mesh(cyl(0.13, 0.13, 0.24, 20), flat('#ffffff', 0.9), g, 1.4, 1.2, -2.1).rotation.z = Math.PI / 2; mesh(box(0.24, 0.42, 0.02, 0.005), flat('#ffffff', 0.9), g, 1.4, 0.98, -1.97); mesh(cyl(0.025, 0.025, 0.8, 8), flat('#c98f6c'), g, 1.25, 0.6, -1.5).rotation.z = 0.06; mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, 7, 0, Math.PI / 2), flat('#e0564c', 0.4), g, 1.27, 0.08, -1.5);
  mesh(box(1.6, 0.86, 3.0, 0.24), wh, g, 2.75, 0.5, -0.5); const cur: THREE.Mesh[] = []; for (let i = 0; i < 9; i++) cur.push(mesh(cyl(0.09, 0.11, 3.2, 10), flat(i % 2 ? '#f5dc8a' : '#fbeebc'), g, 2.0 + 0.02 * (i % 2), 2.35, -1.95 + i * 0.16)); mesh(cyl(0.03, 0.03, 3.4, 8), flat('#e8c35a', 0.3), g, 2.0, 3.98, -0.6).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.95, 40), flat('#f3a08e', 1), g, -0.4, 0.014, 0.4, false).rotation.x = -Math.PI / 2; mesh(new THREE.TorusGeometry(0.93, 0.06, 8, 50), flat('#fbd0c4', 1), g, -0.4, 0.03, 0.4, false).rotation.x = Math.PI / 2;
  const sud = Array.from({ length: 16 }, (_, i) => mesh(ball(0.06 + 0.05 * ((i * 3) % 4) / 3, 14), new THREE.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.05, transparent: true, opacity: 0.65 }), g, 0, 0, 0, false)); sud.forEach((s) => s.layers.set(1));
  const spl = Array.from({ length: 14 }, () => mesh(ball(0.05, 10), new THREE.MeshStandardMaterial({ color: '#8fd0f4', roughness: 0.1 }), g, 0, 0, 0, false));
  return (o: { t: number; open: number; splash?: number }) => {
    door.rotation.y = -1.9 * o.open; const s = o.splash ?? -1;
    sud.forEach((b, i) => { const u = (o.t * 0.22 + i * 0.13) % 1; b.position.set(-1.9 + ((i * 0.83) % 4) + 0.15 * Math.sin(o.t * 2 + i), 0.7 + u * 4, -1.0 + (i % 4) * 0.35); });
    spl.forEach((d, i) => { d.visible = s > 0 && s < 0.7; const a = i * 0.449, v = 0.9 + 0.5 * (i % 3); d.position.set(T.x + Math.cos(a) * v * s * 0.9, T.z ? 0.7 + v * 2.2 * s - 4.6 * s * s : 0, T.z + Math.sin(a) * v * s * 0.6); d.scale.set(1, 1.6, 1); });
  };
}

// ================================================================ almost six thousand years ago: the birch wood in the snow
export const FIRE = STONE.clone().add(V(0.95, 0, -0.2));
export function buildStone(root: P3) {
  const g = new THREE.Group(); g.position.copy(STONE); root.add(g); const r = rng(31);
  const sn = canvasTexture(512, 512, (c) => { const q = rng(3); c.fillStyle = '#dfe6fa'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 46; i++) { c.strokeStyle = i % 2 ? '#b4c2ec' : '#ffffff'; c.lineWidth = 6; const x = q() * 512, y = q() * 512; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 40, y - 14, x + 84, y); c.stroke(); } }, [10, 10]);
  const sg = new THREE.PlaneGeometry(50, 40, 90, 70), sp = sg.attributes.position as THREE.BufferAttribute; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), far = clamp01((Math.hypot(x, y - 0) - 4) / 8); sp.setZ(i, far * (0.5 * Math.sin(x * 0.5) + 0.4 * Math.sin(y * 0.6 + x * 0.3) + 0.4)); } sg.computeVertexNormals(); mesh(sg, mapped(sn, 0.95), g, 0, 0, 0, false).rotation.x = -Math.PI / 2;
  // birches
  const bt = canvasTexture(256, 1024, (c) => { const q = rng(9); c.fillStyle = '#f4f0ea'; c.fillRect(0, 0, 256, 1024); c.fillStyle = '#d4cfdc'; c.fillRect(170, 0, 86, 1024); c.fillStyle = PAL.ink; for (let i = 0; i < 34; i++) { const y = q() * 1024, x = q() * 220; c.beginPath(); c.ellipse(x, y, 18 + q() * 34, 4 + q() * 7, 0, 0, 7); c.fill(); } }); const bm = mapped(bt, 0.8), tw = flat('#5a4a5c');
  const spots: [number, number, number][] = [[-2.6, -2.6, 0.2], [-1.4, -4.4, 0.2], [0.4, -5.2, 0.19], [2.4, -3.6, 0.22], [3.4, -5.6, 0.2], [-3.8, -5.0, 0.22], [1.5, -7.2, 0.18], [-0.7, -7.8, 0.18], [-5.0, -7.5, 0.2], [4.8, -8, 0.2], [2.8, -9.4, 0.18], [-2.4, -9.6, 0.18], [5.8, -4.5, 0.22], [-6, -3.5, 0.22]];
  for (const [x, z, R] of spots) { const h = 8 + r() * 2; mesh(cyl(R * 0.7, R, h, 14), bm, g, x, h / 2, z).rotation.z = (r() - 0.5) * 0.09; for (let k = 0; k < 3; k++) { const y = 3.4 + k * 1.3 + r() * 0.4, s = k % 2 ? 1 : -1, b = mesh(cyl(0.02, 0.05, 1.5, 6), tw, g, x + s * 0.6, y + 0.4, z); b.rotation.z = -s * 0.95; const c = mesh(ball(0.3, 10), flat('#ffffff', 1), g, x + s * 0.8, y + 0.68, z, false); c.scale.set(1.5, 0.35, 0.7); c.rotation.z = s * 0.6; } }
  // the aurora: three hanging curtains
  const am = (a: string, b: string, k: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: k } }, vertexShader: 'varying vec2 vUv; uniform float uT; uniform float uK; void main(){ vUv=uv; vec3 p=position; p.z+=2.5*sin(p.x*0.22+uK*3.0+uT*0.5); p.y+=1.2*sin(p.x*0.16+uK+uT*0.35); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}', fragmentShader: 'varying vec2 vUv; uniform float uT; uniform float uK; uniform vec3 uA; uniform vec3 uB; void main(){ float r=0.55+0.45*sin(vUv.x*90.0+4.0*sin(vUv.x*11.0+uT*0.6+uK)); float v=smoothstep(0.0,0.14,vUv.y)*pow(1.0-vUv.y,1.5); float e=smoothstep(0.0,0.1,vUv.x)*smoothstep(1.0,0.9,vUv.x); gl_FragColor=vec4(mix(uA,uB,vUv.y*1.4)*(0.45+0.55*r),v*e*0.75);}' });
  const aur = [['#6ff0b0', '#8a7af0', 1, 0, 13, -30], ['#8ff0d0', '#e07ac8', 2.3, 4, 17, -38], ['#6fe0e8', '#a07af0', 4.1, -6, 10, -25]].map(([a, b, k, x, y, z]) => { const m = am(a as string, b as string, k as number), o = mesh(new THREE.PlaneGeometry(46, 10, 90, 1), m, g, x as number, y as number, z as number, false); o.layers.set(1); return m; });
  // the hide tent
  const tent = new THREE.Group(); tent.position.set(-2.35, 0, -2.9); g.add(tent); mesh(new THREE.ConeGeometry(1.35, 2.9, 9, 1, true), (() => { const m = mapped(canvasTexture(512, 512, (c) => { const q = rng(6); c.fillStyle = '#c98f5c'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#7a4a30'; c.lineWidth = 7; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * 57, 0); c.lineTo(i * 57 + 20, 512); c.stroke(); for (let k = 0; k < 14; k++) { c.beginPath(); c.moveTo(i * 57 - 8 + k * 1.4, k * 37); c.lineTo(i * 57 + 12 + k * 1.4, k * 37 + 8); c.stroke(); } } c.fillStyle = '#e0b07c'; for (let i = 0; i < 10; i++) { c.beginPath(); c.ellipse(q() * 512, q() * 512, 36, 22, q() * 3, 0, 7); c.fill(); } }), 0.95); m.side = THREE.DoubleSide; return m; })(), tent, 0, 1.45, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05, p = mesh(cyl(0.035, 0.035, 0.9, 6), flat('#7a5240'), tent, Math.cos(a) * 0.14, 3.0, Math.sin(a) * 0.14); p.rotation.set(Math.sin(a) * -0.4, 0, Math.cos(a) * 0.4); } mesh(new THREE.ConeGeometry(0.5, 1.5, 3), basic('#4a2c28'), tent, 0.35, 0.75, 1.0, false).scale.z = 0.2;
  // the fire, its stones and logs; a fish rack; a sled; an axe being glued; tar on a stone
  const F = FIRE.clone().sub(STONE); for (let i = 0; i < 10; i++) mesh(ball(0.14, 10), flat(i % 2 ? '#8a88a4' : '#a4a0bc'), g, F.x + Math.cos(i * 0.628) * 0.5, 0.07, F.z + Math.sin(i * 0.628) * 0.42).scale.y = 0.75; for (let i = 0; i < 4; i++) { const l = mesh(cyl(0.065, 0.065, 0.85, 10), flat('#7a5240'), g, F.x, 0.17, F.z); l.rotation.set(1.25, i * 0.8, 0); }
  const fl = [['#f2703c', 0.36, 1.15, 0], ['#f5a03c', 0.27, 0.9, 0.3], ['#ffe07a', 0.17, 0.6, 0.5]].map(([k, R, h, z], i) => { const m = new THREE.Group(); m.position.set(F.x, 0.16, F.z + (z as number)); g.add(m); for (const s of [-1, 0, 1]) { const f = mesh(new THREE.ConeGeometry((R as number) * (s ? 0.62 : 1), (h as number) * (s ? 0.66 : 1), 14), basic(k as string, 1.05), m, s * (R as number) * 0.62, ((h as number) * (s ? 0.66 : 1)) / 2, 0, false); f.rotation.z = -s * 0.16; } m.userData.i = i; return m; });
  const fh = halo('#ffa050', 3.2, g, V(F.x, 0.8, F.z + 0.4), 0.25), fp = lampAt(g, '#ffa860', 4, 9, 1.5); fp.position.set(F.x, 1.1, F.z + 0.7);
  const sparks = Array.from({ length: 16 }, () => mesh(ball(0.022, 6), basic('#ffd070', 1.2), g, 0, 0, 0, false));
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const p = mesh(cyl(0.04, 0.04, 2.3, 7), flat('#7a5240'), g, 2.2 + s * 0.75, 1.05, -2.0 + k * 0.22); p.rotation.x = -k * 0.2; } mesh(cyl(0.035, 0.035, 1.9, 7), flat('#7a5240'), g, 2.2, 2.05, -2.0).rotation.z = Math.PI / 2; for (let i = 0; i < 4; i++) { const f = pic(0.3, 0.62, 128, (c, W, H) => { c.fillStyle = '#8fb0c8'; c.strokeStyle = PAL.ink; c.lineWidth = 8; c.beginPath(); c.ellipse(W / 2, H * 0.4, W * 0.24, H * 0.32, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(W / 2, H * 0.68); c.lineTo(W * 0.24, H * 0.94); c.lineTo(W * 0.76, H * 0.94); c.closePath(); c.fill(); c.stroke(); c.fillStyle = PAL.ink; c.beginPath(); c.arc(W * 0.42, H * 0.2, 6, 0, 7); c.fill(); }, g, 1.65 + i * 0.36, 1.7, -1.98, 0.05); f.castShadow = true; }
  const near = new THREE.Group(); g.add(near); for (let i = 0; i < 7; i++) { const b = mesh(cyl(0.02, 0.035, 1.3, 6), flat('#6a4a50'), near, (i - 3) * 0.09, 0.6, 0); b.rotation.z = (3 - i) * 0.17; mesh(ball(0.05, 8), flat('#d8485a'), near, (i - 3) * 0.2, 1.2 - 0.06 * Math.abs(i - 3), 0.02, false); }
  return (o: { t: number; near?: THREE.Vector3 | null }) => {
    aur.forEach((m) => (m.uniforms.uT.value = o.t)); fl.forEach((f, i) => { f.scale.set(1 + 0.08 * Math.sin(o.t * 13 + i * 2), 1 + 0.2 * Math.sin(o.t * 10 + i * 1.7) + 0.08 * Math.sin(o.t * 23 + i), 1); f.rotation.z = 0.06 * Math.sin(o.t * 7 + i); });
    fp.intensity = 4 + 0.8 * Math.sin(o.t * 11) + 0.5 * Math.sin(o.t * 27); fh.scale.setScalar(1 + 0.05 * Math.sin(o.t * 12)); sparks.forEach((s, i) => { const u = (o.t * 0.7 + i * 0.173) % 1; s.position.set(F.x + 0.3 * Math.sin(i * 2.1 + u * 4), 0.8 + u * 2.3, F.z + 0.15 * Math.cos(i * 3)); s.scale.setScalar(1 - u * 0.8); });
    near.visible = !!o.near; if (o.near) near.position.copy(o.near).sub(STONE);
  };
}

// ================================================================ the laboratory: a map, the lump, the DNA
export const LUMP = LAB.clone().add(V(0.55, 1.62, -0.5));
export const MAP = LAB.clone().add(V(-1.55, 3.0, -2.42));
export function buildLab(root: P3) {
  const g = room(LAB, 7.4, 6.6, 2.5, wallpaper('#a9bfe8', '#c4d4f4', 'tiles', [6, 5.4]), wallpaper('#e4e8f4', '#b4bee0', 'tiles', [6, 9]), PAL.cream, root);
  // the map: Denmark's islands in a flat sea, a pin in the south
  const map = new THREE.Group(); map.position.set(-1.55, 4.32, -2.0); g.add(map); mesh(cyl(0.09, 0.09, 2.5, 14), flat('#a8744f'), g, -1.55, 4.36, -2.0).rotation.z = Math.PI / 2;
  pic(2.2, 2.5, 900, (c, W, H) => {
    c.fillStyle = '#8fd0e4'; c.fillRect(0, 0, W, H); c.strokeStyle = '#a8dfee'; c.lineWidth = 8; for (let j = 0; j < 12; j++) for (let i = 0; i < 7; i++) { const x = i * 150 + (j % 2) * 75, y = j * 92 + 30; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 22, y - 16, x + 44, y); c.quadraticCurveTo(x + 66, y + 16, x + 88, y); c.stroke(); }
    c.lineJoin = 'round'; c.strokeStyle = PAL.ink; c.lineWidth = 13; const land = (k: string, p: [number, number][]) => { c.beginPath(); const n = p.length; for (let i = 0; i <= n; i++) { const a = p[i % n], b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (i) c.quadraticCurveTo(a[0], a[1], mx, my); else c.moveTo(mx, my); } c.closePath(); c.fillStyle = k; c.fill(); c.stroke(); };
    land('#e8d8a8', [[90, 990], [80, 860], [200, 838], [300, 850], [420, 880], [560, 930], [700, 960], [900, 940], [960, 1100], [40, 1100]]); land('#e8d8a8', [[790, 60], [820, 200], [800, 330], [830, 460], [860, 600], [960, 640], [960, 0], [780, -20]]);
    land('#a4d488', [[150, 850], [120, 700], [90, 560], [120, 420], [110, 300], [210, 230], [330, 180], [420, 90], [450, 150], [400, 260], [420, 330], [500, 400], [460, 480], [370, 520], [380, 620], [330, 700], [330, 800], [300, 860], [220, 846]]); land('#a4d488', [[400, 640], [480, 610], [540, 660], [530, 740], [450, 770], [390, 720]]); land('#a4d488', [[590, 560], [660, 500], [760, 520], [780, 610], [740, 700], [720, 780], [640, 760], [580, 700]]); land('#a4d488', [[560, 820], [640, 806], [700, 830], [660, 868], [580, 862]]);
    c.fillStyle = PAL.cream; c.beginPath(); c.roundRect(W * 0.12, H * 0.035, W * 0.66, H * 0.105, 30); c.fill(); c.lineWidth = 11; c.stroke(); text(c, 'DENMARK', W * 0.45, H * 0.09, H * 0.082, '#c9466a');
    c.lineWidth = 12; c.strokeRect(6, 6, W - 12, H - 12);
  }, map, 0, -1.27, 0, 0.08);
  const pin = new THREE.Group(); map.add(pin); mesh(ball(0.12, 20), flat('#e0342f', 0.25), pin, 0, 0.3, 0.06); mesh(new THREE.ConeGeometry(0.085, 0.27, 16), flat('#e0342f', 0.3), pin, 0, 0.14, 0.06).rotation.x = Math.PI; mesh(ball(0.045, 10), flat('#ffffff'), pin, 0, 0.31, 0.16, false);
  // the bench: a plinth with the lump under a glass bell, a microscope, flasks that bubble
  mesh(box(4.6, 0.12, 1.1), flat(PAL.cream), g, 0.7, 1.1, -0.6); mesh(box(4.4, 1.04, 0.95), flat('#5f8fa8'), g, 0.7, 0.52, -0.62); for (let i = 0; i < 5; i++) { mesh(box(0.76, 0.36, 0.05), flat('#78a8c0'), g, -0.95 + i * 0.83, 0.78, -0.13); mesh(box(0.76, 0.36, 0.05), flat('#78a8c0'), g, -0.95 + i * 0.83, 0.34, -0.13); for (const y of [0.78, 0.34]) mesh(box(0.2, 0.045, 0.05, 0.015), flat('#e8c35a', 0.3), g, -0.95 + i * 0.83, y, -0.09, false); }
  const L = LUMP.clone().sub(LAB); mesh(cyl(0.42, 0.48, 0.2, 36), flat('#a8744f'), g, L.x, 1.26, L.z); mesh(cyl(0.3, 0.36, 0.1, 30), flat('#c9566a'), g, L.x, 1.4, L.z);
  const lump = new THREE.Group(); lump.position.copy(L); g.add(lump); { const geo = new THREE.SphereGeometry(0.22, 32, 22), p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dent = Math.max(0, Math.sin(x * 34)) * (y > 0.04 ? 0.17 : 0), k = 1 + 0.1 * Math.sin(x * 14 + y * 9) + 0.07 * Math.sin(z * 17) - dent; p.setXYZ(i, x * 1.35 * k, y * 0.85 * k, z * k); } geo.computeVertexNormals(); mesh(geo, flat('#a06a4c', 0.35), lump); }
  const bell = mesh(new THREE.SphereGeometry(0.46, 36, 20, 0, 7, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dff0ff', transparent: true, opacity: 0.2, depthWrite: false }), g, L.x, 1.5, L.z, false); bell.scale.y = 1.35; bell.layers.set(1); const rim = mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 50), flat('#e8c35a', 0.3), g, L.x, 1.47, L.z); rim.rotation.x = Math.PI / 2; const knob = mesh(ball(0.06), flat('#e8c35a', 0.3), g, L.x, 2.16, L.z);
  const fl: THREE.Mesh[] = []; for (const [x, k, h] of [[1.55, '#7cc8a4', 0.3], [1.95, '#f58fb4', 0.22], [2.35, '#f5c84a', 0.34]] as [number, string, number][]) { const b = mesh(ball(0.2, 24), new THREE.MeshStandardMaterial({ color: k, roughness: 0.15, emissive: k, emissiveIntensity: 0.25 }), g, x, 1.34, -0.72); void b; mesh(cyl(0.06, 0.08, h, 16), new THREE.MeshStandardMaterial({ color: '#e4f2ff', roughness: 0.1 }), g, x, 1.5 + h / 2, -0.72); for (let i = 0; i < 4; i++) { const u = mesh(ball(0.045, 8), flat(k, 0.2), g, x, 1.6, -0.72, false); u.userData = { x, h, i }; fl.push(u); } }
  { const mi = new THREE.Group(); mi.position.set(-0.75, 1.16, -0.62); g.add(mi); const k = flat('#3d4a78', 0.4); mesh(box(0.5, 0.08, 0.42), k, mi, 0, 0.04, 0); mesh(box(0.1, 0.62, 0.14), k, mi, -0.17, 0.36, -0.1); const tb = mesh(cyl(0.075, 0.085, 0.5, 16), flat('#f4f6fa', 0.3), mi, 0.02, 0.62, 0); tb.rotation.z = -0.3; mesh(cyl(0.1, 0.1, 0.09, 16), k, mi, 0.1, 0.87, 0).rotation.z = -0.3; mesh(box(0.32, 0.04, 0.3), flat('#e8c35a', 0.3), mi, 0, 0.3, 0); }
  // shelves of jars and bones on the right, a lamp, a board of notes
  for (const y of [2.55, 3.35, 4.15]) for (const sx of [1.75, -1.75]) { mesh(box(3.3, 0.07, 0.36, 0.02), flat('#c98f6c'), g, sx, y, -2.3); for (let i = 0; i < 8; i++) { const x = sx - 1.45 + i * 0.41, k = CANDY[(i * 2 + Math.round(y * 5)) % 6]; if ((i + Math.round(y)) % 3 === 0) { mesh(ball(0.14, 14), flat('#f4ecdc'), g, x, y + 0.18, -2.3).scale.y = 0.9; for (const s of [-1, 1]) mesh(ball(0.035, 8), basic(PAL.ink), g, x + s * 0.055, y + 0.19, -2.17, false); } else if ((i + Math.round(y)) % 3 === 1) mesh(cyl(0.1, 0.1, 0.3, 16), flat(k, 0.25), g, x, y + 0.19, -2.3); else for (let b = 0; b < 3; b++) mesh(box(0.08, 0.3 + 0.04 * b, 0.22, 0.01), flat(CANDY[(i + b) % 6]), g, x - 0.09 + b * 0.09, y + 0.2, -2.3); } }
  for (const x of [-1.0, 1.6]) { mesh(cyl(0.015, 0.015, 1.1, 6), flat(PAL.ink), g, x, 6.0, 0.1); mesh(new THREE.ConeGeometry(0.5, 0.34, 30, 1, true), new THREE.MeshStandardMaterial({ color: '#f5c84a', side: THREE.DoubleSide }), g, x, 5.4, 0.1, false); mesh(ball(0.13), basic('#fff6d8', 1.1), g, x, 5.3, 0.1, false); halo('#fff0c0', 2.0, g, V(x, 5.28, 0.2), 0.35); }
  // the helix, and the face it draws
  const N = 30, hx = Array.from({ length: N * 2 }, (_, i) => mesh(ball(0.085, 14), new THREE.MeshStandardMaterial({ color: CANDY[(i * 5) % 6], roughness: 0.25, emissive: CANDY[(i * 5) % 6], emissiveIntensity: 0.35 }), g, 0, 0, 0, false)), rg = Array.from({ length: N }, () => mesh(cyl(0.022, 0.022, 1, 8), basic('#fff6e8'), g, 0, 0, 0, false));
  const face = pic(1.15, 1.35, 512, (c, W, H) => { rr(c, 10, 10, W - 20, H - 20, 60); c.fillStyle = '#2c3a74'; c.fill(); c.lineWidth = 17; c.strokeStyle = '#8ff0e0'; c.stroke(); const m = W / 2, y = H * 0.5; c.strokeStyle = PAL.ink; c.lineWidth = 12; c.fillStyle = '#3a2620'; for (let i = 0; i < 15; i++) { const a = Math.PI * (0.88 + (1.24 * i) / 14); c.beginPath(); c.arc(m + Math.cos(a) * 136, y + Math.sin(a) * 128, 52, 0, 7); c.fill(); } c.beginPath(); c.arc(m, y, 132, 0, 7); c.fillStyle = '#fffaf2'; c.fill(); c.stroke(); c.fillStyle = '#4f8fd0'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(m + s * 48, y - 4, 17, 25, 0, 0, 7); c.fill(); c.lineWidth = 7; c.stroke(); } c.lineWidth = 11; c.beginPath(); c.arc(m, y + 34, 40, 0.2, Math.PI - 0.2); c.stroke(); c.fillStyle = PAL.rose; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(m + s * 86, y + 36, 20, 13, 0, 0, 7); c.fill(); } text(c, 'HELLO', m, H * 0.89, H * 0.1, '#8ff0e0'); }, g, 0, 0, 0, 0.55);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(); void m4; void q0; void lerp;
  return (o: { t: number; map?: number; pin?: number; dna?: number; lift?: number; face?: number }) => {
    const pk = clamp01(o.pin ?? 1); map.scale.y = Math.max(0.01, o.map ?? 0); map.visible = (o.map ?? 0) > 0.02; pin.position.set((0.69 - 0.5) * 2.2, -1.27 + (0.5 - 0.813) * 2.5 + 1.6 * (1 - pk), 0.04); pin.visible = pk > 0.01;
    const k = clamp01(o.dna ?? 0), open = (o.dna ?? 0) > 0 || (o.lift ?? 0) > 0; bell.visible = rim.visible = knob.visible = !open; lump.position.y = L.y + 0.62 * (o.lift ?? 0); lump.rotation.y = 0.5 * o.t;
    for (let i = 0; i < N; i++) { const u = i / N, on = clamp01(k * 1.35 * N * 0.12 - u * N * 0.12), a = u * 9 + o.t * 1.6, y = L.y + 0.36 + u * 2.35, R = 0.44 * on, P = [V(L.x + Math.cos(a) * R, y, L.z + Math.sin(a) * R), V(L.x - Math.cos(a) * R, y, L.z - Math.sin(a) * R)]; for (const s of [0, 1]) { const b = hx[i * 2 + s]; b.visible = on > 0.02; b.position.copy(P[s]); b.scale.setScalar(Math.max(0.01, on)); } const w = rg[i]; w.visible = on > 0.02 && i % 2 === 0; if (w.visible) { w.position.set(L.x, y, L.z); w.scale.set(1, Math.max(0.01, 2 * R), 1); w.quaternion.setFromUnitVectors(V(0, 1, 0), P[0].clone().sub(P[1]).normalize()); } }
    const fk = clamp01(o.face ?? 0); face.visible = fk > 0.01; face.position.set(L.x + 0.02, 3.35 + 0.04 * Math.sin(o.t * 2), L.z + 0.62); face.scale.setScalar(Math.max(0.01, easeOutBack(fk)));
    fl.forEach((b) => { const { x, h, i } = b.userData as { x: number; h: number; i: number }, u = (o.t * 0.8 + i * 0.25 + x) % 1; b.position.set(x + 0.03 * Math.sin(u * 9), 1.52 + h + u * 0.55, -0.72); b.scale.setScalar(1.2 * (1 - u) + 0.2); });
  };
}

// ================================================================ the clinic: the light box and the plug
export const PLUG = CLINIC.clone().add(V(-0.1, 2.55, -1.95));
export function buildClinic(root: P3) {
  const g = room(CLINIC, 7.2, 6.4, 2.3, wallpaper('#b4dcc8', '#d8f0e2', 'stripes', [6, 1]), wallpaper('#f4f0e8', '#e8a89a', 'damask', [4, 6]), '#ffffff', root);
  mesh(box(2.7, 3.3, 0.24, 0.08), flat('#5a6a98'), g, -0.1, 2.75, -2.14);
  pic(2.4, 3.0, 900, (c, W, H) => {
    c.fillStyle = '#1e2a66'; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#a8c8ff'; c.lineWidth = 16; c.beginPath(); c.moveTo(W * 0.12, 0); c.bezierCurveTo(W * 0.02, H * 0.4, W * 0.1, H * 0.7, W * 0.14, H); c.moveTo(W * 0.88, 0); c.bezierCurveTo(W * 0.98, H * 0.4, W * 0.9, H * 0.7, W * 0.86, H); c.stroke();
    c.fillStyle = '#dfeaff'; for (let i = 0; i < 9; i++) { c.beginPath(); c.roundRect(W * 0.45, H * (0.02 + i * 0.11), W * 0.1, H * 0.085, 16); c.fill(); } c.strokeStyle = '#dfeaff'; c.lineWidth = 24; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(W * (0.5 + s * 0.05), H * (0.05 + i * 0.09)); c.quadraticCurveTo(W * (0.5 + s * 0.4), H * (0.03 + i * 0.09), W * (0.5 + s * 0.35), H * (0.13 + i * 0.09)); c.stroke(); }
    c.fillStyle = '#c4d8ff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(W * (0.5 + s * 0.22), H * 0.88, W * 0.17, H * 0.1, s * 0.6, 0, 7); c.fill(); } c.fillStyle = '#1e2a66'; for (const s of [-1, 1]) { c.beginPath(); c.arc(W * (0.5 + s * 0.2), H * 0.9, W * 0.055, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(150,190,255,0.75)'; c.lineWidth = 34; c.beginPath(); for (let i = 0; i < 60; i++) { const u = i / 59; c.lineTo(W * (0.5 + 0.3 * Math.sin(u * 17)), H * (0.42 + u * 0.36)); } c.stroke();
  }, g, -0.1, 2.75, -2.0, 0.75);
  halo('#9ac0ff', 4.4, g, V(-0.1, 2.75, -1.7), 0.18);
  const lumps = Array.from({ length: 20 }, (_, i) => { const a = i * 2.4, d = i === 0 ? 0 : 0.17 + 0.017 * i, m = mesh(ball(0.16 + 0.035 * (i % 3), 16), flat(['#f58fb4', '#ee7aa6', '#f9a8c4'][i % 3], 0.35), g, 0, 0, 0); m.userData.p = V(Math.cos(a) * d * 1.25, Math.sin(a) * d * 0.85, 0.05 * (i % 4)); return m; });
  const P = PLUG.clone().sub(CLINIC);
  // the strand: a fat rope of gum from the plug to their hands
  const sN = 26, strand = Array.from({ length: sN }, () => mesh(ball(0.1, 14), flat('#f58fb4', 0.35), g, 0, 0, 0));
  // an eye chart that can only read one thing, a skeleton, a cabinet, a plant, a bed end, a drip
  pic(0.76, 1.16, 384, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.strokeRect(6, 6, W - 12, H - 12); (['G', 'U M', 'G U M', 'G U M G', 'U M G U M'] as string[]).forEach((s, i) => text(c, s, W / 2, H * [0.17, 0.4, 0.58, 0.74, 0.88][i], H * [0.24, 0.17, 0.13, 0.1, 0.08][i], PAL.ink)); }, g, 1.72, 3.2, -2.24);
  mesh(box(1.1, 1.5, 0.5), flat('#ffffff'), g, -2.7, 0.75, -1.95); for (const s of [-1, 1]) { mesh(box(0.48, 1.3, 0.05), flat('#dff0ea'), g, -2.7 + s * 0.26, 0.76, -1.68); mesh(ball(0.035, 8), flat('#e8c35a', 0.3), g, -2.7 + s * 0.07, 0.8, -1.64, false); } for (let i = 0; i < 5; i++) mesh(cyl(0.09, 0.09, 0.26 + 0.07 * (i % 2), 16), flat(CANDY[i], 0.25), g, -3.1 + i * 0.21, 1.66, -1.95); pic(0.72, 0.72, 192, (c, W) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(W / 2, W / 2, W * 0.47, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = PAL.ink; c.stroke(); c.fillStyle = '#e0564c'; c.fillRect(W * 0.4, W * 0.18, W * 0.2, W * 0.64); c.fillRect(W * 0.18, W * 0.4, W * 0.64, W * 0.2); }, g, -2.5, 3.6, -2.22);
  mesh(cyl(0.02, 0.02, 2.3, 8), flat('#8f8aa4', 0.3), g, 2.75, 1.15, -1.4); mesh(box(0.34, 0.46, 0.12, 0.05), flat('#f9c8d8', 0.2), g, 2.75, 2.15, -1.36); mesh(cyl(0.24, 0.28, 0.05, 20), flat('#5a6a98'), g, 2.75, 0.03, -1.4); mesh(box(1.4, 0.5, 0.9, 0.12), flat('#7a9ad0'), g, 2.3, 0.62, -0.6); mesh(box(1.5, 0.12, 0.95), flat('#ffffff'), g, 2.3, 0.35, -0.6);
  const clock = clockAt(g, -2.5, 4.75, -2.22, 0.36, '#e0564c');
  return (o: { t: number; clump: number; pull?: THREE.Vector3 | null; out?: number }) => {
    clock(10 + o.t * 0.05); const out = clamp01(o.out ?? 0);
    lumps.forEach((m, i) => { const k = clamp01(o.clump * 1.25 - (i / 20) * 0.25), p = m.userData.p as THREE.Vector3, a = i * 1.7, far = V(Math.cos(a) * 1.0, Math.sin(a) * 1.25, 0); m.position.copy(P).add(far.lerp(p, k * k * (3 - 2 * k))); if (o.pull) { const e = o.pull.clone().sub(CLINIC); m.position.lerp(e.add(p), out); m.position.y += 0.7 * Math.sin(Math.PI * out); } m.position.z += 0.02 * Math.sin(o.t * 5 + i); });
    strand.forEach((s, i) => { s.visible = !!o.pull; if (!o.pull) return; const u = i / (sN - 1), e = o.pull.clone().sub(CLINIC), st = P.clone().lerp(e.clone().add(V(0, 0.1, 0)), out); s.position.lerpVectors(st, e, u); s.position.y += -0.22 * Math.sin(Math.PI * u) * (1 - out) + 0.025 * Math.sin(o.t * 30 + u * 14) * (1 - out); s.scale.setScalar(1.15 - 0.55 * Math.sin(Math.PI * u)); });
  };
}
void ((d: Draw) => d); void curtain;

// Deep sets: real geometry for places, everything merged into a few meshes so that thousands of pieces stay cheap.
// (The user, 2027-01-02: the backgrounds were painted planes. DAILY.md 3e.)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type Kind = 'matte' | 'gloss' | 'glow' | 'glass';
type T3 = [number, number, number];
export const BOOKS = ['#d87464', '#e4b050', '#6caa94', '#8a7cc4', '#5c94bc', '#e8dcc4', '#c87c94', '#7a9c5c'];
const pick = <T,>(a: readonly T[], r: number) => a[Math.floor(r * a.length) % a.length];
/** a colour moved lighter (k over 0) or darker */
export const shade = (c: string, k: number) => '#' + new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#2a2230'), Math.abs(k)).getHexString();

/** Collects coloured pieces and merges them: one mesh per kind of surface. */
export class Bake {
  private parts: Record<Kind, THREE.BufferGeometry[]> = { matte: [], gloss: [], glow: [], glass: [] };
  private m = new THREE.Matrix4();
  q = rng(7);
  /** everything added inside fn is moved and turned with it */
  at(x: number, y: number, z: number, ry: number, fn: () => void, s = 1) {
    const keep = this.m.clone();
    this.m.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(s, s, s)));
    fn();
    this.m = keep;
  }
  add(geo: THREE.BufferGeometry, color: string, p: T3, r: T3 = [0, 0, 0], s: T3 = [1, 1, 1], kind: Kind = 'matte') {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s)).premultiply(this.m));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts[kind].push(g);
  }
  /** a sharp box (cheap) */
  b(w: number, h: number, d: number, color: string, x: number, y: number, z: number, r: T3 = [0, 0, 0], kind: Kind = 'matte') { this.add(new THREE.BoxGeometry(w, h, d), color, [x, y, z], r, [1, 1, 1], kind); }
  /** a box with soft edges */
  rb(w: number, h: number, d: number, color: string, x: number, y: number, z: number, r: T3 = [0, 0, 0], e = 0.04, kind: Kind = 'matte') { this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(e, w / 2.01, h / 2.01, d / 2.01)), color, [x, y, z], r, [1, 1, 1], kind); }
  cyl(a: number, b: number, h: number, color: string, x: number, y: number, z: number, n = 16, r: T3 = [0, 0, 0], kind: Kind = 'matte') { this.add(new THREE.CylinderGeometry(a, b, h, n), color, [x, y, z], r, [1, 1, 1], kind); }
  ball(R: number, color: string, x: number, y: number, z: number, s: T3 = [1, 1, 1], n = 14, r: T3 = [0, 0, 0], kind: Kind = 'matte') { this.add(new THREE.SphereGeometry(R, n, Math.round(n * 0.7)), color, [x, y, z], r, s, kind); }
  torus(R: number, r: number, color: string, x: number, y: number, z: number, rot: T3 = [0, 0, 0], arc = Math.PI * 2, kind: Kind = 'matte') { this.add(new THREE.TorusGeometry(R, r, 8, 32, arc), color, [x, y, z], rot, [1, 1, 1], kind); }
  rod(a: T3, b: T3, r: number, color: string, kind: Kind = 'matte', n = 8) {
    const A = V(...a), B = V(...b), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize())), c = A.clone().add(B).multiplyScalar(0.5);
    this.cyl(r, r, A.distanceTo(B), color, c.x, c.y, c.z, n, [e.x, e.y, e.z], kind);
  }
  tube(pts: T3[], r: number, color: string, kind: Kind = 'matte', seg = 40) { this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, 10), color, [0, 0, 0], [0, 0, 0], [1, 1, 1], kind); }
  lathe(pts: [number, number][], color: string, x: number, y: number, z: number, kind: Kind = 'matte', n = 24) { this.add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), color, [x, y, z], [0, 0, 0], [1, 1, 1], kind); }
  prism(w: number, h: number, d: number, color: string, x: number, y: number, z: number) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); this.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), color, [x, y, z - d / 2]); }

  build(parent: THREE.Object3D, o: { cast?: boolean } = {}) {
    const mats: Record<Kind, THREE.Material> = {
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }),
      gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, transparent: true, opacity: 0.26, depthWrite: false }),
    };
    const out: THREE.Mesh[] = [];
    for (const k of Object.keys(this.parts) as Kind[]) {
      if (!this.parts[k].length) continue;
      const m = new THREE.Mesh(mergeGeometries(this.parts[k], false)!, mats[k]);
      m.castShadow = k !== 'glow' && k !== 'glass' && o.cast !== false;
      m.receiveShadow = k !== 'glow' && k !== 'glass';
      if (k === 'glass') m.renderOrder = 5;
      parent.add(m);
      out.push(m);
      this.parts[k] = [];
    }
    return out;
  }
}

// ---------------------------------------------------------------- pieces
/** a bookcase of real books, its front towards +z, its foot at y */
export function bookcase(k: Bake, w: number, h: number, y = 0, wood = '#a8744e', fill = 0.94) {
  const q = k.q, d = 0.42, rows = Math.max(2, Math.round(h / 0.62)), rh = (h - 0.28) / rows, dark = shade(wood, -0.28);
  k.b(w, h, 0.05, shade(wood, -0.5), 0, y + h / 2, -d / 2);
  for (const s of [-1, 1]) { k.rb(0.09, h, d + 0.06, wood, s * w / 2, y + h / 2, 0, [0, 0, 0], 0.015); k.b(0.05, h - 0.3, 0.02, shade(wood, 0.16), s * w / 2, y + h / 2, d / 2 + 0.035); }
  k.rb(w + 0.24, 0.12, d + 0.2, dark, 0, y + h, 0.02, [0, 0, 0], 0.03); k.rb(w + 0.14, 0.07, d + 0.12, wood, 0, y + h - 0.1, 0.02, [0, 0, 0], 0.02); k.rb(w + 0.1, 0.16, d + 0.08, dark, 0, y + 0.08, 0.01, [0, 0, 0], 0.02);
  for (let j = 0; j < rows; j++) {
    const y0 = y + 0.18 + j * rh; k.b(w - 0.08, 0.045, d, shade(wood, 0.08), 0, y0, 0);
    let x = -w / 2 + 0.07; const end = -w / 2 + (w - 0.1) * fill;
    while (x < end) {
      const r = q();
      if (r < 0.05 && end - x > 0.34) { k.ball(0.13, pick(BOOKS, q()), x + 0.15, y0 + 0.2, 0.05, [1, 1, 1], 14, [0, 0, 0], 'gloss'); k.cyl(0.06, 0.09, 0.05, dark, x + 0.15, y0 + 0.05, 0.05); x += 0.32; continue; }
      if (r < 0.1 && end - x > 0.42) { let yy = y0 + 0.02; for (let i = 0; i < 3; i++) { const t = 0.05 + 0.03 * q(); k.b(0.34 - 0.04 * i, t, 0.26, pick(BOOKS, q()), x + 0.19, yy + t / 2, 0.03, [0, 0.2 * (q() - 0.5), 0]); yy += t; } x += 0.4; continue; }
      const bw = 0.045 + 0.05 * q(), bh = rh * (0.56 + 0.27 * q()), bd = 0.26 + 0.07 * q(), c = pick(BOOKS, q()), tilt = q() < 0.07 ? 0.16 : 0;
      k.b(bw, bh, bd, c, x + bw / 2 + tilt * 0.3, y0 + 0.022 + bh / 2, 0.01, [0, 0, -tilt]);
      if (bw > 0.06) { k.b(bw + 0.004, 0.022, 0.006, '#f4e8c8', x + bw / 2 + tilt * 0.38, y0 + bh * 0.8, bd / 2 + 0.012, [0, 0, -tilt]); k.b(bw + 0.004, 0.014, 0.006, '#f4e8c8', x + bw / 2 + tilt * 0.3, y0 + bh * 0.26, bd / 2 + 0.012, [0, 0, -tilt]); }
      x += bw + 0.006 + tilt * 0.5;
    }
  }
}
/** floorboards with gaps, running along z */
export function planks(k: Bake, w: number, z0: number, z1: number, col: string, bw = 0.42) {
  const q = k.q; for (let x = -w / 2; x < w / 2; x += bw) { let z = z0 - 2 * q(); while (z < z1) { const l = 1.8 + 1.6 * q(), a = Math.max(z, z0), b = Math.min(z + l, z1); if (b - a > 0.1) k.b(bw - 0.025, 0.05, b - a - 0.025, shade(col, 0.16 * (q() - 0.5)), x + bw / 2, -0.03, (a + b) / 2); z += l; } }
  k.b(w, 0.02, z1 - z0, shade(col, -0.6), 0, -0.07, (z0 + z1) / 2);
}
/** square tiles with grout between them, some in a second colour */
export function tiles(k: Bake, w: number, z0: number, z1: number, a: string, b: string, s = 0.62, mode: 'check' | 'dots' = 'check') {
  const q = k.q, nx = Math.round(w / s), nz = Math.round((z1 - z0) / s);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + (i + 0.5) * s, z = z0 + (j + 0.5) * s; k.b(s - 0.03, 0.05, s - 0.03, shade(mode === 'check' && (i + j) % 2 ? b : a, 0.07 * (q() - 0.5)), x, -0.03, z); if (mode === 'dots' && (i + j) % 2) k.b(0.15, 0.054, 0.15, b, x + s / 2, -0.028, z + s / 2, [0, Math.PI / 4, 0]); }
  k.b(w, 0.02, z1 - z0, shade(a, -0.45), 0, -0.065, (z0 + z1) / 2);
}
export interface Hole { x: number; y: number; w: number; h: number; arch?: boolean }
/** a thick wall standing at z (its face), with real openings, a panelled lower half, rails and a frame round each window */
export function wall(k: Bake, parent: THREE.Object3D, w: number, h: number, z: number, map: THREE.Texture | null, color: string, trim: string, holes: Hole[] = [], o: { ry?: number; x?: number; panel?: string; ph?: number; rep?: number } = {}) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  for (const o1 of holes) { const p = new THREE.Path(), a = o1.w / 2, y0 = o1.y - o1.h / 2, y1 = o1.y + o1.h / 2 - (o1.arch ? a : 0); p.moveTo(o1.x - a, y0); p.lineTo(o1.x + a, y0); p.lineTo(o1.x + a, y1); if (o1.arch) p.absarc(o1.x, y1, a, 0, Math.PI, false); else p.lineTo(o1.x - a, y1); p.lineTo(o1.x - a, y0); s.holes.push(p); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false, curveSegments: 20 });
  let mat: THREE.Material; if (map) { const t = map.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (o.rep ?? 2), 1 / (o.rep ?? 2)); t.needsUpdate = true; mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); } else mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const m = new THREE.Mesh(geo, mat); m.position.set(0, 0, -0.35); m.receiveShadow = true; const gr = new THREE.Group(); gr.position.set(o.x ?? 0, 0, z); gr.rotation.y = o.ry ?? 0; gr.add(m); parent.add(gr);
  k.at(o.x ?? 0, 0, z, o.ry ?? 0, () => {
    const ph = o.ph ?? 1.25, pc = o.panel ?? trim;
    const free = (x: number, hw: number) => !holes.some((q) => q.y - q.h / 2 < ph && Math.abs(q.x - x) < q.w / 2 + hw);
    const n = Math.max(1, Math.round(w / 0.95)), pw = w / n;
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * pw; if (!free(x, pw / 2)) continue; k.b(pw, ph, 0.05, pc, x, ph / 2, 0.02); k.rb(pw - 0.22, ph - 0.5, 0.05, shade(pc, 0.14), x, ph / 2 + 0.05, 0.05, [0, 0, 0], 0.02); k.b(pw - 0.38, ph - 0.66, 0.04, shade(pc, -0.08), x, ph / 2 + 0.05, 0.065); k.rb(pw, 0.07, 0.13, shade(trim, 0.1), x, ph + 0.03, 0.06, [0, 0, 0], 0.02); k.b(pw, 0.2, 0.1, shade(trim, -0.12), x, 0.1, 0.05); }
    k.rb(w, 0.14, 0.2, trim, 0, h - 0.1, 0.1, [0, 0, 0], 0.03); k.rb(w, 0.08, 0.3, shade(trim, 0.1), 0, h - 0.24, 0.05, [0, 0, 0], 0.02); for (let x = -w / 2 + 0.15; x < w / 2; x += 0.34) k.b(0.13, 0.11, 0.12, shade(trim, 0.14), x, h - 0.34, 0.07);
    for (const q of holes) if (q.y - q.h / 2 > 0.1) frame(k, q, trim); else door(k, q, trim);
  });
  return gr;
}
/** the joinery of a window in a wall: architrave, sashes set back in the opening, bars, a sill on brackets */
export function frame(k: Bake, q: Hole, c: string) {
  const a = q.w / 2, y0 = q.y - q.h / 2, y1 = q.y + q.h / 2 - (q.arch ? a : 0), H = y1 - y0, l = shade(c, 0.12);
  for (const s of [-1, 1]) { k.rb(0.13, H + 0.06, 0.12, c, q.x + s * (a + 0.05), y0 + H / 2, 0.05, [0, 0, 0], 0.03); k.b(0.06, H, 0.07, l, q.x + s * (a - 0.03), y0 + H / 2, -0.17); k.rb(0.09, 0.2, 0.16, c, q.x + s * (a - 0.1), y0 - 0.2, 0.08); }
  if (q.arch) { k.torus(a + 0.05, 0.065, c, q.x, y1, 0.05, [0, 0, 0], Math.PI); k.torus(a * 0.5, 0.02, l, q.x, y1, -0.17, [0, 0, 0], Math.PI); k.torus(a - 0.03, 0.03, l, q.x, y1, -0.17, [0, 0, 0], Math.PI); for (let i = 1; i < 6; i++) { const t = (i * Math.PI) / 6; k.rod([q.x + 0.5 * a * Math.cos(t), y1 + 0.5 * a * Math.sin(t), -0.17], [q.x + a * Math.cos(t), y1 + a * Math.sin(t), -0.17], 0.018, l); } k.rb(0.2, 0.26, 0.18, shade(c, 0.2), q.x, y1 + a + 0.1, 0.06); } else { k.rb(q.w + 0.36, 0.16, 0.2, c, q.x, y1 + 0.1, 0.06, [0, 0, 0], 0.03); k.b(q.w, 0.06, 0.07, l, q.x, y1 - 0.03, -0.17); }
  const nx = Math.max(2, Math.round(q.w / 0.5)), ny = Math.max(2, Math.round(H / 0.62)); for (let i = 1; i < nx; i++) k.b(i * 2 === nx ? 0.06 : 0.032, H, 0.05, l, q.x - a + (i * q.w) / nx, y0 + H / 2, -0.17); for (let j = 0; j <= ny; j++) k.b(q.w, j ? 0.032 : 0.07, 0.05, l, q.x, y0 + (j * H) / ny, -0.17);
  k.rb(q.w + 0.42, 0.08, 0.4, shade(c, 0.2), q.x, y0 - 0.05, 0.08, [0, 0, 0], 0.03);
}
/** an open doorway's frame */
export function door(k: Bake, q: Hole, c: string) { const a = q.w / 2, y1 = q.y + q.h / 2 - (q.arch ? a : 0); for (const s of [-1, 1]) { k.rb(0.18, y1, 0.16, c, q.x + s * (a + 0.07), y1 / 2, 0.06, [0, 0, 0], 0.03); k.b(0.06, y1, 0.35, shade(c, -0.1), q.x + s * (a - 0.02), y1 / 2, -0.17); } if (q.arch) { k.torus(a + 0.07, 0.09, c, q.x, y1, 0.06, [0, 0, 0], Math.PI); k.rb(0.24, 0.3, 0.2, shade(c, 0.2), q.x, y1 + a + 0.1, 0.06); } else { k.rb(q.w + 0.5, 0.2, 0.24, c, q.x, y1 + 0.12, 0.07, [0, 0, 0], 0.03); k.rb(q.w + 0.66, 0.07, 0.32, shade(c, 0.16), q.x, y1 + 0.25, 0.08, [0, 0, 0], 0.02); } }
/** a ceiling of boards between beams */
export function ceiling(k: Bake, w: number, z0: number, z1: number, h: number, board: string, beam: string, step = 1.7) { for (let x = -w / 2; x < w / 2; x += 0.5) k.b(0.47, 0.05, z1 - z0, shade(board, 0.1 * (k.q() - 0.5)), x + 0.25, h + 0.1, (z0 + z1) / 2); for (let z = z0 + step / 2; z < z1; z += step) { k.rb(w, 0.3, 0.26, beam, 0, h - 0.06, z, [0, 0, 0], 0.03); } for (const x of [-w * 0.25, w * 0.25]) k.rb(0.24, 0.24, z1 - z0, shade(beam, -0.1), x, h - 0.02, (z0 + z1) / 2, [0, 0, 0], 0.03); }
/** a lamp on a cord: y is the shade */
export function pendant(k: Bake, x: number, y: number, z: number, top: number, col: string, s = 1) { k.rod([x, y, z], [x, top, z], 0.014 * s, '#4a4058'); k.cyl(0.05 * s, 0.08 * s, 0.1 * s, '#d8a850', x, y + 0.16 * s, z, 14, [0, 0, 0], 'gloss'); k.lathe([[0.07 * s, 0.12 * s], [0.14 * s, 0.1 * s], [0.34 * s, -0.08 * s], [0.38 * s, -0.16 * s]], col, x, y, z, 'gloss', 26); k.torus(0.38 * s, 0.018 * s, shade(col, -0.2), x, y - 0.16 * s, z, [Math.PI / 2, 0, 0]); k.ball(0.11 * s, '#ffe9b0', x, y - 0.1 * s, z, [1, 1, 1], 14, [0, 0, 0], 'glow'); }
/** a potted plant with bent leaves */
export function plant(k: Bake, x: number, y: number, z: number, s: number, pot: string, leaf = '#6fb07a', n = 13) { k.lathe([[0.13 * s, 0], [0.2 * s, 0.3 * s], [0.23 * s, 0.3 * s], [0.23 * s, 0.37 * s], [0.18 * s, 0.37 * s], [0.16 * s, 0.31 * s], [0, 0.31 * s]], pot, x, y, z, 'gloss', 20); for (let i = 0; i < n; i++) { const a = i * 2.4, R = (0.22 + 0.16 * ((i * 0.618) % 1)) * s, H = (0.75 + 0.45 * ((i * 0.377) % 1)) * s, c = shade(leaf, 0.3 * (((i * 0.53) % 1) - 0.5)); for (let j = 0; j < 4; j++) { const u = j / 3, px = x + R * Math.pow(u, 1.6) * 1.5 * Math.cos(a), pz = z + R * Math.pow(u, 1.6) * 1.5 * Math.sin(a), py = y + 0.3 * s + H * (u - 0.28 * u * u * u); k.ball(0.13 * s * (1 - 0.45 * Math.abs(u - 0.5)), c, px, py, pz, [0.75, 1.25, 0.3], 8, [0.2, -a + Math.PI / 2, -0.35 * u]); } } }
/** a chair with a slatted back, looking towards +z */
export function chair(k: Bake, x: number, z: number, ry: number, col: string, s = 1) { k.at(x, 0, z, ry, () => { k.rb(0.5, 0.07, 0.48, col, 0, 0.5, 0); k.rb(0.44, 0.06, 0.42, '#d87464', 0, 0.56, 0); for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.cyl(0.025, 0.035, 0.5, shade(col, -0.15), a * 0.2, 0.25, b * 0.19, 8); for (const a of [-1, 1]) k.rb(0.05, 0.72, 0.05, shade(col, -0.1), a * 0.21, 0.86, -0.21); for (let i = 0; i < 3; i++) k.rb(0.4, 0.08, 0.03, col, 0, 0.78 + i * 0.17, -0.21); k.b(0.38, 0.03, 0.03, shade(col, -0.2), 0, 0.2, 0.19); }, s); }
/** a desk lamp with a green glass shade */
export function bankLamp(k: Bake, x: number, y: number, z: number) { k.cyl(0.1, 0.13, 0.04, '#d8a850', x, y + 0.02, z, 18, [0, 0, 0], 'gloss'); k.cyl(0.016, 0.016, 0.3, '#d8a850', x, y + 0.18, z, 8, [0, 0, 0], 'gloss'); k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 18, 1, true, 0, Math.PI), '#4f9c74', [x, y + 0.31, z], [0, -Math.PI / 2, Math.PI / 2], [1, 1, 1], 'gloss'); k.b(0.34, 0.02, 0.12, '#fff0b8', x, y + 0.31, z, [0, 0, 0], 'glow'); }
/** a pile of books lying flat */
export function pile(k: Bake, x: number, y: number, z: number, n: number, s = 1) { const q = k.q; let h = y; for (let i = 0; i < n; i++) { const t = (0.08 + 0.05 * q()) * s, w = (0.44 + 0.16 * q()) * s, r = 0.7 * (q() - 0.5), c = pick(BOOKS, q()), px = x + 0.05 * (q() - 0.5); k.at(px, h + t / 2, z, r, () => { k.b(w, t * 0.16, w * 0.72, c, 0, t * 0.42, 0); k.b(w, t * 0.16, w * 0.72, c, 0, -t * 0.42, 0); k.b(0.02, t, w * 0.72, c, -w / 2, 0, 0); k.b(w * 0.94, t * 0.7, w * 0.66, '#f4ead4', 0.01, 0, 0); k.b(0.03, t * 1.02, 0.02, shade(c, 0.4), w * 0.3, 0, w * 0.35); }); h += t; } }
/** a house with a tiled roof, framed windows, shutters, a door, a chimney; the front towards +z */
export function house(k: Bake, x: number, y: number, z: number, w: number, h: number, d: number, wallC: string, roofC: string, seed: number, ry = 0, lit = 0.45) {
  const q = rng(seed); k.at(x, y, z, ry, () => {
    k.b(w, h, d, wallC, 0, h / 2, 0); k.b(w + 0.08, 0.22, d + 0.08, shade(wallC, -0.3), 0, 0.11, 0); const rh = w * 0.42; k.prism(w, rh, d, shade(wallC, -0.05), 0, h, 0); const sl = Math.hypot(w / 2 + 0.16, rh + 0.13), an = Math.atan2(rh + 0.13, w / 2 + 0.16), nr = Math.max(4, Math.round(sl / 0.2));
    for (const s of [-1, 1]) for (let i = 0; i < nr; i++) { const u = (i + 0.5) / nr; k.b(sl / nr + 0.05, 0.05, d + 0.3, shade(roofC, 0.14 * (q() - 0.5) - (i % 2) * 0.07), s * (w / 2 + 0.16) * (1 - u), h - 0.1 + (rh + 0.16) * u + 0.03, 0, [0, 0, -s * (an - 0.07)]); } k.rb(0.12, 0.1, d + 0.34, shade(roofC, -0.2), 0, h + rh + 0.1, 0); k.b(0.26, 0.8, 0.26, '#b86c58', w * 0.24, h + rh * 0.75, -d * 0.1); k.b(0.34, 0.08, 0.34, '#e4d4c0', w * 0.24, h + rh * 0.75 + 0.42, -d * 0.1);
    const n = Math.max(1, Math.round(w / 0.9)), fl = Math.max(1, Math.floor(h / 1.15)), cw = w / n; for (let j = 0; j < fl; j++) for (let i = 0; i < n; i++) { const X = -w / 2 + (i + 0.5) * cw, Y = 0.72 + j * 1.1; if (!j && i === Math.floor(n / 2)) { k.rb(0.5, 0.95, 0.06, '#f4ead8', X, 0.48, d / 2 + 0.02); k.rb(0.4, 0.86, 0.06, pick(['#5c8c9c', '#b86058', '#6c9c70'], q()), X, 0.44, d / 2 + 0.05); k.ball(0.03, '#e8c060', X + 0.13, 0.44, d / 2 + 0.1); k.b(0.62, 0.1, 0.3, '#c8c0b8', X, 0.04, d / 2 + 0.15); k.b(0.66, 0.06, 0.34, roofC, X, 1.02, d / 2 + 0.17, [0.3, 0, 0]); continue; } const on = q() < lit; k.b(0.46, 0.62, 0.05, '#f6eee0', X, Y, d / 2 + 0.02); k.b(0.36, 0.52, 0.02, on ? '#f8d070' : '#5c7ca8', X, Y, d / 2 + 0.05, [0, 0, 0], on ? 'glow' : 'gloss'); k.b(0.03, 0.52, 0.03, '#f6eee0', X, Y, d / 2 + 0.06); k.b(0.36, 0.03, 0.03, '#f6eee0', X, Y + 0.06, d / 2 + 0.06); k.b(0.54, 0.05, 0.16, '#e4d8c8', X, Y - 0.33, d / 2 + 0.07); if (cw > 0.84) for (const s of [-1, 1]) k.b(0.13, 0.6, 0.04, shade(roofC, -0.1), X + s * 0.31, Y, d / 2 + 0.03); if (q() < 0.5) for (let t = 0; t < 4; t++) k.ball(0.05, pick(['#ef7a6a', '#f5dc8a', '#f4a3b5'], q()), X - 0.18 + t * 0.12, Y - 0.27, d / 2 + 0.12, [1, 1, 1], 6); }
  });
}
/** a leafy tree: a trunk that forks, leaves in many clumps */
export function tree(k: Bake, x: number, y: number, z: number, s: number, leaf = '#6fb07a', seed = 1, fine = true) { const q = rng(seed); k.at(x, y, z, 0, () => { k.cyl(0.1, 0.19, 1.3, '#8a5c42', 0, 0.65, 0, 10); for (let i = 0; i < 4; i++) k.rod([0, 0.1, 0], [0.3 * Math.cos(i * 1.7), -0.03, 0.3 * Math.sin(i * 1.7)], 0.06, '#8a5c42'); for (let i = 0; i < 5; i++) { const a = i * 2.4; k.rod([0, 1.0 + 0.1 * i, 0], [0.6 * Math.cos(a), 1.75 + 0.14 * i, 0.55 * Math.sin(a)], 0.045, '#8a5c42'); } const n = fine ? 26 : 12; for (let i = 0; i < n; i++) { const a = i * 2.4, u = (i + 0.5) / n, r = 0.92 * Math.sin(Math.PI * (0.16 + 0.8 * u)), R = (0.3 + 0.16 * q()) * (fine ? 1 : 1.5); k.add(new THREE.IcosahedronGeometry(R, 2), shade(leaf, 0.34 * (u - 0.45) + 0.1 * (q() - 0.5)), [r * Math.cos(a) * 0.95, 1.55 + 1.55 * u, r * Math.sin(a) * 0.9], [q() * 3, q() * 3, 0], [1, 0.86, 1]); } }, s); }
/** ground with height: f(x, z) gives the height */
export function terrain(k: Bake, x0: number, x1: number, z0: number, z1: number, f: (x: number, z: number) => number, col: (x: number, z: number, h: number) => string, step = 0.5) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const before = k['parts'].matte.length; k.add(g, '#ffffff', [0, 0, 0]); const m = k['parts'].matte[before], q = m.attributes.position, c = m.attributes.color, cc = new THREE.Color(); for (let i = 0; i < q.count; i += 3) { cc.set(col((q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3, q.getY(i))); for (let j = 0; j < 3; j++) c.setXYZ(i + j, cc.r, cc.g, cc.b); }
}
/** a heap of cloud */
export function cloud3(k: Bake, x: number, y: number, z: number, s: number, seed = 1, c = '#f4f0f4') { const q = rng(seed); for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; k.ball((0.62 - 0.9 * u * u + 0.16 * q()) * s, c, x + u * 3.0 * s, y + (0.15 + 0.3 * q()) * s * (1 - 2 * Math.abs(u)), z + 0.5 * s * (q() - 0.5), [1, 0.82, 0.8], 16); } k.rb(2.6 * s, 0.34 * s, 0.9 * s, shade(c, -0.06), x, y - 0.28 * s, z, [0, 0, 0], 0.16 * s); }
/** a street seen from a window: two rows of houses going away, trees, hills */
export function town(k: Bake, z: number, y = -1.5, seed = 3) { const q = rng(seed), W = ['#ece0cc', '#e8b8a0', '#a8c4dc', '#ecd8a0', '#c4d8b8', '#e0c0d0'], R = ['#c8685c', '#8a7cb4', '#5c8ca4', '#b87858']; terrain(k, -30, 30, z - 44, z, (x, zz) => y - 0.1 + 1.2 * Math.max(0, (z - zz - 14) / 12) + 0.5 * Math.sin(x * 0.2 + zz * 0.1), (x, zz) => shade((Math.round(x / 2) + Math.round(zz / 2)) % 2 ? '#9cc488' : '#a8cc90', 0), 1.5); for (let r = 0; r < 4; r++) for (let i = -4; i <= 4; i++) { const w = 1.7 + 0.8 * q(); house(k, i * 2.9 + (r % 2) * 1.4 + q() * 0.5, y + [0, 0.1, 0.8, 1.6][r], z - 3.4 - r * 4.6, w, 2.0 + 1.5 * q(), 1.8, pick(W, q()), pick(R, q()), seed + r * 20 + i + 9, 0.3 * (q() - 0.5)); } for (let i = 0; i < 16; i++) tree(k, -13 + 26 * q(), y - 0.1, z - 2.2 - 14 * q(), 0.8 + 0.4 * q(), pick(['#7cb884', '#6caa7c', '#94c088'], q()), i + 2, false); for (const [x, s] of [[-9, 9], [6, 11], [16, 8]]) k.ball(1, '#9cc4a0', x, y, z - 42, [s, s * 0.5, 4], 26); }
/** a potion of small things for a shelf or table: bottles, tins, a mug, a box */
export function clutter(k: Bake, x0: number, x1: number, y: number, z: number, seed = 1, s = 1) { const q = rng(seed); let x = x0; while (x < x1) { const r = q(), c = pick(BOOKS, q()); if (r < 0.35) { k.lathe([[0.07 * s, 0], [0.075 * s, 0.17 * s], [0.03 * s, 0.23 * s], [0.03 * s, 0.29 * s], [0.0, 0.29 * s]], c, x + 0.08 * s, y, z, 'gloss', 14); k.cyl(0.035 * s, 0.035 * s, 0.05 * s, '#f4ead8', x + 0.08 * s, y + 0.3 * s, z, 10); k.cyl(0.078 * s, 0.078 * s, 0.07 * s, '#f6eee0', x + 0.08 * s, y + 0.09 * s, z, 14); x += 0.2 * s; } else if (r < 0.6) { k.cyl(0.09 * s, 0.09 * s, 0.2 * s, c, x + 0.1 * s, y + 0.1 * s, z, 16, [0, 0, 0], 'gloss'); k.cyl(0.095 * s, 0.095 * s, 0.03 * s, '#dcd4cc', x + 0.1 * s, y + 0.21 * s, z, 16, [0, 0, 0], 'gloss'); x += 0.24 * s; } else if (r < 0.8) { k.cyl(0.06 * s, 0.055 * s, 0.13 * s, c, x + 0.08 * s, y + 0.065 * s, z, 14, [0, 0, 0], 'gloss'); k.torus(0.04 * s, 0.012 * s, c, x + 0.15 * s, y + 0.065 * s, z, [0, 0, 0], 6.28, 'gloss'); x += 0.22 * s; } else { k.rb(0.26 * s, 0.17 * s, 0.2 * s, '#d8b088', x + 0.14 * s, y + 0.085 * s, z, [0, 0.3 * (q() - 0.5), 0], 0.01); k.b(0.27 * s, 0.03 * s, 0.07 * s, '#f0e0c0', x + 0.14 * s, y + 0.17 * s, z); x += 0.32 * s; } } }
/** a picture with thickness: both faces swell out like a cushion */
export function cushion(w: number, h: number, d: number, map: THREE.Texture, back: string) { const g = new THREE.Group(); for (const s of [1, -1]) { const p = new THREE.PlaneGeometry(w, h, 24, 24), a = p.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const u = (2 * a.getX(i)) / w, v = (2 * a.getY(i)) / h; a.setZ(i, s * d * Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)))); } p.computeVertexNormals(); const m = new THREE.Mesh(p, new THREE.MeshStandardMaterial(s > 0 ? { map, roughness: 0.45, alphaTest: 0.5, transparent: false } : { color: back, roughness: 0.5, side: THREE.BackSide, map, alphaTest: 0.5 })); m.castShadow = true; g.add(m); } return g; }

// ---------------------------------------------------------------- winter and sky (the scream film)
/** a real mountain: a ridged cone with rock below, a coat of snow above with a jagged hem; panel keeps a flat place for a face */
export function mountain3(k: Bake, x: number, y: number, z: number, w: number, h: number, seed: number, o: { rock?: string; snow?: string; line?: number; panel?: { y0: number; y1: number; hw: number; z: number }; n?: number } = {}) {
  const q = rng(seed), ph = Array.from({ length: 6 }, () => q() * 6.28), na = o.n ?? 84, nr = 26, pos: number[] = [], idx: number[] = [], rock = o.rock ?? '#9c98bc', snow = o.snow ?? '#eceef6';
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const u = i / nr, a = (j / na) * Math.PI * 2, rid = Math.abs(Math.sin(a * 2.5 + ph[0] + u * 1.2)) * 0.5 + Math.abs(Math.sin(a * 6 + ph[1] - u * 2.2)) * 0.27 + 0.16 * Math.sin(a * 13 + ph[2] + u * 7), r = (w / 2) * Math.pow(1 - u, 0.88) * (0.8 + 0.34 * rid * Math.min(1, 3.4 * (1 - u))); let X = x + r * Math.cos(a), Z = z + r * Math.sin(a) * 0.85; const Y = y + h * (u + 0.035 * Math.sin(a * 5 + ph[3] + u * 9) * (1 - u) * 2); const p = o.panel; if (p && Math.sin(a) > 0) { const d = Math.max(0, Math.min(1, Math.min((Y - p.y0) / 1.7, (p.y1 - Y) / 1.7, (p.hw + 0.6 - Math.abs(X - x)) / 1.9))), e = d * d * (3 - 2 * d), mid = (p.y0 + p.y1) / 2; if (e > 0) Z = Z * (1 - e) + (p.z - 0.05 * (X - x) ** 2 - 0.035 * (Y - mid) ** 2) * e; } pos.push(X, Y, Z); if (i < nr && j < na) { const v = i * (na + 1) + j; idx.push(v, v + na + 1, v + 1, v + 1, v + na + 1, v + na + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); const before = k['parts'].matte.length; k.add(f, '#ffffff', [0, 0, 0]); const m = k['parts'].matte[before], P = m.attributes.position, N = m.attributes.normal, C = m.attributes.color, cc = new THREE.Color();
  for (let i = 0; i < P.count; i += 3) { const X = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, Y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, v = (Y - y) / h, a = Math.atan2(P.getZ(i) - z, X - x), hem = (o.line ?? 0.36) + 0.07 * Math.sin(a * 9 + ph[4]) + 0.05 * Math.sin(a * 23 + ph[5]); const white = v > hem || Math.abs(N.getY(i)) > 0.8; cc.set(white ? shade(snow, 0.05 * (q() - 0.5)) : shade(rock, 0.18 * (q() - 0.5))); for (let j = 0; j < 3; j++) C.setXYZ(i + j, cc.r, cc.g, cc.b); }
}
/** a fir with drooping tiers, each with its load of snow */
export function fir(k: Bake, x: number, y: number, z: number, h: number, seed = 1, o: { leaf?: string; snow?: boolean; lights?: boolean } = {}) {
  const q = rng(seed), leaf = o.leaf ?? '#5c9c84'; k.at(x, y, z, q() * 6, () => { k.cyl(0.035, 0.065, 0.3, '#9a6a50', 0, 0.13, 0, 9); const n = 6; for (let i = 0; i < n; i++) { const u = i / n, R = 0.3 * Math.pow(1 - u, 0.8) + 0.03, yy = 0.2 + 0.68 * u, m = 9; for (let j = 0; j < m; j++) { const a = (j / m) * 6.283 + i * 0.35, rr = R * (0.88 + 0.24 * q()); k.add(new THREE.ConeGeometry(0.085 * (1.25 - 0.6 * u), rr, 5), shade(leaf, 0.2 * (q() - 0.5)), [rr * 0.46 * Math.cos(a), yy - 0.02, -rr * 0.46 * Math.sin(a)], [0, a, -Math.PI / 2 - 0.42], [1, 1, 1.35]); if (o.snow !== false && q() < 0.72) k.ball(0.05 * (1.2 - 0.5 * u), '#eaeef6', rr * 0.55 * Math.cos(a), yy + 0.022, -rr * 0.55 * Math.sin(a), [1.7, 0.5, 1.1], 8, [0, a, -0.4]); if (o.lights && q() < 0.6) k.ball(0.016, pick(['#ffd070', '#ff8878', '#a0e8ff', '#b8f0b0'], q()), rr * 0.95 * Math.cos(a), yy - 0.07, -rr * 0.95 * Math.sin(a), [1, 1, 1], 7, [0, 0, 0], 'glow'); } k.add(new THREE.ConeGeometry(R * 0.72, 0.22, 11), shade(leaf, -0.12), [0, yy + 0.05, 0]); } k.add(new THREE.ConeGeometry(0.05, 0.17, 8), o.snow === false ? leaf : '#eaeef6', [0, 0.97, 0]); }, h);
}
/** snow lying on the ground: gentle waves, flat near (0, 0) where people stand */
export const drift = (x: number, z: number, flat = 3.2) => { const d = Math.max(0, Math.hypot(x * 0.9, z > 0 ? z * 0.5 : z) - flat); const k = Math.min(1, d / 3); return k * (0.2 * Math.sin(x * 0.9 + 0.4 * z) + 0.16 * Math.sin(z * 1.3 - x * 0.35) + 0.2) + 0.014 * d * d * (Math.abs(x) > 4 ? 0.5 : 0.12); };
export function snowfield(k: Bake, f: (x: number, z: number) => number, o: { x?: number; z0?: number; z1?: number; col?: string; dark?: string; step?: number } = {}) { const q = rng(4), X = o.x ?? 24; terrain(k, -X, X, o.z0 ?? -34, o.z1 ?? 7, f, (x, z) => { const s = f(x + 0.3, z) - f(x - 0.3, z); return shade(s > 0.06 ? (o.dark ?? '#ccd6ec') : (o.col ?? '#e6eaf4'), 0.035 * (q() - 0.5)); }, o.step ?? 0.6); }
/** a log cabin under a thick roof of snow, icicles, a balcony, lit windows */
export function cabin(k: Bake, x: number, y: number, z: number, s: number, ry: number, seed = 1, wood = '#c08c60') {
  const q = rng(seed); k.at(x, y, z, ry, () => { k.b(2.5, 0.3, 1.8, '#a8a4b4', 0, 0.12, 0); for (let i = 0; i < 9; i++) { for (const d of [-1, 1]) k.cyl(0.095, 0.095, 2.66, shade(wood, 0.16 * (q() - 0.5)), 0, 0.34 + i * 0.165, d * 0.78, 9, [0, 0, Math.PI / 2]); for (const d of [-1, 1]) k.cyl(0.095, 0.095, 1.86, shade(wood, 0.16 * (q() - 0.5)), d * 1.17, 0.42 + i * 0.165, 0, 9, [Math.PI / 2, 0, 0]); } k.b(2.3, 1.5, 1.5, shade(wood, -0.3), 0, 1.0, 0); k.at(0, 0, 0, Math.PI / 2, () => { k.prism(1.7, 0.95, 2.3, shade(wood, -0.08), 0, 1.78, 0); });
    for (const d of [-1, 1]) { k.rb(3.0, 0.08, 1.5, '#7c5440', 0, 2.2, d * 0.56, [d * 0.79, 0, 0], 0.02); k.rb(3.04, 0.26, 1.5, '#eaeef6', 0, 2.34, d * 0.58, [d * 0.79, 0, 0], 0.12); for (let i = 0; i < 11; i++) k.add(new THREE.ConeGeometry(0.03, 0.14 + 0.2 * q(), 6), '#cfe4f8', [-1.4 + i * 0.28, 1.62, d * 1.16], [Math.PI, 0, 0], [1, 1, 1], 'gloss'); } k.rb(0.34, 1.0, 0.34, '#a8645a', 0.75, 2.75, -0.2); k.rb(0.44, 0.13, 0.44, '#eaeef6', 0.75, 3.28, -0.2, [0, 0, 0], 0.06);
    k.rb(0.56, 1.1, 0.08, '#7c5440', -0.55, 0.78, 0.89); k.ball(0.035, '#e8c060', -0.38, 0.78, 0.95, [1, 1, 1], 8, [0, 0, 0], 'gloss'); for (const wx of [0.25, 0.85]) { k.rb(0.5, 0.56, 0.06, '#f4ead8', wx, 1.0, 0.88); k.b(0.38, 0.44, 0.03, '#ffdc90', wx, 1.0, 0.92, [0, 0, 0], 'glow'); k.b(0.03, 0.44, 0.04, '#f4ead8', wx, 1.0, 0.93); k.b(0.38, 0.03, 0.04, '#f4ead8', wx, 1.0, 0.93); k.rb(0.54, 0.09, 0.16, '#eaeef6', wx, 0.72, 0.95, [0, 0, 0], 0.04); } for (let i = 0; i < 2; i++) k.rb(0.8, 0.13, 0.3, '#a8a4b4', -0.55, 0.06 + 0.1 * i, 1.2 - 0.2 * i); for (let i = 0; i < 8; i++) k.cyl(0.07, 0.07, 0.34, shade('#b88458', 0.2 * (q() - 0.5)), 1.5, 0.1 + 0.13 * Math.floor(i / 3), -0.3 + 0.15 * (i % 3), 8, [0, 0, Math.PI / 2]); }, s);
}
/** a hot-air balloon, gored and striped, with a wicker basket */
export function balloon3(a: string, b: string, parent: THREE.Object3D) { const g = new THREE.Group(), k = new Bake(); parent.add(g); const n = 16, prof: [number, number][] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; prof.push([0.85 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * u) * 0.999), 0.75) * (u < 0.35 ? 0.35 + u * 1.86 : 1), -0.75 + 1.95 * u]); } prof[14][0] = 0.02; for (let j = 0; j < n; j++) k.add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 2, (j / n) * Math.PI * 2, (Math.PI * 2) / n), j % 2 ? a : b, [0, 0, 0]); k.torus(0.84, 0.04, shade(a, -0.25), 0, 0.3, 0, [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const an = i * 1.571 + 0.78; k.rod([0.28 * Math.cos(an), -0.75, 0.28 * Math.sin(an)], [0.17 * Math.cos(an), -1.1, 0.17 * Math.sin(an)], 0.012, '#5a4a48'); } k.rb(0.36, 0.28, 0.36, '#c89468', 0, -1.22, 0, [0, 0, 0], 0.05); k.rb(0.42, 0.06, 0.42, '#8f6244', 0, -1.08, 0, [0, 0, 0], 0.03); k.ball(0.06, '#ffd070', 0, -0.86, 0, [0.8, 1.5, 0.8], 10, [0, 0, 0], 'glow'); k.build(g, { cast: false }); return g; }
/** a small jet plane, nose towards -x */
export function jet3(parent: THREE.Object3D) { const g = new THREE.Group(), k = new Bake(); parent.add(g); k.add(new THREE.CapsuleGeometry(0.17, 1.35, 10, 22), '#eef0f6', [0, 0, 0], [0, 0, Math.PI / 2], [1, 1, 1], 'gloss'); k.cyl(0.02, 0.165, 0.45, '#eef0f6', 0.98, 0.06, 0, 18, [0, 0, -Math.PI / 2 + 0.12]); for (const s of [-1, 1]) { k.rb(0.5, 0.04, 1.1, '#c4cce0', 0.18, -0.06, s * 0.6, [0, s * 0.42, 0], 0.02); k.rb(0.26, 0.03, 0.42, '#e8604c', 0.98, 0.08, s * 0.22, [0, s * 0.42, 0], 0.01); k.cyl(0.085, 0.075, 0.36, '#6a78a8', 0.02, -0.18, s * 0.46, 16, [0, 0, Math.PI / 2], 'gloss'); k.torus(0.085, 0.015, '#e8ecf4', -0.16, -0.18, s * 0.46, [0, Math.PI / 2, 0]); } k.rb(0.3, 0.42, 0.04, '#e8604c', 1.0, 0.3, 0, [0, 0, -0.35], 0.02); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.ball(0.032, '#4c6c9c', -0.52 + i * 0.15, 0.06, s * 0.16, [1, 1.3, 0.4], 8, [0, 0, 0], 'gloss'); k.ball(0.11, '#7cb4dc', -0.76, 0.07, 0, [0.8, 0.5, 1.1], 14, [0, 0, 0], 'gloss'); k.b(1.5, 0.03, 0.345, '#e8604c', 0, -0.04, 0); k.build(g); return g; }
/** a snowman with a hat, a scarf and stick arms; mood 1: looks sideways, caught */
export function snowman3(k: Bake, x: number, y: number, z: number, s: number, ry = 0, mood = 0) { k.at(x, y, z, ry, () => { const w = '#eef0f6'; k.ball(0.42, w, 0, 0.34, 0, [1, 0.86, 1], 24); k.ball(0.31, w, 0, 0.84, 0, [1, 0.92, 1], 24); k.ball(0.235, w, 0, 1.23, 0, [1, 0.95, 1], 24); for (const e of [-1, 1]) { k.ball(0.03, '#2a2230', e * 0.085 + mood * 0.03, 1.28, 0.205, [1, 1.2, 0.6], 10); if (mood) k.rb(0.1, 0.022, 0.02, '#2a2230', e * 0.085, 1.345, 0.2, [0, 0, -e * 0.35], 0.008); } k.add(new THREE.ConeGeometry(0.04, 0.26, 12), '#f0904c', [0.03, 1.21, 0.33], [Math.PI / 2, 0, -0.1]); for (let i = 0; i < 5; i++) k.ball(0.018, '#2a2230', -0.08 + i * 0.04, 1.11 + (mood ? -1 : 1) * 0.022 * ((i - 2) ** 2) * 0.4, 0.21, [1, 1, 0.6], 7); for (let i = 0; i < 3; i++) k.ball(0.03, '#3a3448', 0, 0.98 - i * 0.14, 0.27 + 0.03 * i, [1, 1, 0.6], 9); k.torus(0.2, 0.055, '#e8604c', 0, 1.04, 0, [Math.PI / 2, 0, 0]); k.rb(0.1, 0.34, 0.05, '#e8604c', 0.13, 0.88, 0.24, [0.1, 0, 0.12], 0.02); k.cyl(0.19, 0.2, 0.25, '#4a4468', 0, 1.56, -0.02, 20, [-0.08, 0, 0]); k.cyl(0.31, 0.31, 0.03, '#4a4468', 0, 1.44, -0.01, 22, [-0.08, 0, 0]); k.cyl(0.204, 0.206, 0.06, '#f0c860', 0, 1.48, -0.01, 20, [-0.08, 0, 0]); for (const e of [-1, 1]) { k.rod([e * 0.28, 0.9, 0], [e * 0.62, mood ? 1.22 : 1.1, 0.06], 0.02, '#8a5c42'); k.rod([e * 0.55, mood ? 1.15 : 1.06, 0.05], [e * 0.6, mood ? 1.36 : 1.25, 0.05], 0.014, '#8a5c42'); k.rod([e * 0.55, mood ? 1.15 : 1.06, 0.05], [e * 0.71, mood ? 1.15 : 1.0, 0.05], 0.014, '#8a5c42'); } }, s); }
/** a room with depth: back and side walls with real openings, beams over it; done() builds the shell without shadows and the things in it with */
export function deepRoom(g: THREE.Object3D, o: { W: number; B: number; H: number; floor: (k: Bake) => void; map: THREE.Texture; trim: string; panel?: string; holes?: Hole[]; left?: Hole[]; right?: Hole[]; beam?: string; board?: string; ph?: number }) {
  const k = new Bake(), pr = new Bake(), D = 4.5 - o.B, w = { panel: o.panel, ph: o.ph ?? 1.2 }; o.floor(k); ceiling(k, o.W, o.B, 4.5, o.H, o.board ?? '#e8dccc', o.beam ?? shade(o.trim, -0.15), 1.9); wall(k, g, o.W, o.H, o.B, o.map, '#fff', o.trim, o.holes ?? [], w); for (const s of [1, -1]) wall(k, g, D, o.H, o.B + D / 2, o.map, '#fff', o.trim, (s > 0 ? o.left : o.right) ?? [], { ...w, ry: (s * Math.PI) / 2, x: (-s * o.W) / 2 });
  return { k, pr, done: () => { k.build(g, { cast: false }); pr.build(g); } };
}
/** the view from a window in winter: a white valley, cabins, firs, mountains */
export function winterTown(k: Bake, z: number, y = -1.2, seed = 3) { const q = rng(seed); snowfield(k, (x, zz) => y + 0.25 * Math.sin(x * 0.4) + Math.max(0, z - zz - 10) * 0.1, { x: 26, z0: z - 34, z1: z - 0.4, step: 1.2 }); for (let i = 0; i < 9; i++) { const X = -9 + (i % 5) * 4.3 + q(), d = 4 + Math.floor(i / 5) * 6 + 2 * q(); cabin(k, X, y + Math.max(0, d - 10) * 0.1, z - d, 1.0, 0.5 * (q() - 0.5), seed + i); } for (let i = 0; i < 18; i++) { const d = 3 + 17 * q(); fir(k, -12 + 24 * q(), y + Math.max(0, d - 10) * 0.1, z - d, 2.2 + 1.6 * q(), i + seed); } mountain3(k, -7, y, z - 27, 20, 13, seed, { n: 50 }); mountain3(k, 8, y, z - 30, 22, 15, seed + 4, { n: 50 }); }

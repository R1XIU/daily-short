// The whale film's world (an original story and cast: PILES.md). Everything is built once; the shots switch the places
// on and move things with time. The places, far apart:
//   SEA     the open sea on a bright day: waves, a coral rowing boat, a rocky island with a lighthouse, gulls
//   PIER    the harbour: a plank pier with bunting, a striped fish stall, Mabel's boards, crates, the lighthouse behind
//   UNDER   under water: sun shafts and a sandy floor near the top; the same place goes dark for the deep
//   MOUTH   inside the humpback: a pink tongue, curtains of baleen, a throat far too small
//   BELLY1  the sperm whale's first stomach: thick muscle that squeezes; BELLY2 the second: a green pool of acid
//   CHART   two tall painted posters in a studio: the blue whale cut open, the sperm whale with a squid inside
//   DEPTH   a painted column of sea from the surface to 1,000 m
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, rng, smoothstep } from '../../engine/util';
import { SpaceSky } from '../tunnel/world';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const PAL = { mint: '#9fd8c4', peach: '#f6b89a', butter: '#f5dc8a', lilac: '#c3b1e1', coral: '#ef7a6a', cream: '#fbf3e4', ink: '#2a2230', sky: '#8fd3ee', rose: '#f4a3b5' };
export const SUN_DIR = V(-0.45, 0.62, 0.6).normalize();
export const SEA = V(0, 0, 0);
export const PIER = V(-800, 0, 0);
export const DECK = 1.3; // the pier's planks above the water
export const UNDER = V(800, 0, 0);
export const MOUTH = V(2000, 0, 0);
export const BELLY1 = V(2300, 0, 0);
export const BELLY2 = V(2600, 0, 0);
export const CHART = V(3000, 0, 0);
export const CHART2 = V(3100, 0, 0);
export const DEPTH = V(3400, 0, 0);
export const DEPTH_H = 40;

type Ctx = CanvasRenderingContext2D;
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const flat = (color: string, rough = 0.75, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness: rough, side });
const glowMat = (color: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
function text(c: Ctx, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
  c.font = `900 ${size}px Inter`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}
/** text shrunk to fit a width */
function fit(c: Ctx, s: string, x: number, y: number, size: number, w: number, color: string) {
  c.font = `900 ${size}px Inter`;
  const k = Math.min(1, w / c.measureText(s).width);
  text(c, s, x, y, size * k, color);
}
function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function board(w: number, h: number, px: number, draw: (c: Ctx, W: number, H: number) => void, parent: THREE.Object3D, pos: THREE.Vector3, emissive = 0) {
  const W = px, H = Math.round((px * h) / w);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true, alphaTest: 0.5, emissive: emissive > 0 ? '#ffffff' : '#000000', emissiveMap: emissive > 0 ? tex : null, emissiveIntensity: emissive });
  return mesh(new THREE.PlaneGeometry(w, h), m, parent, pos.x, pos.y, pos.z, false);
}
const HALO = canvasTexture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});

// ---------------------------------------------------------------- lofted bodies
/** one ring of a body: along x, its centre's height, its half height and half width */
type Ring = [x: number, y: number, ry: number, rz: number];
function ringAt(rs: Ring[], u: number): Ring {
  const n = rs.length - 1;
  const f = clamp01(u) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const t = f - i;
  const a = rs[Math.max(0, i - 1)], b = rs[i], c = rs[i + 1], d = rs[Math.min(n, i + 2)];
  return [0, 1, 2, 3].map((k) => {
    const v = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return k >= 2 ? Math.max(0.001, v) : v;
  }) as Ring;
}
/** a skin through the rings; u runs tail to head, v round from the top (a0..a1 of the turn: a half shell for a jaw) */
function loft(rs: Ring[], nu: number, nv: number, a0 = 0, a1 = 1) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const [x, y, ry, rz] = ringAt(rs, i / nu);
    for (let j = 0; j <= nv; j++) {
      const v = lerp(a0, a1, j / nv);
      const a = v * Math.PI * 2;
      pos.push(x, y + ry * Math.cos(a), rz * Math.sin(a));
      uv.push(i / nu, v);
    }
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const p = i * (nv + 1) + j, q = p + nv + 1;
      idx.push(p, p + 1, q, q, p + 1, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** a thin fin from an outline in the xy plane */
function fin(pts: [number, number][], th: number, color: string | THREE.Material) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(p[0], p[1])));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: th * 0.6, bevelThickness: th * 0.5, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -th / 2);
  return new THREE.Mesh(g, typeof color === 'string' ? flat(color) : color);
}

// ---------------------------------------------------------------- whale skins (u along x, v up; v and 1-v mirror)
type Kind = 'blue' | 'humpback' | 'sperm';
const SKINS: Record<Kind, { top: string; dot: string[]; belly: string }> = {
  blue: { top: '#7fa9de', dot: ['#a5c6ee', '#668fc6', '#93b8e6'], belly: '#d5e6f6' },
  humpback: { top: '#6a78b0', dot: ['#8593c8', '#56639a', '#7785bc'], belly: '#f4ecdf' },
  sperm: { top: '#a08fb8', dot: ['#b7a7cc', '#8a7aa4', '#ab9bc2'], belly: '#c5b7d6' },
};
function skin(kind: Kind, grooves: [number, number] | null, bellyV = 0.33, mouth?: (c: Ctx, W: number, H: number, m: (v: number) => number) => void) {
  return canvasTexture(2048, 1024, (c) => {
    const W = 2048, H = 1024;
    const r = rng(kind === 'blue' ? 3 : kind === 'sperm' ? 5 : 7);
    const k = SKINS[kind];
    c.fillStyle = k.top;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = k.dot[i % 3];
      c.globalAlpha = 0.65;
      c.beginPath();
      c.ellipse(r() * W, r() * H, 5 + r() * 18, 4 + r() * 9, 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    // the belly: a pale band with a wavy edge
    const edge = (x: number) => bellyV * H + 14 * Math.sin(x * 0.02) + 8 * Math.sin(x * 0.051);
    c.fillStyle = k.belly;
    c.beginPath();
    c.moveTo(0, edge(0));
    for (let x = 0; x <= W; x += 16) c.lineTo(x, edge(x));
    for (let x = W; x >= 0; x -= 16) c.lineTo(x, H - edge(x));
    c.fill();
    c.strokeStyle = PAL.ink;
    if (grooves) {
      // the throat's pleats
      c.lineWidth = 5;
      c.globalAlpha = 0.65;
      for (let i = 0; i <= 18; i++) {
        const y = lerp(bellyV + 0.025, 1 - bellyV - 0.025, i / 18) * H;
        c.beginPath();
        c.moveTo(grooves[0] * W + 60 * Math.abs(i / 9 - 1), y);
        c.lineTo(grooves[1] * W, y);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (kind === 'sperm') {
      // a prune's wrinkles along the back half, and round scars from the squids' suckers on the head
      c.lineWidth = 5;
      c.globalAlpha = 0.4;
      for (let i = 0; i < 120; i++) {
        let x = r() * W * 0.62, y = r() * H;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 5; j++) { x += 18 + r() * 22; y += (r() - 0.5) * 16; c.lineTo(x, y); }
        c.stroke();
      }
      c.globalAlpha = 0.5;
      c.strokeStyle = '#efe6f6';
      for (let i = 0; i < 34; i++) {
        c.beginPath();
        c.arc(W * (0.72 + r() * 0.27), r() * H, 8 + r() * 12, 0, 7);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.strokeStyle = PAL.ink;
    c.lineWidth = 9;
    if (mouth) for (const f of [(v: number) => v * H, (v: number) => (1 - v) * H]) mouth(c, W, H, f);
  });
}
/** a cartoon eye: a white ball, a pupil, a lid */
function eye(size: number, lid: string) {
  const g = new THREE.Group();
  mesh(new THREE.SphereGeometry(size, 20, 14), flat('#ffffff', 0.4), g).scale.z = 0.5;
  const p = mesh(new THREE.SphereGeometry(size * 0.5, 16, 12), new THREE.MeshBasicMaterial({ color: PAL.ink }), g, size * 0.12, -size * 0.05, size * 0.36);
  p.scale.z = 0.4;
  mesh(new THREE.SphereGeometry(size * 0.14, 8, 6), glowMat('#ffffff', 1.2), g, size * 0.28, size * 0.15, size * 0.56, false);
  const l = mesh(new THREE.SphereGeometry(size * 1.12, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), flat(lid), g);
  l.scale.z = 0.62;
  return g;
}

export interface Whale {
  g: THREE.Group;
  /** t drives the swim; amp its size; jaw 0..1 opens the mouth (sperm only) */
  swim: (t: number, amp?: number, jaw?: number) => void;
}
/** a whole whale, head towards +x, about `len` metres long */
function whale(kind: Kind, len: number, parent: THREE.Object3D): Whale {
  const g = new THREE.Group();
  parent.add(g);
  const L = len / 10; // the rings are drawn for a 10 m whale
  const R: Record<Kind, Ring[]> = {
    blue: [[-5, 0.1, 0.05, 0.04], [-4.4, 0.1, 0.16, 0.1], [-3.4, 0.08, 0.32, 0.22], [-2.2, 0.02, 0.52, 0.42], [-0.8, 0, 0.7, 0.64], [0.8, 0, 0.78, 0.76], [2.2, -0.04, 0.74, 0.78], [3.4, -0.06, 0.6, 0.68], [4.3, -0.05, 0.4, 0.5], [4.85, -0.03, 0.2, 0.26], [5, -0.02, 0.03, 0.03]],
    humpback: [[-5, 0.15, 0.06, 0.05], [-4.3, 0.15, 0.22, 0.14], [-3.2, 0.12, 0.5, 0.36], [-1.8, 0.02, 0.88, 0.76], [-0.3, -0.04, 1.12, 1.05], [1.2, -0.06, 1.14, 1.1], [2.6, -0.06, 0.98, 0.98], [3.8, 0, 0.66, 0.74], [4.7, 0.05, 0.32, 0.4], [5, 0.05, 0.04, 0.04]],
    sperm: [[-5, 0.1, 0.06, 0.05], [-4.3, 0.1, 0.22, 0.14], [-3.2, 0.06, 0.5, 0.36], [-1.8, 0, 0.84, 0.72], [-0.4, 0, 1.02, 0.92], [1.0, 0.06, 1.02, 0.9], [2.2, 0.14, 0.98, 0.84], [3.4, 0.2, 0.96, 0.78], [4.4, 0.22, 0.88, 0.68], [4.9, 0.24, 0.62, 0.46], [5, 0.24, 0.05, 0.05]],
  };
  const rings = R[kind].map((q) => q.map((x) => x * L) as Ring);
  const tex = kind === 'sperm'
    ? skin('sperm', null, 0.4)
    : skin(kind, kind === 'blue' ? [0.5, 0.95] : [0.48, 0.95], 0.31, (c, W, _H, m) => {
        // the mouth's long line, turning down below the eye
        c.beginPath();
        c.moveTo(W, m(0.27));
        c.quadraticCurveTo(W * 0.86, m(0.2), W * 0.76, m(0.27));
        c.quadraticCurveTo(W * 0.74, m(0.3), W * 0.735, m(0.33));
        c.stroke();
      });
  const bodyG = loft(rings, 72, 40);
  const base = Float32Array.from((bodyG.attributes.position as THREE.BufferAttribute).array);
  const body = mesh(bodyG, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), g);
  body.frustumCulled = false;
  const top = SKINS[kind].top;
  // the tail's flukes, flat, on their own pivot
  const tail = new THREE.Group();
  g.add(tail);
  for (const s of [-1, 1]) {
    const f = fin([[0.25, 0], [0.05, 0.5], [-0.5, 1.25], [-0.62, 1.3], [-0.5, 0.75], [-0.42, 0.02]], 0.06, top);
    f.scale.set(L, L * s, L);
    f.rotation.x = Math.PI / 2;
    f.castShadow = true;
    if (s < 0) (f.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    tail.add(f);
  }
  // flippers: the humpback's are long and white
  const flips: THREE.Object3D[] = [];
  const FL: Record<Kind, { x: number; y: number; z: number; l: number; w: number; col: string }> = {
    blue: { x: 2.2, y: -0.35, z: 0.65, l: 1.2, w: 0.34, col: '#8db3e2' },
    humpback: { x: 1.7, y: -0.5, z: 0.95, l: 3.0, w: 0.5, col: '#f4ecdf' },
    sperm: { x: 1.3, y: -0.6, z: 0.75, l: 0.95, w: 0.5, col: '#9484ae' },
  };
  const q = FL[kind];
  for (const s of [-1, 1]) {
    const f = fin([[q.w / 2, 0], [q.w * 0.35, q.l * 0.6], [-q.w * 0.5, q.l], [-q.w * 0.75, q.l * 0.75], [-q.w / 2, 0]], 0.07, new THREE.MeshStandardMaterial({ color: q.col, roughness: 0.7, side: THREE.DoubleSide }));
    f.castShadow = true;
    const p = new THREE.Group();
    p.position.set(q.x * L, q.y * L, s * q.z * L);
    p.scale.setScalar(L);
    f.rotation.x = s * (Math.PI / 2 + 0.55);
    p.add(f);
    p.userData.s = s;
    g.add(p);
    flips.push(p);
  }
  // a small fin on the back (a row of bumps on the sperm whale)
  if (kind === 'sperm') for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry((0.2 - i * 0.025) * L, 12, 8), flat(top), g, (-1.7 - i * 0.42) * L, (0.86 - i * 0.12) * L, 0);
  else {
    const f = fin([[0.35, -0.1], [0, 0.18], [-0.32, 0.3], [-0.22, 0.05], [-0.25, -0.1]], 0.06, top);
    f.scale.setScalar(L * (kind === 'blue' ? 0.8 : 1.1));
    f.position.set((kind === 'blue' ? -2.6 : -1.6) * L, (kind === 'blue' ? 0.45 : 0.9) * L, 0);
    g.add(f);
  }
  // the humpback's knobbly head
  if (kind === 'humpback') {
    const r = rng(4);
    for (let i = 0; i < 26; i++) {
      const u = 0.8 + r() * 0.17, a = (r() - 0.5) * 2.2;
      const [x, y, ry, rz] = ringAt(rings, u);
      mesh(new THREE.SphereGeometry(0.075 * L, 8, 6), flat('#8a97c8'), g, x, y + ry * Math.cos(a), rz * Math.sin(a), false);
    }
  }
  const ex: Record<Kind, [number, number]> = { blue: [0.735, 1.22], humpback: [0.735, 1.3], sperm: [0.68, 1.75] };
  for (const s of [-1, 1]) {
    const [x, y, ry, rz] = ringAt(rings, ex[kind][0]);
    const a = ex[kind][1];
    const e = eye((kind === 'blue' ? 0.13 : 0.16) * L, top);
    e.position.set(x, y + ry * Math.cos(a), s * rz * Math.sin(a) * 0.99);
    if (s < 0) e.rotation.y = Math.PI, e.scale.x = -1;
    g.add(e);
  }
  // the sperm whale's narrow lower jaw with its row of teeth
  let jaw: THREE.Group | null = null;
  if (kind === 'sperm') {
    jaw = new THREE.Group();
    jaw.position.set(1.7 * L, -0.72 * L, 0);
    g.add(jaw);
    const jr: Ring[] = [[-0.3, 0, 0.16, 0.3], [0.5, -0.02, 0.15, 0.2], [1.5, 0, 0.12, 0.13], [2.3, 0.02, 0.11, 0.13], [2.45, 0.02, 0.02, 0.02]];
    mesh(loft(jr.map((k) => k.map((x) => x * L) as Ring), 24, 16), flat('#d9cbe4'), jaw);
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.04 * L, 0.17 * L, 8), flat('#fffaf0', 0.4), jaw, (0.55 + i * 0.165) * L, 0.17 * L, s * 0.075 * L, false);
    // the pink roof of the mouth, seen when the jaw drops
    const roof = mesh(new THREE.BoxGeometry(2.5 * L, 0.06 * L, 0.3 * L), flat('#f4a3b5'), g, 2.95 * L, -0.74 * L, 0, false);
    roof.rotation.z = 0.015;
  }
  const swim = (t: number, amp = 1, jw = 0) => {
    const bend = (x: number) => {
      const w = Math.pow(clamp01((1.5 * L - x) / (6.5 * L)), 1.6);
      return amp * w * 0.75 * L * Math.sin(t * 2.2 + (x / L) * 0.42);
    };
    const p = bodyG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, base[i * 3 + 1] + bend(base[i * 3]));
    p.needsUpdate = true;
    const xt = -4.8 * L;
    tail.position.set(xt, 0.12 * L + bend(xt), 0);
    tail.rotation.z = Math.atan2(bend(xt + 0.4 * L) - bend(xt), 0.4 * L) + amp * 0.35 * Math.cos(t * 2.2 - 2);
    for (const f of flips) f.rotation.x = (f.userData.s as number) * (0.15 * Math.sin(t * 1.4) - 0.05);
    if (jaw) jaw.rotation.z = -0.62 * clamp01(jw);
  };
  swim(0);
  return { g, swim };
}

/** the humpback coming straight up with its mouth open: two half shells on a hinge, pink inside, on a pillar of body */
function lunge(parent: THREE.Object3D) {
  const g = new THREE.Group();
  parent.add(g);
  const pink = new THREE.MeshStandardMaterial({ color: '#f29aaa', roughness: 0.6, side: THREE.DoubleSide });
  const outer = (tex: THREE.Texture) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide });
  const mk = (rs: Ring[], tex: THREE.Texture) => {
    const j = new THREE.Group();
    g.add(j);
    // drawn along x, stood up: x -> y, y -> +x (outwards)
    const inner = rs.map(([x, y, a, b]) => [x * 0.985, y, a * 0.93, b * 0.93] as Ring);
    const s = new THREE.Group();
    s.rotation.z = Math.PI / 2;
    s.scale.y = -1;
    mesh(loft(rs, 30, 26, -0.25, 0.25), outer(tex), s);
    mesh(loft(inner, 30, 26, -0.25, 0.25), pink, s);
    j.add(s);
    // the lips
    for (const sd of [-1, 1]) {
      const pts = Array.from({ length: 20 }, (_, i) => { const q = ringAt(rs, i / 19); return V(q[0], q[1], sd * q[3] * 0.97); });
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.09, 8), flat('#f7b9c2'), s);
    }
    return { j, s };
  };
  const up: Ring[] = [[0, 0, 1.75, 1.85], [1.6, 0, 1.7, 1.8], [3.2, 0, 1.4, 1.45], [4.6, 0, 0.9, 0.95], [5.6, 0, 0.42, 0.5], [5.9, 0, 0.05, 0.05]];
  const lo: Ring[] = [[0, 0, 1.75, 1.85], [1.4, 0, 2.2, 2.0], [2.9, 0, 2.1, 1.75], [4.4, 0, 1.4, 1.15], [5.4, 0, 0.62, 0.6], [5.8, 0, 0.05, 0.05]];
  const A = mk(up, skinJaw('humpback', false));
  const B = mk(lo, skinJaw('humpback', true));
  B.j.rotation.y = Math.PI;
  // knobs on the upper jaw, baleen along its rim
  const r = rng(9);
  for (let i = 0; i < 22; i++) {
    const q = ringAt(up, 0.15 + r() * 0.75), a = (r() - 0.5) * 2.2;
    mesh(new THREE.SphereGeometry(0.13, 8, 6), flat('#8a97c8'), A.s, q[0], q[2] * Math.cos(a), q[3] * Math.sin(a), false);
  }
  for (const sd of [-1, 1])
    for (let i = 0; i < 26; i++) {
      const q = ringAt(up, 0.08 + (i / 26) * 0.8);
      const h = 0.75 * Math.sin(Math.PI * (0.2 + 0.7 * (i / 26)));
      mesh(new THREE.BoxGeometry(0.07, h, 0.1), flat(i % 2 ? '#e8d2a4' : '#d4b986', 0.9), A.s, q[0], -h / 2 + 0.05, sd * q[3] * 0.86, false);
    }
  for (const sd of [-1, 1]) {
    const e = eye(0.24, SKINS.humpback.top);
    e.position.set(0.55, -0.4, sd * 1.84);
    if (sd < 0) e.rotation.y = Math.PI;
    g.add(e);
  }
  // the body below, and its long white flippers
  const bodyR: Ring[] = [[-10, 0, 1.2, 1.1], [-6, 0, 1.9, 1.9], [-2.5, 0, 2.0, 2.0], [0.15, 0, 1.75, 1.85]];
  const b = mesh(loft(bodyR, 20, 32), outer(skin('humpback', [0, 1], 0.3)), g);
  b.rotation.z = Math.PI / 2;
  b.scale.y = -1;
  const flips: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const f = fin([[0.6, 0], [0.5, 2.6], [-0.4, 4.4], [-0.8, 3.4], [-0.6, 0]], 0.18, new THREE.MeshStandardMaterial({ color: '#f4ecdf', roughness: 0.7, side: THREE.DoubleSide }));
    f.position.set(s * 1.6, -2.2, 0.6);
    f.castShadow = true;
    f.userData.s = s;
    g.add(f);
    flips.push(f);
  }
  return {
    g,
    set: (open: number, t: number) => {
      A.j.rotation.z = -0.62 * open;
      B.j.rotation.z = -0.62 * open;
      for (const f of flips) f.rotation.z = -(f.userData.s as number) * (0.95 + 0.12 * Math.sin(t * 5));
    },
  };
}
function skinJaw(kind: Kind, pleats: boolean) {
  return canvasTexture(1024, 1024, (c) => {
    const k = SKINS[kind];
    const r = rng(12);
    c.fillStyle = pleats ? k.belly : k.top;
    c.fillRect(0, 0, 1024, 1024);
    if (!pleats) for (let i = 0; i < 260; i++) {
      c.fillStyle = k.dot[i % 3];
      c.beginPath();
      c.ellipse(r() * 1024, r() * 1024, 6 + r() * 16, 5 + r() * 9, 0, 0, 7);
      c.fill();
    }
    else {
      c.strokeStyle = PAL.ink;
      c.globalAlpha = 0.7;
      c.lineWidth = 5;
      for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(0, i * 25.6 + 12); c.lineTo(990, i * 25.6 + 12); c.stroke(); }
    }
  }, [1, 1]);
}

// ---------------------------------------------------------------- the squid
const SQ = '#f08a86';
function squid(parent: THREE.Object3D) {
  const g = new THREE.Group(); // the mantle's tip towards +x, the arms trail to -x
  parent.add(g);
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(512, 512, (c) => {
    const r = rng(8);
    c.fillStyle = SQ;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { c.fillStyle = ['#f7b0a6', '#d96c70', '#f9c4b4'][i % 3]; c.beginPath(); c.arc(r() * 512, r() * 512, 3 + r() * 8, 0, 7); c.fill(); }
  }), roughness: 0.5 });
  mesh(loft([[-0.1, 0, 0.42, 0.42], [0.5, 0, 0.56, 0.56], [1.4, 0, 0.5, 0.5], [2.2, 0, 0.28, 0.28], [2.7, 0, 0.03, 0.03]], 24, 24), m, g);
  mesh(new THREE.SphereGeometry(0.44, 20, 14), m, g, -0.35, 0, 0);
  for (const s of [-1, 1]) {
    const f = fin([[2.6, 0], [2.0, 0.75], [1.5, 0.7], [1.2, 0.2]], 0.05, SQ);
    f.scale.y = s;
    (f.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    g.add(f);
    const e = eye(0.24, SQ);
    e.position.set(-0.4, 0.08, s * 0.38);
    if (s < 0) e.rotation.y = Math.PI, e.scale.x = -1;
    g.add(e);
  }
  const arms: { m: THREE.Mesh; a: number; l: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const long = i === 2 || i === 7;
    const o = mesh(new THREE.BufferGeometry(), m, g);
    o.frustumCulled = false;
    arms.push({ m: o, a: (i / 10) * Math.PI * 2, l: long ? 4.6 : 2.5 });
  }
  const set = (t: number) => {
    for (const { m: o, a, l } of arms) {
      const pts = Array.from({ length: 7 }, (_, i) => {
        const u = i / 6;
        const w = 0.35 * u * Math.sin(t * 5 - u * 5 + a * 2);
        const rr = 0.25 + 0.35 * Math.sin(u * 2.6);
        return V(-0.5 - l * u, Math.cos(a) * rr + w, Math.sin(a) * rr + w * 0.5);
      });
      o.geometry.dispose();
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, l > 3 ? 0.055 : 0.1, 7);
      const p = tg.attributes.position as THREE.BufferAttribute;
      // taper towards the tip
      const c = new THREE.CatmullRomCurve3(pts);
      for (let i = 0; i <= 20; i++) {
        const q = c.getPointAt(i / 20);
        const k = l > 3 && i > 17 ? 1.9 : 1 - 0.75 * (i / 20);
        for (let j = 0; j <= 7; j++) { const n = i * 8 + j; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k); }
      }
      o.geometry = tg;
    }
  };
  set(0);
  return { g, set };
}

// ---------------------------------------------------------------- small props
function rowBoat(parent: THREE.Object3D) {
  const g = new THREE.Group(); // the bow towards +z
  parent.add(g);
  const rs: Ring[] = [[-1.6, 0.55, 0.45, 0.5], [-0.8, 0.52, 0.68, 0.72], [0.2, 0.52, 0.72, 0.78], [1.1, 0.58, 0.62, 0.55], [1.75, 0.72, 0.4, 0.12]];
  const strakes = canvasTexture(256, 512, (c) => {
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 8 === 0 || i % 8 === 7 ? PAL.cream : i % 2 ? '#ef7a6a' : '#f08c7a'; c.fillRect(0, i * 32, 256, 32); c.fillStyle = PAL.ink; c.globalAlpha = 0.55; c.fillRect(0, i * 32, 256, 3); c.globalAlpha = 1; }
  }, [1, 1]);
  strakes.repeat.set(1, 2);
  const h = new THREE.Group();
  h.rotation.y = -Math.PI / 2;
  g.add(h);
  mesh(loft(rs, 26, 24, 0.25, 0.75), new THREE.MeshStandardMaterial({ map: strakes, roughness: 0.6, side: THREE.DoubleSide }), h);
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 14 }, (_, i) => { const q = ringAt(rs, i / 13); return V(q[0], q[1], s * q[3]); });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.05, 8), flat(PAL.butter), h);
  }
  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20), flat('#e6b98c'), h, -1.6, 0.35, 0).scale.set(0.12, 8, 1);
  const fl = mesh(new THREE.BoxGeometry(2.5, 0.05, 1.05), flat('#e6b98c'), h, -0.1, 0.12, 0);
  void fl;
  mesh(new THREE.BoxGeometry(0.3, 0.07, 1.4), flat('#f0cda2'), h, -0.7, 0.42, 0);
  const oars: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const o = new THREE.Group();
    g.add(o);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), flat('#f0cda2'), o, 0, 0, 0).rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.6, 0.05, 0.24), flat(PAL.cream), o, s * 1.35, 0, 0);
    o.userData.s = s;
    oars.push(o);
  }
  return { g, oars };
}
function boneFish(parent: THREE.Object3D, k = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(k);
  parent.add(g);
  const b = flat('#fffaf0', 0.6);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), b, g).rotation.z = Math.PI / 2;
  for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(0.06, 0.85 - Math.abs(i - 2) * 0.12, 0.06), b, g, 0.5 - i * 0.19, 0, 0).rotation.z = 0.25;
  const hd = mesh(new THREE.SphereGeometry(0.34, 16, 12), b, g, 1.0, 0, 0);
  hd.scale.set(1.1, 0.95, 0.5);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }), g, 1.08, 0.08, s * 0.15, false).scale.z = 0.4;
  const t = fin([[0, 0], [-0.45, 0.42], [-0.32, 0], [-0.45, -0.42]], 0.05, '#fffaf0');
  t.position.x = -0.8;
  g.add(t);
  return g;
}
function fish(parent: THREE.Object3D, color: string, k = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(k);
  parent.add(g);
  mesh(loft([[-0.5, 0, 0.05, 0.03], [-0.2, 0, 0.17, 0.09], [0.15, 0, 0.21, 0.12], [0.42, 0, 0.12, 0.08], [0.52, 0, 0.01, 0.01]], 14, 14), flat(color, 0.5), g);
  const t = fin([[0.06, 0], [-0.24, 0.2], [-0.16, 0], [-0.24, -0.2]], 0.02, color);
  t.position.x = -0.46;
  g.add(t);
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.05, 10, 8), flat('#ffffff'), g, 0.3, 0.05, s * 0.09, false).scale.z = 0.5;
    mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: PAL.ink }), g, 0.315, 0.05, s * 0.112, false);
  }
  return g;
}
function lighthouse(parent: THREE.Object3D, x: number, y: number, z: number, k: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(k);
  parent.add(g);
  const r = rng(6);
  for (let i = 0; i < 12; i++) mesh(new THREE.DodecahedronGeometry(1.2 + r() * 1.3, 0), flat(['#c9b6d6', '#b5a2c6', '#d8c8e2'][i % 3], 0.95), g, (r() - 0.5) * 8, r() * 0.7, (r() - 0.5) * 4).rotation.set(r() * 3, r() * 3, 0);
  mesh(new THREE.CylinderGeometry(3.4, 4.6, 1.4, 14), flat('#a8d690', 0.95), g, 0, 1.1, 0);
  for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(1.15 - (i + 1) * 0.09, 1.15 - i * 0.09, 1.5, 20), flat(i % 2 ? PAL.cream : PAL.coral), g, 0, 2.5 + i * 1.5, 0);
  mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 20), flat(PAL.ink), g, 0, 9.35, 0);
  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 14), glowMat('#fff0b0', 1.2), g, 0, 9.85, 0);
  mesh(new THREE.ConeGeometry(0.8, 0.8, 20), flat(PAL.coral), g, 0, 10.7, 0);
  return g;
}

// ---------------------------------------------------------------- the water's surface
export const waveY = (x: number, z: number, t: number) => 0.13 * Math.sin(x * 0.55 + t * 1.5) + 0.1 * Math.sin(z * 0.7 - t * 1.2 + x * 0.2) + 0.05 * Math.sin((x + z) * 1.3 + t * 2.1);
function seaTex() {
  const t = canvasTexture(1024, 1024, (c) => {
    const r = rng(21);
    c.fillStyle = '#6fcfd6';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = ['#86dbe0', '#5fc3cf'][i % 2];
      c.globalAlpha = 0.6;
      c.beginPath();
      c.ellipse(r() * 1024, r() * 1024, 40 + r() * 80, 10 + r() * 20, 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.lineCap = 'round';
    // little drawn wavelets: an ink line with a white one over it
    for (let i = 0; i < 120; i++) {
      const x = r() * 1024, y = r() * 1024, w = 22 + r() * 40;
      for (const [col, dy, lw] of [['#3f8fa6', 5, 6], ['#f4ffff', 0, 6]] as [string, number, number][]) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(x - w, y + dy);
        c.quadraticCurveTo(x - w / 2, y - 14 + dy, x, y + dy);
        c.quadraticCurveTo(x + w / 2, y - 14 + dy, x + w, y + dy);
        c.stroke();
      }
    }
  }, [1, 1]);
  t.anisotropy = 16;
  return t;
}

// ---------------------------------------------------------------- the painted posters
/** a labelled poster: paper, a sea-blue card, a pale grid, bubbles */
function poster(c: Ctx, W: number, H: number, bg: string, grid: string, title: string) {
  roundRect(c, 8, 8, W - 16, H - 16, 40);
  c.fillStyle = PAL.cream;
  c.fill();
  c.lineWidth = 12;
  c.strokeStyle = PAL.ink;
  c.stroke();
  roundRect(c, 50, 50, W - 100, H - 100, 24);
  c.fillStyle = bg;
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = grid;
  c.lineWidth = 3;
  for (let x = 50; x < W; x += 64) { c.beginPath(); c.moveTo(x, 50); c.lineTo(x, H - 50); c.stroke(); }
  for (let y = 50; y < H; y += 64) { c.beginPath(); c.moveTo(50, y); c.lineTo(W - 50, y); c.stroke(); }
  const r = rng(title.length * 7);
  for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 5; c.beginPath(); c.arc(60 + r() * (W - 120), 60 + r() * (H - 120), 5 + r() * 16, 0, 7); c.stroke(); }
  c.restore();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 8;
  roundRect(c, 50, 50, W - 100, H - 100, 24);
  c.stroke();
  roundRect(c, W / 2 - 330, 84, 660, 104, 30);
  c.fillStyle = PAL.butter;
  c.fill();
  c.stroke();
  fit(c, title, W / 2, 139, 66, 590, PAL.ink);
}
const inked = (c: Ctx, fill: string, lw = 11) => { c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = PAL.ink; c.stroke(); };
export const CW = 6; // a poster's width and height, m
export const CH = 10.5;
/** poster pixels (1200 x 2100) to metres on the board */
export const chartPos = (o: THREE.Vector3, px: number, py: number, z = 0.12) => o.clone().add(V((px / 1200 - 0.5) * CW, (0.5 - py / 2100) * CH, z));
/** the blue whale, head up, cut open: a huge mouth and a thin throat */
function drawBlue(c: Ctx, W: number, H: number) {
  poster(c, W, H, '#a9e0ea', 'rgba(255,255,255,0.35)', 'BLUE WHALE');
  // the body: the tip of the head at the top, running off the bottom of the card
  c.save();
  roundRect(c, 54, 54, W - 108, H - 108, 22);
  c.clip();
  c.beginPath();
  c.moveTo(600, 290);
  c.bezierCurveTo(360, 330, 270, 640, 262, 980);
  c.bezierCurveTo(250, 1400, 330, 1800, 430, 2200);
  c.lineTo(800, 2200);
  c.bezierCurveTo(900, 1800, 960, 1400, 940, 980);
  c.bezierCurveTo(930, 640, 840, 330, 600, 290);
  inked(c, '#7fa9de', 14);
  // the mouth's room
  c.beginPath();
  c.moveTo(600, 350);
  c.bezierCurveTo(430, 400, 340, 660, 335, 930);
  c.bezierCurveTo(335, 1150, 470, 1220, 556, 1250);
  c.lineTo(644, 1250);
  c.bezierCurveTo(740, 1220, 880, 1150, 868, 930);
  c.bezierCurveTo(862, 660, 770, 400, 600, 350);
  inked(c, '#f7b3bd');
  // baleen on the left, the tongue on the right
  for (let i = 0; i < 17; i++) { const y = 520 + i * 34, x = 372 - 38 * Math.sin((i / 17) * 1.4) + (i < 5 ? (5 - i) * 13 : 0); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 105, y + 16); c.lineTo(x, y + 24); inked(c, i % 2 ? '#f0dcae' : '#e2c78e', 5); }
  c.beginPath();
  c.moveTo(640, 1210);
  c.bezierCurveTo(600, 1000, 640, 700, 720, 640);
  c.bezierCurveTo(830, 700, 870, 1100, 700, 1200);
  c.closePath();
  inked(c, '#ee8f9f', 8);
  // the throat: a thin pipe to the stomach
  c.beginPath();
  c.moveTo(556, 1246);
  c.lineTo(560, 1640);
  c.lineTo(640, 1640);
  c.lineTo(644, 1246);
  inked(c, '#f7b3bd');
  c.fillStyle = '#f7b3bd';
  c.fillRect(563, 1232, 74, 26);
  c.beginPath();
  c.ellipse(600, 1760, 190, 150, 0, 0, 7);
  inked(c, '#f3a07e');
  // the throat opens into the stomach: no line across, the stomach's colour starting on its own curve
  c.fillStyle = '#f7b3bd';
  c.fillRect(567, 1590, 66, 36);
  c.beginPath(); c.ellipse(600, 1760, 183, 143, 0, 0, 7); c.fillStyle = '#f3a07e'; c.fill();
  // pleats and the eye
  c.lineWidth = 6;
  c.globalAlpha = 0.6;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(900 - i * 6, 1000 + i * 40); c.quadraticCurveTo(912 - i * 14, 1400, 850 - i * 22, 1700); c.stroke(); }
  c.globalAlpha = 1;
  c.beginPath(); c.arc(300, 1150, 30, 0, 7); inked(c, '#ffffff', 8);
  c.beginPath(); c.arc(303, 1142, 13, 0, 7); c.fillStyle = PAL.ink; c.fill();
  c.restore();
}
/** the sperm whale, diving head down, a giant squid whole in its belly */
function drawSperm(c: Ctx, W: number, H: number) {
  poster(c, W, H, '#8fb4e6', 'rgba(255,255,255,0.28)', 'SPERM WHALE');
  c.save();
  roundRect(c, 54, 54, W - 108, H - 108, 22);
  c.clip();
  // flukes at the top, then the body, the boxy head at the bottom
  c.beginPath();
  c.moveTo(600, 330);
  c.bezierCurveTo(500, 300, 330, 300, 250, 220);
  c.bezierCurveTo(300, 400, 480, 420, 560, 440);
  c.lineTo(640, 440);
  c.bezierCurveTo(720, 420, 900, 400, 950, 220);
  c.bezierCurveTo(870, 300, 700, 300, 600, 330);
  inked(c, '#a08fb8', 13);
  c.beginPath();
  c.moveTo(555, 420);
  c.bezierCurveTo(480, 620, 290, 760, 270, 1080);
  c.bezierCurveTo(255, 1350, 290, 1700, 330, 1900);
  c.bezierCurveTo(350, 1975, 640, 1975, 690, 1900);
  c.lineTo(740, 1520);
  c.bezierCurveTo(900, 1400, 930, 1200, 905, 1040);
  c.bezierCurveTo(870, 760, 720, 640, 645, 420);
  inked(c, '#a08fb8', 14);
  // the lower jaw, open
  c.beginPath();
  c.moveTo(735, 1500);
  c.bezierCurveTo(800, 1560, 870, 1760, 880, 1880);
  c.bezierCurveTo(870, 1910, 840, 1910, 825, 1880);
  c.bezierCurveTo(810, 1760, 770, 1640, 715, 1590);
  inked(c, '#d9cbe4', 10);
  for (let i = 0; i < 7; i++) { const x = 745 + i * 13, y = 1640 + i * 36; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 28, y + 6); c.lineTo(x + 5, y + 20); inked(c, '#fffaf0', 5); }
  // the throat and the stomach
  c.beginPath();
  c.moveTo(735, 1540);
  c.bezierCurveTo(690, 1500, 640, 1450, 640, 1330);
  c.lineTo(540, 1330);
  c.bezierCurveTo(540, 1480, 610, 1560, 715, 1590);
  inked(c, '#f7b3bd');
  c.beginPath();
  c.ellipse(590, 970, 235, 385, 0, 0, 7);
  inked(c, '#f7c0c0');
  c.fillStyle = '#f7b9bf';
  c.fillRect(551, 1318, 80, 40);
  c.beginPath(); c.arc(352, 1500, 30, 0, 7); inked(c, '#ffffff', 8);
  c.beginPath(); c.arc(356, 1508, 13, 0, 7); c.fillStyle = PAL.ink; c.fill();
  // wrinkles
  c.globalAlpha = 0.45;
  c.lineWidth = 6;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(300 + (i % 2) * 14, 900 + i * 60); c.quadraticCurveTo(316, 920 + i * 60, 308, 942 + i * 60); c.stroke(); }
  c.globalAlpha = 1;
  // the squid, folded once: the mantle down, the arms up and round
  const arm = (pts: [number, number][], w: number) => {
    for (const [col, lw] of [[PAL.ink, w + 14], [SQ, w]] as [string, number][]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]); c.stroke(); }
  };
  arm([[560, 960], [420, 820], [430, 680], [520, 690]], 18);
  arm([[620, 960], [780, 840], [760, 690], [670, 680]], 18);
  arm([[570, 960], [480, 860], [520, 740], [600, 760]], 20);
  arm([[610, 960], [700, 880], [690, 780], [620, 810]], 20);
  arm([[590, 960], [560, 880], [620, 860], [570, 800]], 20);
  c.beginPath(); c.moveTo(500, 1210); c.lineTo(440, 1270); c.lineTo(530, 1300); inked(c, SQ, 9);
  c.beginPath(); c.moveTo(680, 1210); c.lineTo(740, 1270); c.lineTo(650, 1300); inked(c, SQ, 9);
  c.beginPath();
  c.moveTo(510, 1020);
  c.bezierCurveTo(470, 1150, 540, 1270, 590, 1325);
  c.bezierCurveTo(640, 1270, 710, 1150, 670, 1020);
  c.closePath();
  inked(c, SQ, 11);
  c.beginPath(); c.ellipse(590, 985, 78, 62, 0, 0, 7); inked(c, SQ, 11);
  for (const x of [556, 624]) { c.beginPath(); c.arc(x, 990, 25, 0, 7); inked(c, '#ffffff', 7); c.beginPath(); c.arc(x, 994, 11, 0, 7); c.fillStyle = PAL.ink; c.fill(); }
  c.restore();
}

// ---------------------------------------------------------------- the world
type Lbl = { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; glow?: number } | null;
export interface World {
  sea: (o: { t: number; boat?: { pos: THREE.Vector3; ry: number; row?: number; tip?: number } | null; lunge?: { pos: THREE.Vector3; open: number; tilt?: number } | null }) => void;
  /** water thrown up at pos: age in seconds, size */
  splash: (pos: THREE.Vector3, age: number, size?: number) => void;
  pier: (o: { t: number; board?: 'poster' | 'zero' | null; boardAt?: THREE.Vector3; paper?: { pos: THREE.Vector3; ry: number; rz?: number } | null; sperm?: number; dusk?: boolean }) => void;
  /** the boat alone, oars resting (seen from below, or on the painted sea) */
  hull: (pos: THREE.Vector3, ry: number) => void;
  under: (o: { t: number; dark: number; surface?: boolean }) => void;
  blue: (pos: THREE.Vector3, ry: number, rz: number, t: number) => void;
  hump: (pos: THREE.Vector3, ry: number, rz: number, t: number) => void;
  sperm: (pos: THREE.Vector3, ry: number, rz: number, t: number, o?: { jaw?: number; amp?: number; k?: number }) => void;
  squid: (pos: THREE.Vector3, ry: number, rz: number, t: number, k?: number) => void;
  krill: (center: THREE.Vector3, t: number, spread: number, k: number) => void;
  shoal: (center: THREE.Vector3, t: number, k?: number) => void;
  mouth: (o: { t: number; gulp: number }) => void;
  belly1: (o: { t: number; squeeze: number }) => void;
  belly2: (o: { t: number; sink?: number }) => void;
  chart: (o: { t: number; fruit?: THREE.Vector3 | null }) => void;
  depth: (o: { t: number }) => void;
  costume: (pos: THREE.Vector3, h: number, t: number) => void;
  headFish: (pos: THREE.Vector3, t: number) => void;
  snorkel: (pos: THREE.Vector3) => void;
  label: (o: Lbl) => void;
  label2: (o: Lbl) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera, exposure?: number) => void;
  reset: (t: number) => void;
}
const UP = new THREE.Vector3(0, 1, 0);
const DQ = new THREE.Quaternion();
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
/** a label's paper in the graded frame, whatever the shot's exposure */
const LABEL_K = 0.35;
export const LABELS = ['30 METERS LONG', 'KRILL: 6 CM', 'GRAPEFRUIT', 'TOO SMALL!', '1 KM DOWN', '10 METERS', 'ACID', 'NO AIR', 'THROAT'];
const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const m4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const E0 = new THREE.Euler();
  const ONE = V(1, 1, 1);
  const place = (p: THREE.Vector3) => { const g = new THREE.Group(); g.position.copy(p); root.add(g); return g; };
  const halo = (color: string, size: number, parent: THREE.Object3D, pos: THREE.Vector3, k = 1) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: HALO, color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    o.position.copy(pos);
    o.layers.set(1);
    parent.add(o);
    billboards.push(o);
    return o;
  };

  // ================================================================ the water, shared by SEA and PIER
  const water = new THREE.Group();
  root.add(water);
  const wt = seaTex();
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.45 });
  const N = 110, SZ = 90;
  const wg = new THREE.PlaneGeometry(SZ, SZ, N, N).rotateX(-Math.PI / 2);
  const wuv = wg.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) * 9, wuv.getY(i) * 9);
  mesh(wg, wm, water, 0, 0, 0, false).castShadow = false;
  const far = new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2);
  const fuv = far.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 70, fuv.getY(i) * 70);
  mesh(far, wm, water, 0, -0.42, 0, false).castShadow = false;
  const setWater = (c: THREE.Vector3, t: number) => {
    water.visible = true;
    water.position.copy(c);
    const p = wg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, waveY(p.getX(i), p.getZ(i), t));
    p.needsUpdate = true;
    wg.computeVertexNormals();
  };
  // sky furniture for the two open-air places: clouds, a sun, gulls
  const skyBits = (g: THREE.Group, seed: number) => {
    const q = rng(seed);
    const sp = SUN_DIR.clone().multiplyScalar(230);
    mesh(new THREE.SphereGeometry(8, 24, 16), glowMat('#fff6c8', 1.6), g, sp.x, sp.y, sp.z, false).layers.set(1);
    for (let i = 0; i < 12; i++) {
      const cg = new THREE.Group();
      cg.position.set(-90 + q() * 180, 22 + q() * 34, -80 - q() * 60);
      for (let k = 0; k < 5; k++) mesh(new THREE.SphereGeometry(2.4 + q() * 2.6, 14, 10), flat('#ffffff', 1), cg, k * 2.8 - 5.5, q() * 1.6, q(), false);
      cg.scale.y = 0.62;
      g.add(cg);
    }
    const gulls: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group();
      mesh(new THREE.SphereGeometry(0.16, 10, 8), flat('#ffffff'), b).scale.set(1.9, 0.9, 0.9);
      const bk = mesh(new THREE.ConeGeometry(0.05, 0.18, 6), flat('#f3a94e'), b, 0.36, 0, 0);
      bk.rotation.z = -Math.PI / 2;
      for (const s of [-1, 1]) { const w = fin([[0.14, 0], [0.02, 0.5], [-0.2, 0.95], [-0.16, 0]], 0.025, '#e8ecf6'); w.rotation.x = s * Math.PI / 2; w.userData.s = s; b.add(w); }
      b.userData = { x: q() * 40 - 20, y: 6 + q() * 6, z: -8 - q() * 18, v: 1.4 + q(), p: q() * 6 };
      g.add(b);
      gulls.push(b);
    }
    return (t: number) => gulls.forEach((b) => {
      const u = b.userData as { x: number; y: number; z: number; v: number; p: number };
      b.position.set(((u.x + u.v * t + 22) % 44) - 22, u.y + 0.4 * Math.sin(t + u.p), u.z);
      b.children.forEach((w) => { if (w.userData.s) w.rotation.x = (w.userData.s as number) * (Math.PI / 2 - 0.5 * Math.sin(t * 7 + u.p)); });
    });
  };

  // ================================================================ SEA
  const sea = place(SEA);
  const seaSky = skyBits(sea, 31);
  lighthouse(sea, -13, -0.6, -42, 1.35);
  {
    // a far sail and a red buoy
    const s = new THREE.Group();
    s.position.set(12, 0, -38);
    sea.add(s);
    mesh(new THREE.BoxGeometry(4, 0.8, 1.2), flat(PAL.lilac), s, 0, 0.2, 0);
    const sl = fin([[0, 0], [0, 5], [-1.1, 2.4], [-2.2, 0.1]], 0.05, PAL.cream);
    sl.position.set(0.2, 0.8, 0);
    s.add(sl);
    const s2 = fin([[0, 0], [0, 4.4], [0.9, 2], [1.6, 0.1]], 0.05, PAL.peach);
    s2.position.set(0.4, 0.8, 0);
    s.add(s2);
  }
  const boat = rowBoat(root);
  const lun = lunge(root);
  // foam and drops, placed by splash()
  const NF = 46, ND = 340;
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 8), flat('#ffffff', 1), NF);
  // water, not eggs: small see-through teardrops, stretched along their path, without an ink line (layer 1)
  const tear = new THREE.LatheGeometry([[0, -1.5], [0.12, -1.05], [0.36, -0.45], [0.5, 0], [0.42, 0.3], [0.22, 0.46], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const waterMat = () => new THREE.MeshPhysicalMaterial({ color: '#bfe8fa', emissive: '#7cc4ea', emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false });
  const drops = new THREE.InstancedMesh(tear, waterMat(), ND);
  drops.layers.set(1);
  for (const o of [foam, drops]) { o.frustumCulled = false; root.add(o); }
  const fs = Array.from({ length: Math.max(NF, ND) }, () => [r(), r(), r(), r()]);

  // ================================================================ PIER
  const pier = place(PIER);
  const pierSky = skyBits(pier, 37);
  lighthouse(pier, 9, -0.5, -40, 1.3);
  let poster0: THREE.Object3D, zero: THREE.Object3D;
  const flags: THREE.Mesh[] = [];
  {
    const wood = ['#e8c39a', '#dcb288', '#f0cfa8'];
    for (let i = 0; i < 40; i++) mesh(new THREE.BoxGeometry(0.42, 0.12, 5.2), flat(wood[i % 3], 0.9), pier, -9 + i * 0.45, DECK - 0.06, -0.4);
    for (let i = 0; i < 7; i++) for (const z of [-2.8, 2.0]) mesh(new THREE.CylinderGeometry(0.17, 0.19, 3.4, 10), flat('#b98d70', 0.95), pier, -8.4 + i * 2.8, z > 0 ? -0.6 : 0.1, z);
    mesh(new THREE.BoxGeometry(18, 0.22, 0.16), flat('#c99a74'), pier, 0, DECK - 0.2, 2.15);
    // the rail behind, with a rope of bunting on tall posts
    for (let i = 0; i < 10; i++) mesh(new THREE.BoxGeometry(0.13, 1.1, 0.13), flat(PAL.cream), pier, -8.6 + i * 1.9, DECK + 0.5, -2.7);
    for (const y of [0.55, 1.0]) mesh(new THREE.BoxGeometry(17.5, 0.09, 0.09), flat(PAL.cream), pier, 0, DECK + y, -2.7);
    for (const x of [-5.4, 0.4, 6.2]) { mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.9, 8), flat('#7a86c0'), pier, x, DECK + 1.95, -2.5); mesh(new THREE.SphereGeometry(0.17, 12, 10), glowMat('#fff0b8', 1.1), pier, x, DECK + 4.0, -2.5); }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) {
      const u = (i + 0.5) / 11;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3));
      g.computeVertexNormals();
      flags.push(mesh(g, new THREE.MeshStandardMaterial({ color: [PAL.coral, PAL.butter, PAL.mint, PAL.lilac, PAL.rose][i % 5], side: THREE.DoubleSide, roughness: 0.9 }), pier, lerp(-5.4, 0.4, u) + k * 5.8, DECK + 3.75 - 0.75 * Math.sin(Math.PI * u), -2.5));
    }
    // the fish stall: a counter, a striped awning, a sign, fish on ice
    const st = new THREE.Group();
    st.position.set(-4.6, DECK, -1.7);
    pier.add(st);
    mesh(new THREE.BoxGeometry(2.8, 1.0, 0.9), flat('#8fc9d8'), st, 0, 0.5, 0);
    mesh(new THREE.BoxGeometry(3.0, 0.1, 1.1), flat(PAL.cream), st, 0, 1.05, 0);
    for (const x of [-1.35, 1.35]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), flat(PAL.cream), st, x, 1.85, 0.4);
    for (let i = 0; i < 8; i++) { const a = mesh(new THREE.BoxGeometry(0.4, 0.06, 1.5), flat(i % 2 ? PAL.cream : PAL.coral), st, -1.4 + i * 0.4, 2.72, 0.15); a.rotation.x = 0.32; }
    for (let i = 0; i < 6; i++) { const f = fish(st, [PAL.sky, PAL.rose, PAL.butter][i % 3], 0.62); f.position.set(-1.1 + i * 0.44, 1.2, 0.2); f.rotation.x = -0.9; f.rotation.y = 0.25; }
    board(1.6, 0.5, 640, (c, W, H) => { roundRect(c, 8, 8, W - 16, H - 16, 36); inked(c, PAL.butter, 14); fit(c, 'FRESH FISH', W / 2, H * 0.53, H * 0.5, W * 0.82, PAL.ink); }, st, V(0, 0.52, 0.47));
    // crates, a barrel, a life ring on the rail
    for (const [x, y, z, k] of [[4.6, 0.35, -1.8, 0.7], [5.4, 0.35, -1.5, 0.7], [4.9, 1.0, -1.7, 0.6]]) { mesh(new THREE.BoxGeometry(k, k, k), flat('#e0b283', 0.9), pier, x, DECK + y, z).rotation.y = x; }
    mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 16), flat('#c98f6c', 0.9), pier, 3.7, DECK + 0.47, -2.0);
    for (let i = 0; i < 8; i++) mesh(new THREE.TorusGeometry(0.36, 0.1, 10, 8, Math.PI / 4), flat(i % 2 ? PAL.cream : PAL.coral), pier, 2.5, DECK + 0.72, -2.56).rotation.z = i * Math.PI / 4;
    // Mabel's boards on an easel, one at a time
    const easel = (draw: (c: Ctx, W: number, H: number) => void, w: number, h: number) => {
      const g = new THREE.Group();
      pier.add(g);
      for (const s of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.08, h + 1.0, 0.07), flat('#c99a70'), g, s * w * 0.3, (h + 1.0) / 2, -0.12); l.rotation.z = -s * 0.05; }
      mesh(new THREE.BoxGeometry(w * 0.98, h * 0.98, 0.06), flat('#c99a70'), g, 0, 0.75 + h / 2, -0.045);
      board(w, h, 900, draw, g, V(0, 0.75 + h / 2, 0.0));
      return g;
    };
    poster0 = easel((c, W, H) => {
      roundRect(c, 8, 8, W - 16, H - 16, 30); inked(c, '#cdeef2', 16);
      fit(c, 'BLUE WHALE', W / 2, 100, 110, W * 0.84, PAL.ink);
      c.beginPath(); c.moveTo(90, 330); c.bezierCurveTo(130, 200, 520, 190, 700, 310); c.lineTo(815, 230); c.lineTo(790, 340); c.lineTo(830, 440); c.lineTo(700, 370); c.bezierCurveTo(520, 470, 150, 470, 90, 330); inked(c, '#7fa9de', 12);
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(130 + i * 14, 372 + i * 12); c.lineTo(440, 385 + i * 11); c.lineWidth = 5; c.stroke(); }
      c.beginPath(); c.arc(250, 325, 15, 0, 7); c.fillStyle = PAL.ink; c.fill();
      fit(c, 'TINY THROAT', W / 2, 555, 84, W * 0.8, '#d0493c');
    }, 1.5, 1.08);
    zero = easel((c, W, H) => {
      roundRect(c, 8, 8, W - 16, H - 16, 30); inked(c, PAL.butter, 16);
      fit(c, 'PEOPLE SWALLOWED', W / 2, 105, 90, W * 0.86, PAL.ink);
      roundRect(c, W / 2 - 190, 180, 380, 350, 30); inked(c, '#ffffff', 14);
      text(c, '0', W / 2, 368, 330, '#d0493c');
      fit(c, 'PROVEN CASES', W / 2, 605, 90, W * 0.8, PAL.ink);
    }, 1.75, 1.35);
  }
  const paper = board(1.05, 0.8, 1024, (c, W, H) => {
    roundRect(c, 6, 6, W - 12, H - 12, 10); inked(c, '#fffaf0', 12);
    text(c, 'THE DAILY SPLASH', W / 2, 70, 58, PAL.ink);
    c.fillStyle = PAL.ink; c.fillRect(50, 112, W - 100, 7);
    fit(c, 'WHALE SPITS OUT', W / 2, 185, 112, W * 0.88, '#d0493c');
    fit(c, 'KAYAKER!', W / 2, 300, 132, W * 0.88, '#d0493c');
    roundRect(c, 60, 390, 540, 330, 12); inked(c, '#a9e0ea', 8);
    c.beginPath(); c.moveTo(170, 716); c.bezierCurveTo(150, 520, 240, 440, 300, 420); c.lineTo(330, 610); c.lineTo(440, 440); c.bezierCurveTo(500, 520, 500, 640, 480, 716); inked(c, '#6a78b0', 10);
    c.beginPath(); c.ellipse(470, 430, 100, 18, -0.5, 0, 7); inked(c, PAL.butter, 7);
    c.beginPath(); c.arc(474, 392, 24, 0, 7); inked(c, '#ffffff', 7);
    c.fillStyle = '#8f8796';
    for (let i = 0; i < 8; i++) c.fillRect(640, 400 + i * 42, i === 7 ? 180 : 320, 16);
  }, root, V(0, 0, 0));

  // Mabel's hands on its edges
  for (const s of [-1, 1]) { const h = mesh(new THREE.CapsuleGeometry(0.035, 0.05, 6, 12), new THREE.MeshBasicMaterial({ color: '#17121a' }), paper, s * 0.515, -0.02, 0.02, false); h.rotation.z = s * 1.2; }

  // ================================================================ UNDER: the sunlit water, and the deep
  const under = place(UNDER);
  const shafts: THREE.Mesh[] = [];
  let bed: THREE.Mesh, ceil: THREE.Mesh;
  const bio: THREE.Mesh[] = [];
  {
    const st = canvasTexture(64, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 256); const h = c.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.3, 'rgba(0,0,0,0)'); h.addColorStop(0.7, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = h; c.fillRect(0, 0, 64, 256); });
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4 + r() * 3, 34), new THREE.MeshBasicMaterial({ map: st, color: '#d8fbff', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(-22 + i * 5.4, 2, -14 - r() * 8);
      s.rotation.z = -0.28;
      s.layers.set(1);
      under.add(s);
      shafts.push(s);
    }
    ceil = mesh(new THREE.PlaneGeometry(240, 240).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaMap: canvasTexture(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 20, 128, 128, 126); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }), map: canvasTexture(512, 512, (c) => { const q = rng(3); c.fillStyle = '#b9f0f2'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.fillStyle = ['#e6ffff', '#94dfe6', '#d4f9f8'][i % 3]; c.beginPath(); c.ellipse(q() * 512, q() * 512, 14 + q() * 40, 8 + q() * 14, q(), 0, 7); c.fill(); } }, [26, 26]) }), under, 0, 13, 0, false);
    ceil.layers.set(1); // no ink line where it meets the far water
    // the sandy floor with rocks, coral and weed
    const sg = new THREE.PlaneGeometry(160, 90, 60, 40).rotateX(-Math.PI / 2);
    const p = sg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.9 * Math.sin(p.getX(i) * 0.21) * Math.cos(p.getZ(i) * 0.26));
    sg.computeVertexNormals();
    bed = mesh(sg, new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(512, 512, (c) => { const q = rng(9); c.fillStyle = '#f0dcb0'; c.fillRect(0, 0, 512, 512); c.strokeStyle = 'rgba(160,120,90,0.6)'; c.lineWidth = 4; for (let i = 0; i < 26; i++) { const y = i * 20; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + 6 * Math.sin(x * 0.0245 + i)); c.stroke(); } for (let i = 0; i < 200; i++) { c.fillStyle = ['#fff2d2', '#d8bc8c'][i % 2]; c.fillRect(q() * 512, q() * 512, 5, 5); } }, [20, 12]) }), under, 0, -11, 0, false);
    for (let i = 0; i < 26; i++) {
      const x = -26 + r() * 52, z = -16 + r() * 14;
      if (i % 2) mesh(new THREE.DodecahedronGeometry(0.7 + r() * 1.3, 0), flat(['#b5a2c6', '#c9b6d6'][i % 4 >> 1], 0.95), bed, x, 0.2, z).rotation.set(r() * 3, r() * 3, 0);
      else for (let k = 0; k < 5; k++) { const cc = mesh(new THREE.CapsuleGeometry(0.16, 0.9 + r() * 1.2, 4, 8), flat([PAL.coral, PAL.rose, PAL.butter][i % 3]), bed, x + (r() - 0.5) * 1.2, 0.8, z + (r() - 0.5) * 0.8); cc.rotation.z = (r() - 0.5) * 1.1; }
    }
    // the deep's own lights: tiny glowing animals
    for (let i = 0; i < 46; i++) bio.push(halo(['#8ff5e6', '#b8a4ff', '#ffd59a'][i % 3], 0.25 + r() * 0.4, under, V(-12 + r() * 24, -12 + r() * 24, -12 + r() * 13), 1.2));
  }
  const W1 = { blue: whale('blue', 30, root), hump: whale('humpback', 14, root), sperm: whale('sperm', 16, root) };
  const sq = squid(root);
  // krill: a curved body, a tail fan, big dark eyes, legs; instanced by part
  const NK = 170;
  const krBody = loft([[-0.5, -0.16, 0.03, 0.03], [-0.3, -0.03, 0.08, 0.07], [0, 0.03, 0.12, 0.1], [0.28, 0.02, 0.13, 0.11], [0.5, -0.02, 0.06, 0.06], [0.62, -0.02, 0.01, 0.01]], 12, 10);
  const kr = [
    new THREE.InstancedMesh(krBody, flat('#fbab98', 0.45), NK),
    new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6).translate(0.42, 0.06, 0.09), new THREE.MeshBasicMaterial({ color: PAL.ink }), NK),
    new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6).translate(0.42, 0.06, -0.09), new THREE.MeshBasicMaterial({ color: PAL.ink }), NK),
    new THREE.InstancedMesh((() => { const s = new THREE.Shape(); s.moveTo(-0.48, -0.16); s.lineTo(-0.72, -0.08); s.lineTo(-0.76, -0.24); s.lineTo(-0.62, -0.34); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); })(), flat('#f08a7a'), NK),
    new THREE.InstancedMesh((() => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const x = 0.32 - i * 0.12; s.moveTo(x, -0.06); s.lineTo(x - 0.09, -0.3); s.lineTo(x - 0.05, -0.06); } return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }); })(), flat('#f08a7a', 0.75, THREE.DoubleSide), NK),
    new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.012, 0.6, 5).rotateZ(-1.2).translate(0.82, 0.12, 0), flat('#d96c60'), NK),
  ];
  for (const o of kr) { o.frustumCulled = false; root.add(o); }
  const krS = Array.from({ length: NK }, () => [r() - 0.5, r() - 0.5, r() - 0.5, r() * 6.28, 0.7 + r() * 0.6]);
  // a shoal of small fish
  const NS = 70;
  const shoalG = loft([[-0.5, 0, 0.16, 0.02], [-0.34, 0, 0.04, 0.03], [-0.1, 0, 0.14, 0.08], [0.2, 0, 0.15, 0.09], [0.42, 0, 0.07, 0.05], [0.5, 0, 0.01, 0.01]], 12, 10);
  const shoal = new THREE.InstancedMesh(shoalG, flat('#ffffff', 0.4), NS);
  shoal.frustumCulled = false;
  root.add(shoal);
  for (let i = 0; i < NS; i++) shoal.setColorAt(i, new THREE.Color(['#cfe6f6', '#f5dc8a', '#a9d4ea'][i % 3]));

  // ================================================================ MOUTH
  const mouth = place(MOUTH);
  let throat: THREE.Mesh, throatHole: THREE.Mesh, mLamp: THREE.PointLight;
  const strings: THREE.Mesh[] = [];
  const fleshTex = (base: string, dk: string, lt: string, seed: number, rep: [number, number]) => canvasTexture(1024, 1024, (c) => {
    const q = rng(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 16; i++) { c.strokeStyle = dk; c.globalAlpha = 0.55; c.lineWidth = 9; c.beginPath(); const y = i * 64 + 20; c.moveTo(0, y); for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + 11 * Math.sin(x * 0.0245 * 2 + i * 1.7)); c.stroke(); c.strokeStyle = lt; c.lineWidth = 6; c.beginPath(); c.moveTo(0, y + 14); for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + 14 + 11 * Math.sin(x * 0.0245 * 2 + i * 1.7)); c.stroke(); }
    c.globalAlpha = 0.7;
    for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? lt : dk; c.beginPath(); c.arc(q() * 1024, q() * 1024, 2 + q() * 6, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }, rep);
  {
    const wall = new THREE.MeshStandardMaterial({ map: fleshTex('#ee93a4', '#c25f7c', '#f9bcc4', 3, [4, 4]), roughness: 0.5, side: THREE.BackSide });
    const shell = mesh(new THREE.SphereGeometry(1, 48, 32), wall, mouth, 0, 1.6, -0.4, false);
    shell.scale.set(3.3, 3.3, 5.4);
    // the tongue: a big soft floor
    const tg = mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshStandardMaterial({ map: fleshTex('#f7aab4', '#d77a90', '#fcd0d4', 5, [3, 3]), roughness: 0.45 }), mouth, 0, -1.35, 0, false);
    tg.scale.set(2.9, 1.36, 5.2);
    // baleen: two curtains of plates with frayed ends, hung from the upper gums
    const plate = canvasTexture(128, 512, (c) => { c.clearRect(0, 0, 128, 512); c.fillStyle = '#efd9a6'; c.beginPath(); c.moveTo(4, 0); c.lineTo(124, 0); c.lineTo(120, 400); for (let i = 0; i < 9; i++) c.lineTo(116 - i * 13, i % 2 ? 420 : 505); c.lineTo(6, 400); c.fill(); c.strokeStyle = PAL.ink; c.lineWidth = 7; c.stroke(); c.lineWidth = 3; c.globalAlpha = 0.45; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * 16, 10); c.lineTo(i * 16, 400); c.stroke(); } });
    for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
      const z = -4.2 + i * 0.29;
      const w = Math.sqrt(Math.max(0.05, 1 - ((z + 0.4) / 5.4) ** 2));
      const h = 2.1 * (0.6 + 0.4 * w);
      const b = mesh(new THREE.PlaneGeometry(0.62, h), new THREE.MeshStandardMaterial({ map: plate, alphaTest: 0.5, transparent: true, side: THREE.DoubleSide, roughness: 0.8, color: i % 2 ? '#ffffff' : '#ecd8bc' }), mouth, s * 2.25 * w, 2.55 + 0.3 * w - h / 2 + 0.55, z, false);
      b.rotation.y = s * 0.5;
      strings.push(b);
    }
    for (const s of [-1, 1]) { const gum = mesh(new THREE.TorusGeometry(1, 0.13, 10, 40, Math.PI), flat('#f9bcc4', 0.5), mouth, s * 0.05, 3.25, -0.4, false); gum.rotation.x = Math.PI / 2; gum.rotation.z = s * Math.PI / 2 + (s > 0 ? Math.PI : Math.PI); gum.scale.set(2.3, 4.6, 1); }
    // the back of the mouth and a throat no wider than a dinner plate
    const back = mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshStandardMaterial({ map: fleshTex('#e8849a', '#b85674', '#f6aab8', 8, [3, 3]), roughness: 0.5 }), mouth, 0, 1.5, -5.0, false);
    back.scale.set(2.9, 2.9, 1.3);
    throatHole = mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshBasicMaterial({ color: '#3a1428' }), mouth, 0.5, 1.15, -3.62, false);
    throat = mesh(new THREE.TorusGeometry(0.25, 0.1, 14, 32), flat('#fbc4cc', 0.4), mouth, 0.5, 1.15, -3.63, false);
    // old fish, on the tongue
    const b1 = boneFish(mouth, 0.55); b1.position.set(-1.15, 0.12, -0.2); b1.rotation.set(-1.0, 0.5, 0.1);
    const b2 = boneFish(mouth, 0.42); b2.position.set(1.2, 0.08, -1.3); b2.rotation.set(-1.1, -0.6, 0);
    const f1 = fish(mouth, '#a9d4ea', 0.8); f1.position.set(0.95, 0.16, 0.35); f1.rotation.set(-0.9, 0.7, 0);
    mLamp = new THREE.PointLight('#ffdf9a', 1.5, 12, 1.0);
    mouth.add(mLamp);
  }
  const drips = new THREE.InstancedMesh(tear, waterMat(), 70);
  drips.layers.set(1);
  drips.frustumCulled = false;
  root.add(drips);

  // ================================================================ the stomachs
  const belly1 = place(BELLY1);
  const lobes: THREE.Mesh[] = [];
  const junk: THREE.Group[] = [];
  {
    const sh = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: fleshTex('#e0708a', '#a8405e', '#f39aa8', 13, [5, 4]), roughness: 0.5, side: THREE.BackSide }), belly1, 0, 1.4, 0, false);
    sh.scale.set(4, 4.4, 4.6);
    // thick bands of muscle, striped along the grain
    const ms = canvasTexture(512, 512, (c) => { c.fillStyle = '#ea8398'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#d9637e' : '#f6a3b0'; c.fillRect(0, i * 20, 512, 9); c.fillStyle = 'rgba(80,20,50,0.7)'; c.fillRect(0, i * 20 + 9, 512, 3); } });
    const mm = new THREE.MeshStandardMaterial({ map: ms, roughness: 0.45 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const l = mesh(new THREE.SphereGeometry(1, 32, 24), mm, belly1, 0, -0.5 + i * 1.25, -0.3 - (i % 2) * 0.35, false);
      l.scale.set(1.5, 0.78, 1.5);
      l.userData = { s, i };
      lobes.push(l);
    }
    for (let i = 0; i < 4; i++) { const f = i % 2 ? boneFish(belly1, 0.5) : fish(belly1, ['#a9d4ea', '#f5dc8a'][i >> 1], 0.9); junk.push(f); }
    const fl = mesh(new THREE.SphereGeometry(1, 32, 20), mm, belly1, 0, -1.25, 0, false);
    fl.scale.set(3.4, 1.27, 3.6);
  }
  const belly2 = place(BELLY2);
  let acid: THREE.Mesh, raft: THREE.Group;
  const ag = new THREE.PlaneGeometry(10, 10, 40, 40).rotateX(-Math.PI / 2);
  {
    const sh = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: fleshTex('#b98ad0', '#7e52a0', '#dab4e8', 17, [5, 4]), roughness: 0.5, side: THREE.BackSide }), belly2, 0, 1.6, 0, false);
    sh.scale.set(4.2, 4.2, 5);
    acid = mesh(ag, new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#a6e84a', emissiveIntensity: 0.06, map: canvasTexture(512, 512, (c) => { const q = rng(4); c.fillStyle = '#b4e35e'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 80; i++) { c.fillStyle = ['#d3f58a', '#93cb40'][i % 2]; c.beginPath(); c.ellipse(q() * 512, q() * 512, 8 + q() * 34, 5 + q() * 14, 0, 0, 7); c.fill(); } for (let i = 0; i < 40; i++) { c.strokeStyle = '#4e7a22'; c.lineWidth = 4; c.beginPath(); c.arc(q() * 512, q() * 512, 5 + q() * 11, 0, 7); c.stroke(); } }, [2, 2]) }), belly2, 0, 0, 0, false);
    raft = boneFish(belly2, 1.25);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; const d = mesh(new THREE.CapsuleGeometry(0.16, 0.7 + r(), 4, 10), flat('#cfa2e0', 0.4), belly2, Math.cos(a) * 2.2, 4.6 - Math.abs(Math.cos(a)) * 0.6, Math.sin(a) * 2.4 - 0.6, false); d.userData.a = a; }
    const pl = new THREE.PointLight('#c8ff7a', 1.1, 9, 1.0);
    pl.position.set(0, 0.6, 1.2);
    belly2.add(pl);
  }
  const NB = 60;
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), flat('#ecffc0', 0.2), NB);
  bub.frustumCulled = false;
  root.add(bub);

  // ================================================================ CHARTS: the two posters in a studio
  const charts: THREE.Group[] = [];
  const fruit = new THREE.Group();
  root.add(fruit);
  {
    const wp = (a: string, b: string) => canvasTexture(512, 512, (c) => {
      c.fillStyle = a; c.fillRect(0, 0, 512, 512);
      c.strokeStyle = b; c.lineWidth = 9; c.lineCap = 'round';
      for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * 128 + (j % 2) * 64, y = j * 64 + 40; c.beginPath(); c.arc(x + 32, y, 32, Math.PI, 0); c.arc(x + 96, y, 32, Math.PI, 0, true); c.stroke(); }
    }, [9, 9]);
    for (const [o, draw, a, b] of [[CHART, drawBlue, '#fbdcc8', '#f3bfa4'], [CHART2, drawSperm, '#d8d0f0', '#bdb0e2']] as [THREE.Vector3, typeof drawBlue, string, string][]) {
      const g = place(o);
      charts.push(g);
      mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: wp(a, b), roughness: 0.95 }), g, 0, 0, -0.6, false);
      mesh(new THREE.BoxGeometry(CW + 0.35, CH + 0.35, 0.3), flat('#c99a70'), g, 0, 0, -0.22);
      const m = board(CW, CH, 1200, (c) => draw(c, 1200, 2100), g, V(0, 0, 0));
      (m.material as THREE.MeshStandardMaterial).map!.anisotropy = 16;
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.13, 12, 10), flat(PAL.coral), g, s * (CW / 2 - 0.16), CH / 2 - 0.16, 0.08);
    }
    mesh(new THREE.SphereGeometry(0.2, 24, 18), flat('#f6a552', 0.55), fruit);
    const cut = board(0.36, 0.36, 256, (c) => { c.beginPath(); c.arc(128, 128, 122, 0, 7); inked(c, '#f9c58a', 10); c.beginPath(); c.arc(128, 128, 100, 0, 7); c.fillStyle = '#fff2dc'; c.fill(); for (let i = 0; i < 9; i++) { const q = (i / 9) * 6.283; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 92, q + 0.05, q + 0.64); c.closePath(); c.fillStyle = '#f2707a'; c.fill(); } }, fruit, V(0, 0, 0.21));
    void cut;
  }

  // ================================================================ DEPTH: a painted column of sea
  const depth = place(DEPTH);
  {
    const t = canvasTexture(1024, 4096, (c) => {
      const W = 1024, H = 4096;
      const g = c.createLinearGradient(0, 0, 0, H);
      for (const [s, k] of [[0, '#9fe6ea'], [0.12, '#6fc4e0'], [0.35, '#5b8fd0'], [0.65, '#4a58a8'], [1, '#33306e']] as [number, string][]) g.addColorStop(s, k);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const q = rng(2);
      for (let i = 0; i < 240; i++) { c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 4; c.beginPath(); c.arc(q() * W, q() * H, 3 + q() * 11, 0, 7); c.stroke(); }
      // small fish near the top, lantern fish below
      for (let i = 0; i < 46; i++) { const x = q() * W, y = 120 + q() * (H - 300), s = 12 + q() * 12; c.save(); c.translate(x, y); if (q() > 0.5) c.scale(-1, 1); c.beginPath(); c.ellipse(0, 0, s * 1.6, s * 0.8, 0, 0, 7); c.moveTo(-s * 1.4, 0); c.lineTo(-s * 2.5, -s * 0.8); c.lineTo(-s * 2.5, s * 0.8); c.closePath(); inked(c, y > H * 0.5 ? '#8f8fd8' : ['#f5dc8a', '#f4a3b5', '#fbf3e4'][i % 3], 5); c.fillStyle = PAL.ink; c.beginPath(); c.arc(s * 0.8, -s * 0.15, 3.5, 0, 7); c.fill(); c.restore(); }
      for (let i = 1; i <= 5; i++) {
        const y = (i / 5) * (H - 400) + 40;
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 8;
        c.setLineDash([34, 26]);
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
        c.setLineDash([]);
        roundRect(c, W / 2 - 150, y - 46, 300, 92, 26);
        inked(c, PAL.cream, 9);
        fit(c, i === 5 ? '1,000 M' : `${i * 200} M`, W / 2, y + 4, 62, 250, PAL.ink);
      }
    });
    t.anisotropy = 16;
    mesh(new THREE.PlaneGeometry(10, DEPTH_H), new THREE.MeshStandardMaterial({ map: t, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.1 }), depth, 0, -DEPTH_H / 2, -3, false);
    mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ color: '#8fc6f2', fog: false }), depth, 0, 30, -3.2, false);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.5 + r() * 0.3, 12, 10), flat('#ffffff', 1), depth, -4 + i * 2.7 + k * 0.5, 3.6 + (i % 2) * 1.3 + r() * 0.2, -2.8, false);
    // the surface: a front edge of waves
    const s = new THREE.Shape();
    s.moveTo(-7, -0.5);
    for (let i = 0; i <= 56; i++) s.lineTo(-7 + i * 0.25, 0.09 * Math.sin(i * 1.1));
    s.lineTo(7, -0.5);
    mesh(new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#7fd4dc', roughness: 0.5 }), depth, 0, 0, -3, false);
  }

  // ================================================================ things worn: the squid suit, a fish, a snorkel
  const suit = new THREE.Group();
  root.add(suit);
  const suitArms: THREE.Mesh[] = [];
  {
    const m = flat(SQ, 0.6);
    const h = mesh(loft([[0, 0, 0.36, 0.36], [0.14, 0, 0.4, 0.4], [0.42, 0, 0.34, 0.34], [0.72, 0, 0.17, 0.17], [0.92, 0, 0.02, 0.02]], 20, 24), m, suit);
    h.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) {
      const f = fin([[0, 0.88], [0.34, 0.62], [0.36, 0.44], [0.12, 0.42]], 0.05, SQ);
      f.scale.x = s;
      (f.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      suit.add(f);
      const e = eye(0.1, SQ);
      e.position.set(s * 0.15, 0.2, 0.36);
      suit.add(e);
    }
    for (let i = 0; i < 6; i++) { const o = mesh(new THREE.BufferGeometry(), m, suit); o.userData = { s: i % 2 ? 1 : -1, k: i >> 1 }; o.frustumCulled = false; suitArms.push(o); }
  }
  const hf = fish(root, '#8fd3ee', 0.75);
  const snk = new THREE.Group();
  root.add(snk);
  {
    const c = new THREE.CatmullRomCurve3([V(0.05, -0.16, 0), V(0.3, -0.2, 0), V(0.42, 0, 0), V(0.42, 0.5, 0)]);
    mesh(new THREE.TubeGeometry(c, 20, 0.035, 8), flat(PAL.coral), snk);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), flat(PAL.butter), snk, 0.42, 0.52, 0);
  }

  // ================================================================ labels
  const maps = [new Map<string, THREE.Mesh>(), new Map<string, THREE.Mesh>()];
  for (const L of LABELS) for (const map of maps) {
    const s = board(L.length * 0.62 + 1.2, 1.4, 768, (c, W, H) => { roundRect(c, 8, 8, W - 16, H - 16, H * 0.24); inked(c, PAL.cream, Math.max(8, H * 0.07)); fit(c, L, W / 2, H * 0.54, H * 0.56, W * 0.86, PAL.ink); }, root, V(0, 0, 0), 0.3);
    const old = s.material as THREE.MeshStandardMaterial;
    s.material = new THREE.MeshBasicMaterial({ map: old.map, transparent: true, alphaTest: 0.5, fog: false });
    s.castShadow = false;
    billboards.push(s);
    map.set(L, s);
  }
  const setLabel = (map: Map<string, THREE.Mesh>, o: Lbl) => {
    for (const [L, s] of map) {
      const on = o && o.text === L ? clamp01(o.k) : 0;
      s.visible = on > 0.01;
      if (!s.visible || !o) continue;
      s.position.copy(o.pos);
      s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
    }
  };
  const pq = new THREE.Quaternion();
  const face = (cam: THREE.Camera, exposure = 0.5) => {
    for (const map of maps) for (const m of map.values()) (m.material as THREE.MeshBasicMaterial).color.setScalar(LABEL_K / exposure);
    for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(cam.quaternion)); }
    for (const o of [suit, snk]) o.rotation.y = Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z);
    dome.mesh.position.copy(cam.position);
  };
  const pose = (w: Whale, p: THREE.Vector3, ry: number, rz: number) => { w.g.visible = true; w.g.position.copy(p); w.g.rotation.set(0, ry, rz, 'YZX'); };
  const bubbleField = (o: THREE.Vector3, t: number, w: number, d: number, y0: number, h: number, size: number) => {
    bub.visible = true;
    for (let i = 0; i < NB; i++) {
      const s = fs[i];
      const u = (t * (0.35 + 0.4 * s[2]) + s[3]) % 1;
      const k = size * (0.35 + s[2]) * Math.min(1, u * 6) * (u > 0.93 ? 0.001 : 1);
      m4.compose(V(o.x + (s[0] - 0.5) * w + 0.06 * Math.sin(t * 4 + i), o.y + y0 + u * h, o.z + (s[1] - 0.5) * d), Q0, V(k, k, k));
      bub.setMatrixAt(i, m4);
    }
    bub.instanceMatrix.needsUpdate = true;
  };

  const W: World = {
    sea: (o) => {
      sea.visible = true;
      setWater(SEA, o.t);
      seaSky(o.t);
      if (o.boat) {
        const b = o.boat;
        boat.g.visible = true;
        boat.g.position.copy(b.pos);
        boat.g.rotation.set(0.04 * Math.sin(o.t * 1.7) + (b.tip ?? 0), b.ry, 0.05 * Math.sin(o.t * 1.3), 'YXZ');
        for (const q of boat.oars) {
          // the handle stays in his hands (0.11, 0.62); the blade dips and sweeps
          const s = q.userData.s as number;
          const ph = b.row === undefined ? 0 : b.row * Math.PI * 2;
          const dip = b.row === undefined ? -0.18 : -0.3 + 0.2 * Math.sin(ph);
          const sw = b.row === undefined ? 0 : 0.45 * Math.cos(ph);
          q.rotation.set(0, -s * sw, s * dip, 'YZX');
          q.position.set(s * 0.16, 0.67, 0.12).add(V(s * 1.2, 0, 0).applyEuler(E0.set(0, -s * sw, s * dip, 'YZX')));
        }
      }
      if (o.lunge) {
        lun.g.visible = true;
        lun.g.position.copy(o.lunge.pos);
        lun.g.rotation.set(0, 0, o.lunge.tilt ?? 0);
        lun.set(clamp01(o.lunge.open), o.t);
      }
    },
    splash: (pos, age, size = 1) => {
      if (age < 0 || age > 3) return;
      foam.visible = drops.visible = true;
      for (let i = 0; i < NF; i++) {
        const s = fs[i], a = (i / NF) * 6.283 + s[0] * 0.3;
        const d = size * (1.9 + 0.5 * s[1] + 1.1 * (1 - Math.exp(-age * 1.6)));
        const k = size * (0.3 + 0.42 * s[2]) * Math.min(1, age * 8) * Math.max(0.001, 1 - age / 2.6);
        m4.compose(V(pos.x + Math.cos(a) * d, pos.y + 0.05 + 0.5 * size * s[3] * Math.exp(-age * 2), pos.z + Math.sin(a) * d), Q0, V(k, k * 0.7, k));
        foam.setMatrixAt(i, m4);
      }
      for (let i = 0; i < ND; i++) {
        const s = fs[i], a = s[0] * 6.283, v = size * (1.6 + 4.6 * s[1]), vy = Math.sqrt(size) * (4.2 + 7 * s[2]);
        const y = vy * age - 5.5 * age * age;
        // little of it comes at the camera, so no drop grows big in the frame
        const cx = Math.cos(a), cz = Math.sin(a) * (Math.sin(a) > 0 ? 0.35 : 1);
        const vel = V(cx * v, vy - 11 * age, cz * v);
        const sp = vel.length();
        const k = y < -0.1 ? 0.0001 : 0.085 + 0.1 * s[3] ** 3;
        m4.compose(V(pos.x + cx * (size + v * age), pos.y + y, pos.z + cz * (size + v * age)), DQ.setFromUnitVectors(UP, vel.multiplyScalar(1 / Math.max(1e-6, sp))), V(k, k * (1 + 0.09 * sp), k));
        drops.setMatrixAt(i, m4);
      }
      foam.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
    },
    pier: (o) => {
      pier.visible = true;
      setWater(PIER, o.t);
      pierSky(o.t);
      flags.forEach((f, i) => { f.rotation.x = 0.35 * Math.sin(o.t * 3.2 + i * 0.8); });
      poster0.visible = o.board === 'poster';
      zero.visible = o.board === 'zero';
      if (o.boardAt) { poster0.position.copy(o.boardAt); zero.position.copy(o.boardAt); }
      if (o.paper) { paper.visible = true; paper.position.copy(o.paper.pos); paper.rotation.set(0, o.paper.ry, (o.paper.rz ?? 0) + 0.02 * Math.sin(o.t * 2.3)); }
      if (o.sperm) {
        // he stands up out of the water behind the pier, to see the squid
        pose(W1.sperm, PIER.clone().add(V(1.2, -9.5 + 10.8 * o.sperm + 0.12 * Math.sin(o.t * 1.6), -6.4)), -Math.PI / 2 + 0.0, Math.PI / 2);
        W1.sperm.g.rotation.set(0, 0.55, Math.PI / 2, 'YZX');
        W1.sperm.swim(o.t * 0.4, 0.2, 0.25);
      }
    },
    hull: (p, ry) => {
      boat.g.visible = true;
      boat.g.position.copy(p);
      boat.g.rotation.set(0, ry, 0);
      for (const q of boat.oars) { const s = q.userData.s as number; q.rotation.set(0, 0, s * -0.18); q.position.set(s * 0.16 + s * 1.18, 0.67 - 0.21, 0.12); }
    },
    under: (o) => {
      under.visible = true;
      const l = 1 - clamp01(o.dark);
      shafts.forEach((s, i) => { (s.material as THREE.MeshBasicMaterial).opacity = l * (0.13 + 0.07 * Math.sin(o.t * 0.9 + i * 1.7)); s.visible = l > 0.01; });
      bed.visible = o.dark < 0.9;
      bed.position.y = -11 - 70 * o.dark ** 1.5;
      ceil.position.y = 13 + 90 * o.dark ** 1.5;
      ceil.visible = l > 0.02 && o.surface !== false;
      (ceil.material as THREE.MeshBasicMaterial).opacity = l * l;
      ((ceil.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.set(o.t * 0.05, Math.sin(o.t * 0.7) * 0.05);
      bio.forEach((b, i) => { b.visible = o.dark > 0.1; (b.material as THREE.MeshBasicMaterial).opacity = o.dark * (0.5 + 0.5 * Math.sin(o.t * 2 + i * 2.1)); });
    },
    blue: (p, ry, rz, t) => { pose(W1.blue, p, ry, rz); W1.blue.swim(t * 0.7, 0.8); },
    hump: (p, ry, rz, t) => { pose(W1.hump, p, ry, rz); W1.hump.swim(t * 1.6); },
    sperm: (p, ry, rz, t, o = {}) => { pose(W1.sperm, p, ry, rz); W1.sperm.g.scale.setScalar(o.k ?? 1); W1.sperm.swim(t, o.amp ?? 1, o.jaw ?? 0); },
    squid: (p, ry, rz, t, k = 1) => { sq.g.visible = true; sq.g.position.copy(p); sq.g.rotation.set(0, ry, rz, 'YZX'); sq.g.scale.setScalar(k); sq.set(t); },
    krill: (c, t, spread, k) => {
      for (let i = 0; i < NK; i++) {
        const s = krS[i];
        const p = V(c.x + s[0] * spread * 1.4 + 0.12 * Math.sin(t * 2 + s[3]), c.y + s[1] * spread * 1.6 + 0.1 * Math.sin(t * 2.6 + s[3] * 2), c.z + s[2] * spread);
        const q = k * s[4];
        m4.compose(p, new THREE.Quaternion().setFromEuler(E0.set(0.2 * Math.sin(s[3] * 3), -0.5 + 0.9 * Math.sin(s[3]), 0.25 * Math.sin(t * 5 + s[3]), 'XYZ')), V(q, q, q));
        for (const o of kr) o.setMatrixAt(i, m4);
      }
      for (const o of kr) { o.visible = true; o.instanceMatrix.needsUpdate = true; }
    },
    shoal: (c, t, k = 1) => {
      shoal.visible = true;
      for (let i = 0; i < NS; i++) {
        const s = krS[i];
        const a = t * 1.1 + s[3], d = 1.2 + 2.2 * Math.abs(s[0]) * 2;
        m4.compose(V(c.x + Math.cos(a) * d * k, c.y + s[1] * 2.6 * k + 0.2 * Math.sin(t * 2 + i), c.z + Math.sin(a) * d * k), new THREE.Quaternion().setFromEuler(E0.set(0, -a - Math.PI / 2, 0, 'XYZ')), V(0.7 * k, 0.7 * k, 0.7 * k));
        shoal.setMatrixAt(i, m4);
      }
      shoal.instanceMatrix.needsUpdate = true;
    },
    mouth: (o) => {
      mouth.visible = true;
      const k = 1 + 0.06 * Math.sin(o.t * 3) - 0.18 * o.gulp;
      throat.scale.set(k, k, 1);
      throatHole.scale.set(k, k, 1);
      strings.forEach((b, i) => { b.rotation.z = 0.05 * Math.sin(o.t * 1.8 + i * 0.45); });
      mLamp.position.set(0.45, 1.5, 0.9);
      mLamp.intensity = 3.2 + 0.3 * Math.sin(o.t * 9);
      drips.visible = true;
      for (let i = 0; i < 70; i++) {
        const s = fs[i], u = (o.t * (0.6 + 0.4 * s[2]) + s[3]) % 1;
        const k = 0.028 + 0.02 * s[2];
        m4.compose(V(MOUTH.x + (s[0] - 0.5) * 3.6, 3.4 - 3.3 * u * u, MOUTH.z - 3.4 + s[1] * 3.9), FLIP, V(k, k * (1 + 0.9 * u), k));
        drips.setMatrixAt(i, m4);
      }
      drips.instanceMatrix.needsUpdate = true;
    },
    belly1: (o) => {
      belly1.visible = true;
      for (const l of lobes) { const { s, i } = l.userData as { s: number; i: number }; l.position.x = s * (2.35 - 0.62 * o.squeeze * (0.85 + 0.15 * Math.sin(i * 2)) + 0.05 * Math.sin(o.t * 3 + i)); }
      junk.forEach((f, i) => { const s = i < 2 ? -1 : 1; f.position.set(s * (1.05 - 0.4 * o.squeeze), 0.35 + (i % 2) * 2.35 + 0.1 * Math.sin(o.t * 3 + i), 0.55 - (i % 2) * 0.4); f.rotation.z = i * 1.3 + 0.3 * Math.sin(o.t * 2 + i); f.rotation.y = i; });
    },
    belly2: (o) => {
      belly2.visible = true;
      const p = ag.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setY(i, 0.06 * Math.sin(p.getX(i) * 2.2 + o.t * 2.4) + 0.05 * Math.sin(p.getZ(i) * 2.6 - o.t * 2));
      p.needsUpdate = true;
      ag.computeVertexNormals();
      void acid;
      raft.position.set(-0.15, 0.12 - (o.sink ?? 0) + 0.05 * Math.sin(o.t * 2.1), 0.0);
      raft.rotation.set(-1.25, 0.12, 0.06 * Math.sin(o.t * 1.7));
      bubbleField(BELLY2, o.t, 5.5, 5, 0.0, 1.1, 0.11);
    },
    chart: (o) => {
      charts.forEach((g) => { g.visible = true; });
      if (o.fruit) { fruit.visible = true; fruit.position.copy(o.fruit); fruit.rotation.z = 0.12 * Math.sin(o.t * 4); }
    },
    depth: () => { depth.visible = true; },
    costume: (p, h, t) => {
      suit.visible = true;
      suit.position.set(p.x, p.y + h * 0.9, p.z);
      for (const o of suitArms) {
        const { s, k } = o.userData as { s: number; k: number };
        const pts = Array.from({ length: 6 }, (_, i) => { const u = i / 5; return V(s * (0.34 + 0.07 * k + 0.2 * u * (0.5 + 0.5 * k) + 0.07 * u * Math.sin(t * 3.4 + k * 1.5 - u * 3)), -0.02 - (0.62 + 0.16 * k) * u, 0.05 - 0.1 * k); });
        o.geometry.dispose();
        o.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.045, 8);
      }
    },
    headFish: (p, t) => { hf.visible = true; hf.position.copy(p); hf.rotation.set(0.2, 0.25, 0.12 * Math.sin(t * 9) + 0.1); },
    snorkel: (p) => { snk.visible = true; snk.position.copy(p); },
    label: (o) => setLabel(maps[0], o),
    label2: (o) => setLabel(maps[1], o),
    dome,
    face,
    reset: () => {
      for (const o of [sea, pier, under, mouth, belly1, belly2, depth, ...charts, water, boat.g, lun.g, foam, drops, paper, W1.blue.g, W1.hump.g, W1.sperm.g, sq.g, ...kr, shoal, drips, bub, fruit, suit, hf, snk]) o.visible = false;
      W1.sperm.g.scale.setScalar(1);
      W.label(null);
      W.label2(null);
    },
  };
  void ONE; void smoothstep;
  W.reset(0);
  return W;
}

// The T. rex film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   TRACK   a fern plain on a mint morning: a dirt running track with two lanes, a checkered start strip, a smoking volcano
//   BEACH   the finish at sunset: sand, a coral sea, the FINISH arch and its tape, the podium, the bushes
//   ROAD    a canyon of lilac and peach mesas: the speed sign, the NO RUNNING sign
//   MEADOW  pink flowers from above: the turning circle
//   FOREST  giant conifers in green light: the chase
//   SCALES  a butter studio: a seesaw with the dinosaur on one end and six small cars on the other
//   CINEMA  a lilac night: an outdoor film screen
//   LAB     a mint studio: a treadmill
//   XRAY    deep blue: the X-ray dinosaur over a sliding grid
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, noise1, rng, smoothstep } from '../../engine/util';
import { Rex, RexPose } from './rex';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const PAL = {
  mint: '#9fd8c4', peach: '#f6b89a', butter: '#f5dc8a', lilac: '#c3b1e1', coral: '#ef7a6a', cream: '#fbf3e4',
  ink: '#2a2230', sky: '#8fd3ee', rose: '#f4a3b5',
};
export const SUN_DIR = V(-0.45, 0.7, 0.55).normalize();
export const TRACK = V(0, 0, 0);
export const BEACH = V(800, 0, 0);
export const ROAD = V(1200, 0, 0);
export const MEADOW = V(1600, 0, 0);
export const FOREST = V(2000, 0, 0);
export const SCALES = V(3000, 0, 0);
export const CINEMA = V(3300, 0, 0);
export const LAB = V(3600, 0, 0);
export const XRAY = V(3900, 0, 0);
export const BUSH = BEACH.clone().add(V(4.6, 0, -3.5));
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const flat = (color: string, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const glowMat = (color: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 900, align: CanvasTextAlign = 'center') {
  c.font = `${weight} ${size}px Inter`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(s, x, y);
}
/** In-world text on a plane, sized in metres. */
function sign(w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, parent: THREE.Object3D, pos: THREE.Vector3, ry = 0, emissive = 0) {
  const W = px;
  const H = Math.round((px * h) / w);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent: true, alphaTest: 0.5, emissive: emissive > 0 ? '#ffffff' : '#000000', emissiveMap: emissive > 0 ? tex : null, emissiveIntensity: emissive });
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, pos.x, pos.y, pos.z, false);
  o.rotation.y = ry;
  return o;
}
function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
/** A tag on a rope or a tape: a rounded label with an ink edge. */
function tag(label: string, bg: string, fg: string) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.clearRect(0, 0, W, H);
    roundRect(c, 6, 6, W - 12, H - 12, H * 0.22);
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = Math.max(6, H * 0.07);
    c.strokeStyle = PAL.ink;
    c.stroke();
    text(c, label, W / 2, H * 0.54, H * 0.56, fg);
  };
}

/** A soft round glow (a halo round a lamp). */
function haloTex() {
  return canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
const HALO = haloTex();
function halo(color: string, size: number, parent: THREE.Object3D, pos: THREE.Vector3, k = 1) {
  const m = new THREE.MeshBasicMaterial({ map: HALO, color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  o.position.copy(pos);
  o.layers.set(1);
  o.userData.billboard = true;
  parent.add(o);
  return o;
}

export class SpaceSky {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
        uNeb: { value: 0 }, uNebA: { value: new THREE.Color() }, uNebB: { value: new THREE.Color() },
        uStars: { value: 1 }, uDark: { value: 0 }, uDarkY: { value: 0 },
        uBand: { value: 0 }, uBandCol: { value: new THREE.Color() }, uBandY: { value: 0 },
        uTime: { value: 0 }, uCells: { value: 0 }, uScroll: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uBot; uniform float uNeb; uniform vec3 uNebA; uniform vec3 uNebB;
        uniform float uStars; uniform float uDark; uniform float uDarkY; uniform float uBand; uniform vec3 uBandCol; uniform float uBandY; uniform float uTime;
        uniform float uCells; uniform float uScroll;
        varying vec3 vDir;
        float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
          float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
          return mix(a, b, f.z);
        }
        float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p *= 2.07; a *= 0.5; } return s; }
        float stars(vec3 d, float cells, float thresh, float size) {
          vec3 p = d * cells;
          vec3 c = floor(p);
          float h = h31(c);
          if (h < thresh) return 0.0;
          vec3 o = vec3(h31(c + 7.1), h31(c + 3.3), h31(c + 9.7)) * 0.6 + 0.2;
          float r = length(p - c - o);
          return smoothstep(size, size * 0.25, r) * (0.55 + 0.45 * fract(h * 37.0));
        }
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = mix(uBot, uTop, smoothstep(-0.8, 0.9, d.y));
          float n = fbm(d * 2.2 + vec3(4.0, 1.0, 2.0));
          float m = fbm(d * 3.1 + vec3(-2.0, 5.0, 1.0));
          c += uNeb * (uNebA * 0.22 * smoothstep(0.45, 0.85, n) + uNebB * 0.16 * smoothstep(0.5, 0.9, m));
          float s = stars(d, 260.0, 0.93, 0.32) * 0.75 + stars(d, 90.0, 0.95, 0.22) * 1.3 + stars(d, 34.0, 0.965, 0.13) * 2.0;
          vec3 sc = mix(vec3(1.0, 0.92, 0.85), vec3(0.85, 0.9, 1.0), h31(floor(d * 90.0)));
          c += uStars * s * sc;
          // inked gas swirls (round 6, detail): inside the planet the sky is streams of gas, drawn as the reference
          // draws its skies, with outlines: contour lines of a stretched noise; they slide up past him as he falls
          if (uCells > 0.0) {
            vec3 q = d * vec3(2.6, 7.5, 2.6) + vec3(0.0, -uScroll, 0.0);
            q.x += 0.6 * sin(q.y * 0.9 + q.z);
            float g = fbm(q);
            float e = 0.0;
            for (int l = 0; l < 3; l++) {
              float v = abs(g - (0.38 + 0.1 * float(l))) / max(fwidth(g), 1e-4);
              e = max(e, 1.0 - smoothstep(0.7, 1.7, v));
            }
            c *= 1.0 - uCells * (0.18 * smoothstep(0.3, 0.7, g) + 0.55 * e);
          }
          if (uBand > 0.0) {
            float az = atan(d.z, d.x);
            float wob = 0.03 * sin(az * 3.0 + 1.3) + 0.015 * sin(az * 7.0);
            float y = d.y - uBandY - wob;
            float streak = 0.75 + 0.25 * sin(az * 40.0 + 3.0 * n) + 0.2 * sin(az * 17.0 - uTime * 0.3);
            c += uBand * uBandCol * (exp(-y * y / 0.0025) * 1.3 * streak + exp(-y * y / 0.03) * 0.45);
          }
          if (uDark > 0.0) {
            float k = uDark * smoothstep(uDarkY + 0.03, uDarkY - 0.03, d.y);
            c = mix(c, vec3(0.012, 0.006, 0.02), k);
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), this.mat);
    this.mesh.layers.set(1);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
}

function easeOutBack(x: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
// ---------------------------------------------------------------- textures
function ground(seed: number, base: string, blades: string[], dots: string[], kind: 'grass' | 'dirt') {
  const t = canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 60; i++) {
      c.globalAlpha = 0.25;
      c.fillStyle = blades[i % blades.length];
      c.beginPath();
      c.ellipse(r() * 1024, r() * 1024, 40 + r() * 90, 20 + r() * 40, r() * 3, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < (kind === 'grass' ? 1500 : 900); i++) {
      const x = r() * 1024, y = r() * 1024;
      c.strokeStyle = c.fillStyle = blades[i % blades.length];
      if (kind === 'grass') {
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r() - 0.5) * 10, y - 10 - r() * 16);
        c.stroke();
      } else {
        c.beginPath();
        c.ellipse(x, y, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, 7);
        c.fill();
      }
    }
    for (let i = 0; i < 70; i++) {
      c.fillStyle = dots[i % dots.length];
      c.beginPath();
      c.arc(r() * 1024, r() * 1024, 4 + r() * 5, 0, 7);
      c.fill();
      if (kind === 'dirt') { c.strokeStyle = 'rgba(42,34,48,0.5)'; c.lineWidth = 2; c.stroke(); }
    }
  }, [1, 1]);
  t.anisotropy = 16;
  return t;
}
function plane(w: number, d: number, tex: THREE.Texture, tile: number, parent: THREE.Object3D, p: THREE.Vector3, seg = 1, bump = 0) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg).rotateX(-Math.PI / 2);
  if (bump) {
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i);
      const far = smoothstep(14, 60, Math.abs(x));
      a.setY(i, bump * far * (0.5 + 0.5 * Math.sin(x * 0.07) * Math.cos(z * 0.06)) + bump * 0.4 * far * noise1(x * 0.09 + z * 0.05, 5));
    }
    g.computeVertexNormals();
  }
  planeUVsXZ(g, 1 / tile);
  return mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), parent, p.x, p.y, p.z, false);
}
function planeUVsXZ(g: THREE.BufferGeometry, k = 1) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
  uv.needsUpdate = true;
}

// ---------------------------------------------------------------- plants (geometry, no cut-outs: they can be instanced)
function fernGeo(seed: number, fronds = 9, L = 1.0) {
  // each frond one leaf with a toothed edge; the normals all point up, so a clump is one clean shape for the ink
  const pos: number[] = [], nor: number[] = [];
  const r = rng(seed);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + r() * 0.4;
    const len = L * (0.8 + r() * 0.4), up = 0.75 + r() * 0.35;
    const at = (u: number) => { const d = len * u; return V(Math.cos(a) * d, up * len * (1.25 * u - 0.95 * u * u), Math.sin(a) * d); };
    const sideV = V(-Math.sin(a), 0, Math.cos(a));
    const n = 7;
    const w = (u: number) => len * 0.2 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12));
    for (let i = 0; i < n; i++) {
      const p = at(i / n), q = at((i + 1) / n);
      for (const s of [-1, 1]) {
        const e0 = p.clone().addScaledVector(sideV, s * w(i / n) * 0.55), e1 = q.clone().addScaledVector(sideV, s * w((i + 1) / n) * 0.55);
        const tip = p.clone().lerp(q, 1.15).addScaledVector(sideV, s * w((i + 0.6) / n) * 1.25).add(V(0, -0.04 * len, 0));
        for (const v of [p, q, e0, e0, q, e1, e0, e1, tip]) { pos.push(v.x, v.y, v.z); nor.push(Math.cos(a) * -0.3, 0.95, Math.sin(a) * -0.3); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
// every leaf's normal the same whichever side is seen: no ink between leaves of a clump, only round it
const N2 = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `void main() { vec4 p = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * p; }`,
  fragmentShader: `void main() { gl_FragColor = vec4(0.5, 0.9, 0.8, 1.0); }`,
});
/** unlit both ways: leaves keep their colour on the shaded side */
const leafMat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, emissive: color === '#ffffff' ? '#1c3a24' : color, emissiveIntensity: 0.25 });
function scatter(g: THREE.BufferGeometry, color: string, list: [number, number, number, number][], parent: THREE.Object3D, double = true) {
  const m = double ? leafMat('#ffffff') : new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
  const o = new THREE.InstancedMesh(g, m, list.length);
  const c = new THREE.Color(color), k = new THREE.Color();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  list.forEach(([x, y, z, s], i) => {
    Q.setFromAxisAngle(V(0, 1, 0), i * 2.4);
    M.compose(V(x, y, z), Q, V(s, s, s));
    o.setMatrixAt(i, M);
    o.setColorAt(i, k.copy(c).offsetHSL(((i * 7) % 5 - 2) * 0.012, 0, ((i * 3) % 5 - 2) * 0.025));
  });
  o.castShadow = true;
  o.receiveShadow = false;
  o.frustumCulled = false;
  if (double) o.userData.normalMaterial = N2;
  parent.add(o);
  return o;
}
/** places in a box, keeping |x| over `clear` */
function spots(seed: number, n: number, w: number, z0: number, z1: number, clear: number, s0: number, s1: number): [number, number, number, number][] {
  const r = rng(seed);
  const out: [number, number, number, number][] = [];
  while (out.length < n) {
    const x = (r() - 0.5) * 2 * w, z = lerp(z0, z1, r());
    if (Math.abs(x) < clear) continue;
    out.push([x, 0, z, lerp(s0, s1, r())]);
  }
  return out;
}
function cycad(parent: THREE.Object3D, x: number, z: number, h: number, leaf: string) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.max(3, Math.round(h / 0.3));
  for (let i = 0; i < n; i++) parts.push(new THREE.CylinderGeometry(0.34 - 0.1 * (i / n), 0.26 - 0.1 * (i / n), h / n, 9).translate(0, (i + 0.5) * (h / n), 0));
  mesh(mergeGeometries(parts)!, flat('#c99a70', 0.9), g);
  const top = mesh(fernGeo(Math.round(x * 7 + z), 13, 2.1), leafMat(leaf), g, 0, h - 0.1, 0);
  top.userData.normalMaterial = N2;
  g.userData.top = top;
  return g;
}
function conifer(parent: THREE.Object3D, x: number, z: number, h: number, col: string) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(h * 0.02, h * 0.035, h, 8).translate(0, h / 2, 0), flat('#b08468', 0.9), g);
  const cs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) { const u = i / 5; cs.push(new THREE.ConeGeometry(h * lerp(0.2, 0.05, u), h * 0.2, 9).translate(0, h * lerp(0.35, 0.98, u), 0)); }
  mesh(mergeGeometries(cs)!, flat(col, 0.9), g);
}
function cloud(parent: THREE.Object3D, p: THREE.Vector3, k: number, col = '#ffffff') {
  const gs: THREE.BufferGeometry[] = [];
  for (const [x, y, r] of [[-1.6, 0, 0.8], [-0.6, 0.35, 1.1], [0.6, 0.2, 1.0], [1.5, 0, 0.7]]) gs.push(new THREE.SphereGeometry(r, 16, 10).scale(1, 0.75, 0.6).translate(x, y, 0));
  const o = mesh(mergeGeometries(gs)!, new THREE.MeshStandardMaterial({ color: col, roughness: 1, emissive: col, emissiveIntensity: 0.25, fog: false }), parent, p.x, p.y, p.z, false);
  o.scale.setScalar(k);
  o.userData.x0 = p.x;
  return o;
}
function boulder(parent: THREE.Object3D, x: number, z: number, k: number, col: string) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const a = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) { const q = V(a.getX(i), a.getY(i), a.getZ(i)); q.multiplyScalar(1 + 0.16 * noise1(q.x * 2.1 + q.y * 3.3 + x, 3) + 0.1 * noise1(q.z * 3.7 + z, 4)); a.setXYZ(i, q.x, q.y * 0.7, q.z); }
  g.computeVertexNormals();
  return mesh(g, flat(col, 0.95), parent, x, 0.25 * k, z).scale.setScalar(k);
}
function mesa(parent: THREE.Object3D, x: number, z: number, w: number, h: number, seed: number) {
  const r = rng(seed);
  const rows: THREE.Vector2[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) { const u = i / n; rows.push(new THREE.Vector2(w * (1 - 0.45 * u) * (i % 2 ? 1.06 : 0.97), h * u), new THREE.Vector2(w * (1 - 0.45 * u) * (i % 2 ? 1.06 : 0.97) * 0.97, h * (u + 0.09))); }
  rows.push(new THREE.Vector2(0.01, h * 1.09));
  const g = new THREE.LatheGeometry(rows, 14);
  const tex = canvasTexture(64, 512, (c) => {
    const cols = ['#f0a58a', '#f6c3a0', '#d99ab0', '#c3a4d8', '#f3b592'];
    for (let i = 0; i < 16; i++) { c.fillStyle = cols[Math.floor(r() * 5)]; c.fillRect(0, i * 32, 64, 33); c.fillStyle = 'rgba(42,34,48,0.35)'; c.fillRect(0, i * 32, 64, 3); }
  });
  const o = mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, flatShading: true }), parent, x, 0, z);
  o.rotation.y = r() * 6;
  return o;
}
function car(col: string) {
  const g = new THREE.Group();
  mesh(new THREE.BoxGeometry(1.5, 0.5, 2.8), flat(col, 0.35), g, 0, 0.55, 0);
  mesh(loftBox(1.4, 1.05, 0.5, 1.6, 1.05), flat(PAL.cream, 0.4), g, 0, 1.05, -0.1);
  mesh(new THREE.BoxGeometry(1.0, 0.3, 0.03), flat('#7fb8d8', 0.15), g, 0, 1.03, 0.62).rotation.x = -0.45;
  for (const s of [-1, 1]) {
    for (const z of [-0.85, 0.85]) mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateZ(Math.PI / 2), flat(PAL.ink, 0.8), g, s * 0.68, 0.33, z);
    mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff6d0', emissive: '#ffe9a0', emissiveIntensity: 0.4 }), g, s * 0.5, 0.62, 1.38);
  }
  mesh(new THREE.BoxGeometry(1.52, 0.12, 0.12), flat('#e8e4ee', 0.3), g, 0, 0.38, 1.42);
  return g;
}
/** a box whose top is smaller than its bottom */
function loftBox(w: number, w1: number, h: number, d: number, d1: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const a = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) a.setXYZ(i, a.getX(i) * (w1 / w), a.getY(i), a.getZ(i) * (d1 / d));
  g.computeVertexNormals();
  return g;
}
/** a signpost: the post stands behind a thick board; each line of words shrinks to fit the board */
function board(parent: THREE.Object3D, w: number, h: number, y: number, lines: string[], bg: string, fg: string, glow = 0.1) {
  const g = new THREE.Group();
  parent.add(g);
  mesh(new THREE.BoxGeometry(0.16, y, 0.1), flat('#c99a70', 0.85), g, 0, y / 2, -0.14);
  mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.1), flat('#c99a70', 0.85), g, 0, y, -0.06);
  sign(w, h, 1024, (c, W, H) => {
    roundRect(c, 8, 8, W - 16, H - 16, H * 0.08);
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 12;
    c.strokeStyle = PAL.ink;
    c.stroke();
    lines.forEach((l, i) => {
      let k = (H / lines.length) * 0.66;
      c.font = `900 ${k}px Inter`;
      const mw = c.measureText(l).width;
      if (mw > W * 0.86) k *= (W * 0.86) / mw;
      text(c, l, W / 2, (H * (i + 0.54)) / lines.length, k, fg);
    });
  }, g, V(0, y, 0.0), 0, glow);
  return g;
}

export const LABELS = ['8 TONNES', '6 CARS', 'BOTH FEET UP', '2X YOUR WEIGHT', 'ONE FOOT DOWN', '1 TO 2 SECONDS', 'LONG LEGS', 'LIGHT', '1', '2', '3'];
export type Speed = '20' | '40?' | '25' | '??';
type LabelO = { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; glow?: number } | null;
export interface World {
  dome: SpaceSky;
  rex: (p: RexPose | null) => Rex;
  teen: (p: RexPose | null) => Rex;
  xrex: (p: RexPose | null) => Rex;
  /** puffs of dust: each starts at t0 at p and is gone 0.9 s later */
  dust: (list: { p: THREE.Vector3; t0: number; k?: number }[], t: number) => void;
  /** Mabel's flag: the hand that holds it, the pole's angle */
  flag: (o: { pos: THREE.Vector3; rz: number; t: number } | null) => void;
  hawk: (o: { pos: THREE.Vector3; ry: number; t: number; tilt?: number; /** 1 wings spread, 0 folded */ wing?: number; bank?: number } | null) => void;
  /** the seesaw: -1 the cars' end down .. 0 level .. 1 the dinosaur's end down; cars 0..6 landed */
  scales: (o: { tilt: number; cars: number; t: number }) => void;
  /** the film on the screen: the dinosaur on it looks left (0) or right (1) */
  cinema: (look: number, t: number) => void;
  treadmill: (scroll: number, hit: number) => void;
  xgrid: (scroll: number) => void;
  /** two beams of sight from a to b, k 0..1 */
  beams: (o: { a: THREE.Vector3[]; b: THREE.Vector3; k: number } | null) => void;
  /** the speed sign beside the road */
  speed: (s: Speed, flash: number) => void;
  noRunning: (on: boolean) => void;
  /** the finish tape: 0 whole .. 1 snapped and falling */
  tape: (k: number) => void;
  arch: (on: boolean) => void;
  podium: (on: boolean) => void;
  /** the bushes shake, 0..1; eyes glow inside */
  bushes: (shake: number, eyes: number, t: number) => void;
  /** the turning arc painted on the meadow, 0..1 */
  arc: (k: number) => void;
  /** an arrow pressing down at p */
  press: (o: { pos: THREE.Vector3; k: number; size: number } | null) => void;
  ring: (o: { pos: THREE.Vector3; k: number; size: number } | null) => void;
  label: (o: LabelO) => void;
  label2: (o: LabelO) => void;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  root.add(dome.mesh);
  const billboards: THREE.Object3D[] = [];
  const clouds: THREE.Mesh[] = [];
  const crowns: THREE.Object3D[] = [];
  const place = (p: THREE.Vector3) => { const g = new THREE.Group(); g.position.copy(p); root.add(g); return g; };
  const fernA = fernGeo(3), fernB = fernGeo(8, 7);

  // ================================================================ TRACK
  const track = place(TRACK);
  const dirt = ground(5, '#eec9a0', ['#e2b888', '#f6dcb8', '#d8a87a'], ['#c99a78', '#fbf0dc'], 'dirt');
  plane(260, 260, ground(1, '#a4d69a', ['#8cc68c', '#bfe4a8', '#78b884'], ['#fbf3e4', '#f5dc8a', '#c3b1e1'], 'grass'), 6, track, V(0, 0, -40), 60, 5);
  plane(9, 170, dirt, 5, track, V(0, 0.02, -20));
  const lineM = flat('#f0e6dc', 0.9);
  for (const x of [-4.4, -0.6, 4.4]) mesh(new THREE.BoxGeometry(0.16, 0.02, 170), lineM, track, x, 0.04, -20, false);
  mesh(new THREE.BoxGeometry(9, 0.02, 0.3), lineM, track, 0, 0.045, 0.9, false);
  // the start: a checkered strip across both lanes (letters on the ground never fit whole into a tall frame)
  const checkA: THREE.BufferGeometry[] = [], checkB: THREE.BufferGeometry[] = [];
  for (let x = 0; x < 20; x++) for (let z = 0; z < 2; z++) ((x + z) % 2 ? checkA : checkB).push(new THREE.BoxGeometry(0.45, 0.02, 0.45).translate(-4.275 + x * 0.45, 0.045, 1.28 + z * 0.45));
  checkA.forEach((g) => mesh(g, lineM, track, 0, 0, 0, false));
  const darkM = flat('#4a4460', 0.9);
  checkB.forEach((g) => mesh(g, darkM, track, 0, 0, 0, false));
  scatter(fernA, '#7cc08c', spots(11, 150, 34, -70, 14, 5.4, 0.6, 1.5), track);
  scatter(fernB, '#a8d47c', spots(12, 110, 30, -60, 14, 5.2, 0.4, 1.0), track);
  for (const [x, z, h] of [[-7.5, -7, 2.6], [8.5, -10, 3.4], [-11, -18, 4.2], [12, -24, 3.6], [-8, -34, 3.2], [9, 6, 2.4], [-9, 9, 2.8]]) crowns.push(cycad(track, x, z, h, '#7cc48e').userData.top);
  for (const [x, z, h] of [[-20, -40, 14], [-26, -52, 17], [19, -46, 15], [27, -58, 19], [-34, -70, 18], [36, -76, 17], [14, -70, 13]]) conifer(track, x, z, h, '#6fb596');
  for (const [x, z, k] of [[-6.6, -2.5, 0.7], [6.8, -4.5, 1.0], [-7, 4.5, 0.6]]) boulder(track, x, z, k, '#cbbfd6');
  {
    // the volcano and its smoke
    const pts = [[34, 0], [24, 8], [15, 19], [8.5, 31], [6.5, 34], [4.8, 31]].map(([x, y]) => new THREE.Vector2(x, y));
    const vm = new THREE.MeshStandardMaterial({ color: '#c6a6d6', roughness: 1 });
    mesh(new THREE.LatheGeometry(pts, 28), vm, track, -22, 0, -132, false);
    mesh(new THREE.CylinderGeometry(6.4, 6.6, 2.2, 24, 1, true), new THREE.MeshStandardMaterial({ color: PAL.coral, emissive: '#ff7a5a', emissiveIntensity: 0.6, side: THREE.DoubleSide }), track, -22, 33.4, -132, false);
    for (let i = 0; i < 6; i++) clouds.push(cloud(track, V(-22 + i * 3.2, 42 + i * 7, -134), 3 + i * 1.1, '#f0dcea'));
  }
  for (const [x, y, z, k] of [[22, 40, -120, 6], [48, 58, -140, 8], [6, 66, -150, 7], [-50, 60, -140, 6]]) clouds.push(cloud(track, V(x, y, z), k));

  // ================================================================ BEACH
  const beach = place(BEACH);
  plane(200, 80, ground(21, '#fbdcb8', ['#f0c49a', '#ffeed6', '#e8b48c'], ['#fff6e8', '#f4a3b5'], 'dirt'), 6, beach, V(0, 0, 10));
  const sea = mesh(new THREE.PlaneGeometry(400, 200, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, map: canvasTexture(1024, 1024, (c) => {
    const g = rng(8);
    c.fillStyle = '#e88fa0';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 420; i++) { const x = g() * 1024, y = g() * 1024, w = 30 + g() * 90; c.strokeStyle = ['#ffd2b0', '#c77aa6', '#ffe6c4', '#b06ea8'][i % 4]; c.lineWidth = 3 + g() * 4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 12, x + w, y); c.stroke(); }
  }, [26, 26]) }), beach, 0, -0.05, -129, false);
  const foam = mesh(new THREE.BoxGeometry(200, 0.04, 0.8), flat('#fff6ee', 0.6), beach, 0, 0.02, -29.5, false);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(20, 48), glowMat('#ffd9a0', 1.05));
  sun.position.set(-16, 17, -225);
  sun.layers.set(1);
  beach.add(sun);
  halo('#ffb888', 90, beach, V(-16, 17, -224), 0.35);
  for (const [x, y, z, k] of [[26, 46, -190, 7], [-48, 58, -200, 9], [8, 74, -200, 7]]) clouds.push(cloud(beach, V(x, y, z), k, '#ffd0c4'));
  scatter(fernB, '#8cc48c', [...spots(31, 34, 18, -24, -5, 6.5, 0.7, 1.4)], beach);
  for (const [x, z, h] of [[-7.5, -9, 3.8], [9.5, -12, 4.6], [-10, -16, 5.2], [12, -20, 4.0]]) crowns.push(cycad(beach, x, z, h, '#78b890').userData.top);
  for (const [x, z, k] of [[-5.6, -6, 0.7], [7.6, 1, 0.5]]) boulder(beach, x, z, k, '#d8b4c8');
  mesh(new THREE.BoxGeometry(6.4, 0.02, 0.35), lineM, beach, 0, 0.03, 0, false);
  const archG = new THREE.Group();
  beach.add(archG);
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.4, 12), flat(PAL.coral, 0.6), archG, s * 2.5, 2.2, 0);
    mesh(new THREE.SphereGeometry(0.24, 14, 10), flat(PAL.butter, 0.4), archG, s * 2.5, 4.5, 0);
  }
  mesh(new THREE.BoxGeometry(5.0, 1.0, 0.1), flat(PAL.cream, 0.7), archG, 0, 3.75, -0.06);
  sign(4.9, 0.94, 1280, (c, W, H) => {
    c.fillStyle = PAL.cream;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) for (const y of [0, H - 34]) { c.fillStyle = (i + (y ? 1 : 0)) % 2 ? PAL.ink : '#ffffff'; c.fillRect(i * (W / 40), y, W / 40, 34); }
    text(c, 'FINISH', W / 2, H * 0.53, H * 0.58, PAL.coral);
  }, archG, V(0, 3.75, 0.01), 0, 0.15);
  const tapeM = new THREE.MeshStandardMaterial({ color: '#ef5a6a', roughness: 0.5, side: THREE.DoubleSide });
  const tapes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 2.45, 1.05, 0); archG.add(g); mesh(new THREE.BoxGeometry(2.45, 0.16, 0.02).translate(-s * 1.225, 0, 0), tapeM, g); return g; });
  const pod = new THREE.Group();
  beach.add(pod);
  mesh(new THREE.BoxGeometry(1.7, 0.9, 1.3), flat(PAL.butter, 0.6), pod, -0.95, 0.45, 2.0);
  mesh(new THREE.BoxGeometry(1.7, 0.5, 1.3), flat(PAL.lilac, 0.6), pod, 0.78, 0.25, 2.0);
  sign(0.7, 0.7, 256, (c, W, H) => text(c, '1', W / 2, H * 0.54, H * 0.95, PAL.ink), pod, V(-0.95, 0.46, 2.66));
  sign(0.42, 0.42, 256, (c, W, H) => text(c, '2', W / 2, H * 0.54, H * 0.95, PAL.ink), pod, V(0.78, 0.25, 2.66));
  // the bushes
  const bushG = new THREE.Group();
  bushG.position.copy(BUSH);
  root.add(bushG);
  const lumps: THREE.Object3D[] = [];
  {
    const r = rng(9);
    for (let i = 0; i < 11; i++) {
      const g = new THREE.SphereGeometry(1, 40, 26);
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < a.count; j++) { const q = V(a.getX(j), a.getY(j), a.getZ(j)); q.multiplyScalar(1 + 0.12 * Math.abs(Math.sin(q.x * 6 + i) * Math.sin(q.y * 6 + 1) * Math.sin(q.z * 6 + i))); a.setXYZ(j, q.x, q.y, q.z); }
      g.computeVertexNormals();
      const o = mesh(g, flat(['#86cf9c', '#a6dca0', '#74bf96'][i % 3], 0.95), bushG, (r() - 0.5) * 5.4, 0.7 + r() * 1.5, (r() - 0.5) * 1.4 - (i < 5 ? 0.8 : 0));
      o.scale.setScalar(0.95 + r() * 0.5);
      o.userData.p = o.position.clone();
      lumps.push(o);
    }
    scatter(fernA, '#8fce8c', spots(33, 14, 3.4, -0.4, 1.6, 0, 0.8, 1.3), bushG);
  }
  const bushEyes = [-1, 1].map((s) => { const o = mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: '#fffdf0', emissive: '#fff2b0', emissiveIntensity: 0.6 }), bushG, -0.3 + s * 0.34, 2.0, 1.45, false); mesh(new THREE.SphereGeometry(0.1, 12, 8), flat(PAL.ink, 0.2), o, -0.03, 0, 0.13, false); return o; });

  // ================================================================ ROAD
  const road = place(ROAD);
  plane(260, 220, ground(41, '#f3c6a8', ['#e6b096', '#fbdcc0', '#dca0a0'], ['#c3a4d8', '#fff0dc'], 'dirt'), 7, road, V(0, 0, -40), 40, 4);
  plane(8, 200, ground(42, '#d9c4e4', ['#c9b2d8', '#e8d8f0', '#bba4cc'], ['#fbf3e4', '#a890bc'], 'dirt'), 5, road, V(0, 0.02, -40));
  for (let i = 0; i < 24; i++) mesh(new THREE.BoxGeometry(0.2, 0.02, 2.2), lineM, road, 0, 0.04, 20 - i * 5, false);
  mesa(road, -26, -55, 11, 20, 1); mesa(road, 25, -62, 12, 26, 2); mesa(road, -48, -88, 15, 30, 3); mesa(road, 6, -120, 14, 22, 4); mesa(road, 50, -96, 14, 24, 5); mesa(road, -13, -100, 8, 26, 6);
  for (const [x, z, k] of [[-6, -6, 0.9], [6.8, -12, 1.2], [-8, -16, 1.5], [7.5, 3, 0.6], [-6.4, 4, 0.5]]) boulder(road, x, z, k, '#e3a7a0');
  scatter(fernB, '#b8cf86', spots(43, 60, 24, -50, 10, 5.4, 0.35, 0.8), road);
  for (const [x, y, z, k] of [[-20, 50, -130, 6], [24, 62, -140, 8]]) clouds.push(cloud(road, V(x, y, z), k, '#fff0ea'));
  const spd = new THREE.Group();
  spd.position.set(1.75, 0, 0.6);
  road.add(spd);
  mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 10), flat('#8a7a98', 0.5), spd, 0, 1.3, -0.16);
  mesh(new THREE.BoxGeometry(1.9, 2.0, 0.2), flat(PAL.cream, 0.6), spd, 0, 3.2, -0.12);
  const speeds = new Map<string, THREE.Mesh>();
  for (const s of ['20', '40?', '25', '??'])
    speeds.set(s, sign(1.75, 1.85, 640, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 40);
      c.fillStyle = '#2a2438';
      c.fill();
      text(c, 'YOUR SPEED', W / 2, H * 0.13, H * 0.1, '#fbf3e4', 800);
      text(c, s, W / 2, H * 0.5, s.length > 2 ? H * 0.42 : H * 0.54, '#ffc56a');
      text(c, 'KM/H', W / 2, H * 0.86, H * 0.14, '#fbf3e4', 800);
    }, spd, V(0, 3.2, 0.0), 0, 0.75));
  const noRun = new THREE.Group();
  noRun.position.set(-1.05, 0, 0.8);
  road.add(noRun);
  board(noRun, 1.7, 1.15, 1.75, ['NO', 'RUNNING'], '#fbf3e4', '#d8505a', 0.12);

  // ================================================================ MEADOW
  const mead = place(MEADOW);
  plane(120, 120, ground(51, '#f2b8c6', ['#e6a0b4', '#fbd4d8', '#a8cf98'], ['#fffaf0', '#f5dc8a', '#ef7a6a'], 'grass'), 5, mead, V(0, 0, 0));
  scatter(fernB, '#9ccf94', spots(53, 46, 17, -17, 17, 9.5, 0.6, 1.2), mead);
  {
    const petals: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.6, 1).translate(0, 0.26, 0)];
    for (let i = 0; i < 5; i++) petals.push(new THREE.SphereGeometry(0.15, 8, 6).scale(1, 0.35, 0.7).translate(0.19, 0.2, 0).rotateY((i / 5) * Math.PI * 2));
    const fg = mergeGeometries(petals)!;
    ['#fffaf0', '#f5dc8a', '#c3a4e8', '#ef8a7a'].forEach((c, i) => scatter(fg, c, spots(81 + i, 60, 11, -13, 13, 0, 0.7, 1.25), mead, false));
    scatter(fernB, '#a8d89c', spots(57, 60, 11, -13, 13, 0, 0.25, 0.5), mead);
  }
  const arcs: THREE.Mesh[] = [];
  const arcG = new THREE.Group();
  arcG.rotation.y = -Math.PI / 2;
  mead.add(arcG);
  for (let i = 0; i < 24; i++) {
    const o = mesh(new THREE.RingGeometry(6.6, 7.3, 4, 1, ((i + 0.1) / 24) * (Math.PI / 4), (0.8 / 24) * (Math.PI / 4)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fffaf0', side: THREE.DoubleSide }), arcG, 0, 0.06, 0, false);
    arcs.push(o);
  }
  const deg = sign(3.6, 1.6, 512, (c, W, H) => { c.lineJoin = 'round'; c.font = `900 ${H * 0.86}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 18; c.strokeStyle = PAL.ink; c.strokeText('45°', W / 2, H * 0.54); text(c, '45°', W / 2, H * 0.54, H * 0.86, '#fffaf0'); }, mead, V(3.3, 0.08, 8.0));
  deg.rotation.x = -Math.PI / 2;

  // ================================================================ FOREST
  const forest = place(FOREST);
  plane(160, 200, ground(61, '#86bfa0', ['#6fae92', '#a4d2a8', '#5f9c88'], ['#f5dc8a', '#e8b48c', '#fbf3e4'], 'grass'), 6, forest, V(0, 0, -50));
  plane(7, 200, ground(62, '#d8b896', ['#c6a282', '#e8ceb0', '#b8927a'], ['#8cc48c', '#fbf0dc'], 'dirt'), 5, forest, V(0, 0.02, -50));
  {
    const bark = canvasTexture(512, 512, (c) => {
      const r = rng(63);
      c.fillStyle = '#d59a84';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 70; i++) { c.strokeStyle = ['#b87a6c', '#e8b8a0', '#a4685e', '#c98a78'][i % 4]; c.lineWidth = 4 + r() * 8; let x = r() * 512; c.beginPath(); c.moveTo(x, -10); for (let y = 0; y <= 520; y += 40) { x += (r() - 0.5) * 16; c.lineTo(x, y); } c.stroke(); }
    }, [3, 6]);
    const bm = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 });
    const r = rng(64);
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1;
      const z = 12 - i * 3.0 + r() * 2;
      const x = s * (5.6 + r() * (i % 4 < 2 ? 3 : 14));
      const R = 0.7 + r() * 0.9;
      const g = new THREE.LatheGeometry([[1.7, 0], [1.25, 0.6], [1.05, 1.6], [1, 4], [0.8, 34]].map(([a, y]) => new THREE.Vector2(a * R, y)), 14);
      mesh(g, bm, forest, x, 0, z);
    }
  }
  scatter(fernA, '#5fae8c', spots(65, 170, 20, -80, 12, 4.0, 0.7, 1.6), forest);
  scatter(fernB, '#a4d48a', spots(66, 110, 16, -70, 12, 3.8, 0.4, 0.9), forest);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 30), m);
    o.position.set(-6 + i * 3.4, 12, -14 - i * 6);
    o.rotation.z = -0.42;
    o.layers.set(1);
    forest.add(o);
  }

  // ================================================================ SCALES
  const sc = place(SCALES);
  mesh(new THREE.CylinderGeometry(30, 30, 0.2, 64), flat('#fbe6ae', 0.9), sc, 0, -0.1, -8, false);
  mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.25, 64), flat('#fbf3e4', 0.8), sc, 0, 0.02, -1, false);
  const ful = mesh(new THREE.CylinderGeometry(0.05, 1.5, 1.7, 4), flat(PAL.coral, 0.6), sc, 0, 0.95, 0);
  ful.rotation.y = Math.PI / 4;
  const beam = new THREE.Group();
  beam.position.set(0, 1.85, 0);
  sc.add(beam);
  mesh(new THREE.BoxGeometry(9.6, 0.24, 2.6), flat(PAL.mint, 0.6), beam);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(3.6, 0.16, 3.4), flat(PAL.cream, 0.6), beam, s * 2.95, 0.18, 0);
  const cars = [PAL.coral, PAL.sky, PAL.lilac, PAL.rose, '#8ccf9c', PAL.peach].map((c, i) => {
    const g = car(c);
    beam.add(g);
    g.userData.p = V(2.95 + (i % 2 ? 0.86 : -0.86), 0.28 + Math.floor(i / 2) * 1.32, 0.1 * ((i * 3) % 3));
    return g;
  });

  // ================================================================ CINEMA
  const cin = place(CINEMA);
  plane(120, 120, ground(71, '#6a6fb0', ['#585ca0', '#7f86c4', '#8f7ec0'], ['#c3b1e1', '#f5dc8a'], 'grass'), 6, cin, V(0, 0, 0));
  scatter(fernA, '#6fa0b0', spots(73, 60, 16, -12, 3, 3.9, 0.7, 1.4), cin);
  for (const [x, z, h] of [[-7, -7, 11], [7.5, -9, 13], [-12, -14, 15], [12, -15, 14], [2, -20, 16]]) conifer(cin, x, z, h, '#5a78a8');
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.12, 0.14, 6.6, 10), flat('#a87a68', 0.9), cin, s * 2.75, 3.3, -0.2);
  mesh(new THREE.BoxGeometry(5.7, 4.5, 0.16), flat('#a87a68', 0.9), cin, 0, 4.35, -0.12);
  const frames = [0, 1].map((k) => sign(5.3, 4.1, 1280, (c, W, H) => {
    c.fillStyle = '#f6e2b8';
    c.fillRect(0, 0, W, H);
    // the hills and the ground of the film
    c.fillStyle = '#e8c48c';
    c.beginPath(); c.moveTo(0, H * 0.62); for (let x = 0; x <= W; x += 20) c.lineTo(x, H * 0.6 + 26 * Math.sin(x * 0.008)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#c89a68';
    c.fillRect(0, H * 0.82, W, H * 0.18);
    // a flat paper dinosaur, sniffing about
    c.save();
    c.translate(W * 0.62, H * 0.44);
    c.scale(k ? -1 : 1, 1);
    c.lineWidth = 12; c.strokeStyle = PAL.ink; c.lineJoin = 'round';
    c.fillStyle = '#9c86b8';
    c.beginPath();
    c.moveTo(-230, -110); c.quadraticCurveTo(-250, -190, -150, -195); c.lineTo(-20, -190); c.quadraticCurveTo(70, -170, 90, -60);
    c.quadraticCurveTo(170, 40, 330, 60); c.quadraticCurveTo(190, 130, 120, 150); c.lineTo(110, 330); c.lineTo(40, 330); c.lineTo(30, 190); c.lineTo(-30, 330); c.lineTo(-100, 330); c.lineTo(-50, 150);
    c.quadraticCurveTo(-90, 40, -60, -70); c.lineTo(-220, -80); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(-90, -150, 30, 0, 7); c.fill(); c.stroke();
    c.fillStyle = PAL.ink; c.beginPath(); c.arc(-90, -166, 13, 0, 7); c.fill();
    c.restore();
    text(c, '?', W * (k ? 0.8 : 0.42), H * 0.14, 150, '#c9566a');
    // a man holding still, right under its nose
    c.save();
    c.translate(W * 0.2, H * 0.82);
    c.lineCap = 'round'; c.strokeStyle = PAL.ink; c.lineWidth = 16;
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-10, -90); c.moveTo(18, 0); c.lineTo(10, -90); c.moveTo(0, -90); c.lineTo(0, -180); c.moveTo(-4, -165); c.lineTo(-36, -96); c.moveTo(4, -165); c.lineTo(36, -96); c.stroke();
    c.fillStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.arc(0, -226, 52, 0, 7); c.fill(); c.stroke();
    c.fillStyle = PAL.ink; for (const x of [-18, 18]) { c.beginPath(); c.arc(x, -230, 8, 0, 7); c.fill(); }
    c.fillRect(-14, -202, 28, 6);
    c.restore();
    // the film's scratches and sprocket holes
    const r = rng(90 + k);
    c.strokeStyle = 'rgba(42,34,48,0.35)'; c.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y + 60 + r() * 120); c.stroke(); }
    c.fillStyle = PAL.ink; c.fillRect(0, 0, W, 50); c.fillRect(0, H - 50, W, 50);
    c.fillStyle = '#f6e2b8'; for (let i = 0; i < 22; i++) for (const y of [12, H - 38]) c.fillRect(20 + i * 58, y, 32, 26);
  }, cin, V(0, 4.35, 0.0), 0, 0.42));
  const beamH = halo('#ffe8b0', 11, cin, V(0, 4.4, -0.5), 0.35);

  // ================================================================ LAB
  const lab = place(LAB);
  mesh(new THREE.BoxGeometry(40, 0.2, 30), flat('#cfeadd', 0.9), lab, 0, -0.1, 0, false);
  const wall = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#b8e2d2'; c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 5;
    for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 1024); c.moveTo(0, i * 128); c.lineTo(1024, i * 128); c.stroke(); }
  }, [5, 2.5]);
  mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ map: wall, roughness: 0.9 }), lab, 0, 10, -3.2, false);
  // a poster of a leg bone, and a shelf
  sign(1.7, 2.5, 512, (c, W, H) => {
    roundRect(c, 8, 8, W - 16, H - 16, 20); c.fillStyle = '#fbf3e4'; c.fill(); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.stroke();
    c.fillStyle = '#e8d8f4'; c.lineWidth = 10;
    c.beginPath(); c.moveTo(W * 0.4, 170); c.quadraticCurveTo(W * 0.2, 110, W * 0.36, 80); c.quadraticCurveTo(W * 0.5, 60, W * 0.5, 105); c.quadraticCurveTo(W * 0.54, 56, W * 0.68, 84); c.quadraticCurveTo(W * 0.8, 120, W * 0.6, 170);
    c.lineTo(W * 0.6, H - 170); c.quadraticCurveTo(W * 0.8, H - 120, W * 0.66, H - 84); c.quadraticCurveTo(W * 0.52, H - 60, W * 0.5, H - 104); c.quadraticCurveTo(W * 0.46, H - 56, W * 0.32, H - 84); c.quadraticCurveTo(W * 0.2, H - 120, W * 0.4, H - 170); c.closePath(); c.fill(); c.stroke();
  }, lab, V(-2.0, 3.6, -3.1), 0, 0.05);
  mesh(new THREE.BoxGeometry(2.2, 0.1, 0.5), flat('#c99a70', 0.8), lab, 2.2, 3.1, -2.9);
  ([[1.5, PAL.coral], [2.0, PAL.butter], [2.5, PAL.lilac], [3.0, PAL.peach]] as [number, string][]).forEach(([x, col], i) => { mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.42 + 0.1 * (i % 2), 14), flat(col, 0.25), lab, x, 3.38, -2.9); mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), flat(PAL.cream, 0.6), lab, x, 3.66 + 0.05 * (i % 2), -2.9); });
  const belt = canvasTexture(256, 256, (c) => { c.fillStyle = '#5a5070'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#7a6e94'; for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 26, 256); c.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 50; i++) c.fillRect((i * 97) % 256, (i * 53) % 256, 5, 5); }, [4, 1]);
  mesh(new THREE.BoxGeometry(3.5, 0.24, 1.5), flat(PAL.lilac, 0.5), lab, 0, 0.12, 0);
  const beltP = mesh(new THREE.PlaneGeometry(3.2, 1.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: belt, roughness: 0.8 }), lab, 0, 0.25, 0, false);
  for (const z of [-0.68, 0.68]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 10), flat(PAL.coral, 0.5), lab, 1.6, 0.8, z);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 10).rotateX(Math.PI / 2), flat(PAL.coral, 0.5), lab, 1.6, 1.42, 0);

  // ================================================================ XRAY
  const xr = place(XRAY);
  const gridT = canvasTexture(512, 512, (c) => { c.fillStyle = '#1c2a68'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#6fb4f0'; c.lineWidth = 5; c.strokeRect(0, 0, 512, 512); c.lineWidth = 2; c.strokeStyle = 'rgba(111,180,240,0.5)'; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 512); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); } }, [1, 1]);
  const gridP = plane(120, 60, gridT, 3, xr, V(0, 0, 0));
  gridP.material = new THREE.MeshStandardMaterial({ map: gridT, emissiveMap: gridT, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.9 });
  const wallT = gridT.clone();
  wallT.needsUpdate = true;
  wallT.repeat.set(40, 14);
  const gw = mesh(new THREE.PlaneGeometry(120, 42), new THREE.MeshStandardMaterial({ map: wallT, emissiveMap: wallT, emissive: '#ffffff', emissiveIntensity: 0.18, roughness: 0.9 }), xr, 0, 21, -10, false);
  gw.receiveShadow = false;

  // ================================================================ the dinosaurs
  const mother = new Rex({ skin: '#b8a4e8', belly: '#fbe8c4', stripe: '#8672c8', fuzz: '#f29a80', scale: 1, girth: 1, legs: 1, head: 1, eye: 1, seed: 4 }, root);
  const teen = new Rex({ skin: '#93e2d2', belly: '#fff0cf', stripe: '#4fb0ac', fuzz: '#f7a6b4', scale: 0.52, girth: 0.64, legs: 1.3, head: 0.95, eye: 1.3, seed: 9 }, root);
  const xrex = new Rex({ skin: '#8fd3ff', belly: '#ffffff', stripe: '#cfe4ff', fuzz: '#ffffff', scale: 1, girth: 1, legs: 1, head: 1, eye: 1, xray: true, seed: 5 }, root);
  const crackHalo = halo('#ff5a4a', 3.4, root, V(0, 0, 0), 0);
  billboards.push(crackHalo);

  // ================================================================ small props
  const puffN = 90;
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff6e8', roughness: 1, transparent: true, opacity: 0.5, depthWrite: false, emissive: '#fff0dc', emissiveIntensity: 0.25 }), puffN);
  puffs.layers.set(1); // no ink round dust
  puffs.frustumCulled = false;
  root.add(puffs);
  const flagG = new THREE.Group();
  root.add(flagG);
  mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.15, 8).translate(0, 0.42, 0), flat('#c99a70', 0.7), flagG);
  const cloth = new THREE.PlaneGeometry(0.85, 0.58, 16, 6).translate(0.44, 0.68, 0);
  const cloth0 = (cloth.attributes.position as THREE.BufferAttribute).clone();
  const clothO = mesh(cloth, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, map: canvasTexture(512, 384, (c) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { c.fillStyle = (i + j) % 2 ? PAL.ink : '#fffaf0'; c.fillRect(i * 64, j * 64, 64, 64); } }) }), flagG);
  clothO.userData.normalMaterial = N2;
  // the hawk (faces +x): a slim barred body, a small flat head with a hooked beak, long fingered wings that spread and fold
  const hawkG = new THREE.Group();
  root.add(hawkG);
  const hBack = flat('#b99470', 0.85), hWing = flat('#a5805e', 0.85), hDark = flat('#5c4640', 0.85), hCream = flat('#f6ead2', 0.85);
  mesh(new THREE.SphereGeometry(0.22, 20, 14).scale(0.95, 1.65, 1), hBack, hawkG, 0, 0.44, 0);
  mesh(new THREE.SphereGeometry(0.2, 20, 14).scale(0.6, 1.5, 0.85), hCream, hawkG, 0.115, 0.43, 0);
  for (const [y, z] of [[0.6, -0.07], [0.6, 0.07], [0.5, 0], [0.5, -0.11], [0.5, 0.11], [0.4, -0.06], [0.4, 0.06], [0.3, 0], [0.3, 0.1], [0.3, -0.1]]) mesh(new THREE.BoxGeometry(0.02, 0.025, 0.05), hDark, hawkG, 0.232 - 2.2 * z * z - 0.6 * (y - 0.44) ** 2, y, z, false);
  const hh = new THREE.Group();
  hh.position.set(0.06, 0.88, 0);
  hawkG.add(hh);
  mesh(new THREE.SphereGeometry(0.15, 20, 14).scale(1.2, 0.86, 0.95), flat('#e0c4a0', 0.85), hh);
  // the hook: a yellow base, then a dark tip that bends down
  mesh(new THREE.SphereGeometry(0.06, 14, 10).scale(1.3, 0.85, 0.8), flat(PAL.butter, 0.4), hh, 0.18, -0.02, 0);
  mesh(new THREE.ConeGeometry(0.048, 0.16, 12).rotateZ(Math.PI + 0.3), hDark, hh, 0.255, -0.085, 0);
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.042, 14, 10), flat('#ffd75e', 0.2), hh, 0.13, 0.03, s * 0.088);
    mesh(new THREE.SphereGeometry(0.024, 12, 8), flat(PAL.ink, 0.2), hh, 0.164, 0.03, s * 0.092);
    mesh(new THREE.BoxGeometry(0.12, 0.022, 0.06), hDark, hh, 0.13, 0.075, s * 0.085).rotation.x = s * 0.45;
    mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.18, 8), flat(PAL.butter, 0.5), hawkG, 0.05, 0.04, s * 0.09);
  }
  const wingShape = (inner: boolean) => {
    const w = new THREE.Shape();
    if (inner) { w.moveTo(0, 0.14); w.quadraticCurveTo(0.35, 0.3, 0.72, 0.2); w.lineTo(0.7, 0.02); w.quadraticCurveTo(0.35, 0.02, 0, -0.1); return w; }
    w.moveTo(0, 0.12); w.quadraticCurveTo(0.4, 0.3, 0.85, 0.2); w.lineTo(1.28, 0.2);
    for (const [x, y, nx, ny] of [[1.3, 0.13, 1.02, 0.1], [1.26, 0, 0.96, 0.02], [1.16, -0.12, 0.88, -0.06], [1.02, -0.22, 0.76, -0.12]]) { w.lineTo(x, y); w.lineTo(nx, ny); }
    for (const [x, y] of [[0.62, -0.26], [0.46, -0.3], [0.3, -0.32], [0.14, -0.3]]) { w.lineTo(x, y); w.lineTo(x - 0.08, y + 0.05); }
    w.lineTo(0, -0.22);
    return w;
  };
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(-0.04, 0.62, s * 0.15);
    hawkG.add(g);
    // the wing lies in the plane that faces the camera: drawn in x-y, turned so its length runs along z
    const turn = (q: THREE.BufferGeometry) => { q.rotateY(-Math.PI / 2); if (s < 0) q.scale(1, 1, -1); return q; };
    const side = (m: THREE.MeshStandardMaterial) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
    mesh(turn(new THREE.ExtrudeGeometry(wingShape(false), { depth: 0.03, bevelEnabled: false })), side(hWing), g);
    mesh(turn(new THREE.ExtrudeGeometry(wingShape(true), { depth: 0.02, bevelEnabled: false })), side(hCream), g, 0.035, 0, 0);
    return g;
  });
  const tail = mesh(new THREE.CylinderGeometry(0.07, 0.2, 0.42, 12).scale(0.25, 1, 1), hDark, hawkG, -0.12, 0.08, 0);
  // beams of sight
  const beams = [0, 1].map(() => {
    const m = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const o = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.12, 1, 32, 1, true).translate(0, 0.5, 0), m);
    o.layers.set(1);
    root.add(o);
    return o;
  });
  // a fat arrow pressing down, and a ring on the ground
  const arrow = new THREE.Group();
  root.add(arrow);
  const am = new THREE.MeshStandardMaterial({ color: PAL.coral, emissive: PAL.coral, emissiveIntensity: 0.25, roughness: 0.5 });
  mesh(new THREE.BoxGeometry(0.36, 0.8, 0.2), am, arrow, 0, 0.95, 0);
  mesh(new THREE.ConeGeometry(0.45, 0.6, 3).rotateX(Math.PI).scale(1, 1, 0.3), am, arrow, 0, 0.3, 0);
  const ring = mesh(new THREE.TorusGeometry(1, 0.08, 10, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffd25a', emissiveIntensity: 0.7 }), root, 0, 0, 0, false);

  // ================================================================ labels
  const labels = new Map<string, THREE.Mesh>();
  const labels2 = new Map<string, THREE.Mesh>();
  for (const L of LABELS) for (const map of [labels, labels2]) {
    const s = sign(L.length * 0.62 + 1.2, 1.4, L.length < 3 ? 256 : 768, tag(L, PAL.cream, PAL.ink), root, V(0, 0, 0), 0, 0.3);
    s.userData.billboard = true;
    billboards.push(s);
    map.set(L, s);
  }
  root.traverse((o) => { if (o.userData.billboard && !billboards.includes(o)) billboards.push(o); });
  void beamH;

  const face = (cam: THREE.Camera) => {
    for (const b of billboards) {
      if (!b.visible) continue;
      const q = new THREE.Quaternion();
      b.parent?.getWorldQuaternion(q);
      b.quaternion.copy(q.invert().multiply(cam.quaternion));
    }
    dome.mesh.position.copy(cam.position);
  };
  const setLabel = (map: Map<string, THREE.Mesh>, o: LabelO) => {
    for (const [L, s] of map) {
      const on = o && o.text === L ? clamp01(o.k) : 0;
      s.visible = on > 0.01;
      if (s.visible && o) {
        s.position.copy(o.pos);
        s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
        const m = s.material as THREE.MeshStandardMaterial;
        m.color.setScalar(o.dim ?? 1);
        m.emissiveIntensity = o.glow ?? 0.15 * (o.dim ?? 1) ** 3;
      }
    }
  };
  const dino = (r: Rex) => (p: RexPose | null) => { if (p) r.pose(p); else r.g.visible = false; return r; };
  const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion();

  const W: World = {
    dome, face,
    rex: dino(mother),
    teen: dino(teen),
    xrex: (p) => {
      if (!p) { xrex.g.visible = false; crackHalo.visible = false; return xrex; }
      xrex.pose(p);
      const k = p.crack ?? 0;
      crackHalo.visible = k > 0.01;
      const f = xrex.feetW[1];
      crackHalo.position.set(f.x, 1.75, f.z + 0.3);
      (crackHalo.material as THREE.MeshBasicMaterial).color.set('#ff5a4a').multiplyScalar(0.7 * k);
      return xrex;
    },
    dust: (list, t) => {
      let i = 0;
      for (const d of list) {
        const u = (t - d.t0) / 0.9;
        if (u <= 0 || u >= 1) continue;
        for (let j = 0; j < 6 && i < puffN; j++, i++) {
          const a = j * 1.05 + d.t0 * 9;
          const R = (d.k ?? 1) * (0.25 + 1.1 * Math.sqrt(u)) * (0.7 + 0.3 * ((j * 5) % 3) / 2);
          const s = (d.k ?? 1) * 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) * (0.7 + 0.15 * (j % 3));
          M.compose(V(d.p.x + Math.cos(a) * R, d.p.y + 0.1 + (0.5 * u * (1 + (j % 3)) * (d.k ?? 1)) / 2, d.p.z + Math.sin(a) * R * 0.6), Q0, V(s, s, s));
          puffs.setMatrixAt(i, M);
        }
      }
      M.makeScale(0, 0, 0);
      for (; i < puffN; i++) puffs.setMatrixAt(i, M);
      puffs.instanceMatrix.needsUpdate = true;
    },
    flag: (o) => {
      flagG.visible = !!o;
      if (!o) return;
      flagG.position.copy(o.pos);
      flagG.rotation.set(0, 0, o.rz);
      const a = cloth.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) { const x = cloth0.getX(i); a.setZ(i, 0.1 * x * Math.sin(x * 8 - o.t * 11)); a.setY(i, cloth0.getY(i) + 0.03 * x * Math.sin(x * 5 - o.t * 9)); }
      a.needsUpdate = true;
      cloth.computeVertexNormals();
    },
    hawk: (o) => {
      hawkG.visible = !!o;
      if (!o) return;
      hawkG.position.copy(o.pos);
      hawkG.rotation.set(0, o.ry, 0);
      hawkG.rotateX(o.bank ?? 0);
      hawkG.scale.setScalar(1.02);
      const w = o.wing ?? 0;
      wings.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.x = s * lerp(1.38, -0.2 + 0.22 * Math.sin(o.t * 11), w); g.scale.setScalar(lerp(0.5, 1, w)); });
      tail.scale.z = lerp(0.6, 1.5, w);
      hh.rotation.x = (o.tilt ?? 0) + 0.12 * Math.sin(o.t * 3);
      hh.rotation.y = 0.15 * Math.sin(o.t * 2.2);
    },
    scales: (o) => {
      beam.rotation.z = 0.16 * o.tilt;
      cars.forEach((c, i) => {
        const u = clamp01(o.cars - i);
        c.visible = u > 0;
        const p = c.userData.p as THREE.Vector3;
        c.position.set(p.x, p.y + 5 * (1 - u) * (1 - u), p.z);
        c.scale.setScalar(lerp(0.4, 1, Math.min(1, u * 2)));
        c.rotation.y = 0.5 * (1 - u);
      });
    },
    cinema: (k, t) => {
      frames[0].visible = k < 0.5;
      frames[1].visible = k >= 0.5;
      for (const f of frames) (f.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.42 + 0.05 * noise1(t * 14, 6);
    },
    treadmill: (s, hit) => {
      belt.offset.x = (s / 0.8) % 1;
      beltP.position.y = 0.25 - 0.02 * hit;
    },
    xgrid: (s) => { gridT.offset.x = (s / 3) % 1; wallT.offset.x = (s / 3) % 1; },
    beams: (o) => {
      beams.forEach((b, i) => {
        b.visible = !!o && o.k > 0.01;
        if (!b.visible || !o) return;
        const d = o.b.clone().sub(o.a[i]);
        b.position.copy(o.a[i]);
        b.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        b.scale.set(1, d.length() * 1.1, 1);
        (b.material as THREE.MeshBasicMaterial).opacity = 0.05 * o.k;
      });
    },
    speed: (s, flash) => {
      for (const [k, o] of speeds) {
        o.visible = k === s;
        (o.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + 0.2 * flash;
      }
    },
    noRunning: (on) => { noRun.visible = on; spd.visible = !on; },
    tape: (k) => {
      const u = clamp01(k);
      tapes.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.set(0, s * -1.3 * Math.min(1, u * 1.6), s * 1.25 * u * u); });
    },
    arch: (on) => { archG.visible = on; },
    podium: (on) => { pod.visible = on; },
    bushes: (k, eyes, t) => {
      lumps.forEach((o, i) => {
        const p = o.userData.p as THREE.Vector3;
        o.position.set(p.x + 0.16 * k * Math.sin(t * 31 + i * 2), p.y + 0.12 * k * Math.sin(t * 37 + i), p.z);
      });
      bushEyes.forEach((e) => { e.visible = eyes > 0.02; e.scale.set(1, Math.max(0.05, eyes) * ((t % 1.1) < 0.09 ? 0.1 : 1), 1); });
    },
    arc: (k) => {
      arcs.forEach((o, i) => { o.visible = i / 24 < k; });
      deg.visible = k > 0.5;
    },
    press: (o) => { arrow.visible = !!o && o.k > 0.01; if (o) { arrow.position.copy(o.pos); arrow.scale.setScalar(Math.max(0.01, o.size * easeOutBack(clamp01(o.k)))); } },
    ring: (o) => { ring.visible = !!o && o.k > 0.01; if (o) { ring.position.copy(o.pos); ring.scale.setScalar(Math.max(0.01, o.size * o.k)); } },
    label: (o) => setLabel(labels, o),
    label2: (o) => setLabel(labels2, o),
    reset: (t) => {
      clouds.forEach((c, i) => { c.position.x = (c.userData.x0 as number) + t * (0.12 + 0.03 * (i % 3)); });
      crowns.forEach((c, i) => { c.rotation.z = 0.05 * Math.sin(t * 1.3 + i); c.rotation.x = 0.04 * Math.sin(t * 1.7 + i * 2); });
      const sm = (sea.material as THREE.MeshStandardMaterial).map!;
      sm.offset.set(0.01 * Math.sin(t * 0.5), t * 0.02);
      foam.position.z = -29.5 + 0.5 * Math.sin(t * 0.9);
      W.rex(null); W.teen(null); W.xrex(null);
      W.dust([], t); W.flag(null); W.hawk(null); W.beams(null); W.press(null); W.ring(null);
      W.scales({ tilt: 0, cars: 6, t }); W.cinema(0, t); W.treadmill(0, 0); W.xgrid(0);
      W.speed('20', 0); W.noRunning(false); W.tape(0); W.arch(true); W.podium(false); W.bushes(0, 0, t); W.arc(0);
      W.label(null); W.label2(null);
    },
  };
  W.reset(0);
  return W;
}

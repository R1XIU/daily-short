// The lightning film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   HILL   a grassy hilltop (7 m up) with a road round its foot and Mabel's car; storm clouds overhead
//   SKIN   an insert: Otto's arm close up, where the fern marks (Lichtenberg figures) grow
//   HEART  an insert: his heart and a heart monitor on a soft pink ground
import * as THREE from 'three';
import { canvasTexture, paint } from '../../engine/paint';
import { clamp01, lerp, rng } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const PAL = {
  mint: '#9fd8c4',
  peach: '#f6b89a',
  butter: '#f5dc8a',
  lilac: '#c3b1e1',
  coral: '#ef7a6a',
  cream: '#fbf3e4',
  ink: '#2a2230',
  sea: '#3fb3c6',
  deep: '#1b2a6b',
  glow: '#a8fff4',
};

/** where the light comes from (the Sun) */
export const SUN_DIR = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
export const HILL = V(0, 0, 0);
export const SKIN = V(0, 0, -3000);
export const HEART = V(3000, 0, 0);
/** the hill's height at (x, z) */
export const hillY = (x: number, z: number) => 7 * Math.exp(-(x * x + z * z) / (2 * 15 * 15));
export const TOP = V(0, hillY(0, 0), 0);
/** Mabel's car on the road at the hill's foot */
export const CAR = V(15, hillY(15, 24), 24);
export const CAR_YAW = -0.5;

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
/** positions, normals and uvs of several geometries as one (non-indexed), for an instanced prop */
function mergeGeos(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const g0 of gs) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...(g.attributes.position.array as Float32Array));
    nor.push(...(g.attributes.normal.array as Float32Array));
    uv.push(...(g.attributes.uv ? (g.attributes.uv.array as Float32Array) : new Float32Array((g.attributes.position.count) * 2)));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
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

// ---------------------------------------------------------------- the space sky
/** A dome following the camera: an indigo-violet gradient, pastel nebulae, two layers of stars; optionally the lower
 *  part black (the hole, seen from near or inside) and a band of light (the disk, edge-on). Colour only (layer 1). */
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

// ---------------------------------------------------------------- dashed paths of light (rays, the paths inside)

// ---------------------------------------------------------------- dashed paths of light (the current)
function dashMat(color: string, n: number, speed: number, nearA = 0.3, nearB = 1.5) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(0.7) }, uTime: { value: 0 }, uN: { value: n }, uSpeed: { value: speed }, uOpacity: { value: 1 }, uGrow: { value: 1 }, uNearA: { value: nearA }, uNearB: { value: nearB } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec2 vUv; varying float vNear; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNear = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime; uniform float uN; uniform float uSpeed; uniform float uOpacity; uniform float uGrow; uniform float uNearA; uniform float uNearB;
      varying vec2 vUv; varying float vNear;
      void main() {
        if (vUv.x > uGrow) discard;
        float near = smoothstep(uNearA, uNearB, vNear);
        float d = fract(vUv.x * uN - uTime * uSpeed);
        float dash = smoothstep(0.0, 0.08, d) * smoothstep(0.62, 0.52, d);
        float ends = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
        gl_FragColor = vec4(uColor * (0.25 + 0.75 * dash) * ends * uOpacity * near, 1.0);
      }`,
  });
}
function dashTube(parent: THREE.Object3D, pts: THREE.Vector3[], rad: number, color: string, n: number, speed: number) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const m = dashMat(color, n, speed);
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, rad, 8, false), m);
  o.layers.set(1);
  o.frustumCulled = false;
  parent.add(o);
  return { o, m, curve };
}

/** a jagged bolt from a to b (a random walk, a few forks), as tube geometries: the core and the glow */
function boltGeos(a: THREE.Vector3, b: THREE.Vector3, seed: number, w: number) {
  const r = rng(seed);
  const len = a.distanceTo(b);
  const dir = b.clone().sub(a).normalize();
  const side = dir.clone().cross(Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
  const up = dir.clone().cross(side).normalize();
  const path = (p0: THREE.Vector3, p1: THREE.Vector3, n: number, j: number) => {
    const pts: THREE.Vector3[] = [p0.clone()];
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const q = p0.clone().lerp(p1, u);
      const s = Math.sin(Math.PI * u);
      q.addScaledVector(side, (r() - 0.5) * j * s).addScaledVector(up, (r() - 0.5) * j * s);
      pts.push(q);
    }
    pts.push(p1.clone());
    return pts;
  };
  const main = path(a, b, 18, len * 0.16);
  const forks: THREE.Vector3[][] = [];
  for (let f = 0; f < 4; f++) {
    const i = 3 + Math.floor(r() * 10);
    const p0 = main[i];
    const p1 = p0.clone().addScaledVector(dir, len * (0.12 + r() * 0.15)).addScaledVector(side, (r() - 0.5) * len * 0.3).addScaledVector(up, (r() - 0.5) * len * 0.2);
    forks.push(path(p0, p1, 7, len * 0.05));
  }
  const tube = (pts: THREE.Vector3[], rad: number) => {
    const g = new THREE.BufferGeometry().setFromPoints([]);
    void g;
    const segs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const l = p.distanceTo(q);
      const c = new THREE.CylinderGeometry(rad, rad, l * 1.02, 6, 1, true);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()));
      c.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
      // how far along the bolt (0 at the cloud), for growing it down
      const along = new Float32Array(c.attributes.position.count).fill((i + 0.5) / (pts.length - 1));
      c.setAttribute('along', new THREE.BufferAttribute(along, 1));
      segs.push(c.toNonIndexed());
    }
    return mergeAlong(segs);
  };
  return {
    core: [tube(main, w), ...forks.map((f) => tube(f, w * 0.55))],
    glow: [tube(main, w * 5), ...forks.map((f) => tube(f, w * 3))],
  };
}
function mergeAlong(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const al: number[] = [];
  for (const g of gs) {
    pos.push(...(g.attributes.position.array as Float32Array));
    al.push(...(g.attributes.along.array as Float32Array));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('along', new THREE.Float32BufferAttribute(al, 1));
  return out;
}
function boltMat(color: string, k: number, additive: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(k) }, uGrow: { value: 1 }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `attribute float along; varying float vA; void main(){ vA = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uGrow; uniform float uOpacity; varying float vA;
      void main(){ if (vA > uGrow) discard; gl_FragColor = vec4(uColor * uOpacity, uOpacity); }`,
  });
}

// ---------------------------------------------------------------- textures
/** the fern marks: branches drawn with their distance from the root in the red channel (the shader grows them) */
function fernTex() {
  const t = canvasTexture(1024, 1536, (c) => {
    c.clearRect(0, 0, 1024, 1536);
    const r = rng(41);
    c.lineCap = 'round';
    const branch = (x: number, y: number, ang: number, len: number, w: number, d0: number, depth: number) => {
      let px = x, py = y, a = ang, d = d0;
      const steps = Math.max(3, Math.round(len / 14));
      for (let i = 0; i < steps; i++) {
        a += (r() - 0.5) * 0.35;
        const nx = px + Math.cos(a) * (len / steps), ny = py + Math.sin(a) * (len / steps);
        d += len / steps;
        const g = Math.min(255, Math.round((d / 1500) * 255));
        c.strokeStyle = `rgb(${g},${g},${g})`;
        c.lineWidth = Math.max(3, w * (1 - (i / steps) * 0.6));
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(nx, ny);
        c.stroke();
        if (depth > 0 && i % 4 === 2) {
          const s = i % 4 === 1 ? 1 : -1;
          branch(nx, ny, a + s * (0.7 + r() * 0.4), len * (0.42 + r() * 0.12), w * 0.6, d, depth - 1);
        }
        px = nx;
        py = ny;
      }
    };
    branch(560, 1500, -Math.PI / 2 - 0.12, 1000, 16, 0, 2);
    branch(560, 1500, -Math.PI / 2 + 0.55, 650, 11, 0, 2);
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
/** the monitor's screen: a beating trace, or a flat line */
function drawMonitor(c: CanvasRenderingContext2D, W: number, H: number, t: number, flatFrom: number, restart: number) {
  c.clearRect(0, 0, W, H);
  roundRect(c, 8, 8, W - 16, H - 16, 40);
  c.fillStyle = '#8a80b0';
  c.fill();
  c.lineWidth = 14;
  c.strokeStyle = PAL.ink;
  c.stroke();
  c.lineWidth = 10;
  c.lineJoin = 'round';
  c.strokeStyle = '#a8f0c8';
  c.beginPath();
  const span = 2.4; // seconds across the screen
  for (let i = 0; i <= 200; i++) {
    const x = 40 + ((W - 80) * i) / 200;
    const tt = t - span + (span * i) / 200;
    const flat = tt > flatFrom && tt < restart;
    const ph = ((tt % 0.8) + 0.8) % 0.8;
    let y = 0;
    if (!flat) y = ph < 0.05 ? -ph * 16 : ph < 0.1 ? -(0.1 - ph) * 16 + (ph - 0.05) * 12 : ph < 0.14 ? (0.14 - ph) * 15 : 0;
    const Y = H / 2 + y * H * 0.9;
    if (i === 0) c.moveTo(x, Y);
    else c.lineTo(x, Y);
  }
  c.stroke();
}

// ---------------------------------------------------------------- the world
export interface World {
  /** the storm over the hill: 0 a sunny sky with white clouds, 1 black clouds */
  sky: (k: number) => void;
  /** the kite on its string from Otto's hand */
  kite: (o: { pos: THREE.Vector3; hand: THREE.Vector3; t: number } | null) => void;
  /** a bolt from `from` to `to`, grown down (0..1), its brightness (0..1) */
  bolt: (o: { from: THREE.Vector3; to: THREE.Vector3; grow: number; k: number; seed?: number; w?: number } | null) => void;
  /** a flash where it strikes (0..1) */
  flash: (o: { pos: THREE.Vector3; k: number; size?: number } | null) => void;
  /** the current racing over Otto's skin: feet at pos, height h (0..1) */
  skin: (o: { pos: THREE.Vector3; k: number; t: number; h?: number } | null) => void;
  /** steam rising off him (0..1) */
  steam: (o: { pos: THREE.Vector3; k: number; t: number; size?: number } | null) => void;
  /** his two shoes, each where and how turned */
  shoes: (o: { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number; smoke?: number; t?: number } | null) => void;
  /** the arm insert: the fern marks grown (0..1) and faded (0..1) */
  arm: (o: { grow: number; fade: number }) => void;
  /** the heart insert: its beat, the monitor */
  heart: (o: { t: number; flatFrom: number; restart: number }) => void;
  /** the current over the car's metal body (0..1) */
  carZap: (o: { k: number; t: number } | null) => void;
  /** sparks round a point: 0..1 */
  zap: (o: { pos: THREE.Vector3; k: number; t: number; size?: number } | null) => void;
  /** a tag in the air at pos (one of the LABELS) */
  label: (o: { text: string; pos: THREE.Vector3; k: number; size?: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export const LABELS = ['5 × HOTTER THAN THE SUN', '9 IN 10 SURVIVE', 'SPLIT SECOND', 'FLASHOVER', 'LICHTENBERG FIGURES', 'FADES IN DAYS', 'ABOUT 1 IN 10', 'NO CHARGE', 'METAL SHELL'];

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);

  // ================================================================ HILL
  const hillG = new THREE.Group();
  hillG.position.copy(HILL);
  root.add(hillG);
  const cloudM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  {
    const g = new THREE.PlaneGeometry(600, 600, 160, 160).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, hillY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    planeUVsXZ(g);
    mesh(g, paint('grass', { base: '#9fd08c', seed: 3, grime: 0 }), hillG, 0, 0, 0, false).castShadow = false;
    // the road round the foot: a ribbon on the ground
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) {
      const x = -80 + (160 * i) / 120;
      const z = 24 + 0.002 * x * x;
      pts.push(V(x, hillY(x, z) + 0.03, z));
    }
    const road = new THREE.BufferGeometry();
    const rp: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const n = b.clone().sub(a).normalize().cross(V(0, 1, 0)).multiplyScalar(2.6);
      const a1 = a.clone().add(n), a2 = a.clone().sub(n), b1 = b.clone().add(n), b2 = b.clone().sub(n);
      rp.push(...a1.toArray(), ...b1.toArray(), ...a2.toArray(), ...a2.toArray(), ...b1.toArray(), ...b2.toArray());
    }
    road.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    road.computeVertexNormals();
    mesh(road, new THREE.MeshStandardMaterial({ color: '#8e86a0', roughness: 0.9, side: THREE.DoubleSide }), hillG, 0, 0, 0, false).castShadow = false;
    // shrubs and flowers round the slopes, in the palette (none on the top)
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2;
      const d = 9 + r() * 40;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - 24 - 0.002 * x * x) < 4) continue;
      const s = 0.35 + r() * 0.6;
      mesh(new THREE.IcosahedronGeometry(s, 1), flat(['#8fc98a', '#a8dca0', '#79b97a'][i % 3], 0.8), hillG, x, hillY(x, z) + s * 0.6, z);
      if (i % 2 === 0) mesh(new THREE.SphereGeometry(0.1, 10, 8), flat([PAL.coral, PAL.butter, PAL.lilac][i % 3], 0.6), hillG, x, hillY(x, z) + s * 1.3, z);
    }
    // a fence along the road
    for (let i = 0; i < 40; i++) {
      const x = -40 + i * 2;
      const z = 20 + 0.002 * x * x;
      mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), flat(PAL.cream, 0.7), hillG, x, hillY(x, z) + 0.5, z);
    }
    // the clouds: soft balls in a layer far overhead (white in the sun, black in the storm)
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 260, z = (r() - 0.5) * 260 - 20;
      const s = 6 + r() * 9;
      const c = mesh(new THREE.IcosahedronGeometry(s, 2), cloudM, hillG, x, 46 + r() * 8, z, false);
      c.scale.y = 0.55;
    }
  }
  // the kite: a diamond with a cross, a tail of bows, the string
  const kiteG = new THREE.Group();
  root.add(kiteG);
  {
    const sh = new THREE.Shape([new THREE.Vector2(0, 0.7), new THREE.Vector2(0.45, 0.1), new THREE.Vector2(0, -0.6), new THREE.Vector2(-0.45, 0.1)]);
    mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: PAL.coral, side: THREE.DoubleSide, roughness: 0.6 }), kiteG, 0, 0, 0, false);
    mesh(new THREE.BoxGeometry(0.04, 1.3, 0.03), flat(PAL.butter), kiteG, 0, 0.05, 0.02, false);
    mesh(new THREE.BoxGeometry(0.9, 0.04, 0.03), flat(PAL.butter), kiteG, 0, 0.1, 0.02, false);
    for (let i = 0; i < 5; i++) {
      const b = mesh(new THREE.OctahedronGeometry(0.09, 0), flat([PAL.butter, PAL.lilac, PAL.mint][i % 3]), kiteG, 0.05 * Math.sin(i), -0.75 - i * 0.28, 0, false);
      b.scale.set(1.6, 0.7, 0.5);
    }
  }
  const stringM = new THREE.MeshBasicMaterial({ color: '#fbf3e4' });
  const stringO = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true), stringM, root, 0, 0, 0, false);

  // the car: a lilac body, glass cabin, round wheels; Otto can sit inside
  const carG = new THREE.Group();
  carG.position.copy(CAR);
  carG.rotation.y = CAR_YAW;
  root.add(carG);
  const carZapG = new THREE.Group();
  {
    const body = flat(PAL.lilac, 0.35, 0.3);
    mesh(new THREE.BoxGeometry(2.0, 0.62, 4.1), body, carG, 0, 0.62, 0);
    mesh(new THREE.BoxGeometry(1.96, 0.2, 1.2), body, carG, 0, 0.98, 1.4);
    const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f8', transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
    mesh(new THREE.BoxGeometry(1.8, 0.72, 2.0), glass, carG, 0, 1.29, -0.25, false);
    mesh(new THREE.BoxGeometry(1.88, 0.08, 2.05), body, carG, 0, 1.68, -0.25);
    for (const x of [-0.88, 0.88]) for (const z of [-1.24, 0.74]) mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), body, carG, x, 1.29, z);
    const tyre = flat('#3a3046', 0.8);
    for (const x of [-1.0, 1.0]) for (const z of [-1.35, 1.35]) {
      const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 20).rotateZ(Math.PI / 2), tyre, carG, x, 0.38, z);
      void w;
      mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 16).rotateZ(Math.PI / 2), flat(PAL.cream, 0.4), carG, x, 0.38, z, false);
    }
    for (const x of [-0.6, 0.6]) mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat('#fff2c8', 1.4), carG, x, 0.72, 2.05, false);
    mesh(new THREE.BoxGeometry(2.04, 0.16, 0.12), flat(PAL.cream, 0.5), carG, 0, 0.42, 2.08);
    mesh(new THREE.BoxGeometry(2.04, 0.16, 0.12), flat(PAL.cream, 0.5), carG, 0, 0.42, -2.08);
    // the current's paths over the shell: from the roof down the pillars, over the bonnet and boot, to the ground
    carG.add(carZapG);
    const paths: THREE.Vector3[][] = [];
    for (const x of [-0.92, 0.92]) {
      paths.push([V(0, 1.74, -0.25), V(x * 0.6, 1.74, 0.4), V(x, 1.6, 0.76), V(x, 1.1, 1.3), V(x * 1.03, 0.6, 1.9), V(x * 1.03, 0.15, 2.0), V(x * 1.4, 0.0, 2.3)]);
      paths.push([V(0, 1.74, -0.25), V(x * 0.6, 1.74, -0.9), V(x, 1.6, -1.26), V(x, 1.05, -1.6), V(x * 1.03, 0.5, -2.0), V(x * 1.03, 0.1, -2.1), V(x * 1.4, 0.0, -2.4)]);
      paths.push([V(0, 1.74, -0.25), V(x, 1.6, -0.2), V(x * 1.03, 0.9, -0.2), V(x * 1.03, 0.4, 0.2), V(x * 1.02, 0.12, 0.9), V(x * 1.4, 0.0, 1.2)]);
    }
    for (const [i, p] of paths.entries()) dashTube(carZapG, p, 0.035, i % 2 ? '#ffffff' : PAL.butter, 7, 3.2);
  }

  // the bolt
  const boltCoreM = boltMat('#fffaf0', 2.2, false);
  const boltGlowM = boltMat('#c8b8ff', 0.9, true);
  const boltCore = new THREE.Group();
  const boltGlow = new THREE.Group();
  root.add(boltCore, boltGlow);
  boltGlow.layers.set(1);
  let boltKey = '';
  const flashG = new THREE.Group();
  root.add(flashG);
  const flashH = halo('#f0e8ff', 1, flashG, V(0, 0, 0), 0.9);
  billboards.push(flashH);

  // the current over his skin: paths round the outline of a standing figure, turned to the camera
  const skinG = new THREE.Group();
  root.add(skinG);
  billboards.push(skinG);
  const skinPaths: ReturnType<typeof dashTube>[] = [];
  {
    const H = 1.85;
    for (const s of [-1, 1]) {
      const P = (x: number, y: number) => V(s * x, y * H, 0.25);
      skinPaths.push(dashTube(skinG, [P(0.02, 1.02), P(0.32, 0.92), P(0.42, 0.72), P(0.36, 0.5), P(0.3, 0.3), P(0.2, 0.08), P(0.26, 0.0)], 0.028, PAL.butter, 6, 3.0));
      skinPaths.push(dashTube(skinG, [P(0.05, 0.98), P(0.18, 0.78), P(0.26, 0.55), P(0.12, 0.3), P(0.1, 0.02)], 0.022, '#ffffff', 5, 3.6));
      skinPaths.push(dashTube(skinG, [P(0.3, 0.7), P(0.52, 0.66), P(0.66, 0.6), P(0.72, 0.5)], 0.02, PAL.butter, 4, 3.0));
    }
  }
  // steam: soft white puffs rising
  const puffTex = HALO;
  const puffs: THREE.Mesh[] = [];
  const steamG = new THREE.Group();
  root.add(steamG);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.MeshBasicMaterial({ map: puffTex, color: '#e8e4f0', transparent: true, depthWrite: false, fog: false });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    o.userData.billboard = true;
    o.layers.set(1); // colour only: the ink pass drew each puff's square edge (v1)
    o.userData.seed = [r(), r(), r()];
    steamG.add(o);
    billboards.push(o);
    puffs.push(o);
  }
  // the shoes
  const shoeGeo = mergeGeos([new THREE.BoxGeometry(0.16, 0.1, 0.26).translate(0, 0.05, -0.02), new THREE.SphereGeometry(0.085, 12, 8).scale(1, 0.7, 1).translate(0, 0.05, 0.11), new THREE.BoxGeometry(0.17, 0.03, 0.32).translate(0, 0.015, 0.01)]);
  shoeGeo.computeVertexNormals();
  const shoeM = flat(PAL.coral, 0.6);
  const shoeA = mesh(shoeGeo, shoeM, root, 0, 0, 0);
  const shoeB = mesh(shoeGeo, shoeM, root, 0, 0, 0);

  // ================================================================ SKIN: the arm close up
  const skinIns = new THREE.Group();
  skinIns.position.copy(SKIN);
  root.add(skinIns);
  const fernM = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: fernTex() }, uGrow: { value: 0 }, uFade: { value: 0 }, uColor: { value: new THREE.Color('#d86a78') } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform float uGrow; uniform float uFade; uniform vec3 uColor; varying vec2 vUv;
      void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < 0.4 || c.r > uGrow) discard;
        float edge = smoothstep(uGrow, uGrow - 0.03, c.r);
        gl_FragColor = vec4(mix(uColor * 1.15, uColor, edge), 0.85 * (1.0 - uFade)); }`,
  });
  {
    // the arm: a long rounded mint limb lying across the frame, the shirt sleeve at one end
    const arm = new THREE.CapsuleGeometry(2.4, 10, 12, 32).rotateZ(Math.PI / 2 - 0.2);
    mesh(arm, flat(PAL.mint, 0.75), skinIns, 0, 0, 0);
    const sleeve = new THREE.CylinderGeometry(2.7, 2.7, 3.2, 32).rotateZ(Math.PI / 2 - 0.2);
    mesh(sleeve, flat(PAL.cream, 0.8), skinIns, -6.6, -1.35, 0);
    mesh(new THREE.TorusGeometry(2.7, 0.18, 10, 40).rotateY(Math.PI / 2).rotateZ(-0.2), flat(PAL.lilac, 0.6), skinIns, -5.0, -1.02, 0);
    // the marks on the skin facing the camera (+z)
    const fern = mesh(new THREE.PlaneGeometry(4.2, 6.3), fernM, skinIns, -0.9, 0.9, 2.42, false);
    fern.rotation.z = -Math.PI / 2 - 0.2 + Math.PI;
    fern.renderOrder = 3;
    // a soft lilac ground behind
    mesh(new THREE.PlaneGeometry(80, 80), flat('#d8cce8', 0.9), skinIns, 0, 0, -6, false).castShadow = false;
  }

  // ================================================================ HEART: the heart and the monitor
  const heartIns = new THREE.Group();
  heartIns.position.copy(HEART);
  root.add(heartIns);
  const heartO = new THREE.Group();
  heartIns.add(heartO);
  heartO.position.set(0, 1.0, 0);
  {
    const s = new THREE.Shape();
    s.moveTo(0, -1.1);
    s.bezierCurveTo(-0.3, -0.75, -1.25, -0.25, -1.2, 0.35);
    s.bezierCurveTo(-1.15, 0.95, -0.4, 1.15, 0, 0.6);
    s.bezierCurveTo(0.4, 1.15, 1.15, 0.95, 1.2, 0.35);
    s.bezierCurveTo(1.25, -0.25, 0.3, -0.75, 0, -1.1);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2, bevelSegments: 6, curveSegments: 24 });
    g.translate(0, 0, -0.25);
    mesh(g, new THREE.MeshStandardMaterial({ color: '#f2a49c', roughness: 0.5 }), heartO, 0, 0, 0);
    mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), heartO, -0.55, 0.45, 0.5, false);
  }
  mesh(new THREE.PlaneGeometry(80, 80), flat('#f4c8cc', 0.95), heartIns, 0, 0, -3, false).castShadow = false;
  const monTex = canvasTexture(1024, 320, () => undefined);
  const monCanvas = monTex.image as HTMLCanvasElement;
  const monM = new THREE.MeshBasicMaterial({ map: monTex, transparent: true });
  mesh(new THREE.PlaneGeometry(4.0, 1.25), monM, heartIns, 0, -0.85, 0.6, false);

  // the sparks
  const zapG = new THREE.Group();
  root.add(zapG);
  const zapHalo = halo('#fff8e0', 1, zapG, V(0, 0, 0), 0.7);
  billboards.push(zapHalo);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const s = mesh(new THREE.OctahedronGeometry(0.05, 0), glowMat(i % 2 ? '#ffffff' : PAL.butter, 1.8), zapG, 0, 0, 0, false);
    s.userData.d = V(r() - 0.5, r() * 0.9, r() - 0.5).normalize();
    s.userData.sp = 0.6 + r() * 0.8;
    sparks.push(s);
  }

  // ================================================================ labels
  const labels = new Map<string, THREE.Mesh>();
  for (const L of LABELS) {
    const s = sign(L.length * 0.62 + 1.2, 1.4, 768, tag(L, PAL.cream, PAL.ink), root, V(0, 0, 0), 0, 0.3);
    s.userData.billboard = true;
    billboards.push(s);
    labels.set(L, s);
  }

  const face = (cam: THREE.Camera) => {
    for (const b of billboards) {
      if (!b.visible) continue;
      const parentQ = new THREE.Quaternion();
      b.parent?.getWorldQuaternion(parentQ);
      b.quaternion.copy(parentQ.invert().multiply(cam.quaternion));
    }
    // the skin paths turn about the vertical only (they hug a standing figure)
    if (skinG.visible) {
      const d = cam.position.clone().sub(skinG.position);
      skinG.quaternion.setFromAxisAngle(V(0, 1, 0), Math.atan2(d.x, d.z));
    }
    dome.mesh.position.copy(cam.position);
  };
  const white = new THREE.Color('#ffffff');
  const dark = new THREE.Color('#5c5878');

  const W: World = {
    sky: (k) => {
      cloudM.color.copy(white).lerp(dark, clamp01(k));
    },
    kite: (o) => {
      kiteG.visible = stringO.visible = !!o;
      if (!o) return;
      kiteG.position.copy(o.pos);
      kiteG.lookAt(o.hand);
      kiteG.rotateY(Math.PI);
      kiteG.rotateZ(0.25 * Math.sin(o.t * 1.7));
      const len = o.pos.distanceTo(o.hand);
      stringO.position.copy(o.pos).lerp(o.hand, 0.5);
      stringO.quaternion.setFromUnitVectors(V(0, 1, 0), o.pos.clone().sub(o.hand).normalize());
      stringO.scale.set(1, len, 1);
    },
    bolt: (o) => {
      boltCore.visible = boltGlow.visible = !!o && o.k > 0.01;
      if (!o || !boltCore.visible) return;
      const key = `${o.from.toArray().map((v) => v.toFixed(2))}|${o.to.toArray().map((v) => v.toFixed(2))}|${o.seed ?? 1}|${o.w ?? 0.1}`;
      if (key !== boltKey) {
        boltKey = key;
        for (const g of [boltCore, boltGlow]) {
          for (const c of [...g.children]) {
            g.remove(c);
            (c as THREE.Mesh).geometry.dispose();
          }
        }
        const gs = boltGeos(o.from, o.to, o.seed ?? 1, o.w ?? 0.1);
        for (const g of gs.core) boltCore.add(new THREE.Mesh(g, boltCoreM));
        for (const g of gs.glow) {
          const m = new THREE.Mesh(g, boltGlowM);
          m.layers.set(1);
          boltGlow.add(m);
        }
        for (const g of [boltCore, boltGlow]) for (const c of g.children) c.frustumCulled = false;
      }
      for (const m of [boltCoreM, boltGlowM]) {
        m.uniforms.uGrow.value = clamp01(o.grow);
        m.uniforms.uOpacity.value = clamp01(o.k);
      }
      boltGlowM.uniforms.uOpacity.value = clamp01(o.k) * 0.45;
    },
    flash: (o) => {
      flashG.visible = !!o && o.k > 0.01;
      if (!o || !flashG.visible) return;
      flashG.position.copy(o.pos);
      flashH.scale.setScalar((o.size ?? 4) * (0.4 + 0.6 * clamp01(o.k)));
      (flashH.material as THREE.MeshBasicMaterial).opacity = clamp01(o.k);
    },
    skin: (o) => {
      skinG.visible = !!o && o.k > 0.01;
      if (!o || !skinG.visible) return;
      skinG.position.copy(o.pos);
      skinG.scale.setScalar(o.h ?? 1);
      for (const a of skinPaths) {
        a.m.uniforms.uTime.value = o.t;
        a.m.uniforms.uOpacity.value = clamp01(o.k);
        a.m.uniforms.uGrow.value = clamp01(o.k * 1.5);
      }
    },
    steam: (o) => {
      steamG.visible = !!o && o.k > 0.01;
      if (!o || !steamG.visible) return;
      steamG.position.copy(o.pos);
      const S = o.size ?? 1;
      puffs.forEach((p, i) => {
        const [a, b, c] = p.userData.seed as number[];
        const u = (o.t * (0.35 + 0.2 * c) + a) % 1;
        const ang = b * Math.PI * 2;
        p.position.set(Math.cos(ang) * 0.35 * S * (1 + u), (0.3 + 1.6 * u + 0.4 * c) * S, Math.sin(ang) * 0.35 * S * (1 + u));
        p.scale.setScalar(S * (0.35 + 0.7 * u));
        (p.material as THREE.MeshBasicMaterial).opacity = clamp01(o.k) * 0.3 * Math.sin(Math.PI * u);
        void i;
      });
    },
    shoes: (o) => {
      shoeA.visible = shoeB.visible = !!o;
      if (!o) return;
      shoeA.position.copy(o.a);
      shoeB.position.copy(o.b);
      shoeA.rotation.set(o.ra, o.ra * 0.7, o.ra * 0.3);
      shoeB.rotation.set(-o.rb * 0.6, o.rb, o.rb * 0.4);
    },
    arm: (o) => {
      fernM.uniforms.uGrow.value = clamp01(o.grow) * 1.02;
      fernM.uniforms.uFade.value = clamp01(o.fade);
    },
    heart: (o) => {
      const flat = o.t > o.flatFrom && o.t < o.restart;
      const ph = (((o.t % 0.8) + 0.8) % 0.8);
      const beat = flat ? 0 : Math.exp(-ph * 14) + 0.5 * Math.exp(-Math.abs(ph - 0.16) * 20);
      heartO.scale.setScalar(1 + 0.12 * beat);
      heartO.rotation.y = 0.15 * Math.sin(o.t * 0.7);
      const c = monCanvas.getContext('2d')!;
      drawMonitor(c, monCanvas.width, monCanvas.height, o.t, o.flatFrom, o.restart);
      monTex.needsUpdate = true;
    },
    carZap: (o) => {
      carZapG.visible = !!o && o.k > 0.01;
      if (!o || !carZapG.visible) return;
      carZapG.children.forEach((c) => {
        const m = (c as THREE.Mesh).material as THREE.ShaderMaterial;
        m.uniforms.uTime.value = o.t;
        m.uniforms.uOpacity.value = clamp01(o.k);
        m.uniforms.uGrow.value = clamp01(o.k * 1.4);
      });
    },
    zap: (o) => {
      zapG.visible = !!o && o.k > 0.01;
      if (!o || !zapG.visible) return;
      zapG.position.copy(o.pos);
      const s = o.size ?? 1;
      zapHalo.scale.setScalar(s * (0.6 + 2.4 * Math.sin(Math.PI * clamp01(o.k))));
      sparks.forEach((sp, i) => {
        const u = (o.t * sp.userData.sp + i * 0.13) % 1;
        sp.position.copy(sp.userData.d as THREE.Vector3).multiplyScalar(s * (0.3 + 1.2 * u));
        sp.scale.setScalar(s * Math.max(0.01, (1 - u) * clamp01(o.k * 1.5)));
        sp.rotation.set(o.t * 3 + i, o.t * 2, 0);
      });
    },
    label: (o) => {
      for (const [L, s] of labels) {
        const on = o && o.text === L ? clamp01(o.k) : 0;
        s.visible = on > 0.01;
        if (s.visible && o) {
          s.position.copy(o.pos);
          s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
        }
      }
    },
    dome,
    face,
    reset: (t) => {
      W.sky(1);
      W.kite(null);
      W.bolt(null);
      W.flash(null);
      W.skin(null);
      W.steam(null);
      W.shoes(null);
      W.arm({ grow: 0, fade: 0 });
      W.carZap(null);
      W.zap(null);
      W.label(null);
      void t;
      void lerp;
    },
  };
  W.reset(0);
  return W;
}
/** a ground plane's UVs in metres (x, z), so a painted texture keeps its scale */
function planeUVsXZ(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  uv.needsUpdate = true;
}

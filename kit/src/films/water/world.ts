// The water film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   ROAD   a park on a hot day: the marathon road, grass, trees, barriers and a crowd, arches (START, MILE 20,
//          FINISH), the water station (a table of cups), the medical tent (a cot, a drip stand), eight runner pins
//   BODY   inserts on a pink studio floor: the kidney under a tap (the extra water fills a BLOOD tank), the cells
//          in the blood (salt grains, water drops, cells that swell), the head (a skull cut open, the brain)
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, rng, smoothstep } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const PAL = {
  mint: '#9fd8c4',
  peach: '#f6b89a',
  butter: '#f5dc8a',
  lilac: '#c3b1e1',
  coral: '#ef7a6a',
  cream: '#fbf3e4',
  ink: '#2a2230',
  sky: '#8fd3ee',
  water: '#5fb8e0',
  rose: '#f4a3b5',
};

/** where the light comes from (a high hot sun) */
export const SUN_DIR = new THREE.Vector3(-0.35, 0.8, 0.48).normalize();
export const ROAD = V(0, 0, 0);
/** the road runs along x; the runners keep to z ~ 0.8 */
export const LANE = 0.8;
export const START_X = -40;
export const MILE_X = 40;
export const FIN_X = 100;
/** the water station: a table at the road's +z side */
export const STATION = V(0, 0, 4.4);
/** the medical tent, off the road at -z */
export const TENT = V(MILE_X - 6, 0, -10);
/** the body inserts */
export const BODY = V(3000, 0, 0);
export const KIDNEY = V(3000, 0, 0);
export const CELLS = V(3016, 0, 0);
export const HEAD = V(3032, 0, 0);
/** the eight runner pins near the finish */
export const PINS = V(FIN_X - 8, 0, -1.2);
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


// ---------------------------------------------------------------- textures
/** sand: warm cream with darker and lighter grains, a few inked, and wind ripples */
function planeUVsXZ(g: THREE.BufferGeometry, k = 1) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
  uv.needsUpdate = true;
}

// ---------------------------------------------------------------- painted textures
function grassTex(seed: number) {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = '#a9d68f';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) {
      const x = r() * 1024, y = r() * 1024, h = 10 + r() * 16;
      c.strokeStyle = ['#8fc47c', '#bfe0a0', '#9ccd86', '#7fb870'][i % 4];
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 8, y - h);
      c.stroke();
    }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = ['#fbf3e4', '#f5dc8a', '#f4a3b5'][i % 3];
      c.beginPath();
      c.arc(r() * 1024, r() * 1024, 4 + r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }, [1, 1]);
}
function roadTex() {
  return canvasTexture(1024, 256, (c) => {
    const r = rng(3);
    c.fillStyle = '#b7aec4';
    c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(90,80,110,0.25)' : 'rgba(255,255,255,0.25)';
      c.fillRect(r() * 1024, r() * 256, 3, 3);
    }
    c.fillStyle = '#d9d2e2';
    for (let x = 0; x < 1024; x += 128) c.fillRect(x + 20, 122, 70, 12);
  }, [1, 1]);
}
function foldTex() {
  return canvasTexture(1024, 512, (c) => {
    const r = rng(7);
    c.fillStyle = '#f9c8d2';
    c.fillRect(0, 0, 1024, 512);
    c.strokeStyle = '#e597aa';
    c.lineWidth = 9;
    c.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      let x = r() * 1024, y = r() * 512;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        const nx = x + (r() - 0.5) * 120, ny = y + (r() - 0.5) * 90;
        c.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, nx, ny);
        x = nx;
        y = ny;
      }
      c.stroke();
    }
  }, [1, 1]);
}

// ---------------------------------------------------------------- the world
export interface World {
  /** the park: the crowd bobbing, the cups on the station table (how many taken), the drip falling */
  park: (t: number) => void;
  /** the kidney under the tap: flow 0..2 (1 = all it can take), extra 0..1 (the BLOOD tank's level), t */
  kidney: (o: { flow: number; extra: number; t: number } | null) => void;
  /** the cells in the blood: thin 0..1 (the salt spreads out, water drops come in), rush 0..1 (the drops go into the
   *  cells), swell 0..1 (the cells blow up) */
  cells: (o: { thin: number; rush: number; swell: number; t: number }) => void;
  /** the head: the brain's swelling 0..1 (pressing on the skull, the arrows pulse) */
  brain: (o: { swell: number; t: number }) => void;
  /** the eight runner pins: how far the one watery pin has turned blue (0..1), how far they've popped up */
  pins: (o: { k: number; blue: number; t: number }) => void;
  /** the drip in the tent: 0 off .. 1 dripping */
  drip: (k: number, t: number) => void;
  /** a tag in the air at pos (one of the LABELS) */
  label: (o: { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export const LABELS = ['ABOUT 1 LITER AN HOUR', 'LESS SALT', 'CELLS SWELL', 'HARD SKULL', '1 IN 8 RUNNERS'];

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const m4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const S1 = V(1, 1, 1);
  const col = new THREE.Color();

  // ================================================================ ROAD: the park
  const park = new THREE.Group();
  root.add(park);
  {
    const gt = grassTex(12);
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    const g = new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2);
    planeUVsXZ(g, 0.12);
    mesh(g, new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }), park, 0, 0, 0, false).castShadow = false;
    const rt = roadTex();
    rt.wrapS = THREE.RepeatWrapping;
    rt.repeat.set(40, 1);
    mesh(new THREE.PlaneGeometry(320, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9 }), park, 20, 0.01, 0, false).castShadow = false;
    for (const z of [-3.6, 3.6]) mesh(new THREE.BoxGeometry(320, 0.14, 0.25), flat(PAL.cream, 0.8), park, 20, 0.07, z, false);
    // trees: round pastel crowns on trunks, both sides of the road
    const crownG = new THREE.IcosahedronGeometry(1, 1);
    const trunkG = new THREE.CylinderGeometry(0.18, 0.26, 1, 7);
    const NT = 120;
    const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), NT);
    const trunks = new THREE.InstancedMesh(trunkG, flat('#a8846a', 0.9), NT);
    for (let i = 0; i < NT; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -90 + r() * 220, z = side * (11 + r() * 40);
      if (Math.hypot(x - TENT.x, z - TENT.z) < 7) continue;
      const h = 2.4 + r() * 2, s = 1.6 + r() * 1.4;
      m4.compose(V(x, h / 2, z), Q0, V(1, h, 1));
      trunks.setMatrixAt(i, m4);
      m4.compose(V(x, h + s * 0.7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), V(s, s * 1.1, s));
      crowns.setMatrixAt(i, m4);
      crowns.setColorAt(i, col.set(['#8fc47c', '#a8d690', '#7fb88f', '#b8dc96', '#9fd8c4'][i % 5]));
    }
    crowns.castShadow = trunks.castShadow = true;
    park.add(crowns, trunks);
    // barriers along the road and a crowd behind them
    for (const z of [-4.4, 4.4]) {
      for (let x = -60; x < 130; x += 3) {
        if (z > 0 && Math.abs(x - STATION.x) < 4) continue;
        if (z < 0 && Math.abs(x - TENT.x) < 5) continue;
        mesh(new THREE.BoxGeometry(2.8, 0.1, 0.06), flat(PAL.coral, 0.6), park, x, 0.95, z);
        mesh(new THREE.BoxGeometry(2.8, 0.1, 0.06), flat(PAL.cream, 0.6), park, x, 0.6, z);
        for (const dx of [-1.3, 1.3]) mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), flat(PAL.cream, 0.6), park, x + dx, 0.5, z);
      }
    }
    const NC = 140;
    const bodyG = new THREE.CapsuleGeometry(0.28, 0.7, 4, 8);
    const headG = new THREE.SphereGeometry(0.24, 12, 10);
    const crowdB = new THREE.InstancedMesh(bodyG, new THREE.MeshStandardMaterial({ roughness: 0.7 }), NC);
    const crowdH = new THREE.InstancedMesh(headG, flat('#fbf3e4', 0.6), NC);
    const crowdP: [number, number, number][] = [];
    for (let i = 0; i < NC; i++) {
      const side = i % 2 ? 1 : -1;
      let x = -55 + r() * 180;
      if (side > 0 && Math.abs(x - STATION.x) < 5) x += 10;
      if (side < 0 && Math.abs(x - TENT.x) < 6) x += 12;
      const z = side * (5.0 + r() * 1.6);
      crowdP.push([x, z, r() * 6]);
      crowdB.setColorAt(i, col.set([PAL.mint, PAL.peach, PAL.butter, PAL.lilac, PAL.coral, PAL.sky][i % 6]));
    }
    crowdB.castShadow = true;
    park.add(crowdB, crowdH);
    park.userData.crowd = { crowdB, crowdH, crowdP };
    // arches over the road: START, MILE 20, FINISH
    const arch = (x: number, label: string, color: string) => {
      for (const z of [-4.0, 4.0]) mesh(new THREE.CylinderGeometry(0.16, 0.16, 5, 10), flat(color, 0.6), park, x, 2.5, z);
      mesh(new THREE.BoxGeometry(0.3, 0.3, 8.4), flat(color, 0.6), park, x, 5, 0);
      for (const ry of [Math.PI / 2, -Math.PI / 2]) {
        sign(6.4, 1.3, 1024, (c, W, H) => {
          roundRect(c, 6, 6, W - 12, H - 12, 30);
          c.fillStyle = color;
          c.fill();
          c.lineWidth = 12;
          c.strokeStyle = PAL.ink;
          c.stroke();
          text(c, label, W / 2, H * 0.54, H * 0.5, PAL.ink);
        }, park, V(x + (ry > 0 ? 0.17 : -0.17), 4.35, 0), ry);
      }
    };
    arch(START_X, 'START', PAL.butter);
    arch(MILE_X, 'MILE 20', PAL.peach);
    arch(FIN_X, 'FINISH', PAL.mint);
    // a direction arrow after mile 20 (he runs the wrong way, against it)
    for (const z of [-3.9, 3.9]) sign(1.6, 0.8, 512, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 24);
      c.fillStyle = PAL.cream;
      c.fill();
      c.lineWidth = 10;
      c.strokeStyle = PAL.ink;
      c.stroke();
      text(c, z < 0 ? 'FINISH →' : '← FINISH', W / 2, H * 0.54, H * 0.4, PAL.ink); // each read from the road: the arrow points +x
    }, park, V(MILE_X + 2.2, 1.6, z), z < 0 ? 0 : Math.PI);
    for (const z of [-3.9, 3.9]) mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), flat(PAL.cream, 0.6), park, MILE_X + 2.2, 0.7, z + (z < 0 ? -0.02 : 0.02));
    // the water station: a table of cups and a WATER sign
    const S = STATION;
    mesh(new THREE.BoxGeometry(5, 0.08, 1.0), flat(PAL.cream, 0.6), park, S.x, 0.92, S.z);
    for (const dx of [-2.3, 2.3]) for (const dz of [-0.4, 0.4]) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), flat('#9a90a8', 0.5, 0.4), park, S.x + dx, 0.45, S.z + dz);
    mesh(new THREE.BoxGeometry(5, 0.5, 0.04), flat(PAL.sky, 0.6), park, S.x, 0.62, S.z - 0.5);
    const cupG = new THREE.CylinderGeometry(0.075, 0.055, 0.16, 10);
    const NCUP = 48;
    const cups = new THREE.InstancedMesh(cupG, flat('#fbf3ea', 0.5), NCUP);
    for (let i = 0; i < NCUP; i++) {
      const x = S.x - 2.2 + (i % 16) * 0.29, z = S.z - 0.3 + Math.floor(i / 16) * 0.3;
      m4.compose(V(x, 1.04, z), Q0, S1);
      cups.setMatrixAt(i, m4);
    }
    park.add(cups);
    for (const dx of [-2.4, 2.4]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 8), flat('#9a90a8', 0.5, 0.4), park, S.x + dx, 1.5, S.z + 0.45);
    sign(3.4, 0.8, 1024, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 30);
      c.fillStyle = PAL.sky;
      c.fill();
      c.lineWidth = 12;
      c.strokeStyle = PAL.ink;
      c.stroke();
      text(c, 'WATER', W / 2, H * 0.55, H * 0.56, PAL.ink);
    }, park, V(S.x, 2.75, S.z + 0.45), Math.PI, 0.45); // lit from within: the sun is behind it
    // the sun: a hot white-yellow disc with a big halo, high in the sky
    const sunP = SUN_DIR.clone().multiplyScalar(260);
    mesh(new THREE.SphereGeometry(9, 24, 16), glowMat('#fff6c8', 1.6), park, sunP.x, sunP.y, sunP.z, false).layers.set(1);
    halo('#ffe8a0', 90, park, sunP, 0.8);
  }
  // the medical tent: walls, a striped roof, a red cross; a cot and a drip stand inside
  const tent = new THREE.Group();
  tent.position.copy(TENT);
  root.add(tent);
  const dripDrop = mesh(new THREE.SphereGeometry(0.025, 8, 6), glowMat('#cfefff', 1.1), tent, 0, 0, 0, false);
  {
    const wallM = new THREE.MeshStandardMaterial({ color: '#fbf6f0', roughness: 0.8, side: THREE.DoubleSide });
    mesh(new THREE.PlaneGeometry(6, 2.6), wallM, tent, 0, 1.3, -2.2, false);
    for (const x of [-3, 3]) mesh(new THREE.PlaneGeometry(4.4, 2.6).rotateY(Math.PI / 2), wallM, tent, x, 1.3, 0, false);
    const rt = canvasTexture(512, 512, (c) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? '#fbf6f0' : PAL.coral;
        c.fillRect(i * 64, 0, 64, 512);
      }
    }, [1, 1]);
    const roof = mesh(new THREE.ConeGeometry(4.4, 1.6, 4, 1, true), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.8, side: THREE.DoubleSide }), tent, 0, 3.4, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.75);
    for (const [x, z] of [[-3, 2.2], [3, 2.2], [-3, -2.2], [3, -2.2]]) mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.7, 8), flat('#9a90a8', 0.5, 0.4), tent, x, 1.35, z);
    mesh(new THREE.BoxGeometry(6.1, 0.1, 0.1), flat('#9a90a8', 0.5, 0.4), tent, 0, 2.62, 2.2);
    sign(1.1, 1.1, 256, (c, W, H) => {
      c.fillStyle = '#ffffff';
      roundRect(c, 4, 4, W - 8, H - 8, 30);
      c.fill();
      c.lineWidth = 8;
      c.strokeStyle = PAL.ink;
      c.stroke();
      c.fillStyle = '#e0505a';
      c.fillRect(W * 0.38, H * 0.16, W * 0.24, H * 0.68);
      c.fillRect(W * 0.16, H * 0.38, W * 0.68, H * 0.24);
    }, tent, V(0, 3.0, 2.25), 0);
    // the cot
    mesh(new THREE.BoxGeometry(2.2, 0.16, 0.9), flat(PAL.mint, 0.7), tent, -0.6, 0.55, -1.2);
    for (const dx of [-1, 1]) for (const dz of [-0.38, 0.38]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), flat('#9a90a8', 0.5, 0.4), tent, -0.6 + dx, 0.25, -1.2 + dz);
    mesh(new THREE.BoxGeometry(0.5, 0.12, 0.7), flat(PAL.cream, 0.7), tent, -1.45, 0.69, -1.2);
    // the drip stand: a pole, a hook, a bag marked SALT, a tube down to the cot
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), flat('#9a90a8', 0.4, 0.5), tent, 0.9, 1.05, -1.5);
    mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 5), flat('#9a90a8', 0.4, 0.5), tent, 0.9, 0.02, -1.5);
    mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), flat('#9a90a8', 0.4, 0.5), tent, 0.9, 2.08, -1.5);
    const bag = sign(0.42, 0.56, 256, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 40);
      c.fillStyle = '#dff3fb';
      c.fill();
      c.lineWidth = 9;
      c.strokeStyle = PAL.ink;
      c.stroke();
      c.fillStyle = '#bfe6f5';
      c.fillRect(14, H * 0.42, W - 28, H * 0.5);
      text(c, 'SALT', W / 2, H * 0.3, H * 0.15, PAL.ink);
    }, tent, V(0.9, 1.75, -1.46), 0);
    void bag;
    // the drip chamber under the bag and the tube
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.2, transparent: true, opacity: 0.7 }), tent, 0.9, 1.33, -1.46, false);
    dashTube(tent, [V(0.9, 1.22, -1.46), V(0.85, 0.9, -1.4), V(0.4, 0.85, -1.25), V(-0.2, 0.8, -1.2)], 0.012, '#cfefff', 10, 0.2);
    tent.userData.drip = V(0.9, 1.42, -1.46);
  }
  // the eight runner pins near the finish (one turns blue: blood too watery)
  const pins = new THREE.Group();
  pins.position.copy(PINS);
  root.add(pins);
  const pinMats: THREE.MeshStandardMaterial[] = [];
  {
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshStandardMaterial({ color: ['#f6dcc4', '#f3d0b8', '#f8e4c8', '#f1d6c0'][i % 4], roughness: 0.6 }); // light and alike, so the one blue pin stands out
      pinMats.push(m);
      const g = new THREE.Group();
      g.position.set(((i % 4) - 1.5) * 0.72, 0, Math.floor(i / 4) * -0.9);
      mesh(new THREE.CapsuleGeometry(0.26, 0.6, 4, 10), m, g, 0, 0.6, 0);
      mesh(new THREE.SphereGeometry(0.24, 14, 10), flat(PAL.cream, 0.6), g, 0, 1.32, 0);
      pins.add(g);
    }
  }

  // ================================================================ BODY: the pink studio floor under all three inserts
  const body = new THREE.Group();
  root.add(body);
  // round 3: the studio had no detail (1.0-1.4% edge pixels in every body insert): a tiled floor with ink-rose grout,
  // and a wall of soft outlined cells, both kept pale so the props still read first
  const floorTex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#f7c6c8';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#f2b9bd';
    c.fillRect(128, 0, 128, 128);
    c.fillRect(0, 128, 128, 128);
    c.strokeStyle = '#d68e98';
    c.lineWidth = 6;
    c.strokeRect(0, 0, 256, 256);
    c.beginPath();
    c.moveTo(128, 0); c.lineTo(128, 256); c.moveTo(0, 128); c.lineTo(256, 128);
    c.stroke();
  }, [30, 15]);
  const wallTex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#f9d4d0';
    c.fillRect(0, 0, 512, 512);
    const rr = rng(77);
    for (let k = 0; k < 14; k++) {
      const x = rr() * 512, y = rr() * 512, rad = 26 + rr() * 30;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        c.beginPath();
        c.arc(x + dx, y + dy, rad, 0, Math.PI * 2);
        c.fillStyle = '#fbe0dc';
        c.fill();
        c.lineWidth = 6;
        c.strokeStyle = '#e6a8ad';
        c.stroke();
        c.beginPath();
        c.arc(x + dx + rad * 0.2, y + dy - rad * 0.15, rad * 0.28, 0, Math.PI * 2);
        c.fillStyle = '#f6cccb';
        c.fill();
      }
    }
  }, [16, 4]);
  const floorM = flat('#ffffff', 0.9);
  floorM.map = floorTex;
  const wallM = flat('#ffffff', 0.9);
  wallM.map = wallTex;
  mesh(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2), floorM, body, BODY.x + 16, -2.6, 0, false).castShadow = false;
  mesh(new THREE.PlaneGeometry(120, 30), wallM, body, BODY.x + 16, 12, -8, false).castShadow = false;
  // the kidney under a tap; the BLOOD tank beside it
  const K = KIDNEY;
  const kid = new THREE.Group();
  kid.position.copy(K);
  body.add(kid);
  const kidM = new THREE.MeshStandardMaterial({ color: '#e59aaa', roughness: 0.45 });
  const kidBody = mesh(new THREE.SphereGeometry(1, 40, 28), kidM, kid, 0, 0, 0);
  kidBody.scale.set(1.2, 1.7, 0.8);
  mesh(new THREE.SphereGeometry(0.55, 24, 16), flat('#f0b0bf', 0.5), kid, 0.95, 0, 0.1).scale.set(0.8, 1.1, 0.7);
  // the output: a tube from the kidney down to the floor
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 10), flat('#f0d890', 0.5), kid, 1.0, -1.6, 0.1);
  // the tap above
  mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 12).rotateZ(Math.PI / 2), flat('#a8b4c8', 0.35, 0.6), kid, 0.6, 3.8, 0);
  mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.5, 12), flat('#a8b4c8', 0.35, 0.6), kid, -0.1, 3.5, 0);
  mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.5, 12), flat('#a8b4c8', 0.35, 0.6), kid, 2.6, 3.5, 0);
  const valve = mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 20), flat(PAL.coral, 0.5), kid, -1.2, 4.2, 0);
  for (const a of [0, Math.PI / 2]) mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06).rotateZ(a), flat(PAL.coral, 0.5), valve, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), flat('#a8b4c8', 0.35, 0.6), kid, -1.2, 4.0, 0);
  // the BLOOD tank: glass with rosy water, its level rising with the extra
  const tank = new THREE.Group();
  tank.position.set(2.6, -2.6, 0);
  kid.add(tank);
  mesh(new THREE.BoxGeometry(1.6, 2.4, 1.0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.25 }), tank, 0, 1.2, 0, false);
  const tankW = mesh(new THREE.BoxGeometry(1.5, 1, 0.9), new THREE.MeshStandardMaterial({ color: '#e87a8e', roughness: 0.3, transparent: true, opacity: 0.85 }), tank, 0, 0.5, 0, false);
  const tankBlue = mesh(new THREE.BoxGeometry(1.5, 1, 0.9), new THREE.MeshStandardMaterial({ color: '#7fc4e8', roughness: 0.3, transparent: true, opacity: 0.85 }), tank, 0, 0.5, 0, false);
  sign(1.4, 0.5, 512, tag('BLOOD', PAL.cream, PAL.ink), tank, V(0, 2.75, 0.1), 0);
  const ND = 70;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: '#6fc4ec', roughness: 0.15 }), ND);
  drops.frustumCulled = false;
  kid.add(drops);
  const dropSeed = Array.from({ length: ND }, () => [r(), r(), r()]);

  // the cells in the blood: big soft cells, salt grains, water drops
  const C = CELLS;
  const cellsG = new THREE.Group();
  cellsG.position.copy(C);
  body.add(cellsG);
  const cellPos: THREE.Vector3[] = [];
  const cellMeshes: THREE.Group[] = [];
  {
    const cm = new THREE.MeshStandardMaterial({ color: '#f9d0bc', roughness: 0.35, transparent: true, opacity: 0.9 });
    const nm = flat('#d9708a', 0.5);
    const spots: [number, number, number][] = [[-2.6, 0.6, -0.6], [0, 1.4, -1.2], [2.5, 0.5, -0.4], [-1.3, -1.4, 0.2], [1.4, -1.3, 0.3], [-3.6, -1.6, -1.6], [3.7, -1.5, -1.4]];
    for (const [x, y, z] of spots) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      mesh(new THREE.SphereGeometry(0.85, 32, 22), cm, g, 0, 0, 0);
      mesh(new THREE.SphereGeometry(0.3, 16, 12), nm, g, 0.15, 0.1, 0.3);
      cellsG.add(g);
      cellPos.push(V(x, y, z));
      cellMeshes.push(g);
    }
  }
  const NS = 70;
  const salt = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), flat('#ffffff', 0.4), NS);
  const saltP = Array.from({ length: NS }, () => V((r() - 0.5) * 7.5, (r() - 0.5) * 4.6, (r() - 0.5) * 1.8 + 0.6));
  const saltR = Array.from({ length: NS }, () => new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)));
  cellsG.add(salt);
  const NW = 90;
  const wdrops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#6fc4ec', roughness: 0.15 }), NW);
  const wP = Array.from({ length: NW }, () => V((r() - 0.5) * 8, (r() - 0.5) * 5, (r() - 0.5) * 1.6 + 0.8));
  const wCell = wP.map((p) => cellPos.reduce((best, c, i) => (c.distanceTo(p) < cellPos[best].distanceTo(p) ? i : best), 0));
  salt.frustumCulled = wdrops.frustumCulled = false;
  cellsG.add(wdrops);

  // the head: a skull cut open (the back half, a bowl), the rim, the brain inside, arrows of pressure
  const H = HEAD;
  const head = new THREE.Group();
  head.position.copy(H);
  body.add(head);
  const skullR = 2.3;
  mesh(new THREE.SphereGeometry(skullR, 48, 32, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.7, side: THREE.DoubleSide }), head, 0, 0, 0);
  mesh(new THREE.TorusGeometry(skullR, 0.14, 12, 64), flat('#f6ecd8', 0.6), head, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(0.9, 1.1, 2.4, 24), flat(PAL.mint, 0.7), head, 0, -3.2, -0.6);
  const ft = foldTex();
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  const brainM = mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.5 }), head, 0, 0.1, -0.2);
  const arrows: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const ar = mesh(new THREE.ConeGeometry(0.16, 0.42, 12), flat(PAL.coral, 0.5), head, 0, 0, 0.6, false);
    ar.rotation.z = a - Math.PI / 2;
    ar.userData.a = a;
    arrows.push(ar);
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
    dome.mesh.position.copy(cam.position);
  };

  const W: World = {
    park: (t) => {
      const { crowdB, crowdH, crowdP } = park.userData.crowd as { crowdB: THREE.InstancedMesh; crowdH: THREE.InstancedMesh; crowdP: [number, number, number][] };
      crowdP.forEach(([x, z, ph], i) => {
        const b = Math.abs(Math.sin(t * 3.2 + ph)) * 0.12;
        m4.compose(V(x, 0.63 + b, z), Q0, S1);
        crowdB.setMatrixAt(i, m4);
        m4.compose(V(x, 1.5 + b, z), Q0, S1);
        crowdH.setMatrixAt(i, m4);
      });
      crowdB.instanceMatrix.needsUpdate = crowdH.instanceMatrix.needsUpdate = true;
    },
    kidney: (o) => {
      kid.visible = !!o;
      if (!o) return;
      const t = o.t;
      const work = 0.03 * Math.sin(t * 7) * clamp01(o.flow);
      kidBody.scale.set(1.2 * (1 + work), 1.7 * (1 - work), 0.8);
      valve.rotation.z = -o.flow * 2.5;
      const nIn = Math.round(ND * 0.45 * clamp01(o.flow));
      const nOut = Math.round(ND * 0.5 * clamp01(o.flow - 1));
      dropSeed.forEach(([a, b, c], i) => {
        let p = V(0, -50, 0);
        let s = 1;
        if (i < nIn) {
          const u = (t * 1.3 + a) % 1;
          p = V(-0.1 + (c - 0.5) * 0.08, lerp(3.25, 1.55, u * u), 0);
          s = 0.8 + 0.4 * b;
        } else if (i >= ND * 0.5 && i - ND * 0.5 < nOut) {
          const u = (t * 1.2 + a) % 1;
          p = V(2.6 + (c - 0.5) * 0.1, lerp(3.25, -2.6 + 0.3 + 2.2 * clamp01(o.extra), u * u), 0);
          s = 0.8 + 0.4 * b;
        }
        m4.compose(p, Q0, V(s, s, s));
        drops.setMatrixAt(i, m4);
      });
      drops.instanceMatrix.needsUpdate = true;
      const lv = 0.6 + 1.6 * clamp01(o.extra);
      tankW.scale.y = 0.6;
      tankW.position.y = 0.3;
      tankBlue.scale.y = Math.max(0.001, lv - 0.6);
      tankBlue.position.y = 0.6 + (lv - 0.6) / 2;
      tankBlue.visible = lv > 0.62;
    },
    cells: (o) => {
      const sw = clamp01(o.swell);
      cellMeshes.forEach((g, i) => {
        const wob = 0.02 * Math.sin(o.t * 2 + i);
        g.scale.setScalar(1 + 0.6 * sw + wob);
        g.position.y = cellPos[i].y + 0.05 * Math.sin(o.t * 0.8 + i * 1.3);
      });
      const th = clamp01(o.thin);
      saltP.forEach((p, i) => {
        const gone = i / NS < th * 0.55; // the salt thins: fewer grains in view, and those spread wider
        const q = p.clone().multiplyScalar(1 + 0.6 * th);
        q.y += 0.06 * Math.sin(o.t * 1.5 + i);
        const s = gone ? 0.001 : 1;
        m4.compose(q, saltR[i], V(s, s, s));
        salt.setMatrixAt(i, m4);
      });
      salt.instanceMatrix.needsUpdate = true;
      const ru = clamp01(o.rush);
      wP.forEach((p, i) => {
        const on = i / NW < th;
        const k = smoothstep(i / NW * 0.5, i / NW * 0.5 + 0.5, ru);
        const target = cellPos[wCell[i]].clone();
        const q = p.clone().lerp(target, k);
        q.y += 0.08 * Math.sin(o.t * 2 + i) * (1 - k);
        const s = on ? (1 - smoothstep(0.85, 1, k)) : 0.001;
        m4.compose(q, Q0, V(s, s, s));
        wdrops.setMatrixAt(i, m4);
      });
      wdrops.instanceMatrix.needsUpdate = true;
    },
    brain: (o) => {
      const s = clamp01(o.swell);
      const sx = Math.min(1.6 * (1 + 0.35 * s), skullR - 0.12);
      brainM.scale.set(sx, Math.min(1.25 * (1 + 0.45 * s), skullR - 0.15), 1.1 * (1 + 0.3 * s));
      brainM.rotation.y = 0.15 * Math.sin(o.t * 0.5);
      arrows.forEach((ar, i) => {
        const a = ar.userData.a as number;
        const pulse = 0.5 + 0.5 * Math.sin(o.t * 6 - i);
        const d = skullR - 0.35 - 0.08 * pulse;
        ar.position.set(Math.cos(a) * d, 0.1 + Math.sin(a) * d * 0.95, 0.9);
        ar.scale.setScalar(Math.max(0.001, smoothstep(0.45, 0.8, s)) * (0.85 + 0.3 * pulse));
      });
    },
    pins: (o) => {
      pins.visible = o.k > 0.01;
      pins.children.forEach((g, i) => {
        const u = clamp01(o.k * 1.6 - i * 0.08);
        g.scale.setScalar(Math.max(0.001, u < 1 ? 1.15 * Math.sin(u * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1));
        g.position.y = i === 2 ? 0.15 * clamp01(o.blue) * Math.abs(Math.sin(o.t * 4)) : 0;
      });
      pinMats[2].color.set('#f8e4c8').lerp(col.set('#5fb8e0'), clamp01(o.blue));
    },
    drip: (k, t) => {
      dripDrop.visible = k > 0.01;
      const p = tent.userData.drip as THREE.Vector3;
      const u = (t * 1.4) % 1;
      dripDrop.position.set(p.x, p.y - 0.18 * u * u, p.z);
    },
    label: (o) => {
      for (const [L, s] of labels) {
        const on = o && o.text === L ? clamp01(o.k) : 0;
        s.visible = on > 0.01;
        if (s.visible && o) {
          s.position.copy(o.pos);
          s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
          const m = s.material as THREE.MeshStandardMaterial;
          m.color.setScalar(o.dim ?? 1);
          m.emissiveIntensity = 0.3 * (o.dim ?? 1) ** 3;
        }
      }
    },
    dome,
    face,
    reset: (t) => {
      W.park(t);
      W.kidney({ flow: 0, extra: 0, t });
      W.cells({ thin: 0, rush: 0, swell: 0, t });
      W.brain({ swell: 0, t });
      W.pins({ k: 1, blue: 0, t });
      W.drip(0, t);
      W.label(null);
    },
  };
  W.reset(0);
  return W;
}

// The quicksand film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   BEACH  a quiet beach: sand sloping down to the sea (the tide rises in the story), dunes with grass, the quicksand
//          patch, a warning sign, a beach ball on the water, Mabel's car by the dunes
//   CUT    an insert: a cutaway of the quicksand round Otto's legs, the sand grains and the water between them
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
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
export const BEACH = V(0, 0, 0);
export const CUT = V(3000, 0, 0);
/** the sand's height: a gentle slope up from the sea (-z) to the dunes (+z), the dunes beyond z 22 */
export const sandY = (x: number, z: number) => {
  let y = 0.045 * z;
  if (z > 20) y += 2.6 * Math.pow(Math.sin(Math.min(1, (z - 20) / 14) * Math.PI / 2), 2) * (1 + 0.25 * Math.sin(x * 0.18) + 0.15 * Math.sin(x * 0.41 + 1));
  return y;
};
/** the quicksand patch round Otto (flat, at the sand's height there) */
export const QS = V(0, 0, 0);
export const QS_R = 2.4;
/** Mabel's car by the dunes; where the beach ball floats */
export const CAR = V(-9, sandY(-9, 16), 16);
export const CAR_YAW = 1.2;
export const BALL = V(5, 0, -26);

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
function sandTex(seed: number, wet = false) {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = wet ? '#c9a373' : '#f0d6a4';
    c.fillRect(0, 0, 1024, 1024);
    // ripples: soft wavy bands
    c.lineWidth = 6;
    for (let k = 0; k < 14; k++) {
      c.strokeStyle = wet ? 'rgba(150,110,70,0.35)' : 'rgba(200,160,110,0.45)';
      c.beginPath();
      for (let x = 0; x <= 1024; x += 16) {
        const y = k * 73 + 18 * Math.sin((x / 1024) * Math.PI * 4 + k) + 8 * Math.sin((x / 1024) * Math.PI * 10);
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    for (let i = 0; i < 1400; i++) {
      const x = r() * 1024, y = r() * 1024, s = 2 + r() * 7;
      c.fillStyle = (wet ? ['#b48c5e', '#d8b386', '#a37c52', '#e0c294'] : ['#e2c48e', '#f8e4bc', '#d4b07a', '#c9a06a'])[Math.floor(r() * 4)];
      c.beginPath();
      c.ellipse(x, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      c.fill();
      if (s > 7.5) {
        c.lineWidth = 2;
        c.strokeStyle = 'rgba(90,60,40,0.5)';
        c.stroke();
      }
    }
  }, [1, 1]);
}
/** the sea: pale turquoise with lighter wave streaks */
function seaTex() {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(9);
    c.fillStyle = '#7fd0d8';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 160; i++) {
      const x = r() * 1024, y = r() * 1024, w = 40 + r() * 140;
      c.strokeStyle = i % 3 ? 'rgba(255,255,255,0.45)' : 'rgba(60,150,170,0.5)';
      c.lineWidth = 4 + r() * 4;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + w / 2, y - 10, x + w, y);
      c.stroke();
    }
  }, [1, 1]);
}

// ---------------------------------------------------------------- the world
export interface World {
  /** the beach: the sea's level (the tide), the quicksand (0 firm .. 1 liquid, rippling) */
  beach: (t: number, o?: { tide?: number; liquid?: number }) => void;
  /** the cutaway: the grains packed (0 loose .. 1 packed), the water's place (-1 seeped down .. 0 between .. 1 squeezed out) */
  cut: (o: { pack: number; water: number; t: number }) => void;
  /** wet ripples spreading round a point on the quicksand (0..1) */
  ripple: (o: { pos: THREE.Vector3; k: number; t: number } | null) => void;
  /** water seeping down round his legs (dashes running down), 0..1 */
  seep: (o: { pos: THREE.Vector3; k: number; t: number; dir?: number } | null) => void;
  /** a tag in the air at pos (one of the LABELS) */
  label: (o: { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export const LABELS = ['2× DENSER THAN YOU', 'PACKED TIGHT', 'FORCE TO LIFT A CAR', 'THE REAL DANGER', 'QUICKSAND'];

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);

  // ================================================================ BEACH
  const beachG = new THREE.Group();
  beachG.position.copy(BEACH);
  root.add(beachG);
  const sea = new THREE.Group();
  root.add(sea);
  const qsM = new THREE.MeshStandardMaterial({ map: sandTex(21, true), roughness: 0.9 });
  qsM.map!.repeat.set(1.5, 1.5);
  {
    const g = new THREE.PlaneGeometry(400, 400, 200, 200).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, sandY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    planeUVsXZ(g, 0.25);
    const st = sandTex(12);
    st.wrapS = st.wrapT = THREE.RepeatWrapping;
    mesh(g, new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 }), beachG, 0, 0, 0, false).castShadow = false;
    // wet sand near the water line: a darker band (follows the tide in beach())
    // the quicksand patch: a wet, darker disc, a little lower
    const qs = mesh(new THREE.CircleGeometry(QS_R, 64).rotateX(-Math.PI / 2), qsM, beachG, QS.x, QS.y + 0.012, QS.z, false);
    qs.castShadow = false;
    beachG.userData.qs = qs;
    // a soft rim round it
    mesh(new THREE.RingGeometry(QS_R, QS_R + 0.35, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dcbf8c', roughness: 0.95, transparent: true, opacity: 0.8 }), beachG, QS.x, QS.y + 0.008, QS.z, false).castShadow = false;
    // dune grass: tufts of thin blades on the dunes and the upper beach
    const bladeG = new THREE.PlaneGeometry(1, 1, 1, 6);
    {
      const pos = bladeG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5;
        pos.setXYZ(i, pos.getX(i) * (1 - y * 0.9), y, 0.3 * y * y);
      }
      bladeG.computeVertexNormals();
    }
    const N = 900;
    const blades = new THREE.InstancedMesh(bladeG, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), N);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    let n = 0;
    while (n < N) {
      const cx = (r() - 0.5) * 120, cz = 17 + r() * 18;
      for (let k = 0; k < 9 && n < N; k++) {
        const x = cx + (r() - 0.5) * 1.4, z = cz + (r() - 0.5) * 1.4;
        const h = 0.6 + r() * 0.8;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.5));
        m4.compose(V(x, sandY(x, z) - 0.05, z), q, V(0.06 + r() * 0.05, h, h));
        blades.setMatrixAt(n, m4);
        blades.setColorAt(n, col.set(['#a8c890', '#c3d89a', '#8fbf86', '#d6dca0'][n % 4]));
        n++;
      }
    }
    beachG.add(blades);
    // shells and pebbles scattered on the sand (none on the quicksand)
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 60, z = -12 + r() * 30;
      if (Math.hypot(x - QS.x, z - QS.z) < QS_R + 0.8) continue;
      const s = 0.06 + r() * 0.14;
      const shell = i % 3 === 0;
      const o = mesh(shell ? new THREE.ConeGeometry(s, s * 0.6, 7) : new THREE.DodecahedronGeometry(s, 0), flat([PAL.peach, PAL.cream, PAL.lilac, '#e8d2b8', PAL.coral][i % 5], 0.6), beachG, x, sandY(x, z) + s * 0.3, z);
      o.rotation.set(shell ? -Math.PI / 2 + 0.3 : r() * 3, r() * 3, 0);
      o.scale.y = shell ? 1 : 0.5;
    }
    // driftwood
    for (const [x, z, a] of [[6, 6, 0.4], [-7, 2, -0.8], [11, -3, 1.4]] as [number, number, number][]) {
      const d = mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 8).rotateZ(Math.PI / 2), flat('#c8ad90', 0.9), beachG, x, sandY(x, z) + 0.12, z);
      d.rotation.y = a;
    }
    // the warning sign by the patch: a post and a butter board
    const post = mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), flat('#b89a78', 0.8), beachG, -3.6, sandY(-3.6, -1.2) + 0.9, -1.2);
    void post;
    sign(1.7, 0.7, 512, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 24);
      c.fillStyle = PAL.butter;
      c.fill();
      c.lineWidth = 12;
      c.strokeStyle = PAL.ink;
      c.stroke();
      text(c, 'QUICKSAND!', W / 2, H * 0.54, H * 0.42, PAL.ink);
    }, beachG, V(-3.6, sandY(-3.6, -1.2) + 1.65, -1.12), 0.3);
    // the sea: a wide plane, its level set by the tide
    const stx = seaTex();
    stx.wrapS = stx.wrapT = THREE.RepeatWrapping;
    stx.repeat.set(30, 30);
    const seaM = new THREE.MeshStandardMaterial({ map: stx, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92 });
    mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), seaM, sea, 0, 0, -300 + 40, false).castShadow = false;
    sea.userData.mat = seaM;
    // the surf: a white foam strip along the water's edge
    const foam = mesh(new THREE.PlaneGeometry(400, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), sea, 0, 0.02, 0, false);
    sea.userData.foam = foam;
    // the beach ball, bobbing
    const ball = new THREE.Group();
    root.add(ball);
    const cols = [PAL.coral, PAL.cream, PAL.butter, PAL.cream, PAL.mint, PAL.cream];
    for (let i = 0; i < 6; i++) {
      const g2 = new THREE.SphereGeometry(0.6, 24, 16, (i / 6) * Math.PI * 2, Math.PI / 3);
      mesh(g2, flat(cols[i], 0.4), ball, 0, 0, 0);
    }
    beachG.userData.ball = ball;
  }

  // the car by the dunes (Mabel's lilac car, as in the lightning film)
  const carG = new THREE.Group();
  carG.position.copy(CAR);
  carG.rotation.y = CAR_YAW;
  root.add(carG);
  {
    const body = flat(PAL.lilac, 0.35, 0.3);
    mesh(new THREE.BoxGeometry(2.0, 0.62, 4.1), body, carG, 0, 0.62, 0);
    mesh(new THREE.BoxGeometry(1.96, 0.2, 1.2), body, carG, 0, 0.98, 1.4);
    const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f8', transparent: true, opacity: 0.5, roughness: 0.1 });
    mesh(new THREE.BoxGeometry(1.8, 0.72, 2.0), glass, carG, 0, 1.29, -0.25, false);
    mesh(new THREE.BoxGeometry(1.88, 0.08, 2.05), body, carG, 0, 1.68, -0.25);
    const tyre = flat('#3a3046', 0.8);
    for (const x of [-1.0, 1.0]) for (const z of [-1.35, 1.35]) {
      mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 20).rotateZ(Math.PI / 2), tyre, carG, x, 0.38, z);
      mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 16).rotateZ(Math.PI / 2), flat(PAL.cream, 0.4), carG, x, 0.38, z, false);
    }
    for (const x of [-0.6, 0.6]) mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat('#fff2c8', 1.2), carG, x, 0.72, 2.05, false);
    mesh(new THREE.BoxGeometry(2.04, 0.16, 0.12), flat(PAL.cream, 0.5), carG, 0, 0.42, 2.08);
    mesh(new THREE.BoxGeometry(2.04, 0.16, 0.12), flat(PAL.cream, 0.5), carG, 0, 0.42, -2.08);
  }

  // ripples on the quicksand: rings spreading
  const ripG = new THREE.Group();
  root.add(ripG);
  const ripM = new THREE.MeshBasicMaterial({ color: '#f4e2c0', transparent: true, opacity: 0.7, depthWrite: false });
  const rips = Array.from({ length: 4 }, () => mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), ripM.clone(), ripG, 0, 0.03, 0, false));
  // water seeping down round his legs: dashes in a ring, running down
  const seepG = new THREE.Group();
  root.add(seepG);
  const seeps: ReturnType<typeof dashTube>[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rad = 0.35 + 0.15 * (i % 2);
    seeps.push(dashTube(seepG, [V(Math.cos(a) * rad, 0.6, Math.sin(a) * rad), V(Math.cos(a) * rad * 0.9, -0.2, Math.sin(a) * rad * 0.9), V(Math.cos(a) * rad * 0.8, -1.2, Math.sin(a) * rad * 0.8)], 0.025, i % 2 ? '#bff4ff' : '#ffffff', 4, 1.2));
  }

  // ================================================================ CUT: the cutaway of the quicksand
  const cutG = new THREE.Group();
  cutG.position.copy(CUT);
  root.add(cutG);
  const GRAINS = 420;
  const grainM = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 1), grainM, GRAINS);
  grains.frustumCulled = false;
  cutG.add(grains);
  const loose: THREE.Vector3[] = [];
  const packed: THREE.Vector3[] = [];
  {
    // packed: a tight lattice in the box (5 wide, 3 deep, 0.7 thick) round two legs; loose: the same, spread apart with water between
    const col = new THREE.Color();
    let n = 0;
    for (let iy = 0; n < GRAINS && iy < 40; iy++)
      for (let ix = 0; n < GRAINS && ix < 23; ix++)
        for (let iz = 0; n < GRAINS && iz < 3; iz++) {
          const x = -2.4 + ix * 0.21 + (iy % 2) * 0.1, y = -0.1 - iy * 0.19, z = -0.25 + iz * 0.22;
          if (Math.abs(x + 0.35) < 0.16 || Math.abs(x - 0.35) < 0.16) continue; // the legs
          packed.push(V(x + (r() - 0.5) * 0.03, y, z));
          loose.push(V(x * 1.0 + (r() - 0.5) * 0.18, y * 1.0 + 0.04 + (r() - 0.5) * 0.16, z + (r() - 0.5) * 0.1));
          grains.setColorAt(n, col.set(['#f0d6a4', '#e2c48e', '#d4b07a', '#f8e4bc'][n % 4]));
          n++;
        }
    grains.count = n;
    // the back wall and the floor of the cutaway, a frame round the front
    mesh(new THREE.BoxGeometry(5.4, 3.4, 0.1), flat('#c9a373', 0.95), cutG, 0, -1.6, -0.45);
    mesh(new THREE.BoxGeometry(5.6, 0.12, 0.9), flat(PAL.cream, 0.6), cutG, 0, 0.06, 0);
    // the surface line (where the sand meets the air) and the air above it
    // his legs: two ink sticks, his shoes
    for (const x of [-0.35, 0.35]) {
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 10), flat('#141016', 0.6), cutG, x, -1.2, 0.1);
      mesh(new THREE.BoxGeometry(0.22, 0.14, 0.4), flat(PAL.coral, 0.6), cutG, x, -2.8, 0.2);
    }
    // his waistcoat's lower edge peeking above the sand
    mesh(new THREE.BoxGeometry(0.95, 0.5, 0.3), flat('#24493c', 0.7), cutG, 0, 0.3, 0.1);
  }
  const DROPS = 80;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: '#7fd0f0', roughness: 0.2 }), DROPS);
  drops.frustumCulled = false;
  cutG.add(drops);
  const dropSeed = Array.from({ length: DROPS }, () => [r(), r(), r()]);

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
  const m4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const S1 = V(1, 1, 1);

  const W: World = {
    beach: (t, o = {}) => {
      // the tide: 0 low (the water line far down the beach, z -26) .. 1 high (it reaches the patch's edge, z -2.6)
      const k = clamp01(o.tide ?? 0);
      const zEdge = lerp(-26, -QS_R - 0.4, k);
      const level = sandY(0, zEdge);
      sea.position.set(0, level, 0);
      const foam = sea.userData.foam as THREE.Mesh;
      foam.position.z = zEdge + 0.15 * Math.sin(t * 1.3);
      (sea.userData.mat as THREE.MeshStandardMaterial).map!.offset.set(t * 0.004, t * 0.01);
      const ball = beachG.userData.ball as THREE.Group;
      ball.position.set(BALL.x + 0.3 * Math.sin(t * 0.5), level + 0.18 + 0.06 * Math.sin(t * 2.1), BALL.z);
      ball.rotation.set(0.3 * Math.sin(t * 0.9), t * 0.3, 0.2 * Math.sin(t * 1.3));
      const liq = clamp01(o.liquid ?? 0);
      qsM.roughness = lerp(0.9, 0.35, liq);
      qsM.color.setScalar(lerp(1, 0.88, liq));
      qsM.map!.offset.set(0.004 * liq * Math.sin(t * 2), 0.004 * liq * Math.cos(t * 1.7));
    },
    cut: (o) => {
      const k = clamp01(o.pack);
      for (let i = 0; i < grains.count; i++) {
        const p = loose[i].clone().lerp(packed[i], k);
        p.x += 0.01 * Math.sin(o.t * 3 + i) * (1 - k);
        m4.compose(p, Q0, S1);
        grains.setMatrixAt(i, m4);
      }
      grains.instanceMatrix.needsUpdate = true;
      // the water between the grains: drops; squeezed out they rise to the top and spread; seeped down they gather low
      const w = o.water;
      dropSeed.forEach(([a, b, c], i) => {
        const x = -2.3 + a * 4.6;
        const base = -0.2 - b * 2.8;
        let y = base;
        if (w > 0) y = lerp(base, 0.12 + 0.05 * Math.sin(o.t * 2 + i), clamp01(w * (1.2 - 0.4 * b)));
        else y = lerp(base, -2.9 + 0.4 * c, clamp01(-w * (0.6 + 0.6 * b)));
        const s = w > 0 ? lerp(1, 0.6, clamp01(w)) : 1;
        m4.compose(V(x, y, 0.05 + (c - 0.5) * 0.4), Q0, V(s, s, s));
        drops.setMatrixAt(i, m4);
      });
      drops.instanceMatrix.needsUpdate = true;
    },
    ripple: (o) => {
      ripG.visible = !!o && o.k > 0.01;
      if (!o || !ripG.visible) return;
      ripG.position.copy(o.pos);
      rips.forEach((rp, i) => {
        const u = (o.t * 0.6 + i / rips.length) % 1;
        rp.scale.setScalar(0.4 + 1.8 * u);
        (rp.material as THREE.MeshBasicMaterial).opacity = 0.7 * clamp01(o.k) * (1 - u);
      });
    },
    seep: (o) => {
      seepG.visible = !!o && o.k > 0.01;
      if (!o || !seepG.visible) return;
      seepG.position.copy(o.pos);
      for (const a of seeps) {
        a.m.uniforms.uTime.value = o.t * (o.dir ?? 1);
        a.m.uniforms.uOpacity.value = clamp01(o.k);
        a.m.uniforms.uGrow.value = 1;
      }
    },
    label: (o) => {
      for (const [L, s] of labels) {
        const on = o && o.text === L ? clamp01(o.k) : 0;
        s.visible = on > 0.01;
        if (s.visible && o) {
          s.position.copy(o.pos);
          s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
          const m = s.material as THREE.MeshStandardMaterial; // round 4: a label under the cutaway's studio light washed out
          m.color.setScalar(o.dim ?? 1);
          m.emissiveIntensity = 0.3 * (o.dim ?? 1) ** 3;
        }
      }
    },
    dome,
    face,
    reset: (t) => {
      W.beach(t);
      W.cut({ pack: 0, water: 0, t });
      W.ripple(null);
      W.seep(null);
      W.label(null);
    },
  };
  W.reset(0);
  return W;
}
/** a ground plane's UVs in metres (x, z) times k, so a painted texture keeps its scale */
function planeUVsXZ(g: THREE.BufferGeometry, k = 1) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
  uv.needsUpdate = true;
}

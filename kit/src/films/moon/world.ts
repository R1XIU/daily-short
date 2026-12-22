// The moon film's world (an original story and cast: films/13-moon/PILES.md). Everything is built once; reset() hides every
// place and a shot's act shows the one it needs. The places, far apart:
//   PIER     a wooden pier on a night sea: the Moon, the cord that hangs from it, the post with the rubber ring, an island
//   SPACE    the Earth with its axis, the ocean's bulge, the Moon and the tilt's protractor
//   BEACH    a tide pole on a sandy slope in the morning, the Sun, the crabs and their strip of wet sand
//   REEF     corals that wait for the full moon
//   GALLERY  two pictures of the same bay: by full moon and by starlight
//   BLOCK    a block cut out of the open ocean, with a ruler
//   STUDY    Mabel's observatory: a desk globe with a moon on a wire, a snail
//   YARD     a deckchair and a palm through a winter and a summer that went too far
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
export const SUN_DIR = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();
/** the Moon over the pier's end, and the light that comes from it (from the camera's side too, so faces are lit) */
export const MOON_DIR = new THREE.Vector3(-0.1, 0.4, -0.9).normalize();
export const MOON_P = MOON_DIR.clone().multiplyScalar(120);
export const PIER = V(0, 0, 0);
export const POST = V(-0.95, 0, 1.2);
export const CORD = V(0.75, 0, 0.1);
export const SEA_Y = -1.1;
export const SPACE = V(2000, 0, 0);
export const ER = 3;
export const BEACH = V(600, 0, 0);
export const REEF = V(900, 0, 0);
export const STUDY = V(1200, 0, 0);
export const GALLERY = V(1500, 0, 0);
export const YARD = V(1800, 0, 0);
export const BLOCK = V(2400, 0, 0);
/** the beach's slope: the height of the sand at z (m from the tide pole) */
/** the tide pole stands out where the sand is 0.7 m down */
export const POLE_Z = -5;
export const sandY = (z: number) => 0.14 * z;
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
        uMilky: { value: 0 }, uTime: { value: 0 }, uCells: { value: 0 }, uScroll: { value: 0 },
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
        uniform float uCells; uniform float uScroll; uniform float uMilky;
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
          float s = stars(d, 230.0, 0.86, 0.34) * 0.95 + stars(d, 90.0, 0.93, 0.22) * 1.4 + stars(d, 34.0, 0.965, 0.13) * 2.0;
          vec3 sc = mix(vec3(1.0, 0.92, 0.85), vec3(0.85, 0.9, 1.0), h31(floor(d * 90.0)));
          c += uStars * s * sc;
          // the Milky Way: a ragged diagonal river of light with dust lanes, over the pier's end
          if (uMilky > 0.0) {
            float q = dot(d, normalize(vec3(0.82, 0.42, 0.25))) - 0.02 + 0.05 * (n - 0.5);
            float dust = fbm(d * 7.0 + vec3(1.0, 3.0, 5.0));
            float core = exp(-q * q / 0.02);
            float lane = smoothstep(0.42, 0.62, dust) * exp(-q * q / 0.006);
            c += uMilky * (vec3(0.42, 0.38, 0.72) * core * (0.45 + 0.9 * n) + vec3(0.75, 0.5, 0.5) * exp(-q * q / 0.004) * 0.45) * (1.0 - 0.75 * lane);
            c += uMilky * core * (stars(d, 180.0, 0.8, 0.3) * 0.9 + stars(d, 70.0, 0.9, 0.2) * 1.4);
          }
          // inked gas swirls (round 6, detail): inside the planet the sky is streams of gas, drawn as the reference
          // draws its skies, with outlines: contour lines of a stretched noise; they slide up past him as he falls
          if (uCells > 0.0) {
            vec3 q = d * vec3(3.4, 5.0, 3.4) + vec3(0.0, -uScroll, 0.0);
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
// ---------------------------------------------------------------- painted textures
const hexBg = (c: CanvasRenderingContext2D, col: string, W: number, H: number) => { c.fillStyle = col; c.fillRect(0, 0, W, H); };
/** the sea from above: short curved wavelets, light and dark, on a flat blue */
function seaTex(base: string, light: string, dark: string, seed: number) {
  const t = canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    hexBg(c, base, 1024, 1024);
    c.lineCap = 'round';
    for (let i = 0; i < 620; i++) {
      const x = r() * 1024, y = r() * 1024, w = 18 + r() * 46;
      c.strokeStyle = i % 3 === 0 ? dark : light;
      c.globalAlpha = 0.45 + r() * 0.5;
      c.lineWidth = 2.5 + r() * 3.5;
      for (const [ox, oy] of [[0, 0], [-1024, 0], [0, -1024]]) {
        c.beginPath();
        c.moveTo(x + ox - w, y + oy);
        c.quadraticCurveTo(x + ox, y + oy - 9 - r() * 7, x + ox + w, y + oy);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }, [1, 1]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function plankTex() {
  const t = canvasTexture(512, 512, (c) => {
    const r = rng(8);
    for (let i = 0; i < 4; i++) {
      hexBg(c, '#000', 0, 0);
      c.fillStyle = ['#c99a74', '#d8ac84', '#bf906c', '#d2a27a'][i];
      c.fillRect(0, i * 128, 512, 128);
      c.strokeStyle = 'rgba(90,58,50,0.55)';
      c.lineWidth = 3;
      for (let k = 0; k < 7; k++) {
        const y = i * 128 + 12 + r() * 104;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(160, y + (r() - 0.5) * 22, 340, y + (r() - 0.5) * 22, 512, y);
        c.stroke();
      }
      c.fillStyle = PAL.ink;
      c.fillRect(0, i * 128, 512, 7);
      for (const x of [26, 486]) { c.beginPath(); c.arc(x, i * 128 + 66, 6, 0, 7); c.fill(); }
    }
  }, [1, 1]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function moonTex() {
  return canvasTexture(1024, 512, (c) => {
    const r = rng(4);
    hexBg(c, '#fff3d6', 1024, 512);
    // the seas: big soft patches
    for (let i = 0; i < 16; i++) {
      c.fillStyle = 'rgba(214,196,190,0.75)';
      c.beginPath();
      c.ellipse(r() * 1024, 110 + r() * 290, 40 + r() * 60, 26 + r() * 44, r() * 3, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 90; i++) {
      const x = r() * 1024, y = 40 + r() * 430, R = 5 + r() * r() * 34;
      c.fillStyle = 'rgba(226,206,186,0.9)';
      c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      c.strokeStyle = 'rgba(150,126,130,0.75)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, R, 2.6, 5.9); c.stroke();
    }
  });
}
function globeTex() {
  return canvasTexture(2048, 1024, (c) => {
    const r = rng(17);
    hexBg(c, '#6fbce6', 2048, 1024);
    c.lineWidth = 5;
    c.lineCap = 'round';
    for (let i = 0; i < 620; i++) { // drawn wavelets, light and dark
      const x = r() * 2048, y = 90 + r() * 850, w = 14 + r() * 18;
      c.strokeStyle = i % 3 === 0 ? 'rgba(38,92,150,0.75)' : 'rgba(255,255,255,0.7)';
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 12, x + w, y); c.stroke();
    }
    for (let k = 0; k < 11; k++) {
      const cx = (k / 11) * 2048 + r() * 90, cy = 250 + r() * 520;
      const pts: [number, number][] = [];
      const n = 26, s1 = r() * 6, s2 = r() * 6, R = 90 + r() * 90;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2;
        const q = R * (0.75 + 0.28 * Math.sin(a * 2 + s1) + 0.14 * Math.sin(a * 5 + s2));
        pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.15]);
      }
      for (const ox of [0, 2048, -2048]) {
        c.beginPath();
        pts.forEach(([x, y], j) => (j ? c.lineTo(x + ox, y) : c.moveTo(x + ox, y)));
        c.closePath();
        c.fillStyle = ['#9fd08a', '#b8dc96', '#f2d89a'][k % 3];
        c.fill();
        c.lineWidth = 9;
        c.strokeStyle = PAL.ink;
        c.stroke();
      }
      for (let j = 0; j < 14; j++) {
        c.fillStyle = 'rgba(80,130,84,0.55)';
        c.beginPath(); c.arc(cx + (r() - 0.5) * R, cy + (r() - 0.5) * R, 5 + r() * 9, 0, 7); c.fill();
      }
      // a few drawn hills
      c.strokeStyle = 'rgba(42,34,48,0.8)';
      c.lineWidth = 4;
      for (let j = 0; j < 7; j++) {
        const hx = cx + (r() - 0.5) * R * 0.95, hy = cy + (r() - 0.5) * R * 1.05;
        c.beginPath(); c.moveTo(hx - 15, hy + 9); c.lineTo(hx, hy - 11); c.lineTo(hx + 15, hy + 9); c.stroke();
      }
    }
    c.fillStyle = '#fbf6f0';
    c.fillRect(0, 0, 2048, 74);
    c.fillRect(0, 950, 2048, 74);
  });
}
function sandTex(seed: number, base = '#f1d6a6') {
  const t = canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    hexBg(c, base, 1024, 1024);
    c.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const y = r() * 1024, x = r() * 900;
      c.strokeStyle = i % 2 ? 'rgba(206,166,118,0.7)' : 'rgba(255,240,208,0.8)';
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 50, y - 14, x + 90, y + 14, x + 150, y); c.stroke();
    }
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = ['#c79a6c', '#fff2d2', '#a87a5c', '#e6bf8c'][i % 4];
      c.beginPath(); c.arc(r() * 1024, r() * 1024, 1.5 + r() * 3, 0, 7); c.fill();
    }
  }, [1, 1]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** a picture of the bay for the gallery: hills, a cottage, the pier, by full moon or by starlight */
function bayPicture(full: boolean) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    const r = rng(6);
    const col = full ? { sky: '#6d86d8', sea: '#5aa0d6', hill: '#7fb98a', hill2: '#5f9a86', wall: '#fbf3e4', roof: '#ef7a6a', wood: '#c99a74', line: '#2a2230' } : { sky: '#454a88', sea: '#38488c', hill: '#4c5e8c', hill2: '#40507c', wall: '#7c7eb0', roof: '#7a689c', wood: '#665e92', line: '#1a1830' };
    hexBg(c, col.sky, W, H);
    for (let i = 0; i < (full ? 14 : 130); i++) {
      c.fillStyle = full ? 'rgba(255,255,255,0.7)' : '#f4f0ff';
      c.beginPath(); c.arc(r() * W, r() * H * 0.55, 1.5 + r() * 3, 0, 7); c.fill();
    }
    c.lineWidth = 9;
    c.strokeStyle = col.line;
    const hill = (x: number, y: number, rx: number, ry: number, f: string) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.closePath(); c.fillStyle = f; c.fill(); c.stroke(); };
    if (full) {
      const g = c.createRadialGradient(W * 0.68, H * 0.25, 10, W * 0.68, H * 0.25, H * 0.5);
      g.addColorStop(0, 'rgba(255,246,214,0.75)'); g.addColorStop(1, 'rgba(255,246,214,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.beginPath(); c.arc(W * 0.68, H * 0.25, H * 0.13, 0, 7); c.fillStyle = '#fff3d6'; c.fill(); c.stroke();
      c.fillStyle = '#e2cdb8';
      for (const [x, y, q] of [[-0.03, -0.03, 14], [0.02, 0.04, 20], [0.035, -0.04, 10]]) { c.beginPath(); c.arc(W * (0.68 + x), H * (0.25 + y), q, 0, 7); c.fill(); }
    }
    hill(W * 0.16, H * 0.62, W * 0.34, H * 0.24, col.hill2);
    c.fillStyle = col.sea; c.fillRect(0, H * 0.6, W, H * 0.4);
    c.beginPath(); c.moveTo(0, H * 0.6); c.lineTo(W, H * 0.6); c.stroke();
    if (full) {
      c.strokeStyle = 'rgba(255,246,214,0.9)'; c.lineWidth = 8;
      for (let i = 0; i < 9; i++) { const y = H * (0.64 + i * 0.038), w = 26 + (i * 37) % 60; c.beginPath(); c.moveTo(W * 0.68 - w, y); c.lineTo(W * 0.68 + w, y); c.stroke(); }
      c.strokeStyle = col.line; c.lineWidth = 9;
    }
    hill(W * 0.2, H * 1.04, W * 0.42, H * 0.36, col.hill);
    // the cottage
    c.fillStyle = col.wall; c.fillRect(W * 0.13, H * 0.52, W * 0.17, H * 0.19); c.strokeRect(W * 0.13, H * 0.52, W * 0.17, H * 0.19);
    c.beginPath(); c.moveTo(W * 0.1, H * 0.53); c.lineTo(W * 0.215, H * 0.37); c.lineTo(W * 0.33, H * 0.53); c.closePath(); c.fillStyle = col.roof; c.fill(); c.stroke();
    c.fillStyle = full ? '#7fc0e8' : '#1c1a3a'; c.fillRect(W * 0.18, H * 0.57, W * 0.06, H * 0.08); c.strokeRect(W * 0.18, H * 0.57, W * 0.06, H * 0.08);
    // the pier
    c.fillStyle = col.wood; c.fillRect(W * 0.4, H * 0.75, W * 0.36, H * 0.05); c.strokeRect(W * 0.4, H * 0.75, W * 0.36, H * 0.05);
    for (const x of [0.45, 0.57, 0.7]) { c.fillRect(W * x, H * 0.8, W * 0.022, H * 0.14); c.strokeRect(W * x, H * 0.8, W * 0.022, H * 0.14); }
  };
}
/** what Otto fears: a cloud with a giant wave over a tiny pier */
function thoughtTex() {
  return canvasTexture(1024, 768, (c) => {
    c.clearRect(0, 0, 1024, 768);
    const blob = () => {
      c.beginPath();
      for (const [x, y, R] of [[250, 300, 170], [440, 210, 180], [650, 220, 180], [800, 350, 170], [690, 500, 180], [460, 540, 180], [270, 470, 170], [520, 370, 260]]) { c.moveTo(x + R, y); c.arc(x, y, R, 0, 7); }
    };
    blob(); c.lineWidth = 34; c.strokeStyle = PAL.ink; c.stroke();
    c.fillStyle = '#fdf8ee'; c.fill();
    c.save(); blob(); c.clip();
    c.fillStyle = '#cfe6f6'; c.fillRect(0, 0, 1024, 768);
    // the wave
    c.beginPath();
    c.moveTo(60, 640); c.bezierCurveTo(240, 600, 250, 160, 560, 140);
    c.bezierCurveTo(740, 136, 800, 270, 730, 340); c.bezierCurveTo(720, 260, 620, 230, 560, 300);
    c.bezierCurveTo(480, 400, 560, 600, 960, 620); c.lineTo(960, 768); c.lineTo(60, 768); c.closePath();
    c.fillStyle = '#4f9fd4'; c.fill(); c.lineWidth = 14; c.strokeStyle = PAL.ink; c.stroke();
    c.strokeStyle = '#bfe4f6'; c.lineWidth = 11;
    for (const k of [0, 1, 2]) { c.beginPath(); c.moveTo(220 + k * 70, 610); c.bezierCurveTo(330 + k * 50, 520, 330 + k * 50, 290 + k * 30, 520 + k * 16, 220 + k * 40); c.stroke(); }
    c.fillStyle = '#ffffff'; c.strokeStyle = PAL.ink; c.lineWidth = 8;
    for (const [x, y, R] of [[560, 160, 40], [640, 160, 44], [715, 205, 42], [748, 275, 38], [730, 335, 30]]) { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.stroke(); }
    // a tiny figure under it
    c.fillStyle = '#fbf9f4'; c.lineWidth = 9;
    c.beginPath(); c.arc(735, 500, 30, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(735, 530); c.lineTo(735, 590); c.moveTo(735, 545); c.lineTo(700, 510); c.moveTo(735, 545); c.lineTo(770, 510); c.moveTo(735, 590); c.lineTo(715, 628); c.moveTo(735, 590); c.lineTo(755, 628); c.stroke();
    c.restore();
  });
}
/** the front of the block of ocean: lighter at the top, fish and bubbles in it */
function blockTex() {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(12);
    const g = c.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#7fd2ea'); g.addColorStop(0.5, '#4a9fd2'); g.addColorStop(1, '#3a6fb4');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 6; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = r() * 1024, y = 60 + r() * 940, w = 20 + r() * 40; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 14, x + w, y); c.stroke(); }
    for (let i = 0; i < 9; i++) {
      const x = 120 + r() * 780, y = 330 + r() * 600, s = 26 + r() * 26, d = i % 2 ? 1 : -1;
      c.fillStyle = [PAL.coral, PAL.butter, PAL.peach][i % 3]; c.strokeStyle = PAL.ink; c.lineWidth = 7;
      c.beginPath(); c.moveTo(x - d * s, y); c.lineTo(x - d * s * 1.8, y - s * 0.6); c.lineTo(x - d * s * 1.8, y + s * 0.6); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(x, y, s * 1.2, s * 0.7, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = PAL.ink; c.beginPath(); c.arc(x + d * s * 0.6, y - 5, 5, 0, 7); c.fill();
    }
  });
}
function stripeTex(a: string, b: string, n: number) {
  return canvasTexture(1024, 64, (c) => { for (let i = 0; i < n * 2; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect((i / (n * 2)) * 1024, 0, 1024 / (n * 2) + 1, 64); } });
}

// ---------------------------------------------------------------- the world
export interface PierState { t: number; moon: number; cord?: THREE.Vector3; ring?: THREE.Vector3 | 'post' | null; rod?: { hand: THREE.Vector3; dir: number } | null; farCord?: boolean; thought?: { pos: THREE.Vector3; k: number } | null; calm?: number; click?: number; ringY?: number }
export interface SpaceState { t: number; tilt: number; axis?: boolean; bulge?: number; bulgeDir?: number; moon?: number; moonPos?: THREE.Vector3; pull?: number; arc?: number; ghost?: number; spin?: number }
export interface World {
  pier: (o: PierState) => void;
  space: (o: SpaceState) => void;
  beach: (o: { t: number; level: number; high: number; low: number; crabs?: number; tags?: boolean; old?: boolean; deep?: boolean }) => void;
  reef: (o: { t: number; moon: number; eggs: number }) => void;
  gallery: () => void;
  block: (o: { t: number; lift: number; ring: THREE.Vector3 }) => void;
  study: (o: { t: number }) => void;
  yard: (o: { t: number; cold: boolean }) => void;
  label: (text: string, pos: THREE.Vector3, k: number, size?: number, dim?: number, glow?: number) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}
export const LABELS = ['100×', 'UNDER 1 METER', 'LESS THAN HALF', "THE SUN'S SHARE", 'NO SIGNAL', '23°', '10° OR MORE', 'FULL MOON', 'STARLIGHT'];

function waterGrid(w: number, d: number, nx: number, nz: number, mat: THREE.Material, parent: THREE.Object3D, uvk: number) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * uvk, p.getZ(i) * uvk);
  const o = mesh(g, mat, parent, 0, 0, 0, false);
  o.frustumCulled = false;
  const wave = (x: number, z: number, t: number, a: number) => a * (0.55 * Math.sin(x * 0.55 + t * 1.3) + 0.45 * Math.sin(z * 0.8 - t * 1.1 + x * 0.25) + 0.25 * Math.sin(x * 1.7 - z * 1.3 + t * 2.1));
  return { o, wave, update: (t: number, a: number) => { for (let i = 0; i < p.count; i++) p.setY(i, wave(p.getX(i), p.getZ(i), t, a)); p.needsUpdate = true; g.computeVertexNormals(); } };
}
function eyes(parent: THREE.Object3D, x: number, y: number, z: number, s: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const pup: THREE.Mesh[] = [];
  const lids: THREE.Mesh[] = [];
  for (const k of [-1, 1]) {
    mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.25 }), g, k * s * 1.05, 0, 0, false);
    pup.push(mesh(new THREE.SphereGeometry(s * 0.5, 12, 10), new THREE.MeshBasicMaterial({ color: PAL.ink }), g, k * s * 1.05, 0, s * 0.62, false));
    lids.push(mesh(new THREE.SphereGeometry(s * 1.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), flat('#e88fa0', 0.7), g, k * s * 1.05, 0, 0, false));
  }
  return { g, look: (dx: number, dy: number, lid: number) => { pup.forEach((p, i) => p.position.set((i ? 1 : -1) * s * 1.05 + dx * s * 0.45, dy * s * 0.45, s * 0.62)); lids.forEach((l) => { l.rotation.x = lerp(-1.5, 0.25, lid); }); } };
}
/** a board on a post: the post stands behind it and the words shrink to fit */
function board(parent: THREE.Object3D, label: string, bg: string, w = 1.3, glow = 0) {
  const g = new THREE.Group();
  parent.add(g);
  mesh(new THREE.BoxGeometry(0.11, 1.7, 0.08), flat('#c99a70', 0.85), g, 0, 0.85, -0.1);
  mesh(new THREE.BoxGeometry(w - 0.06, 0.44, 0.07), flat('#c99a70', 0.85), g, 0, 1.45, -0.04);
  sign(w, 0.5, 768, (c, W, H) => {
    roundRect(c, 10, 10, W - 20, H - 20, 40);
    c.fillStyle = bg; c.fill(); c.lineWidth = 16; c.strokeStyle = PAL.ink; c.stroke();
    let px = H * 0.52;
    c.font = `900 ${px}px Inter`;
    px = Math.min(px, (px * W * 0.82) / c.measureText(label).width);
    text(c, label, W / 2, H * 0.53, px, PAL.ink);
  }, g, V(0, 1.45, 0.01), 0, glow);
  return g;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const place = (p: THREE.Vector3) => { const g = new THREE.Group(); g.position.copy(p); root.add(g); return g; };
  const glow = (c: string, s: number, parent: THREE.Object3D, p: THREE.Vector3, k = 1) => { const h = halo(c, s, parent, p, k); billboards.push(h); return h; };
  const setGlow = (h: THREE.Mesh, c: string, k: number) => (h.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(k);
  const mt = moonTex();

  // ================================================================ PIER
  const pier = place(PIER);
  const seaMap = seaTex('#6f98cc', '#b8d4f0', '#4a6fae', 3);
  const sea = waterGrid(160, 130, 80, 80, new THREE.MeshStandardMaterial({ map: seaMap, roughness: 0.55 }), pier, 0.11);
  sea.o.position.set(0, SEA_Y, -40);
  const pt = plankTex();
  const deckM = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 });
  {
    const top = new THREE.PlaneGeometry(2.7, 18).rotateX(-Math.PI / 2);
    const p = top.attributes.position as THREE.BufferAttribute, uv = top.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.7 + 0.5, p.getZ(i) / 1.7);
    mesh(top, deckM, pier, 0, 0, 8.2);
    mesh(new THREE.BoxGeometry(2.7, 0.16, 18), flat('#b98a68', 0.9), pier, 0, -0.09, 8.2);
    for (let z = -0.5; z < 16; z += 2.6) for (const x of [-1.2, 1.2]) {
      mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.6, 10), flat('#9a7058', 0.9), pier, x, -1.0, z);
      mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), flat(PAL.cream, 0.8), pier, x, 0.32, z);
    }
    // a bucket of fish, a coil of rope
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 16), flat(PAL.mint, 0.5), pier, -1.0, 0.16, -0.25);
    mesh(new THREE.ConeGeometry(0.09, 0.22, 3), flat(PAL.coral, 0.6), pier, -1.0, 0.4, -0.25).rotation.z = 0.3;
    for (let k = 0; k < 3; k++) mesh(new THREE.TorusGeometry(0.22 - k * 0.03, 0.04, 8, 20).rotateX(Math.PI / 2), flat('#e8d2a8', 0.9), pier, 1.0, 0.04 + k * 0.07, 1.7);
  }
  // the post, with a peg for the ring and a board above it
  mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.9, 12), flat('#a87a5e', 0.85), pier, POST.x, 1.45, POST.z);
  mesh(new THREE.SphereGeometry(0.13, 12, 10), flat(PAL.cream, 0.7), pier, POST.x, 2.95, POST.z);
  const ringTexM = new THREE.MeshStandardMaterial({ map: stripeTex(PAL.coral, PAL.cream, 6), roughness: 0.5 });
  const ringG = new THREE.TorusGeometry(0.4, 0.13, 14, 44);
  const ring = mesh(ringG, ringTexM, pier);
  // the Moon, its halo, its glitter on the water, the cord
  const moonM = new THREE.MeshBasicMaterial({ map: mt, fog: false });
  const moon = mesh(new THREE.SphereGeometry(10.5, 48, 32), moonM, pier, MOON_P.x, MOON_P.y, MOON_P.z, false);
  moon.layers.set(1);
  const moonRim = mesh(new THREE.SphereGeometry(10.95, 48, 32), new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide, fog: false }), pier, MOON_P.x, MOON_P.y, MOON_P.z, false);
  moonRim.layers.set(1);
  const moonHalo = glow('#cfd6ff', 78, pier, MOON_P.clone().multiplyScalar(1.05), 0.5);
  const poof = mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: '#a8a290', transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }), pier, MOON_P.x, MOON_P.y, MOON_P.z, false);
  poof.layers.set(1);
  billboards.push(poof);
  const glitT = canvasTexture(256, 1024, (c) => {
    const q = rng(9);
    c.clearRect(0, 0, 256, 1024);
    for (let i = 0; i < 230; i++) { const y = q() * 1024, w = 8 + q() * 34, x = 128 + (q() - 0.5) * (70 + 100 * (y / 1024)); c.fillStyle = `rgba(255,244,214,${0.5 + q() * 0.5})`; c.beginPath(); c.ellipse(x, y, w, 3 + q() * 3, 0, 0, 7); c.fill(); }
  });
  const glit = new THREE.Mesh(new THREE.PlaneGeometry(9, 70).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glitT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glit.position.set(-4.6, SEA_Y + 0.22, -38);
  glit.rotation.y = 0.11;
  glit.layers.set(1);
  pier.add(glit);
  const cordM = new THREE.MeshStandardMaterial({ color: '#fff1cf', roughness: 0.6, emissive: '#fff1cf', emissiveIntensity: 0.25 });
  const cord = new THREE.Group();
  pier.add(cord);
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 40, 6), cordM, cord, 0, 20, 0, false);
  mesh(new THREE.SphereGeometry(0.075, 14, 12), flat(PAL.coral, 0.4), cord, 0, 0, 0);
  mesh(new THREE.ConeGeometry(0.05, 0.1, 10), flat(PAL.butter, 0.4), cord, 0, 0.1, 0);
  const farCord = mesh(new THREE.CylinderGeometry(0.22, 0.22, 60, 6), new THREE.MeshBasicMaterial({ color: '#fff1cf', fog: false }), pier, MOON_P.x, MOON_P.y - 42, MOON_P.z, false);
  farCord.layers.set(1);
  // the rod and its line
  const rod = new THREE.Group();
  pier.add(rod);
  const pole = mesh(new THREE.CylinderGeometry(0.012, 0.03, 2.0, 8), flat('#e2b27c', 0.6), rod, 0, 0, 0);
  const line = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), new THREE.MeshBasicMaterial({ color: '#f4f0ff' }), rod, 0, 0, 0, false);
  const bob = mesh(new THREE.SphereGeometry(0.07, 12, 10), flat(PAL.coral, 0.5), rod, 0, 0, 0);
  // an island with a lighthouse and lit cottages, and a sailing boat
  {
    const isl = new THREE.Group();
    isl.position.set(-15, SEA_Y, -34);
    pier.add(isl);
    for (const [x, z, R, h, c] of [[0, 0, 6, 0.42, '#5f8f86'], [5.5, -2, 5, 0.3, '#6b9c8c'], [-6, -1, 5, 0.34, '#557f80']] as const) { const m = mesh(new THREE.SphereGeometry(R, 24, 14), flat(c, 0.95), isl, x, -0.4, z); m.scale.y = h; }
    for (let k = 0; k < 5; k++) mesh(new THREE.CylinderGeometry(0.95 - k * 0.1, 1.05 - k * 0.1, 1.25, 20), flat(k % 2 ? PAL.cream : PAL.coral, 0.7), isl, 0, 2.6 + k * 1.25, 0);
    mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 20), flat('#5a5470', 0.7), isl, 0, 8.3, 0);
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 16), glowMat('#ffdf96', 1.2), isl, 0, 8.8, 0, false);
    mesh(new THREE.ConeGeometry(0.75, 0.8, 20), flat(PAL.coral, 0.6), isl, 0, 9.65, 0);
    glow('#ffd890', 4.5, isl, V(0, 8.8, 0.6), 0.6);
    for (const [x, z, c] of [[5, 1, PAL.lilac], [7.4, 0, PAL.butter], [-5.4, 2, PAL.mint]] as const) {
      mesh(new THREE.BoxGeometry(1.7, 1.2, 1.4), flat(c, 0.8), isl, x, 1.5, z);
      const rf = mesh(new THREE.ConeGeometry(1.45, 1.0, 4), flat('#8a6a9a', 0.8), isl, x, 2.6, z);
      rf.rotation.y = Math.PI / 4;
      mesh(new THREE.BoxGeometry(0.42, 0.45, 0.06), glowMat('#ffd27a', 1.1), isl, x - 0.35, 1.5, z + 0.72, false);
    }
    for (let k = 0; k < 12; k++) mesh(new THREE.ConeGeometry(0.6, 1.7, 7), flat('#4a7a74', 0.9), isl, -9 + r() * 18, 1.9 + r() * 0.3, -2.5 - r() * 2);
  }
  const boat = new THREE.Group();
  boat.position.set(7.5, SEA_Y, -21);
  pier.add(boat);
  {
    const hull = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flat(PAL.coral, 0.7), boat, 0, 0.75, 0);
    hull.scale.set(1.9, 0.9, 0.75);
    mesh(new THREE.CylinderGeometry(1, 1, 0.08, 24), flat('#d8ac84', 0.8), boat, 0, 0.77, 0).scale.set(1.9, 1, 0.75);
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8), flat('#a87a5e', 0.8), boat, 0, 2.5, 0);
    const sail = new THREE.Shape(); sail.moveTo(0.1, 0); sail.lineTo(1.6, 0); sail.lineTo(0.1, 3); sail.closePath();
    const sm = flat('#fbf3e4', 0.8); sm.side = THREE.DoubleSide;
    mesh(new THREE.ShapeGeometry(sail), sm, boat, 0, 1.2, 0);
    const jib = new THREE.Shape(); jib.moveTo(-0.1, 0.2); jib.lineTo(-1.3, 0.2); jib.lineTo(-0.1, 2.6); jib.closePath();
    const jm = flat(PAL.butter, 0.8); jm.side = THREE.DoubleSide;
    mesh(new THREE.ShapeGeometry(jib), jm, boat, 0, 1.2, 0);
  }
  const thought = new THREE.Group();
  pier.add(thought);
  billboards.push(thought);
  {
    const m = new THREE.MeshBasicMaterial({ map: thoughtTex(), alphaTest: 0.5, fog: false });
    mesh(new THREE.PlaneGeometry(1.7, 1.27), m, thought, 0, 0, 0, false);
    for (const [x, y, R] of [[-0.42, -0.72, 0.085], [-0.56, -0.92, 0.05]]) {
      mesh(new THREE.CircleGeometry(R * 1.3, 24), new THREE.MeshBasicMaterial({ color: PAL.ink, fog: false }), thought, x, y, -0.01, false);
      mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshBasicMaterial({ color: '#fdf8ee', fog: false }), thought, x, y, 0, false);
    }
  }

  // ================================================================ SPACE
  const space = place(SPACE);
  const planet = new THREE.Group();
  space.add(planet);
  const spinG = new THREE.Group();
  planet.add(spinG);
  {
    const gt = globeTex();
    mesh(new THREE.SphereGeometry(ER, 72, 48), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.75, emissive: '#ffffff', emissiveMap: gt, emissiveIntensity: 0.18 }), spinG, 0, 0, 0);
  }
  const axis = new THREE.Group();
  planet.add(axis);
  for (const s of [1, -1]) {
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 12), flat(PAL.coral, 0.4), axis, 0, s * (ER + 0.7), 0);
    mesh(new THREE.SphereGeometry(0.2, 16, 12), flat(PAL.butter, 0.4), axis, 0, s * (ER + 1.5), 0);
  }
  const bulge = mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshStandardMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.3, roughness: 0.6, depthWrite: false, emissive: '#5ab4f0', emissiveIntensity: 0.25 }), space, 0, 0, 0, false);
  const sMoon = mesh(new THREE.SphereGeometry(1.0, 40, 28), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.9, emissive: '#ffffff', emissiveMap: mt, emissiveIntensity: 0.25 }), space);
  const sHalo = glow('#dfe0ff', 4.6, space, V(0, 0, 0), 0.4);
  const arrows = [0, 1, 2].map(() => {
    const g = new THREE.Group();
    space.add(g);
    mesh(new THREE.ConeGeometry(0.24, 0.5, 16), flat(PAL.butter, 0.4), g, 0, 0.25, 0, false);
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), flat(PAL.butter, 0.4), g, 0, -0.2, 0, false);
    return g;
  });
  // the protractor: a dashed upright line and a dotted arc from it to the axis
  const upright = new THREE.Group();
  space.add(upright);
  for (let k = 0; k < 6; k++) mesh(new THREE.BoxGeometry(0.07, 0.2, 0.07), new THREE.MeshBasicMaterial({ color: '#ffffff' }), upright, 0, ER + 0.35 + k * 0.34, 0.3, false);
  const arcDots = Array.from({ length: 45 }, () => mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: PAL.butter }), space, 0, 0, 0, false));

  // ================================================================ BEACH
  const beach = place(BEACH);
  const beachSea = waterGrid(90, 80, 60, 60, new THREE.MeshStandardMaterial({ map: seaTex('#62bfd8', '#c8f0f2', '#43a0c4', 7), roughness: 0.4 }), beach, 0.13);
  const foamM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const foam = mesh(new THREE.PlaneGeometry(60, 0.16, 120, 1).rotateX(-Math.PI / 2), foamM, beach, 0, 0, 0, false);
  const st = sandTex(21);
  const shore: THREE.Object3D[] = []; // the sand and its shells: hidden in the deep-water shots of the pole
  const highTag = new THREE.Group(), lowTag = new THREE.Group();
  const rangeNow = new THREE.Group(), rangeOld = new THREE.Group();
  const wet = mesh(new THREE.PlaneGeometry(60, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandTex(33, '#c79c78'), roughness: 0.6 }), beach, 0, 0, 0, false);
  (wet.material as THREE.MeshStandardMaterial).map!.repeat.set(12, 0.4);
  const crabs: { g: THREE.Group; legs: THREE.Mesh[]; claws: THREE.Group[]; u: number; x: number }[] = [];
  const crabSign = board(beach, 'CRAB BEACH', PAL.butter, 1.35);
  const beachSunHalo = glow('#ffd890', 40, beach, V(8, 22, -118), 0.8);
  {
    const g = new THREE.PlaneGeometry(90, 60, 1, 60).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { p.setY(i, sandY(p.getZ(i))); uv.setXY(i, p.getX(i) * 0.2, p.getZ(i) * 0.2); }
    g.computeVertexNormals();
    shore.push(mesh(g, new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 }), beach, 0, 0, 0));
    // the tide pole: stripes every quarter metre
    for (let k = 0; k < 14; k++) mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 14), flat(k % 2 ? PAL.cream : PAL.coral, 0.6), beach, 0, -1.2 + k * 0.25, POLE_Z);
    mesh(new THREE.SphereGeometry(0.17, 14, 12), flat(PAL.butter, 0.4), beach, 0, 2.3, POLE_Z);
    for (const [tg, l, c] of [[highTag, 'HIGH', PAL.butter], [lowTag, 'LOW', PAL.mint]] as const) {
      beach.add(tg);
      sign(1.0, 0.36, 512, tag(l, c, PAL.ink), tg, V(0.68, 0, 0.14), 0, 0.15);
      mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), flat(PAL.ink, 0.6), tg, 0.05, 0, 0.12, false);
    }
    // the tide's range as a bar with two heads, and the old range as a pale bracket: a diagram, so it shows through the water
    for (const [g3, c] of [[rangeNow, PAL.coral], [rangeOld, '#fff6e4']] as const) {
      beach.add(g3);
      const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false });
      const mk = (geo: THREE.BufferGeometry) => { const o = mesh(geo, m, g3, 0, 0, 0, false); o.renderOrder = 20; o.layers.set(1); return o; };
      if (g3 === rangeNow) { mk(new THREE.PlaneGeometry(0.14, 1)); const a = mk(new THREE.CircleGeometry(0.2, 3)); a.rotation.z = Math.PI / 2; const b2 = mk(new THREE.CircleGeometry(0.2, 3)); b2.rotation.z = -Math.PI / 2; } else { mk(new THREE.PlaneGeometry(0.06, 1)); mk(new THREE.PlaneGeometry(0.34, 0.06)); mk(new THREE.PlaneGeometry(0.34, 0.06)); }
    }
    for (const tg of [highTag, lowTag]) tg.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.transparent = true; m.depthTest = false; o.renderOrder = 21; } });
    // the Sun, clouds, headlands
    mesh(new THREE.SphereGeometry(6, 32, 24), glowMat('#fff0b8', 1.3), beach, 8, 22, -120, false).layers.set(1);
    for (const [x, z, R, h, c] of [[-34, -52, 14, 0.5, '#a8cf9a'], [-20, -60, 10, 0.36, '#bfdca4'], [32, -58, 13, 0.45, '#9cc79a']] as const) { const m = mesh(new THREE.SphereGeometry(R, 28, 16), flat(c, 0.95), beach, x, -2, z); m.scale.y = h; }
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      cg.position.set(-46 + i * 13 + r() * 5, 20 + r() * 26, -100);
      for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(2 + r() * 1.8, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffe9e0', emissiveIntensity: 0.35 }), cg, k * 2.4 - 4, r() * 1.2, r(), false);
      cg.scale.y = 0.6;
      beach.add(cg);
    }
    // shells, stones, starfish
    for (let i = 0; i < 46; i++) {
      const x = -7 + r() * 14, z = -1 + r() * 9;
      const m = mesh(i % 3 ? new THREE.SphereGeometry(0.06 + r() * 0.07, 10, 8) : new THREE.ConeGeometry(0.09, 0.16, 7), flat([PAL.rose, PAL.cream, PAL.lilac, '#b8a8b8'][i % 4], 0.7), beach, x, sandY(z) + 0.03, z);
      shore.push(m);
      m.scale.y = i % 3 ? 0.6 : 1;
      m.rotation.set(i % 3 ? 0 : 1.4, r() * 6, 0);
    }
    for (let i = 0; i < 11; i++) {
      const g2 = new THREE.Group();
      beach.add(g2);
      const c = [PAL.coral, '#f08f72', '#e8685e'][i % 3];
      const body = mesh(new THREE.SphereGeometry(0.17, 20, 14), flat(c, 0.55), g2, 0, 0.14, 0);
      body.scale.set(1.3, 0.72, 0.9);
      for (const s of [-1, 1]) {
        mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), flat(c, 0.6), g2, s * 0.07, 0.29, 0.06, false);
        mesh(new THREE.SphereGeometry(0.045, 12, 10), flat('#ffffff', 0.3), g2, s * 0.07, 0.36, 0.07, false);
        mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }), g2, s * 0.07, 0.36, 0.11, false);
      }
      const legs: THREE.Mesh[] = [];
      for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1; const l = mesh(new THREE.CapsuleGeometry(0.02, 0.15, 4, 6), flat(c, 0.6), g2, s * 0.25, 0.08, -0.07 + (k % 3) * 0.07, false); l.rotation.z = s * 0.95; legs.push(l); }
      const claws = [-1, 1].map((s) => { const cg = new THREE.Group(); cg.position.set(s * 0.24, 0.19, 0.12); g2.add(cg); mesh(new THREE.CapsuleGeometry(0.025, 0.1, 4, 6), flat(c, 0.6), cg, 0, 0.05, 0, false).rotation.z = -s * 0.5; const q = mesh(new THREE.SphereGeometry(0.075, 14, 10, 0.5, Math.PI * 2 - 1), flat(c, 0.55), cg, s * 0.05, 0.16, 0.02); q.scale.set(1, 1.2, 0.7); q.rotation.z = Math.PI / 2; return cg; });
      crabs.push({ g: g2, legs, claws, u: r(), x: ((i % 6) - 2.5) * 0.52 + (r() - 0.5) * 0.2 });
    }
  }

  // ================================================================ REEF
  const reef = place(REEF);
  const reefEyes: ReturnType<typeof eyes>[] = [];
  const eggs: { m: THREE.Mesh; p: THREE.Vector3; k: number }[] = [];
  const fishes: { g: THREE.Group; z: number; y: number; v: number; o: number }[] = [];
  let reefMoon: THREE.Mesh, reefHalo: THREE.Mesh;
  const shafts: THREE.Mesh[] = [];
  {
    const g = new THREE.PlaneGeometry(40, 30, 40, 30).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { p.setY(i, 0.12 * Math.sin(p.getX(i) * 0.9) * Math.cos(p.getZ(i) * 0.8) + Math.max(0, -p.getZ(i) - 3) * 0.12); uv.setXY(i, p.getX(i) * 0.22, p.getZ(i) * 0.22); }
    g.computeVertexNormals();
    mesh(g, new THREE.MeshStandardMaterial({ map: sandTex(40, '#e8d2b8'), roughness: 0.95 }), reef, 0, 0, 0);
    const egg = (x: number, y: number, z: number) => eggs.push({ m: mesh(new THREE.SphereGeometry(0.052, 12, 10), new THREE.MeshStandardMaterial({ color: '#ff9fb4', emissive: '#ff8fa8', emissiveIntensity: 0.35, roughness: 0.4 }), reef, x, y, z, false), p: V(x, y, z), k: r() });
    const branch = (x: number, z: number, s: number, c: string, seed: number) => {
      const q = rng(seed);
      const m = flat(c, 0.75);
      const grow = (p0: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, lv: number) => {
        const p1 = p0.clone().addScaledVector(d, len);
        const o = mesh(new THREE.CapsuleGeometry(rad, len, 5, 9), m, reef, 0, 0, 0);
        o.position.copy(p0).lerp(p1, 0.5);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), d);
        if (lv === 0) { egg(p1.x, p1.y + rad + 0.05, p1.z + 0.02); return; }
        for (let k = 0; k < 3; k++) grow(p1, d.clone().add(V((k - 1) * 0.75 + (q() - 0.5) * 0.3, 0.35, (q() - 0.5) * 0.8)).normalize(), len * 0.72, rad * 0.78, lv - 1);
      };
      grow(V(x, 0, z), V(0, 1, 0), 0.55 * s, 0.11 * s, 2);
    };
    branch(-1.25, -0.9, 1.2, PAL.coral, 3);
    branch(1.45, -1.6, 1.4, PAL.lilac, 5);
    branch(-2.6, -3.2, 1.7, PAL.butter, 8);
    branch(2.9, -3.8, 1.7, PAL.rose, 9);
    // two brain corals with faces, in front: maze lines drawn on
    const bt = canvasTexture(1024, 512, (c) => { const q = rng(2); hexBg(c, '#f4a3b5', 1024, 512); c.lineCap = 'round'; for (let i = 0; i < 230; i++) { let x = q() * 1024, y = q() * 512; c.strokeStyle = i % 2 ? '#d87890' : '#ffc4d0'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (q() - 0.5) * 60; y += (q() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); } });
    for (const [x, z, s] of [[0.15, 0.1, 0.75], [1.35, 0.35, 0.45], [-1.15, 0.6, 0.38]] as const) {
      const b = mesh(new THREE.SphereGeometry(s, 32, 20), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8 }), reef, x, s * 0.45, z);
      b.scale.y = 0.85;
      reefEyes.push(eyes(reef, x, s * 0.78, z + s * 0.86, s * 0.19));
      const mouth = mesh(new THREE.TorusGeometry(s * 0.12, s * 0.03, 8, 16, Math.PI), new THREE.MeshBasicMaterial({ color: PAL.ink }), reef, x, s * 0.4, z + s * 0.99, false);
      mouth.userData.mouth = true;
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; egg(x + Math.cos(a) * s * 0.42, s * 1.24, z + Math.sin(a) * s * 0.42); }
    }
    // tubes, fans, stones, weed
    for (let i = 0; i < 26; i++) { const x = -5 + r() * 10, z = -1.5 - r() * 5; mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.5 + r() * 0.7, 12, 1), flat([PAL.mint, '#f08f72', PAL.butter, '#8fc4e8'][i % 4], 0.7), reef, x, 0.35, z).rotation.z = (r() - 0.5) * 0.4; }
    for (let i = 0; i < 16; i++) mesh(new THREE.DodecahedronGeometry(0.15 + r() * 0.35, 0), flat(['#a89ac0', '#8f8ab4'][i % 2], 0.9), reef, -4.5 + r() * 9, 0.1, -1.6 - r() * 3);
    for (let i = 0; i < 7; i++) {
      const g2 = new THREE.Group(); reef.add(g2);
      const c = [PAL.butter, '#ff9f7a', PAL.mint][i % 3];
      const b = mesh(new THREE.SphereGeometry(0.16, 18, 12), flat(c, 0.5), g2, 0, 0, 0); b.scale.set(1.25, 0.85, 0.45);
      const tl = mesh(new THREE.ConeGeometry(0.13, 0.2, 3), flat(c, 0.6), g2, -0.26, 0, 0); tl.rotation.z = -Math.PI / 2; tl.scale.z = 0.3;
      mesh(new THREE.SphereGeometry(0.04, 10, 8), flat('#ffffff', 0.4), g2, 0.11, 0.03, 0.06, false);
      mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: PAL.ink }), g2, 0.13, 0.03, 0.095, false);
      fishes.push({ g: g2, z: -0.6 - r() * 2.4, y: 1.5 + r() * 1.7, v: (i % 2 ? 1 : -1) * (0.35 + r() * 0.3), o: r() * 6 });
    }
    reefMoon = mesh(new THREE.CircleGeometry(0.62, 40), new THREE.MeshBasicMaterial({ color: '#8f8f8f', map: canvasTexture(256, 256, (c) => { hexBg(c, '#fff3d6', 256, 256); c.fillStyle = '#e6d2bc'; for (const [x, y, R] of [[90, 100, 26], [160, 80, 16], [150, 160, 32], [80, 175, 14], [190, 130, 10]]) { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); } }), fog: false, transparent: true }), reef, 0.75, 3.85, -4, false);
    reefMoon.layers.set(1);
    reefHalo = glow('#dff2ff', 5.5, reef, V(0.75, 3.85, -4.1), 0.6);
    for (let k = 0; k < 4; k++) {
      const gt = canvasTexture(64, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,250,220,0.55)'); gr.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 256); c.globalCompositeOperation = 'destination-in'; const gx = c.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gx; c.fillRect(0, 0, 64, 256); });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 5.5), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.position.set(-0.6 + k * 0.75, 2.6, -2.2); s.rotation.z = 0.12 - k * 0.09; s.layers.set(1); reef.add(s); shafts.push(s);
    }
  }

  // ================================================================ GALLERY
  const gallery = place(GALLERY);
  {
    const wt = canvasTexture(512, 512, (c) => { hexBg(c, '#e9c9d2', 512, 512); c.strokeStyle = '#d9b0be'; c.lineWidth = 8; for (let x = 32; x < 512; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); } c.fillStyle = '#f7e2e4'; for (let x = 0; x < 512; x += 64) for (let y = 32; y < 512; y += 128) { c.beginPath(); c.arc(x, y + ((x / 64) % 2) * 64, 9, 0, 7); c.fill(); } }, [5, 3]);
    const wm = flat('#ffffff', 0.9); wm.map = wt;
    mesh(new THREE.PlaneGeometry(20, 12), wm, gallery, 0, 3, -0.2, false);
    mesh(new THREE.PlaneGeometry(20, 10).rotateX(-Math.PI / 2), flat('#a87a6e', 0.8), gallery, 0, -1.2, 4, false);
    mesh(new THREE.BoxGeometry(20, 0.3, 0.1), flat(PAL.cream, 0.7), gallery, 0, -1.05, -0.12);
    for (const [y, full] of [[3.75, true], [1.35, false]] as const) {
      mesh(new THREE.BoxGeometry(3.5, 2.16, 0.14), flat('#e2b45e', 0.45, 0.2), gallery, 0, y, 0);
      mesh(new THREE.BoxGeometry(3.3, 1.96, 0.17), flat('#fbf3e4', 0.6), gallery, 0, y, 0);
      const t = canvasTexture(1280, 740, (c) => bayPicture(full)(c, 1280, 740));
      mesh(new THREE.PlaneGeometry(3.14, 1.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: full ? 0.06 : 0.55 }), gallery, 0, y, 0.09, false);
      // a brass picture lamp
      mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 12).rotateZ(Math.PI / 2), flat(PAL.butter, 0.35, 0.4), gallery, 0, y + 1.18, 0.3);
    }
  }

  // ================================================================ BLOCK
  const block = place(BLOCK);
  const bM = new THREE.MeshStandardMaterial({ map: blockTex(), roughness: 0.4 });
  const bSide = flat('#3f86c4', 0.5);
  const cube = mesh(new THREE.BoxGeometry(3.3, 3, 2.2), [bSide, bSide, flat('#8fdcf0', 0.3), bSide, bM, bSide], block, 0, -1.5, 0);
  const bTop = waterGrid(3.3, 2.2, 24, 16, new THREE.MeshStandardMaterial({ map: seaTex('#7fd2ea', '#d8f6fa', '#56b0d8', 14), roughness: 0.3 }), block, 0.35);
  const bRing = mesh(ringG.clone().rotateX(Math.PI / 2), ringTexM, block);
  const oldLine = mesh(new THREE.BoxGeometry(3.42, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff' }), block, 0, 0, 1.13, false);
  const bMoon = mesh(new THREE.SphereGeometry(0.6, 36, 24), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.9, emissive: '#ffffff', emissiveMap: mt, emissiveIntensity: 0.35 }), block, 0.75, 3.75, -1.2);
  glow('#fff0d0', 2.6, block, V(0.75, 3.75, -1.6), 0.35);
  {
    // the ruler: a metre, ten marks, standing on the old sea level beside the block
    sign(0.4, 1.15, 256, (c, W, H) => {
      roundRect(c, 6, 6, W - 12, H - 12, 24); c.fillStyle = PAL.butter; c.fill(); c.lineWidth = 12; c.strokeStyle = PAL.ink; c.stroke();
      c.fillStyle = PAL.ink;
      for (let k = 0; k <= 10; k++) c.fillRect(12, H * (0.065 + 0.087 * k) - 4, k % 5 ? 60 : 110, 8);
      text(c, '1 m', W * 0.68, H * 0.17, 66, PAL.ink); text(c, '0', W * 0.68, H * 0.9, 66, PAL.ink);
    }, block, V(1.42, 0.5, 1.16), 0, 0.15);
    mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.3, 48), flat(PAL.lilac, 0.7), block, 0, -3.15, 0);
  }

  // ================================================================ STUDY
  const study = place(STUDY);
  const dGlobe = new THREE.Group();
  const dMoon = new THREE.Group();
  const snail = new THREE.Group();
  {
    const wt = canvasTexture(512, 512, (c) => { hexBg(c, '#b9a6dc', 512, 512); c.fillStyle = '#d4c6ee'; const q = rng(3); for (let i = 0; i < 40; i++) { const x = q() * 512, y = q() * 512, s = 6 + q() * 10; c.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, R = k % 2 ? s * 0.4 : s; c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.fill(); } }, [5, 2]);
    const wm = flat('#ffffff', 0.9); wm.map = wt;
    mesh(new THREE.PlaneGeometry(16, 7), wm, study, 0, 3.4, -2.4, false);
    const fl = new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.8 }); fl.map!.repeat.set(4, 3);
    mesh(new THREE.PlaneGeometry(16, 12).rotateX(-Math.PI / 2), fl, study, 0, 0, 2, false);
    // a round window on the stars
    mesh(new THREE.TorusGeometry(0.85, 0.1, 12, 40), flat(PAL.cream, 0.6), study, 0.75, 2.75, -2.33);
    const wn = canvasTexture(256, 256, (c) => { hexBg(c, '#2c3478', 256, 256); const q = rng(7); c.fillStyle = '#fff6dc'; for (let i = 0; i < 50; i++) { c.beginPath(); c.arc(q() * 256, q() * 256, 1 + q() * 3, 0, 7); c.fill(); } });
    mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshBasicMaterial({ map: wn }), study, 0.75, 2.75, -2.36, false);
    // shelves of books
    for (let s = 0; s < 3; s++) {
      mesh(new THREE.BoxGeometry(2.2, 0.08, 0.4), flat('#c99a74', 0.8), study, -1.6, 1.5 + s * 0.8, -2.15);
      let x = -2.6;
      while (x < -0.7) { const w = 0.08 + r() * 0.1, h = 0.42 + r() * 0.24; mesh(new THREE.BoxGeometry(w, h, 0.3), flat([PAL.coral, PAL.mint, PAL.butter, PAL.peach, '#8fc4e8', PAL.cream][Math.floor(r() * 6)], 0.8), study, x, 1.55 + s * 0.8 + h / 2, -2.12); x += w + 0.015; }
    }
    // the telescope
    const te = new THREE.Group(); te.position.set(2.0, 1.5, -1.2); te.rotation.z = 0.7; study.add(te);
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 1.6, 20), flat(PAL.mint, 0.4), te, 0, 0.3, 0);
    mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 20), flat(PAL.butter, 0.4), te, 0, 1.1, 0);
    for (const a of [0, 2.1, 4.2]) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), flat('#a87a5e', 0.8), study, 2.0 + Math.cos(a) * 0.25, 0.75, -1.2 + Math.sin(a) * 0.25); l.rotation.set(-Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); }
    // the desk: a globe leaning on its axis, a moon on a wire
    mesh(new THREE.BoxGeometry(2.0, 0.1, 0.9), flat('#d8a878', 0.7), study, 0.75, 0.85, 0.2);
    for (const [x, z] of [[-0.1, -0.1], [1.6, -0.1], [-0.1, 0.5], [1.6, 0.5]]) mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), flat('#b98a68', 0.8), study, x, 0.42, z);
    mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.07, 24), flat('#b98a68', 0.6), study, 0.75, 0.93, 0.2);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), flat(PAL.butter, 0.4), study, 0.75, 1.03, 0.2);
    dGlobe.position.set(0.75, 1.47, 0.2); study.add(dGlobe);
    mesh(new THREE.SphereGeometry(0.34, 36, 24), new THREE.MeshStandardMaterial({ map: globeTex(), roughness: 0.6 }), dGlobe, 0, 0, 0);
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), flat(PAL.coral, 0.4), dGlobe, 0, 0, 0);
    dMoon.position.set(0.75, 1.47, 0.2); study.add(dMoon);
    mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.8 }), dMoon, 0.62, 0.12, 0);
    mesh(new THREE.TorusGeometry(0.62, 0.008, 6, 48).rotateX(Math.PI / 2), flat(PAL.butter, 0.4), dMoon, 0, 0.12, 0, false);
    // the snail
    study.add(snail);
    const sb = mesh(new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), flat(PAL.peach, 0.6), snail, 0, 0.05, 0); sb.rotation.z = Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.075, 0.05, 10, 20), flat(PAL.coral, 0.5), snail, 0.02, 0.15, 0);
    mesh(new THREE.SphereGeometry(0.06, 12, 10), flat(PAL.butter, 0.5), snail, 0.02, 0.15, 0);
    for (const z of [-0.03, 0.03]) { mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), flat(PAL.peach, 0.6), snail, -0.15, 0.13, z, false); mesh(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }), snail, -0.15, 0.2, z, false); }
  }

  // ================================================================ YARD
  const yard = place(YARD);
  const cold = new THREE.Group(), hot = new THREE.Group();
  yard.add(cold, hot);
  {
    const ground = (c: string, tex: THREE.Texture, parent: THREE.Object3D) => { const g = new THREE.PlaneGeometry(60, 50).rotateX(-Math.PI / 2); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 10); mesh(g, new THREE.MeshStandardMaterial({ map: tex, color: c, roughness: 0.95 }), parent, 0, 0, 0, false); };
    ground('#ffffff', sandTex(50, '#eef2fb'), cold);
    const crack = canvasTexture(1024, 1024, (c) => { const q = rng(15); hexBg(c, '#efbf7e', 1024, 1024); c.strokeStyle = '#a8704e'; c.lineWidth = 7; for (let i = 0; i < 60; i++) { let x = q() * 1024, y = q() * 1024; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (q() - 0.5) * 150; y += (q() - 0.5) * 150; c.lineTo(x, y); } c.stroke(); } }, [1, 1]);
    crack.wrapS = crack.wrapT = THREE.RepeatWrapping;
    ground('#ffffff', crack, hot);
    // the palm
    for (let k = 0; k < 7; k++) mesh(new THREE.CylinderGeometry(0.13 - k * 0.006, 0.16 - k * 0.006, 0.5, 10), flat(k % 2 ? '#b98a68' : '#c99a74', 0.9), yard, 1.35 + k * k * 0.012, 0.25 + k * 0.48, -1.2);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; for (const [par, c] of [[cold, '#dfeaf2'], [hot, '#c9a45e']] as const) { const l = mesh(new THREE.SphereGeometry(0.75, 14, 8), flat(c, 0.8), par, 1.9 + Math.cos(a) * 0.62, 3.4 - 0.1 * (k % 2), -1.2 + Math.sin(a) * 0.62); l.scale.set(1, 0.1, 0.26); l.rotation.set(0, -a, 0); l.rotation.z = -0.45; } }
    // the deckchair
    const dc = new THREE.Group(); dc.position.set(-0.25, 0, -0.25); yard.add(dc);
    const seat = new THREE.MeshStandardMaterial({ map: stripeTex(PAL.coral, PAL.cream, 5), side: THREE.DoubleSide, roughness: 0.8 });
    const bk = mesh(new THREE.PlaneGeometry(0.95, 1.5), seat, dc, 0, 0.85, -0.2); bk.rotation.x = -0.35;
    for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.07, 1.8, 0.07), flat('#b98a68', 0.8), dc, s * 0.52, 0.85, -0.2); w.rotation.x = -0.35; const v = mesh(new THREE.BoxGeometry(0.07, 1.2, 0.07), flat('#b98a68', 0.8), dc, s * 0.52, 0.45, -0.1); v.rotation.x = 0.8; }
    // winter: drifts, icicles, a snowman; summer: a cactus, bones, a huge sun
    for (let i = 0; i < 16; i++) { const m = mesh(new THREE.SphereGeometry(0.6 + r() * 1.3, 20, 12), flat('#f4f7ff', 0.9), cold, -6 + r() * 12, -0.2, i < 4 ? 1.1 + r() * 0.5 : -2.5 - r() * 8); m.scale.y = i < 4 ? 0.28 : 0.6; }
    for (const [y, R] of [[0.35, 0.42], [0.95, 0.3], [1.4, 0.21]]) mesh(new THREE.SphereGeometry(R, 24, 16), flat('#ffffff', 0.9), cold, -1.45, y, -0.9);
    const nose = mesh(new THREE.ConeGeometry(0.05, 0.25, 10), flat('#f08f4a', 0.6), cold, -1.45, 1.4, -0.62); nose.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: PAL.ink }), cold, -1.45 + s * 0.08, 1.48, -0.7, false);
    const cac = (x: number, z: number, s: number) => { const m = flat('#7fb870', 0.8); mesh(new THREE.CapsuleGeometry(0.2 * s, 1.3 * s, 6, 14), m, hot, x, 0.8 * s, z); for (const k of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.1 * s, 0.35 * s, 6, 10), m, hot, x + k * 0.33 * s, (0.75 + k * 0.12) * s, z); a.rotation.z = Math.PI / 2; mesh(new THREE.CapsuleGeometry(0.1 * s, 0.4 * s, 6, 10), m, hot, x + k * 0.52 * s, (1.0 + k * 0.12) * s, z); } };
    cac(-1.5, -1.3, 1.1); cac(3.4, -5, 1.4); cac(-4, -7, 1.5);
    for (const [x, z, h] of [[-9, -20, 3], [6, -22, 4], [-1, -26, 2.5]]) mesh(new THREE.CylinderGeometry(3, 4.5, h, 9), flat('#e29a6a', 0.9), hot, x, h / 2, z);
    mesh(new THREE.SphereGeometry(5, 32, 20), glowMat('#ffe89a', 1.4), hot, -8, 27, -60, false).layers.set(1);
    glow('#ffc870', 34, hot, V(-8, 27, -58), 0.8);
    const wS = board(cold, 'WINTER', '#bfe0f6', 1.0); wS.position.set(0.86, 0, 0.15);
    const sS = board(hot, 'SUMMER', PAL.butter, 1.0); sS.position.set(0.86, 0, 0.15);
  }

  // ================================================================ labels
  const labels = new Map<string, THREE.Mesh>();
  for (const L of LABELS) {
    const s = sign(L.length * 0.62 + 1.2, 1.4, 768, (c, W, H) => {
      tag('', PAL.cream, PAL.ink)(c, W, H);
      let px = H * 0.56;
      c.font = `900 ${px}px Inter`;
      px = Math.min(px, (px * W * 0.86) / c.measureText(L).width);
      text(c, L, W / 2, H * 0.53, px, PAL.ink);
    }, root, V(0, 0, 0), 0, 0.3);
    billboards.push(s);
    labels.set(L, s);
  }

  const pq = new THREE.Quaternion();
  const UP = V(0, 1, 0);
  const W: World = {
    pier: (o) => {
      pier.visible = true;
      const t = o.t, k = clamp01(o.moon);
      sea.update(t, 0.16 * (o.calm ?? 1));
      seaMap.offset.set(t * 0.006, -t * 0.012);
      const pop = k <= 0 ? 0 : k;
      for (const m of [moon, moonRim]) { m.visible = k > 0.001; m.scale.setScalar(Math.max(0.001, 0.25 + 0.75 * pop)); }
      moon.rotation.set(0.1, 2.2, 0);
      moonM.color.setScalar(0.12 + 0.48 * k);
      setGlow(moonHalo, '#cfd6ff', 0.3 * k);
      (glit.material as THREE.MeshBasicMaterial).color.setScalar(0.4 * k * (0.9 + 0.1 * Math.sin(t * 5)));
      glitT.offset.y = 0.01 * Math.sin(t * 2);
      const c = clamp01(o.click ?? 0);
      poof.visible = c > 0.001 && c < 1;
      poof.scale.setScalar(10.5 + 18 * c);
      (poof.material as THREE.MeshBasicMaterial).opacity = 1 - c;
      cord.position.copy(o.cord ?? CORD.clone().setY(1.95 + 0.02 * Math.sin(t * 1.7)));
      cord.rotation.z = o.cord ? 0 : 0.004 * Math.sin(t * 1.3);
      farCord.visible = !!o.farCord;
      const rg = o.ring === undefined ? 'post' : o.ring;
      ring.visible = rg !== null;
      if (rg === 'post') { ring.position.set(POST.x, o.ringY ?? 1.32, POST.z - 0.22); ring.rotation.set(-0.08, 0, 0); } else if (rg) { ring.position.copy(rg); ring.rotation.set(Math.PI / 2 + 0.12, 0, 0.3); }
      rod.visible = !!o.rod;
      if (o.rod) {
        const d = V(o.rod.dir * 0.85, 0.2, -0.32).normalize();
        pole.position.copy(o.rod.hand).addScaledVector(d, 0.75);
        pole.quaternion.setFromUnitVectors(UP, d);
        const tip = o.rod.hand.clone().addScaledVector(d, 1.75);
        const by = SEA_Y + 0.05 + 0.06 * Math.sin(t * 2.4);
        line.position.set(tip.x, (tip.y + by) / 2, tip.z); line.scale.y = tip.y - by;
        bob.position.set(tip.x, by, tip.z);
      }
      boat.position.y = SEA_Y - 0.15 + 0.1 * Math.sin(t * 1.4);
      boat.rotation.z = 0.05 * Math.sin(t * 1.1);
      thought.visible = !!o.thought && o.thought.k > 0.01;
      if (o.thought) { thought.position.copy(o.thought.pos); thought.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.thought.k)))); }
    },
    space: (o) => {
      space.visible = true;
      planet.rotation.z = -o.tilt;
      spinG.rotation.y = o.spin ?? o.t * 0.5;
      axis.visible = o.axis !== false;
      const b = o.bulge ?? 0, bd = o.bulgeDir ?? 0.5;
      bulge.visible = b > 0.01;
      bulge.scale.set(ER * 1.03, ER * (1.03 + 0.3 * b), ER * 1.03);
      bulge.rotation.z = -bd;
      const mk = clamp01(o.moon ?? 0);
      const mp = o.moonPos ?? V(Math.sin(bd) * 6.4, Math.cos(bd) * 6.4, 0);
      sMoon.visible = mk > 0.01;
      sMoon.position.copy(mp); sMoon.scale.setScalar(Math.max(0.01, mk)); sMoon.rotation.y = 2.2;
      sHalo.position.copy(mp).add(V(0, 0, -0.4)); setGlow(sHalo, '#dfe0ff', 0.4 * mk);
      const pk = clamp01(o.pull ?? 0);
      arrows.forEach((a, i) => {
        a.visible = pk > 0.01;
        const u = (o.t * 0.7 + i / 3) % 1;
        const d = lerp(ER * 1.4, 5.0, u);
        const n = V(Math.sin(bd), Math.cos(bd), 0);
        a.position.copy(n).multiplyScalar(d).add(V(Math.cos(bd), -Math.sin(bd), 0).multiplyScalar(0));
        a.position.z = 0.5;
        a.rotation.z = -bd;
        a.scale.setScalar(Math.max(0.01, 0.85 * pk * Math.sin(Math.PI * clamp01(u * 0.9 + 0.08))));
      });
      const ak = clamp01(o.arc ?? 0);
      upright.visible = ak > 0.01;
      arcDots.forEach((m, i) => { const a = (i * 2 * Math.PI) / 180; m.visible = ak > 0.5 && a <= o.tilt + 0.001; m.position.set(Math.sin(a) * (ER + 1.05), Math.cos(a) * (ER + 1.05), 0.35); });
    },
    beach: (o) => {
      beach.visible = true;
      beachSea.o.position.set(0, o.level, o.deep ? -34 : -40 + o.level / 0.14);
      for (const m of [...shore, foam, wet]) m.visible = !o.deep;
      beachSea.update(o.t, 0.05);
      const wz = o.level / 0.14;
      foam.position.set(0, o.level + 0.035, wz + 0.02);
      const p = (foam.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), s = i < p.count / 2 ? -1 : 1; p.setZ(i, s * (0.09 + 0.05 * Math.sin(x * 5)) + 0.18 * Math.sin(x * 1.3 + o.t * 1.6) + 0.1 * Math.sin(x * 3.1 - o.t)); }
      p.needsUpdate = true;
      const tags = o.tags !== false;
      highTag.visible = lowTag.visible = tags;
      highTag.position.set(0, o.high, POLE_Z); lowTag.position.set(0, o.low, POLE_Z);
      const bar = (g3: THREE.Group, hi: number, lo: number, x: number, head: number) => { g3.position.set(x, (hi + lo) / 2, POLE_Z + 0.2); g3.children[0].scale.y = Math.max(0.01, hi - lo - head * 2); g3.children[1].position.y = (hi - lo) / 2 - head * 1.0; g3.children[2].position.y = -(hi - lo) / 2 + head * 1.0; };
      rangeNow.visible = tags; rangeOld.visible = tags && !!o.old;
      const hs = Math.min(1, (o.high - o.low) / 1.1);
      rangeNow.children[1].scale.setScalar(hs); rangeNow.children[2].scale.setScalar(hs);
      bar(rangeNow, o.high, o.low, -0.5, 0.2 * hs);
      bar(rangeOld, 0.87, -0.57, -0.95, 0);
      const z1 = o.high / 0.14, z0 = o.low / 0.14;
      const zm = (z0 + z1) / 2, len = z1 - z0;
      wet.position.set(0, sandY(zm) + 0.012, zm); wet.scale.set(1, 1, len); wet.rotation.x = -Math.atan(0.14);
      crabSign.visible = o.crabs !== undefined;
      crabSign.position.set(0.8, sandY(1.1), 1.1);
      crabs.forEach((c, i) => {
        c.g.visible = o.crabs !== undefined;
        if (o.crabs === undefined) return;
        const z = lerp(Math.max(z0, wz + 0.35), z1, 0.08 + 0.84 * c.u);
        const x = c.x + 0.12 * Math.sin(o.t * 2.2 + i * 1.9);
        c.g.position.set(x, sandY(z) + 0.02 * Math.abs(Math.sin(o.t * 11 + i)), z);
        c.g.rotation.y = 0.25 * Math.sin(o.t * 1.3 + i);
        c.legs.forEach((l, k) => { l.rotation.x = 0.35 * Math.sin(o.t * 14 + k * 1.7 + i); });
        c.claws.forEach((q, k) => { q.rotation.z = (k ? 1 : -1) * (0.15 + 0.25 * Math.max(0, Math.sin(o.t * 5 + i + k))); });
      });
      setGlow(beachSunHalo, '#ffd890', 0.7 + 0.05 * Math.sin(o.t * 3));
    },
    reef: (o) => {
      reef.visible = true;
      const k = clamp01(o.moon);
      (reefMoon.material as THREE.MeshBasicMaterial).opacity = k;
      reefMoon.visible = k > 0.01;
      (reefMoon.material as THREE.MeshBasicMaterial).color.setScalar(0.72);
      reefMoon.position.x = 0.75 + 0.04 * Math.sin(o.t * 1.8);
      reefMoon.scale.set(1 + 0.04 * Math.sin(o.t * 2.6), 1 + 0.04 * Math.cos(o.t * 2.2), 1);
      setGlow(reefHalo, '#dff2ff', 0.1 * k);
      shafts.forEach((s, i) => (s.material as THREE.MeshBasicMaterial).color.setScalar(k * (0.32 + 0.14 * Math.sin(o.t * 1.4 + i * 2))));
      reefEyes.forEach((e, i) => e.look(0.35 * k + (1 - k) * 0.8 * Math.sin(o.t * 2.4 + i), k > 0.5 ? 0.85 : -0.35, k > 0.5 ? 0 : 0.45));
      reef.traverse((m) => { if (m.userData.mouth) m.rotation.z = k > 0.5 ? Math.PI : 0; });
      eggs.forEach((e) => { const u = clamp01(o.eggs * 1.5 - e.k * 0.5); e.m.position.set(e.p.x + 0.12 * Math.sin(o.t * 2 + e.k * 9) * u, e.p.y + u * (0.5 + 1.7 * e.k), e.p.z); });
      fishes.forEach((f) => { const x = ((((f.o + o.t * f.v) % 6) + 6) % 6) - 3; f.g.position.set(x, f.y + 0.1 * Math.sin(o.t * 2 + f.o), f.z); f.g.rotation.y = f.v > 0 ? 0 : Math.PI; f.g.children[1].rotation.y = 0.5 * Math.sin(o.t * 12 + f.o); });
    },
    gallery: () => { gallery.visible = true; },
    block: (o) => {
      block.visible = true;
      cube.scale.y = (3 + o.lift) / 3;
      cube.position.y = -3 + (3 + o.lift) / 2 - 0.03;
      bTop.o.position.y = o.lift + 0.01;
      bTop.update(o.t * 1.4, 0.035);
      bRing.position.copy(o.ring).sub(BLOCK);
      bRing.rotation.set(0.12 + 0.05 * Math.sin(o.t * 2), 0, 0.06 * Math.sin(o.t * 2.3));
      oldLine.visible = o.lift > 0.08;
      bMoon.rotation.y = 2.2;
    },
    study: (o) => {
      study.visible = true;
      dGlobe.rotation.set(0, 0, -0.41); dGlobe.children[0].rotation.y = o.t * 0.9;
      dMoon.rotation.y = o.t * 0.5 - 0.6;
      snail.position.set(0.55 - 0.035 * o.t % 0.4, 0.9, 0.52);
      snail.scale.set(1 + 0.05 * Math.sin(o.t * 5), 1, 1);
    },
    yard: (o) => { yard.visible = true; cold.visible = o.cold; hot.visible = !o.cold; },
    label: (txt, pos, k, size = 1, dim = 0.9, g) => {
      const s = labels.get(txt);
      if (!s) throw new Error(`moon: no label "${txt}"`);
      const on = clamp01(k);
      s.visible = on > 0.01;
      s.position.copy(pos);
      s.scale.setScalar(size * Math.max(0.01, easeOutBack(on)));
      const m = s.material as THREE.MeshStandardMaterial;
      m.color.setScalar(dim);
      m.emissiveIntensity = g ?? 0.12;
    },
    dome,
    face: (cam) => {
      for (const b of billboards) {
        if (!b.visible) continue;
        b.parent?.getWorldQuaternion(pq);
        b.quaternion.copy(pq.invert().multiply(cam.quaternion));
      }
      dome.mesh.position.copy(cam.position);
    },
    reset: () => {
      for (const g of [pier, space, beach, reef, gallery, block, study, yard]) g.visible = false;
      for (const s of labels.values()) s.visible = false;
    },
  };
  void smoothstep;
  return W;
}

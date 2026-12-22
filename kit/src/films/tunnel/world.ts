// The tunnel film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   YARD    Otto's side, a sunny afternoon: grass, his house, a fence, trees, the hole, the dirt pile, the shovel
//   NIGHT   Mabel's side of the planet, at night: her house with lit windows, palms, a lamp post, the other end of the hole
//   EARTH   a diagram in space: the Earth cut in half (crust, mantle, outer core, inner core), the tunnel through it,
//           Otto as a dot, the two houses at the two ends, arrows of gravity
//   BORE    a studio: a slab of ground cut open, the deepest hole ever dug (a drill tower, the pipe, a hot bit), a thermometer
//   TUNNEL  inside the perfect tunnel: rock walls with rings of light sliding past as he falls; hot and orange at the core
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

/** where the light comes from (an afternoon sun) */
export const SUN_DIR = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();
/** the moon on Mabel's side */
export const MOON_DIR = new THREE.Vector3(0.5, 0.55, -0.65).normalize();
/** Otto's yard and the top of the hole */
export const YARD = V(0, 0, 0);
export const HOLE = V(1.5, 0, 0);
export const HOUSE = V(-5.5, 0, -7);
/** Mabel's side of the planet, at night, and the other end of the hole */
export const NIGHT = V(800, 0, 0);
export const NHOLE = V(801.5, 0, 0);
export const NHOUSE = V(806, 0, -7);
/** the inserts */
export const EARTH = V(3000, 0, 0);
export const ER = 5; // the diagram's radius
export const BORE = V(3300, 0, 0);
/** inside the tunnel: its axis is vertical through TUNNEL */
export const TUNNEL = V(2000, 0, 0);
export const TR = 2.2;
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
/** rock: warm bands of stone with pebbles, a few inked; tiles vertically (the tunnel's walls slide along v) */
function rockTex() {
  return canvasTexture(512, 1024, (c) => {
    const r = rng(31);
    const bands = ['#c99a78', '#b88a6e', '#d8ae86', '#a77c66', '#c4a08a', '#b39079'];
    let y = 0;
    let i = 0;
    while (y < 1024) {
      const h = 60 + r() * 110;
      c.fillStyle = bands[i++ % bands.length];
      c.fillRect(0, y, 512, h + 2);
      c.strokeStyle = 'rgba(42,34,48,0.55)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + 6 * Math.sin(x * 0.03 + i));
      c.stroke();
      y += h;
    }
    for (let k = 0; k < 160; k++) {
      const x = r() * 512, yy = r() * 1024, rad = 4 + r() * 12;
      c.fillStyle = ['#e8c8a8', '#9a7262', '#d4b496', '#f0dcc0'][k % 4];
      c.beginPath();
      c.ellipse(x, yy, rad, rad * 0.7, r() * 3, 0, Math.PI * 2);
      c.fill();
      if (k % 3 === 0) {
        c.strokeStyle = 'rgba(42,34,48,0.6)';
        c.lineWidth = 3;
        c.stroke();
      }
    }
    // round 2 (detail): grit and cracks, so the walls read as stone close up (v2 detail 1.71%, tunnel shots 0.4-0.7%)
    for (let k = 0; k < 1400; k++) {
      const x = r() * 512, yy = 40 + r() * 984, rad = 1.2 + r() * 3.2;
      c.fillStyle = ['#7a5444', '#f4e2c8', '#5e4038', '#e2c4a0'][k % 4];
      c.beginPath();
      c.arc(x, yy, rad, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = 'rgba(42,34,48,0.7)';
    c.lineWidth = 2.5;
    for (let k = 0; k < 70; k++) {
      let x = r() * 512, yy = 50 + r() * 960;
      c.beginPath();
      c.moveTo(x, yy);
      for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 40; yy += 8 + r() * 22; c.lineTo(x, yy); }
      c.stroke();
    }
    // the ring of lamps: a pale band at the top of the tile (the emissive map lights only this)
    c.fillStyle = '#fff4d8';
    c.fillRect(0, 0, 512, 36);
    c.fillStyle = PAL.ink;
    c.fillRect(0, 36, 512, 6);
  }, [3, 24]);
}
function lampTex() {
  return canvasTexture(64, 1024, (c) => {
    c.fillStyle = '#000000';
    c.fillRect(0, 0, 64, 1024);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 64, 36);
  }, [3, 24]);
}
/** the Earth's surface for the diagram: a pastel ocean with green and sand continents, inked */
function globeTex() {
  return canvasTexture(1024, 512, (c) => {
    const r = rng(17);
    c.fillStyle = '#7cc4ea';
    c.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < 9; k++) {
      const cx = r() * 1024, cy = 90 + r() * 330;
      c.beginPath();
      const n = 12;
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2;
        const rad = (50 + r() * 70) * (0.7 + 0.3 * Math.sin(a * 3 + k));
        const x = cx + Math.cos(a) * rad * 1.4, y = cy + Math.sin(a) * rad;
        if (j === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle = k % 3 === 0 ? '#f2d89a' : '#9fd08a';
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = PAL.ink;
      c.stroke();
    }
    c.fillStyle = '#fbf6f0';
    c.fillRect(0, 0, 1024, 30);
    c.fillRect(0, 482, 1024, 30);
  });
}
/** the cut face: crust, mantle, outer core, inner core (the real proportions of the radius), inked rings */
function layersTex() {
  return canvasTexture(1024, 1024, (c) => {
    const R = 512;
    const ring = (f: number, col: string) => {
      c.beginPath();
      c.arc(R, R, f * R, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
      c.lineWidth = 7;
      c.strokeStyle = PAL.ink;
      c.stroke();
    };
    ring(0.995, '#b98a6a');
    ring(0.965, '#f2a26a');
    // the mantle's slow currents: faint curved strokes
    c.strokeStyle = 'rgba(214,120,70,0.55)';
    c.lineWidth = 8;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      c.beginPath();
      c.arc(R, R, R * (0.66 + 0.2 * ((k * 7) % 3) / 2), a, a + 0.6);
      c.stroke();
    }
    // round 2 (detail): rock grit in the mantle, a dashed line of the crust's base, swirls in the outer core
    const r = rng(23);
    for (let k = 0; k < 1500; k++) {
      const a = r() * Math.PI * 2, d = R * (0.56 + r() * 0.39);
      c.fillStyle = ['rgba(150,70,40,0.55)', 'rgba(255,214,170,0.6)'][k % 2];
      c.beginPath();
      c.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, 1.5 + r() * 2.5, 0, Math.PI * 2);
      c.fill();
    }
    ring(0.546, '#efb85e');
    c.strokeStyle = 'rgba(214,140,50,0.6)';
    c.lineWidth = 5;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      c.beginPath();
      c.arc(R, R, R * (0.3 + 0.18 * ((k * 5) % 4) / 3), a, a + 0.45);
      c.stroke();
    }
    ring(0.19, '#f6dc8c');
  });
}
/** strata for the cut slab of ground: grass roots, soil, then stone bands getting darker and warmer with depth */
function strataTex() {
  return canvasTexture(1024, 1228, (c) => {
    const r = rng(41);
    const cols = ['#c8a07a', '#dcb48c', '#e6c49c', '#d2b4a0', '#c8a89c', '#d8a08c', '#d68e7c', '#cc7c6c'];
    const H = 1228;
    let y = 0;
    let i = 0;
    while (y < H) {
      const h = 90 + r() * 90;
      c.fillStyle = cols[Math.min(cols.length - 1, i++)];
      c.fillRect(0, y, 1024, h + 2);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 48) c.lineTo(x, y + 10 * Math.sin(x * 0.012 + i * 2));
      c.stroke();
      y += h;
    }
    for (let k = 0; k < 220; k++) {
      c.fillStyle = ['#e2c4a4', '#7a5a4a', '#d0a888', '#f0d8bc'][k % 4];
      c.beginPath();
      c.ellipse(r() * 1024, r() * H, 6 + r() * 12, 4 + r() * 8, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  });
}

// ---------------------------------------------------------------- the world
export interface World {
  /** the yard: the dig (0 no hole .. 1 a hole), the shovel's swing phase (undefined: lying on the pile), dirt flying 0..1 */
  yard: (o: { hole: number; dig?: number; dirt: number; t: number; sign?: THREE.Vector3 | null; shovel?: { pos: THREE.Vector3; rz: number; ry?: number } }) => void;
  /** Mabel's side: the lamp's flicker, the palms */
  night: (t: number, signAt?: THREE.Vector3 | null, signGlow?: number) => void;
  /** the diagram: tunnel 0..1 drawn down from the top, dot -1..1 (Otto's height in radii, null off), arrows 0..1 of gravity,
   *  core 0..1 (the core glows hot), swing 0..1 (the dot's trail fades in) */
  earth: (o: { tunnel: number; dot: number | null; arrows: number; core: number; t: number }) => void;
  /** the deepest hole: depth 0..1 of the pipe, heat 0..1 (the bit glows, the thermometer rises) */
  bore: (o: { depth: number; heat: number; t: number }) => void;
  /** inside the tunnel: scroll (metres he has fallen; the walls slide up), heat 0..1 (orange near the core) */
  tunnel: (o: { scroll: number; heat: number; t: number }) => void;
  /** a tag in the air at pos (one of the LABELS) */
  label: (o: { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; glow?: number } | null) => void;
  /** a second tag (two at once) */
  label2: (o: { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; glow?: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export const LABELS = ['38 MINUTES', '12 KM DEEP', '180°C', '13,000 KM', 'AS HOT AS THE SUN', 'NO AIR, NO HEAT', '35,000 KM/H', 'WEIGHTLESS', 'FOREVER'];

function house(parent: THREE.Object3D, p: THREE.Vector3, wall: string, roof: string, lit: number) {
  const g = new THREE.Group();
  g.position.copy(p);
  parent.add(g);
  mesh(new THREE.BoxGeometry(4.2, 2.8, 3.6), flat(wall, 0.8), g, 0, 1.4, 0);
  const rf = mesh(new THREE.CylinderGeometry(0.01, 3.4, 1.8, 4, 1), flat(roof, 0.7), g, 0, 3.7, 0);
  rf.rotation.y = Math.PI / 4;
  rf.scale.set(1.0, 1, 0.86);
  mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), flat('#a8846a', 0.8), g, 1.2, 4.0, 0.2);
  // the door and two windows on the front (+z)
  mesh(new THREE.BoxGeometry(0.9, 1.7, 0.08), flat(PAL.coral, 0.6), g, -0.9, 0.85, 1.82);
  mesh(new THREE.SphereGeometry(0.06, 8, 6), flat(PAL.butter, 0.3, 0.6), g, -0.6, 0.85, 1.88);
  const winM = new THREE.MeshStandardMaterial({ color: lit > 0 ? '#ffe9a8' : '#bfe6f5', roughness: 0.3, emissive: lit > 0 ? '#ffd27a' : '#000000', emissiveIntensity: lit });
  for (const x of [0.8]) {
    mesh(new THREE.BoxGeometry(1.1, 0.9, 0.08), winM, g, x, 1.65, 1.82);
    mesh(new THREE.BoxGeometry(1.25, 0.08, 0.12), flat(PAL.cream, 0.6), g, x, 1.65, 1.86);
    mesh(new THREE.BoxGeometry(0.08, 1.05, 0.12), flat(PAL.cream, 0.6), g, x, 1.65, 1.86);
  }
  mesh(new THREE.BoxGeometry(1.0, 0.8, 0.08), winM, g, 2.12, 1.7, 0).rotation.y = Math.PI / 2;
  return g;
}
function holeAt(parent: THREE.Object3D, p: THREE.Vector3) {
  const g = new THREE.Group();
  g.position.copy(p);
  parent.add(g);
  const pit = mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a1220' }), g, 0, 0.02, 0, false);
  pit.receiveShadow = false;
  const rim = mesh(new THREE.TorusGeometry(1.04, 0.13, 6, 26).rotateX(Math.PI / 2), flat('#e2b684', 0.95), g, 0, 0.0, 0);
  // clods of dug earth round the edge, so it reads as a hole in the ground and not a tyre
  const cr = rng(77);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + cr() * 0.12, d = 1.06 + cr() * 0.24, k = 0.07 + cr() * 0.1;
    const cl = mesh(new THREE.DodecahedronGeometry(k, 0), flat(['#e8bf90', '#d6a676', '#f0cda2'][i % 3], 0.95), rim, Math.cos(a) * d, k * 0.45, Math.sin(a) * d);
    cl.rotation.set(cr() * 3, cr() * 3, 0);
  }
  // a short dark shaft under the opening, so a low camera sees depth
  mesh(new THREE.CylinderGeometry(0.95, 0.95, 6, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#2a1e28', side: THREE.BackSide }), g, 0, -3, 0, false);
  return { g, pit, rim };
}

/** a signpost: the post stands behind a thick board; the words shrink to fit the board; the arrow is drawn (down, into the hole) */
function signpost(parent: THREE.Object3D, label: string, bg: string, glow: number) {
  const g = new THREE.Group();
  parent.add(g);
  mesh(new THREE.BoxGeometry(0.12, 1.95, 0.08), flat('#c99a70', 0.85), g, 0, 0.97, -0.12);
  mesh(new THREE.BoxGeometry(1.3, 0.62, 0.08), flat('#c99a70', 0.85), g, 0, 1.55, -0.045);
  sign(1.36, 0.68, 768, (c, W, H) => {
    roundRect(c, 10, 10, W - 20, H - 20, 40);
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = PAL.ink;
    c.stroke();
    let px = H * 0.36;
    c.font = `900 ${px}px Inter`;
    px = Math.min(px, (px * W * 0.8) / c.measureText(label).width);
    text(c, label, W / 2, H * 0.34, px, PAL.ink);
    c.fillStyle = PAL.ink;
    c.fillRect(W / 2 - 16, H * 0.55, 32, H * 0.17);
    c.beginPath();
    c.moveTo(W / 2 - 52, H * 0.69);
    c.lineTo(W / 2 + 52, H * 0.69);
    c.lineTo(W / 2, H * 0.88);
    c.fill();
  }, g, V(0, 1.55, 0.02), 0, glow);
  g.scale.setScalar(0.84);
  return g;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const m4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const col = new THREE.Color();
  const grassMat = (seed: number, tint: string) => {
    const gt = grassTex(seed);
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: gt, color: tint, roughness: 0.95 });
  };
  const trees = (parent: THREE.Object3D, cx: number, n: number, palm: boolean, avoid: THREE.Vector3[]) => {
    const crownG = palm ? new THREE.ConeGeometry(1.4, 0.7, 7) : new THREE.IcosahedronGeometry(1, 1);
    const trunkG = new THREE.CylinderGeometry(0.16, 0.24, 1, 7);
    const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), n);
    const trunks = new THREE.InstancedMesh(trunkG, flat(palm ? '#c9a27c' : '#a8846a', 0.9), n);
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 20; k++) {
        x = cx - 40 + r() * 80;
        z = -10 - r() * 40;
        if (i % 3 === 0) z = 8 + r() * 30;
        if (avoid.every((a) => Math.hypot(x - a.x, z - a.z) > 6)) break;
      }
      const h = palm ? 3.5 + r() * 2 : 2.2 + r() * 1.8, s = palm ? 1 + r() * 0.4 : 1.4 + r() * 1.2;
      m4.compose(V(x, h / 2, z), Q0, V(1, h, 1));
      trunks.setMatrixAt(i, m4);
      m4.compose(V(x, h + (palm ? 0.1 : s * 0.7), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), V(s, palm ? s : s * 1.1, s));
      crowns.setMatrixAt(i, m4);
      crowns.setColorAt(i, col.set(palm ? ['#5fae7a', '#6fbf8a', '#4f9a70'][i % 3] : ['#8fc47c', '#a8d690', '#7fb88f', '#b8dc96', '#9fd8c4'][i % 5]));
    }
    crowns.castShadow = trunks.castShadow = true;
    parent.add(crowns, trunks);
  };
  const fence = (parent: THREE.Object3D, x0: number, x1: number, z: number, color: string) => {
    for (let x = x0; x <= x1; x += 1.2) mesh(new THREE.BoxGeometry(0.14, 1.1, 0.08), flat(color, 0.7), parent, x, 0.55, z);
    for (const y of [0.35, 0.85]) mesh(new THREE.BoxGeometry(x1 - x0, 0.1, 0.06), flat(color, 0.7), parent, (x0 + x1) / 2, y, z);
  };

  // ================================================================ YARD: Otto's side, a sunny afternoon
  const yard = new THREE.Group();
  root.add(yard);
  const dirtP: THREE.Vector3[] = [];
  const NDIRT = 26;
  const dirt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), flat('#efc596', 0.95), NDIRT);
  dirt.frustumCulled = false;
  const shovel = new THREE.Group();
  {
    const g = new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2);
    planeUVsXZ(g, 0.12);
    mesh(g, grassMat(12, '#ffffff'), yard, 0, 0, 0, false).castShadow = false;
    house(yard, HOUSE, '#fbf3e4', PAL.coral, 0);
    fence(yard, -16, 12, -11, PAL.cream);
    trees(yard, 0, 46, false, [HOUSE, HOLE, V(0, 0, 4)]);
    // a path of stepping stones from the door to the hole
    for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 12), flat('#d9d2e2', 0.8), yard, lerp(HOUSE.x + 0.4, HOLE.x - 1.4, i / 5), 0.03, lerp(HOUSE.z + 2.6, HOLE.z - 0.4, i / 5));
    // flowers
    for (let i = 0; i < 30; i++) {
      const x = -12 + r() * 22, z = -10 + r() * 3;
      mesh(new THREE.SphereGeometry(0.1, 8, 6), flat([PAL.rose, PAL.butter, PAL.lilac][i % 3], 0.6), yard, x, 0.3, z, false);
      mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4), flat('#7fb870', 0.8), yard, x, 0.15, z, false);
    }
    // the sun
    const sunP = SUN_DIR.clone().multiplyScalar(220);
    mesh(new THREE.SphereGeometry(8, 24, 16), glowMat('#fff6c8', 1.6), yard, sunP.x, sunP.y, sunP.z, false).layers.set(1);
    halo('#ffe8a0', 80, yard, sunP, 0.8);
    // clouds: soft white puffs
    for (let i = 0; i < 9; i++) {
      const cg = new THREE.Group();
      cg.position.set(-80 + r() * 160, 26 + r() * 14, -60 - r() * 60);
      for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(2.4 + r() * 2, 12, 10), flat('#ffffff', 1.0), cg, k * 2.6 - 4, r() * 1.2, r(), false);
      cg.scale.y = 0.6;
      yard.add(cg);
    }
    // the shovel: a handle and a blade (the shots move it)
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), flat('#eac294', 0.7), shovel, 0, 0.46, 0);
    mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), flat('#eac294', 0.7), shovel, 0, 0.92, 0);
    const blade = mesh(new THREE.BoxGeometry(0.32, 0.4, 0.03), flat('#dfe8f4', 0.5, 0.0), shovel, 0, -0.18, 0);
    void blade;
    yard.add(shovel);
    yard.add(dirt);
    for (let i = 0; i < NDIRT; i++) dirtP.push(V((r() - 0.5) * 0.6, r(), (r() - 0.5) * 0.6));
  }
  const ySign = signpost(yard, 'TO MABEL', PAL.butter, 0);
  const yHole = holeAt(yard, HOLE);
  const pile = mesh(new THREE.SphereGeometry(1, 20, 12), flat('#e2b684', 0.95), yard, HOLE.x + 1.9, 0, HOLE.z - 0.9);
  pile.scale.set(1.1, 0.55, 0.9);

  // ================================================================ NIGHT: Mabel's side
  const night = new THREE.Group();
  root.add(night);
  let lampHalo: THREE.Mesh;
  {
    const g = new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2);
    planeUVsXZ(g, 0.12);
    mesh(g, grassMat(19, '#c8d8f0'), night, NIGHT.x, 0, NIGHT.z, false).castShadow = false;
    house(night, NHOUSE, '#c3b1e1', '#6f7fc8', 1.2);
    fence(night, NIGHT.x - 10, NIGHT.x + 16, -11, '#dcd4ee');
    trees(night, NIGHT.x, 30, true, [NHOUSE, NHOLE, V(NIGHT.x, 0, 4)]);
    holeAt(night, NHOLE);
    // a lamp post by the hole: a warm pool of light
    mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), flat('#5a5470', 0.5, 0.4), night, NHOLE.x - 2.2, 1.6, NHOLE.z - 1.2);
    mesh(new THREE.SphereGeometry(0.22, 12, 10), glowMat('#ffe2a0', 1.5), night, NHOLE.x - 2.2, 3.25, NHOLE.z - 1.2, false);
    lampHalo = halo('#ffd890', 3.2, night, V(NHOLE.x - 2.2, 3.25, NHOLE.z - 1.2), 0.9);
    const lamp = new THREE.PointLight('#ffd890', 18, 12, 1.6);
    lamp.position.set(NHOLE.x - 2.2, 3.1, NHOLE.z - 1.2);
    night.add(lamp);
    // the moon and fireflies
    const mp = MOON_DIR.clone().multiplyScalar(200).add(NIGHT);
    mesh(new THREE.SphereGeometry(9, 24, 16), glowMat('#fff4dc', 1.3), night, mp.x, mp.y, mp.z, false).layers.set(1);
    halo('#c8d8ff', 70, night, mp, 0.5);
    for (let i = 0; i < 24; i++) halo('#fff0a0', 0.1, night, V(NIGHT.x - 8 + r() * 18, 0.5 + r() * 2, -6 + r() * 8), 1.2);
  }

  const nSign = signpost(night, 'TO OTTO', PAL.mint, 0.15);

  // ================================================================ EARTH: the diagram in space
  const earth = new THREE.Group();
  earth.position.copy(EARTH);
  root.add(earth);
  let tunnelLine: THREE.Mesh, dot: THREE.Group, coreHalo: THREE.Mesh, coreGlow: THREE.Mesh;
  const garrows: THREE.Mesh[] = [];
  {
    const gt = globeTex();
    mesh(new THREE.SphereGeometry(ER, 64, 40, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.7, side: THREE.DoubleSide }), earth, 0, 0, 0);
    const lt = layersTex();
    mesh(new THREE.CircleGeometry(ER, 96), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.8, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0.45 }), earth, 0, 0, 0.0, false);
    // the inner core lit from within
    coreGlow = mesh(new THREE.CircleGeometry(ER * 0.19, 48), new THREE.MeshBasicMaterial({ color: '#f6dc8c', transparent: true, opacity: 0, fog: false }), earth, 0, 0, 0.01, false);
    coreHalo = halo('#ffd27a', ER * 0.75, earth, V(0, 0, 0.3), 0);
    // the tunnel: a dark slot from pole to pole (it grows down from the top)
    tunnelLine = mesh(new THREE.PlaneGeometry(0.22, 2 * ER), new THREE.MeshBasicMaterial({ color: '#2a1e28' }), earth, 0, 0, 0.03, false);
    // Otto as a dot: a mint disc with an ink ring and two eyes
    dot = new THREE.Group();
    earth.add(dot);
    dot.scale.setScalar(1.5);
    mesh(new THREE.CircleGeometry(0.26, 32), new THREE.MeshBasicMaterial({ color: PAL.ink }), dot, 0, 0, 0.05, false);
    mesh(new THREE.CircleGeometry(0.21, 32), new THREE.MeshBasicMaterial({ color: '#fbf3e4' }), dot, 0, 0, 0.06, false);
    for (const x of [-0.07, 0.07]) mesh(new THREE.CircleGeometry(0.035, 12), new THREE.MeshBasicMaterial({ color: PAL.ink }), dot, x, 0.03, 0.07, false);
    // the two houses: Otto's on top, Mabel's at the bottom (upside down to us)
    const tiny = (y: number, wall: string, roof: string, flip: boolean) => {
      const g = new THREE.Group();
      g.position.set(-0.5, y, 0.25);
      if (flip) g.rotation.z = Math.PI;
      g.scale.setScalar(0.16);
      earth.add(g);
      house(g, V(0, 0, 0), wall, roof, flip ? 1 : 0);
    };
    tiny(ER - 0.05, '#fbf3e4', PAL.coral, false);
    tiny(-ER + 0.05, '#c3b1e1', '#6f7fc8', true);
    // gravity: arrows pointing at the centre
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      const ar = mesh(new THREE.ConeGeometry(0.2, 0.55, 12), flat('#fbf3e4', 0.5), earth, 0, 0, 0.25, false);
      ar.rotation.z = a + Math.PI / 2;
      ar.userData.a = a;
      garrows.push(ar);
    }
    // a thin blue atmosphere behind the planet
    halo('#9fd0ff', ER * 2.9, earth, V(0, 0, -1), 0.35);
  }

  // ================================================================ BORE: the deepest hole ever dug, in a studio
  const bore = new THREE.Group();
  bore.position.copy(BORE);
  root.add(bore);
  let pipe: THREE.Mesh, bit: THREE.Mesh, bitHalo: THREE.Mesh, thermo: THREE.Mesh;
  const SLAB_H = 9;
  {
    // the studio: a peach floor and wall
    mesh(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), flat('#f6c9b0', 0.9), bore, 0, -SLAB_H - 0.01, 0, false).castShadow = false;
    const wt = canvasTexture(512, 512, (c) => {
      c.fillStyle = '#fbe0cc';
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = '#efc4a8';
      c.lineWidth = 6;
      for (let x = 0; x < 512; x += 64) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, 512);
        c.stroke();
      }
    }, [10, 4]);
    const wm = flat('#ffffff', 0.9);
    wm.map = wt;
    mesh(new THREE.PlaneGeometry(80, 40), wm, bore, 0, 0, -4, false).castShadow = false;
    // the slab: strata on the front, plain sides
    const st = strataTex();
    const side = flat('#9a7a62', 0.9);
    const front = new THREE.MeshStandardMaterial({ map: st, roughness: 0.9 });
    mesh(new THREE.BoxGeometry(8, SLAB_H, 1.6), [side, side, flat('#8fc47c', 0.9), side, front, side], bore, 0, -SLAB_H / 2, 0);
    mesh(new THREE.BoxGeometry(8.1, 0.25, 1.7), flat('#8fc47c', 0.9), bore, 0, 0.12, 0);
    // the drill tower: four legs to a crown, cross bars
    const legM = flat(PAL.coral, 0.6);
    for (const [dx, dz] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) {
      const leg = mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 6), legM, bore, dx / 2, 2.5, dz / 2);
      leg.rotation.z = -dx * 0.19;
      leg.rotation.x = dz * 0.19;
    }
    for (let k = 0; k < 4; k++) mesh(new THREE.BoxGeometry(1.7 - k * 0.32, 0.07, 0.07), legM, bore, 0, 0.6 + k * 1.1, 0.48 - k * 0.09);
    mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), flat(PAL.butter, 0.5), bore, 0, 4.85, 0);
    // the hole: a dark slot down the front face, the pipe and the bit (the shots grow them)
    pipe = mesh(new THREE.BoxGeometry(0.16, 1, 0.05), new THREE.MeshBasicMaterial({ color: '#2a1e28' }), bore, 0, -0.5, 0.82, false);
    bit = mesh(new THREE.ConeGeometry(0.16, 0.36, 12), new THREE.MeshStandardMaterial({ color: '#c8c0d0', emissive: '#ff7a3a', emissiveIntensity: 0, roughness: 0.4, metalness: 0.5 }), bore, 0, -1, 0.86, false);
    bit.rotation.x = Math.PI;
    bitHalo = halo('#ff9a5a', 2.2, bore, V(0, -1, 1.0), 0);
    // the thermometer on the wall at the right
    mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.4, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, transparent: true, opacity: 0.6 }), bore, 4.7, -4.2, 1.2, false);
    mesh(new THREE.SphereGeometry(0.42, 16, 12), flat('#ef5a4a', 0.4), bore, 4.7, -6.6, 1.2);
    thermo = mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 12), flat('#ef5a4a', 0.4), bore, 4.7, -6.0, 1.2, false);
    for (let k = 0; k < 8; k++) mesh(new THREE.BoxGeometry(0.28, 0.04, 0.02), flat(PAL.ink, 0.5), bore, 4.35, -6.0 + k * 0.5, 1.42, false);
  }

  // ================================================================ TUNNEL: inside, the walls slide past
  const tun = new THREE.Group();
  tun.position.copy(TUNNEL);
  root.add(tun);
  const rt = rockTex();
  const lt2 = lampTex();
  const wallM = new THREE.MeshStandardMaterial({ map: rt, emissiveMap: lt2, emissive: '#ffd890', emissiveIntensity: 0.4, roughness: 0.85, side: THREE.BackSide });
  mesh(new THREE.CylinderGeometry(TR, TR, 120, 48, 1, true), wallM, tun, 0, 0, 0, false).receiveShadow = false;
  const heatHalo = halo('#ff9a4a', 6, tun, V(0, -12, 0), 0);

  // ================================================================ labels
  const labels = new Map<string, THREE.Mesh>();
  const labels2 = new Map<string, THREE.Mesh>();
  for (const L of LABELS) {
    for (const map of [labels, labels2]) {
      const s = sign(L.length * 0.62 + 1.2, 1.4, 768, tag(L, PAL.cream, PAL.ink), root, V(0, 0, 0), 0, 0.3);
      s.userData.billboard = true;
      billboards.push(s);
      map.set(L, s);
    }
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
  const setLabel = (map: Map<string, THREE.Mesh>, o: { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; glow?: number } | null) => {
    for (const [L, s] of map) {
      const on = o && o.text === L ? clamp01(o.k) : 0;
      s.visible = on > 0.01;
      if (s.visible && o) {
        s.position.copy(o.pos);
        s.scale.setScalar((o.size ?? 1) * Math.max(0.01, easeOutBack(on)));
        const m = s.material as THREE.MeshStandardMaterial;
        m.color.setScalar(o.dim ?? 1);
        m.emissiveIntensity = o.glow ?? 0.3 * (o.dim ?? 1) ** 3;
      }
    }
  };

  const W: World = {
    yard: (o) => {
      const h = clamp01(o.hole);
      yHole.pit.scale.setScalar(Math.max(0.001, h));
      yHole.rim.scale.setScalar(Math.max(0.001, h));
      pile.scale.set(1.1 * (0.3 + 0.7 * h), 0.55 * (0.2 + 0.8 * h), 0.9 * (0.3 + 0.7 * h));
      ySign.visible = !!o.sign;
      if (o.sign) ySign.position.copy(o.sign);
      if (o.shovel) {
        shovel.position.copy(o.shovel.pos);
        shovel.rotation.set(0, o.shovel.ry ?? 0, o.shovel.rz, 'YXZ');
      } else if (o.dig === undefined) {
        // lying against the pile
        shovel.position.set(HOLE.x + 1.2, 0.5, HOLE.z - 0.3);
        shovel.rotation.set(0, 0.4, -1.0);
      } else {
        const ph = o.dig % 1;
        const sw = Math.sin(ph * Math.PI * 2);
        shovel.position.set(HOLE.x + 0.15 + 0.15 * sw, 0.55 + 0.25 * Math.max(0, sw), HOLE.z + 0.35);
        shovel.rotation.set(0.2, 0, 0.5 + 0.6 * sw);
      }
      const dk = clamp01(o.dirt);
      dirtP.forEach((p, i) => {
        const u = (o.t * 1.6 + p.y) % 1;
        const q = V(HOLE.x + 0.3 + u * 1.6 + p.x, 0.2 + 2.4 * u * (1 - u) * 2, HOLE.z - 0.3 * u + p.z);
        const s = dk > 0.01 && i / NDIRT < dk ? 1 : 0.001;
        m4.compose(q, Q0, V(s, s, s));
        dirt.setMatrixAt(i, m4);
      });
      dirt.instanceMatrix.needsUpdate = true;
    },
    night: (t, signAt, signGlow = 0.15) => {
      nSign.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.emissiveMap) m.emissiveIntensity = signGlow;
      });
      nSign.visible = !!signAt;
      if (signAt) nSign.position.copy(signAt);
      (lampHalo.material as THREE.MeshBasicMaterial).opacity = 0.85 + 0.15 * Math.sin(t * 7);
    },
    earth: (o) => {
      const k = clamp01(o.tunnel);
      tunnelLine.scale.y = Math.max(0.001, k);
      tunnelLine.position.y = ER * (1 - k);
      dot.visible = o.dot !== null;
      if (o.dot !== null) {
        dot.position.set(0, o.dot * ER, 0);
        dot.rotation.z = 0.25 * Math.sin(o.t * 5);
      }
      const ak = clamp01(o.arrows);
      garrows.forEach((ar, i) => {
        const a = ar.userData.a as number;
        const pulse = 0.5 + 0.5 * Math.sin(o.t * 5 - i * 0.6);
        const d = ER * (0.78 - 0.08 * pulse);
        ar.position.set(Math.cos(a) * d, Math.sin(a) * d, 0.25);
        ar.scale.setScalar(Math.max(0.001, ak) * (0.85 + 0.25 * pulse));
      });
      const ck = clamp01(o.core);
      (coreGlow.material as THREE.MeshBasicMaterial).opacity = ck * (0.75 + 0.25 * Math.sin(o.t * 6));
      (coreHalo.material as THREE.MeshBasicMaterial).color.set('#ffd27a').multiplyScalar(0.45 * ck * (0.8 + 0.2 * Math.sin(o.t * 6)));
    },
    bore: (o) => {
      const d = clamp01(o.depth) * (SLAB_H - 1.2);
      pipe.scale.y = Math.max(0.001, d);
      pipe.position.y = -d / 2;
      bit.position.y = -d - 0.15;
      bit.rotation.y = o.t * 8;
      const hk = clamp01(o.heat);
      (bit.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6 * hk;
      bitHalo.position.y = -d - 0.15;
      (bitHalo.material as THREE.MeshBasicMaterial).color.set('#ff9a5a').multiplyScalar(hk * (0.85 + 0.15 * Math.sin(o.t * 9)));
      const th = 0.6 + 3.2 * hk;
      thermo.scale.y = th;
      thermo.position.y = -6.4 + th / 2;
    },
    tunnel: (o) => {
      const len = 120 / 24; // one texture tile in metres
      rt.offset.y = lt2.offset.y = -(o.scroll / len) % 1;
      const hk = clamp01(o.heat);
      wallM.color.set('#ffffff').lerp(col.set('#ffb07a'), hk);
      wallM.emissive.set('#ffe6b0').lerp(col.set('#ff8a4a'), hk);
      (heatHalo.material as THREE.MeshBasicMaterial).color.set('#ff9a4a').multiplyScalar(hk * 0.6);
    },
    label: (o) => setLabel(labels, o),
    label2: (o) => setLabel(labels2, o),
    dome,
    face,
    reset: (t) => {
      W.yard({ hole: 1, dirt: 0, t });
      W.night(t);
      W.earth({ tunnel: 1, dot: null, arrows: 0, core: 0, t });
      W.bore({ depth: 0, heat: 0, t });
      W.tunnel({ scroll: 0, heat: 0, t });
      W.label(null);
      W.label2(null);
    },
  };
  W.reset(0);
  return W;
}

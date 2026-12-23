// The light-speed film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   NOW     a cliff over the sea at dawn: Mabel's open kitchen, a sapling, the launch pad and Otto's rocket
//   LATER   the same cliff fifty years on: vines on the kitchen, a giant tree, a city of domes across the water
//   SPACE   the movable things: the rocket in flight, streaks, the Earth, Vega with its ring of dust, a pulse of light,
//           an airliner, a star field that bunches up ahead (the real aberration formula)
//   ROAD    a diagram: the road from the Earth to Vega, which shrinks to a tenth
//   COCKPIT inside the rocket: a round window, a wall clock, the big red button, a mug of tea
//   CABIN   an airliner in 1971 with an atomic clock belted into a seat
//   LAB     two clocks side by side: the one that flew and the one that stayed at home
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, rng, smoothstep } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const PAL = {
  mint: '#9fd8c4', peach: '#f6b89a', butter: '#f5dc8a', lilac: '#c3b1e1', coral: '#ef7a6a', cream: '#fbf3e4',
  ink: '#2a2230', sky: '#8fd3ee', teal: '#5fb0b0', rose: '#f4a3b5',
};
/** the low sun over the sea at dawn (NOW), the evening light (LATER) */
export const SUN_DIR = new THREE.Vector3(-0.5, 0.5, 0.7).normalize();
export const EVE_DIR = new THREE.Vector3(0.45, 0.55, 0.7).normalize();
export const NOW = V(0, 0, 0);
export const LATER = V(900, 0, 0);
export const SPACE = V(2000, 0, 0);
export const ROAD = V(2400, 0, 0);
export const COCKPIT = V(2800, 0, 0);
export const CABIN = V(3300, 0, 0);
export const LAB = V(3400, 0, 0);
/** places on the cliff, from its centre */
export const KIT = V(-3.6, 0, -2.6); // the kitchen's deck
export const TREE = V(0.9, 0, -5.2);
export const PAD = V(5.4, 0, -3.2);
export const OVEN = V(1.35, 0.15, -1.05); // in the kitchen's own space
export const TABLE = V(-0.75, 0.15, 0.45);
/** the button in the cockpit */
export const BUTTON = V(0.5, 0.86, 0.12);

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
  o.renderOrder = 5;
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

// ---------------------------------------------------------------- painted textures
function groundTex(seed: number, base: string, flecks: string[], tufts: string[]) {
  const t = canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = flecks[i % flecks.length];
      c.beginPath();
      c.ellipse(r() * 1024, r() * 1024, 2 + r() * 7, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 260; i++) {
      const x = r() * 1024, y = r() * 1024;
      c.strokeStyle = tufts[i % tufts.length];
      c.lineWidth = 4;
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + k * 5, y - 10, x + k * 12, y - 18 - r() * 8);
        c.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function seaTex() {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(8);
    c.fillStyle = '#7cc8cc';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 420; i++) {
      const x = r() * 1024, y = r() * 1024, w = 20 + r() * 60;
      c.strokeStyle = ['#a8e0dc', '#63b2bc', '#d4f0ea', '#6fbcc4'][i % 4];
      c.lineWidth = 3 + r() * 3;
      c.beginPath();
      c.moveTo(x - w, y);
      c.quadraticCurveTo(x - w / 2, y - 8, x, y);
      c.quadraticCurveTo(x + w / 2, y + 8, x + w, y);
      c.stroke();
    }
  }, [40, 40]);
}
function globeTex() {
  return canvasTexture(2048, 1024, (c) => {
    const r = rng(29);
    c.fillStyle = '#74bfe6';
    c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 260; i++) {
      c.strokeStyle = i % 2 ? '#8fd0ee' : '#62aedb';
      c.lineWidth = 4;
      const x = r() * 2048, y = r() * 1024;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 24, y - 10, x + 48, y);
      c.stroke();
    }
    // rough continents, by hand (lon 0..2048, lat 0..1024): the Americas, Africa and Europe, Asia, Australia
    const lands: [number, number][][] = [
      [[230, 170], [420, 130], [600, 200], [560, 300], [480, 350], [450, 440], [400, 420], [340, 330], [250, 280]],
      [[480, 480], [600, 500], [680, 580], [620, 700], [560, 840], [520, 820], [510, 680], [450, 560]],
      [[960, 380], [1080, 360], [1200, 400], [1260, 500], [1180, 600], [1140, 740], [1070, 760], [1030, 600], [930, 510]],
      [[960, 320], [980, 210], [1120, 150], [1200, 220], [1140, 310], [1040, 330]],
      [[1220, 180], [1500, 120], [1780, 160], [1800, 260], [1680, 360], [1600, 480], [1520, 420], [1440, 500], [1360, 400], [1240, 330]],
      [[1660, 640], [1800, 620], [1860, 720], [1760, 780], [1660, 740]],
    ];
    lands.forEach((L, k) => {
      c.beginPath();
      L.forEach(([x, y], i) => {
        const [nx, ny] = L[(i + 1) % L.length];
        if (i === 0) c.moveTo((x + nx) / 2, (y + ny) / 2);
        else c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      });
      c.quadraticCurveTo(L[0][0], L[0][1], (L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2);
      c.closePath();
      c.fillStyle = k === 2 ? '#e9cf8e' : '#9ccf8c';
      c.fill();
      c.lineWidth = 9;
      c.strokeStyle = PAL.ink;
      c.stroke();
      c.save();
      c.clip();
      for (let i = 0; i < 60; i++) {
        c.fillStyle = i % 2 ? 'rgba(90,150,90,0.5)' : 'rgba(250,240,200,0.5)';
        const [x, y] = L[Math.floor(r() * L.length)];
        c.beginPath();
        c.ellipse(x + (r() - 0.5) * 200, y + (r() - 0.5) * 160, 8 + r() * 16, 6 + r() * 8, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    });
    c.fillStyle = '#fbf6f0';
    c.fillRect(0, 0, 2048, 64);
    c.fillRect(0, 950, 2048, 74);
    for (let i = 0; i < 26; i++) {
      const x = r() * 2048, y = 120 + r() * 780, w = 50 + r() * 90;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.ellipse(x + k * w * 0.4, y + Math.sin(k * 2) * 8, w * 0.36, 15, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}
function panelTex(base: string, line: string, dot: string, n = 4) {
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 1024);
    const s = 1024 / n;
    const r = rng(3);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        c.fillStyle = `rgba(255,255,255,${0.04 + 0.16 * r()})`;
        c.fillRect(i * s, j * s, s, s);
        c.strokeStyle = line;
        c.lineWidth = 6;
        roundRect(c, i * s + 8, j * s + 8, s - 16, s - 16, 22);
        c.stroke();
        c.fillStyle = dot;
        for (const [x, y] of [[28, 28], [s - 28, 28], [28, s - 28], [s - 28, s - 28]]) {
          c.beginPath();
          c.arc(i * s + x, j * s + y, 7, 0, Math.PI * 2);
          c.fill();
        }
      }
  });
}
function stripeTex(a: string, b: string, n: number) {
  return canvasTexture(1024, 256, (c) => {
    for (let i = 0; i < n; i++) {
      c.fillStyle = i % 2 ? a : b;
      c.fillRect((i * 1024) / n, 0, 1024 / n + 1, 256);
    }
  });
}
function dialTex() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fbf6ea';
    c.beginPath();
    c.arc(256, 256, 252, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PAL.ink;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
      c.lineWidth = big ? 12 : 4;
      c.beginPath();
      c.moveTo(256 + Math.cos(a) * 232, 256 + Math.sin(a) * 232);
      c.lineTo(256 + Math.cos(a) * (big ? 200 : 218), 256 + Math.sin(a) * (big ? 200 : 218));
      c.stroke();
    }
    for (const [s, x, y] of [['12', 256, 90], ['3', 424, 260], ['6', 256, 428], ['9', 90, 260]] as [string, number, number][]) text(c, s, x, y, 76, PAL.ink);
  });
}
/** Vega's light round its disc: bright at the edge, falling away softly, with faint tapering rays (the disc's radius is a
 *  quarter of the plane's half width) */
function coronaTex() {
  return canvasTexture(1024, 1024, (c) => {
    c.translate(512, 512);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 512);
    for (const [k, a] of [[0, 1], [0.245, 1], [0.262, 0.72], [0.29, 0.46], [0.36, 0.25], [0.48, 0.12], [0.68, 0.04], [1, 0]] as [number, number][]) g.addColorStop(k, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(-512, -512, 1024, 1024);
    c.filter = 'blur(7px)';
    for (let i = 0; i < 16; i++) {
      const len = i % 2 ? 330 : 480, w = i % 2 ? 0.05 : 0.075;
      const q = c.createRadialGradient(0, 0, 100, 0, 0, len);
      q.addColorStop(0, 'rgba(255,255,255,0.32)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = q;
      c.beginPath();
      const a = (i / 16) * Math.PI * 2 + 0.1;
      c.moveTo(Math.cos(a - w) * 120, Math.sin(a - w) * 120);
      c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      c.lineTo(Math.cos(a + w) * 120, Math.sin(a + w) * 120);
      c.fill();
    }
    c.filter = 'none';
  });
}
/** Vega's dust: soft concentric bands */
function dustTex() {
  return canvasTexture(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    const r = rng(44);
    for (let i = 0; i < 90; i++) {
      const rad = 168 + i * 0.75;
      c.strokeStyle = `rgba(${200 + 40 * r()},${180 + 40 * r()},255,${0.12 + 0.5 * r() * Math.sin((i / 90) * Math.PI)})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(256, 256, rad, 0, Math.PI * 2);
      c.stroke();
    }
  });
}

// ---------------------------------------------------------------- props
export interface Clock { g: THREE.Group; set: (sec: number) => void }
/** a round clock facing +z; set(seconds on its dial) */
function clock(parent: THREE.Object3D, p: THREE.Vector3, rad: number, rim: string): Clock {
  const g = new THREE.Group();
  g.position.copy(p);
  g.scale.setScalar(rad);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.22, 48).rotateX(Math.PI / 2), flat(rim, 0.5), g, 0, 0, -0.06);
  const dt = dialTex();
  mesh(new THREE.CircleGeometry(0.98, 48), new THREE.MeshStandardMaterial({ map: dt, color: '#d8d8d8', roughness: 1 }), g, 0, 0, 0.06, false);
  const hand = (len: number, w: number, color: string, z: number) => {
    const h = new THREE.Group();
    g.add(h);
    mesh(new THREE.BoxGeometry(w, len, 0.03), new THREE.MeshBasicMaterial({ color }), h, 0, len / 2 - 0.08, z, false);
    return h;
  };
  const hh = hand(0.52, 0.1, PAL.ink, 0.09), mh = hand(0.76, 0.07, PAL.ink, 0.12), sh = hand(0.86, 0.035, '#d8483a', 0.15);
  mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshBasicMaterial({ color: '#d8483a' }), g, 0, 0, 0.18, false);
  return {
    g,
    set: (s) => {
      sh.rotation.z = -(s / 60) * Math.PI * 2;
      mh.rotation.z = -(s / 3600) * Math.PI * 2;
      hh.rotation.z = -(s / 43200) * Math.PI * 2;
    },
  };
}
/** a roast chicken on a plate: golden, or black */
function roast(parent: THREE.Object3D, p: THREE.Vector3, burnt: boolean, k = 1) {
  const g = new THREE.Group();
  g.position.copy(p);
  g.scale.setScalar(k);
  parent.add(g);
  const m = flat(burnt ? '#6a585e' : '#eeb070', burnt ? 1 : 0.45);
  const bone = flat(burnt ? '#8d8490' : '#fff4e0', 0.6);
  mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.05, 28), flat('#dfeef4', 0.4), g, 0, 0.025, 0);
  mesh(new THREE.SphereGeometry(0.24, 20, 14), m, g, 0, 0.2, 0).scale.set(1.15, 0.8, 0.95);
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.SphereGeometry(0.11, 14, 10), m, g, s * 0.22, 0.2, 0.13);
    leg.scale.set(1.25, 0.9, 0.9);
    leg.rotation.z = s * 0.5;
    const b = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 8), bone, g, s * 0.36, 0.29, 0.15);
    b.rotation.z = -s * 0.9;
    mesh(new THREE.SphereGeometry(0.045, 10, 8), bone, g, s * 0.43, 0.34, 0.15);
  }
  if (!burnt) for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(0.05, 10, 8), flat(i % 2 ? '#8fc47c' : PAL.coral, 0.5), g, Math.cos(i * 1.05 + 0.3) * 0.33, 0.08, Math.sin(i * 1.05 + 0.3) * 0.3);
  return g;
}

export interface Ship { g: THREE.Group; set: (o: ShipPose | null) => void }
export interface ShipPose { pos: THREE.Vector3; dir?: THREE.Vector3; up?: THREE.Vector3; flame?: number; door?: number; nose?: number; scale?: number; t: number; old?: number }
export const SHIP_CANOPY = 3.05; // up the hull: the glass bubble's centre
/** Otto's rocket: nose along +y, the bubble canopy and the hatch on +z (up, when it flies lying down) */
function ship(parent: THREE.Object3D): Ship {
  const g = new THREE.Group();
  parent.add(g);
  const prof = [[0.52, 0], [0.7, 0.25], [0.9, 1.0], [0.95, 1.9], [0.86, 2.9], [0.66, 3.75]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.MeshStandardMaterial({ color: '#fbf3e4', roughness: 0.45 });
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(28), 40), body, g);
  const nose = [[0.67, 3.72], [0.5, 4.3], [0.24, 4.78], [0.0, 5.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const coral = flat(PAL.coral, 0.45);
  const tip = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(nose).getPoints(16), 40), coral, g);
  mesh(new THREE.TorusGeometry(0.68, 0.06, 10, 40).rotateX(Math.PI / 2), flat(PAL.butter, 0.4), g, 0, 3.72, 0);
  mesh(new THREE.CylinderGeometry(0.965, 0.955, 0.26, 40, 1, true), flat(PAL.mint, 0.5), g, 0, 2.12, 0);
  mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.4, 28), flat('#8d86a4', 0.4, 0.3), g, 0, -0.12, 0);
  // three fins (none across the hatch)
  const fs = new THREE.Shape();
  fs.moveTo(0.7, 1.25);
  fs.quadraticCurveTo(1.55, 0.8, 1.6, -0.45);
  fs.quadraticCurveTo(1.2, 0.0, 0.6, 0.15);
  const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.12, bevelEnabled: false });
  fg.translate(0, 0, -0.06);
  for (const a of [0, Math.PI, Math.PI / 2]) mesh(fg, coral, g).rotation.y = a;
  // the canopy: a rim, dark inside, a clear bubble
  const inside = mesh(new THREE.CircleGeometry(0.53, 36), new THREE.MeshBasicMaterial({ color: '#4a4468' }), g, 0, SHIP_CANOPY, 0.91, false);
  inside.rotation.x = -0.12;
  const rim = mesh(new THREE.TorusGeometry(0.55, 0.075, 12, 40), flat(PAL.butter, 0.4), g, 0, SHIP_CANOPY, 0.9);
  rim.rotation.x = -0.12;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 20), new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.16, depthWrite: false }));
  glass.position.set(0, SHIP_CANOPY, 1.22);
  glass.layers.set(1);
  g.add(glass);
  // the hatch: a dark doorway and a door hinged at its left edge
  mesh(new THREE.BoxGeometry(0.86, 1.42, 0.1), new THREE.MeshBasicMaterial({ color: '#8f7fb4' }), g, 0, 1.12, 0.95, false);
  const hinge = new THREE.Group();
  hinge.position.set(-0.45, 1.12, 1.03);
  g.add(hinge);
  mesh(new THREE.BoxGeometry(0.9, 1.46, 0.08), flat(PAL.mint, 0.5), hinge, 0.45, 0, 0);
  mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 24).rotateX(Math.PI / 2), flat(PAL.sky, 0.2), hinge, 0.45, 0.3, 0.05);
  mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), flat(PAL.butter, 0.4), hinge, 0.78, -0.1, 0.07);
  // the flame
  const fl = new THREE.Group();
  fl.position.y = -0.3;
  g.add(fl);
  const cone = (r1: number, h: number, c: string, k: number) => {
    const o = mesh(new THREE.ConeGeometry(r1, h, 24), glowMat(c, k), fl, 0, -h / 2, 0, false);
    o.rotation.x = Math.PI;
    return o;
  };
  cone(0.5, 2.4, '#ffb070', 1.7);
  const inner = cone(0.34, 1.7, '#fff0b8', 1.8);
  inner.position.z = 0.24; // in front of the outer cone for the camera
  halo('#ffb070', 3.6, fl, V(0, -0.6, 0), 0.5);
  const c0 = new THREE.Color('#fbf3e4'), c1 = new THREE.Color('#cfc4c0');
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  return {
    g,
    set: (o) => {
      g.visible = !!o;
      if (!o) return;
      g.position.copy(o.pos);
      Y.copy(o.dir ?? V(0, 1, 0)).normalize();
      Z.copy(o.up ?? V(0, 0, 1));
      X.crossVectors(Y, Z).normalize();
      Z.crossVectors(X, Y).normalize();
      g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      g.scale.setScalar(o.scale ?? 1);
      glass.visible = !!o.dir; // standing on its pad, seen from the hatch side, the bubble showed as a stray disc
      hinge.rotation.y = -1.95 * clamp01(o.door ?? 0);
      tip.position.y = 1.5 * (o.nose ?? 0);
      const f = clamp01(o.flame ?? 0);
      fl.visible = f > 0.01;
      fl.scale.set(0.8 + 0.2 * f, Math.max(0.01, f) * (0.9 + 0.16 * Math.sin(o.t * 61) + 0.08 * Math.sin(o.t * 97)), 0.8 + 0.2 * f);
      body.color.copy(c0).lerp(c1, o.old ?? 0);
    },
  };
}

/** a signpost: the words shrink to fit the board (the tunnel film's), an arrow to the right under them */
function signpost(parent: THREE.Object3D, label: string, small: string, bg: string) {
  const g = new THREE.Group();
  parent.add(g);
  mesh(new THREE.BoxGeometry(0.12, 2.0, 0.08), flat('#c99a70', 0.85), g, 0, 1.0, -0.12);
  mesh(new THREE.BoxGeometry(1.3, 0.72, 0.08), flat('#c99a70', 0.85), g, 0, 1.6, -0.045);
  sign(1.36, 0.78, 768, (c, W, H) => {
    roundRect(c, 10, 10, W - 20, H - 20, 40);
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 16;
    c.strokeStyle = PAL.ink;
    c.stroke();
    const fit = (s: string, y: number, max: number) => {
      let px = max;
      c.font = `900 ${px}px Inter`;
      px = Math.min(px, (px * W * 0.82) / c.measureText(s).width);
      text(c, s, W / 2, y, px, PAL.ink);
    };
    fit(small, H * 0.24, H * 0.2);
    fit(label, H * 0.5, H * 0.32);
    c.fillStyle = PAL.ink;
    c.fillRect(W * 0.3, H * 0.77, W * 0.32, 22);
    c.beginPath();
    c.moveTo(W * 0.61, H * 0.77 - 28);
    c.lineTo(W * 0.61, H * 0.77 + 50);
    c.lineTo(W * 0.71, H * 0.77 + 11);
    c.fill();
  }, g, V(0, 1.6, 0.02), 0, 0.12);
  return g;
}

/** soft cartoon puffs: steam, smoke, the launch cloud */
export interface PuffOpt { pos: THREE.Vector3; t: number; rise: number; size: number; color: string; alpha: number; n?: number; spread?: number; rate?: number; out?: number }
class Puffs {
  readonly ms: THREE.Mesh[] = [];
  constructor(parent: THREE.Object3D, n: number) {
    const g = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
      m.layers.set(1);
      m.layers.enable(3);
      m.visible = false;
      m.frustumCulled = false;
      parent.add(m);
      this.ms.push(m);
    }
  }
  set(o: PuffOpt | null) {
    this.ms.forEach((m, i) => {
      const n = Math.min(this.ms.length, o?.n ?? 8);
      m.visible = !!o && i < n && o.alpha > 0.01;
      if (!m.visible || !o) return;
      const u = (((o.t * (o.rate ?? 0.6) + i / n) % 1) + 1) % 1;
      const a = i * 2.4;
      const sp = (o.spread ?? 0.1) * (0.4 + u);
      const ou = (o.out ?? 0) * Math.sqrt(u);
      m.position.set(o.pos.x + Math.sin(u * 5 + a) * sp + Math.cos(a) * ou, o.pos.y + u * o.rise, o.pos.z + Math.cos(u * 4 + a) * sp * 0.6 + Math.sin(a) * ou);
      m.scale.setScalar(o.size * (0.35 + 0.9 * u) * (0.8 + 0.4 * ((i * 37) % 10) / 10));
      const mt = m.material as THREE.MeshBasicMaterial;
      mt.color.set(o.color);
      mt.opacity = o.alpha * Math.min(1, u * 6) * (1 - u) ** 0.8;
    });
  }
}

/** the stars as a pilot sees them: beta squeezes them towards -z (cos' = (cos + b) / (1 + b cos)) and turns them blue */
class StarField {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    const r = rng(101), N = 2600;
    const p = new Float32Array(N * 3), s = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const y = 2 * r() - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - y * y);
      p.set([q * Math.cos(a), y, q * Math.sin(a)], i * 3);
      s.set([r(), r()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uBeta: { value: 0 }, uPx: { value: 6 }, uBlue: { value: 0 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec2 aS; uniform float uBeta, uPx, uBlue, uTime; varying vec3 vC;
        void main() {
          vec3 d = normalize(position);
          float c = -d.z;
          float c2 = (c + uBeta) / (1.0 + uBeta * c);
          float k = sqrt(max(0.0, 1.0 - c2 * c2)) / max(1e-4, sqrt(max(0.0, 1.0 - c * c)));
          vec3 q = vec3(d.xy * k, -c2) * 300.0;
          vec3 warm = mix(vec3(1.0, 0.72, 0.5), vec3(1.0, 0.96, 0.86), aS.x);
          vC = mix(warm, vec3(0.36, 0.6, 1.0), uBlue) * (0.6 + 0.5 * aS.y) * (0.85 + 0.15 * sin(uTime * 5.0 + aS.x * 60.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
          gl_PointSize = uPx * (0.5 + 1.3 * aS.y * aS.y);
        }`,
      fragmentShader: /* glsl */ `varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.25, r) * 1.5, 1.0); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.layers.set(1);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
}

// ---------------------------------------------------------------- the world
export interface KitchenPose { door?: number; roast?: THREE.Vector3 | null; t: number }
export interface World {
  /** dawn: the oven door (0 shut .. 1 open), where the roast is (null: hidden), the rocket on or over its pad */
  now: (o: { door?: number; roast?: THREE.Vector3 | null; t: number }) => void;
  later: (o: { t: number; sign?: THREE.Vector3 | null }) => void;
  ship: Ship;
  /** streaks flying past along dir (0 off) */
  streaks: (o: { pos: THREE.Vector3; dir: THREE.Vector3; k: number; speed: number; t: number } | null) => void;
  earth: (o: { pos: THREE.Vector3; r: number; spin: number } | null) => void;
  vega: (o: { pos: THREE.Vector3; r: number; t: number; tilt?: number; glow?: number } | null) => void;
  /** a pulse of light (or the airliner) on a circle round centre: angle a, radius r; the trail behind it */
  orbit: (o: { centre: THREE.Vector3; r: number; a: number; trail: number; plane?: boolean; k?: number } | null) => void;
  /** a beam of light: from, to */
  beam: (o: { from: THREE.Vector3; to: THREE.Vector3; k: number } | null) => void;
  stars: (o: { beta: number; blue: number; k: number; t: number } | null) => void;
  /** the road diagram: its length as a share of the full one, the ship's place on it 0..1 */
  road: (o: { len: number; at: number; t: number }) => void;
  cockpit: (o: { press: number; clock: number; t: number }) => void;
  cabin: (o: { t: number }) => void;
  lab: (o: { t: number; k: number }) => void;
  heart: (o: { pos: THREE.Vector3; k: number; beat: number } | null) => void;
  puffs: (o: PuffOpt | null) => void;
  puffs2: (o: PuffOpt | null) => void;
  /** a label fixed to the frame: across the middle, ny -1..1 up the frame, w of the frame's width at most */
  label: (cam: THREE.PerspectiveCamera, o: { text: string; k: number; ny: number; w?: number; nx?: number; bright?: number } | null, slot?: number) => void;
  dome: SpaceSky;
  /** the puffs, which hide the ink lines behind them (core.veils) */
  veils: THREE.Mesh[];
  face: (cam: THREE.Camera) => void;
  starSize: (h: number) => void;
  reset: (t: number) => void;
}
export const LABELS = ['50 YEARS LATE', '7 TIMES A SECOND', 'LIGHT', 'VEGA', '25 LIGHT-YEARS', '2.5 LIGHT-YEARS', '99.5% OF LIGHT SPEED', '2.5 YEARS', '5 YEARS', '50 YEARS LATER', '1971', '59 BILLIONTHS OF A SECOND', 'FLEW', 'STAYED HOME'];

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);
  const m4 = new THREE.Matrix4();
  const Q0 = new THREE.Quaternion();
  const col = new THREE.Color();
  const spin: { o: THREE.Object3D; f: (t: number) => void }[] = []; // small life, all on the story's clock

  // ================================================================ the cliff, twice
  const seaT = seaTex();
  const cliff = (O: THREE.Vector3, later: boolean) => {
    const P = new THREE.Group();
    P.position.copy(O);
    root.add(P);
    const gt = later ? groundTex(12, '#bfe0c4', ['#a9d2b4', '#d6ecca', '#cdbcec', '#a4ceb0'], ['#6f9f86', '#8fbf9a', '#84b092']) : groundTex(7, '#f0cfa8', ['#e6bd94', '#f8e0c0', '#eac6a4', '#dcae88'], ['#9fc48c', '#b8d49a', '#86b47e']);
    // the clifftop: an uneven disc with a rocky side
    const sh = new THREE.Shape();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const q = 15 + 1.6 * Math.sin(a * 3 + 1) + 0.9 * Math.sin(a * 7);
      if (i === 0) sh.moveTo(Math.cos(a) * q, Math.sin(a) * q * 0.78);
      else sh.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.78);
    }
    const top = new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: false, curveSegments: 1 }).rotateX(Math.PI / 2);
    gt.repeat.set(0.16, 0.16);
    mesh(top, [new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }), flat(later ? '#a08fae' : '#d99a80', 0.95)], P);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: seaT, roughness: 0.35, color: later ? '#b9b4ea' : '#ffffff' }));
    sea.position.y = -8;
    P.add(sea);
    // islands, and sails (then) or a city of domes and towers (later)
    if (!later) {
      for (let i = 0; i < 7; i++) {
        const x = -90 + i * 30 + r() * 12, z = -95 - r() * 40;
        mesh(new THREE.ConeGeometry(9 + r() * 8, 8 + r() * 12, 7), flat(['#c9b2d6', '#d8b4c4', '#b7a8d4'][i % 3], 0.95), P, x, -6, z, false);
      }
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Group();
        b.position.set(-22 + i * 14, -7.8, -45 - i * 7);
        P.add(b);
        mesh(new THREE.BoxGeometry(3, 0.7, 1), flat(PAL.coral, 0.6), b, 0, 0.3, 0, false);
        const s = mesh(new THREE.ConeGeometry(1.4, 4, 3), flat(PAL.cream, 0.7), b, 0, 2.8, 0, false);
        s.scale.z = 0.15;
        spin.push({ o: b, f: (t) => { b.position.x = -22 + i * 14 + t * 0.35; b.rotation.z = 0.05 * Math.sin(t * 1.4 + i); } });
      }
    } else {
      const wt = canvasTexture(256, 512, (c) => {
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, 256, 512);
        const q = rng(6);
        for (let y = 14; y < 500; y += 34) for (let x = 12; x < 240; x += 30) {
          c.fillStyle = q() < 0.55 ? '#ffd98a' : '#8f86b8';
          c.fillRect(x, y, 16, 20);
        }
      });
      const wm = (c: string) => new THREE.MeshStandardMaterial({ map: wt, color: c, roughness: 0.6, emissive: '#ffcf80', emissiveMap: wt, emissiveIntensity: 0.12 });
      for (let i = 0; i < 26; i++) {
        const x = -62 + i * 5 + (r() - 0.5) * 3, z = -58 - r() * 34, h = 12 + r() * 26, w = 2 + r() * 2.2;
        const cc = [PAL.lilac, PAL.mint, PAL.peach, PAL.sky, PAL.rose][i % 5];
        mesh(new THREE.CylinderGeometry(w * 0.7, w, h, 14), wm(cc), P, x, -8 + h / 2, z, false);
        if (i % 3 === 0) mesh(new THREE.SphereGeometry(w * 1.7, 18, 12), flat(cc, 0.4), P, x, -8 + h, z, false).scale.y = 0.55;
        else mesh(new THREE.ConeGeometry(w * 0.72, 5, 14), flat(PAL.cream, 0.5), P, x, -8 + h + 2.4, z, false);
      }
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Group();
        P.add(b);
        mesh(new THREE.SphereGeometry(0.8, 16, 10), flat([PAL.coral, PAL.butter, PAL.mint][i % 3], 0.4), b, 0, 0, 0, false).scale.set(1.7, 0.7, 1);
        mesh(new THREE.SphereGeometry(0.55, 14, 10), flat(PAL.sky, 0.2), b, 0.2, 0.4, 0, false);
        halo('#ffe0a0', 2.2, b, V(-1.5, 0, 0), 0.5);
        const d = i % 2 ? 1 : -1;
        spin.push({ o: b, f: (t) => { b.position.set(((((i * 17 + t * 5 * d) % 80) + 80) % 80) - 40, 5 + i * 2.1 + 0.3 * Math.sin(t * 2 + i), -30 - i * 3); b.scale.x = d; } });
      }
    }
    // clouds
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      const x0 = -75 + i * 21, y0 = 24 + r() * 20;
      cg.position.set(x0, y0, -95 - r() * 30);
      for (let k = 0; k < 5; k++) mesh(new THREE.SphereGeometry(3 + r() * 2.6, 14, 10), flat(later ? '#e8dcf6' : '#fff2e8', 1), cg, k * 3.4 - 7, r() * 1.6, r(), false);
      cg.scale.y = 0.5;
      P.add(cg);
      spin.push({ o: cg, f: (t) => { cg.position.x = x0 + t * 0.4; } });
    }

    // ---- the kitchen: a deck, two walls, posts, a striped awning, an oven, a table
    const K = new THREE.Group();
    K.position.copy(KIT);
    P.add(K);
    const wood = flat(later ? '#b39a92' : '#d9a878', 0.85);
    mesh(new THREE.BoxGeometry(5.4, 0.15, 3.9), wood, K, 0, 0.075, 0);
    for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.03, 0.02, 3.9), flat('#8a6a5a', 0.9), K, -2.4 + i * 0.6, 0.155, 0, false);
    const tile = canvasTexture(512, 512, (c) => {
      c.fillStyle = later ? '#d9cfe0' : '#fbe3d0';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        c.fillStyle = (i + j) % 2 ? (later ? '#c9c0d6' : '#f7cfb8') : (later ? '#e2dae8' : '#fdeede');
        roundRect(c, i * 64 + 3, j * 64 + 3, 58, 58, 8);
        c.fill();
      }
    }, [3, 1.8]);
    const wallM = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.7 });
    mesh(new THREE.BoxGeometry(5.4, 3.0, 0.12), wallM, K, 0, 1.65, -1.85);
    mesh(new THREE.BoxGeometry(0.12, 3.0, 2.0), wallM, K, -2.65, 1.65, -0.9);
    for (const x of [-2.6, 2.6]) mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.1, 10), flat(PAL.cream, 0.6), K, x, 1.65, 1.85);
    const aw = new THREE.MeshStandardMaterial({ map: stripeTex(later ? '#d8a8a4' : PAL.coral, later ? '#e8e0e0' : PAL.cream, 14), roughness: 0.8, side: THREE.DoubleSide });
    const roof = mesh(new THREE.BoxGeometry(5.9, 0.1, 4.6), aw, K, 0, 3.42, 0.25);
    roof.rotation.x = 0.1;
    mesh(new THREE.BoxGeometry(5.9, 0.36, 0.06), aw, K, 0, 3.02, 2.52);
    sign(2.4, 0.66, 768, (c, W, H) => {
      roundRect(c, 8, 8, W - 16, H - 16, 46);
      c.fillStyle = later ? '#d9d2c0' : PAL.butter;
      c.fill();
      c.lineWidth = 14;
      c.strokeStyle = PAL.ink;
      c.stroke();
      text(c, "MABEL'S", W / 2, H * 0.54, H * 0.58, PAL.ink);
    }, K, V(0, 3.62, 2.6), 0, 0.1);
    // shelf with jars, a wall clock
    mesh(new THREE.BoxGeometry(1.9, 0.07, 0.3), wood, K, -1.2, 2.15, -1.63);
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 14), flat([PAL.mint, PAL.rose, PAL.butter, PAL.lilac, PAL.sky][i], 0.35), K, -1.95 + i * 0.38, 2.33, -1.63);
    const kc = clock(K, V(1.35, 2.5, -1.74), 0.3, PAL.mint);
    spin.push({ o: kc.g, f: (t) => kc.set(later ? 7 * 3600 + 300 + t : 5 * 3600 + t) });
    // the counter and the oven
    mesh(new THREE.BoxGeometry(2.6, 0.9, 0.7), flat(later ? '#a9c4bc' : PAL.mint, 0.6), K, -1.2, 0.6, -1.4);
    mesh(new THREE.BoxGeometry(2.7, 0.08, 0.76), flat(PAL.cream, 0.4), K, -1.2, 1.08, -1.4);
    mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.26, 20), flat('#8fb4d8', 0.35), K, -1.7, 1.25, -1.4);
    const ov = new THREE.Group();
    ov.position.copy(OVEN);
    K.add(ov);
    const ovM = flat(later ? '#d8d0d4' : PAL.cream, 0.4);
    mesh(new THREE.BoxGeometry(1.2, 0.2, 0.9), ovM, ov, 0, 0.1, 0);
    mesh(new THREE.BoxGeometry(1.2, 0.3, 0.9), ovM, ov, 0, 1.05, 0);
    for (const x of [-0.55, 0.55]) mesh(new THREE.BoxGeometry(0.1, 0.74, 0.9), ovM, ov, x, 0.55, 0);
    mesh(new THREE.BoxGeometry(1.0, 0.74, 0.06), flat('#6a5560', 0.9), ov, 0, 0.55, -0.4);
    mesh(new THREE.BoxGeometry(1.0, 0.03, 0.8), flat('#b8b0c0', 0.4), ov, 0, 0.42, 0);
    if (!later) mesh(new THREE.BoxGeometry(0.96, 0.05, 0.05), glowMat('#ff9a5a', 1.2), ov, 0, 0.86, -0.3, false);
    for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 14).rotateX(Math.PI / 2), flat(PAL.coral, 0.5), ov, -0.36 + i * 0.24, 1.08, 0.47);
    const dh = new THREE.Group(); // the oven's door, hinged at the bottom
    dh.position.set(0, 0.2, 0.46);
    ov.add(dh);
    mesh(new THREE.BoxGeometry(1.0, 0.72, 0.06), ovM, dh, 0, 0.36, 0);
    mesh(new THREE.BoxGeometry(0.66, 0.4, 0.02), new THREE.MeshStandardMaterial({ color: later ? '#5a4a58' : '#ffb070', roughness: 0.2, emissive: later ? '#000000' : '#ff8a4a', emissiveIntensity: 0.5 }), dh, 0, 0.36, 0.04, false);
    mesh(new THREE.BoxGeometry(0.7, 0.05, 0.07), flat(PAL.coral, 0.4), dh, 0, 0.64, 0.07);
    // the table with its cloth, two plates, a jug
    const tb = new THREE.Group();
    tb.position.copy(TABLE);
    K.add(tb);
    mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 36), flat(later ? '#d6cfe6' : PAL.cream, 0.7), tb, 0, 0.78, 0);
    mesh(new THREE.CylinderGeometry(0.79, 0.86, 0.22, 36, 1, true), new THREE.MeshStandardMaterial({ map: stripeTex(later ? '#cdb6d8' : PAL.rose, PAL.cream, 28), side: THREE.DoubleSide }), tb, 0, 0.67, 0);
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.76, 12), wood, tb, 0, 0.38, 0);
    mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 20), wood, tb, 0, 0.03, 0);
    for (const x of [-0.56, 0.56]) {
      mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 24), flat('#dfeef4', 0.35), tb, x, 0.83, 0.18);
      mesh(new THREE.BoxGeometry(0.02, 0.01, 0.24), flat('#b8b0c8', 0.3, 0.5), tb, x + (x < 0 ? -0.2 : 0.2) * 0.98, 0.825, 0.18, false);
    }
    mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 14), flat(PAL.sky, 0.3), tb, -0.2, 0.92, -0.42);
    for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.06, 10, 8), flat([PAL.coral, PAL.butter, PAL.rose][i], 0.6), tb, -0.27 + i * 0.07, 1.08 + (i % 2) * 0.05, -0.42);
    if (later) roast(tb, V(0, 0.82, 0.05), true, 0.95);
    // vines, later: beside the sign and under it, never across its letters
    if (later) {
      const vineAt = (x: number, dy: number, z: number) => (Math.abs(x) < 1.55 ? V(x, 2.93 + dy * 0.4, z) : V(x, 3.35 + dy, z));
      const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), 220);
      for (let i = 0; i < 220; i++) {
        const w = i % 3;
        const p = w === 0 ? V(-2.6 + (r() - 0.5) * 0.3, 0.2 + r() * 3.2, 1.85 + (r() - 0.5) * 0.3) : w === 1 ? vineAt(-2.9 + r() * r() * 5.6, (r() - 0.5) * 0.36, 2.5 + r() * 0.12) : V(2.6 + (r() - 0.5) * 0.26, 1.4 + r() * 2.0, 1.85 + (r() - 0.5) * 0.26);
        const s = 0.6 + r() * 0.9;
        m4.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)), V(s, s, s));
        leaf.setMatrixAt(i, m4);
        leaf.setColorAt(i, col.set(['#7fb88f', '#9fcf9a', '#6aa585', '#e0a8c8'][i % 4]));
      }
      K.add(leaf);
    }

    // ---- the tree: a sapling with a stake, or a giant
    const T = new THREE.Group();
    T.position.copy(TREE);
    P.add(T);
    if (!later) {
      mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.1, 8), flat('#b98a64', 0.9), T, 0, 0.55, 0);
      mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), flat(PAL.cream, 0.9), T, 0.16, 0.6, 0);
      mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.1, 18), flat('#b07a5a', 0.95), T, 0, 0.05, 0);
      for (const [x, y, s] of [[0, 1.2, 0.26], [-0.2, 1.0, 0.18], [0.2, 1.02, 0.17]]) mesh(new THREE.IcosahedronGeometry(s, 1), flat('#9fd08a', 0.8), T, x, y, 0);
    } else {
      const bark = canvasTexture(512, 1024, (c) => {
        const q = rng(15);
        c.fillStyle = '#a88474';
        c.fillRect(0, 0, 512, 1024);
        for (let i = 0; i < 120; i++) {
          c.strokeStyle = i % 2 ? '#8a6658' : '#c4a08c';
          c.lineWidth = 4 + q() * 5;
          let x = q() * 512, y = q() * 1024;
          c.beginPath();
          c.moveTo(x, y);
          for (let k = 0; k < 5; k++) { x += (q() - 0.5) * 24; y += 40 + q() * 30; c.lineTo(x, y); }
          c.stroke();
        }
      }, [2, 1]);
      const bm = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 });
      const tp = [[1.9, 0], [1.25, 0.8], [1.0, 2.5], [0.9, 5], [0.75, 8], [0.3, 11]].map(([x, y]) => new THREE.Vector2(x, y));
      mesh(new THREE.LatheGeometry(new THREE.SplineCurve(tp).getPoints(24), 18), bm, T);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9, b = mesh(new THREE.CylinderGeometry(0.16, 0.4, 4.4, 8), bm, T, Math.cos(a) * 1.6, 7.4 + (i % 3) * 0.8, Math.sin(a) * 1.6);
        b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      }
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4, q = 1.2 + 4.6 * Math.sqrt(r()), s = 1.3 + r() * 1.3;
        mesh(new THREE.IcosahedronGeometry(s, 1), new THREE.MeshStandardMaterial({ color: ['#7fbf9a', '#98cfa0', '#6fae90', '#b4dca8', '#e4b2cc'][i % 5], roughness: 0.85, flatShading: true }), T, Math.cos(a) * q, 9.6 + r() * 5.2 - q * 0.25, Math.sin(a) * q * 0.8);
      }
      // a rope swing
      for (const x of [-0.32, 0.32]) mesh(new THREE.CylinderGeometry(0.02, 0.02, 7.6, 6), flat('#e8d8c0', 0.9), T, -2.7 + x, 4.7, 1.6, false);
      mesh(new THREE.BoxGeometry(0.9, 0.07, 0.3), wood, T, -2.7, 0.9, 1.6);
    }
    // ---- the launch pad
    const D = new THREE.Group();
    D.position.copy(PAD);
    P.add(D);
    mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.24, 40), flat(later ? '#b9b0c4' : '#d8d0e0', 0.8), D, 0, 0.12, 0);
    mesh(new THREE.RingGeometry(1.75, 2.05, 48).rotateX(-Math.PI / 2), flat(PAL.coral, 0.7), D, 0, 0.255, 0, false);
    // steps up to the hatch
    for (const [h, z] of [[0.3, 2.15], [0.58, 1.78], [0.86, 1.35]]) mesh(new THREE.BoxGeometry(1.0, h, h > 0.8 ? 0.55 : 0.4), flat(later ? '#c4bacb' : PAL.butter, 0.7), D, 0, 0.24 + h / 2, z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      mesh(new THREE.SphereGeometry(0.09, 12, 8), glowMat(i % 2 ? '#ffd98a' : '#9fe8d0', 1.1), D, Math.cos(a) * 2.32, 0.3, Math.sin(a) * 2.32, false);
    }
    // grass tufts and flowers round the clifftop, swaying
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, q = 3 + r() * 10;
      const x = Math.cos(a) * q, z = Math.sin(a) * q * 0.72;
      if (Math.abs(x - KIT.x) < 3.3 && Math.abs(z - KIT.z) < 3) continue;
      if (Math.hypot(x - PAD.x, z - PAD.z) < 3 || (z > 0.4 && Math.abs(x) < 7)) continue;
      const b = new THREE.Group();
      b.position.set(x, 0, z);
      P.add(b);
      mesh(new THREE.ConeGeometry(0.03, 0.45, 5), flat('#86b47e', 0.9), b, 0, 0.22, 0, false);
      mesh(new THREE.ConeGeometry(0.03, 0.34, 5), flat('#9fc48c', 0.9), b, 0.09, 0.16, 0, false).rotation.z = -0.3;
      mesh(new THREE.SphereGeometry(0.09, 10, 8), flat([PAL.rose, PAL.butter, PAL.lilac, PAL.coral][i % 4], 0.6), b, 0, 0.47, 0, false);
      spin.push({ o: b, f: (t) => { b.rotation.z = 0.12 * Math.sin(t * 1.9 + x); } });
    }
    return { P, K, dh };
  };
  const A = cliff(NOW, false);
  const B = cliff(LATER, true);
  const dinner = roast(A.K, V(0, 0, 0), false, 0.88);
  const oneWay = signpost(B.P, 'THE FUTURE', 'ONE WAY', PAL.butter);
  const theShip = ship(root);

  // ================================================================ SPACE: the movable things
  const NS = 150;
  const stk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#dbe6ff').multiplyScalar(1.1), transparent: true, opacity: 0.8, fog: false }), NS);
  stk.frustumCulled = false;
  stk.layers.set(1);
  root.add(stk);
  const sp = Array.from({ length: NS }, () => ({ a: r() * Math.PI * 2, q: 3.4 + 12 * r(), z: r(), l: 2 + 6 * r() }));
  const globe = new THREE.Group();
  root.add(globe);
  const gTex = globeTex();
  const gm = mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.65, emissive: '#ffffff', emissiveMap: gTex, emissiveIntensity: 0.16 }), globe);
  halo('#9fd0ff', 2.9, globe, V(0, 0, 0), 0.32);
  const vega = new THREE.Group();
  root.add(vega);
  // a star, not a planet: a plain bright disc with no ink round it, a corona and rays
  const vMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.68, 0.84, 1.03), fog: false });
  const CORONA = coronaTex();
  const starBalls: THREE.Mesh[] = [];
  const star = (r: number, parent: THREE.Object3D) => {
    // on layer 1 it has no outline; as a veil (layer 3, its own material) it hides the outlines of what passes behind it
    const b = mesh(new THREE.SphereGeometry(r, 48, 32), vMat.clone(), parent, 0, 0, 0, false);
    b.layers.set(1);
    b.layers.enable(3);
    starBalls.push(b);
    const c = halo('#86b0ff', r * 8, parent, V(0, 0, 0), 1);
    (c.material as THREE.MeshBasicMaterial).map = CORONA;
    return c;
  };
  const vGlow = (star(1, vega) as THREE.Mesh).material as THREE.MeshBasicMaterial;
  const vGlow0 = vGlow.color.clone();
  const dust = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4), new THREE.MeshBasicMaterial({ map: dustTex(), transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  dust.layers.set(1);
  vega.add(dust);
  // the pulse of light and its trail; the airliner
  const NT = 60;
  const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0a8').multiplyScalar(1.15), fog: false }), NT);
  trail.frustumCulled = false;
  trail.layers.set(1);
  root.add(trail);
  const pulse = halo('#fff0b0', 1.5, root, V(0, 0, 0), 1);
  const jet = new THREE.Group();
  root.add(jet);
  {
    const w = flat(PAL.cream, 0.4), c = flat(PAL.coral, 0.5);
    const fz = mesh(new THREE.CapsuleGeometry(0.2, 1.5, 8, 20), w, jet);
    fz.rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.42, 0.05, 2.3), w, jet, 0.0, -0.05, 0);
    mesh(new THREE.BoxGeometry(0.24, 0.04, 0.8), w, jet, -0.82, 0.08, 0);
    mesh(new THREE.BoxGeometry(0.34, 0.46, 0.05), c, jet, -0.86, 0.3, 0);
    mesh(new THREE.BoxGeometry(1.6, 0.07, 0.41), c, jet, 0, 0.02, 0);
    for (const z of [-0.55, 0.55]) mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 14).rotateZ(Math.PI / 2), flat(PAL.lilac, 0.4), jet, 0.14, -0.16, z);
    mesh(new THREE.BoxGeometry(0.12, 0.1, 0.3), flat('#5a6a8a', 0.2), jet, 0.78, 0.1, 0);
  }
  const beam = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 14), glowMat('#fff0a8', 1.2), root, 0, 0, 0, false);
  beam.layers.set(1);
  const beamH = halo('#fff0b0', 2.0, root, V(0, 0, 0), 0.9);
  const stars = new StarField();
  root.add(stars.points);

  // ================================================================ ROAD: the Earth below, Vega above, a road between
  const road = new THREE.Group();
  road.position.copy(ROAD);
  root.add(road);
  const RL = 11, RE = 1.15, RV = 0.9; // the road's full length, the two balls' radii
  const deckT = canvasTexture(128, 1408, (c) => {
    c.fillStyle = '#9d8fcf';
    c.fillRect(0, 0, 128, 1408);
    c.fillStyle = PAL.cream;
    c.fillRect(0, 0, 9, 1408);
    c.fillRect(119, 0, 9, 1408);
    for (let i = 0; i < 25; i++) c.fillRect(56, i * 56.3 + 14, 16, 30);
  });
  const deck = mesh(new THREE.PlaneGeometry(0.95, RL), new THREE.MeshBasicMaterial({ map: deckT }), road, 0, 0, 0, false);
  const posts: THREE.Mesh[] = [];
  for (let i = 0; i <= 25; i++) posts.push(mesh(new THREE.BoxGeometry(i % 5 === 0 ? 0.36 : 0.2, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: i % 5 === 0 ? PAL.coral : PAL.butter }), road, 0.66, 0, 0.02, false));
  const rg = mesh(new THREE.SphereGeometry(RE, 48, 30), gm.material as THREE.Material, road, 0, 0, 0, false);
  const rv = new THREE.Group();
  road.add(rv);
  star(RV, rv);
  const ringD = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), dust.material);
  ringD.rotation.x = -1.2;
  ringD.layers.set(1);
  rv.add(ringD);

  // ================================================================ COCKPIT
  const cp = new THREE.Group();
  cp.position.copy(COCKPIT);
  root.add(cp);
  let btn: THREE.Mesh;
  let cpClock: Clock;
  const lamps: THREE.MeshBasicMaterial[] = [];
  {
    const wt = panelTex('#a9dccb', 'rgba(42,34,48,0.32)', 'rgba(42,34,48,0.5)', 5);
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    wt.repeat.set(0.22, 0.22);
    const s = new THREE.Shape();
    s.moveTo(-2.6, -0.2);
    s.lineTo(2.6, -0.2);
    s.lineTo(2.6, 4.6);
    s.lineTo(-2.6, 4.6);
    s.closePath();
    const h = new THREE.Path();
    h.absarc(0.12, 2.72, 0.82, 0, Math.PI * 2, true);
    s.holes.push(h);
    const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.6 });
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 40 }), wm, cp, 0, 0, -1.3);
    mesh(new THREE.TorusGeometry(0.86, 0.1, 14, 56), flat(PAL.butter, 0.4), cp, 0.12, 2.72, -1.15);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      mesh(new THREE.SphereGeometry(0.03, 8, 6), flat('#c89a50', 0.3), cp, 0.12 + Math.cos(a) * 0.86, 2.72 + Math.sin(a) * 0.86, -1.04, false);
    }
    mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), flat('#b7a6d4', 0.8), cp, 0, 0, 0, false);
    for (const x of [-1.9, 1.9]) mesh(new THREE.BoxGeometry(0.12, 5, 5), flat('#f6c9b0', 0.7), cp, x, 2.4, 0, false);
    // pipes, a gauge row and blinking lamps on the wall
    for (const [x, c] of [[-1.35, PAL.coral], [-1.2, PAL.butter]] as [number, string][]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 12), flat(c, 0.4), cp, x, 2.2, -1.08);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      lamps.push(m);
      mesh(new THREE.SphereGeometry(0.05, 12, 8), m, cp, 1.05 + (i % 2) * 0.2, 1.35 + Math.floor(i / 2) * 0.18, -1.12, false);
    }
    mesh(new THREE.BoxGeometry(0.62, 0.72, 0.08), flat(PAL.lilac, 0.6), cp, 1.15, 1.53, -1.17);
    cpClock = clock(cp, V(-0.78, 1.92, -1.08), 0.27, PAL.coral);
    // a pilot's chair behind him
    mesh(new THREE.BoxGeometry(0.95, 1.5, 0.2), flat(PAL.coral, 0.7), cp, -0.3, 0.8, -0.65);
    mesh(new THREE.BoxGeometry(0.95, 0.2, 0.7), flat(PAL.coral, 0.7), cp, -0.3, 0.5, -0.35);
    // the button's pedestal at his right hand, a shelf with the tea at his left
    mesh(new THREE.BoxGeometry(0.42, 0.78, 0.4), flat(PAL.lilac, 0.6), cp, BUTTON.x, 0.39, BUTTON.z);
    mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 28), flat(PAL.butter, 0.4), cp, BUTTON.x, 0.8, BUTTON.z);
    btn = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 28), new THREE.MeshStandardMaterial({ color: '#ef5a4a', roughness: 0.3, emissive: '#ef3a2a', emissiveIntensity: 0.25 }), cp, BUTTON.x, 0.86, BUTTON.z);
    mesh(new THREE.BoxGeometry(0.5, 0.06, 0.4), flat(PAL.butter, 0.6), cp, -1.0, 0.86, 0.1);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.86, 10), flat('#8d86a4', 0.4), cp, -1.0, 0.43, 0.1);
    mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.19, 24), flat(PAL.cream, 0.35), cp, -1.0, 0.985, 0.1);
    mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.01, 24), flat('#b06a3a', 0.2), cp, -1.0, 1.078, 0.1, false);
    mesh(new THREE.CylinderGeometry(0.101, 0.094, 0.05, 24), flat(PAL.coral, 0.35), cp, -1.0, 0.985, 0.1);
    mesh(new THREE.TorusGeometry(0.05, 0.016, 10, 20), flat(PAL.cream, 0.35), cp, -1.115, 0.985, 0.1);
  }

  // ================================================================ CABIN, 1971
  const cb = new THREE.Group();
  cb.position.copy(CABIN);
  root.add(cb);
  const mkAtomic = (parent: THREE.Object3D, p: THREE.Vector3, k: number) => {
    const g = new THREE.Group();
    g.position.copy(p);
    g.scale.setScalar(k);
    parent.add(g);
    mesh(new THREE.BoxGeometry(0.86, 1.0, 0.5), flat('#8fb4d8', 0.5), g, 0, 0.5, 0);
    mesh(new THREE.BoxGeometry(0.76, 0.24, 0.02), flat('#54607e', 0.5), g, 0, 0.14, 0.255, false);
    for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12).rotateX(Math.PI / 2), flat([PAL.coral, PAL.butter, PAL.mint, PAL.cream][i], 0.4), g, -0.27 + i * 0.18, 0.14, 0.27, false);
    for (const x of [-0.36, 0.36]) mesh(new THREE.BoxGeometry(0.05, 0.08, 0.3), flat('#54607e', 0.5), g, x, 1.03, 0);
    return { g, c: clock(g, V(0, 0.62, 0.26), 0.29, PAL.butter) };
  };
  let cabClock: Clock;
  {
    const wt = panelTex('#fbeedd', 'rgba(200,160,140,0.6)', 'rgba(200,160,140,0.8)', 3);
    mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.7 }), cb, 0, 2.0, -1.1, false);
    mesh(new THREE.BoxGeometry(9, 0.5, 0.05), flat(PAL.peach, 0.7), cb, 0, 0.75, -1.06, false);
    const sky = canvasTexture(256, 384, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 384);
      g.addColorStop(0, '#6fb6e6');
      g.addColorStop(1, '#d6eefa');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 384);
      c.fillStyle = '#ffffff';
      for (const [x, y, q] of [[60, 280, 44], [110, 300, 54], [180, 290, 40], [230, 320, 50]]) { c.beginPath(); c.arc(x, y, q, 0, Math.PI * 2); c.fill(); }
    });
    for (const x of [-1.8, -0.6, 0.6, 1.8]) {
      const w = mesh(new THREE.CircleGeometry(0.3, 36), new THREE.MeshBasicMaterial({ map: sky }), cb, x, 2.0, -1.07, false);
      w.scale.y = 1.35;
      const f = mesh(new THREE.TorusGeometry(0.32, 0.06, 10, 40), flat(PAL.cream, 0.4), cb, x, 2.0, -1.05);
      f.scale.y = 1.32;
    }
    mesh(new THREE.BoxGeometry(9, 0.3, 1.2), flat('#e8dcea', 0.6), cb, 0, 3.05, -0.6);
    mesh(new THREE.PlaneGeometry(9, 6).rotateX(-Math.PI / 2), flat('#c98a86', 0.95), cb, 0, 0, 0, false);
    for (const x of [-1.95, -0.62, 0.62, 1.95]) {
      const c = Math.abs(x) < 1 ? PAL.coral : PAL.butter;
      mesh(new THREE.BoxGeometry(1.08, 1.3, 0.24), flat(c, 0.8), cb, x, 1.05, -0.55);
      mesh(new THREE.BoxGeometry(0.62, 0.3, 0.26), flat(PAL.cream, 0.8), cb, x, 1.6, -0.52);
      mesh(new THREE.BoxGeometry(1.08, 0.63, 0.86), flat(c, 0.8), cb, x, 0.315, -0.1);
      for (const s of [-0.58, 0.58]) mesh(new THREE.BoxGeometry(0.12, 0.42, 0.8), flat('#a8788a', 0.7), cb, x + s, 0.72, -0.1);
    }
    const a = mkAtomic(cb, V(0.62, 0.64, -0.12), 0.95);
    cabClock = a.c;
    // the seat belt across the clock
    mesh(new THREE.BoxGeometry(1.1, 0.12, 0.04), flat(PAL.ink, 0.8), cb, 0.62, 0.79, 0.16);
    mesh(new THREE.BoxGeometry(0.2, 0.17, 0.05), flat('#d8d4e4', 0.3, 0.4), cb, 0.62, 0.79, 0.19);
  }

  // ================================================================ LAB: two clocks
  const lab = new THREE.Group();
  lab.position.copy(LAB);
  root.add(lab);
  let labA: Clock, labB: Clock;
  {
    const wt = panelTex('#cfc0ea', 'rgba(120,96,170,0.35)', 'rgba(120,96,170,0.4)', 4);
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    wt.repeat.set(3, 2);
    mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.8 }), lab, 0, 3, -1.6, false);
    mesh(new THREE.PlaneGeometry(14, 8).rotateX(-Math.PI / 2), flat('#a99ad0', 0.9), lab, 0, 0, 0, false);
    for (const x of [-0.72, 0.72]) {
      mesh(new THREE.CylinderGeometry(0.5, 0.56, 1.3, 28), flat(PAL.cream, 0.6), lab, x, 0.65, -0.4);
      mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 28), flat(x < 0 ? PAL.coral : PAL.mint, 0.5), lab, x, 1.33, -0.4);
    }
    labA = mkAtomic(lab, V(-0.72, 1.37, -0.4), 1.12).c;
    labB = mkAtomic(lab, V(0.72, 1.37, -0.4), 1.12).c;
  }

  // ---- the heart
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.5);
  hs.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.32);
  hs.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
  const heart = mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }), new THREE.MeshStandardMaterial({ color: '#f0566a', roughness: 0.35, emissive: '#f0566a', emissiveIntensity: 0.35 }), root, 0, 0, 0, false);
  const pA = new Puffs(root, 16), pB = new Puffs(root, 26);

  // ================================================================ labels (fixed to the frame, so none is ever cut)
  const slots: Map<string, THREE.Mesh>[] = [new Map(), new Map(), new Map()];
  for (const L of LABELS)
    for (const map of slots) {
      const s = sign(L.length * 0.62 + 1.2, 1.4, L.length > 16 ? 1536 : 768, tag(L, PAL.cream, PAL.ink), root, V(0, 0, 0), 0, 0);
      const old = s.material as THREE.MeshStandardMaterial;
      s.material = new THREE.MeshBasicMaterial({ map: old.map, transparent: true, alphaTest: 0.5, fog: false });
      s.renderOrder = 20;
      map.set(L, s);
    }

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), q4 = new THREE.Quaternion();
  const hide = (o: THREE.Object3D, on: boolean) => { o.visible = on; };
  /** a point on the tilted circle round centre */
  const orb = (c: THREE.Vector3, rad: number, a: number) => V(c.x + Math.cos(a) * rad, c.y + Math.sin(a) * rad * 0.34 + Math.cos(a) * rad * 0.22, c.z - Math.sin(a) * rad * 0.94);
  const W: World = {
    now: (o) => {
      A.dh.rotation.x = 1.45 * clamp01(o.door ?? 0);
      dinner.visible = !!o.roast;
      if (o.roast) dinner.position.copy(o.roast);
    },
    later: (o) => {
      B.dh.rotation.x = 0.15;
      hide(oneWay, !!o.sign);
      if (o.sign) oneWay.position.copy(o.sign).sub(LATER);
    },
    ship: theShip,
    streaks: (o) => {
      hide(stk, !!o && o.k > 0.01);
      if (!o || o.k <= 0.01) return;
      Y.copy(o.dir).normalize();
      q4.setFromUnitVectors(V(0, 1, 0), Y);
      sp.forEach((s, i) => {
        const L = 70;
        const z = (((s.z * L - o.t * o.speed) % L) + L) % L - L / 2;
        const p = V(Math.cos(s.a) * s.q, z, Math.sin(s.a) * s.q).applyQuaternion(q4).add(o.pos);
        m4.compose(p, q4, V(1, s.l * o.k, 1));
        stk.setMatrixAt(i, m4);
      });
      stk.instanceMatrix.needsUpdate = true;
    },
    earth: (o) => {
      hide(globe, !!o);
      if (!o) return;
      globe.position.copy(o.pos);
      globe.scale.setScalar(o.r);
      gm.rotation.set(0.25, o.spin, 0);
    },
    vega: (o) => {
      hide(vega, !!o);
      if (!o) return;
      vega.position.copy(o.pos);
      vGlow.color.copy(vGlow0).multiplyScalar(o.glow ?? 1);
      vega.scale.setScalar(o.r * (1 + 0.012 * Math.sin(o.t * 6)));
      dust.rotation.set(-(o.tilt ?? 1.2), 0.18, o.t * 0.1);
    },
    orbit: (o) => {
      const on = !!o;
      hide(trail, on);
      hide(pulse, on && !o?.plane);
      hide(jet, on && !!o?.plane);
      if (!o) return;
      const n = NT;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const p = orb(o.centre, o.r, o.a - u * o.trail);
        const s = (o.plane ? 0.035 : 0.11) * (1 - u * 0.85) * (o.k ?? 1);
        m4.compose(p, Q0, V(s, s, s));
        trail.setMatrixAt(i, m4);
      }
      trail.instanceMatrix.needsUpdate = true;
      const h = orb(o.centre, o.r, o.a);
      pulse.position.copy(h);
      jet.position.copy(h);
      X.copy(orb(o.centre, o.r, o.a + 0.02)).sub(h).normalize();
      Y.copy(h).sub(o.centre).normalize();
      Z.crossVectors(X, Y).normalize();
      Y.crossVectors(Z, X);
      jet.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
      jet.scale.setScalar(0.85);
    },
    beam: (o) => {
      hide(beam, !!o && o.k > 0.01);
      hide(beamH, beam.visible);
      if (!o || !beam.visible) return;
      Y.copy(o.to).sub(o.from);
      const l = Y.length();
      beam.quaternion.setFromUnitVectors(V(0, 1, 0), Y.normalize());
      beam.position.copy(o.from).lerp(o.to, 0.5);
      beam.scale.set(o.k, l, o.k);
      beamH.position.copy(o.to);
    },
    stars: (o) => {
      hide(stars.points, !!o);
      if (!o) return;
      const u = stars.mat.uniforms;
      u.uBeta.value = o.beta;
      u.uBlue.value = o.blue;
      u.uTime.value = o.t;
    },
    road: (o) => {
      const L = RL * o.len, y0 = -5.2;
      deck.scale.y = o.len;
      deck.position.y = y0 + L / 2;
      rg.position.set(0, y0 - RE * 0.96, 0.1);
      rg.rotation.set(0.5, 1.2 + o.t * 0.2, 0);
      rv.position.set(0, y0 + L + RV * 0.96, 0.1);
      posts.forEach((p, i) => { p.position.y = y0 + (L * i) / 25; p.visible = i % 5 === 0 || o.len > 0.6; p.scale.y = 0.4 + 0.6 * o.len; });
    },
    cockpit: (o) => {
      btn.position.y = 0.875 - 0.055 * clamp01(o.press);
      cpClock.set(o.clock);
      lamps.forEach((m, i) => m.color.set(['#ffd98a', '#9fe8d0', '#f59a8a'][i % 3]).multiplyScalar(Math.sin(o.t * (3 + i) + i * 2) > 0 ? 1.1 : 0.45));
    },
    cabin: (o) => cabClock.set(10 * 3600 + 8 * 60 + o.t),
    lab: (o) => {
      labA.set(10 * 3600 + 8 * 60 + o.t - 1.6 * o.k);
      labB.set(10 * 3600 + 8 * 60 + o.t);
    },
    heart: (o) => {
      hide(heart, !!o && o.k > 0.01);
      if (!o) return;
      heart.position.copy(o.pos);
      heart.scale.setScalar(Math.max(0.01, o.k) * (1 + 0.28 * o.beat));
    },
    puffs: (o) => pA.set(o),
    puffs2: (o) => pB.set(o),
    label: (cam, o, slot = 0) => {
      for (const [L, s] of slots[slot]) {
        const on = o && o.text === L ? clamp01(o.k) : 0;
        s.visible = on > 0.01;
        if (!s.visible || !o) continue;
        const d = 1.1, h = 2 * d * Math.tan((cam.fov * Math.PI) / 360), w = h * cam.aspect;
        const size = Math.min(((o.w ?? 0.8) * w) / (L.length * 0.62 + 1.2), (0.062 * h) / 1.4);
        s.quaternion.copy(cam.quaternion);
        s.position.set(((o.nx ?? 0) * w) / 2, (o.ny * h) / 2, -d).applyQuaternion(cam.quaternion).add(cam.position);
        s.scale.setScalar(size * Math.max(0.01, easeOutBack(on)));
        (s.material as THREE.MeshBasicMaterial).color.setScalar(o.bright ?? 1);
      }
    },
    dome,
    veils: [...pA.ms, ...pB.ms, ...starBalls],
    starSize: (h) => { stars.mat.uniforms.uPx.value = h * 0.0052; },
    face: (cam) => {
      root.traverse((b) => {
        if (!b.userData.billboard || !b.visible) return;
        const parentQ = new THREE.Quaternion();
        b.parent?.getWorldQuaternion(parentQ);
        b.quaternion.copy(parentQ.invert().multiply(cam.quaternion));
      });
      dome.mesh.position.copy(cam.position);
      stars.points.position.copy(cam.position);
    },
    reset: (t) => {
      for (const s of spin) s.f(t);
      seaT.offset.set(t * 0.012, t * 0.02);
      W.now({ t });
      W.later({ t });
      theShip.set(null);
      W.streaks(null);
      W.earth(null);
      W.vega(null);
      W.orbit(null);
      W.beam(null);
      W.stars(null);
      W.road({ len: 1, at: 0, t });
      W.cockpit({ press: 0, clock: 3 * 3600 + t, t });
      W.cabin({ t });
      W.lab({ t, k: 0 });
      W.heart(null);
      W.puffs(null);
      W.puffs2(null);
      for (const m of slots) for (const s of m.values()) s.visible = false;
    },
  };
  W.reset(0);
  return W;
}

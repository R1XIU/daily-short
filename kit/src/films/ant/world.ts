// The ant film's world (an original story and cast: PILES.md). Everything is built once; the shots move things and
// turn them on and off with time. The places, far apart:
//   YARD    the garden at our size: the lawn, the picnic table, Mabel's shed, the fence
//   MICRO   the same garden at Otto's size (1 unit = 3.2 mm): soil, grass blades like trees, a crumb, an ant,
//           the picnic table's leg and its top 231 units up, a ruler, raindrops, a clover leaf
//   TOWER   a skyscraper at a cartoon scale (Otto drawn 10 times too big to see): the roof's edge, the windows, the street
import * as THREE from 'three';
import { canvasTexture, paint } from '../../engine/paint';
import { clamp01, easeInOutCubic, lerp, rng } from '../../engine/util';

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
export const YARD = V(0, 0, 0);
export const MICRO = V(3000, 0, 0);
export const TOWER = V(0, 0, 3000);
/** the tower's roof edge height and the micro table's top */
export const ROOF_Y = 64;
export const TABLE_Y = 231;
/** the micro table's edge: Otto stands on it facing +x, the grass far below */
export const EDGE = MICRO.clone().add(V(-30, TABLE_Y, -8));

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

/** A tileable normal map of small waves (sum of sines with whole numbers of waves across the tile). */
function shaftTex() {
  return canvasTexture(64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 256);
    const h = c.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,1)');
    h.addColorStop(0.5, 'rgba(0,0,0,0)');
    h.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = h;
    c.fillRect(0, 0, 64, 256);
  });
}
/** A light's beam in the water: a cone, apex at the lamp, bright along its middle as seen and soft at its edges, fading
 * with distance from the lamp, and fading out near the camera (inside a beam it would cover the frame). Additive. */
function beamMat(color: string, length: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uLen: { value: length }, uSlope: { value: 0.21 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uLen; uniform float uSlope;
      varying float vAlong; varying vec3 vN; varying vec3 vV; varying float vDist; varying float vOut;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // is the camera inside the cone? (the same for every vertex) 0 deep inside .. 1 outside
        vec3 apex = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 axis = normalize(mat3(modelMatrix) * vec3(0.0, -1.0, 0.0));
        vec3 rel = cameraPosition - apex;
        float al = dot(rel, axis);
        float rad = length(rel - al * axis);
        vOut = al <= 0.0 ? 1.0 : smoothstep(0.7, 1.6, rad / max(al * uSlope, 1e-3));
        vAlong = clamp(-position.y / uLen, 0.0, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = cameraPosition - wp.xyz;
        vDist = length(vV);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity;
      varying float vAlong; varying vec3 vN; varying vec3 vV; varying float vDist; varying float vOut;
      void main() {
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float a = pow(facing, 2.0) * pow(1.0 - vAlong, 1.6) * smoothstep(0.8, 3.5, vDist) * (0.12 + 0.88 * vOut) * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
  });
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
function dashMat(color: string, n: number, speed: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(0.95) }, uTime: { value: 0 }, uN: { value: n }, uSpeed: { value: speed }, uOpacity: { value: 1 }, uGrow: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    // fade near the camera: a path passing the lens is a huge white bar
    vertexShader: /* glsl */ `varying vec2 vUv; varying float vNear; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNear = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime; uniform float uN; uniform float uSpeed; uniform float uOpacity; uniform float uGrow;
      varying vec2 vUv; varying float vNear;
      void main() {
        if (vUv.x > uGrow) discard;
        float near = smoothstep(4.0, 28.0, vNear);
        float d = fract(vUv.x * uN - uTime * uSpeed);
        float dash = smoothstep(0.0, 0.08, d) * smoothstep(0.62, 0.52, d);
        float ends = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
        float tip = 1.0 + 1.5 * smoothstep(uGrow - 0.05, uGrow, vUv.x) * step(uGrow, 0.999);
        gl_FragColor = vec4(uColor * dash * ends * uOpacity * tip * near, 1.0);
      }`,
  });
}
function dashTube(parent: THREE.Object3D, pts: THREE.Vector3[], rad: number, color: string, n: number, speed: number) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const m = dashMat(color, n, speed);
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, rad, 8, false), m);
  o.layers.set(1);
  o.frustumCulled = false;
  parent.add(o);
  return { o, m, curve };
}


// ---------------------------------------------------------------- textures
/** soil at Otto's size: a warm brown with grains, each grain inked */
function soilTex(seed: number) {
  return canvasTexture(1024, 1024, (c) => {
    const r = rng(seed);
    c.fillStyle = '#b58a62';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) {
      const x = r() * 1024, y = r() * 1024, s = 4 + r() * 22;
      c.fillStyle = ['#a07450', '#c79a70', '#8f6648', '#d4ae84'][Math.floor(r() * 4)];
      c.beginPath();
      c.ellipse(x, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      c.fill();
      if (s > 12) {
        c.lineWidth = 2.5;
        c.strokeStyle = 'rgba(60,36,30,0.55)';
        c.stroke();
      }
    }
  }, [1, 1]);
}
/** the tower's glass: pale sky-blue panes with a sheen, mullions every pane, a slab line each floor */
function glassTex() {
  return canvasTexture(512, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#bfe4f2');
    g.addColorStop(0.5, '#8ec6e0');
    g.addColorStop(1, '#b8d8f0');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 1024);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.moveTo(60, 0); c.lineTo(180, 0); c.lineTo(20, 1024); c.lineTo(-100, 1024);
    c.fill();
    // round 3 (cuts): v3's harder grade made the cream frames and ink lines sweeping past in the falls count as 16 cuts;
    // the frames are now a pale blue just off the glass, the lines a soft blue-grey, so the fall reads as glass, not flicker
    c.fillStyle = '#d4ecf6';
    c.fillRect(0, 0, 512, 70); // the floor's slab
    c.fillRect(0, 0, 26, 1024);
    c.fillRect(486, 0, 26, 1024);
    c.strokeStyle = '#7fa8c8';
    c.lineWidth = 5;
    c.strokeRect(0, 0, 512, 1024);
    c.beginPath();
    c.moveTo(0, 70); c.lineTo(512, 70);
    c.moveTo(26, 70); c.lineTo(26, 1024);
    c.moveTo(486, 70); c.lineTo(486, 1024);
    c.stroke();
  }, [1, 1]);
}
/** a ruler: butter plastic, millimetre ticks, every 5 and 10 longer, the numbers in cm */
function rulerTex() {
  return canvasTexture(512, 2048, (c) => {
    c.fillStyle = PAL.butter;
    c.fillRect(0, 0, 512, 2048);
    c.strokeStyle = PAL.ink;
    c.fillStyle = PAL.ink;
    const mm = 2048 / 20; // 20 mm up the texture
    for (let i = 0; i <= 20; i++) {
      const y = 2048 - i * mm;
      const len = i % 10 === 0 ? 300 : i % 5 === 0 ? 210 : 130;
      c.lineWidth = i % 5 === 0 ? 12 : 8;
      c.beginPath();
      c.moveTo(0, y); c.lineTo(len, y);
      c.stroke();
      if (i % 10 === 0 && i > 0) text(c, `${i / 10}`, 400, y + 10, 140, PAL.ink);
    }
    c.lineWidth = 14;
    c.strokeRect(0, 0, 512, 2048);
  }, [1, 1]);
}
/** bread: crumb inside, a darker crust */
function crumbMat() {
  const tex = canvasTexture(512, 512, (c) => {
    const r = rng(91);
    c.fillStyle = '#f1cf8e';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(190,130,70,0.55)' : 'rgba(255,240,200,0.6)';
      c.beginPath();
      c.arc(r() * 512, r() * 512, 3 + r() * 12, 0, Math.PI * 2);
      c.fill();
    }
  }, [2, 2]);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
}

// ---------------------------------------------------------------- water: a drop, the bubble round Otto
/** clear water: a pale sea-blue body you see through, a bright rim, a white highlight; drawn after the solid things */
function waterMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `uniform float uTime; uniform float uOpacity; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(vV);
        float f = pow(1.0 - abs(dot(n, v)), 2.2);
        vec3 l = normalize(vec3(-0.4, 0.8, 0.5));
        float spec = pow(max(dot(reflect(-l, n), v), 0.0), 60.0);
        float spec2 = pow(max(dot(reflect(-normalize(vec3(0.6, 0.2, 0.4)), n), v), 0.0), 20.0) * 0.35;
        float rim = smoothstep(0.82, 0.97, 1.0 - abs(dot(n, v)));
        vec3 c = mix(vec3(0.62, 0.86, 0.95), vec3(0.85, 0.96, 1.0), f);
        float a = 0.16 + 0.55 * f + rim * 0.35;
        c = mix(c, vec3(0.16, 0.13, 0.19), rim * 0.85); // the ink line round the drop
        c += vec3(1.0) * (spec * 1.6 + spec2);
        a = max(a, spec);
        gl_FragColor = vec4(c, a * uOpacity);
      }`,
  });
}

// ---------------------------------------------------------------- the ant (ours: a plum ant with butter eyes)
function buildAnt(root: THREE.Object3D) {
  const g = new THREE.Group();
  root.add(g);
  const body = new THREE.MeshStandardMaterial({ color: '#8a5478', roughness: 0.32, metalness: 0.05 });
  const leg = new THREE.MeshStandardMaterial({ color: '#5a3450', roughness: 0.5 });
  // along +z: head at the front
  const head = mesh(new THREE.SphereGeometry(0.3, 24, 16), body, g, 0, 0.5, 0.72);
  head.scale.set(1, 0.9, 1.1);
  mesh(new THREE.SphereGeometry(0.24, 20, 14), body, g, 0, 0.5, 0.25).scale.set(0.9, 0.85, 1.5);
  mesh(new THREE.SphereGeometry(0.1, 12, 8), body, g, 0, 0.48, -0.08);
  const abd = mesh(new THREE.SphereGeometry(0.42, 24, 16), body, g, 0, 0.58, -0.55);
  abd.scale.set(0.9, 0.85, 1.25);
  const eyeM = new THREE.MeshStandardMaterial({ color: PAL.butter, roughness: 0.3, emissive: PAL.butter, emissiveIntensity: 0.15 });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.075, 12, 8), eyeM, g, s * 0.2, 0.6, 0.9, false);
  // antennae: bent tubes
  const ants: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(s * 0.1, 0.72, 0.85), V(s * 0.25, 1.05, 1.0), V(s * 0.38, 1.0, 1.35)]);
    ants.push(mesh(new THREE.TubeGeometry(c, 16, 0.025, 6), leg, g, 0, 0, 0, false));
  }
  // six legs, two segments each, swinging with the walk
  const legs: { hip: THREE.Group; side: number; ph: number }[] = [];
  [0.42, 0.25, 0.08].forEach((z, i) => {
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.15, 0.48, z);
      g.add(hip);
      const up = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 6), leg, hip, s * 0.18, 0.12, 0, false);
      up.rotation.z = s * -1.0;
      const low = mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.6, 6), leg, hip, s * 0.42, -0.18, 0, false);
      low.rotation.z = s * 0.35;
      legs.push({ hip, side: s, ph: (i % 2 === 0 ? 0 : Math.PI) + (s > 0 ? Math.PI : 0) });
    }
  });
  // drops on its back that bead and roll off
  const wm = waterMat();
  const beads = [0, 1, 2].map((i) => {
    const b = mesh(new THREE.SphereGeometry(0.16, 20, 14), wm, g, 0, 0, 0, false);
    b.renderOrder = 5;
    return { b, ph: i * 0.37 };
  });
  return {
    g,
    set: (o: { pos: THREE.Vector3; yaw?: number; t: number; walk?: number; scale?: number; beads?: number; tilt?: number } | null) => {
      g.visible = !!o;
      if (!o) return;
      g.position.copy(o.pos);
      g.rotation.set(o.tilt ?? 0, o.yaw ?? 0, 0);
      g.scale.setScalar(o.scale ?? 1);
      const w = o.walk ?? 0;
      for (const L of legs) {
        L.hip.rotation.y = 0.45 * Math.sin(w * Math.PI * 2 + L.ph);
        L.hip.rotation.x = 0.12 * Math.max(0, Math.sin(w * Math.PI * 2 + L.ph));
      }
      ants.forEach((a, i) => (a.rotation.x = 0.08 * Math.sin(o.t * 3 + i)));
      wm.uniforms.uTime.value = o.t;
      const B = o.beads ?? 0;
      beads.forEach(({ b, ph }, i) => {
        b.visible = B > 0;
        if (!B) return;
        // a bead forms on top, slides down the side and drops off, over and over
        const u = (o.t * 0.55 + ph) % 1;
        const side = i === 1 ? -1 : 1;
        const a = u * 2.2;
        b.position.set(side * (0.1 + 0.42 * Math.sin(Math.min(a, 1.57))), 1.02 - 0.42 * (1 - Math.cos(Math.min(a, 1.57))) - Math.max(0, a - 1.57) * 0.9, -0.5 + (i - 1) * 0.25);
        b.scale.setScalar(0.7 + 0.3 * Math.min(1, u * 4));
      });
    },
  };
}

// ---------------------------------------------------------------- the world
export interface World {
  /** the garden at our size; the shed door open (0..1) */
  yard: (t: number, o?: { door?: number }) => void;
  /** Mabel's shrinking ray in her hands: where it is, where it points, the beam (0..1) to `to` */
  ray: (o: { pos: THREE.Vector3; to: THREE.Vector3; beam: number; t: number } | null) => void;
  /** sparkles round a point (the shrink, the zap back): 0..1 */
  zap: (o: { pos: THREE.Vector3; k: number; t: number; size?: number } | null) => void;
  /** Otto's size: rain (0..1) falling round `at`, the hero drop's place (or null), the bubble round Otto (or null) */
  micro: (t: number, o?: { rain?: number; at?: THREE.Vector3; drop?: THREE.Vector3 | null; dropR?: number; bubble?: { pos: THREE.Vector3; r: number; wob: number } | null; wet?: number }) => void;
  ant: (o: { pos: THREE.Vector3; yaw?: number; t: number; walk?: number; scale?: number; beads?: number; tilt?: number } | null) => void;
  /** the ruler beside Otto, standing up (0..1 rising), and its 6 MM mark */
  ruler: (o: { pos: THREE.Vector3; k: number; mark: number } | null) => void;
  /** a tag in the air at pos (one of the LABELS) */
  label: (o: { text: string; pos: THREE.Vector3; k: number; size?: number } | null) => void;
  /** lines of air streaming up past Otto (0..1) round pos; heat leaving him (0..1) */
  air: (o: { pos: THREE.Vector3; k: number; t: number; scale?: number } | null) => void;
  heat: (o: { pos: THREE.Vector3; k: number; t: number } | null) => void;
  /** a pile of crumbs: food (0..1 rising) */
  food: (o: { pos: THREE.Vector3; k: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  reset: (t: number) => void;
}

export const LABELS = ['6 MM', '10 × HIS WEIGHT', 'WAXY COAT', 'AIR', 'HEAT', 'FOOD A DAY > HIS WEIGHT'];

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const r = rng(5);

  // ================================================================ YARD: the garden at our size
  const yardG = new THREE.Group();
  yardG.position.copy(YARD);
  root.add(yardG);
  {
    const lawnG = new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2);
    planeUVsXZ(lawnG);
    mesh(lawnG, paint('grass', { base: '#9fd08c', seed: 3, grime: 0 }), yardG, 0, 0, 0, false).castShadow = false;
    // the picnic table: a top on two A-frames, two benches
    const wood = paint('wood', { base: '#c99a6a', seed: 7, grime: 0 });
    const T = new THREE.Group();
    T.position.set(2.6, 0, -1.6);
    yardG.add(T);
    mesh(new THREE.BoxGeometry(1.9, 0.06, 0.8), wood, T, 0, 0.75, 0);
    for (const x of [-0.75, 0.75]) {
      for (const s of [-1, 1]) {
        const lg = mesh(new THREE.BoxGeometry(0.07, 0.86, 0.07), wood, T, x, 0.38, s * 0.22);
        lg.rotation.x = s * 0.42;
      }
    }
    for (const z of [-0.62, 0.62]) mesh(new THREE.BoxGeometry(1.9, 0.05, 0.26), wood, T, 0, 0.44, z);
    // the shed: plank walls, a coral door, a butter roof
    const shed = new THREE.Group();
    shed.position.set(-3.2, 0, -4.2);
    shed.rotation.y = 0.35;
    yardG.add(shed);
    const plank = paint('wood', { base: '#9fd8c4', seed: 9, grime: 0.2 });
    mesh(new THREE.BoxGeometry(2.6, 2.2, 0.1), plank, shed, 0, 1.1, -1.0);
    mesh(new THREE.BoxGeometry(0.1, 2.2, 2.1), plank, shed, -1.25, 1.1, 0);
    mesh(new THREE.BoxGeometry(0.1, 2.2, 2.1), plank, shed, 1.25, 1.1, 0);
    mesh(new THREE.BoxGeometry(0.9, 2.2, 0.1), plank, shed, -0.85, 1.1, 1.0);
    mesh(new THREE.BoxGeometry(0.9, 2.2, 0.1), plank, shed, 0.85, 1.1, 1.0);
    mesh(new THREE.BoxGeometry(2.6, 0.3, 0.1), plank, shed, 0, 2.05, 1.0);
    const roofM = flat(PAL.butter, 0.7);
    for (const s of [-1, 1]) {
      const rf = mesh(new THREE.BoxGeometry(1.55, 0.08, 2.5), roofM, shed, s * 0.68, 2.5, 0);
      rf.rotation.z = -s * 0.5;
    }
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.4, 0, 1.02);
    shed.add(doorPivot);
    mesh(new THREE.BoxGeometry(0.8, 1.9, 0.06), flat(PAL.coral, 0.6), doorPivot, 0.4, 0.95, 0);
    yardG.userData.door = doorPivot;
    // inside: a bench with gadgets, a lamp
    mesh(new THREE.BoxGeometry(2.0, 0.08, 0.6), wood, shed, 0, 0.9, -0.6);
    mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat('#fff0c0', 1.6), shed, 0, 1.9, -0.2, false);
    // the fence: pickets round the back
    const pick = flat(PAL.cream, 0.7);
    for (let i = 0; i < 70; i++) {
      const a = Math.PI * 0.85 + (i / 70) * Math.PI * 1.1;
      const p = mesh(new THREE.BoxGeometry(0.12, 1.2, 0.04), pick, yardG, Math.cos(a) * 9, 0.6, Math.sin(a) * 9);
      p.rotation.y = -a + Math.PI / 2;
    }
    // shrubs and flowers: soft balls in the palette
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2;
      const d = 6 + r() * 2.6;
      const s = 0.35 + r() * 0.45;
      mesh(new THREE.IcosahedronGeometry(s, 1), flat(['#8fc98a', '#a8dca0', '#79b97a'][i % 3], 0.8), yardG, Math.cos(a) * d, s * 0.7, Math.sin(a) * d);
      if (i % 2 === 0) mesh(new THREE.SphereGeometry(0.09, 10, 8), flat([PAL.coral, PAL.butter, PAL.lilac][i % 3], 0.6), yardG, Math.cos(a) * d, s * 1.4, Math.sin(a) * d);
    }
  }

  // the ray gun: a body, a coil, a dish, a glowing tip; the beam
  const rayG = new THREE.Group();
  root.add(rayG);
  mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 16).rotateX(Math.PI / 2), flat(PAL.lilac, 0.4, 0.3), rayG, 0, 0, 0);
  for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 20), flat(PAL.butter, 0.3, 0.6), rayG, 0, 0, -0.12 + i * 0.07);
  mesh(new THREE.ConeGeometry(0.12, 0.14, 20, 1, true).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: PAL.cream, side: THREE.DoubleSide, roughness: 0.4 }), rayG, 0, 0, 0.27);
  mesh(new THREE.SphereGeometry(0.035, 12, 8), glowMat(PAL.glow, 2), rayG, 0, 0, 0.3, false);
  mesh(new THREE.BoxGeometry(0.05, 0.16, 0.06), flat(PAL.coral), rayG, 0, -0.1, -0.08);
  const beamG = new THREE.Group();
  root.add(beamG);
  const beamCoreM = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.glow).multiplyScalar(1.6), transparent: true, depthWrite: false, fog: false });
  const beamCore = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10, 1, true), beamCoreM, beamG, 0, 0, 0, false);
  const beamGlowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.lilac).multiplyScalar(1.2), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beamGlow = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 14, 1, true), beamGlowM, beamG, 0, 0, 0, false);
  beamGlow.layers.set(1);
  const zapG = new THREE.Group();
  root.add(zapG);
  const zapHalo = halo('#e8fff8', 1, zapG, V(0, 0, 0), 1.4);
  billboards.push(zapHalo);
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const s = mesh(new THREE.OctahedronGeometry(0.05, 0), glowMat(i % 2 ? PAL.glow : PAL.butter, 1.8), zapG, 0, 0, 0, false);
    s.userData.d = V(r() - 0.5, r() * 0.9, r() - 0.5).normalize();
    s.userData.sp = 0.6 + r() * 0.8;
    sparks.push(s);
  }

  // ================================================================ MICRO: the garden at Otto's size
  const microG = new THREE.Group();
  microG.position.copy(MICRO);
  root.add(microG);
  {
    const st = soilTex(12);
    st.wrapS = st.wrapT = THREE.RepeatWrapping;
    st.repeat.set(26, 26);
    const groundG = new THREE.CircleGeometry(420, 96).rotateX(-Math.PI / 2);
    mesh(groundG, new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 }), microG, 0, 0, 0, false).castShadow = false;
    // pebbles
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = 4 + r() * 70, s = 0.25 + r() * 1.4;
      if (Math.sin(a) > -0.2 && d < 16) continue; // none in the clearing on the camera's side
      const p = mesh(new THREE.DodecahedronGeometry(s, 1), flat(['#d8cfc4', '#c3b1e1', '#e8d8c0', '#b8a89a'][i % 4], 0.8), microG, Math.cos(a) * d, s * 0.35, Math.sin(a) * d);
      p.scale.y = 0.55;
      p.rotation.y = r() * 3;
    }
    // grass blades: tall tapered ribbons that curve over, instanced; a clearing round the middle
    const bladeG = new THREE.PlaneGeometry(1, 1, 1, 10);
    {
      const pos = bladeG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5; // 0..1
        const x = pos.getX(i);
        pos.setXYZ(i, x * (1 - y * 0.92), y, 0.35 * y * y);
      }
      bladeG.computeVertexNormals();
    }
    const greens = ['#8fd08a', '#a8dca0', '#79c07e', '#b6e3a2', '#6fb87a'];
    const bladeM = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, vertexColors: false });
    const N = 520;
    const blades = new THREE.InstancedMesh(bladeG, bladeM, N);
    blades.castShadow = true;
    blades.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    let n = 0;
    while (n < N) {
      const a = r() * Math.PI * 2, d = 7 + Math.pow(r(), 1.8) * 170;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      // a clearing round him, wider on the camera's side (+z); the spot under the table's edge where he lands
      if (z > 0 && Math.hypot(x, z) < 15) continue;
      if (Math.hypot(x + 30, z + 8) < 14) continue;
      const h = 22 + r() * 46, w = 1.6 + r() * 1.8;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.25, r() * Math.PI * 2, (r() - 0.5) * 0.25));
      m4.compose(V(x, 0, z), q, V(w, h, h * 0.6));
      blades.setMatrixAt(n, m4);
      blades.setColorAt(n, col.set(greens[n % greens.length]));
      n++;
    }
    microG.add(blades);
    // the picnic table's leg and its top, 231 units up (75 cm)
    const woodBig = new THREE.MeshStandardMaterial({ map: (paint('wood', { base: '#c99a6a', seed: 7, grime: 0 }) as THREE.MeshStandardMaterial).map!.clone(), roughness: 0.8 });
    woodBig.map!.repeat.set(1, 6);
    woodBig.map!.needsUpdate = true;
    const legM = mesh(new THREE.BoxGeometry(22, TABLE_Y, 22), woodBig, microG, -30 - 40, TABLE_Y / 2, -8 + 10);
    legM.rotation.x = 0.05;
    const topM = new THREE.MeshStandardMaterial({ map: woodBig.map!.clone(), roughness: 0.75 });
    topM.map!.repeat.set(2, 2);
    topM.map!.rotation = Math.PI / 2;
    topM.map!.needsUpdate = true;
    mesh(new THREE.BoxGeometry(260, 18, 140), topM, microG, -30 - 130, TABLE_Y - 9, -8, true);
    // on the table: a few crumbs near the edge
    const cm = crumbMat();
    for (let i = 0; i < 5; i++) {
      const c = mesh(new THREE.DodecahedronGeometry(0.8 + r() * 1.4, 1), cm, microG, -30 - 6 - r() * 30, TABLE_Y + 0.6, -8 + (r() - 0.5) * 30);
      c.scale.y = 0.7;
    }
  }
  // the crumb on the ground (a boulder to him)
  const crumbG = new THREE.Group();
  microG.add(crumbG);
  {
    const geo = new THREE.IcosahedronGeometry(1.5, 3);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const rr = rng(44);
    const bumps = Array.from({ length: 9 }, () => V(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize());
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i));
      const d = v.clone().normalize();
      let k = 1;
      for (const b of bumps) k += 0.12 * Math.max(0, d.dot(b) - 0.6) * 3;
      k += 0.04 * Math.sin(d.x * 9) * Math.sin(d.y * 7);
      v.multiplyScalar(k);
      p.setXYZ(i, v.x, v.y * 0.8, v.z);
    }
    geo.computeVertexNormals();
    mesh(geo, crumbMat(), crumbG, 0, 1.1, 0);
  }
  crumbG.position.set(3.6, 0, -2.4);
  // the food pile: crumbs and a seed
  const foodG = new THREE.Group();
  microG.add(foodG);
  {
    const cm = crumbMat();
    for (let i = 0; i < 9; i++) {
      const s = 0.5 + r() * 0.6;
      const c = mesh(new THREE.DodecahedronGeometry(s, 1), cm, foodG, (r() - 0.5) * 2.4, s * 0.6 + (i > 5 ? 0.7 : 0), (r() - 0.5) * 1.6);
      c.scale.y = 0.75;
    }
    const seed = mesh(new THREE.SphereGeometry(0.55, 20, 14), flat('#e8c89a', 0.5), foodG, 0.4, 1.7, 0.2);
    seed.scale.set(0.7, 1.2, 0.7);
  }
  // the clover leaf: a stem and three heart-shaped leaves, a shelter at the end
  const cloverG = new THREE.Group();
  microG.add(cloverG);
  {
    const stem = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.4, 3, 0.2), V(0.2, 5.6, 0)]);
    mesh(new THREE.TubeGeometry(stem, 20, 0.18, 8), flat('#79c07e', 0.6), cloverG, 0, 0, 0);
    const heart = new THREE.Shape();
    heart.moveTo(0, 0);
    heart.bezierCurveTo(-1.6, 1.2, -2.2, 3.2, -0.9, 3.6);
    heart.bezierCurveTo(-0.3, 3.75, 0, 3.3, 0, 3.0);
    heart.bezierCurveTo(0, 3.3, 0.3, 3.75, 0.9, 3.6);
    heart.bezierCurveTo(2.2, 3.2, 1.6, 1.2, 0, 0);
    const lg = new THREE.ShapeGeometry(heart, 16).rotateX(-Math.PI / 2);
    const lm = new THREE.MeshStandardMaterial({ color: '#8fd08a', roughness: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const l = mesh(lg, lm, cloverG, 0.2, 5.6, 0);
      l.rotation.set(-0.18, (i / 3) * Math.PI * 2, 0);
      l.scale.setScalar(1.15);
    }
  }
  cloverG.position.set(-9, 0, 6);
  // the ruler (stands up beside Otto)
  const rulerG = new THREE.Group();
  microG.add(rulerG);
  const rulerM = new THREE.MeshStandardMaterial({ map: rulerTex(), roughness: 0.45 });
  mesh(new THREE.BoxGeometry(1.6, 6.2, 0.12), [flat(PAL.butter), flat(PAL.butter), flat(PAL.butter), flat(PAL.butter), rulerM, flat(PAL.butter)], rulerG, 0, 3.1, 0);
  const markM = mesh(new THREE.BoxGeometry(2.4, 0.08, 0.2), glowMat(PAL.coral, 1.3), rulerG, 0.2, 1.85, 0.08, false);

  // rain round Otto: drops falling (instanced), splashes as rings
  const wm = waterMat();
  const DROPS = 60;
  const dropG = new THREE.SphereGeometry(1, 20, 14);
  const drops = new THREE.InstancedMesh(dropG, wm, DROPS);
  drops.renderOrder = 5;
  drops.frustumCulled = false;
  root.add(drops);
  const dropSeeds = Array.from({ length: DROPS }, () => [r(), r(), r(), 0.45 + r() * 0.35]);
  const splashM = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const splashes = Array.from({ length: 14 }, () => {
    const s = mesh(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), splashM, root, 0, 0, 0, false);
    return s;
  });
  const hero = mesh(new THREE.SphereGeometry(1, 40, 28), wm, root, 0, 0, 0, false);
  hero.renderOrder = 6;
  const bubbleM = waterMat();
  const bubble = mesh(new THREE.SphereGeometry(1, 48, 32), bubbleM, root, 0, 0, 0, false);
  bubble.renderOrder = 7;

  const ant = buildAnt(root);

  // ================================================================ TOWER: a skyscraper, the street below
  const towerG = new THREE.Group();
  towerG.position.copy(TOWER);
  root.add(towerG);
  {
    const gt = glassTex();
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    gt.repeat.set(20, 36);
    const glass = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.25, metalness: 0.1 });
    // the face we fall past: 40 wide, ROOF_Y tall, facing +z
    mesh(new THREE.BoxGeometry(40, ROOF_Y, 30), [glass, glass, flat('#e8ecf4'), flat('#e8ecf4'), glass, glass], towerG, 0, ROOF_Y / 2, -15);
    // the roof's edge: a cream parapet
    mesh(new THREE.BoxGeometry(40.6, 0.6, 0.6), flat(PAL.cream, 0.6), towerG, 0, ROOF_Y + 0.3, 0.1);
    mesh(new THREE.BoxGeometry(40.6, 0.25, 30), flat('#d8d0e0', 0.8), towerG, 0, ROOF_Y + 0.1, -15);
    // other towers round about, in the palette
    const cols = [PAL.lilac, PAL.peach, PAL.mint, PAL.butter, '#b8d8f0'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const d = 70 + r() * 60;
      const h = 30 + r() * 70;
      const w = 14 + r() * 14;
      const t = new THREE.MeshStandardMaterial({ map: gt.clone(), color: new THREE.Color(cols[i % cols.length]).lerp(new THREE.Color('#ffffff'), 0.45), roughness: 0.4 }); // round 3: seen now in the falls; pale, not navy
      t.map!.repeat.set(w / 4, h / 3.5);
      t.map!.needsUpdate = true;
      mesh(new THREE.BoxGeometry(w, h, w), t, towerG, Math.cos(a) * d, h / 2, Math.sin(a) * d + 20);
    }
    // the street: pavement slabs, a kerb, the road
    const slabs = paint('slabs', { base: '#d8d0c8', seed: 2, grime: 0, scale: 0.6 });
    const pv = new THREE.PlaneGeometry(60, 14).rotateX(-Math.PI / 2);
    planeUVsXZ(pv);
    mesh(pv, slabs, towerG, 0, 0.01, 7, false).castShadow = false;
    mesh(new THREE.BoxGeometry(60, 0.18, 0.4), flat('#bfb8c4'), towerG, 0, 0.09, 14.2);
    const road = new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2);
    mesh(road, flat('#bdb4cc', 0.9), towerG, 0, -0.05, 0, false).castShadow = false;
    // a lamp post and a bench by the door
    mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 10), flat('#5a4a6a'), towerG, 6, 2.25, 12);
    mesh(new THREE.SphereGeometry(0.3, 14, 10), glowMat('#fff2c8', 1.3), towerG, 6, 4.6, 12, false);
    mesh(new THREE.BoxGeometry(2.2, 0.1, 0.6), flat(PAL.coral), towerG, -5, 0.5, 11);
  }

  // ================================================================ labels, air lines, heat lines
  const labels = new Map<string, THREE.Mesh>();
  for (const L of LABELS) {
    const s = sign(L.length * 0.62 + 1.2, 1.4, 768, tag(L, PAL.cream, PAL.ink), root, V(0, 0, 0), 0, 0.3);
    s.userData.billboard = true;
    billboards.push(s);
    labels.set(L, s);
  }
  const airG = new THREE.Group();
  root.add(airG);
  const airs: ReturnType<typeof dashTube>[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r() * 0.3;
    const rad = 0.9 + r() * 1.3;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    airs.push(dashTube(airG, [V(x, -5, z), V(x * 0.8, -1, z * 0.8), V(x * 1.1, 2, z * 1.1), V(x * 1.6, 5, z * 1.6)], 0.09, i % 2 ? '#ffffff' : PAL.glow, 6, 1.6 + r()));
  }
  const heatG = new THREE.Group();
  root.add(heatG);
  const heats: ReturnType<typeof dashTube>[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const d = V(Math.cos(a), 0.3 + 0.5 * Math.sin(a * 2), Math.sin(a)).normalize();
    heats.push(dashTube(heatG, [d.clone().multiplyScalar(0.6), d.clone().multiplyScalar(1.6), d.clone().multiplyScalar(3.0).add(V(0, 0.6, 0))], 0.05, i % 2 ? PAL.coral : PAL.peach, 4, 1.4));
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
    yard: (t, o = {}) => {
      (yardG.userData.door as THREE.Group).rotation.y = -1.6 * clamp01(o.door ?? 1);
    },
    ray: (o) => {
      rayG.visible = !!o;
      beamG.visible = !!o && o.beam > 0.01;
      if (!o) return;
      rayG.position.copy(o.pos);
      rayG.lookAt(o.to);
      if (!beamG.visible) return;
      const tip = o.pos.clone().add(o.to.clone().sub(o.pos).normalize().multiplyScalar(0.3));
      const len = tip.distanceTo(o.to);
      beamG.position.copy(tip).lerp(o.to, 0.5);
      beamG.quaternion.setFromUnitVectors(V(0, 1, 0), o.to.clone().sub(tip).normalize());
      const k = clamp01(o.beam);
      beamCore.scale.set(k * (1 + 0.3 * Math.sin(o.t * 40)), len, k * (1 + 0.3 * Math.sin(o.t * 40)));
      beamGlow.scale.set(k * (1 + 0.2 * Math.sin(o.t * 23)), len, k);
      beamCoreM.opacity = k;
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
    micro: (t, o = {}) => {
      wm.uniforms.uTime.value = t;
      const R = clamp01(o.rain ?? 0);
      drops.visible = R > 0.01 && !!o.at;
      for (const s of splashes) s.visible = false;
      if (drops.visible && o.at) {
        let si = 0;
        dropSeeds.forEach(([a, b, c, sz], i) => {
          const on = i / DROPS < R;
          const H = 60;
          const y = H - ((t * 38 + c * H) % H);
          const x = (a - 0.5) * 60, z = (b - 0.5) * 60;
          const p = o.at!.clone().add(V(x, y - 2, z));
          const s = on ? sz : 0.0001;
          m4.compose(p, Q0, V(s, s * 1.25, s));
          drops.setMatrixAt(i, m4);
          // a splash ring where a drop just landed
          if (on && y < 6 && si < splashes.length) {
            const sp = splashes[si++];
            sp.visible = true;
            const u = 1 - y / 6;
            sp.position.copy(o.at!).add(V(x, 0.05, z));
            sp.scale.setScalar(0.4 + 1.6 * u);
            splashM.opacity = 0.7;
          }
        });
        drops.instanceMatrix.needsUpdate = true;
      }
      hero.visible = !!o.drop;
      if (o.drop) {
        hero.position.copy(o.drop);
        const rr = o.dropR ?? 0.62;
        hero.scale.set(rr, rr * 1.15, rr);
      }
      bubble.visible = !!o.bubble;
      if (o.bubble) {
        bubble.position.copy(o.bubble.pos);
        const w = o.bubble.wob;
        bubble.scale.set(o.bubble.r * (1 + 0.08 * w * Math.sin(t * 9)), o.bubble.r * (1 - 0.06 * w * Math.sin(t * 9 + 1)), o.bubble.r * (1 + 0.05 * w * Math.cos(t * 7)));
        bubbleM.uniforms.uTime.value = t;
      }
    },
    ant: ant.set,
    ruler: (o) => {
      rulerG.visible = !!o && o.k > 0.01;
      if (!o || !rulerG.visible) return;
      rulerG.position.copy(o.pos).sub(MICRO);
      rulerG.scale.set(1, Math.max(0.01, easeOutBack(clamp01(o.k))), 1);
      markM.visible = o.mark > 0.01;
      markM.scale.x = clamp01(o.mark);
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
    air: (o) => {
      airG.visible = !!o && o.k > 0.01;
      if (!o || !airG.visible) return;
      airG.position.copy(o.pos);
      airG.scale.setScalar(o.scale ?? 1);
      for (const a of airs) {
        a.m.uniforms.uTime.value = o.t;
        a.m.uniforms.uOpacity.value = clamp01(o.k);
        a.m.uniforms.uGrow.value = 1;
      }
    },
    heat: (o) => {
      heatG.visible = !!o && o.k > 0.01;
      if (!o || !heatG.visible) return;
      heatG.position.copy(o.pos);
      for (const a of heats) {
        a.m.uniforms.uTime.value = o.t;
        a.m.uniforms.uOpacity.value = clamp01(o.k);
        a.m.uniforms.uGrow.value = clamp01(o.k * 1.3);
      }
    },
    food: (o) => {
      foodG.visible = !!o && o.k > 0.01;
      if (!o || !foodG.visible) return;
      foodG.position.copy(o.pos).sub(MICRO);
      foodG.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.k))));
    },
    dome,
    face,
    reset: (t) => {
      W.yard(t);
      W.ray(null);
      W.zap(null);
      W.micro(t);
      W.ant(null);
      W.ruler(null);
      W.label(null);
      W.air(null);
      W.heat(null);
      W.food(null);
    },
  };
  W.reset(0);
  return W;
}
const m4 = new THREE.Matrix4();
const Q0 = new THREE.Quaternion();
/** a ground plane's UVs in metres (x, z), so a painted texture keeps its scale */
function planeUVsXZ(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  uv.needsUpdate = true;
}

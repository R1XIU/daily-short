// The Jupiter film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart (the camera sees 600 m):
//   JUP     the planet in space: banded, its big storm, Earth for scale, the magnetic field
//   SKY_AT  inside the atmosphere: Mabel's ship above the cloud deck, the decks below, the winds, the storm
//   DEEP    the deep: hot haze, the dark liquid, the shining metal (all fog, shells and particles round the pod), the probe
//   CUT     the cutaway: the planet cut open, its layers, Otto's place in them
// Otto's pod is the black hole film's (the ocean film's sub refitted): a thruster, a display.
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

export const JUP = V(0, 0, 0);
export const R_J = 100;
export const EARTH_R = R_J / 11;
export const SKY_AT = V(4000, 0, 0);
export const DEEP = V(-4000, 0, 0);
export const CUT = V(0, 0, 4000);
export const R_CUT = 30;
/** where the light comes from (the Sun), for the planet's own shader */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.35, 0.76).normalize();
export const SUB_R = 1.3;
export const POD_R = SUB_R;

export interface PodState {
  pos: THREE.Vector3;
  yaw?: number;
  pitch?: number;
  roll?: number;
  t: number;
  flame?: number;
  /** 0: as built; 1: spaghetti (long along its own y) */
  stretch?: number;
  label?: string;
  value?: string;
  valueCol?: string;
  cabin?: number;
  /** red-shift and fading, as seen from far away */
  red?: number;
  fade?: number;
}
export interface ShipState {
  pos: THREE.Vector3;
  yaw?: number;
  pitch?: number;
  roll?: number;
  t: number;
  flame?: number;
}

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
function waveNormals(size = 256) {
  const waves: [number, number, number, number][] = [[3, 1, 1, 0], [1, 4, 0.8, 1], [5, -2, 0.5, 2], [-2, 6, 0.45, 0.5], [7, 3, 0.25, 1.3], [-6, 5, 0.2, 2.2]];
  const h = (x: number, y: number) => {
    let v = 0;
    for (const [kx, ky, a, ph] of waves) v += a * Math.sin(((kx * x + ky * y) * 2 * Math.PI) / size + ph);
    return v;
  };
  const t = canvasTexture(size, size, (c) => {
    const img = c.createImageData(size, size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = (h(x + 1, y) - h(x - 1, y)) * 3;
        const dy = (h(x, y + 1) - h(x, y - 1)) * 3;
        const n = new THREE.Vector3(-dx, -dy, 1).normalize();
        const i = (y * size + x) * 4;
        img.data[i] = (n.x * 0.5 + 0.5) * 255;
        img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** The sea's underside, seen from under water: bright, with a net of light ripples. */
function rippleTex() {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#7fd8e0';
    c.fillRect(0, 0, 512, 512);
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = `rgba(240,255,252,${0.35 + r() * 0.4})`;
      c.lineWidth = 3 + r() * 6;
      c.beginPath();
      const x = r() * 512;
      const y = r() * 512;
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) c.quadraticCurveTo(x + (r() - 0.5) * 160, y + (r() - 0.5) * 160, x + (r() - 0.5) * 220, y + (r() - 0.5) * 220);
      c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** A vertical glow: bright at the top, gone at the bottom (light shafts, lamp beams). */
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

// ---------------------------------------------------------------- particles (pure functions of time)

function hullTex(base: string, band: string, seams: string) {
  return canvasTexture(1024, 512, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 512);
    const r = rng(17);
    // soft painted variation
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '120,90,40'},${0.03 + r() * 0.04})`;
      c.beginPath();
      c.ellipse(r() * 1024, r() * 512, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    // a band round the middle (v = 0.5 is the ring half way between the window and the back)
    c.fillStyle = band;
    c.fillRect(0, 236, 1024, 44);
    // seams and rivets: rings round the window (v) and meridians (u)
    for (const v of [60, 150, 236, 280, 360, 440]) {
      c.fillStyle = seams;
      c.fillRect(0, v - 2, 1024, 4);
      for (let x = 8; x < 1024; x += 26) {
        c.fillStyle = 'rgba(40,30,30,0.55)';
        c.beginPath();
        c.arc(x, v + 9, 4.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255,255,240,0.7)';
        c.beginPath();
        c.arc(x - 1.2, v + 7.8, 1.6, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (let x = 0; x < 1024; x += 128) {
      c.fillStyle = seams;
      c.fillRect(x - 2, 60, 4, 380);
    }
  });
}

function buildPod(root: THREE.Object3D) {
  const g = new THREE.Group();
  root.add(g);
  const hole = 0.37;
  // the hull: a sphere with the window's hole at +z (the sphere's pole, turned to face forward)
  const hullG = new THREE.SphereGeometry(SUB_R, 48, 28, 0, Math.PI * 2, hole, Math.PI - hole);
  hullG.rotateX(Math.PI / 2);
  const hullM = new THREE.MeshStandardMaterial({ map: hullTex(PAL.butter, PAL.coral, '#d9b860'), roughness: 0.42, metalness: 0.12 });
  const hull = mesh(hullG, hullM, g);
  // round 12: the rivets and the ring seams stand out of the hull, so the ink draws them (painted only, they gave no
  // edges: v2's detail was 1.08% against the references' 2.5 to 5%). Placed over the texture's painted rows.
  {
    const onHull = (u: number, vPx: number, lift: number) => {
      const phi = u * Math.PI * 2;
      const th = hole + (vPx / 512) * (Math.PI - hole);
      const r = SUB_R + lift;
      return V(-r * Math.cos(phi) * Math.sin(th), -r * Math.sin(phi) * Math.sin(th), r * Math.cos(th));
    };
    const at: THREE.Vector3[] = [];
    for (const v of [60, 150, 236, 280, 360, 440]) for (let x = 8; x < 1024; x += 26) at.push(onHull(x / 1024, v + 9, 0));
    for (let x = 0; x < 1024; x += 128) for (let v = 86; v < 430; v += 26) if (Math.abs(v - 236) > 14 && Math.abs(v - 280) > 14) at.push(onHull((x + 9) / 1024, v, 0));
    const rivG = new THREE.SphereGeometry(0.024, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    const rivets = new THREE.InstancedMesh(rivG, new THREE.MeshStandardMaterial({ color: '#d8b45a', roughness: 0.35, metalness: 0.35 }), at.length);
    const up = V(0, 1, 0);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    at.forEach((p, i) => {
      q.setFromUnitVectors(up, p.clone().normalize());
      m4.compose(p, q, V(1, 0.75, 1));
      rivets.setMatrixAt(i, m4);
    });
    rivets.castShadow = false;
    rivets.receiveShadow = true;
    g.add(rivets);
    // the ring seams as low raised bands
    const seamM = new THREE.MeshStandardMaterial({ color: '#c9a64a', roughness: 0.4, metalness: 0.3 });
    for (const v of [60, 150, 360, 440]) {
      const th = hole + (v / 512) * (Math.PI - hole);
      const ring = mesh(new THREE.TorusGeometry(SUB_R * Math.sin(th), 0.009, 5, 96), seamM, g, 0, 0, SUB_R * Math.cos(th), false);
      ring.scale.setScalar(1.002);
    }
  }
  // the cabin inside: a smaller sphere seen from within
  const inG = new THREE.SphereGeometry(SUB_R - 0.09, 40, 24, 0, Math.PI * 2, hole + 0.03, Math.PI - hole - 0.03);
  inG.rotateX(Math.PI / 2);
  const inM = new THREE.MeshStandardMaterial({ map: hullTex('#cfe9de', '#9fd8c4', '#a9c9bd'), roughness: 0.6, side: THREE.BackSide });
  mesh(inG, inM, g, 0, 0, 0, false);
  // round 17: the cabin's rivets and ring seams stand out of its wall too, as on the hull (round 12): "One weak spot"
  // is a close-up of this wall, and its painted rivets gave the ink nothing (0.19% edges at 35.5 s in v3)
  {
    const RIN = SUB_R - 0.09;
    const t0 = hole + 0.03;
    const onWall = (u: number, vPx: number) => {
      const phi = u * Math.PI * 2;
      const th = t0 + (vPx / 512) * (Math.PI - t0);
      return V(-RIN * Math.cos(phi) * Math.sin(th), -RIN * Math.sin(phi) * Math.sin(th), RIN * Math.cos(th));
    };
    const leakDir = V(-0.45, 0.45, -0.77).normalize().multiplyScalar(RIN);
    const at: THREE.Vector3[] = [];
    const add = (p: THREE.Vector3) => {
      if (p.distanceTo(leakDir) > 0.08) at.push(p);
    };
    for (const v of [60, 150, 236, 280, 360, 440]) for (let x = 8; x < 1024; x += 26) add(onWall(x / 1024, v + 9));
    const rivG = new THREE.SphereGeometry(0.022, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    const rivets = new THREE.InstancedMesh(rivG, new THREE.MeshStandardMaterial({ color: '#8fa99c', roughness: 0.35, metalness: 0.35 }), at.length);
    const up = V(0, 1, 0);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    at.forEach((p, i) => {
      q.setFromUnitVectors(up, p.clone().normalize().negate());
      m4.compose(p, q, V(1, 0.75, 1));
      rivets.setMatrixAt(i, m4);
    });
    rivets.castShadow = false;
    rivets.receiveShadow = true;
    g.add(rivets);
    const seamM = new THREE.MeshStandardMaterial({ color: '#a9c9bd', roughness: 0.5, metalness: 0.2 });
    for (const v of [60, 150, 360, 440]) {
      const th = t0 + (v / 512) * (Math.PI - t0);
      const ring = mesh(new THREE.TorusGeometry(RIN * Math.sin(th), 0.008, 5, 96), seamM, g, 0, 0, RIN * Math.cos(th), false);
      ring.scale.setScalar(0.997);
    }
  }
  // the window's tunnel, frame and glass
  const zr = SUB_R * Math.cos(hole);
  const rr = SUB_R * Math.sin(hole);
  const tun = new THREE.CylinderGeometry(rr, rr, 0.16, 40, 1, true);
  tun.rotateX(Math.PI / 2);
  mesh(tun, new THREE.MeshStandardMaterial({ color: '#c9a64a', roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), g, 0, 0, zr - 0.07, false);
  const ring = mesh(new THREE.TorusGeometry(rr + 0.02, 0.075, 12, 48), new THREE.MeshStandardMaterial({ color: '#d8b24a', roughness: 0.3, metalness: 0.55 }), g, 0, 0, zr + 0.01, false);
  // bolts round the frame
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    mesh(new THREE.SphereGeometry(0.03, 8, 6), flat('#8a6a2a', 0.4, 0.5), ring, Math.cos(a) * (rr + 0.02), Math.sin(a) * (rr + 0.02), 0.07, false);
  }
  const glassTex = canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(190,240,255,0.16)';
    c.beginPath();
    c.arc(128, 128, 128, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 14;
    c.beginPath();
    c.arc(128, 128, 92, Math.PI * 1.08, Math.PI * 1.38);
    c.stroke();
    c.lineWidth = 7;
    c.beginPath();
    c.arc(128, 128, 70, Math.PI * 1.12, Math.PI * 1.3);
    c.stroke();
  });
  const glass = mesh(new THREE.CircleGeometry(rr, 40), new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false }), g, 0, 0, zr - 0.02, false);
  glass.layers.set(1);
  const frostTex = canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    const rim = c.createRadialGradient(128, 128, 60, 128, 128, 128);
    rim.addColorStop(0, 'rgba(235,248,255,0)');
    rim.addColorStop(0.6, 'rgba(235,248,255,0.25)');
    rim.addColorStop(1, 'rgba(240,250,255,0.85)');
    c.fillStyle = rim;
    c.fillRect(0, 0, 256, 256);
    const r = rng(23);
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2;
      const d = 128 - Math.pow(r(), 2.6) * 46;
      c.strokeStyle = `rgba(245,252,255,${0.25 + r() * 0.5})`;
      c.lineWidth = 1 + r() * 2.5;
      const x = 128 + Math.cos(a) * d;
      const y = 128 + Math.sin(a) * d;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - Math.cos(a + (r() - 0.5)) * (6 + r() * 16), y - Math.sin(a + (r() - 0.5)) * (6 + r() * 16));
      c.stroke();
    }
  });
  const frostM = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, opacity: 0, depthWrite: false });
  const frost = mesh(new THREE.CircleGeometry(rr, 40), frostM, g, 0, 0, zr - 0.01, false);
  frost.layers.set(1);
  // the hatch tower on top, and its lid on a hinge at the back
  const tower = new THREE.CylinderGeometry(0.42, 0.46, 0.4, 32, 1, true);
  const brass = new THREE.MeshStandardMaterial({ color: '#d4ad4e', roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide });
  mesh(tower, brass, g, 0, SUB_R + 0.12, 0);
  mesh(new THREE.TorusGeometry(0.43, 0.05, 10, 36).rotateX(Math.PI / 2), brass, g, 0, SUB_R + 0.32, 0, false);
  const hinge = new THREE.Group();
  hinge.position.set(0, SUB_R + 0.34, -0.44);
  g.add(hinge);
  const lid = mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 32), new THREE.MeshStandardMaterial({ color: PAL.coral, roughness: 0.5, metalness: 0.1 }), hinge, 0, 0.04, 0.44);
  mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20).rotateX(Math.PI / 2), brass, lid, 0, 0.07, 0, false);
  // skids, the lamps on their arms, the propeller
  const dark = flat('#5a4a50', 0.6, 0.3);
  for (const s of [-1, 1]) {
    const skid = new THREE.CapsuleGeometry(0.07, 2.0, 4, 8);
    skid.rotateX(Math.PI / 2);
    mesh(skid, dark, g, s * 0.75, -SUB_R - 0.17, 0);
    for (const z of [-0.6, 0.6]) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), dark, g, s * 0.68, -SUB_R + 0.05, z);
  }
  // two little lamps on arms (no beams: nothing in space to scatter them)
  const lamps: { lens: THREE.Mesh; halo: THREE.Mesh }[] = [];
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), dark, g, s * 1.05, 0.72, 0.62);
    arm.rotation.z = s * 0.9;
    const house = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.36, 18), new THREE.MeshStandardMaterial({ color: PAL.coral, roughness: 0.5 }), g, s * 1.22, 0.88, 0.78);
    house.rotation.x = Math.PI / 2 - 0.25;
    const lens = mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), g, s * 1.22, 0.83, 0.97, false);
    lens.rotation.x = -0.25;
    const h = halo('#fff2c8', 0.7, g, V(s * 1.22, 0.83, 1.02), 1.0);
    lamps.push({ lens, halo: h });
  }
  // the thruster at the back: a brass bell and its flame (additive, no ink)
  const bell = new THREE.CylinderGeometry(0.16, 0.34, 0.45, 20, 1, true).rotateX(-Math.PI / 2);
  mesh(bell, new THREE.MeshStandardMaterial({ color: '#c9a64a', roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), g, 0, 0, -SUB_R - 0.12);
  const flameG = new THREE.ConeGeometry(0.3, 1.6, 20, 1, true);
  flameG.translate(0, -0.8, 0);
  flameG.rotateX(-Math.PI / 2);
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb36a').multiplyScalar(1.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flame = mesh(flameG, flameM, g, 0, 0, -SUB_R - 0.32, false);
  flame.layers.set(1);
  const flameCore = mesh(flameG.clone(), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d0').multiplyScalar(1.8), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), g, 0, 0, -SUB_R - 0.32, false);
  flameCore.scale.set(0.45, 0.45, 0.6);
  flameCore.layers.set(1);
  const flameHalo = halo('#ffb070', 1.6, g, V(0, 0, -SUB_R - 0.7), 1.0);
  // the display (a clock), on the hull above the window to the left
  const dc = document.createElement('canvas');
  dc.width = 512;
  dc.height = 224;
  const dctx = dc.getContext('2d')!;
  const dtex = new THREE.CanvasTexture(dc);
  dtex.colorSpace = THREE.SRGBColorSpace;
  dtex.anisotropy = 8;
  const dispDir = V(-0.5, 0.5, 0.71).normalize();
  const disp = mesh(new THREE.PlaneGeometry(0.78, 0.34), new THREE.MeshBasicMaterial({ map: dtex, fog: false }), g, 0, 0, 0, false);
  disp.position.copy(dispDir.clone().multiplyScalar(SUB_R + 0.035));
  disp.lookAt(dispDir.clone().multiplyScalar(5));
  const bezel = mesh(new THREE.BoxGeometry(0.88, 0.44, 0.05), flat('#3a3040', 0.5, 0.2), g, 0, 0, 0, false);
  bezel.position.copy(dispDir.clone().multiplyScalar(SUB_R + 0.005));
  bezel.lookAt(dispDir.clone().multiplyScalar(5));
  let shown = '';
  const drawDisp = (label: string, value: string, col = '#a8fff4') => {
    const key = label + value + col;
    if (key === shown) return;
    shown = key;
    dctx.fillStyle = '#10182e';
    dctx.fillRect(0, 0, 512, 224);
    dctx.strokeStyle = '#3a4a7a';
    dctx.lineWidth = 6;
    dctx.strokeRect(8, 8, 496, 208);
    text(dctx, label, 256, 46, 40, '#8fb4d8', 900);
    text(dctx, value, 256, 140, value.length > 8 ? 84 : 104, col, 900);
    dtex.needsUpdate = true;
  };
  drawDisp('CLOCK', '12:00:00');

  // the cabin: a floor, a little console, pipes, a lamp
  const cab = new THREE.Group();
  g.add(cab);
  mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 32), paint('wood', { base: '#a07850', seed: 4, grime: 0 }), cab, 0, -0.82, 0, false);
  const con = mesh(new THREE.BoxGeometry(1.1, 0.28, 0.3), flat('#7f9bb0', 0.5, 0.2), cab, 0, -0.62, 0.78, false);
  con.rotation.x = -0.5;
  for (let i = 0; i < 3; i++) {
    const d = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20), flat('#f6f0e0', 0.4), con, -0.3 + i * 0.3, 0.15, 0, false);
    d.rotation.x = 0;
  }
  for (const s of [-1, 1]) {
    const pipe = new THREE.TorusGeometry(SUB_R - 0.16, 0.035, 8, 48, Math.PI * 0.9);
    const p = mesh(pipe, flat('#c9a64a', 0.35, 0.5), cab, 0, 0, 0, false);
    p.rotation.set(0, s * 0.95 + Math.PI / 2, Math.PI * 0.55);
  }
  const bulb = mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff1c8' }), cab, 0, SUB_R - 0.2, -0.25, false);
  const cabinLight = new THREE.PointLight('#ffd9a0', 0, 3.5, 2);
  cabinLight.position.set(0, SUB_R - 0.35, -0.05);
  cab.add(cabinLight);
  // red-shift and fading as Mabel sees it: a shell round the pod (and Otto in it) going red, then dark
  // multiplies what is behind it: the pod itself turns red, then dark, keeping its rivets and window
  const veilM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, fog: false });
  const veil = mesh(new THREE.SphereGeometry(SUB_R + 0.12, 32, 20), veilM, g, 0, 0, 0, false);
  veil.layers.set(1);
  veil.renderOrder = 5;
  const set = (s: PodState | null) => {
    if (!s) {
      g.visible = false;
      g.position.set(0, -2000, 0);
      cabinLight.intensity = 0;
      return;
    }
    g.visible = true;
    g.position.copy(s.pos);
    g.rotation.set(s.pitch ?? 0, s.yaw ?? 0, s.roll ?? 0);
    const st = s.stretch ?? 0;
    g.scale.set(1 / (1 + 1.6 * st), 1 + 4.5 * st, 1 / (1 + 1.6 * st));
    const F = clamp01(s.flame ?? 0);
    const fl = F * (0.85 + 0.15 * Math.sin(s.t * 47) + 0.08 * Math.sin(s.t * 83));
    flame.visible = flameCore.visible = flameHalo.visible = F > 0.01;
    flame.scale.set(1, 1, Math.max(0.01, fl * 1.2));
    flameCore.scale.set(0.45, 0.45, Math.max(0.01, fl * 0.75));
    (flameHalo.material as THREE.MeshBasicMaterial).opacity = F;
    drawDisp(s.label ?? 'CLOCK', s.value ?? '12:00:00', s.valueCol);
    const C = clamp01(s.cabin ?? 1);
    cabinLight.intensity = 1.5 * C;
    (bulb.material as THREE.MeshBasicMaterial).color.setRGB(0.4 + 1.2 * C, 0.38 + 1.05 * C, 0.3 + 0.75 * C);
    const red = clamp01(s.red ?? 0);
    const fade = clamp01(s.fade ?? 0);
    veil.visible = red > 0.01 || fade > 0.01;
    const dim = 1 - 0.97 * fade;
    veilM.color.setRGB(lerp(1, 1.0, red) * dim, lerp(1, 0.28, red) * dim, lerp(1, 0.2, red) * dim);
    // the lamps redden and fade with him
    for (const l of lamps) {
      l.halo.visible = fade < 0.95;
      (l.halo.material as THREE.MeshBasicMaterial).color.set('#fff2c8').multiply(new THREE.Color(1, lerp(1, 0.35, red), lerp(1, 0.25, red))).multiplyScalar(dim);
      (l.lens.material as THREE.MeshBasicMaterial).color.set('#fff6d8').multiply(new THREE.Color(1, lerp(1, 0.35, red), lerp(1, 0.25, red))).multiplyScalar(dim);
    }
  };
  set(null);
  return { g, set, cabinLight, hinge };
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

// ---------------------------------------------------------------- Mabel's ship
function buildShip(root: THREE.Object3D, billboards: THREE.Object3D[]) {
  const g = new THREE.Group();
  root.add(g);
  const RB = 1.75;
  const hullM = new THREE.MeshStandardMaterial({ map: hullTex(PAL.coral, PAL.butter, '#c4584a'), roughness: 0.45, metalness: 0.1 });
  const body = new THREE.CylinderGeometry(RB, RB, 6, 48, 1, true).rotateX(Math.PI / 2);
  mesh(body, hullM, g, 0, 0, -0.5);
  const back = new THREE.SphereGeometry(RB, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2);
  mesh(back, hullM, g, 0, 0, -3.5);
  const brass = new THREE.MeshStandardMaterial({ color: '#d4ad4e', roughness: 0.35, metalness: 0.45 });
  for (const z of [-3.2, -1.4, 0.4, 2.45]) mesh(new THREE.TorusGeometry(RB + 0.01, 0.06, 10, 64), brass, g, 0, 0, z, false);
  // the cockpit: a glass dome at the front, Mabel standing in it; a floor, a console, the back wall
  mesh(new THREE.CircleGeometry(RB - 0.02, 48), flat('#4a6a78', 0.6), g, 0, 0, 2.47, false);
  const floor = new THREE.CircleGeometry(RB * 0.95, 40, 0, Math.PI).rotateX(-Math.PI / 2);
  mesh(floor, paint('wood', { base: '#a07850', seed: 4, grime: 0 }), g, 0, -1.12, 2.5, false);
  const con = mesh(new THREE.BoxGeometry(1.6, 0.35, 0.4), flat(PAL.mint, 0.5), g, 0, -0.75, 3.55, false);
  con.rotation.x = -0.6;
  for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16).rotateX(Math.PI / 2 - 0.6), glowMat(i % 2 ? PAL.coral : PAL.glow, 1.3), g, -0.54 + i * 0.36, -0.66, 3.73, false);
  const domeG = new THREE.SphereGeometry(RB, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const dome = mesh(domeG, new THREE.MeshStandardMaterial({ color: '#cff4ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false }), g, 0, 0, 2.47, false);
  dome.layers.set(1);
  // a gleam on the glass
  const gleam = mesh(new THREE.TorusGeometry(RB * 0.92, 0.035, 6, 40, 0.7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, fog: false }), g, 0, 0, 2.47, false);
  gleam.rotation.set(-0.5, 0.6, 2.2);
  gleam.layers.set(1);
  // fins and engines at the back
  const finM = new THREE.MeshStandardMaterial({ color: PAL.butter, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const fin = new THREE.Group();
    fin.rotation.z = a - Math.PI / 2;
    g.add(fin);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0, 2.2);
    shape.lineTo(1.4, 3.2);
    shape.lineTo(1.6, 0.4);
    shape.lineTo(0, 0);
    const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
    fg.rotateY(-Math.PI / 2);
    const f = mesh(fg, finM, fin, 0.07, RB - 0.1, -4.6);
    f.rotation.set(0, 0, 0);
  }
  const flames: THREE.Mesh[] = [];
  const flameHalos: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const bell = new THREE.CylinderGeometry(0.3, 0.55, 0.8, 24, 1, true).rotateX(-Math.PI / 2);
    mesh(bell, new THREE.MeshStandardMaterial({ color: '#b89a52', roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), g, s * 0.7, 0, -5.4);
    const fg = new THREE.ConeGeometry(0.5, 3, 20, 1, true);
    fg.translate(0, -1.5, 0);
    fg.rotateX(-Math.PI / 2);
    const fl = mesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color('#8ad8ff').multiplyScalar(1.5), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), g, s * 0.7, 0, -5.8, false);
    fl.layers.set(1);
    flames.push(fl);
    const fh = halo('#9adfff', 2.4, g, V(s * 0.7, 0, -6.3), 1.0);
    billboards.push(fh);
    flameHalos.push(fh);
  }
  // portholes, warm inside; the name on both sides; an antenna
  for (const s of [-1, 1])
    for (const z of [-2.3, -0.5]) {
      const dir = V(s, 0.25, 0).normalize();
      const p = dir.clone().multiplyScalar(RB + 0.02);
      const ring = mesh(new THREE.TorusGeometry(0.32, 0.06, 10, 28), brass, g, p.x, p.y, z, false);
      ring.lookAt(g.position.clone().add(V(p.x * 3, p.y * 3, z)));
      const gl = mesh(new THREE.CircleGeometry(0.3, 24), glowMat('#ffd9a0', 1.15), g, p.x * 1.005, p.y * 1.005, z, false);
      gl.lookAt(V(p.x * 3, p.y * 3, z));
    }
  for (const s of [-1, 1]) {
    const o = sign(2.6, 0.7, 512, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      text(c, 'MABEL', W / 2, H * 0.55, H * 0.78, PAL.cream);
    }, g, V(s * (RB + 0.02), -0.55, 0.9), (s * Math.PI) / 2);
    o.rotation.x = 0;
  }
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), flat('#5a4a50', 0.5), g, 0.5, RB + 0.6, -1.5, false);
  mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat(PAL.coral, 1.4), g, 0.5, RB + 1.3, -1.5, false);
  const dish = mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, 1.0), new THREE.MeshStandardMaterial({ color: PAL.cream, roughness: 0.5, side: THREE.DoubleSide }), g, -0.6, RB + 0.35, -2.4);
  dish.rotation.x = -0.6;
  const set = (s: ShipState | null) => {
    if (!s) {
      g.visible = false;
      g.position.set(0, -3000, 0);
      return;
    }
    g.visible = true;
    g.position.copy(s.pos);
    g.rotation.set(s.pitch ?? 0, s.yaw ?? 0, s.roll ?? 0);
    const F = clamp01(s.flame ?? 0.25);
    for (const f of flames) {
      f.scale.set(1, 1, Math.max(0.01, F * (0.9 + 0.1 * Math.sin(s.t * 40))));
      f.visible = F > 0.01;
    }
    for (const h of flameHalos) (h.material as THREE.MeshBasicMaterial).opacity = F;
  };
  set(null);
  return { g, set };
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

// ---------------------------------------------------------------- the planet
/** Jupiter's paint, in its own shader: pastel bands warped by turbulence, the big storm (a coral swirl), lit by the
 *  Sun with a soft terminator and a lilac rim. Works at any radius (object-space normals). */
export function planetMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN_DIR.clone() },
      uC: { value: ['#fbf3e4', '#f5dc8a', '#f6b89a', '#e8a37e', '#c3b1e1', '#f3e6c8'].map((c) => new THREE.Color(c)) },
      uSpot: { value: new THREE.Color('#ef7a6a') },
      uRim: { value: new THREE.Color('#c3b1e1') },
      uLift: { value: 0.22 },
      uDim: { value: 0.7 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vN; varying vec3 vV;
      void main() {
        vL = normalize(position);
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSun; uniform vec3 uC[6]; uniform vec3 uSpot; uniform vec3 uRim; uniform float uLift; uniform float uDim;
      varying vec3 vL; varying vec3 vN; varying vec3 vV;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }
      vec3 pal(float i) {
        int k = int(mod(i, 6.0));
        vec3 c = uC[0];
        if (k == 1) c = uC[1]; else if (k == 2) c = uC[2]; else if (k == 3) c = uC[3]; else if (k == 4) c = uC[4]; else if (k == 5) c = uC[5];
        return c;
      }
      void main() {
        vec3 l = normalize(vL);
        float lat = asin(clamp(l.y, -1.0, 1.0));
        float lon = atan(l.z, l.x) + uTime * 0.015;
        // the bands: a latitude warped by turbulence that runs along the bands
        vec3 q = vec3(cos(lon) * 3.0, lat * 16.0, sin(lon) * 3.0);
        float warp = 0.55 * (fbm(q + vec3(0.0, 0.0, uTime * 0.02)) - 0.5) + 0.12 * sin(lon * 9.0 + lat * 30.0);
        float b = lat * 9.0 + warp;
        float bi = floor(b);
        float bf = fract(b);
        vec3 c = mix(pal(bi + 7.0 * h31(vec3(bi, 1.0, 2.0)) ), pal(bi + 1.0 + 7.0 * h31(vec3(bi + 1.0, 1.0, 2.0))), smoothstep(0.82, 1.0, bf));
        // streaks along the bands
        float st = fbm(vec3(cos(lon) * 14.0, lat * 90.0, sin(lon) * 14.0));
        c *= 0.82 + 0.36 * st;
        // round 4 (detail): thin darker lines where the bands meet, and finer wisps along them
        float edge = smoothstep(0.07, 0.03, abs(bf - 0.9)) + 0.8 * smoothstep(0.05, 0.02, abs(bf - 0.45 - 0.06 * sin(lon * 13.0)));
        c = mix(c, vec3(0.16, 0.11, 0.18), 0.7 * clamp(edge, 0.0, 1.0));
        float wisp = smoothstep(0.62, 0.72, fbm(vec3(cos(lon) * 30.0, lat * 160.0, sin(lon) * 30.0)));
        c = mix(c, uC[0] * 1.08, 0.35 * wisp);
        // little white ovals (storms) in a row in the south
        for (int i = 0; i < 7; i++) {
          float fi = float(i);
          float lo = fi * 0.9 + 0.4 + uTime * 0.015;
          float dd = mod(lon - lo + 3.14159, 6.28318) - 3.14159;
          vec2 e2 = vec2(dd * cos(-0.6) / 0.05, (lat + 0.6 + 0.02 * sin(fi)) / 0.03);
          float rr = length(e2);
          c = mix(c, mix(uC[0] * 1.1, uC[2], 0.3 * smoothstep(0.2, 0.9, rr)), smoothstep(1.0, 0.8, rr));
          c = mix(c, vec3(0.16, 0.11, 0.18), 0.7 * smoothstep(0.2, 0.05, abs(rr - 1.0)));
        }
        // the big storm: an oval in the south, spinning
        float la0 = -0.38; float lo0 = 2.35 + uTime * 0.015;
        float dl = lon - lo0; dl = mod(dl + 3.14159, 6.28318) - 3.14159;
        vec2 d = vec2(dl * cos(la0) / 0.13, (lat - la0) / 0.075);
        float r = length(d);
        float ang = atan(d.y, d.x) + uTime * 0.9 * (1.2 - r);
        float swirl = 0.5 + 0.5 * sin(r * 7.0 - ang * 2.0 + 3.0 * fbm(vec3(d * 2.0, uTime * 0.1)));
        vec3 spot = mix(uSpot, mix(uC[2], uC[0], 0.5), 0.35 * swirl + 0.25 * smoothstep(0.3, 1.0, r));
        c = mix(c, spot, smoothstep(1.05, 0.85, r));
        c = mix(c, uC[0], 0.6 * smoothstep(1.25, 1.05, r) * smoothstep(0.85, 1.05, r));
        c = mix(c, vec3(0.16, 0.11, 0.18), 0.75 * smoothstep(0.08, 0.02, abs(r - 1.0)));
        // light: the Sun, a soft terminator, limb darkening, a lilac rim
        vec3 n = normalize(vN);
        float sd = dot(n, normalize(uSun));
        float lit = smoothstep(-0.25, 0.6, sd);
        float mu = max(dot(n, normalize(vV)), 0.0);
        c *= (uLift + (1.0 - uLift) * lit) * (0.7 + 0.3 * pow(mu, 0.4));
        c += uRim * pow(1.0 - mu, 3.0) * 0.6 * (0.3 + 0.7 * lit);
        c = mix(c, vec3(0.16, 0.11, 0.18), smoothstep(0.1, 0.04, mu));
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
  });
}

function earthTex() {
  return canvasTexture(1024, 512, (c) => {
    c.fillStyle = '#7fb8e8';
    c.fillRect(0, 0, 1024, 512);
    const r = rng(42);
    c.fillStyle = PAL.mint;
    for (let i = 0; i < 9; i++) {
      const x = r() * 1024, y = 110 + r() * 300;
      for (let k = 0; k < 7; k++) {
        c.beginPath();
        c.ellipse(x + (r() - 0.5) * 140, y + (r() - 0.5) * 90, 40 + r() * 70, 25 + r() * 50, r() * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(0, 0, 1024, 34);
    c.fillRect(0, 478, 1024, 34);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.35})`;
      c.beginPath();
      c.ellipse(r() * 1024, 60 + r() * 390, 30 + r() * 80, 6 + r() * 10, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** the storm from the side, close: a spiral of cloud, coral at the eye, peach and cream arms */
function stormTex() {
  return canvasTexture(1024, 1024, (c) => {
    c.clearRect(0, 0, 1024, 1024);
    const r = rng(8);
    const cx = 512, cy = 512;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 512);
    g.addColorStop(0, '#d9604f');
    g.addColorStop(0.18, '#ef7a6a');
    g.addColorStop(0.5, '#f6b89a');
    g.addColorStop(0.85, 'rgba(251,243,228,0.9)');
    g.addColorStop(1, 'rgba(251,243,228,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 512, 0, Math.PI * 2);
    c.fill();
    c.lineCap = 'round';
    for (let arm = 0; arm < 7; arm++) {
      const a0 = (arm / 7) * Math.PI * 2;
      for (let k = 0; k < 160; k++) {
        const u = k / 160;
        const rad = 30 + u * 450;
        const a = a0 + u * 5.5;
        c.strokeStyle = arm % 2 ? `rgba(251,243,228,${0.35 * (1 - u * 0.6)})` : `rgba(239,122,106,${0.4 * (1 - u)})`;
        c.lineWidth = 6 + 22 * u * r();
        c.beginPath();
        c.arc(cx, cy, rad, a, a + 0.12 + 0.1 * r());
        c.stroke();
      }
    }
  });
}

/** the cut face of the planet: its layers as rings (radius share: clouds to 0.95, the hydrogen sky becoming an ocean
 *  to 0.8, the metal to 0.15, the core) */
function layersTex() {
  return canvasTexture(1024, 1024, (c) => {
    c.clearRect(0, 0, 1024, 1024);
    const R = 512;
    const ring = (r0: number, r1: number, fill: string | CanvasGradient) => {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(R, R, r1 * R, 0, Math.PI * 2);
      c.arc(R, R, r0 * R, 0, Math.PI * 2, true);
      c.fill();
    };
    // clouds: thin stripes of the bands
    const cols = ['#fbf3e4', '#f5dc8a', '#f6b89a', '#f5dc8a'];
    for (let i = 0; i < 4; i++) ring(1 - (i + 1) * 0.0125, 1 - i * 0.0125, cols[i]);
    // sky into ocean: lilac to a deep indigo-plum
    const g = c.createRadialGradient(R, R, 0.8 * R, R, R, 0.95 * R);
    g.addColorStop(0, '#3a2266');
    g.addColorStop(0.55, '#7a5aa8');
    g.addColorStop(1, '#d8c8ee');
    ring(0.8, 0.95, g);
    // the metal: silver-blue with a sheen
    const m = c.createRadialGradient(R * 0.85, R * 0.85, 0.05 * R, R, R, 0.8 * R);
    m.addColorStop(0, '#f4f6ff');
    m.addColorStop(0.5, '#b8c4ea');
    m.addColorStop(1, '#8a96d0');
    ring(0.15, 0.8, m);
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = `rgba(255,255,255,${0.18 + 0.06 * i})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(R, R, (0.22 + i * 0.1) * R, -0.4, 0.9);
      c.stroke();
    }
    const k = c.createRadialGradient(R, R, 0, R, R, 0.15 * R);
    k.addColorStop(0, '#f6b89a');
    k.addColorStop(1, '#c8604f');
    ring(0, 0.15, k);
    // ink lines between the layers
    c.strokeStyle = PAL.ink;
    c.lineWidth = 7;
    for (const x of [1, 0.95, 0.8, 0.15]) {
      c.beginPath();
      c.arc(R, R, x * R - 3.5, 0, Math.PI * 2);
      c.stroke();
    }
  });
}

/** the deep round the pod: a big shell seen from inside, dark rolling liquid (uLiquid) or shimmering metal (uShine) */
function deepShellMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLiquid: { value: 0 }, uShine: { value: 0 }, uHaze: { value: new THREE.Color('#6a2838') } },
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    fog: false,
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uLiquid; uniform float uShine; uniform vec3 uHaze;
      varying vec3 vD;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p *= 2.1; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vD);
        // the liquid: slow dark currents, lighter above
        float f = fbm(d * 3.0 + vec3(0.0, uTime * 0.25, uTime * 0.05));
        vec3 liq = mix(vec3(0.05, 0.02, 0.09), vec3(0.32, 0.12, 0.28), smoothstep(0.35, 0.75, f)) * (0.7 + 0.5 * smoothstep(-0.6, 0.9, d.y));
        // round 6 (detail): the currents drawn as lilac lines, as the sky above is drawn
        float e = 0.0;
        for (int l = 0; l < 3; l++) {
          float v = abs(f - (0.4 + 0.09 * float(l))) / max(fwidth(f), 1e-4);
          e = max(e, 1.0 - smoothstep(0.7, 1.7, v));
        }
        liq = mix(liq, vec3(0.62, 0.36, 0.66), 0.55 * e);
        // the metal: bright silver-lilac ripples, iridescent, moving
        // liquid metal: rolling chrome ripples, dark troughs and sharp bright crests, a lilac-mint sheen
        float m = fbm(d * 4.0 + vec3(uTime * 0.3, -uTime * 0.45, 0.0));
        float b = sin(d.y * 26.0 + m * 14.0 + uTime * 1.6);
        vec3 met = mix(vec3(0.16, 0.17, 0.38), vec3(0.5, 0.52, 0.8), 0.5 + 0.5 * sin(m * 11.0 - uTime * 0.8));
        met += smoothstep(0.75, 0.98, b) * vec3(0.85, 0.9, 1.0);
        met = mix(met, vec3(0.55, 0.9, 0.82), 0.2 * smoothstep(0.55, 0.85, m));
        vec3 c = mix(uHaze, liq, uLiquid);
        c = mix(c, met, uShine);
        float a = max(uLiquid, uShine);
        gl_FragColor = vec4(c, a);
      }`,
  });
}

/** Galileo's probe: a heat shield, a gold body, an antenna, a striped parachute on lines */
function buildProbe(root: THREE.Object3D, billboards: THREE.Object3D[]) {
  const g = new THREE.Group();
  root.add(g);
  const shieldM = new THREE.MeshStandardMaterial({ color: '#8a5a40', roughness: 0.6, emissive: '#ff6a30', emissiveIntensity: 0 });
  const shield = mesh(new THREE.ConeGeometry(1.25, 0.7, 32).rotateX(Math.PI), shieldM, g, 0, -0.55, 0);
  const bodyM = new THREE.MeshStandardMaterial({ color: '#e8c060', roughness: 0.35, metalness: 0.5, emissive: '#ff6a30', emissiveIntensity: 0 });
  mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.7, 28), bodyM, g, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), flat('#5a4a50', 0.5), g, 0.3, 0.75, 0);
  const tip = mesh(new THREE.SphereGeometry(0.09, 12, 8), glowMat(PAL.mint, 1.5), g, 0.3, 1.22, 0, false);
  // the parachute
  const chuteTex = canvasTexture(512, 256, (c) => {
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? PAL.cream : PAL.coral;
      c.fillRect((i * 512) / 12, 0, 512 / 12 + 1, 256);
    }
  });
  const chute = mesh(new THREE.SphereGeometry(2.6, 36, 14, 0, Math.PI * 2, 0, 1.15), new THREE.MeshStandardMaterial({ map: chuteTex, roughness: 0.8, side: THREE.DoubleSide }), g, 0, 4.2, 0);
  const lineM = flat('#5a4a50', 0.6);
  const rimR = 2.6 * Math.sin(1.15);
  const rimY = 4.2 + 2.6 * Math.cos(1.15);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const top = V(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR);
    const bot = V(Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5);
    const len = top.distanceTo(bot);
    const l = mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 4), lineM, g, 0, 0, 0, false);
    l.position.copy(top.clone().add(bot).multiplyScalar(0.5));
    l.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(bot).normalize());
  }
  // the signal: rings going out from the antenna
  const ringM: THREE.MeshBasicMaterial[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.glow).multiplyScalar(1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const r = mesh(new THREE.TorusGeometry(1, 0.035, 6, 48), m, g, 0.3, 1.22, 0, false);
    r.layers.set(1);
    r.userData.billboard = true;
    ringM.push(m);
    rings.push(r);
  }
  billboards.push(...rings);
  const glow = halo('#ff8a50', 5, g, V(0, -0.2, 0), 1.0);
  billboards.push(glow);
  const set = (o: { pos: THREE.Vector3; t: number; heat: number; signal: number; sway?: number } | null) => {
    if (!o) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.position.copy(o.pos);
    g.rotation.set(0.08 * Math.sin(o.t * 1.3), o.t * 0.2, (o.sway ?? 1) * 0.1 * Math.sin(o.t * 0.9));
    const H = clamp01(o.heat);
    shieldM.emissiveIntensity = 1.4 * H;
    bodyM.emissiveIntensity = 0.8 * H * H;
    (glow.material as THREE.MeshBasicMaterial).opacity = H;
    chute.visible = H < 0.85;
    (tip.material as THREE.MeshBasicMaterial).color.set(PAL.mint).multiplyScalar(0.3 + 1.3 * o.signal);
    rings.forEach((r, i) => {
      const u = (o.t * 0.9 + i / 3) % 1;
      r.scale.setScalar(0.3 + 3.2 * u);
      ringM[i].opacity = o.signal * (1 - u) * 0.9;
      r.visible = o.signal > 0.01;
    });
  };
  set(null);
  return { set };
}

// ---------------------------------------------------------------- the world
export interface World {
  pod: (s: PodState | null) => void;
  ship: (s: ShipState | null) => void;
  /** the planet (spin from t); earth: Earth beside it for scale (0..1, popping in), at a point; field: the magnetic field (0..1, growing) */
  planet: (t: number, o?: { earth?: number; earthAt?: THREE.Vector3; field?: number; dim?: number }) => void;
  /** inside the atmosphere: the decks always; winds (0..1) and the storm (0..1) */
  sky: (t: number, o?: { winds?: number; storm?: number }) => void;
  /** the deep round the pod at `at`: liquid (0..1), shine (0..1), arcs of electricity (0..1) */
  deep: (t: number, o: { at: THREE.Vector3; liquid: number; shine: number; arcs: number; haze?: string } | null) => void;
  probe: (o: { pos: THREE.Vector3; t: number; heat: number; signal: number; sway?: number } | null) => void;
  /** the cutaway: shown (0..1), Otto's marker as a share of the radius (null: none), the line to the centre (0..1, growing) and its label */
  cut: (t: number, o: { k: number; marker: number | null; line: number; label: number } | null) => void;
  /** arrows round the pod pointing down: gravity (0..1) */
  gravity: (o: { pos: THREE.Vector3; k: number; t: number } | null) => void;
  dome: SpaceSky;
  face: (cam: THREE.Camera) => void;
  cabinLight: THREE.PointLight;
  reset: (t: number) => void;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const billboards: THREE.Object3D[] = [];
  const dome = new SpaceSky();
  scene.add(dome.mesh);

  // ================================================================ JUP: the planet, Earth, the field
  const pMat = planetMat();
  const planet = mesh(new THREE.SphereGeometry(R_J, 160, 100), pMat, root, JUP.x, JUP.y, JUP.z, false);
  planet.castShadow = false;
  const earth = mesh(new THREE.SphereGeometry(EARTH_R, 48, 32), new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.6, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }), root, 0, 0, 0, false);
  const fieldG = new THREE.Group();
  fieldG.position.copy(JUP);
  fieldG.rotation.z = 0.17;
  root.add(fieldG);
  const fields: ReturnType<typeof dashTube>[] = [];
  for (const L of [1.7, 2.5, 3.6])
    for (let i = 0; i < 8; i++) {
      const phi = (i / 8) * Math.PI * 2 + L;
      const lmax = Math.acos(Math.sqrt(1 / L)) * 0.995;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 40; k++) {
        const lam = -lmax + (2 * lmax * k) / 40;
        const r = L * R_J * Math.cos(lam) ** 2;
        pts.push(V(r * Math.cos(lam) * Math.cos(phi), r * Math.sin(lam), r * Math.cos(lam) * Math.sin(phi)));
      }
      fields.push(dashTube(fieldG, pts, 0.55 + 0.15 * L, i % 2 ? '#d8c4ff' : PAL.glow, 30, 0.6));
    }

  // ================================================================ SKY_AT: the cloud decks, the winds, the storm
  const puffG = new THREE.IcosahedronGeometry(1, 2);
  const decks: { y: number; n: number; R: number; cols: string[]; s: [number, number] }[] = [
    { y: -14, n: 520, R: 170, cols: ['#f3e2c8', '#eed8b0', '#efcf80', '#f8eedc'], s: [4, 11] },
    { y: -95, n: 420, R: 170, cols: ['#f6b89a', '#f5dc8a', '#f3c8a8', '#fbe0c8'], s: [5, 12] },
    { y: -300, n: 380, R: 170, cols: ['#e8957e', '#d98070', '#f6b89a', '#c87a78'], s: [6, 13] },
  ];
  const nPuff = decks.reduce((s, d) => s + d.n, 0);
  const puffs = new THREE.InstancedMesh(puffG, new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#ffffff' }), nPuff);
  puffs.frustumCulled = false;
  puffs.castShadow = false;
  puffs.receiveShadow = true;
  root.add(puffs);
  {
    const r = rng(5);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let i = 0;
    for (const d of decks)
      for (let k = 0; k < d.n; k++) {
        // keep a clear shaft round the pod's fall line (x, z near 0) so the camera can follow it down
        let x = 0;
        let z = 0;
        do {
          x = (r() - 0.5) * 2 * d.R;
          z = (r() - 0.5) * 2 * d.R;
        } while (Math.hypot(x, z) < 9);
        const s = d.s[0] + r() * (d.s[1] - d.s[0]);
        q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
        m4.compose(SKY_AT.clone().add(V(x, d.y + (r() - 0.5) * 8 - s * 0.3, z)), q, V(s * 1.3, s * 0.65, s));
        puffs.setMatrixAt(i, m4);
        puffs.setColorAt(i, new THREE.Color(d.cols[Math.floor(r() * d.cols.length)]));
        i++;
      }
    puffs.instanceMatrix.needsUpdate = true;
    if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  }
  // the winds: long dashed streaks blowing across the fall line (x is downwind)
  const windG = new THREE.Group();
  windG.position.copy(SKY_AT);
  root.add(windG);
  const winds: ReturnType<typeof dashTube>[] = [];
  {
    const r = rng(77);
    for (let i = 0; i < 46; i++) {
      const y = -20 - r() * 150;
      const z = (r() - 0.5) * 40;
      const x0 = -70 + (r() - 0.5) * 20;
      const pts = [V(x0, y, z), V(x0 + 40, y + (r() - 0.5) * 2, z + (r() - 0.5) * 3), V(x0 + 80, y + (r() - 0.5) * 3, z), V(x0 + 140, y, z + (r() - 0.5) * 3)];
      winds.push(dashTube(windG, pts, 0.09 + r() * 0.1, r() < 0.5 ? '#ffffff' : PAL.cream, 10 + Math.floor(r() * 8), 2.6 + r() * 1.5));
    }
  }
  // the storm: a giant spiral beside the fall line, spinning, with a ring of puffs riding it
  const STORM_AT = SKY_AT.clone().add(V(63, -187, -34));
  const stormG = new THREE.Group();
  stormG.position.copy(STORM_AT);
  stormG.rotation.z = 0.3;
  root.add(stormG);
  const stormDisk = mesh(new THREE.CircleGeometry(80, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stormTex(), transparent: true, roughness: 0.9, depthWrite: false, side: THREE.DoubleSide }), stormG, 0, 0, 0, false);
  const stormPuffs = new THREE.InstancedMesh(puffG, new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#ffffff' }), 160);
  stormPuffs.frustumCulled = false;
  stormG.add(stormPuffs);
  const stormD = Array.from({ length: 160 }, (_, i) => {
    const r = rng(300 + i);
    return { arm: i % 5, u: r(), y: r() * 10, s: 4 + r() * 7, c: ['#ef7a6a', '#f6b89a', '#fbf3e4', '#f5dc8a'][Math.floor(r() * 4)] };
  });
  stormD.forEach((d, i) => stormPuffs.setColorAt(i, new THREE.Color(d.c)));

  // ================================================================ DEEP: the shell, the arcs, the probe
  const shellM = deepShellMat();
  const shell = mesh(new THREE.SphereGeometry(34, 64, 32), shellM, root, 0, 0, 0, false);
  shell.layers.set(1);
  shell.renderOrder = -5;
  const arcG = new THREE.Group();
  root.add(arcG);
  const arcs: ReturnType<typeof dashTube>[] = [];
  {
    const r = rng(91);
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2;
      const e = (r() - 0.5) * 1.6;
      const d0 = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const pts: THREE.Vector3[] = [];
      const side = V(-d0.z, 0, d0.x).normalize();
      const up = d0.clone().cross(side).normalize();
      for (let k = 0; k <= 9; k++) {
        const u = k / 9;
        pts.push(d0.clone().multiplyScalar(lerp(5, 26, u)).addScaledVector(side, (r() - 0.5) * 2.4 * Math.sin(Math.PI * u) + u * 3).addScaledVector(up, (r() - 0.5) * 2.4 * Math.sin(Math.PI * u)));
      }
      arcs.push(dashTube(arcG, pts, 0.12 + r() * 0.06, i % 3 ? '#e6efff' : PAL.glow, 3, 5));
    }
  }
  const probe = buildProbe(root, billboards);

  // ================================================================ CUT: the planet cut open
  const cutG = new THREE.Group();
  cutG.position.copy(CUT);
  root.add(cutG);
  const cutMat = planetMat();
  // three quarters of a sphere: the missing quarter is x < 0, z > 0 (three's sphere: x = -cos(phi), z = sin(phi))
  mesh(new THREE.SphereGeometry(R_CUT, 128, 80, Math.PI / 2, Math.PI * 1.5), cutMat, cutG, 0, 0, 0, false).material = cutMat;
  const lt = layersTex();
  const faceM = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0.12 });
  // the face on the plane z = 0, over x < 0; and the face on the plane x = 0, over z > 0
  const f1 = mesh(new THREE.CircleGeometry(R_CUT, 96, Math.PI / 2, Math.PI), faceM, cutG, 0, 0, 0, false);
  f1.position.z = 0.0;
  const f2 = mesh(new THREE.CircleGeometry(R_CUT, 96, -Math.PI / 2, Math.PI), faceM, cutG, 0, 0, 0, false);
  f2.rotation.y = -Math.PI / 2;
  // Otto's place: a little pod on the face that looks down the missing quarter's middle, a dashed line to the centre
  const markG = new THREE.Group();
  cutG.add(markG);
  const markM = new THREE.MeshStandardMaterial({ color: PAL.butter, roughness: 0.4, emissive: PAL.butter, emissiveIntensity: 0.4 });
  const mark = mesh(new THREE.SphereGeometry(1.8, 24, 16), markM, markG, 0, 0, 0, false);
  const markHalo = halo('#fff0c0', 9, markG, V(0, 0, 0), 1.3);
  billboards.push(markHalo);
  // on the face in the plane x = 0 (the camera looks in from x < 0), just in front of it
  const dirMark = V(0, 0.45, 1).normalize();
  const FRONT = V(-0.6, 0, 0);
  const lineDash = dashTube(cutG, [0.8, 0.6, 0.4, 0.2, 0.0].map((k) => dirMark.clone().multiplyScalar(R_CUT * k).add(FRONT)), 0.22, PAL.coral, 14, 0.8);
  const kmSign = sign(12, 2.6, 512, tag('50,000 KM', PAL.cream, PAL.ink), cutG, V(0, 0, 0), 0, 0.3);
  kmSign.userData.billboard = true;
  billboards.push(kmSign);

  // ================================================================ the pod, the ship; the gravity arrows
  const pod = buildPod(root);
  billboards.push(...collectBillboards(pod.g));
  const ship = buildShip(root, billboards);
  const gravG = new THREE.Group();
  root.add(gravG);
  const arrowM = new THREE.MeshStandardMaterial({ color: PAL.coral, roughness: 0.5, emissive: PAL.coral, emissiveIntensity: 0.4 });
  const gravA: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Group();
    const head = mesh(new THREE.ConeGeometry(0.34, 0.65, 20), arrowM, a, 0, -1.3, 0);
    head.rotation.z = Math.PI;
    mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), arrowM, a, 0, -0.5, 0);
    gravG.add(a);
    gravA.push(a);
  }
  const gSign = sign(3.0, 0.88, 512, tag('2.5 × EARTH', PAL.butter, PAL.ink), gravG, V(0, 0, 0), 0, 0.3);
  gSign.userData.billboard = true;
  billboards.push(gSign);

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
    pod: pod.set,
    ship: ship.set,
    planet: (t, o = {}) => {
      pMat.uniforms.uTime.value = t;
      pMat.uniforms.uDim.value = o.dim ?? 0.7;
      const E = clamp01(o.earth ?? 0);
      earth.visible = E > 0.01;
      if (earth.visible) {
        earth.position.copy(o.earthAt ?? JUP.clone().add(V(R_J + 30, 0, 20)));
        earth.scale.setScalar(easeOutBack(E));
        earth.rotation.y = t * 0.3;
      }
      const F = clamp01(o.field ?? 0);
      for (const f of fields) {
        f.o.visible = F > 0.01;
        f.m.uniforms.uTime.value = t;
        f.m.uniforms.uGrow.value = F;
        f.m.uniforms.uOpacity.value = 0.9;
      }
    },
    sky: (t, o = {}) => {
      puffs.visible = true;
      const Wd = clamp01(o.winds ?? 0);
      for (const w of winds) {
        w.o.visible = Wd > 0.01;
        w.m.uniforms.uTime.value = t;
        w.m.uniforms.uOpacity.value = Wd;
      }
      const S = clamp01(o.storm ?? 0);
      stormG.visible = S > 0.01;
      if (stormG.visible) {
        stormDisk.rotation.y = -t * 0.35;
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        stormD.forEach((d, i) => {
          const u = (d.u + t * 0.02) % 1;
          const rad = 12 + u * 62;
          const a = (d.arm / 5) * Math.PI * 2 + u * 5.5 - t * 0.35 * (1.6 - u);
          q.setFromEuler(new THREE.Euler(0, a, 0));
          m4.compose(V(Math.cos(a) * rad, 1 + d.y * 0.3 * u, Math.sin(a) * rad), q, V(d.s * 0.8, d.s * 0.3, d.s * 0.5).multiplyScalar(0.4 + 0.6 * u));
          stormPuffs.setMatrixAt(i, m4);
        });
        stormPuffs.instanceMatrix.needsUpdate = true;
        if (stormPuffs.instanceColor) stormPuffs.instanceColor.needsUpdate = true;
      }
    },
    deep: (t, o) => {
      shell.visible = arcG.visible = !!o;
      if (!o) return;
      shell.position.copy(o.at);
      shellM.uniforms.uTime.value = t;
      shellM.uniforms.uLiquid.value = clamp01(o.liquid);
      shellM.uniforms.uShine.value = clamp01(o.shine);
      shell.visible = o.liquid > 0.01 || o.shine > 0.01;
      arcG.position.copy(o.at);
      arcG.visible = o.arcs > 0.01;
      arcs.forEach((a, i) => {
        // each arc flickers on and off on its own beat
        const on = Math.sin(t * (7 + i * 1.7) + i * 2.1) > 0.35 ? 1 : 0;
        a.m.uniforms.uTime.value = t;
        a.m.uniforms.uOpacity.value = 2.2 * o.arcs * on;
      });
    },
    probe: probe.set,
    cut: (t, o) => {
      cutG.visible = !!o && o.k > 0.01;
      if (!o || !cutG.visible) return;
      cutMat.uniforms.uTime.value = t;
      cutG.scale.setScalar(easeOutBack(clamp01(o.k)));
      markG.visible = o.marker !== null;
      if (o.marker !== null) {
        markG.position.copy(dirMark.clone().multiplyScalar(R_CUT * o.marker)).add(V(-1.0, 0, 0));
        mark.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
      }
      lineDash.o.visible = o.line > 0.01;
      lineDash.m.uniforms.uTime.value = t;
      lineDash.m.uniforms.uGrow.value = clamp01(o.line);
      kmSign.visible = o.label > 0.01;
      kmSign.position.copy(dirMark.clone().multiplyScalar(R_CUT * 0.42)).add(V(-3, 3.5, -4));
      kmSign.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.label))));
    },
    gravity: (o) => {
      gravG.visible = !!o && o.k > 0.01;
      if (!o || !gravG.visible) return;
      gravG.position.copy(o.pos);
      gravA.forEach((a, i) => {
        const ang = (i / 4) * Math.PI * 2 + 0.6;
        const bob = ((o.t * 1.6 + i * 0.25) % 1) * 0.8;
        a.position.set(Math.cos(ang) * 2.4, -0.2 - bob, Math.sin(ang) * 2.4);
        a.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.k * 1.2 - i * 0.07))));
      });
      gSign.position.set(0.3, 2.4, 0);
      gSign.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.k * 1.3 - 0.3))));
    },
    dome,
    face,
    cabinLight: pod.cabinLight,
    reset: (t) => {
      W.pod(null);
      W.ship(null);
      W.planet(t);
      W.sky(t);
      W.deep(t, null);
      W.probe(null);
      W.cut(t, null);
      W.gravity(null);
    },
  };
  W.reset(0);
  return W;
}
function collectBillboards(o: THREE.Object3D) {
  const out: THREE.Object3D[] = [];
  o.traverse((x) => {
    if (x.userData.billboard) out.push(x);
  });
  return out;
}

// The Earth film's world (an original story and cast: PILES.md). Everything is built once; the shots move things
// and turn them on and off with time. The places, far apart:
//   JUP     the Earth in space
//   NORTH, SOUTH (SKY_AT)  the ice at the two poles: the holes, the striped poles, the station; RIG  the deepest hole
//   DEEP    the tunnel round the pod: rock, red and orange heat, liquid iron, the white-gold centre
//   CUT     the cutaway: the Earth cut open, its layers, the tunnel from pole to pole, Otto on it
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

// ---------------------------------------------------------------- the Earth (outside)
/** The Earth in the channel's pastels, in its own shader: a soft blue sea, mint and butter land, cream ice caps and
 *  cloud wisps, lit by the Sun with a soft terminator and a lilac rim. Works at any radius (object-space normals). */
export function planetMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: SUN_DIR.clone() },
      uRim: { value: new THREE.Color('#c3b1e1') },
      uLift: { value: 0.25 },
      uDim: { value: 0.8 },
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
      uniform float uTime; uniform vec3 uSun; uniform vec3 uRim; uniform float uLift; uniform float uDim;
      varying vec3 vL; varying vec3 vN; varying vec3 vV;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }
      void main() {
        vec3 l = normalize(vL);
        float ca = cos(uTime * 0.02), sa = sin(uTime * 0.02);
        vec3 q = vec3(ca * l.x - sa * l.z, l.y, sa * l.x + ca * l.z);
        float land = fbm(q * 2.2 + vec3(3.1, 0.0, 1.7));
        float lat = abs(l.y);
        vec3 sea = mix(vec3(0.42, 0.66, 0.88), vec3(0.55, 0.78, 0.93), smoothstep(0.35, 0.5, land));
        vec3 c = sea;
        float isLand = smoothstep(0.52, 0.54, land);
        vec3 ground = mix(vec3(0.62, 0.85, 0.77), vec3(0.96, 0.86, 0.54), smoothstep(0.62, 0.72, fbm(q * 5.0)) * (1.0 - smoothstep(0.5, 0.8, lat)));
        c = mix(c, ground, isLand);
        // coastlines in ink
        c = mix(c, vec3(0.16, 0.11, 0.18), 0.65 * smoothstep(0.012, 0.0, abs(land - 0.53)));
        // the ice caps
        float cap = smoothstep(0.86, 0.9, lat + 0.04 * (fbm(q * 6.0) - 0.5));
        c = mix(c, vec3(0.98, 0.96, 0.93), cap);
        c = mix(c, vec3(0.16, 0.11, 0.18), 0.5 * smoothstep(0.008, 0.0, abs(lat + 0.04 * (fbm(q * 6.0) - 0.5) - 0.88)));
        // cloud wisps
        float cl = fbm(vec3(q.x * 3.0 + uTime * 0.01, q.y * 7.0, q.z * 3.0));
        c = mix(c, vec3(1.0, 0.99, 0.97), 0.8 * smoothstep(0.6, 0.72, cl));
        vec3 n = normalize(vN);
        float sd = dot(n, normalize(uSun));
        float lit = smoothstep(-0.25, 0.6, sd);
        float mu = max(dot(n, normalize(vV)), 0.0);
        c *= (uLift + (1.0 - uLift) * lit) * (0.7 + 0.3 * pow(mu, 0.4));
        c += uRim * pow(1.0 - mu, 3.0) * 0.7 * (0.3 + 0.7 * lit);
        c = mix(c, vec3(0.16, 0.11, 0.18), smoothstep(0.1, 0.04, mu));
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
  });
}

/** the cut face of the Earth: its layers as rings (radius share: the crust to 0.985, the mantle to 0.546, the liquid
 *  outer core to 0.19, the solid inner core) */
export const R_CORE = 3480 / 6371;
export const R_INNER = 1220 / 6371;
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
    // the mantle: a soft coral going warmer inwards, with slow convection swirls
    const g = c.createRadialGradient(R, R, R_CORE * R, R, R, R);
    g.addColorStop(0, '#e8604a');
    g.addColorStop(0.5, '#ef8a6a');
    g.addColorStop(1, '#d9a08a');
    ring(R_CORE, 0.985, g);
    const r = rng(12);
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const rad = (R_CORE + 0.05 + r() * 0.36) * R;
      const a = r() * Math.PI * 2;
      c.strokeStyle = `rgba(255,214,170,${0.25 + 0.25 * r()})`;
      c.lineWidth = 5 + r() * 6;
      c.beginPath();
      c.arc(R, R, rad, a, a + 0.3 + r() * 0.6);
      c.stroke();
    }
    // the outer core: liquid iron, orange to butter
    const o = c.createRadialGradient(R, R, R_INNER * R, R, R, R_CORE * R);
    o.addColorStop(0, '#ffd27a');
    o.addColorStop(1, '#f59a4a');
    ring(R_INNER, R_CORE, o);
    for (let i = 0; i < 16; i++) {
      const rad = (R_INNER + 0.03 + r() * 0.3) * R;
      const a = r() * Math.PI * 2;
      c.strokeStyle = `rgba(255,246,200,${0.3 + 0.3 * r()})`;
      c.lineWidth = 4 + r() * 5;
      c.beginPath();
      c.arc(R, R, rad, a, a + 0.5 + r() * 0.8);
      c.stroke();
    }
    // the inner core: solid, white-hot
    const k = c.createRadialGradient(R, R, 0, R, R, R_INNER * R);
    k.addColorStop(0, '#fffbe8');
    k.addColorStop(1, '#ffe9a8');
    ring(0, R_INNER, k);
    // the crust: a thin brown-grey skin
    ring(0.985, 1, '#9a7e72');
    c.strokeStyle = PAL.ink;
    c.lineWidth = 7;
    for (const x of [1, 0.985, R_CORE, R_INNER]) {
      c.beginPath();
      c.arc(R, R, x * R - 3.5, 0, Math.PI * 2);
      c.stroke();
    }
  });
}

/** The tunnel's walls round the pod: a long tube seen from inside. Rock strata rushing up (uScroll), going red and
 *  orange with cracks of glow (uHeat 0..2), then liquid iron (uIron), then the white-gold heart (uCore). */
function tunnelMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScroll: { value: 0 }, uHeat: { value: 0 }, uIron: { value: 0 }, uCore: { value: 0 }, uFlow: { value: 0 } },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uScroll; uniform float uHeat; uniform float uIron; uniform float uCore; uniform float uFlow;
      varying vec3 vP;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p *= 2.1; a *= 0.5; } return s; }
      void main() {
        float ang = atan(vP.z, vP.x);
        float y = vP.y + uScroll;
        vec3 q = vec3(cos(ang) * 2.0, y * 0.18, sin(ang) * 2.0);
        // the rock: strata bands, warped
        float w = fbm(q * 1.3 + vec3(0.0, uFlow * uTime * 0.25, 0.0));
        float s = y * 0.55 + 2.2 * w;
        float band = fract(s);
        float bi = floor(s);
        float hb = h31(vec3(bi, 3.0, 7.0));
        vec3 rock = mix(vec3(0.4, 0.31, 0.3), vec3(0.52, 0.42, 0.38), hb);
        rock = mix(rock, vec3(0.38, 0.36, 0.46), step(0.7, hb));
        rock *= 0.85 + 0.25 * fbm(q * 6.0);
        float line = smoothstep(0.06, 0.0, abs(band - 0.5)) ;
        // hot: the rock reddens, then orange, and cracks glow
        vec3 red = mix(vec3(0.48, 0.14, 0.13), vec3(0.62, 0.22, 0.18), hb);
        vec3 ora = mix(vec3(0.72, 0.32, 0.16), vec3(0.85, 0.45, 0.22), hb);
        vec3 c = mix(rock, red, clamp(uHeat, 0.0, 1.0));
        c = mix(c, ora, clamp(uHeat - 1.0, 0.0, 1.0));
        float cr = fbm(q * 3.0 + 7.0);
        float crack = 1.0 - smoothstep(0.0, 0.015, abs(cr - 0.5));
        vec3 glow = mix(vec3(1.0, 0.55, 0.3), vec3(1.0, 0.9, 0.55), clamp(uHeat - 1.0, 0.0, 1.0));
        c = mix(c, vec3(0.16, 0.11, 0.18), 0.55 * line * (1.0 - 0.5 * clamp(uHeat, 0.0, 1.0)));
        c = mix(c, glow * 1.3, crack * clamp(uHeat, 0.0, 1.0));
        // liquid iron: bright rolling currents with darker seams
        float f = fbm(vec3(cos(ang) * 1.5, y * 0.12 - uTime * 0.6, sin(ang) * 1.5) + vec3(0.0, 0.0, uTime * 0.2));
        vec3 iron = mix(vec3(0.78, 0.36, 0.16), vec3(0.98, 0.72, 0.38), smoothstep(0.35, 0.7, f));
        float e = 0.0;
        for (int l = 0; l < 3; l++) {
          float v = abs(f - (0.4 + 0.1 * float(l))) / max(fwidth(f), 1e-4);
          e = max(e, 1.0 - smoothstep(0.7, 1.7, v));
        }
        iron = mix(iron, vec3(0.62, 0.22, 0.16), 0.55 * e);
        c = mix(c, iron, uIron);
        // the heart: white-gold all round, shimmering rings
        float rr = sin(y * 0.8 + fbm(q * 2.0) * 6.0 - uTime * 2.0);
        vec3 core = mix(vec3(0.92, 0.72, 0.42), vec3(1.0, 0.92, 0.75), 0.5 + 0.5 * rr);
        core = mix(core, vec3(0.95, 0.6, 0.35), 0.5 * smoothstep(0.85, 1.0, rr));
        c = mix(c, core, uCore);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the ice and the rig
function snowTex(seed: number) {
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#eef1fa';
    c.fillRect(0, 0, 1024, 1024);
    const r = rng(seed);
    // wind ripples (sastrugi) in soft lilac-blue strokes
    c.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const x = r() * 1024, y = r() * 1024, L = 20 + r() * 70;
      c.strokeStyle = r() < 0.5 ? 'rgba(170,176,226,0.55)' : 'rgba(255,255,255,0.9)';
      c.lineWidth = 2 + r() * 4;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + L / 2, y - 6 + r() * 12, x + L, y + (r() - 0.5) * 8);
      c.stroke();
    }
  });
}
function stripeTex(a: string, b: string) {
  return canvasTexture(64, 512, (c) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? a : b;
      c.save();
      c.translate(0, i * 32);
      c.transform(1, 0.5, 0, 1, 0, 0);
      c.fillRect(-64, -32, 192, 32);
      c.restore();
    }
  });
}

export const NORTH = SKY_AT.clone();
export const SOUTH = SKY_AT.clone().add(V(0, 0, 1400));
export const RIG = SKY_AT.clone().add(V(0, 0, -1400));
export const HOLE_R = 1.9;

function buildIce(root: THREE.Object3D, billboards: THREE.Object3D[], at: THREE.Vector3, south: boolean) {
  const g = new THREE.Group();
  g.position.copy(at);
  root.add(g);
  const tex = snowTex(south ? 7 : 3);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  const ground = mesh(new THREE.CircleGeometry(340, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), g, 0, 0, 0, false);
  ground.receiveShadow = true;
  // drifts and ice blocks, none near the hole
  const n = 260;
  const drifts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85, color: '#ffffff', flatShading: true }), n);
  drifts.castShadow = true;
  drifts.receiveShadow = true;
  const r = rng(south ? 31 : 13);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    let x = 0, z = 0;
    do {
      x = (r() - 0.5) * 300;
      z = (r() - 0.5) * 300;
    } while (Math.hypot(x, z) < 9);
    const s = 0.6 + r() * r() * 5;
    q.setFromEuler(new THREE.Euler(0, r() * 6, 0));
    m4.compose(V(x, -s * 0.15, z), q, V(s * (1.4 + r()), s * (0.35 + 0.4 * r()), s));
    drifts.setMatrixAt(i, m4);
    drifts.setColorAt(i, new THREE.Color(['#ffffff', '#e4e6fa', '#dff2f0', '#f4ecf8'][Math.floor(r() * 4)]));
  }
  g.add(drifts);
  // the hole: an ice-blue rim, a shaft going down into the dark
  const holeG = new THREE.Group();
  g.add(holeG);
  mesh(new THREE.TorusGeometry(HOLE_R, 0.32, 14, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#bfe2f4', roughness: 0.35 }), holeG, 0, 0.08, 0);
  const shaftTex = canvasTexture(64, 512, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#9ac8e0');
    gr.addColorStop(0.25, '#5a6aa0');
    gr.addColorStop(1, '#140c24');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 512);
    c.strokeStyle = 'rgba(42,34,48,0.5)';
    c.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(0, 20 + i * i * 6);
      c.lineTo(64, 20 + i * i * 6);
      c.stroke();
    }
  });
  mesh(new THREE.CylinderGeometry(HOLE_R, HOLE_R, 40, 40, 1, true), new THREE.MeshBasicMaterial({ map: shaftTex, side: THREE.BackSide, fog: false }), holeG, 0, -20, 0, false);
  mesh(new THREE.CircleGeometry(HOLE_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#140c24' }), holeG, 0, -39.5, 0, false);
  // the pole: a striped post with a ball on top, and its sign
  const poleG = new THREE.Group();
  poleG.position.set(-5.5, 0, -3.5);
  g.add(poleG);
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 16), new THREE.MeshStandardMaterial({ map: stripeTex('#ef7a6a', '#fbf3e4'), roughness: 0.5 }), poleG, 0, 1.3, 0);
  mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.MeshStandardMaterial({ color: '#e8ecff', roughness: 0.12, metalness: 0.9 }), poleG, 0, 2.75, 0);
  const ps = sign(3.2, 0.9, 512, tag(south ? 'SOUTH POLE' : 'NORTH POLE', PAL.butter, PAL.ink), poleG, V(0, 3.6, 0), 0, 0.25);
  ps.userData.billboard = true;
  billboards.push(ps);
  // flags round the pole
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const fx = Math.cos(a) * 3.2, fz = Math.sin(a) * 3.2;
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), flat('#5a4a50', 0.5), poleG, fx, 1.1, fz);
    mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ color: [PAL.mint, PAL.coral, PAL.lilac, PAL.butter, PAL.sea][i], side: THREE.DoubleSide, roughness: 0.7 }), poleG, fx + 0.4, 1.95, fz);
  }
  let hut: THREE.Group | null = null;
  if (south) {
    // the research station: a butter box on stilts, round windows, a sign
    hut = new THREE.Group();
    hut.position.set(9, 0, -9);
    hut.rotation.y = -0.6;
    g.add(hut);
    mesh(new THREE.BoxGeometry(9, 3.6, 5), flat(PAL.butter, 0.6), hut, 0, 3.4, 0);
    mesh(new THREE.BoxGeometry(9.3, 0.3, 5.3), flat(PAL.cream, 0.6), hut, 0, 5.3, 0);
    for (const sx of [-4, 0, 4]) for (const sz of [-2, 2]) mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 8), flat('#7a6a70', 0.5), hut, sx, 0.8, sz);
    for (const wx of [-3, -1, 1, 3]) {
      mesh(new THREE.CircleGeometry(0.45, 20), glowMat('#fff2c0', 1.1), hut, wx, 3.6, 2.52, false);
      mesh(new THREE.TorusGeometry(0.47, 0.08, 8, 20), flat(PAL.ink, 0.5), hut, wx, 3.6, 2.53, false);
    }
    mesh(new THREE.BoxGeometry(1.1, 2.0, 0.1), flat(PAL.coral, 0.6), hut, -4.0, 2.6, 2.55);
    sign(5, 1.1, 512, tag('POLE STATION', PAL.cream, PAL.ink), hut, V(1.5, 4.9, 2.56), 0, 0.2);
  }
  return { g, holeG, hut };
}

function buildRig(root: THREE.Object3D, billboards: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.position.copy(RIG);
  root.add(g);
  const tex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#b8a48a';
    c.fillRect(0, 0, 512, 512);
    const r = rng(4);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = ['rgba(159,216,196,0.7)', 'rgba(140,110,90,0.6)', 'rgba(220,200,170,0.7)', 'rgba(195,177,225,0.5)'][Math.floor(r() * 4)];
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, 3 + r() * 10, 2 + r() * 5, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  mesh(new THREE.CircleGeometry(340, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), g, 0, 0, 0, false).receiveShadow = true;
  // the derrick: four legs leaning in, cross bars, a crown block
  const steel = flat(PAL.coral, 0.55, 0.2);
  const H = 16;
  const legs: THREE.Vector3[] = [V(-3, 0, -3), V(3, 0, -3), V(3, 0, 3), V(-3, 0, 3)];
  const top = (p: THREE.Vector3) => p.clone().multiplyScalar(0.18).setY(H);
  const bar = (a: THREE.Vector3, b: THREE.Vector3, rad: number) => {
    const L = a.distanceTo(b);
    const o = mesh(new THREE.CylinderGeometry(rad, rad, L, 8), steel, g, 0, 0, 0);
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  };
  for (const p of legs) bar(p, top(p), 0.16);
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    for (let i = 0; i < 4; i++) {
      const a = legs[i].clone().lerp(top(legs[i]), u);
      const b = legs[(i + 1) % 4].clone().lerp(top(legs[(i + 1) % 4]), u);
      bar(a, b, 0.07);
      const a2 = legs[i].clone().lerp(top(legs[i]), u - 1 / 6);
      bar(a2, b, 0.05);
    }
  }
  mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), flat(PAL.butter, 0.5), g, 0, H + 0.3, 0);
  // a cabin, pipes stacked beside it
  mesh(new THREE.BoxGeometry(5, 3, 3.5), flat(PAL.mint, 0.6), g, 8, 1.5, -2);
  mesh(new THREE.BoxGeometry(5.4, 0.25, 3.9), flat(PAL.cream, 0.6), g, 8, 3.1, -2);
  for (let i = 0; i < 9; i++) {
    const o = mesh(new THREE.CylinderGeometry(0.22, 0.22, 7, 10), flat(['#c9a64a', '#9a8a90', '#c3b1e1'][i % 3], 0.5, 0.3), g, 7 + (i % 3) * 0.48, 0.25 + Math.floor(i / 3) * 0.42, 4);
    o.rotation.z = Math.PI / 2;
  }
  // the hole at its foot, glowing hot at "too hot"
  mesh(new THREE.TorusGeometry(0.9, 0.22, 10, 32).rotateX(Math.PI / 2), flat('#7a6a70', 0.6), g, 0, 0.1, 0);
  const glowM = new THREE.MeshBasicMaterial({ color: '#2a1420' });
  mesh(new THREE.CircleGeometry(0.9, 28).rotateX(-Math.PI / 2), glowM, g, 0, 0.05, 0, false);
  const hHalo = halo('#ffa060', 6, g, V(0, 0.8, 0), 0);
  billboards.push(hHalo);
  const sg = sign(4.0, 1.0, 512, tag('DEEPEST HOLE: 12 KM', PAL.cream, PAL.ink), g, V(-0.5, 5.2, 2.2), 0, 0.25);
  sg.userData.billboard = true;
  billboards.push(sg);
    // steam puffs rising from the hole
  const nS = 60;
  const steam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#fbf3e4', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), nS);
  steam.frustumCulled = false;
  g.add(steam);
  const set = (t: number, heat: number) => {
    const H2 = clamp01(heat);
    glowM.color.set('#2a1420').lerp(new THREE.Color('#ffb070').multiplyScalar(1.3), H2);
    (hHalo.material as THREE.MeshBasicMaterial).color.set('#ffa060').multiplyScalar(1.4 * H2);
    steam.visible = H2 > 0.01;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < nS; i++) {
      const u = (i / nS + t * 0.35) % 1;
      const s = (0.12 + 0.55 * u) * H2;
      m4.compose(V(Math.sin(i * 2.3) * (0.3 + u * 2.2) + 2.0 * u, 0.3 + u * 8, Math.cos(i * 1.7) * (0.3 + u * 2.2)), q, V(s * 1.3, s, s * 1.3));
      steam.setMatrixAt(i, m4);
    }
    steam.instanceMatrix.needsUpdate = true;
  };
  set(0, 0);
  return { g, set };
}

// ---------------------------------------------------------------- the world
export interface World {
  pod: (s: PodState | null) => void;
  ship: (s: ShipState | null) => void;
  /** the Earth in space (spin from t) */
  planet: (t: number, o?: { dim?: number }) => void;
  /** the ice at both poles and the rig: holeN, holeS: the holes (0..1, opening); air rushing out of the north hole (0..1); the rig's heat (0..1) */
  sky: (t: number, o?: { holeN?: number; holeS?: number; air?: number; heat?: number }) => void;
  /** the tunnel round the pod at `at`: scroll (m fallen), heat (0..2), iron (0..1), core (0..1), flow (0..1) */
  deep: (t: number, o: { at: THREE.Vector3; scroll: number; heat: number; iron: number; core: number; flow?: number } | null) => void;
  /** the cutaway: shown (0..1), Otto's marker on the tunnel (-1 south .. 1 north, null: none), the tunnel line (0..1, growing down), a label */
  cut: (t: number, o: { k: number; marker: number | null; line: number; label?: string; labelK?: number; labelY?: number } | null) => void;
  /** arrows round the pod pointing out every way: pulled from every side (0..1) */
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

  // ================================================================ JUP: the Earth in space
  const pMat = planetMat();
  const planet = mesh(new THREE.SphereGeometry(R_J, 160, 100), pMat, root, JUP.x, JUP.y, JUP.z, false);
  planet.castShadow = false;

  // ================================================================ the ice at the poles, the rig
  const north = buildIce(root, billboards, NORTH, false);
  const south = buildIce(root, billboards, SOUTH, true);
  const rig = buildRig(root, billboards);
  // the air rushing up out of the north hole
  const airG = new THREE.Group();
  airG.position.copy(NORTH);
  root.add(airG);
  const airs: ReturnType<typeof dashTube>[] = [];
  {
    const r = rng(78);
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2;
      const rad = r() * 1.4;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const pts = [V(x, -2, z), V(x * 1.4, 6, z * 1.4), V(x * 2.4 + (r() - 0.5) * 2, 14, z * 2.4), V(x * 4 + (r() - 0.5) * 5, 24, z * 4)];
      airs.push(dashTube(airG, pts, 0.06 + r() * 0.08, r() < 0.5 ? '#ffffff' : PAL.glow, 6 + Math.floor(r() * 5), 2.2 + r() * 1.5));
    }
  }

  // ================================================================ DEEP: the tunnel
  const tunM = tunnelMat();
  const tunnel = mesh(new THREE.CylinderGeometry(7, 7, 260, 64, 1, true), tunM, root, 0, 0, 0, false);
  tunnel.layers.set(1);
  tunnel.renderOrder = -5;

  // ================================================================ CUT: the Earth cut open, the tunnel through it
  const cutG = new THREE.Group();
  cutG.position.copy(CUT);
  root.add(cutG);
  const cutMat = planetMat();
  mesh(new THREE.SphereGeometry(R_CUT, 128, 80, Math.PI / 2, Math.PI * 1.5), cutMat, cutG, 0, 0, 0, false);
  const lt = layersTex();
  const faceM = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0.15 });
  mesh(new THREE.CircleGeometry(R_CUT, 96, Math.PI / 2, Math.PI), faceM, cutG, 0, 0, 0, false);
  const f2 = mesh(new THREE.CircleGeometry(R_CUT, 96, -Math.PI / 2, Math.PI), faceM, cutG, 0, 0, 0, false);
  f2.rotation.y = -Math.PI / 2;
  // the tunnel: a dark groove along the axis (where the two faces meet), from pole to pole, and a dashed line in it
  const AX = V(-0.45, 0, 0.45);
  const groove = mesh(new THREE.CylinderGeometry(0.42, 0.42, R_CUT * 2 + 1.2, 16), new THREE.MeshStandardMaterial({ color: '#2a1a30', roughness: 0.6 }), cutG, AX.x, 0, AX.z, false);
  const lineDash = dashTube(cutG, [1.02, 0.5, 0, -0.5, -1.02].map((k) => AX.clone().multiplyScalar(1.8).add(V(0, R_CUT * k, 0))), 0.26, PAL.butter, 18, 0.8);
  const markG = new THREE.Group();
  cutG.add(markG);
  const markM = new THREE.MeshStandardMaterial({ color: PAL.butter, roughness: 0.4, emissive: PAL.butter, emissiveIntensity: 0.5 });
  const mark = mesh(new THREE.SphereGeometry(1.4, 24, 16), markM, markG, 0, 0, 0, false);
  billboards.push(halo('#fff0c0', 7, markG, V(0, 0, 0), 1.3));
  const LABELS = ['12,742 KM', 'MANTLE', 'OUTER CORE', 'CENTER', '38 MIN', '2,900 KM'];
  const labels = new Map<string, THREE.Mesh>();
  for (const L of LABELS) {
    const s = sign(10, 2.4, 512, tag(L, PAL.cream, PAL.ink), cutG, V(0, 0, 0), 0, 0.3);
    s.userData.billboard = true;
    billboards.push(s);
    labels.set(L, s);
  }

  // ================================================================ the pod, the ship; the gravity arrows
  const pod = buildPod(root);
  billboards.push(...collectBillboards(pod.g));
  const ship = buildShip(root, billboards);
  const gravG = new THREE.Group();
  root.add(gravG);
  const arrowM = new THREE.MeshStandardMaterial({ color: PAL.coral, roughness: 0.5, emissive: PAL.coral, emissiveIntensity: 0.4 });
  const gravA: { o: THREE.Group; d: THREE.Vector3 }[] = [];
  // round 4: the arrows lie in a plane that turns to face the camera (v2: an arrow pointing at the lens hid Otto at 41 s)
  const dirs = Array.from({ length: 8 }, (_, i) => V(Math.cos((i / 8) * Math.PI * 2 + 0.39), Math.sin((i / 8) * Math.PI * 2 + 0.39), 0));
  for (const d of dirs) {
    const a = new THREE.Group();
    const head = mesh(new THREE.ConeGeometry(0.34, 0.65, 20), arrowM, a, 0, 1.3, 0);
    head.rotation.z = 0;
    mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), arrowM, a, 0, 0.5, 0);
    a.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    gravG.add(a);
    gravA.push({ o: a, d: d.clone().normalize() });
  }
  const gSign = sign(3.0, 0.88, 512, tag('WEIGHT: 0', PAL.butter, PAL.ink), gravG, V(0, 0, 0), 0, 0.3);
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
    gravG.quaternion.copy(cam.quaternion);
  };

  const W: World = {
    pod: pod.set,
    ship: ship.set,
    planet: (t, o = {}) => {
      pMat.uniforms.uTime.value = t;
      pMat.uniforms.uDim.value = o.dim ?? 0.8;
    },
    sky: (t, o = {}) => {
      north.holeG.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(o.holeN ?? 1))));
      south.holeG.scale.setScalar(Math.max(0.001, clamp01(o.holeS ?? 1)));
      const A = clamp01(o.air ?? 0);
      for (const w of airs) {
        w.o.visible = A > 0.01;
        w.m.uniforms.uTime.value = t;
        w.m.uniforms.uOpacity.value = A;
      }
      rig.set(t, o.heat ?? 0);
    },
    deep: (t, o) => {
      tunnel.visible = !!o;
      if (!o) return;
      tunnel.position.copy(o.at);
      const u = tunM.uniforms;
      u.uTime.value = t;
      u.uScroll.value = o.scroll;
      u.uHeat.value = o.heat;
      u.uIron.value = clamp01(o.iron);
      u.uCore.value = clamp01(o.core);
      u.uFlow.value = o.flow ?? 0;
    },
    cut: (t, o) => {
      cutG.visible = !!o && o.k > 0.01;
      if (!o || !cutG.visible) return;
      cutMat.uniforms.uTime.value = t;
      cutG.scale.setScalar(easeOutBack(clamp01(o.k)));
      markG.visible = o.marker !== null;
      if (o.marker !== null) {
        markG.position.copy(AX).multiplyScalar(2.6).add(V(0, R_CUT * o.marker, 0));
        mark.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
      }
      groove.visible = true;
      lineDash.o.visible = o.line > 0.01;
      lineDash.m.uniforms.uTime.value = t;
      lineDash.m.uniforms.uGrow.value = clamp01(o.line);
      for (const [L, s] of labels) {
        const on = o.label === L ? clamp01(o.labelK ?? 1) : 0;
        s.visible = on > 0.01;
        if (s.visible) {
          s.position.copy(AX).multiplyScalar(8).add(V(-4, R_CUT * (o.labelY ?? 0), 4));
          s.scale.setScalar(Math.max(0.01, easeOutBack(on)));
        }
      }
    },
    gravity: (o) => {
      gravG.visible = !!o && o.k > 0.01;
      if (!o || !gravG.visible) return;
      gravG.position.copy(o.pos);
      gravA.forEach((a, i) => {
        const pulse = ((o.t * 1.4 + i * 0.13) % 1) * 0.7;
        a.o.position.copy(a.d).multiplyScalar(2.1 + pulse);
        a.o.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(o.k * 1.2 - i * 0.04))));
      });
      gSign.position.set(0.5, 2.05, 1.4);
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

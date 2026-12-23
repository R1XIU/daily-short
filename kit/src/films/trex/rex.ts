// The dinosaur: our own cartoon T. rex, built in code (a big square head with round eyes, a striped pastel hide, a tuft
// of fuzz down the neck, tiny two-clawed arms). One class makes all three: the mother, her long-legged teenager and
// the X-ray view (a glassy body with the bones showing). It faces +x in its own space, feet at y 0.
//   the body    one skin lofted along a spine that is posed every frame (tail sway, neck up and down, a turn)
//   the legs    three bones each: the foot follows the gait, the ankle rolls over it, hip-knee-ankle is solved
//   the gait    'walk': more than half of each cycle on the ground, so one foot is always down; 'run': under half
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../../engine/paint';
import { clamp01, lerp, rng, smoothstep } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const INK = '#2a2230';

export interface RexSpec {
  skin: string; belly: string; stripe: string; fuzz: string;
  /** metres: hip height is 3.3 x scale for the mother's build */
  scale: number;
  /** 1 the mother's build; under 1 thinner */
  girth: number;
  /** leg length x (the teenager's are long for the body) */
  legs: number;
  /** head size x */
  head: number;
  /** eye size x */
  eye: number;
  xray?: boolean;
  seed: number;
}
export interface RexPose {
  pos: THREE.Vector3;
  /** the way it faces, radians about y (0: +x, -PI/2: +z, towards a camera in front) */
  ry: number;
  t: number;
  gait?: 'stand' | 'walk' | 'run';
  /** metres walked: drives the legs (the shot moves pos by the same amount, or the ground slides) */
  dist?: number;
  jaw?: number;
  /** the neck: -1 low (nose to the ground) .. 0 .. 0.6 high */
  neck?: number;
  yaw?: number; // the head turned, radians
  pitch?: number; // the nose up (+) or down (-), radians
  roll?: number;
  lid?: number; // 0 wide open .. 1 shut
  brow?: number; // -1 worried .. 1 angry
  look?: [number, number]; // pupils: forward/back, up/down (-1..1)
  sway?: number; // the tail's swing
  bend?: number; // the body curved sideways, radians (a turn)
  band?: boolean; // a sweatband (power walking)
  crouch?: number; // metres down
  pump?: number; // the tiny arms swing
  crack?: number; // X-ray: the shin bone cracks, 0..1
}

/** a tapered limb along +y from 0 to L, round at both ends */
function limb(r0: number, r1: number, L: number, bulge = 0) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r0), Math.sin(a) * r0)); }
  for (let i = 1; i < 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(lerp(r0, r1, u) + bulge * Math.sin(Math.PI * u), L * u)); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * r1), L + Math.sin(a) * r1)); }
  return new THREE.LatheGeometry(pts, 18);
}
/** a bone: a thin shaft with two knobs at each end */
function bone(r: number, L: number) {
  const g: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(r, r, L, 12).translate(0, L / 2, 0)];
  for (const y of [0, L]) for (const s of [-1, 1]) g.push(new THREE.SphereGeometry(r * 1.45, 12, 8).translate(0, y, s * r * 0.8));
  return mergeGeometries(g)!;
}
/** a loft along x: rings of (x, bottom y, top y, half width), square-ish; closed at both ends */
function loftX(rows: [number, number, number, number][], pow = 0.62, seg = 24) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x, y0, y1, w] of rows)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(x, (y0 + y1) / 2 + (Math.sign(s) * Math.abs(s) ** pow * (y1 - y0)) / 2, Math.sign(c) * Math.abs(c) ** pow * w);
    }
  const n = rows.length;
  for (let r = 0; r < n - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  for (const [r, flip] of [[0, false], [n - 1, true]] as [number, boolean][]) {
    const [x, y0, y1] = rows[r];
    pos.push(x, (y0 + y1) / 2, 0);
    const m = pos.length / 3 - 1;
    for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg); idx.push(...(flip ? [m, b, a] : [m, a, b])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the hide: belly along the edges (u 0 and 1), the back in the middle (u 0.5), tail to neck along v */
function hideTex(s: RexSpec) {
  return canvasTexture(1024, 2048, (c) => {
    const W = 1024, H = 2048;
    const r = rng(s.seed);
    c.fillStyle = s.skin;
    c.fillRect(0, 0, W, H);
    // scales: small soft pebbles
    for (let i = 0; i < 5200; i++) {
      const x = r() * W, y = r() * H, k = 3 + r() * 6;
      c.strokeStyle = i % 2 ? 'rgba(255,255,255,0.26)' : 'rgba(42,34,48,0.16)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, k, 0.3, Math.PI * 1.2);
      c.stroke();
    }
    // stripes from the back down the sides, wedge-shaped
    for (let k = 0; k < 19; k++) {
      const y = 70 + k * 106 + (r() - 0.5) * 30;
      const h = 30 + r() * 20;
      for (const side of [-1, 1]) {
        const reach = 190 + r() * 110;
        c.beginPath();
        c.moveTo(512, y - h);
        c.quadraticCurveTo(512 + side * reach * 0.6, y - h * 0.8, 512 + side * reach, y + 26);
        c.quadraticCurveTo(512 + side * reach * 0.55, y + h * 0.75, 512, y + h);
        c.closePath();
        c.fillStyle = s.stripe;
        c.fill();
      }
    }
    // the belly, with soft cross folds
    for (const side of [0, 1]) {
      c.fillStyle = s.belly;
      c.beginPath();
      c.moveTo(side * W, 0);
      for (let y = 0; y <= H; y += 32) c.lineTo(side ? W - 175 - 14 * Math.sin(y * 0.045) : 175 + 14 * Math.sin(y * 0.045), y);
      c.lineTo(side * W, H);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(42,34,48,0.22)';
      c.lineWidth = 5;
      for (let y = 20; y < H; y += 52) {
        c.beginPath();
        c.moveTo(side * W, y);
        c.lineTo(side ? W - 150 : 150, y + 12);
        c.stroke();
      }
    }
  });
}
const std = (color: string, rough = 0.75) => new THREE.MeshStandardMaterial({ color, roughness: rough });

// the mother's spine: x, y, half height (tail tip to the back of the head)
const SPINE: [number, number, number][] = [
  [-6.3, 3.75, 0.05], [-5.2, 3.62, 0.17], [-4.0, 3.5, 0.3], [-2.8, 3.4, 0.47], [-1.6, 3.35, 0.7], [-0.4, 3.35, 0.94],
  [0.8, 3.4, 1.06], [1.8, 3.58, 1.02], [2.5, 4.0, 0.84], [2.95, 4.55, 0.68], [3.25, 5.05, 0.6], [3.5, 5.4, 0.54],
];
const CHEST = 7; // the neck bends from here on
const RINGS = 52, SEG = 28;
const L1 = 1.5, L2 = 1.55, L3 = 0.95;
const HIP = V(0.05, 3.15, 0.66);

export class Rex {
  readonly g = new THREE.Group();
  readonly head = new THREE.Group();
  private jaw = new THREE.Group();
  private body: THREE.Mesh;
  private eyes: { eye: THREE.Object3D; pupil: THREE.Object3D; lid: THREE.Object3D; brow: THREE.Object3D; side: number }[] = [];
  private legs: { seg: THREE.Mesh[]; bones: THREE.Mesh[]; foot: THREE.Group; side: number }[] = [];
  private arms: { up: THREE.Mesh; fore: THREE.Group; side: number }[] = [];
  private band: THREE.Object3D;
  private fuzz: THREE.Mesh[] = [];
  private verts: THREE.Mesh[] = [];
  private ribs: THREE.Mesh[] = [];
  private crackM?: THREE.Group;
  /** the head's joint and the feet in world space after pose(): for labels and effects */
  headW = V(0, 0, 0);
  feetW = [V(0, 0, 0), V(0, 0, 0)];
  down = [true, true];

  constructor(readonly s: RexSpec, parent: THREE.Object3D) {
    const { g, head } = this;
    parent.add(g);
    const x = !!s.xray;
    const glass = new THREE.MeshStandardMaterial({ color: '#8fd3ff', emissive: '#4a8ad8', emissiveIntensity: 0.35, transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.4 });
    const skinM = x ? glass : std(s.skin);
    const boneM = new THREE.MeshStandardMaterial({ color: '#fbf3e4', emissive: '#cfe4ff', emissiveIntensity: 0.3, roughness: 0.6 });
    const headM = x ? boneM : skinM;
    const clawM = std(x ? '#fbf3e4' : '#fbf3e4', 0.4);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D, glassy = false) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = !glassy;
      o.receiveShadow = !glassy;
      if (glassy) o.layers.set(1);
      p.add(o);
      return o;
    };
    // ---- the body's skin
    const geo = new THREE.BufferGeometry();
    const n = RINGS * (SEG + 1);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = new Float32Array(n * 2);
    const idx: number[] = [];
    for (let r = 0; r < RINGS; r++) for (let i = 0; i <= SEG; i++) {
      const k = r * (SEG + 1) + i;
      uv[k * 2] = i / SEG;
      uv[k * 2 + 1] = r / (RINGS - 1);
      if (r < RINGS - 1 && i < SEG) { const a = k, b = k + 1, c = k + SEG + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.body = add(geo, x ? glass : new THREE.MeshStandardMaterial({ map: hideTex(s), roughness: 0.75 }), g, x);
    this.body.frustumCulled = false;
    // ---- the head: skull, jaw, teeth, eyes
    g.add(head);
    head.scale.setScalar(s.head);
    const skull = loftX([[-0.62, 0.06, 0.5, 0.3], [-0.5, 0.0, 0.68, 0.48], [-0.2, -0.03, 0.8, 0.58], [0.15, -0.03, 0.8, 0.58], [0.5, -0.02, 0.62, 0.48], [0.95, 0.0, 0.56, 0.42], [1.35, 0.0, 0.52, 0.38], [1.58, 0.02, 0.44, 0.31], [1.68, 0.08, 0.34, 0.18]]);
    add(skull, headM, head);
    head.add(this.jaw);
    this.jaw.position.set(-0.32, 0.02, 0);
    add(loftX([[-0.2, -0.36, 0.0, 0.4], [0.1, -0.4, 0.0, 0.5], [0.6, -0.34, -0.01, 0.42], [1.2, -0.29, -0.01, 0.35], [1.7, -0.24, -0.01, 0.28], [1.84, -0.16, -0.03, 0.15]]), headM, this.jaw);
    const mouthM = new THREE.MeshStandardMaterial({ color: x ? '#2a2a58' : '#c9566a', roughness: 0.6, side: THREE.DoubleSide });
    add(new THREE.BoxGeometry(1.75, 0.03, 0.6), mouthM, head).position.set(0.55, -0.035, 0);
    add(new THREE.BoxGeometry(1.7, 0.03, 0.56), mouthM, this.jaw).position.set(0.82, 0.005, 0);
    if (!x) {
      const tongue = add(new THREE.SphereGeometry(1, 16, 10), std('#f08a96', 0.5), this.jaw);
      tongue.scale.set(0.6, 0.07, 0.2);
      tongue.position.set(0.85, 0.03, 0);
    }
    const teeth: THREE.BufferGeometry[] = [], teethL: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const L = 0.17 + 0.08 * Math.sin(i * 2.1);
      teeth.push(new THREE.ConeGeometry(0.055, L, 7).rotateX(Math.PI).translate(lerp(0.15, 1.5, u), -L / 2 + 0.02, side * lerp(0.5, 0.29, u)));
      teethL.push(new THREE.ConeGeometry(0.045, L * 0.75, 7).translate(lerp(0.55, 1.72, u), L * 0.36, side * lerp(0.4, 0.22, u)));
    }
    for (const z of [-0.13, 0, 0.13]) teeth.push(new THREE.ConeGeometry(0.05, 0.16, 7).rotateX(Math.PI).translate(1.6, 0.0, z));
    const toothM = std('#fffaf0', 0.35);
    add(mergeGeometries(teeth)!, toothM, head);
    add(mergeGeometries(teethL)!, toothM, this.jaw);
    for (const side of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(0.3, 0.62, side * 0.4);
      e.rotation.y = -side * 0.5; // the eyes face forwards
      head.add(e);
      const R = 0.25 * s.eye;
      const eye = add(new THREE.SphereGeometry(R, 24, 16), x ? std('#1a1a40') : std('#fffdf6', 0.25), e);
      const pupil = add(new THREE.SphereGeometry(R * 0.5, 16, 12), new THREE.MeshStandardMaterial({ color: x ? '#1a1a40' : INK, roughness: 0.15 }), e);
      const glint = add(new THREE.SphereGeometry(R * 0.15, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), pupil);
      glint.position.set(R * 0.42, R * 0.22, 0);
      glint.visible = !x;
      const lid = add(new THREE.SphereGeometry(R * 1.08, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), headM, e);
      const brow = add(new THREE.SphereGeometry(1, 16, 10), x ? boneM : std(s.stripe), head);
      brow.scale.set(0.33, 0.075, 0.17);
      if (x) lid.visible = false;
      this.eyes.push({ eye, pupil, lid, brow, side });
      const nos = add(new THREE.SphereGeometry(0.055, 10, 8), std(INK), head);
      nos.position.set(1.52, 0.4, side * 0.2);
      nos.scale.set(1, 0.6, 0.7);
    }
    // a sweatband for power walking
    this.band = new THREE.Group();
    head.add(this.band);
    if (!x) {
      const rows = (m: number): [number, number, number, number] => [m, -0.04, 0.88, 0.64];
      add(loftX([rows(-0.3), rows(0.02)], 0.62), std('#ef7a6a'), this.band);
      add(loftX([[-0.18, -0.05, 0.895, 0.655], [-0.1, -0.05, 0.895, 0.655]], 0.62), std('#fbf3e4'), this.band);
    }
    // ---- fuzz down the neck and back: a row of soft tufts
    if (!x) for (let i = 0; i < 13; i++) {
      const f = add(new THREE.ConeGeometry(0.13, 0.55, 7).translate(0, 0.2, 0), std(s.fuzz, 0.95), g);
      this.fuzz.push(f);
    }
    if (x) {
      for (let i = 0; i < 26; i++) this.verts.push(add(new THREE.SphereGeometry(1, 12, 8), boneM, g));
      for (let i = 0; i < 9; i++) this.ribs.push(add(new THREE.TorusGeometry(1, 0.07, 6, 26), boneM, g));
    }
    // ---- legs
    const k = s.legs, w = s.girth;
    for (const side of [-1, 1]) {
      const seg = [
        add(limb(0.72 * w, 0.36 * w, L1 * k, 0.05), skinM, g, x),
        add(limb(0.38 * w, 0.18 * w, L2 * k, 0.05), skinM, g, x),
        add(limb(0.19 * w, 0.21 * w, L3 * k), skinM, g, x),
      ];
      const bones = x ? [add(bone(0.15, L1 * k), boneM, g), add(bone(0.12, L2 * k), boneM, g), add(bone(0.09, L3 * k), boneM, g)] : [];
      const foot = new THREE.Group();
      g.add(foot);
      const fs = 0.75 + 0.25 * w;
      for (const a of [-0.42, 0, 0.42]) {
        const toe = add(limb(0.17 * fs, 0.12 * fs, a === 0 ? 0.62 : 0.5), x ? boneM : skinM, foot);
        toe.rotation.set(0, -a, -Math.PI / 2 + 0.06, 'YXZ');
        toe.position.set(0, 0.17 * fs, 0);
        if (x) toe.scale.set(0.5, 1, 0.5);
        const L = a === 0 ? 0.8 : 0.68;
        const claw = add(new THREE.ConeGeometry(0.085, 0.26, 8), clawM, foot);
        claw.rotation.set(0, -a, -Math.PI / 2 - 0.25, 'YXZ');
        claw.position.set(Math.cos(a) * L, 0.13, Math.sin(a) * L);
      }
      const heel = add(new THREE.SphereGeometry(0.24 * fs, 16, 12), x ? boneM : skinM, foot);
      heel.position.set(0, 0.2, 0);
      heel.scale.set(1, 0.8, 1);
      this.legs.push({ seg, bones, foot, side });
      // ---- the tiny arms
      const up = add(limb(0.17 * w, 0.11 * w, 0.5), skinM, g, x);
      const fore = new THREE.Group();
      g.add(fore);
      add(limb(0.11 * w, 0.08 * w, 0.42), skinM, fore, x);
      for (const z of [-0.07, 0.07]) {
        const c = add(new THREE.ConeGeometry(0.05, 0.2, 7), clawM, fore);
        c.position.set(0.03, 0.56, z);
      }
      this.arms.push({ up, fore, side });
    }
    if (x) {
      this.crackM = new THREE.Group();
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4a3a').multiplyScalar(1.6) });
      for (let j = 0; j < 12; j++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.05), m);
        const a = (j / 12) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.125, 0.05 * (j % 2 ? 1 : -1), Math.sin(a) * 0.125);
        b.rotation.set(0, -a, (j % 2 ? 1 : -1) * 0.5, 'YXZ');
        this.crackM.add(b);
      }
      g.add(this.crackM);
    }
    this.g.visible = false;
  }

  pose(p: RexPose) {
    const { g, s } = this;
    g.visible = true;
    g.position.copy(p.pos);
    g.rotation.set(0, p.ry, 0);
    g.scale.setScalar(s.scale);
    const t = p.t;
    const gait = p.gait ?? 'stand';
    const lk = s.legs;
    const duty = gait === 'run' ? 0.36 : 0.62;
    const step = (gait === 'run' ? 2.5 : 2.5) * lk; // metres the body moves over a planted foot
    const cyc = ((p.dist ?? 0) / s.scale) * (duty / step);
    const lift = (lk - 1) * 3.15; // longer legs stand taller
    let bob = 0.03 * Math.sin(t * 2.1);
    if (gait === 'walk') bob = 0.09 * Math.cos(cyc * Math.PI * 4 + 0.6);
    if (gait === 'run') bob = 0.2 * Math.cos((cyc - duty / 2) * Math.PI * 4 + Math.PI) + 0.05;
    bob -= p.crouch ?? 0;
    // ---- the spine, posed
    const sw = p.sway ?? 0.35;
    const hz = gait === 'stand' ? 1.5 : cyc * Math.PI * 2;
    const neck = p.neck ?? 0;
    const bend = p.bend ?? 0;
    const na = neck * 0.95; // the neck's angle about the chest
    const pts: THREE.Vector3[] = [], rad: number[] = [];
    const cx = SPINE[CHEST][0], cy = SPINE[CHEST][1];
    SPINE.forEach(([x, y, r], i) => {
      let q = V(x, y, 0);
      if (i > CHEST) {
        const a = na * smoothstep(0, 2, i - CHEST);
        const dx = x - cx, dy = y - cy;
        q = V(cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a), 0);
      }
      // the tail: a travelling sideways wave, and a little up and down
      if (x < 0) {
        const u = -x / 6.3;
        const ph = gait === 'stand' ? t * hz : hz;
        q.z += sw * u * u * 1.9 * Math.sin(ph - u * 2.0);
        q.y += 0.12 * u * Math.sin(ph * 0.7 + 1);
      }
      if (bend) {
        const a = bend * (q.x > 0 ? q.x / 3.5 : (q.x / 6.3) * 1.2);
        const d = q.x;
        q = V(Math.cos(a) * d - Math.sin(a) * q.z, q.y, -Math.sin(a) * d * (q.x > 0 ? 1 : -1) * (q.x > 0 ? 1 : -1) + Math.cos(a) * q.z);
      }
      q.y += bob + lift;
      pts.push(q);
      const breathe = i > 4 && i < 8 ? 1 + 0.015 * Math.sin(t * 2.6) : 1;
      rad.push(r * breathe * (i >= 3 && i <= CHEST ? s.girth : lerp(1, s.girth, 0.75)));
    });
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const pa = this.body.geometry.attributes.position as THREE.BufferAttribute;
    const nA = this.body.geometry.attributes.normal as THREE.BufferAttribute;
    const m = SPINE.length - 1;
    const rAt = (u: number) => {
      const f = clamp01(u) * m, i = Math.min(m - 1, Math.floor(f)), k = f - i;
      const r0 = rad[Math.max(0, i - 1)], r1 = rad[i], r2 = rad[i + 1], r3 = rad[Math.min(m, i + 2)];
      return 0.5 * (2 * r1 + (r2 - r0) * k + (2 * r0 - 5 * r1 + 4 * r2 - r3) * k * k + (3 * r1 - r0 - 3 * r2 + r3) * k * k * k);
    };
    const frame = (u: number) => {
      const c = curve.getPoint(u), T = curve.getTangent(u).normalize();
      const Z = V(0, 0, 1).addScaledVector(T, -T.z).normalize();
      const U = Z.clone().cross(T).normalize();
      return { c, T, Z, U, r: Math.max(0.02, rAt(u)) };
    };
    for (let r = 0; r < RINGS; r++) {
      const u = r / (RINGS - 1);
      const f = frame(u);
      const d = (rAt(Math.min(1, u + 0.02)) - rAt(Math.max(0, u - 0.02))) / (0.04 * 11.5);
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2; // 0 at the belly
        const up = -Math.cos(a), sd = Math.sin(a);
        const wz = 0.8;
        const q = f.c.clone().addScaledVector(f.U, up * f.r).addScaledVector(f.Z, sd * f.r * wz);
        const k = r * (SEG + 1) + i;
        pa.setXYZ(k, q.x, q.y, q.z);
        const nn = f.U.clone().multiplyScalar(up).addScaledVector(f.Z, sd / wz).normalize().addScaledVector(f.T, -d).normalize();
        nA.setXYZ(k, nn.x, nn.y, nn.z);
      }
    }
    pa.needsUpdate = nA.needsUpdate = true;
    const q0 = new THREE.Quaternion();
    this.fuzz.forEach((o, i) => {
      const u = 0.6 + (i / 12) * 0.39;
      const f = frame(u);
      o.position.copy(f.c).addScaledVector(f.U, f.r * 0.95);
      const dir = f.U.clone().addScaledVector(f.T, -0.8 - 0.12 * Math.sin(t * 5 + i)).normalize();
      o.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      o.scale.set(1, 0.75 + 0.35 * Math.sin((i / 12) * Math.PI) + 0.12 * (i % 2), 0.7);
    });
    this.verts.forEach((o, i) => {
      const f = frame(0.02 + (i / 25) * 0.96);
      o.position.copy(f.c).addScaledVector(f.U, f.r * 0.35);
      const k = 0.06 + f.r * 0.13;
      o.scale.set(k * 1.1, k * 1.5, k);
    });
    this.ribs.forEach((o, i) => {
      const f = frame(0.5 + (i / 8) * 0.2);
      o.position.copy(f.c).addScaledVector(f.U, -f.r * 0.12);
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.Z, f.U, f.T));
      o.scale.set(f.r * 0.6, f.r * 0.74, 1);
    });
    // ---- the head
    const nf = frame(1);
    const H = this.head;
    const baseYaw = Math.atan2(-nf.T.z, Math.max(0.2, Math.hypot(nf.T.x, nf.T.y)));
    H.rotation.set(p.roll ?? 0, baseYaw * 0.6 + (p.yaw ?? 0), (p.pitch ?? 0) - 0.05 + 0.02 * Math.sin(t * 1.9), 'YZX');
    H.position.copy(nf.c).add(V(0.3, -0.22, 0).multiplyScalar(s.head));
    this.jaw.rotation.z = -(p.jaw ?? 0) * 0.75 - 0.02;
    this.band.visible = !!p.band;
    const blink = (t + s.seed * 0.37) % 3.4 < 0.1 ? 1 : 0;
    const lid = Math.max(blink, p.lid ?? 0.15);
    const lx = p.look?.[0] ?? 0, ly = p.look?.[1] ?? 0;
    for (const e of this.eyes) {
      const R = 0.25 * s.eye;
      const d = V(1, 0.55 * ly, -e.side * 0.55 * 0 + 0.6 * lx).normalize().multiplyScalar(R * 0.64);
      e.pupil.position.copy(d);
      e.lid.rotation.z = lerp(0.75, -1.35, lid); // rolls forward over the eye
      const b = p.brow ?? 0;
      e.brow.rotation.set(0, 0, -0.45 * b);
      e.brow.position.set(0.38, 0.62 + R * (0.98 - 0.22 * Math.max(0, b) + 0.2 * Math.max(0, -b)), e.side * 0.44);
    }
    // ---- the legs
    const Y = V(0, 1, 0);
    this.legs.forEach((L, li) => {
      const hip = V(HIP.x, HIP.y + bob + lift, L.side * HIP.z * lerp(1, s.girth, 0.7));
      let fx: number, fy = 0, roll = 0, alpha = 0.5;
      this.down[li] = true;
      if (gait === 'stand') {
        fx = L.side > 0 ? 0.55 : -0.25;
        alpha = L.side > 0 ? 0.42 : 0.6;
      } else {
        const ph = (((cyc + (li ? 0.5 : 0)) % 1) + 1) % 1;
        if (ph < duty) {
          const u = ph / duty;
          fx = lerp(step * 0.5, -step * 0.5, u) + 0.2;
          roll = smoothstep(0.7, 1, u) * 0.75;
          alpha = 0.3 + 0.75 * u;
        } else {
          const u = (ph - duty) / (1 - duty);
          fx = lerp(-step * 0.5, step * 0.5, 0.5 - 0.5 * Math.cos(Math.PI * u)) + 0.2;
          fy = (gait === 'run' ? 1.0 : 0.62) * lk * Math.sin(Math.PI * Math.pow(u, 0.85));
          roll = lerp(0.75, -0.25, smoothstep(0, 0.75, u)) * (1 - smoothstep(0.9, 1, u));
          alpha = lerp(1.05, 0.3, smoothstep(0.25, 1, u));
          this.down[li] = false;
        }
      }
      const toe = V(fx, fy, L.side * 0.55 * lerp(1, s.girth, 0.6));
      const l1 = L1 * lk, l2 = L2 * lk, l3 = L3 * lk;
      const mt = toe.clone().add(V(0, 0.2, 0));
      let ank = mt.clone().add(V(-Math.sin(alpha) * l3, Math.cos(alpha) * l3, 0));
      // hip-knee-ankle: the knee points forwards
      let d = ank.clone().sub(hip);
      let D = d.length();
      const max = (l1 + l2) * 0.995;
      if (D > max) { ank = hip.clone().add(d.multiplyScalar(max / D)); d = ank.clone().sub(hip); D = max; }
      const ca = clamp01((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D) * 0.5 + 0.5) * 2 - 1;
      const a = Math.acos(ca);
      const dir = d.clone().normalize();
      const perp = V(-dir.y, dir.x, 0).normalize(); // forwards of the leg's line
      const knee = hip.clone().addScaledVector(dir, Math.cos(a) * l1).addScaledVector(perp, Math.sin(a) * l1);
      const J = [hip, knee, ank, mt];
      for (let i = 0; i < 3; i++) {
        const v = J[i + 1].clone().sub(J[i]);
        const len = v.length();
        q0.setFromUnitVectors(Y, v.normalize());
        for (const o of [L.seg[i], L.bones[i]]) if (o) {
          o.position.copy(J[i]);
          o.quaternion.copy(q0);
          o.scale.set(1, len / [l1, l2, l3][i], 1);
        }
      }
      L.foot.position.set(mt.x, fy, mt.z);
      L.foot.rotation.set(0, 0, -roll);
      if (roll > 0) L.foot.position.y = fy + 0.12 * roll;
      this.feetW[li].set(mt.x, fy, mt.z);
      if (this.crackM && li === 1) {
        const v = ank.clone().sub(knee);
        this.crackM.position.copy(knee).addScaledVector(v, 0.5);
        this.crackM.quaternion.setFromUnitVectors(Y, v.normalize());
        this.crackM.visible = (p.crack ?? 0) > 0.01;
        this.crackM.scale.setScalar(0.7 + 0.5 * (p.crack ?? 0));
      }
    });
    // ---- the arms
    const af = frame(0.68);
    this.arms.forEach((A, i) => {
      const w = 0.6 * (p.pump ?? 0.15) * Math.sin((gait === 'stand' ? t * 3 : cyc * Math.PI * 2) + (i ? Math.PI : 0));
      const sh = af.c.clone().addScaledVector(af.U, -af.r * 0.35).addScaledVector(af.Z, A.side * af.r * 0.72).addScaledVector(af.T, 0.3);
      const d1 = V(0.25 + w, -1, A.side * 0.25).normalize();
      A.up.position.copy(sh);
      A.up.quaternion.setFromUnitVectors(Y, d1);
      const el = sh.clone().addScaledVector(d1, 0.5);
      A.fore.position.copy(el);
      A.fore.quaternion.setFromUnitVectors(Y, V(1, 0.1 + w * 1.4, -A.side * 0.15).normalize());
    });
    g.updateMatrixWorld(true);
    this.headW = H.getWorldPosition(V(0, 0, 0));
    for (const f of this.feetW) g.localToWorld(f);
  }
}

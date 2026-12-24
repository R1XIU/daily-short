// The Santa film's own creatures and machines: the reindeer and the sleigh (with its fire), far shooting stars, a meteor
// with a face, a snowman, and the cat who wants a cookie. Drawn from scratch; no known character is copied.
import * as THREE from 'three';
import { clamp01, lerp, rng } from '../../engine/util';
import { ball, basic, box, cyl, Draw, flat, mesh, P3, PAL, pic, V } from './setkit';
import { halo } from './sky';

const INK = PAL.ink;
export const CANDY = ['#ef7a6a', '#f5c84a', '#7cc8a4', '#a78be0', '#f58fb4', '#6fb4e4'];
const tube = (pts: number[][], r: number, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] ?? 0))), n, r, 8);

// ---------------------------------------------------------------- a gift box with its ribbon
export function gift(parent: P3, x: number, y: number, z: number, s: number, i = 0, h = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const a = CANDY[i % 6], b = i % 2 ? '#fff6e0' : '#f5dc6a';
  mesh(box(s, s * h, s, s * 0.06), flat(a), g, 0, (s * h) / 2, 0);
  mesh(box(s * 0.2, s * h * 1.02, s * 1.03, 0.005), flat(b), g, 0, (s * h) / 2, 0, false);
  mesh(box(s * 1.03, s * h * 1.02, s * 0.2, 0.005), flat(b), g, 0, (s * h) / 2, 0, false);
  for (const d of [-1, 1]) { const l = mesh(ball(s * 0.2, 12), flat(b), g, d * s * 0.2, s * h * 1.1, 0, false); l.scale.set(1.2, 0.62, 0.7); l.rotation.z = d * 0.5; }
  return g;
}

// ---------------------------------------------------------------- the reindeer (facing +x), two gallop frames
const deer = (stretch: boolean, goggles: boolean): Draw => (c, W) => {
  c.scale(W / 1000, W / 1000); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK;
  const B = '#b9804f', D = '#8f5d3a', L = '#f2ddbd';
  const leg = (x: number, y: number, kx: number, ky: number, fx: number, fy: number, col: string) => {
    for (const [w, k] of [[62, INK], [38, col]] as [number, string][]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 46; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + (fx - kx) * 0.12, fy + (fy - ky) * 0.12); c.stroke();
  };
  if (stretch) { leg(260, 640, 170, 740, 60, 820, D); leg(640, 640, 780, 730, 900, 760, D); } else { leg(270, 650, 330, 800, 250, 900, D); leg(640, 650, 600, 800, 690, 890, D); }
  // tail, body, neck
  c.beginPath(); c.ellipse(180, 500, 52, 34, -0.7, 0, 7); c.fillStyle = L; c.fill(); c.lineWidth = 16; c.stroke();
  c.beginPath(); c.moveTo(190, 560); c.bezierCurveTo(190, 440, 420, 450, 560, 470); c.bezierCurveTo(640, 440, 660, 360, 690, 280); c.lineTo(840, 330); c.bezierCurveTo(820, 470, 790, 640, 640, 690); c.bezierCurveTo(480, 740, 200, 740, 190, 560); c.closePath(); c.fillStyle = B; c.fill(); c.lineWidth = 20; c.stroke();
  c.save(); c.clip(); c.fillStyle = L; c.beginPath(); c.ellipse(440, 730, 250, 66, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(800, 520, 60, 130, 0.25, 0, 7); c.fill();
  c.fillStyle = 'rgba(250,226,190,0.75)'; for (const [x, y] of [[300, 540], [350, 500], [410, 545], [260, 590]]) { c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); } c.restore();
  if (stretch) { leg(300, 650, 230, 770, 110, 860, B); leg(690, 640, 830, 690, 960, 690, B); } else { leg(310, 660, 390, 800, 330, 910, B); leg(690, 650, 670, 800, 770, 880, B); }
  // the harness: a red strap with bells
  c.strokeStyle = INK; c.lineWidth = 48; c.beginPath(); c.moveTo(560, 468); c.quadraticCurveTo(600, 600, 560, 712); c.stroke(); c.strokeStyle = '#d8392f'; c.lineWidth = 28; c.stroke();
  c.strokeStyle = INK; c.lineWidth = 48; c.beginPath(); c.moveTo(690, 400); c.quadraticCurveTo(770, 440, 826, 420); c.stroke(); c.strokeStyle = '#d8392f'; c.lineWidth = 28; c.stroke();
  c.strokeStyle = INK; for (const [x, y] of [[592, 590], [580, 650], [588, 530], [764, 436]]) { c.beginPath(); c.arc(x, y, 18, 0, 7); c.fillStyle = '#f5c84a'; c.fill(); c.lineWidth = 9; c.stroke(); }
  // antlers
  for (const [w, k] of [[44, INK], [22, '#e8c896']] as [number, string][]) { c.strokeStyle = k; c.lineWidth = w; for (const dx of [0, 62]) { c.beginPath(); c.moveTo(734 + dx * 0.6, 214); c.quadraticCurveTo(690 + dx, 130, 640 + dx * 1.6, 50); c.moveTo(706 + dx, 152); c.quadraticCurveTo(650 + dx, 150, 600 + dx * 1.3, 120); c.moveTo(676 + dx * 1.3, 104); c.quadraticCurveTo(720 + dx, 90, 736 + dx * 1.2, 44); c.stroke(); } }
  // ear, head, muzzle, eye
  c.strokeStyle = INK; c.beginPath(); c.ellipse(660, 262, 70, 28, 0.35, 0, 7); c.fillStyle = B; c.fill(); c.lineWidth = 16; c.stroke();
  c.beginPath(); c.moveTo(690, 250); c.bezierCurveTo(740, 180, 850, 190, 880, 260); c.bezierCurveTo(960, 280, 985, 320, 970, 360); c.bezierCurveTo(950, 410, 860, 410, 800, 392); c.bezierCurveTo(710, 380, 670, 320, 690, 250); c.closePath(); c.fillStyle = B; c.fill(); c.lineWidth = 20; c.stroke();
  c.save(); c.clip(); c.fillStyle = L; c.beginPath(); c.ellipse(930, 360, 80, 52, 0.2, 0, 7); c.fill(); c.restore();
  c.beginPath(); c.ellipse(960, 318, 26, 20, 0.2, 0, 7); c.fillStyle = '#4a2c28'; c.fill(); c.lineWidth = 10; c.stroke();
  c.lineWidth = 12; c.beginPath(); c.moveTo(870, 372); c.quadraticCurveTo(910, 392, 944, 372); c.stroke();
  if (goggles) { c.lineWidth = 34; c.beginPath(); c.moveTo(690, 256); c.lineTo(800, 270); c.stroke(); c.strokeStyle = '#7a5240'; c.lineWidth = 18; c.stroke(); c.strokeStyle = INK; c.beginPath(); c.arc(816, 272, 48, 0, 7); c.fillStyle = '#e8c35a'; c.fill(); c.lineWidth = 12; c.stroke(); c.beginPath(); c.arc(816, 272, 32, 0, 7); c.fillStyle = '#a8e0f4'; c.fill(); c.lineWidth = 9; c.stroke(); }
  c.fillStyle = INK; c.beginPath(); c.ellipse(820, 272, 13, 19, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(825, 264, 5, 0, 7); c.fill();
};

// ---------------------------------------------------------------- the fire round something fast: a comet's shell
const shellMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uK: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uT; uniform float uK;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float u=vUv.y; float a=vUv.x*22.0; a = min(a, 22.0-a); // u: 0 the nose, 1 the tail; the seam mirrored
      float s=0.6*n(vec2(a*1.0,u*3.0-uT*5.0))+0.4*n(vec2(a*2.3,u*7.0-uT*9.0));
      float edge=0.42+0.62*n(vec2(a*0.9,uT*2.2));
      float cut=1.0-smoothstep(edge-0.08,edge,u);
      float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.4);
      float heat=clamp(1.15-u*1.25+0.35*(s-0.5),0.0,1.0);
      vec3 c=mix(vec3(0.85,0.12,0.06),vec3(1.0,0.45,0.08),smoothstep(0.0,0.45,heat)); c=mix(c,vec3(1.0,0.86,0.42),smoothstep(0.45,0.95,heat));
      gl_FragColor=vec4(c*(0.75+0.7*s),cut*uK*(0.16+0.95*fr)*(0.45+0.75*s)); }`,
});
/** nose at x 0, tail at x -1, radius 1 */
const shellGeo = () => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push(new THREE.Vector2(Math.max(0.001, Math.sqrt(Math.min(1, u * 5.5)) * (1 - 0.32 * u * u)), -u)); } const g = new THREE.LatheGeometry(pts, 48); g.rotateZ(-Math.PI / 2); return g; };
/** drawn flames: rows from the top to the bottom, a round nose at x 0, licking tongues at the tail, three colours nested */
class Flames {
  private ms: THREE.Mesh[] = []; private N = 110; private M = 9;
  constructor(readonly g: THREE.Group, private dz: number) {
    const { N, M } = this; const id: number[] = []; for (let i = 0; i < N; i++) for (let c = 0; c < M; c++) { const a = i * (M + 1) + c; id.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    ['#f0522e', '#ff9a3c', '#ffd964'].forEach((col, j) => { const ge = new THREE.BufferGeometry(), n = (N + 1) * (M + 1); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const no = new Float32Array(n * 3); for (let k = 0; k < n; k++) no[k * 3 + 2] = 1; ge.setAttribute('normal', new THREE.BufferAttribute(no, 3)); ge.setIndex(id); const mt = basic(col, [1.0, 1.0, 1.04][j]); mt.side = THREE.DoubleSide; const m = mesh(ge, mt, g, 0, 0, dz + j * 0.025, false); m.frustumCulled = false; this.ms.push(m); });
  }
  set(t: number, k: number, len: number, R: number) {
    const { N, M } = this; this.ms.forEach((m, j) => {
      m.visible = k > 0.06; if (!m.visible) return; const s = [1, 0.76, 0.5][j], L = len * [1, 0.84, 0.62][j] * k, r = R * s * (0.5 + 0.5 * k), n = [6, 5, 4][j], P = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= N; i++) {
        const v = i / N, w = 1 - 2 * v, q = v * n + j * 0.37, id = Math.floor(q), f = q - id, th = Math.pow(1 - Math.abs(2 * f - 1), 1.35), h = 0.55 + 0.28 * Math.sin(t * 11 + id * 2.3 + j) + 0.17 * Math.sin(t * 17.3 + id * 4.1);
        const xf = -r * 0.95 * (1 - Math.sqrt(Math.max(0, 1 - w * w))) - R * (1 - s) * 0.5, xt = Math.min(xf - 0.01, -L * (0.5 + (0.22 + 0.36 * h) * th)), yt = w * r * (0.98 - 0.16 * th) + 0.12 * r * Math.sin(t * 9 + id * 1.9) * th;
        for (let c = 0; c <= M; c++) { const u = c / M; P.setXYZ(i * (M + 1) + c, lerp(xf, xt, u), lerp(w * r, yt, u * u) + 0.06 * r * Math.sin(u * 9 - t * 15 + v * 4) * u, 0); }
      }
      P.needsUpdate = true;
    });
  }
}
export class Fire {
  readonly g = new THREE.Group();
  private mat = shellMat(); private shell: THREE.Mesh; private flames: Flames; private sparks: THREE.Mesh[] = []; private glow: THREE.Mesh;
  constructor(parent: P3, dz = -0.95) {
    parent.add(this.g); this.shell = mesh(shellGeo(), this.mat, this.g, 0, 0, 0, false); this.shell.layers.set(1); this.flames = new Flames(this.g, dz);
    for (let i = 0; i < 26; i++) this.sparks.push(mesh(ball(0.05, 6), basic(i % 2 ? '#ffd070' : '#ff9a50', 1.2), this.g, 0, 0, 0, false));
    this.glow = halo('#ff8a3c', 1, this.g, V(0, 0, dz - 0.5), 0.5);
  }
  /** the nose at this group's origin; len: nose to tail; R: the flames' radius */
  set(o: { t: number; k: number; len: number; R: number }) {
    const { t, k, len, R } = o; this.g.visible = k > 0.01; if (!this.g.visible) return;
    this.mat.uniforms.uT.value = t; this.mat.uniforms.uK.value = k * 0.3; this.shell.scale.set(len * 0.5 * (0.4 + 0.6 * k), R, R); this.flames.set(t, k, len, R);
    this.sparks.forEach((s, i) => { const u = (t * (1.3 + 0.3 * (i % 3)) + i * 0.237) % 1, a = i * 2.1; s.position.set(-len * (0.1 + 1.25 * u), Math.sin(a) * R * (0.7 + 0.5 * u), Math.cos(a) * R * 0.7); s.scale.setScalar(Math.max(0.01, k * (1.5 - 1.3 * u) * Math.min(1.6, R))); });
    this.glow.position.x = -len * 0.25; this.glow.scale.setScalar(Math.max(0.01, R * 5.2 * k * (1 + 0.04 * Math.sin(t * 17))));
  }
}

// ---------------------------------------------------------------- the sleigh, flying along +x
export interface SleighPose { pos: THREE.Vector3; t: number; size?: number; ry?: number; rz?: number; fire?: number; trail?: number; deer?: boolean; gal?: number }
export class Sleigh {
  readonly g = new THREE.Group();
  private deerA: THREE.Group; private deerB: THREE.Group;
  private frames: THREE.Mesh[][] = [];
  private fire: Fire;
  private trail: THREE.Mesh[] = [];
  private reins: THREE.Mesh[] = [];
  constructor(parent: P3) {
    parent.add(this.g); const g = this.g; g.rotation.order = 'YZX';
    const sh = new THREE.Shape(); sh.moveTo(-1.2, 1.6); sh.bezierCurveTo(-1.5, 1.52, -1.45, 0.78, -1.08, 0.44); sh.quadraticCurveTo(-0.94, 0.31, -0.62, 0.3); sh.lineTo(0.76, 0.3); sh.bezierCurveTo(1.18, 0.32, 1.4, 0.64, 1.34, 1.08); sh.bezierCurveTo(1.31, 1.26, 1.1, 1.26, 1.1, 1.08); sh.bezierCurveTo(1.1, 0.86, 0.88, 0.75, 0.62, 0.77); sh.lineTo(-0.2, 0.77); sh.bezierCurveTo(-0.62, 0.82, -0.88, 1.14, -0.95, 1.52); sh.quadraticCurveTo(-1.02, 1.64, -1.2, 1.6);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 18 }); eg.translate(0, 0, -0.55);
    mesh(eg, flat('#d3403c', 0.45), g);
    const gold = flat('#f0c24a', 0.35);
    for (const z of [-0.6, 0.6]) mesh(tube([[-1.22, 1.6, z], [-0.98, 1.5, z], [-0.72, 1.02, z], [-0.25, 0.8, z], [0.6, 0.8, z], [1.0, 0.9, z], [1.22, 1.24, z]], 0.045), gold, g);
    for (const z of [-0.48, 0.48]) { mesh(tube([[-1.6, 0.1, z], [-0.8, 0.03, z], [0.6, 0.03, z], [1.4, 0.08, z], [1.86, 0.38, z], [1.8, 0.74, z], [1.54, 0.76, z]], 0.05), gold, g); for (const x of [-0.75, 0.55]) mesh(cyl(0.035, 0.035, 0.34, 10), gold, g, x, 0.18, z); }
    // the painted side: a star and holly swirls
    pic(1.5, 0.42, 480, (c, W, H) => { const st = (x: number, y: number, R: number) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.45 : R; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#f5d060'; c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }; st(W / 2, H / 2, H * 0.42); st(W * 0.22, H * 0.52, H * 0.22); st(W * 0.78, H * 0.52, H * 0.22); for (const x of [0.08, 0.36, 0.64, 0.92]) { c.fillStyle = '#fff6e0'; c.beginPath(); c.arc(W * x, H * 0.5, 11, 0, 7); c.fill(); } }, g, -0.05, 0.55, 0.605, 0.1);
    // the sack and what sticks out of it
    const sk = mesh(ball(0.66, 28), flat('#4f9a78', 0.95), g, -1.05, 1.42, -0.06); sk.scale.set(1, 1.05, 0.82); mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 28), flat('#3f7f62', 0.95), g, -0.95, 2.02, -0.05).rotation.x = Math.PI / 2;
    gift(g, -1.2, 2.0, 0.1, 0.36, 1).rotation.z = 0.2; gift(g, -0.8, 2.04, -0.12, 0.3, 3).rotation.z = -0.25; gift(g, -1.02, 2.28, -0.05, 0.24, 5);
    const cane = mesh(tube([[0, 0], [0, 0.5], [0.08, 0.66], [0.22, 0.62], [0.24, 0.5]], 0.045), flat('#fff6f0'), g, -1.42, 2.0, 0); for (let i = 0; i < 5; i++) mesh(cyl(0.05, 0.05, 0.05, 10), flat('#d8392f'), cane, 0, 0.05 + i * 0.11, 0, false).rotation.z = 0.4;
    // the lantern on the prow
    mesh(cyl(0.02, 0.02, 0.3, 8), gold, g, 1.24, 1.4, 0); mesh(box(0.18, 0.24, 0.18, 0.05), new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffc870', emissiveIntensity: 0.9 }), g, 1.24, 1.64, 0, false); mesh(new THREE.ConeGeometry(0.15, 0.13, 4), gold, g, 1.24, 1.82, 0).rotation.y = Math.PI / 4; halo('#ffd890', 1.5, g, V(1.24, 1.64, 0.15), 0.5);
    const mk = (gog: boolean) => { const d = new THREE.Group(); g.add(d); this.frames.push([true, false].map((s) => { const p = pic(2.15, 2.15, 720, deer(s, gog), d, 0, 0.86, 0, 0.1); p.castShadow = true; (p.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; return p; })); return d; };
    this.deerA = mk(false); this.deerB = mk(true);
    for (const z of [-0.3, 0.42]) this.reins.push(mesh(tube([[0.42, 1.3, 0.25], [1.5, 1.02, z], [2.7, 1.05, z], [3.55, 1.22, z]], 0.022), flat('#7a4a30'), g, 0, 0, 0, false));
    this.reins.push(mesh(cyl(0.03, 0.03, 2.4, 8), flat('#d8392f'), g, 2.2, 0.72, 0.1)); this.reins[2].rotation.z = Math.PI / 2;
    this.fire = new Fire(g);
    for (let i = 0; i < 34; i++) { const s = mesh(ball(0.05, 8), basic(['#ffe9a8', '#ffffff', '#ffd070'][i % 3], 1.2), g, 0, 0, 0, false); this.trail.push(s); }
  }
  hide() { this.g.visible = false; }
  /** a point of the sleigh (its own metres) in the world, for whoever rides it */
  at(o: SleighPose, x: number, y: number, z: number) { const k = o.size ?? 1; return V(x, y, z).multiplyScalar(k).applyEuler(new THREE.Euler(0, o.ry ?? 0, o.rz ?? 0, 'YZX')).add(o.pos); }
  set(o: SleighPose) {
    const g = this.g, t = o.t, on = o.deer !== false; g.visible = true; g.position.copy(o.pos).sub(g.parent!.position); g.scale.setScalar(o.size ?? 1); g.rotation.set(0, o.ry ?? 0, o.rz ?? 0);
    const sp = o.gal ?? 3.4;
    [this.deerA, this.deerB].forEach((d, i) => { d.visible = on; const ph = (t * sp + i * 0.5) % 1; d.position.set(i ? 3.75 : 2.95, 0.1 + 0.12 * Math.sin(ph * Math.PI * 2), i ? 0.42 : -0.38); d.rotation.z = 0.05 * Math.sin(ph * Math.PI * 2 + 1); this.frames[i][0].visible = ph < 0.5; this.frames[i][1].visible = ph >= 0.5; });
    for (const r of this.reins) r.visible = on;
    const nose = on ? 5.5 : 2.6, k = clamp01(o.fire ?? 0); this.fire.g.position.set(nose, 1.0, 0); this.fire.set({ t, k, len: nose + 6.5, R: 2.05 });
    const tr = o.trail ?? 0; this.trail.forEach((s, i) => { const u = (t * 0.9 + i * 0.173) % 1; s.visible = tr > 0.01; s.position.set(-1.6 - 5.5 * u, 0.3 + 0.55 * Math.sin(i * 2.3 + u * 3) - 0.5 * u, 0.5 * Math.cos(i * 1.7)); s.scale.setScalar(Math.max(0.01, tr * (1.5 - 1.4 * u) * (0.6 + 0.4 * Math.sin(t * 11 + i)))); });
  }
}

// ---------------------------------------------------------------- far shooting stars: a bright head and a long tapering tail
const tailMat = (a: string, b: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv; uniform vec3 uA; uniform vec3 uB; uniform float uK; void main(){ float u=vUv.x; float w=0.08+0.92*u; float d=abs(vUv.y-0.5)*2.0/w; float a=pow(u,1.7)*smoothstep(1.0,0.0,d); gl_FragColor=vec4(mix(uB,uA,pow(u,3.0)*smoothstep(0.8,0.0,d)),a*uK); }' });
export class Star {
  readonly g = new THREE.Group(); private tail: THREE.Mesh; private m: THREE.ShaderMaterial; private hd: THREE.Mesh; private core: THREE.Mesh;
  constructor(parent: P3, a = '#fff6d8', b = '#ff9a50') { parent.add(this.g); this.m = tailMat(a, b); this.tail = mesh(new THREE.PlaneGeometry(1, 1), this.m, this.g, -0.5, 0, 0, false); this.tail.layers.set(1); this.hd = halo(b, 1, this.g, V(0, 0, 0.02), 0.9); this.core = halo('#ffffff', 1, this.g, V(0, 0, 0.04), 1.2); }
  /** pos: the head; ang: the way it flies on the screen (radians, 0 right, up positive); len, size in metres */
  set(o: { pos: THREE.Vector3; ang: number; len: number; size: number; k?: number }, cam: THREE.Vector3) {
    const k = clamp01(o.k ?? 1); this.g.visible = k > 0.01; this.g.position.copy(o.pos).sub(this.g.parent!.position); this.g.rotation.order = 'YZX'; this.g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.ang);
    this.m.uniforms.uK.value = k; this.tail.scale.set(o.len, o.size, 1); this.tail.position.x = -o.len / 2; this.hd.scale.setScalar(o.size * 2.4 * k); this.core.scale.setScalar(o.size * 0.95 * k);
  }
}

// ---------------------------------------------------------------- a small meteor with a face
export class Meteor {
  readonly g = new THREE.Group(); private faces = new Map<string, THREE.Mesh>(); private rock = new THREE.Group(); private fire: Fire; private puffs: THREE.Mesh[] = [];
  constructor(parent: P3) {
    parent.add(this.g); this.g.add(this.rock); const r = rng(4);
    const geo = new THREE.IcosahedronGeometry(0.6, 4), p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), q = 1 + 0.07 * Math.sin(v.x * 7 + 1) * Math.cos(v.y * 6) + 0.05 * Math.sin(v.z * 9 + v.y * 4); p.setXYZ(i, v.x * q, v.y * q, v.z * q); } geo.computeVertexNormals();
    mesh(geo, flat('#9a8fb4', 0.95), this.rock); for (let i = 0; i < 9; i++) { const a = r() * 6.28, b = (r() - 0.5) * 2.2, d = V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)); if (d.z > 0.45) continue; const c = mesh(ball(0.1 + 0.07 * r(), 14), flat('#7a6f98', 1), this.rock, d.x * 0.58, d.y * 0.58, d.z * 0.58, false); c.scale.setScalar(0.9); }
    const face = (k: string): Draw => (c, W) => { c.scale(W / 300, W / 300); c.lineCap = 'round'; c.strokeStyle = INK; c.fillStyle = INK; for (const x of [96, 204]) { if (k === 'happy') { c.lineWidth = 13; c.beginPath(); c.arc(x, 130, 27, Math.PI + 0.25, -0.25); c.stroke(); } else { c.beginPath(); c.arc(x, 118, 34, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 10; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x, 122, 12, 0, 7); c.fill(); } } if (k === 'happy') { c.beginPath(); c.arc(150, 168, 46, 0.1, Math.PI - 0.1); c.closePath(); c.fillStyle = '#7a2c34'; c.fill(); c.lineWidth = 10; c.stroke(); } else { c.beginPath(); c.ellipse(150, 208, 25, 34, 0, 0, 7); c.fillStyle = '#7a2c34'; c.fill(); c.lineWidth = 10; c.stroke(); } for (const x of [52, 248]) { c.fillStyle = 'rgba(240,120,130,0.9)'; c.beginPath(); c.ellipse(x, 166, 22, 13, 0, 0, 7); c.fill(); } };
    for (const k of ['happy', 'shock']) this.faces.set(k, pic(0.82, 0.82, 300, face(k), this.rock, 0, 0, 0.66, 0.3));
    this.fire = new Fire(this.g, -0.45); for (let i = 0; i < 12; i++) { if (i % 3) { this.puffs.push(halo(['#cdb8ea', '#ffc890'][i % 2], 1, this.g, V(0, 0, 0.1), 0.17)); continue; } const p = mesh(ball(0.3, 16), new THREE.MeshBasicMaterial({ color: '#ffc060', transparent: true }), this.g, 0, 0, 0, false); p.layers.set(1); this.puffs.push(p); }
  }
  hide() { this.g.visible = false; }
  /** burn 0..1: it shrinks to nothing and leaves smoke; ang: the way it flies */
  set(o: { pos: THREE.Vector3; size?: number; ang: number; fire: number; face: 'happy' | 'shock'; burn?: number; t: number; tail?: number }, cam: THREE.Vector3) {
    const k = o.size ?? 1, b = clamp01(o.burn ?? 0), s = Math.max(0.01, 1 - b * 1.25); this.g.visible = true; this.g.position.copy(o.pos).sub(this.g.parent!.position); this.g.scale.setScalar(k); this.g.rotation.order = 'YZX'; this.g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), 0);
    this.rock.visible = b < 0.8; this.rock.scale.setScalar(s); this.rock.rotation.z = 0.12 * Math.sin(o.t * 9); for (const [f, m] of this.faces) m.visible = f === o.face;
    this.fire.g.rotation.z = o.ang; this.fire.g.position.set(Math.cos(o.ang) * 0.85 * s, Math.sin(o.ang) * 0.85 * s, -0.05); this.fire.set({ t: o.t, k: o.fire * (b < 0.85 ? 1 : 0), len: o.tail ?? 5, R: 0.95 * lerp(1, 0.4, b) });
    this.puffs.forEach((p, i) => { const u = clamp01((b - 0.5) * 2.0 - (i % 4) * 0.05), a = i * 2.4, em = i % 3 === 0, q = 1 - (1 - u) * (1 - u); p.visible = u > 0.02 && u < 1; p.position.set(Math.cos(a) * q * (em ? 1.25 : 0.42), Math.sin(a) * q * (em ? 1.1 : 0.34) + 0.35 * u, 0.1 + 0.01 * i); p.scale.setScalar(Math.max(0.01, em ? 0.26 * (1 - u) : 1.1 + 1.5 * q + 0.25 * (i % 4))); (p.material as THREE.Material & { opacity: number }).opacity = em ? 1 : 0.9 * (1 - u); });
  }
}

// ---------------------------------------------------------------- a snowman (it can wave, and melt)
export function snowman(parent: P3) {
  const g = new THREE.Group(); parent.add(g); const sn = flat('#f6f8ff', 0.95), bd = new THREE.Group(); g.add(bd);
  mesh(ball(0.52, 26), sn, bd, 0, 0.45, 0); mesh(ball(0.38, 24), sn, bd, 0, 1.12, 0); const hd = new THREE.Group(); hd.position.y = 1.62; bd.add(hd); mesh(ball(0.28, 22), sn, hd);
  const face = (shock: boolean) => pic(0.46, 0.46, 200, (c) => { c.fillStyle = INK; c.strokeStyle = INK; for (const x of [62, 138]) { c.beginPath(); c.arc(x, 76, shock ? 17 : 12, 0, 7); c.fill(); if (shock) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 4, 70, 6, 0, 7); c.fill(); c.fillStyle = INK; } } if (shock) { c.beginPath(); c.ellipse(100, 152, 15, 20, 0, 0, 7); c.fill(); } else for (let i = 0; i < 5; i++) { const a = 0.45 + i * 0.56; c.beginPath(); c.arc(100 + Math.cos(a) * 46, 112 + Math.sin(a) * 38, 6.5, 0, 7); c.fill(); } }, hd, 0, 0.02, 0.29, 0.1);
  const ok = face(false), oh = face(true); const car = mesh(new THREE.ConeGeometry(0.055, 0.34, 10), flat('#f08a3c'), hd, 0.02, 0.0, 0.42); car.rotation.x = Math.PI / 2;
  mesh(cyl(0.3, 0.3, 0.04, 26), flat('#3a3450'), hd, 0, 0.24, 0); mesh(cyl(0.19, 0.2, 0.32, 24), flat('#3a3450'), hd, 0, 0.41, 0); mesh(cyl(0.205, 0.205, 0.07, 24), flat('#d8392f'), hd, 0, 0.3, 0, false);
  mesh(new THREE.TorusGeometry(0.27, 0.075, 10, 26), flat('#ef7a6a'), bd, 0, 1.4, 0).rotation.x = Math.PI / 2; mesh(box(0.15, 0.5, 0.07, 0.03), flat('#ef7a6a'), bd, 0.16, 1.18, 0.34).rotation.z = 0.1;
  for (let i = 0; i < 3; i++) mesh(ball(0.045, 10), flat(INK), bd, 0, 1.24 - i * 0.14, 0.38 + 0.01 * i, false);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.33, 1.22, 0); bd.add(a); mesh(cyl(0.022, 0.035, 0.72, 7), flat('#7a5240'), a, 0, 0.36, 0); for (const d of [-1, 1]) { const f = mesh(cyl(0.015, 0.02, 0.2, 6), flat('#7a5240'), a, d * 0.06, 0.72, 0); f.rotation.z = -d * 0.7; } return a; });
  const pud = mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#a8c8f0', roughness: 0.1 }), g, 0, 0.02, 0, false); pud.rotation.x = -Math.PI / 2;
  return (o: { t: number; melt?: number; wave?: boolean; shock?: boolean; ry?: number }) => {
    const m = clamp01(o.melt ?? 0); bd.scale.set(1 + 0.35 * m, 1 - 0.78 * m, 1 + 0.35 * m); hd.scale.set(1 / (1 + 0.35 * m), 1 / (1 - 0.62 * m), 1 / (1 + 0.35 * m)); hd.rotation.z = 0.35 * m + 0.06 * Math.sin(o.t * 2); ok.visible = !o.shock; oh.visible = !!o.shock; pud.visible = m > 0.03; pud.scale.setScalar(Math.max(0.01, 1.1 * m)); g.rotation.y = o.ry ?? 0;
    arms[0].rotation.z = 1.15; arms[1].rotation.z = o.wave ? -0.45 + 0.4 * Math.sin(o.t * 9) : -1.15;
  };
}

// ---------------------------------------------------------------- the cat (the gum film's drawing) and what she wears
export type CatMood = 'sit' | 'bat' | 'chew' | 'shock' | 'float' | 'walkA' | 'walkB' | 'wave';
const cat = (k: CatMood): Draw => (c, W) => {
  const s = W / 512; c.scale(s, s); c.lineJoin = c.lineCap = 'round';
  const F = '#f0a04a', D = '#d97a2c', L = '#fff8ee';
  const shape = (fill: string, f: () => void, lw = 13) => { c.beginPath(); f(); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); };
  const fat = (col: string, w: number, f: () => void) => { c.strokeStyle = INK; c.lineWidth = w + 22; c.beginPath(); f(); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); f(); c.stroke(); };
  const walk = k === 'walkA' || k === 'walkB'; let hx = 250, hy = 170;
  if (walk) {
    hx = 350; hy = 190; const a = k === 'walkA' ? 1 : -1;
    fat(F, 26, () => { c.moveTo(110, 300); c.bezierCurveTo(40, 270, 60, 190, 84 + a * 8, 140); });
    for (const [x, d] of [[150, -a], [330, a], [190, a], [300, -a]] as [number, number][]) fat(d === a ? F : D, 26, () => { c.moveTo(x, 350); c.lineTo(x + d * 26, 456); });
    shape(F, () => c.ellipse(235, 320, 150, 76, 0, 0, 7)); c.strokeStyle = D; c.lineWidth = 15; for (const x of [150, 200, 250]) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 8, 304); c.stroke(); }
  } else {
    fat(F, 28, () => { c.moveTo(350, 420); c.bezierCurveTo(470, 430, 470, 320, k === 'shock' ? 440 : 420, k === 'shock' ? 230 : 290); });
    shape(F, () => { c.moveTo(180, 230); c.bezierCurveTo(110, 330, 120, 470, 160, 474); c.lineTo(345, 474); c.bezierCurveTo(385, 470, 390, 330, 320, 230); c.closePath(); });
    c.fillStyle = L; c.beginPath(); c.ellipse(250, 370, 52, 84, 0, 0, 7); c.fill(); c.strokeStyle = D; c.lineWidth = 15; for (const [x, d] of [[146, 1], [354, -1]]) for (const y of [330, 375, 420]) { c.beginPath(); c.moveTo(x + (y - 330) * -0.06 * d, y); c.lineTo(x + d * 40, y + 6); c.stroke(); }
    if (k === 'float') for (const x of [205, 295]) fat(F, 30, () => { c.moveTo(x, 440); c.lineTo(x + (x - 250) * 0.5, 496); }); else for (const x of [205, 295]) shape(L, () => c.ellipse(x, 470, 40, 22, 0, 0, 7), 11);
    if (k === 'bat') fat(F, 30, () => { c.moveTo(180, 330); c.quadraticCurveTo(100, 330, 70, 270); }); if (k === 'wave') fat(F, 30, () => { c.moveTo(180, 330); c.quadraticCurveTo(80, 300, 62, 190); });
  }
  if (k === 'shock') { c.strokeStyle = INK; c.lineWidth = 10; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + (0.9 * i) / 8); c.beginPath(); c.moveTo(hx + Math.cos(a) * 138, hy + Math.sin(a) * 122); c.lineTo(hx + Math.cos(a) * 160, hy + Math.sin(a) * 144); c.stroke(); } }
  for (const d of [-1, 1]) { shape(F, () => { c.moveTo(hx + d * 112, hy - 34); c.lineTo(hx + d * 112, hy - 138); c.lineTo(hx + d * 30, hy - 92); c.closePath(); }); c.fillStyle = PAL.rose; c.beginPath(); c.moveTo(hx + d * 94, hy - 62); c.lineTo(hx + d * 95, hy - 108); c.lineTo(hx + d * 56, hy - 84); c.fill(); }
  shape(F, () => c.ellipse(hx, hy, 124, 104, 0, 0, 7)); c.strokeStyle = D; c.lineWidth = 14; for (const d of [-26, 0, 26]) { c.beginPath(); c.moveTo(hx + d, hy - 96); c.lineTo(hx + d * 0.8, hy - 60); c.stroke(); } c.fillStyle = L; c.beginPath(); c.ellipse(hx, hy + 42, 66, 46, 0, 0, 7); c.fill();
  if (k === 'chew') shape(F, () => c.ellipse(hx + 92, hy + 40, 40, 36, 0, 0, 7), 11);
  c.fillStyle = INK; c.strokeStyle = INK;
  for (const d of [-1, 1]) { const x = hx + d * 48, y = hy - 4; c.lineWidth = 11; if (k === 'shock' || k === 'float') { c.beginPath(); c.arc(x, y, 25, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 8; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } else if (k === 'chew' || k === 'wave') { c.beginPath(); c.arc(x, y + 6, 18, Math.PI + 0.2, -0.2); c.stroke(); } else { c.beginPath(); c.ellipse(x, y, 13, 21, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 4, y - 9, 5, 0, 7); c.fill(); c.fillStyle = INK; } c.lineWidth = 6; for (const w of [-8, 10]) { c.beginPath(); c.moveTo(hx + d * 74, hy + 36 + w * 0.4); c.lineTo(hx + d * 146, hy + 28 + w * 1.6); c.stroke(); } }
  c.fillStyle = '#e0607e'; c.beginPath(); c.moveTo(hx - 15, hy + 22); c.lineTo(hx + 15, hy + 22); c.lineTo(hx, hy + 39); c.fill(); c.lineWidth = 8; c.beginPath();
  if (k === 'shock') { c.ellipse(hx, hy + 64, 13, 17, 0, 0, 7); c.fillStyle = INK; c.fill(); } else { c.moveTo(hx - 27, hy + 48); c.quadraticCurveTo(hx - 12, hy + 64, hx, hy + 41); c.quadraticCurveTo(hx + 12, hy + 64, hx + 27, hy + 48); c.stroke(); }
};
export const COOKIE: Draw = (c, W) => { c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, r = W * (0.44 + 0.014 * Math.sin(a * 9)); c.lineTo(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#dca25c'; c.fill(); c.lineWidth = W * 0.05; c.strokeStyle = INK; c.stroke(); c.strokeStyle = 'rgba(255,226,170,0.8)'; c.lineWidth = W * 0.035; c.beginPath(); c.arc(W / 2, W / 2, W * 0.34, 3.4, 4.8); c.stroke(); c.fillStyle = '#5a3626'; for (const [x, y, r] of [[0.34, 0.36, 0.06], [0.62, 0.3, 0.05], [0.5, 0.54, 0.065], [0.7, 0.58, 0.055], [0.32, 0.66, 0.055], [0.56, 0.76, 0.045]]) { c.beginPath(); c.arc(W * x, W * y, W * r, 0, 7); c.fill(); } };
const HATS: Record<string, Draw> = {
  santa: (c, W, H) => { c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.moveTo(W * 0.1, H * 0.76); c.bezierCurveTo(W * 0.14, H * 0.2, W * 0.5, H * 0.02, W * 0.86, H * 0.4); c.quadraticCurveTo(W * 0.7, H * 0.4, W * 0.76, H * 0.76); c.closePath(); c.fillStyle = '#d3403c'; c.fill(); c.stroke(); c.beginPath(); c.arc(W * 0.87, H * 0.46, W * 0.095, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.beginPath(); c.roundRect(W * 0.04, H * 0.68, W * 0.78, H * 0.26, 24); c.fill(); c.stroke(); },
  elf: (c, W, H) => { c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.moveTo(W * 0.12, H * 0.8); c.bezierCurveTo(W * 0.2, H * 0.3, W * 0.4, H * 0.1, W * 0.62, H * 0.08); c.bezierCurveTo(W * 0.6, H * 0.3, W * 0.74, H * 0.5, W * 0.84, H * 0.8); c.closePath(); c.fillStyle = '#4fae7c'; c.fill(); c.stroke(); c.beginPath(); c.arc(W * 0.64, H * 0.12, W * 0.06, 0, 7); c.fillStyle = '#f5c84a'; c.fill(); c.stroke(); c.beginPath(); c.roundRect(W * 0.06, H * 0.72, W * 0.84, H * 0.2, 20); c.fillStyle = '#f5dc8a'; c.fill(); c.stroke(); },
  bow: (c, W, H) => { c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 12; c.fillStyle = '#e0466c'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(W / 2, H * 0.55); c.quadraticCurveTo(W / 2 + d * W * 0.2, H * 0.1, W / 2 + d * W * 0.44, H * 0.3); c.quadraticCurveTo(W / 2 + d * W * 0.48, H * 0.75, W / 2, H * 0.55); c.fill(); c.stroke(); } c.beginPath(); c.arc(W / 2, H * 0.54, W * 0.1, 0, 7); c.fill(); c.stroke(); },
};
export interface CatPose { pos: THREE.Vector3; size?: number; mood: CatMood; flip?: boolean; rz?: number; hat?: 'santa' | 'elf' | 'bow'; cookie?: boolean; fat?: number }
export class Cat {
  readonly g = new THREE.Group(); private moods = new Map<CatMood, THREE.Mesh>(); private hats = new Map<string, THREE.Mesh>(); private cook: THREE.Mesh;
  constructor(parent: P3) {
    parent.add(this.g);
    for (const k of ['sit', 'bat', 'chew', 'shock', 'float', 'walkA', 'walkB', 'wave'] as CatMood[]) { const m = pic(1, 1, 768, cat(k), this.g, 0, 0.47, 0, 0.12); m.castShadow = true; this.moods.set(k, m); }
    for (const k of Object.keys(HATS)) this.hats.set(k, pic(k === 'bow' ? 0.36 : 0.52, k === 'bow' ? 0.27 : 0.44, 300, HATS[k], this.g, 0, 0, 0.03, 0.12));
    this.cook = pic(0.27, 0.27, 192, COOKIE, this.g, 0, 0, 0.05, 0.12);
  }
  hide() { this.g.visible = false; }
  set(o: CatPose, cam: THREE.Vector3) {
    const g = this.g, k = o.size ?? 0.62, f = o.fat ?? 1; g.visible = true; g.position.copy(o.pos).sub(g.parent!.position); g.scale.set(k * f * (o.flip ? -1 : 1), k, k); g.rotation.set(0, Math.atan2(cam.x - o.pos.x, cam.z - o.pos.z), o.rz ?? 0);
    for (const [m, x] of this.moods) x.visible = m === o.mood; const walk = o.mood === 'walkA' || o.mood === 'walkB', hx = walk ? 0.184 : -0.012, hy = walk ? 0.6 : 0.638;
    for (const [m, x] of this.hats) { x.visible = m === o.hat; x.scale.x = 1 / f; x.position.set(hx + (m === 'bow' ? 0.14 : 0.03), hy + (m === 'bow' ? 0.2 : 0.29), 0.03); }
    this.cook.visible = !!o.cookie; this.cook.scale.x = 1 / f; this.cook.position.set(hx, hy - 0.12, 0.05);
  }
}

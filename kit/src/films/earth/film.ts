// "What Happens If You Jump Through the Earth?": Otto jumps into a tunnel from the North Pole to the South Pole (an
// original story and cast: PILES.md), in the Ricks Clips format (STYLE.md: a strange claim in the first second, "See,"
// and the background, the hero's try, the turn, the explainer, a last line as a statement; one-word captions; a camera
// always moving; 6 to 20 cuts a minute). The machinery is the Jupiter film's: Shot, join(), the camera helpers, the
// motion blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CUT, DEEP, NORTH, SOUTH, RIG, SUB_R, World } from './world';
import { CORE, DIAGRAM, EnvKind, HOT, ICE, IRON, Look, RIG as RIG_LOOK, skyLight, TRIM, TUNNEL } from './looks';
import words from './words.json';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve: 9 frames
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }
const CREEP = 0.03; // the creeping zoom (renderShot): fov shrinks by this share a second from the cut
const CREEP_MAX = 2;

// ---------------------------------------------------------------- shots
export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  /** the ocean film: a light that changes inside the shot (the sun fading with depth, the lamps coming on) */
  lookFn?: (t: number) => Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  hand?: number;
  focus?: (t: number) => number;
  part?: (t: number) => Shot;
  mix?: (t: number) => { A: Shot; B: Shot; k: number; u?: number } | null;
}
const lookOf = (s: Shot, t: number) => (s.lookFn ? s.lookFn(t) : s.look);

// ---------------------------------------------------------------- joins (the brain film's: a camera move between two
// shots instead of a cut; the light and colour blend across it)
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false, even = false, ease: (x: number) => number = easeInOutCubic): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = ease(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k);
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, db.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number; u?: number } | null => {
    if (Math.abs(t - at) < blend / 2) {
      const u = remap(t, at - blend / 2, at + blend / 2);
      return { A, B, k: easeInOutCubic(u), u: even ? u : undefined };
    }
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, lookFn: undefined, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false, even = false, ease: (x: number) => number = easeInOutCubic) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`earth: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn, even, ease));
}

// ---------------------------------------------------------------- camera helpers
function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}
/** An impact shake that dies away. */
function shake(c: Cam, t: number, t0: number, amp: number, decay = 5, hz = 26) {
  const a = t >= t0 ? amp * Math.exp(-(t - t0) * decay) : 0;
  c.pos.x += noise1(t * hz, 1) * a;
  c.pos.y += noise1(t * hz, 2) * a * 0.7;
  c.tgt.x += noise1(t * hz * 0.85, 3) * a * 1.3;
  c.tgt.y += noise1(t * hz * 0.85, 4) * a;
  return c;
}
/** One continuous camera through keyframes, Catmull-Rom with monotone timing. */
type Key = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
function keyPath(keys: Key[]) {
  const n = keys.length;
  const cp = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal');
  const ct = new THREE.CatmullRomCurve3(keys.map((k) => k.tgt), false, 'centripetal');
  const xs = keys.map((k) => k.t);
  const ys = keys.map((_, i) => i / (n - 1));
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  const u = (t: number) => {
    if (t <= xs[0]) return 0;
    if (t >= xs[n - 1]) return 1;
    let i = 0;
    while (t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const s = (t - xs[i]) / h;
    const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
  };
  const fovAt = (t: number) => {
    if (t <= xs[0]) return keys[0].fov;
    if (t >= xs[n - 1]) return keys[n - 1].fov;
    let i = 0;
    while (t > xs[i + 1]) i++;
    return lerp(keys[i].fov, keys[i + 1].fov, easeInOutCubic((t - xs[i]) / (xs[i + 1] - xs[i])));
  };
  return (t: number): Cam => {
    const k = u(t);
    return { pos: cp.getPoint(k), tgt: ct.getPoint(k), fov: fovAt(t) };
  };
}
const K = (t: number, pos: THREE.Vector3, tgt: THREE.Vector3, fov: number): Key => ({ t, pos, tgt, fov });


// ---------------------------------------------------------------- the words we cut on
const WORDS = words as Word[];
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`earth: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  hole0: at('hole'),
  through0: at('through'),
  earth0: at('Earth'),
  side0: at('side'),
  thirty0: at('thirty-eight'),
  see: at('See'),
  deepest: at('deepest'),
  twelve: at('twelve'),
  rock0: at('rock'),
  hot0: at('hot'),
  otto0: at('Otto'),
  wants: at('wants'),
  way: at('way'),
  mabel: at('Mabel'),
  drills: at('drills'),
  from: at('from'),
  north: at('North'),
  south0: at('South'),
  pole1: at('Pole', 1),
  and0: at('and'),
  pumps: at('pumps'),
  air0: at('air'),
  so0: at('so'),
  slow: at('slow'),
  otto1: at('Otto', 1),
  jumps: at('jumps'),
  within: at('Within'),
  crust: at('crust'),
  already: at('already'),
  jet: at('jet'),
  the0: at('The'),
  red: at('red'),
  then0: at('then'),
  orange: at('orange'),
  this: at('This'),
  mantle: at('mantle'),
  solid: at('solid'),
  flows: at('flows'),
  thirteen: at('Thirteen'),
  plunges: at('plunges'),
  core: at('core'),
  an0: at('an'),
  liquid: at('liquid'),
  going: at('going'),
  twenty: at('twenty-five'),
  hour: at('hour'),
  surely: at('Surely'),
  center: at('center'),
  then1: at('Then'),
  arrives: at('arrives'),
  and1: at('and', 1),
  gravity: at('gravity'),
  every: at('every'),
  once: at('once'),
  for0: at('For'),
  weighs: at('weighs'),
  but: at('But'),
  shoots: at('shoots'),
  past: at('past'),
  starts: at('starts'),
  climbing: at('climbing'),
  slowing: at('slowing'),
  thirty1: at('Thirty-eight'),
  rises: at('rises'),
  ice: at('ice'),
  south1: at('South', 1),
  stops: at('stops'),
  exactly: at('exactly'),
  top: at('top'),
  a: at('A'),
  surprised: at('surprised'),
  scientist: at('scientist'),
  if1: at('If', 1),
  grabs: at('grabs'),
  falls: at('falls'),
  back: at('back'),
  so2: at('So'),
  jump: at('jump'),
  earth1: at('Earth', 1),
  you: at('You'),
  wave: at('wave'),
  hello: at('hello'),
  fall2: at('fall', 2),
  home: at('home'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const SCI_H = 1.75;
/** Otto in the pod: feet on the cabin floor, his face in the window */
const IN_POD = V(0.04, -1.42, -0.32);
const inPod = (p: THREE.Vector3) => p.clone().add(IN_POD);
/** yaw that turns the pod's +z to look from p towards q */
const yawTo = (p: THREE.Vector3, q: THREE.Vector3) => Math.atan2(q.x - p.x, q.z - p.z);

/** a value through the story's marks, eased between them */
function through(t: number, keys: [number, number][]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, da] = keys[i];
    const [tb, db] = keys[i + 1];
    if (t <= tb) return lerp(da, db, easeInOutSine(remap(t, ta, tb)));
  }
  return keys[keys.length - 1][1];
}
/** how deep he is (km from the nearest surface), for his display */
const depthKm = (t: number) =>
  through(t, [[W.jumps, 0], [W.crust, 35], [W.red, 400], [W.orange, 800], [W.mantle, 1500], [W.plunges, 2900], [W.going, 4000], [W.surely, 5000], [W.arrives, 6371], [W.past, 6371], [W.slowing, 5600], [W.thirty1, 600], [W.stops, 0]]);
const depth = (t: number) => `${(Math.round(depthKm(t) / 10) * 10).toLocaleString('en-US')} KM`;
/** how fast (km/h) */
const speedKmh = (t: number) => through(t, [[W.jumps, 0], [W.jet, 4300], [W.plunges, 27400], [W.hour, 30500], [W.arrives, 35000], [W.past, 35000], [W.stops, 0]]);
const speed = (t: number) => `${(Math.round(speedKmh(t) / 100) * 100).toLocaleString('en-US')} KM/H`;

/** the walls rushing past (m a second, in the set's metres) and the light in them */
const wallSpeed = (t: number) => through(t, [[W.jumps, 0], [W.crust, 60], [W.plunges, 110], [W.arrives, 150], [W.past, 150], [W.thirty1, 4]]);
const SCROLL: Float32Array = (() => {
  const n = Math.ceil((W.end + 2) * 60);
  const a = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) a[i + 1] = a[i] + wallSpeed(i / 60) / 60;
  return a;
})();
const scrollAt = (t: number) => {
  const x = Math.min(Math.max(t * 60, 0), SCROLL.length - 1.001);
  const i = Math.floor(x);
  return lerp(SCROLL[i], SCROLL[i + 1], x - i);
};
function tunnel(t: number) {
  const heat = t < W.starts ? through(t, [[W.the0, 0], [W.red + 0.3, 1], [W.orange + 0.3, 2]]) : through(t, [[W.starts, 2], [W.thirty1, 0.2]]);
  const iron = t < W.starts ? smoothstep(W.plunges, W.core + 0.3, t) : 1 - smoothstep(W.starts, W.slowing + 0.2, t);
  const core = t < W.but ? smoothstep(W.then1, W.arrives + 0.3, t) : 1 - smoothstep(W.but, W.starts, t);
  const flow = smoothstep(W.solid - 0.3, W.flows, t) * (1 - smoothstep(W.thirteen, W.plunges, t));
  return { scroll: scrollAt(t), heat, iron, core, flow };
}

// ---------------------------------------------------------------- the places the shots use
/** the pod over the north hole, hovering, then dropping in at "jumps" */
const HANG = NORTH.clone().add(V(0, 2.4, 0));
function podN(t: number, t0 = W.jumps) {
  if (t < t0) return HANG.clone().add(V(0, 0.08 * Math.sin(t * 2.2), 0));
  const tau = t - t0;
  return HANG.clone().add(V(0, -(4 * tau * tau + 1.2 * tau), 0));
}
/** the hook's pod: already falling into the north hole */
const hookPod = (t: number) => HANG.clone().add(V(0, 3.2 - 3.4 * t * t, 0));
/** Mabel's ship, nose up over the hole, drilling with its thrusters */
const SHIP_AT = NORTH.clone().add(V(0.3, 10.5, -0.6));
/** the pod in the tunnel: still, a little sway (the walls do the moving) */
const podDeep = (t: number) => DEEP.clone().add(V(0.12 * Math.sin(t * 1.3), 0.1 * Math.sin(t * 0.9), 0.12 * Math.cos(t * 1.1)));
/** the south hole: the pod rising out and stopping at the top by "stops", hanging, falling back at "falls" */
const TOP_S = SOUTH.clone().add(V(0, 2.4, 0));
function podS(t: number) {
  if (t < W.stops + 0.2) {
    const k = clamp01(remap(t, W.rises - 0.6, W.stops + 0.2));
    return TOP_S.clone().add(V(0, -9 * (1 - k) * (1 - k), 0));
  }
  if (t < W.falls) return TOP_S.clone().add(V(0, 0.1 * Math.sin((t - W.stops) * 2.5), 0));
  const tau = t - W.falls;
  return TOP_S.clone().add(V(0, -(3.5 * tau * tau), 0));
}
/** the last shot: back at the top for a wave, falling home on "fall" */
function podEnd(t: number) {
  if (t < W.fall2) return TOP_S.clone().add(V(0, 0.1 * Math.sin(t * 2.5), 0));
  const tau = t - W.fall2;
  return TOP_S.clone().add(V(0, -(4 * tau * tau), 0));
}
const OTTO_ICE = NORTH.clone().add(V(-3.4, 0, 1.6));
const MABEL_ICE = NORTH.clone().add(V(3.6, 0, 2.2));
const SCI_AT = SOUTH.clone().add(V(3.4, 0, 2.4));
/** the cutaway: the camera looks into the missing quarter from x < 0, z > 0 */
const CUT_DIR = V(-0.38, 0.26, 0.89).normalize();

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const pod = (f: Film, p: THREE.Vector3, t: number, cam: THREE.Vector3, pose: Pose, o: { label?: string; value?: string; flame?: number; pitch?: number; roll?: number; up?: number } = {}) => {
    f.world.pod({ pos: p, t, label: o.label ?? 'DEPTH', value: o.value ?? depth(t), yaw: yawTo(p, cam.clone().lerp(f.core.camera.position, 1)), pitch: o.pitch, roll: o.roll, flame: o.flame });
    f.put('otto', inPod(p).add(V(0, o.up ?? 0, 0)), pose, false, { blob: false });
  };
  const deep = (t: number, f: Film, cam: THREE.Vector3, pose: Pose, o: { label?: string; value?: string; up?: number; roll?: number } = {}) => {
    const p = podDeep(t);
    f.world.deep(t, { at: p, ...tunnel(t) });
    pod(f, p, t, cam, pose, { roll: o.roll ?? 0.04 * Math.sin(t * 0.8), label: o.label, value: o.value, up: o.up });
    return p;
  };
  const cutCam = (t: number, a: number, b: number, d0: number, d1: number, look = V(0, 0, 0)): Cam => {
    const d = lerp(d0, d1, easeInOutSine(remap(t, a, b)));
    const dir = CUT_DIR.clone().applyAxisAngle(V(0, 1, 0), 0.12 * remap(t, a, b));
    const lk = look.clone().add(V(-4, 0, 0));
    return { pos: CUT.clone().addScaledVector(dir, d).add(lk), tgt: CUT.clone().add(lk), fov: 50 };
  };
  const rel = (p: THREE.Vector3, c: Cam, k = 1): Cam => ({ pos: p.clone().addScaledVector(c.pos, k), tgt: p.clone().add(c.tgt), fov: c.fov });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto drops into a hole in the ice
    {
      id: 'hook: into the hole',
      a: 0, b: W.hole0 - 0.02, look: ICE,
      hand: 0.8,
      cam: (t) => {
        const p = hookPod(t);
        return { pos: p.clone().add(move(t, 0, W.hole0, V(1.2, 2.6, 6.8), V(0.8, 1.4, 4.4), easeOutCubic)), tgt: p.clone().add(V(0, -0.4, 0)), fov: 54 };
      },
      act: (t, f) => {
        const p = hookPod(t);
        f.world.sky(t);
        pod(f, p, t, p.clone().add(V(1, 0, 5)), { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, { value: '0 KM' });
      },
    },
    {
      id: 'hook: through the middle, out the other side',
      a: W.hole0 - 0.02, b: W.see - 0.06, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.hole0, W.see, 112, 96, V(0, 0, 0)),
      act: (t, f) =>
        f.world.cut(t, {
          k: 1,
          marker: lerp(1.02, -1.02, easeInOutSine(remap(t, W.through0, W.side0 + 0.3))),
          line: 1,
          label: '38 MIN', labelK: smoothstep(W.thirty0 - 0.3, W.thirty0, t), labelY: -0.7,
        }),
    },
    // ------------------------------------------------ See: the deepest hole ever dug, 12 km, too hot
    {
      id: 'see: the deepest hole, too hot',
      a: W.see - 0.06, b: W.otto0 - 0.88, look: RIG_LOOK,
      hand: 0.6,
      cam: keyPath([
        K(W.see - 0.06, RIG.clone().add(V(-14, 2.2, 19)), RIG.clone().add(V(0, 7, 0)), 56),
        K(W.twelve, RIG.clone().add(V(-7, 3.6, 15)), RIG.clone().add(V(-2.0, 3.4, 2.8)), 52),
        K(W.rock0, RIG.clone().add(V(-5, 4.6, 9)), RIG.clone().add(V(0, 1.6, 0)), 52),
        K(W.otto0 - 0.88, RIG.clone().add(V(-4.6, 4.6, 8.0)), RIG.clone().add(V(0, 1.4, 0)), 52),
      ]),
      act: (t, f) => f.world.sky(t, { heat: smoothstep(W.rock0 - 0.2, W.hot0 + 0.2, t) }),
    },
    // round 2 (short shots): a quick insert, close over the hot hole as the steam pours out
    {
      id: 'insert: the hot hole',
      a: W.otto0 - 0.88, b: W.otto0 - 0.08, look: RIG_LOOK,
      hand: 1.0,
      cam: (t) => ({ pos: RIG.clone().add(move(t, W.otto0 - 0.88, W.otto0, V(-1.6, 2.6, 2.6), V(-1.2, 2.0, 2.0), easeInOutSine)), tgt: RIG.clone().add(V(0, 0.4, 0)), fov: 50 }),
      act: (t, f) => f.world.sky(t, { heat: smoothstep(W.rock0 - 0.2, W.hot0 + 0.2, t) }),
    },
    // ------------------------------------------------ Otto wants to go all the way; Mabel drills
    {
      id: 'Otto wants to go all the way; Mabel drills',
      a: W.otto0 - 0.08, b: W.from - 0.06, look: ICE,
      hand: 0.7,
      cam: keyPath([
        K(W.otto0 - 0.08, OTTO_ICE.clone().add(V(1.0, 1.2, 4.2)), OTTO_ICE.clone().add(V(0, 1.4, 0)), 50),
        K(W.way, OTTO_ICE.clone().add(V(1.4, 1.0, 5.0)), OTTO_ICE.clone().add(V(0.4, 1.3, 0)), 50),
        K(W.drills + 0.2, NORTH.clone().add(V(-2, 1.2, 15)), NORTH.clone().add(V(0, 5.5, 0)), 56),
        K(W.from - 0.06, NORTH.clone().add(V(-1, 0.8, 14)), NORTH.clone().add(V(0, 6, 0)), 58),
      ]),
      act: (t, f) => {
        f.world.sky(t, { holeN: smoothstep(W.drills, W.from + 0.2, t) });
        f.world.ship({ pos: SHIP_AT, t, pitch: -Math.PI / 2, yaw: 0.3, flame: smoothstep(W.mabel, W.drills, t) });
        f.put('otto', OTTO_ICE, { face: 'determined', arms: t < W.mabel ? 'point' : 'hips', look: 0.3, breath: t }, false);
        f.put('mabel', MABEL_ICE, { face: t < W.drills ? 'smirk' : 'laugh', arms: 'raise', armsFrom: 'down', armsK: smoothstep(W.mabel, W.drills, t), look: -0.3, breath: t + 1 }, false);
      },
    },
    {
      id: 'cutaway: pole to pole',
      a: W.from - 0.06, b: W.and0 - 0.06, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.from, W.and0, 104, 96),
      act: (t, f) => f.world.cut(t, { k: 1, marker: null, line: smoothstep(W.north - 0.1, W.pole1 + 0.25, t), label: '12,742 KM', labelK: smoothstep(W.south0 - 0.2, W.south0 + 0.1, t), labelY: 0 }),
    },
    // ------------------------------------------------ the air pumped out; Otto over the hole; he jumps
    {
      id: 'the air out; Otto over the hole; he jumps',
      a: W.and0 - 0.06, b: W.within - 0.06, look: ICE,
      hand: 0.7,
      cam: (t) => {
        if (t >= W.jumps) {
          const q = HANG.clone();
          const pos = q.clone().add(V(0.9, 4.8 + 1.5 * remap(t, W.jumps, W.within), 3.4));
          return { pos, tgt: podN(t).lerp(q, 0.4).add(V(0, -0.6, 0)), fov: 56 };
        }
        return keyPath([
          K(W.and0 - 0.06, NORTH.clone().add(V(3.5, 0.6, 7.5)), NORTH.clone().add(V(0, 6, 0)), 58),
          K(W.so0, NORTH.clone().add(V(3.0, 2.0, 6.5)), HANG.clone().add(V(0, 0.4, 0)), 54),
          K(W.otto1, HANG.clone().add(V(1.3, 0.9, 4.8)), HANG.clone().add(V(0, -0.3, 0)), 50),
          K(W.jumps, HANG.clone().add(V(0.9, 4.8, 3.4)), HANG.clone().add(V(0, -0.6, 0)), 56),
        ])(t);
      },
      act: (t, f) => {
        f.world.sky(t, { air: smoothstep(W.pumps - 0.1, W.air0 + 0.2, t) * (1 - smoothstep(W.slow, W.otto1, t)) });
        f.world.ship({ pos: SHIP_AT.clone().add(V(0, 6 * smoothstep(W.and0, W.slow, t), 0)), t, pitch: -Math.PI / 2, yaw: 0.3, flame: 0.2 });
        const p = podN(t);
        pod(f, p, t, p.clone().add(V(1.2, 0, 5)), { face: t < W.jumps ? 'determined' : 'shock', arms: t < W.jumps ? 'down' : 'up', look: -0.3 }, { flame: t < W.jumps ? 0.35 : 0, value: '0 KM' });
        f.put('mabel', MABEL_ICE, { face: t < W.jumps ? 'neutral' : 'shock', arms: t < W.jumps ? 'hips' : 'up', look: -0.4, breath: t + 1 }, false);
      },
    },
    // ------------------------------------------------ the crust, faster than a jet; the rock glows red, then orange
    {
      id: 'the tunnel: crust, then red, then orange',
      a: W.within - 0.06, b: W.this - 0.06, look: TUNNEL,
      lookFn: (t) => mixLook(TUNNEL, HOT, smoothstep(W.the0, W.red + 0.3, t)),
      hand: 1.0,
      cam: (t) => {
        const c = keyPath([
          K(W.within - 0.06, V(0.2, 7.5, 1.2), V(0, -1, 0), 62),
          K(W.crust, V(1.4, 2.6, 2.2), V(0, -0.2, 0), 58),
          K(W.already + 0.2, V(1.2, 0.5, 2.3), V(0.1, 0.0, 0), 50),
          K(W.red, V(-1.6, 0.1, 2.1), V(0, -0.1, 0), 54),
          K(W.this - 0.06, V(-2.0, 0.3, 1.7), V(0, -0.1, 0), 58),
        ])(t);
        return shake(rel(podDeep(t), c, 1.9), t, W.already, 0.06, 1.5, 20);
      },
      act: (t, f) => {
        const c = podDeep(t).add(V(0.3, 1, 2));
        deep(t, f, c, { face: t < W.already ? 'shock' : t < W.the0 ? 'laugh' : 'worried', arms: t < W.already ? 'up' : 'down', look: 0.3 }, t > W.already && t < W.the0 ? { label: 'SPEED', value: speed(t) } : {});
      },
    },
    {
      id: 'cutaway: the mantle',
      a: W.this - 0.06, b: W.solid - 0.12, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.this, W.solid, 70, 64, V(0, 14, 0)),
      act: (t, f) => f.world.cut(t, { k: 1, marker: lerp(0.86, 0.78, remap(t, W.this, W.solid)), line: 1, label: 'MANTLE', labelK: smoothstep(W.this, W.mantle, t), labelY: 0.72 }),
    },
    {
      id: 'the tunnel: solid stone that flows',
      a: W.solid - 0.12, b: W.thirteen - 0.06, look: HOT,
      hand: 0.7,
      cam: (t) => rel(podDeep(t), { pos: move(t, W.solid, W.thirteen, V(2.2, 0.9, 1.4), V(1.6, 1.6, 2.0), easeInOutSine), tgt: V(-0.6, 0.2, 0), fov: 58 }, 2.0),
      act: (t, f) => deep(t, f, podDeep(t).add(V(2, 1, 1.6)), { face: 'worried', arms: 'fan', phase: t, look: 0.6 }),
    },
    // ------------------------------------------------ thirteen minutes in: into the core, liquid iron
    {
      id: 'thirteen minutes in: into the core',
      a: W.thirteen - 0.06, b: W.going - 1.01, look: HOT,
      lookFn: (t) => mixLook(HOT, IRON, smoothstep(W.plunges, W.core + 0.3, t)),
      hand: 0.8,
      cam: (t) => {
        const c = keyPath([
          K(W.thirteen - 0.06, V(0.15, -0.35, 2.3), V(0.1, -0.45, 0.9), 44),
          K(W.plunges, V(0.3, -0.2, 2.6), V(0.05, -0.3, 0.6), 48),
          K(W.going - 1.01, V(-0.4, 4.5, 1.6), V(0, -3, 0), 62),
        ])(t);
        return shake(rel(podDeep(t), c), t, W.core, 0.1, 2.5, 22);
      },
      act: (t, f) => deep(t, f, podDeep(t).add(V(0.4, 0, 3)), { face: t < W.plunges ? 'worried' : 'shock', arms: t < W.plunges ? 'down' : 'up', look: -0.5 }),
    },
    {
      id: 'cutaway: an ocean of liquid iron',
      a: W.going - 1.01, b: W.going - 0.06, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.going - 1.01, W.going, 82, 76, V(0, 8, 0)),
      act: (t, f) => f.world.cut(t, { k: 1, marker: lerp(0.52, 0.46, remap(t, W.going - 1.01, W.going)), line: 1, label: 'OUTER CORE', labelK: smoothstep(W.going - 1.01, W.going - 0.75, t), labelY: 0.36 }),
    },
    // ------------------------------------------------ over 25,000 km an hour
    {
      id: 'over 25,000 km an hour',
      a: W.going - 0.06, b: W.surely - 0.06, look: IRON,
      hand: 1.2,
      cam: (t) => shake(rel(podDeep(t), { pos: move(t, W.going, W.surely, V(0.9, 0.2, 2.7), V(0.6, 0.1, 2.2), easeInOutSine), tgt: V(0.05, -0.1, 0), fov: 50 }), t, W.going, 0.08, 0.6, 24),
      act: (t, f) => deep(t, f, podDeep(t).add(V(0.4, 0, 3)), { face: 'shock', arms: 'up', look: 0.2, shake: 2 }, { label: 'SPEED', value: speed(t) }),
    },
    // ------------------------------------------------ surely the fall ends at the centre; then he arrives
    {
      id: 'surely it ends at the centre; he arrives',
      a: W.surely - 0.06, b: W.and1 - 0.06, look: IRON,
      lookFn: (t) => mixLook(IRON, CORE, smoothstep(W.then1, W.arrives + 0.3, t)),
      hand: 0.7,
      cam: (t) => {
        const c = keyPath([
          K(W.surely - 0.06, V(1.6, 1.2, 2.4), V(0, -0.2, 0), 54),
          K(W.then1, V(0.4, 6.0, 1.2), V(0, -4, 0), 60),
          K(W.and1 - 0.06, V(-1.0, 2.0, 2.4), V(0, 0, 0), 56),
        ])(t);
        return rel(podDeep(t), c, 1.8);
      },
      act: (t, f) => deep(t, f, podDeep(t).add(V(1, 1, 3)), { face: t < W.then1 ? 'smirk' : 'shock', arms: t < W.then1 ? 'hips' : 'up', look: t < W.then1 ? -0.7 : 0.3 }),
    },
    // ------------------------------------------------ gravity from every side; he weighs nothing
    {
      id: 'gravity from every side; weightless',
      a: W.and1 - 0.06, b: W.but - 0.06, look: CORE,
      hand: 0.6,
      cam: (t) => {
        const a = lerp(0.4, 1.6, easeInOutSine(remap(t, W.and1, W.but)));
        const d = lerp(7.2, 6.4, easeInOutSine(remap(t, W.and1, W.for0 + 0.4)));
        return rel(podDeep(t), { pos: V(Math.sin(a) * d, 0.4 + 0.4 * Math.sin(a), Math.cos(a) * d), tgt: V(0, 0.1, 0), fov: lerp(70, 50, easeInOutSine(remap(t, W.and1, W.for0 + 0.4))) });
      },
      act: (t, f) => {
        const a = lerp(0.4, 1.6, easeInOutSine(remap(t, W.and1, W.but)));
        const p = podDeep(t);
        const fl = smoothstep(W.for0, W.weighs + 0.3, t);
        f.world.gravity({ pos: p, k: smoothstep(W.gravity, W.every, t), t });
        deep(t, f, p.clone().add(V(Math.sin(a) * 3, 0, Math.cos(a) * 3)), { face: t < W.for0 ? 'shock' : 'laugh', arms: t < W.for0 ? 'flail' : 'up', phase: t, look: 0.2 }, { up: -0.12 * fl + 0.06 * Math.sin(t * 3) * fl, roll: 0.25 * Math.sin(t * 1.2) * fl });
      },
    },
    // ------------------------------------------------ he shoots past it
    {
      id: 'cutaway: shoots past the centre',
      a: W.but - 0.06, b: W.but + 0.89, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.but, W.but + 0.89, 70, 64),
      act: (t, f) => f.world.cut(t, { k: 1, marker: lerp(0.1, -0.16, easeInOutSine(remap(t, W.but - 0.06, W.but + 0.89))), line: 1, label: 'CENTER', labelK: smoothstep(W.but - 0.1, W.but + 0.3, t), labelY: 0.1 }),
    },
    // ------------------------------------------------ climbing, slowing the whole way
    {
      id: 'climbing, slowing down',
      a: W.but + 0.89, b: W.rises - 1.2, look: IRON,
      lookFn: (t) => mixLook(IRON, TUNNEL, smoothstep(W.slowing, W.thirty1, t)),
      hand: 0.7,
      cam: (t) => rel(podDeep(t), { pos: move(t, W.starts, W.thirty1, V(-1.6, -0.4, 2.4), V(-1.3, -0.9, 2.0), easeInOutSine), tgt: V(0, 0.0, 0), fov: 56 }, 1.9),
      act: (t, f) => deep(t, f, podDeep(t).add(V(-1.5, -1, 2)), { face: 'determined', arms: 'down', look: 0.7, tilt: 0.15 }),
    },
    {
      id: 'cutaway: 38 minutes',
      a: W.rises - 1.2, b: W.rises - 0.25, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.rises - 1.2, W.rises, 64, 58, V(0, -16, 0)),
      act: (t, f) => f.world.cut(t, { k: 1, marker: lerp(-0.9, -0.99, easeOutCubic(remap(t, W.rises - 1.2, W.rises))), line: 1, label: '38 MIN', labelK: smoothstep(W.rises - 1.2, W.rises - 0.9, t), labelY: -0.72 }),
    },
    // ------------------------------------------------ he rises out of the ice at the South Pole and stops at the top
    {
      id: 'the South Pole: he rises and stops',
      a: W.rises - 0.25, b: W.a - 0.06, look: ICE,
      hand: 0.7,
      cam: keyPath([
        K(W.rises - 0.25, SOUTH.clone().add(V(-2.5, 0.5, 6.5)), SOUTH.clone().add(V(0, 0.6, 0)), 56),
        K(W.south1, SOUTH.clone().add(V(-4.5, 1.2, 9.5)), SOUTH.clone().add(V(0, 1.6, 0)), 54),
        K(W.a - 0.06, TOP_S.clone().add(V(-1.2, 0.4, 4.6)), TOP_S.clone().add(V(0, -0.2, 0)), 50),
      ]),
      act: (t, f) => {
        f.world.sky(t);
        const p = podS(t);
        pod(f, p, t, p.clone().add(V(-1.5, 0, 5)), { face: t < W.stops ? 'shock' : 'laugh', arms: t < W.stops ? 'up' : 'wave', phase: t, look: 0.2 }, { value: depth(t) });
        f.put('sci', SCI_AT, { face: 'neutral', arms: 'down', look: -0.6, breath: t }, false);
      },
    },
    // ------------------------------------------------ a surprised scientist; nobody grabs him; he falls back
    {
      id: 'the scientist; he falls back',
      a: W.a - 0.06, b: W.so2 - 0.06, look: ICE,
      hand: 0.7,
      cam: keyPath([
        K(W.a - 0.06, SCI_AT.clone().add(V(0.6, 1.3, 3.6)), SCI_AT.clone().add(V(0, 1.4, 0)), 48),
        K(W.scientist + 0.3, SCI_AT.clone().add(V(0.4, 1.4, 3.0)), SCI_AT.clone().add(V(0, 1.45, 0)), 46),
        K(W.if1 + 0.2, SOUTH.clone().add(V(5.5, 2.6, 8.5)), TOP_S.clone().add(V(1.4, -0.4, 0)), 54),
        K(W.so2 - 0.06, SOUTH.clone().add(V(3.0, 6.5, 5.0)), SOUTH.clone().add(V(0, -1.5, 0)), 56),
      ]),
      act: (t, f) => {
        f.world.sky(t);
        const p = podS(t);
        pod(f, p, t, p.clone().add(V(2, 2, 5)), { face: t < W.falls ? 'laugh' : 'shock', arms: t < W.falls ? 'wave' : 'up', phase: t, look: 0.4 }, { value: '0 KM' });
        f.put('sci', SCI_AT, { face: t < W.falls ? 'shock' : 'worried', arms: t < W.grabs ? 'down' : 'grope', look: -0.5, shake: t < W.scientist + 0.5 ? 1.5 : 0, breath: t }, false);
      },
    },
    // ------------------------------------------------ so: back and forth for ever
    {
      id: 'cutaway: back and forth',
      a: W.so2 - 0.06, b: W.wave - 0.06, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.so2, W.wave, 98, 108),
      act: (t, f) => {
        const ph = (t - W.so2) / 3.6;
        f.world.cut(t, { k: 1, marker: -Math.cos(Math.PI * 2 * ph), line: 1, label: '38 MIN', labelK: smoothstep(W.you, W.you + 0.4, t), labelY: -0.6 });
      },
    },
    // ------------------------------------------------ wave hello, and fall home again
    {
      id: 'wave hello; fall home again',
      a: W.wave - 0.06, b: W.end, look: ICE,
      hand: 0.6,
      cam: (t) => ({ pos: TOP_S.clone().add(move(t, W.wave - 0.06, W.end, V(0.8, 1.2, 4.0), V(0.6, 5.5, 2.6), easeInOutSine)), tgt: podEnd(t).lerp(TOP_S, 0.5).add(V(0, -0.2, 0)), fov: 52 }),
      act: (t, f) => {
        f.world.sky(t);
        const p = podEnd(t);
        pod(f, p, t, TOP_S.clone().add(V(0.8, 1, 4)), { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, { value: '0 KM' });
        f.put('sci', SCI_AT, { face: 'worried', arms: 'shrug', look: -0.5, breath: t }, false);
      },
    },
  ];
  // round 5 (cuts): v4 measured 21 cuts (20.4 a minute, Ricks up to 19.9): the harder grade made the cut between the two
  // centre shots (same tunnel, same light) count. Join them into one camera move instead.
  joinAt(S, 'surely it ends at the centre', W.and1 - 0.06, 1.2, 0, false, true, easeInOutSine);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`earth: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  return S;
}
/** a point in a ship's frame (yaw only) to the world */
function localTo(origin: THREE.Vector3, yaw: number, p: THREE.Vector3) {
  return origin.clone().add(p.clone().applyAxisAngle(V(0, 1, 0), yaw));
}

/** two looks mixed inside a shot (lookFn): as blendObj, but the image-based light (one map per kind, it can't be
 *  blended) fades out and in through zero, as a join does (round 5: v2 had a cut at 28.1 s where it flipped at k 0.5) */
function mixLook(A: Look, B: Look, k: number): Look {
  const l = blendObj(A, B, k) as Look;
  if (A.envKind !== B.envKind) {
    l.envKind = k < 0.5 ? A.envKind : B.envKind;
    l.env = k < 0.5 ? A.env * (1 - 2 * k) : B.env * (2 * k - 1);
  }
  return l;
}
function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp((x[i] as number) ?? v, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ---------------------------------------------------------------- the film
type Who = 'otto' | 'mabel' | 'sci';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  snow = new Snow(5000, 9);
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private placed = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];
  private podAt: THREE.Vector3 | null = null;
  /** the snow's fall so far (m) at every 1/60 s: the integral of the looks' snowSpeed (round 3) */
  private fallTab: Float32Array;

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.snow.points);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 400;
    this.world = buildWorld(s);
    {
      const last = this.shots[this.shots.length - 1];
      const n = Math.ceil((last.b + 2) * 60);
      this.fallTab = new Float32Array(n + 1);
      for (let i = 0; i < n; i++) {
        const t = i / 60;
        this.fallTab[i + 1] = this.fallTab[i] + this.blendAt(this.shotsAt(t)[0][0], t).look.snowSpeed / 60;
      }
    }
    // remember where the pod is this frame: the dust keeps out of it
    const setPod = this.world.pod;
    this.world.pod = (st) => {
      this.podAt = st ? st.pos.clone() : null;
      setPod(st);
    };
    // the cast (PILES.md, yours): Otto and Mabel, from the brain film
    this.cast = {
      otto: new Actor({ body: '#9fd8c4', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', apron: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
      // the station's scientist (new here): a butter parka, a lilac striped beanie
      sci: new Actor({ body: '#f5dc8a', shirt: '#fbf3e4', hat: 'beanie', hatColor: '#c3b1e1', hatStripes: '#fbf3e4', hair: '#5a4038', scarf: '#9fd8c4', height: SCI_H, belly: 0.1, seed: 33 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** p: the feet; with a roll (radians, the figure turned in its own plane) p is the pivot `pivot` metres up the body */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false, o: { roll?: number; pivot?: number; blob?: boolean; sx?: number; sy?: number } = {}) {
    const a = this.cast[who];
    const roll = o.roll ?? 0;
    let q = p;
    if (roll !== 0 || o.pivot) {
      const c = this.core.camera.position;
      const yaw = Math.atan2(c.x - p.x, c.z - p.z);
      const xAxis = V(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = xAxis.multiplyScalar(-Math.sin(roll)).add(V(0, Math.cos(roll), 0));
      q = p.clone().addScaledVector(up, -(o.pivot ?? 0));
    }
    a.place(q.x, q.y, q.z, this.core.camera, flip);
    a.mesh.rotation.z = roll;
    a.mesh.scale.y = o.sy ?? 1;
    a.mesh.scale.x *= o.sx ?? 1;
    if (o.blob === false) a.blob.visible = false;
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T * 1.6 + ph) + 0.02 * Math.sin(T * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T * 2.3 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.2 < 0.09),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    // the deep's faint top light shapes the hull but casts no shadow (nothing up there to cast one)
    this.key.castShadow = look.shadows !== false;
    const [cx, cz, half, cy] = look.shadow;
    this.key.target.position.set(cx, cy ?? 0, cz);
    this.key.position.set(cx, cy ?? 0, cz).addScaledVector(look.keyDir, half * 6 + 40);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.far = half * 14 + 100;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.world.dome.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uBot.value.set(k.bottom);
    u.uNeb.value = k.neb;
    u.uNebA.value.set(k.nebA);
    u.uNebB.value.set(k.nebB);
    u.uStars.value = k.stars;
    u.uDark.value = k.dark;
    u.uDarkY.value = k.darkY;
    u.uBand.value = k.band;
    u.uBandCol.value.set(k.bandCol);
    u.uBandY.value = k.bandY;
    u.uCells.value = k.cells;
    u.uScroll.value = this.curT * 0.35; // the puffs slide up as he falls

    // marine snow round the camera
    const su = this.snow.mat.uniforms;
    this.snow.points.visible = look.snow > 0.01;
    su.uAmount.value = look.snow;
    su.uSpeed.value = 0;
    {
      const x = Math.min(Math.max(this.curT * 60, 0), this.fallTab.length - 1.001);
      const i = Math.floor(x);
      su.uFall.value = lerp(this.fallTab[i], this.fallTab[i + 1], x - i);
    }
    (su.uColor.value as THREE.Color).set(look.snowColor);
    su.uCenter.value.copy(cam.pos).lerp(cam.tgt, 0.3);
    su.uScale.value = this.core.H * 0.6 * (look.snowSize ?? 1); // v1 drafts had 0.32: the flakes were too small to see
    su.uBox.value.set(12, 9, 12);
    if (this.podAt) su.uHole.value.set(this.podAt.x, this.podAt.y, this.podAt.z, SUB_R + 0.12);
    else su.uHole.value.set(0, 0, 0, 0);
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const tc = (globalThis as { __thumbCam?: { pos: number[]; tgt: number[]; fov: number } | null }).__thumbCam;
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const held = tc ? null : handheld(shot.cam(t), t, p.hand ?? 1);
    const cam = tc ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov } : { ...held!, fov: (held!.fov ?? 50) / (1 + CREEP * Math.min(Math.max(0, t - shot.a), CREEP_MAX)) };
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.curT = t;
    // the world follows the story's clock everywhere; a shot's act sets what it shows
    const w = this.world;
    w.reset(t);
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    w.face(this.core.camera);
    w.dome.mat.uniforms.uTime.value = t;
    this.snow.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 150, // round 4 (detail): the far cloud puffs keep their outlines
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: lookOf(x, t), aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    const u = m.u ?? m.k;
    const look = blendObj(a.look, b.look, m.u !== undefined ? u * u * (3 - 2 * u) : m.k) as Look;
    // the image-based light can't be blended (one map each): fade the first out and the second in through zero
    if (a.look.envKind !== b.look.envKind) look.env = u < 0.5 ? a.look.env * (1 - 2 * u) : b.look.env * (2 * u - 1);
    return { look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...lookOf(s, t).grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat', 'gain'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}

/** For checking a camera without rendering (scripts/local/cam.mjs): the shot and camera at time t. */
export function debugCam(t: number) {
  const S = shots();
  const s = S.find((x) => t >= x.a && t < x.b) ?? S[S.length - 1];
  const c = s.cam(t);
  const fov = (c.fov ?? 50) / (1 + CREEP * Math.min(Math.max(0, t - s.a), CREEP_MAX));
  return { shot: (s.part ? s.part(t) : s).id, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)), fov };
}
/** Who stands where at t, for the caption check (scripts/local/capface.mjs): the shot's act run without drawing. */
export function debugCast(t: number) {
  const S = shots();
  const s = S.find((x) => t >= x.a && t < x.b) ?? S[S.length - 1];
  const p = s.part ? s.part(t) : s;
  const out: { who: string; pos: number[] }[] = [];
  const noop = new Proxy({}, { get: () => () => undefined });
  const fake = { put: (who: string, pos: THREE.Vector3) => out.push({ who, pos: pos.toArray() }), world: noop };
  p.act?.(t, fake as unknown as Film);
  return { a: s.a, cast: out };
}
/** The look at time t (a mix's two looks blended as the renderer does), for checking a light change without rendering. */
export function debugLook(t: number) {
  const S = shots();
  const s = S.find((x) => t >= x.a && t < x.b) ?? S[S.length - 1];
  const at = (s0: Shot): Look => {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) return lookOf(s0.part ? s0.part(t) : s0, t);
    const u = m.u ?? m.k;
    return blendObj(at(m.A), at(m.B), m.u !== undefined ? u * u * (3 - 2 * u) : m.k) as Look;
  };
  return at(s);
}

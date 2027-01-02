// "What happens if you hold in a fart?": Otto holds one in, in a silent library; a dog with a peg on its nose gets the blame (an
// original story and cast: films/25-toot/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the no-parachute film's.
// Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BED, buildWorld, CLINIC, GARDEN, GUT, JARS, LIB, PLANE, SHIP, TEST, VEIN, World } from './world';
import { BED_L, CLINIC_L, EnvKind, GARDEN_L, GUT_L, JARS_L, LIB_L, Look, PLANE_L, SHIP_L, skyLight, TEST_L, TRIM, VEIN_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`toot: no shot "${id}" with a shot after it to join`);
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


/** v4: the same move seen from the side: the camera goes round the place's middle from y0 to y1 degrees between a and b */
const orb = (o: THREE.Vector3, cam: (t: number) => Cam, a: number, b: number, y0: number, y1: number, pz = -0.2) => (t: number): Cam => {
  const c = cam(t), y = (lerp(y0, y1, easeInOutSine(remap(t, a, b))) * Math.PI) / 180, s = Math.sin(y), k = Math.cos(y);
  const r = (v: THREE.Vector3) => { const x = v.x - o.x, z = v.z - o.z - pz; return V(o.x + x * k + z * s, v.y, o.z + pz - x * s + z * k); };
  return { ...c, pos: r(c.pos), tgt: r(c.tgt) };
};

// ---------------------------------------------------------------- the words we cut on
const WORDS = words as Word[];
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`toot: no word "${s}" ${n}`); return k.s; };
const W = {
  fart: at('fart'), you1: at('you', 1), breathe: at('breathe'), poor: at('Poor'), holds: at('holds'), like: at('Like'), sub: at('subscribe'), loses: at('loses'), see: at('See'), liter: at('liter'), some: at('Some'), the0: at('The'), dinner: at('dinner'), nearly: at('Nearly'), smell: at('smell'), the1: at('The', 1), stink: at('stink'), less: at('less'),
  so0: at('So'), go0: at('go'), first: at('First'), waits: at('waits'), your: at('Your'), swells: at('swells'), hurts: at('hurts'), then: at('Then'), leaks: at('leaks'), it0: at('It'), rides: at('rides'), and1: at('and', 2), breathe1: at('breathe', 1), docs: at('Doctors'), they: at('They'), test: at('test'), to: at('to', 1), surely: at('Surely'), forever: at('forever'),
  nope: at('Nope'), when: at('When'), asleep: at('asleep'), relax: at('relax'), and2: at('And'), goes: at('goes'), its: at("It's"), plane: at('plane'), the2: at('The', 2), drops: at('drops'), grows: at('grows'), third: at('third'), sci: at('Scientists'), advice: at('advice'), just: at('Just'), go1: at('go', 1), and3: at('And', 1), fed: at('fed'), measured: at('measured'),
  they1: at('They', 1), fire: at('fire'), so1: at('So', 1), fart1: at('fart', 1), you5: at('You'), sore: at('sore'), gets: at('gets'), so2: at('So', 2), outside: at('outside'), let2: at('let', 1), go3: at('go', 3), and4: at('And', 2), dog: at('dog'), end: WORDS[WORDS.length - 1].e + 1.75,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  out: W.you1 - L, poor: W.poor - L, ask: W.like - L, liter: W.see - L, air: W.some - L, diner: W.the0 - L, jars: W.nearly - L, bad: W.the1 - L, where: W.so0 - L, wait: W.first - L, swell: W.your - L, leak: W.then - L, ride: W.it0 - L, bye: W.and1 - L, docs: W.docs - L, chart: W.to - L, surely: W.surely - L,
  nope: W.nope - L, goes: W.and2 - L, plane: W.its - L, drop: W.the2 - L, sci: W.sci - L, just: W.just - L, y69: W.and3 - L, ship: W.they1 - L, so: W.so1 - L, sore: W.you5 - L, garden: W.so2 - L, dog: W.and4 - L,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
const wag = (t: number, hz = 5, a = 0.03) => a * Math.sin(t * hz);
type Put = Parameters<Film['put']>;
/** little stars bursting from a point, once, from t0 */
const burst = (f: Film, t: number, t0: number, o: THREE.Vector3, k = 1, n = 14, R = 0.9) => { const u = (t - t0) / 0.6; if (u > 0 && u < 1) f.world.sparks(0, n, 0, 0, (_, i) => { const a = i * 2.4, r = R * (0.5 + 0.5 * ((i * 0.618) % 1)) * easeOutCubic(u); return [P(o, r * Math.cos(a), r * Math.sin(a), 0.1), k * (1 - u), i]; }); };
/** the gas on its way out of a mouth: it grows along a path */
const puffOut = (f: Film, t: number, t0: number, i: number, a: THREE.Vector3, b: THREE.Vector3, d: number, size: number, mood: 'grin' | 'case' | 'wink' | 'wide' | 'calm' = 'grin', hue = 0) => { const u = remap(t, t0, t0 + d); if (t < t0) return; const k = easeOutCubic(u), p = a.clone().lerp(b, k); p.y += 0.05 * Math.sin(t * 4 + i); f.world.gas(i, hue, { pos: p, mood, size: size * (0.15 + 0.85 * k), rz: 0.1 * Math.sin(t * 3 + i) }); };
/** the two readers at their tables */
const readers = (f: Film, t: number, mood: 'read' | 'look' | 'gasp') => { f.world.man(1, { pos: P(LIB, -1.75, 0.72, -1.6), mood, size: 1.2, rz: wag(t, mood === 'gasp' ? 14 : 2, 0.03) }); f.world.man(2, { pos: P(LIB, 1.8, 0.72, -1.7), mood, size: 1.2, rz: wag(t + 1, mood === 'gasp' ? 15 : 2, 0.03), flip: mood === 'look' }); };
/** the passengers of the back row */
const row = (f: Film, t: number, mood: 'bored' | 'ease' | 'read' | 'gasp', guestIn = false) => { f.world.dog({ pos: P(PLANE, -0.78, 0, 0.95), mood: 'peg', size: 0.78, rz: wag(t, 4) }); [[0, -1.22], [1, 1.22], [3, 2.44], [2, -2.44]].forEach(([i, x], n) => (guestIn && n === 1) || f.world.man(i, { pos: P(PLANE, x, 0.5, -0.45), mood: mood === 'bored' && n === 1 ? 'read' : mood, size: 1.22, rz: wag(t + i, 2, 0.02) })); };
const squirm = (t: number, k = 1) => 0.07 * k * Math.sin(t * 13);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook
    {
      id: 'lib: holding', a: 0, b: N.out, look: LIB_L, hand: 1.2,
      cam: orb(LIB, path(LIB, [[0, [0.5, 1.9, 5.1], [0.02, 1.55, 0], 50], [N.out, [0.2, 1.8, 4.3], [0.02, 1.5, 0], 50]]), 0, N.out, 20, 6),
      act: (t, f) => { f.world.lib({ t }); readers(f, t, 'look'); f.put('otto', P(LIB, 0.2, 0, 0.3), { face: 'determined', arms: 'belly', lean: squirm(t), squash: 0.95 + 0.03 * Math.sin(t * 11), tears: 0.7 } as Pose); f.world.dog({ pos: P(LIB, -0.72, 0, 0.55), mood: 'wide', size: 0.95, rz: wag(t, 5) }); },
    },
    {
      id: 'lib: out of his mouth', a: N.out, b: N.poor, look: LIB_L, hand: 0.9,
      cam: orb(LIB, path(LIB, [[N.out, [-0.3, 1.7, 3.6], [0.0, 1.62, 0], 50], [N.poor, [0.0, 1.7, 3.3], [0.0, 1.62, 0], 50]]), N.out, N.poor, -16, -4),
      act: (t, f) => { f.world.lib({ t }); f.put('otto', P(LIB, -0.38, 0, 0.1), { face: 'neutral', arms: 'down', look: 0.8, turn: 0.4, talk: t > W.breathe - 0.35 ? 4 : undefined }); puffOut(f, t, W.breathe - 0.3, 0, P(LIB, -0.05, 1.32, 0.3), P(LIB, 0.42, 1.82, 0.35), 0.6, 0.7); puffOut(f, t, W.breathe + 0.05, 1, P(LIB, -0.05, 1.32, 0.25), P(LIB, 0.22, 2.35, 0.1), 0.6, 0.4, 'wink'); },
    },
    {
      id: 'lib: poor otto', a: N.poor, b: N.ask, look: LIB_L, hand: 0.7,
      cam: orb(LIB, path(LIB, [[N.poor, [-0.7, 2.3, 7.2], [0.0, 2.25, -1.0], 54], [N.ask, [-0.1, 1.9, 5.7], [0.0, 2.0, -0.6], 54]]), N.poor, N.ask, 26, 8),
      act: (t, f) => { const h = t > W.holds - 0.15; f.world.lib({ t }); readers(f, t, h ? 'look' : 'read'); f.put('otto', P(LIB, 0.25, 0, 0.2), { face: h ? 'determined' : 'worried', arms: 'belly', lean: squirm(t, h ? 1 : 0.4), walk: h ? t * 2 : undefined, look: Math.sin(t * 3) } as Pose); f.world.dog({ pos: P(LIB, -0.72, 0, 0.6), mood: h ? 'peg' : (t % 1.3) < 0.1 ? 'blink' : 'sit', size: 0.95, rz: wag(t, 4) }); },
    },
    // ------------------------------------------------ the early ask
    {
      id: 'lib: ask', a: N.ask, b: N.liter, look: LIB_L, hand: 0.9,
      cam: orb(LIB, path(LIB, [[N.ask, [0.4, 2.1, 5.6], [0.05, 1.95, 0], 52], [N.liter, [0.0, 2.0, 5.2], [0.05, 1.9, 0], 52]]), N.ask, N.liter, -16, -2),
      act: (t, f) => { const press = t > W.sub - 0.05 && t < W.sub + 0.6, up = easeOutCubic(remap(t, N.ask - 0.15, W.like + 0.2)), l = t > W.loses - 0.1; f.world.lib({ t, board: { pos: P(V(0, 0, 0), lerp(3.4, 0.62, up), 2.3, 0.1), k: press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1 } }); f.world.man(1, { pos: P(LIB, -1.75, 0.72, -1.6), mood: l ? 'gasp' : 'look', size: 1.2 }); f.put('otto', P(LIB, -0.72, 0, 0.3), { face: l ? 'determined' : 'laugh', arms: l ? 'belly' : 'point', look: 0.8, lean: squirm(t, l ? 1.4 : 0.2), walk: l ? t * 2.4 : undefined, talk: talk(t, !l), squash: l ? 0.94 + 0.04 * Math.sin(t * 12) : 1 } as Pose); f.world.dog({ pos: P(LIB, 0.78, 0, 0.9), mood: 'peg', size: 0.85, flip: true, rz: wag(t, 5) }); },
    },
    // ------------------------------------------------ what it is
    {
      id: 'clinic: a liter', a: N.liter, b: N.air, look: CLINIC_L, hand: 0.7,
      cam: orb(CLINIC, path(CLINIC, [[N.liter, [0.9, 2.2, 5.4], [0.3, 2.1, -0.4], 52], [N.air, [0.5, 2.1, 4.8], [0.3, 1.95, -0.4], 52]]), N.liter, N.air, 20, 4),
      act: (t, f) => { f.world.clinic({ t, liter: remap(t, N.liter - 0.1, W.liter + 0.7) }); f.put('mabel', P(CLINIC, -0.55, 0, 0.2), { face: 'neutral', arms: 'point', look: 0.8, talk: talk(t) }); burst(f, t, W.liter + 0.5, P(CLINIC, 0.95, 2.0, 0.2), 0.8, 12, 0.9); },
    },
    {
      id: 'gut: air', a: N.air, b: N.diner, look: GUT_L, hand: 0.8,
      cam: orb(GUT, path(GUT, [[N.air, [-0.4, 3.0, 6.6], [0.0, 3.6, -1.2], 54], [N.diner, [0.0, 2.6, 6.0], [0.0, 3.0, -1.0], 54]]), N.air, N.diner, -16, -2),
      act: (t, f) => { f.world.gut({ t, air: 1, diner: true }); },
    },
    {
      id: 'gut: the diner', a: N.diner, b: N.jars, look: GUT_L, hand: 0.7,
      cam: orb(GUT, path(GUT, [[N.diner, [0.7, 2.1, 5.4], [0.0, 2.1, -0.4], 52], [W.dinner, [-0.2, 1.9, 4.6], [-0.1, 1.85, -0.4], 52], [N.jars, [-0.4, 2.0, 4.8], [-0.1, 2.1, -0.4], 52]]), N.diner, N.jars, 18, 0),
      act: (t, f) => { f.world.gut({ t, diner: true, cheer: t > W.dinner + 0.5 }); for (let i = 0; i < 4; i++) puffOut(f, t, W.dinner - 0.5 + i * 0.28, i, P(GUT, -1.1 + i * 0.75, 1.75, -0.4), P(GUT, -0.95 + i * 0.62, 2.5 + 0.3 * (i % 2), -0.5), 1.0, 0.5, i % 2 ? 'wide' : 'calm', i === 2 ? 0 : 1); },
    },
    {
      id: 'jars: no smell', a: N.jars, b: N.bad, look: JARS_L, hand: 0.7,
      cam: orb(JARS, path(JARS, [[N.jars, [-0.6, 3.1, 6.3], [0.0, 3.1, -1.0], 54], [N.bad, [0.0, 3.1, 5.6], [0.1, 3.1, -1.0], 54]]), N.jars, N.bad, 20, 8),
      act: (t, f) => { f.world.jars({ t, big: 0 }); f.put('mabel', P(JARS, -0.72, 0, 0.1), { face: 'smug', arms: 'raise', look: 0.5 }); f.world.label({ text: 'NO SMELL', pos: P(JARS, 0.1, 4.5, -0.3), k: LBL(t, W.smell - 0.25), size: 0.26 }); },
    },
    {
      id: 'jars: the stinker', a: N.bad, b: N.where, look: JARS_L, hand: 0.7,
      cam: orb(JARS, path(JARS, [[N.bad, [0.0, 3.1, 5.6], [0.1, 3.1, -1.0], 54], [W.stink + 0.35, [0.5, 3.0, 2.0], [0.55, 2.9, -1.0], 50], [N.where, [0.5, 3.0, 1.8], [0.55, 2.92, -1.0], 50]]), N.bad, N.where, 8, -6),
      act: (t, f) => { f.world.jars({ t, big: easeOutCubic(remap(t, W.stink - 0.1, W.stink + 0.4)) }); f.world.label({ text: 'LESS THAN 1%', pos: P(JARS, 0.55, 3.72, -0.4), k: LBL(t, W.less), size: 0.115 }); },
    },
    // ------------------------------------------------ where does it go? it waits
    {
      id: 'lib: where', a: N.where, b: N.wait, look: LIB_L, hand: 0.8,
      cam: orb(LIB, path(LIB, [[N.where, [0.6, 1.9, 4.6], [0.0, 1.65, 0], 50], [N.wait, [0.3, 1.8, 4.2], [0.0, 1.6, 0], 50]]), N.where, N.wait, -20, -6),
      act: (t, f) => { f.world.lib({ t }); readers(f, t, 'look'); f.put('otto', P(LIB, 0.3, 0, 0.3), { face: 'worried', arms: t > W.go0 - 0.3 ? 'shrug' : 'belly', lean: squirm(t, 0.5), look: -0.6, phase: t } as Pose); f.world.dog({ pos: P(LIB, -0.72, 0, 0.5), mood: 'peg', size: 1.0, rz: wag(t, 4) }); },
    },
    {
      id: 'gut: it waits', a: N.wait, b: N.swell, look: GUT_L, hand: 0.6,
      cam: orb(GUT, path(GUT, [[N.wait, [-0.5, 2.3, 6.0], [0.05, 1.85, -0.8], 53], [N.swell, [0.0, 2.1, 5.9], [0.05, 1.75, -0.8], 53]]), N.wait, N.swell, -14, 4),
      act: (t, f) => { f.world.gut({ t, diner: false }); ([['bored', -1.15, 1], ['case', -0.35, 0], ['wide', 0.42, 1]] as const).forEach(([m, x, h], i) => f.world.gas(i, h, { pos: P(GUT, x, 1.12 + 0.04 * Math.abs(Math.sin(t * 4 + i * 1.4)), -0.3), mood: m, size: 0.86, rz: wag(t + i, 3) })); f.world.gas(3, 0, { pos: P(GUT, 1.15, 0.95, 0.0), mood: 'push', size: 0.7, rz: wag(t, 15, 0.06) }); },
    },
    {
      id: 'lib: the belly', a: N.swell, b: N.leak, look: LIB_L, hand: 0.8,
      cam: orb(LIB, (t) => shake(path(LIB, [[N.swell, [-0.4, 1.7, 4.4], [0.02, 1.5, 0], 50], [N.leak, [0.1, 1.6, 4.9], [0.02, 1.5, 0], 50]])(t), t, W.hurts, 0.05, 4), N.swell, N.leak, 20, 2),
      act: (t, f) => { const k = easeInOutCubic(remap(t, W.swells - 0.25, W.hurts)), h = t > W.hurts - 0.05; f.world.lib({ t }); readers(f, t, h ? 'gasp' : 'look'); f.put('otto', P(LIB, 0.1, 0, 0.1), { face: h ? 'shock' : 'worried', arms: 'flail', phase: t * (h ? 1.4 : 0.6), tears: h ? 1 : 0 } as Pose); f.world.belly(P(LIB, 0.1, 0.62 + 0.06 * k, 0.28), lerp(0.5, 1.22, k) * (1 + 0.025 * Math.sin(t * 15)), 0.04 * Math.sin(t * 9)); f.world.dog({ pos: P(LIB, -0.95, 0, -0.1), mood: 'wide', size: 0.95, rz: wag(t, 8) }); f.world.label({ text: 'OW', pos: P(LIB, 0.72, 2.15, 0.3), k: LBL(t, W.hurts), size: 0.24 }); },
    },
    // ------------------------------------------------ into the blood, to the lungs
    {
      id: 'vein: it leaks', a: N.leak, b: N.ride, look: VEIN_L, hand: 0.8,
      cam: orb(VEIN, path(VEIN, [[N.leak, [-0.9, 2.6, 5.0], [-0.5, 2.6, -1.4], 52], [N.ride, [-0.2, 2.5, 5.4], [-0.1, 2.3, -1.2], 52]]), N.leak, N.ride, 24, 38),
      act: (t, f) => { const u = easeInOutCubic(remap(t, W.leaks - 0.3, W.leaks + 0.7)); f.world.vein({ t, hole: true, raft: P(V(0, 0, 0), -0.1, 1.1, 0.1) }); f.world.gas(0, 0, { pos: P(VEIN, lerp(-1.0, -0.1, u), lerp(3.25, 1.85, u) + 0.5 * Math.sin(Math.PI * u), lerp(-2.5, 0.15, u)), mood: u < 0.15 ? 'push' : u < 0.95 ? 'wide' : 'grin', size: lerp(0.75, 0.95, u), rz: wag(t, 9, 0.06) }); f.world.gas(1, 1, { pos: P(VEIN, -1.0, 3.25, -2.55), mood: 'wide', size: 0.6 * remap(t, W.leaks + 0.2, W.leaks + 0.5) + 0.01 }); },
    },
    {
      id: 'vein: the ride', a: N.ride, b: N.bye, look: VEIN_L, hand: 1.0,
      cam: orb(VEIN, path(VEIN, [[N.ride, [0.5, 2.3, 5.6], [0.0, 2.3, -0.6], 54], [N.bye, [-0.2, 2.2, 5.0], [0.0, 2.15, -0.6], 54]]), N.ride, N.bye, 38, 54),
      act: (t, f) => { const r = t - N.ride, k = easeInOutCubic(remap(r, 0, 0.35)), h = easeInOutCubic(remap(r, 0.05, 0.5)), y = k * 0.1 * Math.sin(t * 5);
        f.world.vein({ t, hole: true, ride: r, raft: P(V(0, 0, 0), lerp(-0.1, 0.05, k), 1.1 + 0.02 * k + y, lerp(0.1, 0.2, k)) });
        f.world.gas(0, 0, { pos: P(VEIN, lerp(-0.1, -0.02, k), lerp(1.85, 1.98, k) + y, lerp(0.15, 0.3, k)), mood: k < 0.5 ? 'grin' : 'wink', size: lerp(0.95, 1.15, k), rz: wag(t, 5, 0.08) });
        f.world.gas(1, 1, { pos: P(VEIN, lerp(-1.0, 0.72, h), lerp(3.25, 1.72, h) + 0.45 * Math.sin(Math.PI * h) + y, lerp(-2.55, 0.1, h)), mood: 'wide', size: lerp(0.61, 0.7, h), rz: wag(t, 7, 0.08) }); },
    },
    {
      id: 'lib: bye', a: N.bye, b: N.docs, look: LIB_L, hand: 0.8,
      cam: orb(LIB, path(LIB, [[N.bye, [0.3, 1.9, 4.2], [0.05, 1.75, 0], 50], [N.docs, [0.0, 1.85, 3.9], [0.05, 1.75, 0], 50]]), N.bye, N.docs, 16, 4),
      act: (t, f) => { f.world.lib({ t }); readers(f, t, 'read'); f.put('otto', P(LIB, -0.5, 0, 0.1), { face: 'neutral', arms: 'belly', look: 0.8, turn: 0.4, talk: t > W.breathe1 - 0.3 ? 4 : undefined }); puffOut(f, t, W.breathe1 - 0.25, 0, P(LIB, -0.15, 1.32, 0.3), P(LIB, 0.38, 1.95, 0.3), 0.6, 0.88, 'case'); f.world.label({ text: 'BYE!', pos: P(LIB, 0.42, 2.62, 0.3), k: LBL(t, W.breathe1 + 0.25), size: 0.2 }); },
    },
    // ------------------------------------------------ doctors use it
    {
      id: 'clinic: the breath test', a: N.docs, b: N.chart, look: CLINIC_L, hand: 0.7,
      cam: orb(CLINIC, path(CLINIC, [[N.docs, [0.8, 2.3, 6.2], [0.3, 2.0, -0.6], 52], [N.chart, [0.4, 2.1, 5.6], [0.25, 1.82, -0.6], 52]]), N.docs, N.chart, -18, -4),
      act: (t, f) => { const b = remap(t, W.test - 0.35, W.test + 0.8); f.world.clinic({ t, blow: b }); f.world.sci({ pos: P(CLINIC, 1.15, 0, 0.55), mood: 'shrug', size: 1.55, rz: wag(t, 3) }); f.put('otto', P(CLINIC, -0.4, 0, 0.1), { face: 'blow', arms: 'hips', look: 0.6, turn: 0.4, lean: 0.06 * b, squash: 1 - 0.05 * b }); },
    },
    {
      id: 'clinic: the chart', a: N.chart, b: N.surely, look: CLINIC_L, hand: 0.7,
      cam: orb(CLINIC, path(CLINIC, [[N.chart, [0.4, 2.1, 5.6], [0.25, 1.82, -0.6], 52], [N.chart + 0.7, [-0.5, 2.7, 4.0], [-0.85, 2.55, -2.0], 52], [N.surely, [-0.7, 2.7, 3.7], [-0.88, 2.55, -2.0], 52]]), N.chart, N.surely, -4, 6),
      act: (t, f) => { f.world.clinic({ t, blow: 1 }); f.put('otto', P(CLINIC, -0.4, 0, 0.1), { face: 'blow', arms: 'hips', look: -0.6, turn: 0.4 }); f.world.sci({ pos: P(CLINIC, 1.15, 0, 0.55), mood: 'shrug', size: 1.55 }); },
    },
    // ------------------------------------------------ forever? nope
    {
      id: 'lib: forever', a: N.surely, b: N.nope, look: LIB_L, hand: 0.7,
      cam: orb(LIB, path(LIB, [[N.surely, [-0.5, 1.5, 5.0], [0.0, 1.85, 0], 50], [N.nope, [0.0, 1.5, 4.5], [0.0, 1.8, 0], 50]]), N.surely, N.nope, -22, -4),
      act: (t, f) => { f.world.lib({ t }); readers(f, t, 'read'); f.put('otto', P(LIB, 0.15, 0, 0.2), { face: 'smug', arms: 'hips', lean: squirm(t, 0.25), talk: undefined } as Pose); f.world.belly(P(LIB, 0.15, 0.62, 0.38), 0.82 * (1 + 0.03 * Math.sin(t * 15)), 0.03 * Math.sin(t * 9)); f.world.dog({ pos: P(LIB, -0.85, 0, 0.5), mood: 'blink', size: 0.95 }); f.world.label({ text: 'FOREVER?', pos: P(LIB, 0.1, 2.55, 0.3), k: LBL(t, W.forever), size: 0.24 }); },
    },
    {
      id: 'bed: asleep', a: N.nope, b: N.goes, look: BED_L, hand: 0.5,
      cam: orb(BED, path(BED, [[N.nope, [0.7, 2.6, 6.2], [0.0, 2.1, -0.8], 52], [N.goes, [0.1, 2.2, 5.1], [0.0, 1.75, -0.8], 52]]), N.nope, N.goes, 18, 6),
      act: (t, f) => { f.world.bed({ t, puff: 0, hour: 2 + 0.3 * (t - N.nope) }); f.put('otto', P(BED, -0.4, 1.2, -0.42), { face: 'sleepy', arms: 'down' }, false, { blob: false, roll: Math.PI / 2 - 0.12, pivot: 0.92, sx: 1, sy: 1 }); f.world.dog({ pos: P(BED, -0.72, 0.28, 0.9), mood: 'sleep', size: 0.95, sy: 1 + 0.03 * Math.sin(t * 2.2) }); f.world.label({ text: 'zzz', pos: P(BED, -0.75, 2.05 + 0.06 * Math.sin(t * 3), 0), k: LBL(t, W.asleep), size: 0.2 }); },
    },
    {
      id: 'bed: out it goes', a: N.goes, b: N.plane, look: BED_L, hand: 0.8,
      cam: orb(BED, (t) => shake(path(BED, [[N.goes, [0.1, 2.2, 5.1], [0.0, 1.75, -0.8], 52], [N.plane, [0.2, 2.2, 5.3], [0.05, 1.9, -0.8], 52]])(t), t, W.goes - 0.15, 0.1, 4), N.goes, N.plane, 6, -6),
      act: (t, f) => { const g = W.goes - 0.2, u = t - g, p = u > 0 ? Math.min(1, u * 9) * (0.75 + 0.25 * Math.sin(t * 30)) * Math.exp(-Math.max(0, u - 0.5) * 2) : 0; f.world.bed({ t, puff: p, hour: 3 }); f.put('otto', P(BED, -0.4, 1.2 + 0.05 * p, -0.42), { face: 'sleepy', arms: 'down' }, false, { blob: false, roll: Math.PI / 2 - 0.12, pivot: 0.92 }); f.world.dog({ pos: P(BED, -0.72, 0.28 + (u > 0 ? 0.25 * Math.exp(-u * 4) * Math.abs(Math.sin(u * 12)) : 0), 0.9), mood: u > 0.05 ? 'peg' : 'sleep', size: 0.95 }); for (let i = 0; i < 4; i++) puffOut(f, t, g + 0.06 + i * 0.12, i, P(BED, 1.0, 1.25, 0.1), P(BED, [0.35, 0.95, 0.0, 0.7][i], [2.35, 2.75, 3.0, 3.3][i], -0.2), 0.6, 0.62, (['grin', 'wink', 'wide', 'grin'] as const)[i], i % 2); },
    },
    // ------------------------------------------------ the plane
    {
      id: 'plane: worse', a: N.plane, b: N.drop, look: PLANE_L, hand: 1.0,
      cam: orb(PLANE, path(PLANE, [[N.plane, [0.9, 2.4, 5.6], [0.0, 1.85, -0.8], 54], [N.drop, [0.4, 2.1, 5.1], [0.0, 1.75, -0.8], 54]]), N.plane, N.drop, 18, 4),
      act: (t, f) => { f.world.plane({ t }); row(f, t, 'bored'); f.put('otto', P(PLANE, 0, -0.28, 0.1), { face: 'worried', arms: 'belly', lean: squirm(t, 0.6), look: Math.sin(t * 3) } as Pose, false, { blob: false }); },
    },
    {
      id: 'plane: it grows', a: N.drop, b: N.sci, look: PLANE_L, hand: 0.8,
      cam: orb(PLANE, path(PLANE, [[N.drop, [-0.5, 2.3, 5.2], [0.0, 1.72, -0.3], 52], [N.sci, [0.0, 2.0, 5.0], [0.0, 1.66, -0.3], 52]]), N.drop, N.sci, -14, -2),
      act: (t, f) => { const g = remap(t, W.drops - 0.5, W.drops + 0.5), k = easeInOutCubic(remap(t, W.grows - 0.3, W.third + 0.2)); f.world.plane({ t, gauge: 1 - g, tray: true, swell: k }); row(f, t, 'bored'); f.put('otto', P(PLANE, -0.05, -0.28, 0.1), { face: k > 0.3 ? 'shock' : 'worried', arms: 'flail', phase: t * (0.4 + k) } as Pose, false, { blob: false }); f.world.belly(P(PLANE, -0.05, 0.5, 0.34), lerp(0.6, 1.05, k) * (1 + 0.02 * Math.sin(t * 15))); f.world.label({ text: '+ 1/3', pos: P(PLANE, 0.62, 2.5, 0.3), k: LBL(t, W.third), size: 0.19 }); },
    },
    {
      id: 'plane: advice', a: N.sci, b: N.just, look: PLANE_L, hand: 0.7,
      cam: orb(PLANE, path(PLANE, [[N.sci, [0.6, 2.3, 5.4], [0.0, 1.75, -0.3], 52], [N.just, [0.2, 2.1, 5.2], [0.0, 1.7, -0.3], 52]]), N.sci, N.just, 14, 4),
      act: (t, f) => { f.world.plane({ t }); row(f, t, 'bored', true); f.put('otto', P(PLANE, 0, -0.28, -0.1), { face: 'worried', arms: 'belly', look: 0.8 } as Pose, false, { blob: false }); f.world.sci({ pos: P(PLANE, 0.82, 0, 0.45), mood: t > W.advice - 0.1 ? 'shrug' : 'hold', size: 1.62, rz: wag(t, 4) }); },
    },
    {
      id: 'plane: let it go', a: N.just, b: N.y69, look: PLANE_L, hand: 0.9,
      cam: orb(PLANE, (t) => shake(path(PLANE, [[N.just, [0.2, 2.2, 5.0], [0.0, 1.7, -0.3], 52], [N.y69, [-0.2, 2.2, 5.6], [0.0, 1.9, -0.3], 52]])(t), t, W.go1, 0.06, 3), N.just, N.y69, 4, -8),
      act: (t, f) => { const g = t > W.go1 - 0.15; f.world.plane({ t, free: g }); row(f, t, g ? 'ease' : 'bored', true); f.put('otto', P(PLANE, 0, -0.28, -0.1), { face: g ? 'laugh' : 'worried', arms: g ? 'up' : 'belly' } as Pose, false, { blob: false }); f.world.sci({ pos: P(PLANE, 0.82, 0, 0.45), mood: 'shrug', size: 1.62, rz: wag(t, 4) }); for (let i = 0; i < 6; i++) puffOut(f, t, W.go1 - 0.15 + i * 0.05, i, P(PLANE, -1.3 + i * 0.45, 0.9, 0.2), P(PLANE, -1.15 + i * 0.45, 2.5 + 0.4 * (i % 2), 0.0), 0.55, 0.55, (['grin', 'wink', 'calm'] as const)[i % 3], i % 2); },
    },
    // ------------------------------------------------ 1969
    {
      id: 'test: space food', a: N.y69, b: N.ship, look: TEST_L, hand: 0.7,
      cam: orb(TEST, path(TEST, [[N.y69, [-0.5, 2.5, 6.6], [0.0, 2.5, -0.8], 54], [W.fed, [-0.2, 2.1, 5.7], [0.0, 2.12, -0.8], 54], [N.ship, [0.2, 2.4, 6.0], [0.05, 2.5, -0.8], 54]]), N.y69, N.ship, 18, -6),
      act: (t, f) => { const m = t > W.measured - 0.15; f.world.test({ t, gas: easeOutCubic(remap(t, W.measured - 0.1, W.measured + 0.6)) }); [0, 1, 3].forEach((i, n) => f.world.man(i, { pos: P(TEST, -1.15 + n * 1.15, 0.72, -0.72), mood: m ? 'gasp' : Math.sin(t * 5 + n * 2) > -0.3 ? 'tube' : 'bored', size: 1.28, rz: wag(t + n, m ? 12 : 3) })); f.world.dog({ pos: P(TEST, 0.55, 0, 0.75), mood: m ? 'peg' : 'sit', size: 0.9, rz: wag(t, 4) }); f.world.label({ text: '1969', pos: P(TEST, 0.05, 2.72, 0.2), k: LBL(t, N.y69 + 0.5) * (1 - remap(t, W.measured - 0.5, W.measured - 0.2)), size: 0.3 }); f.world.whiff(0, 3, t, m ? 0.9 : 0.001, (u, i) => [P(TEST, -1.0 + i * 1.0, 2.2 + 0.8 * u, 0.1), m ? 0.8 * Math.sin(Math.PI * u) : 0]); },
    },
    {
      id: 'ship: fire', a: N.ship, b: N.so, look: SHIP_L, hand: 1.0,
      cam: orb(SHIP, path(SHIP, [[N.ship, [0.6, 2.4, 6.0], [0.0, 2.55, -0.8], 54], [N.so, [-0.1, 2.3, 5.1], [0.0, 2.45, -0.8], 54]]), N.ship, N.so, -16, 6),
      act: (t, f) => { const w = t > W.fire - 0.2; f.world.ship({ t }); f.world.astro(0, { pos: P(SHIP, -0.65, 2.35 + 0.1 * Math.sin(t * 2), 0.1), mood: w ? 'wide' : 'float', size: 1.5, rz: 0.2 * Math.sin(t * 1.5) }); f.world.astro(1, { pos: P(SHIP, 0.9, 1.75 + 0.1 * Math.sin(t * 2.3 + 1), -0.5), mood: w ? 'wide' : 'float', size: 1.35, rz: -0.35 + 0.15 * Math.sin(t * 1.7), flip: true }); for (let i = 0; i < 4; i++) { const a = t * 0.7 + i * 1.57; f.world.gas(i, i % 2, { pos: P(SHIP, 0.25 + 1.0 * Math.cos(a), 3.2 + 0.45 * Math.sin(a * 1.3), 0.3), mood: w ? 'wide' : 'grin', size: 0.5, rz: 0.3 * Math.sin(t * 2 + i) }); } f.world.flame(0, 1, t, 0.001, () => [P(SHIP, 0.55, 2.75 + 0.05 * Math.sin(t * 9), 0.5), w ? 1.1 + 0.12 * Math.sin(t * 19) : 0.01, 0.1 * Math.sin(t * 13)]); },
    },
    // ------------------------------------------------ so: it gets out anyway
    {
      id: 'lib: so', a: N.so, b: N.sore, look: LIB_L, hand: 1.0,
      cam: orb(LIB, path(LIB, [[N.so, [0.6, 2.2, 6.2], [0.0, 2.25, -0.6], 53], [N.sore, [0.2, 1.8, 4.9], [0.0, 1.75, -0.2], 53]]), N.so, N.sore, 24, 8),
      act: (t, f) => { f.world.lib({ t }); readers(f, t, 'look'); f.put('otto', P(LIB, 0.15, 0, 0.1), { face: 'determined', arms: 'belly', lean: squirm(t, 1.3), walk: t * 2.5, tears: 1 } as Pose); f.world.belly(P(LIB, 0.15, 0.64, 0.28), 1.0 * (1 + 0.04 * Math.sin(t * 17)), squirm(t, 1.3)); f.world.dog({ pos: P(LIB, -0.85, 0, 0.5), mood: 'peg', size: 0.95, rz: wag(t, 6) }); },
    },
    {
      id: 'lib: anyway', a: N.sore, b: N.garden, look: LIB_L, hand: 0.8,
      cam: orb(LIB, (t) => shake(path(LIB, [[N.sore, [-0.3, 1.9, 5.0], [0.0, 1.8, -0.2], 53], [W.gets, [-0.1, 2.0, 5.3], [0.0, 2.0, -0.2], 53], [N.garden, [0.1, 2.1, 5.9], [0.0, 2.25, -0.4], 53]])(t), t, W.gets, 0.14, 3.5), N.sore, N.garden, -14, 2),
      act: (t, f) => { const g = W.gets - 0.1, u = t - g, o = u > 0; f.world.lib({ t }); readers(f, t, o ? 'gasp' : 'look'); f.put('otto', P(LIB, 0.15, o ? 0.3 * Math.exp(-u * 3) * Math.abs(Math.sin(u * 8)) : 0, 0.1), { face: o ? 'shock' : 'worried', arms: o ? 'up' : 'belly', lean: squirm(t, o ? 0.4 : 1), phase: t } as Pose); const k = o ? Math.max(0, 1 - u * 4) : 1; if (k > 0.02) f.world.belly(P(LIB, 0.15, 0.64, 0.28), (0.45 + 0.6 * k) * (1 + 0.04 * Math.sin(t * 17)), squirm(t, 1)); for (let i = 0; i < 7; i++) puffOut(f, t, g + 0.02 + i * 0.07, i, P(LIB, 0.25, 0.7, -0.1), P(LIB, [-0.95, 0.95, -0.35, 0.6, -1.1, 1.15, 0.05][i], [2.25, 2.3, 2.85, 3.0, 3.2, 3.35, 3.55][i], [-0.5, -0.4, -0.6, -0.6, -0.8, -0.8, -0.9][i]), 0.6, 0.68, (['grin', 'wink', 'wide', 'grin', 'calm', 'wink', 'grin'] as const)[i], i % 3 === 1 ? 1 : 0); f.world.dog({ pos: P(LIB, -0.85, o ? 0.25 * Math.exp(-u * 4) : 0, 0.5), mood: 'peg', size: 0.95, rz: o ? 0.15 * Math.exp(-u) * Math.sin(u * 12) : 0 }); },
    },
    // ------------------------------------------------ outside; and the dog
    {
      id: 'garden: let it go', a: N.garden, b: N.dog, look: GARDEN_L, hand: 0.8,
      cam: orb(GARDEN, path(GARDEN, [[N.garden, [0.7, 2.1, 5.8], [0.0, 2.1, -0.6], 52], [N.dog, [0.1, 1.9, 5.2], [0.0, 1.95, -0.6], 52]]), N.garden, N.dog, -20, -4),
      act: (t, f) => { const g = W.let2 - 0.05, o = t > g; f.world.garden({ t, wilt: easeInOutCubic(remap(t, g + 0.1, g + 0.8)) }); f.put('otto', P(GARDEN, lerp(-0.9, -0.1, easeOutCubic(remap(t, N.garden, W.outside + 0.4))), 0, 0.2), { face: o ? 'laugh' : 'determined', arms: o ? 'up' : 'belly', walk: t < W.outside + 0.3 ? t * 2.4 : undefined, squash: o ? 1 + 0.03 * Math.sin(t * 20) : 1 } as Pose); for (let i = 0; i < 5; i++) puffOut(f, t, g + i * 0.1, i, P(GARDEN, 0.1, 0.7, 0.0), P(GARDEN, [0.45, 0.95, 0.15, 0.75, 1.1][i], [2.15, 2.55, 2.85, 3.3, 1.85][i], -0.2), 0.7, 0.62, (['grin', 'wink', 'case', 'calm', 'grin'] as const)[i], i % 2); f.world.dog({ pos: P(GARDEN, 0.95, 0, 0.7), mood: o ? 'peg' : 'sit', size: 0.9, flip: true, rz: wag(t, 5) }); },
    },
    {
      id: 'garden: the dog', a: N.dog, b: W.end + 0.01, look: GARDEN_L, hand: 0.6,
      cam: orb(GARDEN, path(GARDEN, [[N.dog, [-0.4, 1.9, 5.0], [0.05, 1.45, 0], 50], [W.dog, [0.0, 1.7, 4.7], [0.0, 1.3, 0], 50], [W.end, [0.1, 1.65, 4.5], [0.0, 1.25, 0], 50]]), N.dog, W.end, 16, 2),
      act: (t, f) => { const g = W.dog + 0.42, u = t - g, o = u > 0; f.world.garden({ t, wilt: o ? easeOutCubic(Math.min(1, u * 2.5)) : 0.0, banner: { pos: P(V(0, 0, 0), 0.5, 1.95, -0.25), rz: 0.05 * Math.sin(t * 3) } }); f.put('otto', P(GARDEN, -0.68, 0, -0.35), { face: o ? 'shock' : 'smirk', arms: o ? 'flail' : 'point', look: 0.8, turn: 0.3, phase: t } as Pose); f.world.dog({ pos: P(GARDEN, 0.28, o ? 0.12 * Math.exp(-u * 6) : 0, 0.6), mood: o ? 'smug' : 'sad', size: 1.3, flip: false, rz: o ? 0.06 * Math.sin(t * 24) * Math.exp(-u * 4) : wag(t, 3) }); if (o) puffOut(f, t, g, 0, P(GARDEN, -0.25, 0.35, 0.65), P(GARDEN, -0.34, 0.98, 0.75), 0.4, 0.52, 'grin'); puffOut(f, t, g + 0.45, 1, P(GARDEN, -0.25, 0.35, 0.6), P(GARDEN, -0.42, 2.25, 0.3), 0.7, 0.4, 'wink'); puffOut(f, t, g + 0.7, 2, P(GARDEN, -0.25, 0.35, 0.6), P(GARDEN, -0.68, 2.72, 0.2), 0.7, 0.34, 'grin'); },
    },
  ];
  joinAt(S, 'jars: no smell', N.bad, 0.3);
  joinAt(S, 'vein: it leaks', N.ride, 0.35);
  joinAt(S, 'clinic: the breath', N.chart, 0.3);
  joinAt(S, 'bed: asleep', N.goes, 0.3);
  joinAt(S, 'plane: advice', N.just, 0.3);
  return S;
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
type Who = 'otto' | 'mabel';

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
    // the cast (PILES.md, yours): Otto and Mabel from the other films
    this.cast = {
      otto: new Actor({ body: '#5aa8b8', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', scarf: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** p: the feet; with a roll (radians, the figure turned in its own plane) p is the pivot `pivot` metres up the body */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false, o: { roll?: number; pivot?: number; blob?: boolean; sx?: number; sy?: number; still?: boolean } = {}) {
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
    // a shrunk Otto: his shadow blob shrinks with him
    a.blob.scale.set(Math.abs(o.sx ?? 1), Math.abs(o.sx ?? 1), 1);
    if (o.blob === false) a.blob.visible = false;
    if (this.redraw) a.draw(o.still ? pose : this.alive(who, pose));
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
    u.uScroll.value = 0;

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
    su.uBox.value.set(12, 9, 12); // pollen at his size, drizzle in the rain
    su.uHole.value.set(0, 0, 0, 0);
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
    w.cam.copy(this.core.camera.position);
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
      inkFar: 26,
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
        // never before 0 s: a sample from before the film starts ghosted the first frame
        this.renderShot(shot, n > 1 ? Math.max(0, t + ((s + 0.5) / n - 0.5) * shutter) : t, (two ? 1 : w) / n);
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

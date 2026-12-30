// "What happens if you celebrate New Year twice?": Otto outruns midnight, a turtle is late for every party until the last one (an
// original story and cast: films/23-newyear/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the lava film's.
// Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { AIRPORT, buildWorld, CABIN, DATES, FIRST, GLOBE, HAWAII, LAST, LINE, LIVING, SQUARE, STATION, TOKYO, World } from './world';
import { AIRPORT_L, CABIN_L, DATES_L, EnvKind, GLOBE_L, HAWAII_L, LIVING_L, Look, NIGHT_L, SEA_L, skyLight, SQUARE_L, STATION_L, TOKYO_L, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`newyear: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`newyear: no word "${s}" ${n}`); return k.s; };
const W = {
  you: at('you'), twice: at('twice'), so0: at('So'), home: at('home'), like: at('Like'), sub: at('subscribe'), ball: at('ball'), drops: at('drops'), see: at('See'), it0: at('It'), sweeps: at('sweeps'), six: at('twenty-six'),
  first: at('First'), last: at('Last'), nobody: at('nobody'), birds: at('birds'), so1: at('So', 1), tokyo: at('Tokyo'), runs: at('runs'), flies: at('flies'), he0: at('He'), january: at('January'), lands: at('lands'), december: at('December'), happy: at('Happy'), again: at('again'),
  the0: at('The'), line: at('line'), cross: at('Cross'), east: at('east'), back: at('back'), but: at('But'), careful: at('careful'), in0: at('In'), promised: at('promised'), it1: at('It', 1), late: at('late'), landed: at('landed'), wrong: at('wrong'), then: at('Then'), better: at('better'),
  the1: at('The', 1), sixteen0: at('sixteen'), so2: at('So', 2), sixteen1: at('sixteen', 1), and0: at('And'), strange: at('strange'), in1: at('In', 1), jumped: at('jumped'), line2: at('line', 1), a0: at('A'), friday: at('Friday'), vanished: at('vanished'), was: at('Was'), birthday: at('birthday'), too: at('Too'),
  so3: at('So', 3), surely: at('surely'), younger: at('younger'), nope: at('Nope'), his: at('His'), moved: at('moved'), he2: at('He', 2), so4: at('So', 4), you2: at('You'), cakes: at('cakes'), one: at('one', 1), nap: at('nap'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  sq: W.you - L, home: W.so0 - L, ask: W.like - L, see: W.see - L, hours: W.it0 - L, first: W.first - L, last: W.last - L, nobody: W.nobody - L, tokyo: W.so1 - L, runs: W.runs - L, flies: W.flies - L, cabin: W.he0 - L, happy: W.happy - L, line: W.the0 - L, cross: W.cross - L,
  careful: W.but - L, flight: W.in0 - L, late: W.it1 - L, better: W.then - L, orbit: W.the1 - L, crew: W.so2 - L, strange: W.and0 - L, samoa: W.in1 - L, friday: W.a0 - L, was: W.was - L, young: W.so3 - L, nope: W.nope - L, recap: W.so4 - L, two: W.you2 - L, nap: W.one - 0.5,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
const easeInCubic = (u: number) => u * u * u;
const wag = (t: number, hz = 5, a = 0.03) => a * Math.sin(t * hz);
type Put = Parameters<Film['put']>;
/** little stars bursting from a point, once, from t0 */
const burst = (f: Film, t: number, t0: number, o: THREE.Vector3, k = 1, n = 14, R = 0.9) => { const u = (t - t0) / 0.6; if (u > 0 && u < 1) f.world.sparks(0, n, 0, 0, (_, i) => { const a = i * 2.4, r = R * (0.5 + 0.5 * ((i * 0.618) % 1)) * easeOutCubic(u); return [P(o, r * Math.cos(a), r * Math.sin(a), 0.1), k * (1 - u), i]; }); };
/** the turtle on his way from x0 to x1 between t0 and t1, then a face */
const late = (f: Film, t: number, o: THREE.Vector3, x0: number, x1: number, t0: number, t1: number, y: number, z: number, size: number, then: 'sad' | 'wide' | 'happy' | 'blink' = 'sad') => { const u = remap(t, t0, t1), go = u < 1; f.world.turtle({ pos: P(o, lerp(x0, x1, u), y + (go ? 0.03 * Math.abs(Math.sin(t * 14)) : 0), z), mood: go ? (t * 5) % 1 < 0.5 ? 'walkA' : 'walkB' : then, size, flip: x1 < x0, rz: go ? wag(t, 14, 0.04) : wag(t, 3) }); };
/** he runs on top of the Earth, midnight at his heels */
const onTop = (f: Film, t: number, k = 1) => { f.world.globe({ t, spin: -3.3 - (t % 60) * 1.0, mid: -0.75 + 0.1 * Math.sin(t * 4) }); f.put('otto', P(GLOBE, 0.25 + 0.08 * Math.sin(t * 5), 4.17 + 0.06 * Math.abs(Math.sin(t * 13)), -1.1), { face: k ? 'laugh' : 'determined', arms: 'up', walk: t * 2.4, look: 0.6, turn: 0.45 }, false, { blob: false, roll: -0.1, sx: 0.8, sy: 0.8 }); };

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: he outruns midnight
    {
      id: 'globe: he runs (short)', a: 0, b: N.sq, look: GLOBE_L, hand: 1.1,
      cam: path(GLOBE, [[0, [0.9, 4.3, 5.2], [0.15, 4.1, -1.2], 50], [N.sq, [0.5, 4.2, 4.5], [0.15, 4.2, -1.2], 50]]),
      act: (t, f) => onTop(f, t),
    },
    {
      id: 'square: twice', a: N.sq, b: N.home, look: SQUARE_L, hand: 0.9,
      cam: path(SQUARE, [[N.sq, [-0.9, 1.7, 5.4], [0.05, 2.1, -1.2], 54], [N.home, [-0.3, 1.5, 5.9], [0.1, 2.55, -1.2], 54]]),
      act: (t, f) => {
        f.world.square({ t, drop: 1, clock: 12.0 }); f.put('otto', P(SQUARE, 0.35, 0.1 * Math.abs(Math.sin(t * 7)), 0.5), { face: 'laugh', arms: 'up', phase: t }); f.put('mabel', P(SQUARE, -0.75, 0.08 * Math.abs(Math.sin(t * 7 + 1)), 0.2), { face: 'laugh', arms: 'up', phase: t });
        f.world.label({ text: 'x2', pos: P(SQUARE, -0.75, 2.6, 0.6), k: LBL(t, W.twice), size: 0.3 }); burst(f, t, W.twice, P(SQUARE, -0.75, 2.6, 0.5));
      },
    },
    // ------------------------------------------------ everyone goes home; the turtle gets there just after
    {
      id: 'living: home', a: N.home, b: N.ask, look: LIVING_L, hand: 0.8,
      cam: path(LIVING, [[N.home, [0.4, 2.1, 6.4], [0.1, 1.9, -1.0], 52], [N.ask, [0.2, 1.9, 5.7], [0.05, 1.75, -1.0], 52]]),
      act: (t, f) => { f.world.living({ t }); f.put('mabel', P(LIVING, -0.45, 1.05, -0.35), { face: 'sleepy', arms: 'down' }, false, { blob: false, roll: Math.PI / 2 - 0.05, pivot: 0.75 }); f.world.label({ text: 'zzz', pos: P(LIVING, -1.05, 2.15 + 0.06 * Math.sin(t * 3), -0.2), k: LBL(t, N.home + 0.4), size: 0.17 }); late(f, t, LIVING, 2.4, 0.95, N.home, W.home + 0.1, 0, 0.6, 1.15); },
    },
    // ------------------------------------------------ the early ask, before the ball drops
    {
      id: 'square: ask', a: N.ask, b: N.see, look: SQUARE_L, hand: 0.8,
      cam: (t) => shake(path(SQUARE, [[N.ask, [0.4, 1.9, 6.2], [0.1, 2.0, -0.8], 53], [N.see, [0.1, 1.7, 6.3], [0.1, 2.6, -0.8], 53]])(t), t, W.drops, 0.08, 3),
      act: (t, f) => {
        const press = t > W.sub - 0.05 && t < W.sub + 0.6, up = remap(t, N.ask - 0.12, W.like + 0.2), b = t > W.drops; f.world.square({ t, drop: easeInCubic(remap(t, W.ball - 0.1, W.drops + 0.15)), fire: b ? 1 : 0, paper: b ? 1 : 0.25, clock: b ? 12 : 11.97, board: { pos: V(0.72, 2.2, 0.4), k: 0.86 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } });
        f.put('otto', P(SQUARE, -0.5, 0, 0.4), { face: b ? 'shock' : 'laugh', arms: b ? 'up' : 'wave', phase: t, look: 0.7 }); f.world.turtle({ pos: P(SQUARE, 1.05, 0, 1.0), mood: press ? 'wide' : 'happy', size: 0.95, flip: true, rz: wag(t, 8) });
      },
    },
    // ------------------------------------------------ midnight goes round, twenty-six hours
    {
      id: 'globe: not at once', a: N.see, b: N.hours, look: GLOBE_L, hand: 0.8,
      cam: path(GLOBE, [[N.see, [-0.9, 3.0, 6.6], [0, 2.75, -1.2], 50], [N.hours, [-0.3, 2.7, 6.0], [0, 2.75, -1.2], 50]]),
      act: (t, f) => f.world.globe({ t, spin: -3.4 + 0.08 * (t - N.see), mid: lerp(1.3, 0.7, remap(t, N.see, N.hours)) }),
    },
    {
      id: 'globe: it sweeps', a: N.hours, b: N.first, look: GLOBE_L, hand: 0.8,
      cam: path(GLOBE, [[N.hours, [0.6, 3.2, 6.8], [0, 2.95, -1.2], 50], [N.first, [0.1, 2.9, 6.5], [0, 3.05, -1.2], 50]]),
      act: (t, f) => { f.world.globe({ t, spin: -3.17 + 0.08 * (t - N.hours), mid: lerp(0.7, -1.3, easeInOutSine(remap(t, N.hours, N.first))) }); f.world.label({ text: '26 HOURS', pos: P(GLOBE, 0.15, 5.0, -0.6), k: LBL(t, W.six), size: 0.3 }); },
    },
    // ------------------------------------------------ the first island, the last island
    {
      id: 'first: kiribati', a: N.first, b: N.last, look: NIGHT_L(1200), hand: 0.8,
      cam: path(FIRST, [[N.first, [-0.8, 1.9, 6.2], [0.0, 2.2, -1.2], 52], [N.last, [-0.2, 1.7, 5.7], [0.0, 2.1, -1.2], 52]]),
      act: (t, f) => { f.world.first({ t }); f.world.label({ text: 'FIRST!', pos: P(FIRST, 0.0, 3.0, 0.2), k: LBL(t, W.first + 0.25), size: 0.24 }); late(f, t, FIRST, -2.4, -0.55, N.first, N.last - 0.35, 0, 0.7, 1.0, 'wide'); },
    },
    {
      id: 'last: baker', a: N.last, b: N.nobody, look: NIGHT_L(1600), hand: 0.8,
      cam: path(LAST, [[N.last, [0.9, 2.2, 6.8], [0.1, 1.9, -0.8], 52], [N.nobody, [0.6, 2.0, 6.2], [0.25, 1.8, -0.8], 52]]),
      act: (t, f) => { f.world.lastI({ t }); f.world.label({ text: 'LAST!', pos: P(LAST, -0.55, 2.6, 0.0), k: LBL(t, W.last + 0.25), size: 0.24 }); [[-0.95, -0.5, 1.1], [0.72, -0.6, 1.05]].forEach(([x, z, s], i) => f.world.bird(i, { pos: P(LAST, x, 0.2, z), mood: 'look', size: s, flip: i === 1, rz: wag(t + i, 4) })); },
    },
    {
      id: 'last: birds', a: N.nobody, b: N.tokyo, look: NIGHT_L(1600), hand: 0.8,
      cam: path(LAST, [[N.nobody, [-0.6, 1.7, 4.9], [0.0, 1.45, -0.5], 52], [N.tokyo, [-0.3, 1.6, 4.6], [0.05, 1.45, -0.5], 52]]),
      act: (t, f) => { f.world.lastI({ t }); const b = t > W.birds - 0.05; [[-0.82, -0.2, 1.2], [0.05, -0.8, 1.1], [0.88, -0.2, 1.15]].forEach(([x, z, s], i) => f.world.bird(i, { pos: P(LAST, x, 0.2 + (b ? 0.12 * Math.abs(Math.sin(t * 9 + i)) : 0), z), mood: b ? 'blow' : t > W.nobody + 0.2 ? 'wide' : 'stand', size: s, flip: i === 2, rz: wag(t + i, b ? 9 : 4, 0.05) })); },
    },
    // ------------------------------------------------ Tokyo, the airport, the sky, the cabin, the beach
    {
      id: 'tokyo: party', a: N.tokyo, b: N.runs, look: TOKYO_L, hand: 0.8,
      cam: path(TOKYO, [[N.tokyo, [-0.7, 1.8, 5.9], [0.05, 2.2, -1.4], 54], [N.runs, [-0.2, 1.6, 5.4], [0.05, 2.15, -1.4], 54]]),
      act: (t, f) => { f.world.tokyo({ t }); f.put('otto', P(TOKYO, -0.2, 0.1 * Math.abs(Math.sin(t * 7)), 0.4), { face: 'laugh', arms: 'up', phase: t }); late(f, t, TOKYO, 2.2, 1.0, N.tokyo, N.runs + 0.3, 0, 0.7, 0.95); },
    },
    {
      id: 'airport: he runs', a: N.runs, b: N.flies, look: AIRPORT_L, hand: 1.0,
      cam: path(AIRPORT, [[N.runs, [-0.5, 1.9, 5.8], [-0.3, 2.1, -1.0], 52], [N.flies, [0.6, 1.9, 6.0], [0.7, 2.2, -1.0], 52]]),
      act: (t, f) => { f.world.airport({ t }); const u = remap(t, N.runs, N.flies); f.put('otto', P(AIRPORT, lerp(-1.4, 1.1, u), 0.08 * Math.abs(Math.sin(t * 14)), 0.4), { face: 'determined', arms: 'flail', phase: t * 1.4, walk: t * 2.6, turn: 0.6, look: 0.8 }, false, { roll: -0.1 }); late(f, t, AIRPORT, -2.6, -1.3, N.runs, N.flies + 0.2, 0, 0.9, 0.85); },
    },
    {
      id: 'line: he flies', a: N.flies, b: N.cabin, look: SEA_L, hand: 0.9,
      cam: path(LINE, [[N.flies, [-0.6, 2.6, 6.6], [0, 2.7, -2], 52], [N.cabin, [0.2, 2.7, 6.4], [0.1, 2.8, -2], 52]]),
      act: (t, f) => { const u = remap(t, N.flies, N.cabin); f.world.line({ t, plane: { pos: V(lerp(-1.7, 1.2, u), 3.8 + 0.25 * Math.sin(u * 3), -1.2), rz: 0.08 * Math.cos(u * 3) } }); f.world.turtle({ pos: P(LINE, lerp(-1.5, -0.75, u), -0.22 + 0.05 * Math.sin(t * 5), 0.6), mood: (t * 5) % 1 < 0.5 ? 'walkA' : 'walkB', size: 0.95, rz: wag(t, 6, 0.06) }); },
    },
    {
      id: 'cabin: january', a: N.cabin, b: N.happy, look: CABIN_L, hand: 0.8,
      cam: path(CABIN, [[N.cabin, [0.2, 2.2, 5.6], [0.35, 2.2, -1.2], 50], [N.happy, [0.55, 2.3, 5.0], [0.5, 2.35, -1.2], 50]]),
      act: (t, f) => { const b = t > W.december - 0.1; f.world.cabin({ t, back: easeInOutCubic(remap(t, W.lands, W.december + 0.1)), paper: b ? 0.8 : 0 }); f.put('otto', P(CABIN, -0.15, 0.32 + (b ? 0.06 * Math.abs(Math.sin(t * 9)) : 0), -0.3), { face: b ? 'shock' : 'smug', arms: b ? 'up' : 'hips', look: 1, turn: 0.5 }); burst(f, t, W.december, P(CABIN, 1.75, 2.6, -1.4), 1.1, 16, 1.2); },
    },
    {
      id: 'hawaii: again', a: N.happy, b: N.line, look: HAWAII_L, hand: 0.9,
      cam: path(HAWAII, [[N.happy, [0.6, 1.8, 5.8], [0.0, 2.15, -1.0], 53], [N.line, [0.2, 1.6, 5.4], [0.0, 2.15, -1.0], 53]]),
      act: (t, f) => { f.world.hawaii({ t, party: 1 }); f.put('otto', P(HAWAII, 0.05, 0.13 * Math.abs(Math.sin(t * 8)), 0.4), { face: 'laugh', arms: 'up', phase: t }); burst(f, t, W.happy, P(HAWAII, 0, 2.4, 0.6), 1.1, 16, 1.4); },
    },
    // ------------------------------------------------ the trick: the line
    {
      id: 'line: the trick', a: N.line, b: N.cross, look: SEA_L, hand: 0.8,
      cam: path(LINE, [[N.line, [-0.3, 3.4, 6.8], [0, 1.7, -2.0], 52], [N.cross, [0, 2.8, 6.0], [0, 1.75, -1.8], 52]]),
      act: (t, f) => { f.world.line({ t, boat: { x: -0.85, z: 0.6 } }); f.put('otto', P(LINE, -0.85, 0.06 + 0.05 * Math.sin(t * 3), 0.55), { face: 'neutral', arms: 'point', look: 1, turn: 0.4 }, false, { blob: false, sx: 0.72, sy: 0.72 }); },
    },
    {
      id: 'line: east', a: N.cross, b: N.careful, look: SEA_L, hand: 0.8,
      cam: path(LINE, [[N.cross, [-0.2, 2.1, 5.8], [-0.1, 1.6, -0.8], 52], [N.careful, [0.2, 2.0, 5.5], [0.12, 1.6, -0.8], 52]]),
      act: (t, f) => { const u = easeInOutSine(remap(t, N.cross, W.back - 0.3)), x = lerp(-0.85, 0.75, u); f.world.line({ t, boat: { x, z: 0.6 } }); f.put('otto', P(LINE, x, 0.12 + 0.05 * Math.sin(t * 3), 0.55), { face: x > 0.3 ? 'laugh' : 'determined', arms: x > 0.3 ? 'up' : 'point', look: 1, turn: 0.4 }, false, { blob: false, roll: wag(t, 2.6, 0.05), sx: 0.72, sy: 0.72 }); burst(f, t, W.east + 0.3, P(LINE, 0, 1.2, 0.8), 0.9, 12, 1.0); },
    },
    // ------------------------------------------------ the flight that was late
    {
      id: 'airport: careful', a: N.careful, b: N.flight, look: AIRPORT_L, hand: 0.8,
      cam: path(AIRPORT, [[N.careful, [0.5, 1.75, 5.6], [0.3, 1.62, -0.6], 52], [N.flight, [0.42, 1.75, 5.3], [0.34, 1.62, -0.6], 52]]),
      act: (t, f) => { f.world.airport({ t }); f.put('mabel', P(AIRPORT, 0.3, 0, 0.3), { face: 'worried', arms: 'raise', talk: talk(t), phase: t }); },
    },
    {
      id: 'airport: promised', a: N.flight, b: N.late, look: AIRPORT_L, hand: 0.8,
      cam: path(AIRPORT, [[N.flight, [-0.3, 2.2, 6.9], [0.0, 2.2, -1.4], 52], [N.late, [0.2, 2.2, 6.5], [0.12, 2.15, -1.4], 52]]),
      act: (t, f) => { f.world.airport({ t }); f.put('otto', P(AIRPORT, -0.55, 0.05 * Math.abs(Math.sin(t * 7)), 0.2), { face: 'laugh', arms: t > W.promised ? 'cups' : 'up', phase: t }); f.put('mabel', P(AIRPORT, 0.6, 0.05 * Math.abs(Math.sin(t * 7 + 1)), 0.0), { face: 'laugh', arms: 'up', phase: t }); },
    },
    {
      id: 'airport: late', a: N.late, b: N.better, look: AIRPORT_L, hand: 0.8,
      cam: path(AIRPORT, [[N.late, [0.5, 2.2, 6.5], [0.3, 2.15, -1.4], 52], [N.better, [0.2, 2.1, 6.2], [0.22, 2.1, -1.4], 52]]),
      act: (t, f) => { const w = t > W.wrong - 0.1; f.world.airport({ t, late: true, hours: 0.2 + 7 * remap(t, N.late, W.landed) }); f.put('otto', P(AIRPORT, 0.0, 0, 0.2), { face: w ? 'shock' : 'sleepy', arms: w ? 'grope' : 'down', tilt: w ? 0 : 0.15 * Math.sin(t * 2) }); f.put('mabel', P(AIRPORT, 1.1, 0, 0.0), { face: w ? 'angry' : 'worried', arms: 'cross', look: -0.8 }); f.world.label({ text: 'WRONG YEAR', pos: P(AIRPORT, 0.45, 2.55, 0.5), k: LBL(t, W.wrong), size: 0.22 }); late(f, t, AIRPORT, -2.2, -0.75, N.late, W.landed, 0, 0.8, 0.95, 'happy'); },
    },
    // ------------------------------------------------ sixteen times: the station
    {
      id: 'hawaii: better?', a: N.better, b: N.orbit, look: HAWAII_L, hand: 0.8,
      cam: path(HAWAII, [[N.better, [-0.6, 1.8, 5.6], [0.05, 1.95, -0.8], 52], [N.orbit, [-0.3, 1.5, 5.2], [0.05, 2.3, -0.8], 52]]),
      act: (t, f) => { f.world.hawaii({ t }); const u = t > W.better - 0.2; f.put('otto', P(HAWAII, -0.4, 0, 0.4), { face: u ? 'shock' : 'smug', arms: u ? 'raise' : 'shrug', talk: talk(t, !u), phase: t }); f.world.turtle({ pos: P(HAWAII, 0.95, 0, 0.6), mood: u ? 'wide' : (t * 2) % 1 < 0.15 ? 'blink' : 'happy', size: 1.0, flip: true, rz: wag(t, 4) }); },
    },
    {
      id: 'globe: the station', a: N.orbit, b: N.crew, look: GLOBE_L, hand: 0.8,
      cam: path(GLOBE, [[N.orbit, [0.8, 3.4, 7.4], [0, 2.85, -1.2], 52], [N.crew, [0.1, 3.1, 7.6], [0, 2.95, -1.2], 52]]),
      act: (t, f) => { f.world.globe({ t, spin: -2.1 + 0.12 * (t - N.orbit), mid: -0.5, orbit: -0.12 + 0.62 * (t - N.orbit) }); f.world.label({ text: '16 A DAY', pos: P(GLOBE, 0.1, 5.05, -0.6), k: LBL(t, W.sixteen0), size: 0.28 }); },
    },
    {
      id: 'station: the crew', a: N.crew, b: N.strange, look: STATION_L, hand: 0.7,
      cam: path(STATION, [[N.crew, [-0.4, 2.3, 5.6], [0, 2.3, -1.0], 52], [N.strange, [0.2, 2.4, 5.1], [0, 2.35, -1.0], 52]]),
      act: (t, f) => { const c = t > W.sixteen1 - 0.3; f.world.station({ t, party: c ? 1 : 0.4 }); [[-0.68, 1.6, 0.2, 1.6], [0.74, 1.4, 0.0, 1.55]].forEach(([x, y, z, s], i) => f.world.astro(i, { pos: P(STATION, x + 0.08 * Math.sin(t * 1.3 + i), y + 0.12 * Math.sin(t * 1.7 + i * 2), z), mood: c ? (i ? 'dizzy' : 'cheer') : 'float', size: s, flip: i === 1, rz: 0.22 * Math.sin(t * 1.1 + i * 2) })); f.world.label({ text: 'x16', pos: P(STATION, 0.03, 3.6, 0.3), k: LBL(t, W.sixteen1), size: 0.3 }); burst(f, t, W.sixteen1, P(STATION, 0.03, 3.6, 0.2), 1, 14, 1.1); },
    },
    // ------------------------------------------------ Samoa and the day that went
    {
      id: 'dates: strange', a: N.strange, b: N.samoa, look: DATES_L, hand: 0.8,
      cam: path(DATES, [[N.strange, [-0.3, 2.3, 6.4], [0.0, 2.15, -1.4], 52], [N.samoa, [0.1, 2.3, 6.0], [0.0, 2.15, -1.4], 52]]),
      act: (t, f) => { f.world.dates({ t }); f.put('otto', P(DATES, -0.55, 0, 0.0), { face: 'smirk', arms: 'point', talk: talk(t), look: 0.7, turn: 0.3 }); },
    },
    {
      id: 'line: samoa', a: N.samoa, b: N.friday, look: SEA_L, hand: 0.8,
      cam: (t) => shake(path(LINE, [[N.samoa, [0.4, 2.6, 6.6], [0.2, 1.9, -0.8], 52], [N.friday, [-0.1, 2.4, 6.4], [-0.12, 1.9, -0.8], 52]])(t), t, W.line2 + 0.05, 0.12, 4),
      act: (t, f) => { const h = W.line2 + 0.05, u = remap(t, W.jumped - 0.1, h), sq = t < W.jumped - 0.1 ? -0.8 * remap(t, W.jumped - 0.5, W.jumped - 0.1) : t > h ? -1.1 * Math.exp(-(t - h) * 5) : 1 - u; f.world.line({ t, samoa: { x: lerp(0.72, -0.72, u), y: 0.05 + 2.1 * 4 * u * (1 - u) * 0.75, hop: sq, z: 0.4 }, splash: t > h ? (t - h) / 0.7 : -1 }); f.world.label({ text: 'SAMOA', pos: P(LINE, lerp(0.72, -0.72, u), 2.75 + 1.4 * 4 * u * (1 - u) * 0.75, 0.4), k: LBL(t, N.samoa + 0.5) * (1 - remap(t, W.jumped - 0.1, W.jumped + 0.05)), size: 0.25 }); },
    },
    {
      id: 'dates: friday gone', a: N.friday, b: N.was, look: DATES_L, hand: 0.8,
      cam: path(DATES, [[N.friday, [0.1, 2.7, 5.3], [0.0, 2.4, -2.0], 52], [N.was, [0.05, 2.6, 5.6], [0.0, 2.3, -2.0], 52]]),
      act: (t, f) => { f.world.dates({ t, gone: easeInCubic(remap(t, W.vanished - 0.15, W.vanished + 0.55)) }); f.put('otto', P(DATES, -0.8, 0, -0.9), { face: t > W.vanished ? 'shock' : 'neutral', arms: t > W.vanished ? 'grope' : 'down', look: 0.7 }); burst(f, t, W.vanished, P(DATES, 0, 3.1, -1.6), 1, 14, 1.2); },
    },
    {
      id: 'dates: birthday', a: N.was, b: N.young, look: DATES_L, hand: 0.8,
      cam: path(DATES, [[N.was, [0.08, 2.0, 6.2], [0.05, 2.1, -1.0], 52], [N.young, [0.12, 1.95, 5.95], [0.05, 2.08, -1.0], 52]]),
      act: (t, f) => { f.world.dates({ t, gone: 1 }); const b = t > W.too - 0.1; f.put('mabel', P(DATES, -0.35, 0, -0.1), { face: b ? 'shock' : 'laugh', arms: b ? 'grope' : 'up', look: 0.6, phase: t }); late(f, t, DATES, 2.4, 1.0, N.was, W.too - 0.1, 0, 0.5, 1.05, 'sad'); },
    },
    // ------------------------------------------------ a day younger? nope
    {
      id: 'dates: younger?', a: N.young, b: N.nope, look: DATES_L, hand: 0.8,
      cam: path(DATES, [[N.young, [0.0, 2.3, 5.7], [0.1, 2.35, -0.8], 52], [N.nope, [0.0, 2.3, 5.3], [0.1, 2.35, -0.8], 52]]),
      act: (t, f) => { f.world.dates({ t, otto: { back: 0, k: remap(t, W.surely, W.surely + 0.4) } }); f.put('otto', P(DATES, -0.5, 0, 0.1), { face: 'smug', arms: 'hips', look: 0.3 }); },
    },
    {
      id: 'dates: nope', a: N.nope, b: N.recap, look: DATES_L, hand: 0.8,
      cam: path(DATES, [[N.nope, [0.2, 2.2, 4.9], [0.15, 2.3, -0.9], 52], [N.recap, [0.4, 2.2, 5.2], [0.25, 2.35, -0.9], 52]]),
      act: (t, f) => { const h = t > W.he2 - 0.1; f.world.dates({ t, otto: { back: easeInOutCubic(remap(t, W.his + 0.1, W.moved + 0.2)), k: 1 - remap(t, W.nope, W.nope + 0.12) } }); burst(f, t, W.nope, P(DATES, -0.62, 3.1, 0.2), 1.1, 16, 1.0); f.put('otto', P(DATES, -0.5, 0, 0.1), { face: h ? 'neutral' : 'shock', arms: h ? 'shrug' : 'grope', look: h ? 0 : 0.8 }); },
    },
    // ------------------------------------------------ so: the answer, and the turtle gets there in time
    {
      id: 'globe: so', a: N.recap, b: N.two, look: GLOBE_L, hand: 0.9,
      cam: path(GLOBE, [[N.recap, [-0.6, 4.2, 5.8], [0.0, 3.95, -1.2], 50], [N.two, [0.3, 4.0, 5.9], [0.0, 3.85, -1.2], 50]]),
      act: (t, f) => { onTop(f, t); f.world.turtle({ pos: P(GLOBE, -0.8, 3.93 + 0.04 * Math.abs(Math.sin(t * 14)), -1.1), mood: (t * 5) % 1 < 0.5 ? 'walkA' : 'walkB', size: 0.62, rz: 0.42 + wag(t, 14, 0.04) }); },
    },
    {
      id: 'living: two cakes', a: N.two, b: N.nap, look: LIVING_L, hand: 0.8,
      cam: path(LIVING, [[N.two, [0.5, 2.2, 5.9], [0.35, 1.9, -0.6], 52], [N.nap, [0.4, 2.1, 5.7], [0.3, 1.75, -0.6], 52]]),
      act: (t, f) => { f.world.living({ t, table: true, paper: 1 }); f.put('otto', P(LIVING, -0.25, 0.06 * Math.abs(Math.sin(t * 7)), 0.2), { face: 'laugh', arms: 'up', phase: t }); burst(f, t, W.cakes, P(LIVING, 0.9, 1.4, 0.8), 1, 12, 0.8); },
    },
    {
      id: 'living: the nap', a: N.nap, b: W.end + 0.01, look: LIVING_L, hand: 0.8,
      cam: path(LIVING, [[N.nap, [0.3, 2.1, 6.1], [0.12, 1.6, -0.6], 54], [W.end, [0.2, 1.9, 5.7], [0.1, 1.55, -0.4], 54]]),
      act: (t, f) => { const h0 = W.nap - 0.5, e = t > h0 + 0.25; f.world.living({ t, table: true, ate: e ? 1 : 0 }); f.put('otto', P(LIVING, -0.45, 1.08, -0.35), { face: 'sleepy', arms: 'belly' }, false, { blob: false, roll: Math.PI / 2 - 0.04 + 0.02 * Math.sin(t * 2.4), pivot: 0.9 }); f.world.label({ text: 'zzz', pos: P(LIVING, -1.0, 2.3 + 0.06 * Math.sin(t * 3), 0.0), k: LBL(t, N.nap + 0.35), size: 0.18 }); if (e) f.world.turtle({ pos: P(LIVING, 0.98, 0.62, 0.75), mood: (t * 6) % 1 < 0.5 ? 'eat' : 'eatB', size: 0.95, flip: true, rz: wag(t, 9) }); else if (t > h0) { const u = (t - h0) / 0.25; f.world.turtle({ pos: P(LIVING, lerp(1.25, 0.98, u), 0.62 * u + 1.6 * u * (1 - u), lerp(1.4, 0.75, u)), mood: 'wide', size: 0.95, flip: true, rz: 0.3 * Math.sin(u * 3.14) }); } else late(f, t, LIVING, 1.9, 1.25, N.nap - 0.25, h0, 0, 1.4, 0.95, 'wide'); },
    },
  ];
  joinAt(S, 'globe: not', N.hours, 0.4);
  joinAt(S, 'last: baker', N.nobody, 0.35);
  joinAt(S, 'line: the trick', N.cross, 0.4);
  joinAt(S, 'airport: careful', N.flight, 0.4);
  joinAt(S, 'dates: friday', N.was, 0.35);
  joinAt(S, 'dates: younger', N.nope, 0.25);
  joinAt(S, 'living: two', N.nap, 0.4);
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
      otto: new Actor({ body: '#5aa8b8', shirt: '#fbf3e4', hat: 'party', hatColor: '#ef7a6a', hatStripes: '#fbf3e4', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'party', hatColor: '#6fb4e4', hatStripes: '#fbf3e4', hair: '#b8552e', hairStyle: 'bob', scarf: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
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
      inkFar: 150,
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

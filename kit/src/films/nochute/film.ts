// "What happens if you fall out of a plane without a parachute?": Otto falls for a minute; a squirrel is wearing his parachute (an
// original story and cast: films/24-nochute/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the New Year film's.
// Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CABIN, LAKE, NET, PARK, SCALE, SKY, TOWER, WOODS, World } from './world';
import { CABIN_L, EnvKind, LAKE_L, Look, NET_L, NIGHT_L, PARK_L, SCALE_L, SKY2_L, SKY_L, skyLight, TOWER_L, TRIM, WNIGHT_L, WOODS_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`nochute: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`nochute: no word "${s}" ${n}`); return k.s; };
const W = {
  planes: at('planes'), no: at('no'), lived: at('lived'), so0: at('So'), like: at('Like'), sub: at('subscribe'), hits: at('hits'), see: at('See'), ten: at('ten'), thin: at('thin'), he00: at('he', 1), passes: at('passes'), lucky: at('Lucky'), he0: at('He'), faster1: at('faster', 1), but: at('But'), twelve: at('twelve'), strange: at('strange'),
  the0: at('The'), up1: at('up', 1), gravity: at('gravity'), down: at('down'), so1: at('So', 1), two: at('two'), that: at('That'), than: at('than'), tall: at('tall'), a0: at('A'), its: at("It's"), fall: at('fall'), walk: at('walk'), lower: at('Lower'), wakes: at('wakes'), surely: at('Surely'), water: at('water'), nope: at('Nope'), at0: at('At'), hard: at('hard', 1), concrete: at('concrete'),
  he1: at('He', 1), stops: at('stops', 1), like1: at('Like', 1), or: at('Or'), snow: at('snow'), in0: at('In'), jumped: at('jumped'), five: at('five'), pine: at('Pine'), caught: at('caught'), he2: at('He', 2), leg: at('leg'), thats: at("That's"), and0: at('And'), purpose: at('purpose'), landed: at('landed'), net: at('net'),
  so2: at('So', 2), almost: at('Almost'), wins: at('wins'), so3: at('So', 3), check: at('check'), your: at('your'), and1: at('And', 1), whos: at("who's"), end: WORDS[WORDS.length - 1].e + 0.65,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  door: W.planes - L, what: W.so0 - L, ask: W.like - L, scale: W.see - L, out: W.he00 - L, fast: W.he0 - L, watch: W.but - L, push: W.the0 - L, stop: W.so1 - L, tower: W.that - L, tower2: W.than - L, sq: W.a0 - L, park: W.its - L, wake: W.lower - L, lake: W.surely - L, bonk: W.nope - L, egg: W.he1 - L, trees: W.like1 - L, snow: W.or - L,
  bomb: W.in0 - L, pine: W.pine - L, leg: W.he2 - L, diver: W.and0 - L, net: W.landed - L, recap: W.so2 - L, score: W.almost - L, check: W.so3 - L, who: W.and1 - L,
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
/** somebody in the air, turned about their middle at (x, y) */
const air = (f: Film, t: number, who: Put[0], o: THREE.Vector3, x: number, y: number, z: number, roll: number, pose: Put[2], s = 1) => f.put(who, P(o, x + 0.05 * Math.sin(t * 2.3), y + 0.06 * Math.sin(t * 3.1), z), pose, false, { blob: false, roll: roll + 0.07 * Math.sin(t * 2.7), pivot: 0.92 * s, sx: s, sy: s });
/** the squirrel in the air beside him, spread like a kite */
const kite = (f: Film, t: number, o: THREE.Vector3, x: number, y: number, z: number, size: number, mood: 'fly' | 'wide' = 'fly') => f.world.squirrel({ pos: P(o, x + 0.1 * Math.sin(t * 1.6), y + 0.1 * Math.sin(t * 2.2 + 1), z), mood: mood === 'wide' ? 'wide' : (t * 7) % 1 < 0.5 ? 'fly' : 'flyB', size, rz: 0.14 * Math.sin(t * 2.4), mid: true });

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: he falls
    {
      id: 'sky: falling (short)', a: 0, b: N.door, look: SKY_L, hand: 1.3,
      cam: path(SKY, [[0, [0.9, 4.2, 5.0], [0.0, 2.35, 0], 52], [N.door, [0.3, 3.8, 4.4], [0.0, 2.2, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 70, v: 14, streaks: 1, junk: 4 }); air(f, t, 'otto', SKY, 0, 2.35, 0, 1.0 - 0.6 * t, { face: 'shock', arms: 'flail', phase: t * 1.6, walk: t * 2.4 }); },
    },
    {
      id: 'cabin: the door', a: N.door, b: N.what, look: CABIN_L, hand: 0.9,
      cam: path(CABIN, [[N.door, [-0.9, 2.1, 6.0], [-0.55, 2.35, -1.2], 54], [N.what, [0.1, 2.1, 5.6], [0.05, 2.2, -1.2], 54]]),
      act: (t, f) => {
        f.world.cabin({ t }); const g = W.lived - 0.25, u = remap(t, g, g + 0.6); if (u < 1) f.put('otto', P(CABIN, 0.75, 0.02 - 2.4 * u * u, -1.45 - 1.0 * u), { face: t > g - 0.5 ? 'shock' : 'smug', arms: t > g - 0.5 ? 'flail' : 'hips', phase: t * 1.5, look: -0.4 }, false, { roll: -1.5 * u * u, blob: u <= 0 });
        const p = t > g + 0.15; f.world.squirrel({ pos: P(CABIN, -0.55, 0, -0.6), mood: p ? 'wide' : 'stand', size: 1.15, rz: wag(t, p ? 16 : 4) });
      },
    },
    {
      id: 'sky: what about otto', a: N.what, b: N.ask, look: SKY_L, hand: 1.0,
      cam: path(SKY, [[N.what, [-0.5, 3.1, 4.6], [0.0, 2.45, 0], 50], [N.ask, [-0.1, 2.9, 4.0], [0.0, 2.35, 0], 50]]),
      act: (t, f) => { f.world.sky({ t, alt: 66, v: 12, streaks: 0.8, junk: 2, plane: { pos: V(-0.9 + 0.7 * (t - N.what), 5.2, -5), rz: 0.05 } }); air(f, t, 'otto', SKY, 0.05, 2.25, 0, 0.35, { face: 'worried', arms: 'flail', phase: t, walk: t * 1.5 }); },
    },
    // ------------------------------------------------ the early ask
    {
      id: 'sky: ask', a: N.ask, b: N.scale, look: SKY_L, hand: 0.9,
      cam: (t) => shake(path(SKY, [[N.ask, [0.4, 3.0, 5.9], [0.05, 2.35, 0], 52], [N.scale, [0.0, 2.9, 5.5], [0.05, 2.3, 0], 52]])(t), t, W.hits, 0.07, 3),
      act: (t, f) => {
        const press = t > W.sub - 0.05 && t < W.sub + 0.6, up = remap(t, N.ask - 0.12, W.like + 0.2); f.world.sky({ t, alt: 62, v: 9, streaks: 0.6, geese: 5, board: { pos: V(0.72, 2.35, 0.2), k: 0.92 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } });
        const b = t > W.hits - 0.1; air(f, t, 'otto', SKY, -0.68, 2.4, 0, 0.12, { face: b ? 'shock' : 'laugh', arms: b ? 'flail' : 'point', phase: t * 1.4, walk: t * 1.8, look: b ? 0 : 0.8, talk: talk(t, !b) }); kite(f, t, SKY, 1.05, 4.45, -0.4, 0.8);
      },
    },
    // ------------------------------------------------ ten kilometers up, thin air
    {
      id: 'scale: ten km', a: N.scale, b: N.out, look: SCALE_L, hand: 0.7,
      cam: path(SCALE, [[N.scale, [0.4, 3.1, 7.6], [0.02, 2.75, -0.8], 50], [N.out, [0.05, 3.5, 6.9], [0.02, 3.2, -0.8], 50]]),
      act: (t, f) => { f.world.scale({ t, px: -0.5 + 0.42 * (t - N.scale) }); const u = remap(t, W.ten, N.out + 0.4); air(f, t, 'otto', SCALE, 0.0, 4.3 - 1.0 * u * u - 0.25 * u, -0.45, 0.9 + 1.2 * u, { face: 'worried', arms: 'flail', phase: t, walk: t * 2 }, 0.44); f.world.label({ text: 'THIN AIR', pos: P(SCALE, 0.35, 5.1, -0.3), k: LBL(t, W.thin), size: 0.22 }); },
    },
    {
      id: 'sky: out cold', a: N.out, b: N.fast, look: SKY_L, hand: 0.8,
      cam: path(SKY, [[N.out, [0.6, 3.2, 5.2], [0.0, 2.55, 0], 50], [N.fast, [0.2, 3.0, 4.7], [0.0, 2.5, 0], 50]]),
      act: (t, f) => { const z = t > W.passes - 0.05; f.world.sky({ t, alt: 60, v: 10, streaks: 0.6, sign: { i: 0, pos: V(-0.72, 3.25 + 0.05 * Math.sin(t * 2), -0.6) } }); air(f, t, 'otto', SKY, 0.0, 2.35, 0, z ? 1.35 : 0.9, { face: z ? 'sleepy' : 'worried', arms: z ? 'belly' : 'flail', phase: t }); f.world.label({ text: 'zzz', pos: P(SKY, -0.3, 3.05 + 0.06 * Math.sin(t * 3), 0.3), k: LBL(t, W.passes + 0.45), size: 0.17 }); kite(f, t, SKY, 1.0, 3.7, -0.3, 0.85, z ? 'wide' : 'fly'); },
    },
    // ------------------------------------------------ faster and faster, then something strange
    {
      id: 'sky: faster', a: N.fast, b: N.watch, look: SKY_L, hand: 1.4,
      cam: path(SKY, [[N.fast, [-0.7, 3.6, 5.7], [0.05, 2.6, 0], 52], [N.watch, [-0.2, 3.3, 5.2], [0.05, 2.6, 0], 54]]),
      act: (t, f) => { const u = remap(t, N.fast, N.watch); f.world.sky({ t, alt: 56, v: 13, streaks: 1, junk: 1, gauge: { pos: V(0.85, 3.75, -0.2), kmh: 20 + 130 * u, k: 0.92 } }); air(f, t, 'otto', SKY, -0.15, 2.3, 0, 2.5, { face: 'sleepy', arms: 'hang', phase: t, walk: t * 0.6 }); },
    },
    {
      id: 'sky: twelve seconds', a: N.watch, b: N.push, look: SKY_L, hand: 0.8,
      cam: path(SKY, [[N.watch, [0.6, 3.3, 5.8], [0.0, 2.7, 0], 52], [N.push, [0.1, 3.0, 5.2], [0.0, 2.65, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 50, v: 12, streaks: 0.7, watch: { pos: V(-0.62, 3.75, -0.2), s: 4 + 8.05 * remap(t, N.watch, W.twelve + 0.15), k: 0.95 } }); air(f, t, 'otto', SKY, -0.1, 2.2, 0, 1.4, { face: 'sleepy', arms: 'belly' }); kite(f, t, SKY, 0.98, 3.35, 0.1, 1.05, t > W.strange - 0.1 ? 'wide' : 'fly'); burst(f, t, W.twelve + 0.15, P(SKY, -0.62, 3.6, 0), 0.9, 12, 1.0); },
    },
    {
      id: 'sky: push and pull', a: N.push, b: N.stop, look: SKY_L, hand: 0.7,
      cam: path(SKY, [[N.push, [-0.4, 3.1, 6.5], [0.0, 2.65, 0], 52], [N.stop, [0.0, 3.0, 6.1], [0.0, 2.7, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 46, v: 9, streaks: 0.5, clouds: 0.7, arrows: { up: 0.95 * easeOutCubic(remap(t, W.the0 + 0.05, W.up1 + 0.15)), down: 0.95 * easeOutCubic(remap(t, W.gravity - 0.2, W.gravity + 0.3)), y: 3.7 } }); air(f, t, 'otto', SKY, 0.0, 2.35, 0.1, 1.45, { face: 'sleepy', arms: 'belly' }); },
    },
    {
      id: 'sky: two hundred', a: N.stop, b: N.tower, look: SKY_L, hand: 0.8,
      cam: path(SKY, [[N.stop, [0.0, 3.0, 6.1], [0.0, 2.7, 0], 52], [N.tower, [0.4, 3.1, 5.5], [0.0, 2.75, 0], 52]]),
      act: (t, f) => { const u = remap(t, W.so1 + 0.1, W.two - 0.1); f.world.sky({ t, alt: 42, v: 10, streaks: 0.6, gauge: { pos: V(0.0, 3.95, -0.4), kmh: 150 + 50 * easeOutCubic(u), k: 1.15 } }); air(f, t, 'otto', SKY, 0.0, 2.3, 0.1, 1.45, { face: 'sleepy', arms: 'belly' }); kite(f, t, SKY, 1.05, 3.0, 0.0, 0.8); },
    },
    // ------------------------------------------------ no faster than from a very tall tower
    {
      id: 'tower: from a plane', a: N.tower, b: N.tower2, look: TOWER_L, hand: 0.9,
      cam: path(TOWER, [[N.tower, [-1.3, 3.0, 6.2], [0.1, 2.75, -1.4], 54], [N.tower2, [-0.8, 2.9, 5.9], [0.1, 2.7, -1.4], 54]]),
      act: (t, f) => { f.world.tower({ t, t0: N.tower }); air(f, t, 'otto', TOWER, -0.72, 2.45, 0, 0.5, { face: 'sleepy', arms: 'hang' }, 0.9); f.world.label({ text: 'FROM A PLANE', pos: P(TOWER, -0.62, 3.85, 0.1), k: LBL(t, N.tower + 0.35), size: 0.19 }); },
    },
    {
      id: 'tower: from a tower', a: N.tower2, b: N.sq, look: TOWER_L, hand: 0.9,
      cam: path(TOWER, [[N.tower2, [-0.8, 2.9, 5.9], [0.1, 2.7, -1.4], 54], [N.sq, [-0.4, 2.8, 5.9], [0.1, 2.75, -1.4], 54]]),
      act: (t, f) => { f.world.tower({ t, t0: N.tower }); air(f, t, 'otto', TOWER, -0.72, 2.45, 0, 0.5, { face: 'sleepy', arms: 'hang' }, 0.9); const u = easeOutCubic(remap(t, N.tower2 + 0.1, W.tall + 0.1)); air(f, t, 'mabel', TOWER, 0.8, lerp(6.6, 2.4, u), 0, -0.5, { face: 'shock', arms: 'flail', phase: t * 1.5, walk: t * 2, look: -0.6 }); f.world.label({ text: 'SAME SPEED', pos: P(TOWER, 0.05, 3.95, 0.1), k: LBL(t, W.tall + 0.35), size: 0.24 }); },
    },
    // ------------------------------------------------ the squirrel has it easier
    {
      id: 'sky: squirrel', a: N.sq, b: N.park, look: SKY2_L, hand: 0.9,
      cam: path(SKY, [[N.sq, [0.5, 2.9, 4.4], [0.0, 2.75, 0], 50], [N.park, [-0.1, 2.8, 3.9], [0.0, 2.7, 0], 50]]),
      act: (t, f) => { f.world.sky({ t, alt: 34, v: 4, streaks: 0.3, geese: 5, extras: 4 }); kite(f, t, SKY, 0, 2.85, 0, 1.75); },
    },
    {
      id: 'park: it lands', a: N.park, b: N.wake, look: PARK_L, hand: 0.8,
      cam: path(PARK, [[N.park, [-0.5, 2.3, 6.2], [0.0, 2.3, -1.0], 52], [W.walk, [0.0, 1.8, 5.4], [0.1, 1.7, -1.0], 52], [N.wake, [0.3, 1.7, 5.3], [0.1, 1.65, -1.0], 52]]),
      act: (t, f) => {
        f.world.park({ t }); const l = W.fall + 0.55, u = remap(t, N.park, l);
        if (t < l) kite(f, t, PARK, -0.3 + 0.25 * Math.sin(t * 2.2), lerp(4.9, 0.75, u), lerp(0.3, 1.5, u), lerp(1.25, 0.92, u)); else { const w = t > W.walk - 0.1; f.world.squirrel({ pos: P(PARK, w ? -0.3 + 0.5 * (t - W.walk + 0.1) : -0.3, 0.3 * Math.exp(-(t - l) * 5) * Math.abs(Math.sin((t - l) * 9)), 1.5), mood: w ? ((t * 5) % 1 < 0.5 ? 'walkA' : 'walkB') : 'happy', size: 0.92, sy: 1 - 0.25 * Math.exp(-(t - l) * 7), rz: wag(t, 8) }); burst(f, t, l, P(PARK, -0.3, 0.2, 1.6), 0.6, 10, 0.9); }
      },
    },
    // ------------------------------------------------ he wakes; water?
    {
      id: 'sky: awake', a: N.wake, b: N.lake, look: SKY2_L, hand: 1.0,
      cam: path(SKY, [[N.wake, [-0.6, 3.4, 5.4], [0.0, 2.5, 0], 50], [N.lake, [-0.1, 3.1, 4.6], [0.0, 2.45, 0], 50]]),
      act: (t, f) => { const w = t > W.wakes; f.world.sky({ t, alt: 24, v: 10, streaks: 0.7, junk: 1, sign: { i: 2, pos: V(0.72, 3.2 + 0.05 * Math.sin(t * 2), -0.6) } }); air(f, t, 'otto', SKY, -0.1, 2.3, 0, lerp(1.4, 0.2, easeInOutSine(remap(t, W.wakes - 0.1, W.wakes + 0.5))), { face: w ? 'shock' : 'sleepy', arms: w ? 'flail' : 'belly', phase: t * 1.5, walk: w ? t * 2 : undefined }); },
    },
    {
      id: 'lake: aim', a: N.lake, b: N.bonk, look: LAKE_L, hand: 0.9,
      cam: path(LAKE, [[N.lake, [0.5, 2.8, 6.6], [0.0, 2.3, -1.0], 52], [N.bonk, [0.2, 2.4, 6.2], [0.0, 1.95, -1.0], 52]]),
      act: (t, f) => { f.world.lake({ t }); const u = remap(t, N.lake, N.bonk); air(f, t, 'otto', LAKE, 0.55, 4.0 - 1.5 * u * u, 0, 2.75, { face: 'laugh', arms: 'up', walk: t }, 0.9); },
    },
    {
      id: 'lake: bonk', a: N.bonk, b: N.egg, look: LAKE_L, hand: 0.8,
      cam: (t) => shake(path(LAKE, [[N.bonk, [0.6, 2.1, 5.8], [0.2, 1.05, -0.6], 50], [N.egg, [0.2, 1.9, 5.4], [0.2, 1.0, -0.6], 50]])(t), t, W.nope + 0.02, 0.2, 4),
      act: (t, f) => { f.world.lake({ t, hard: t - W.nope + 0.06 }); f.put('otto', P(LAKE, 0.55, 0.52, 0.15), { face: t > W.at0 ? 'worried' : 'shock', arms: 'belly', talk: undefined }, false, { blob: false, roll: Math.PI / 2 - 0.05 + 0.02 * Math.sin(t * 3), pivot: 0.92 }); f.world.sparks(0, 5, t, 0.45, (u, i) => [P(LAKE, -0.02 + 0.28 * Math.cos(u * 6.283 + i * 0.4), 1.25 + 0.14 * Math.sin(u * 6.283 + i * 0.4), 0.25), 0.9, t * 2 + i]); f.world.squirrel({ pos: P(LAKE, -0.95, 0.46, -1.1), mood: 'wide', size: 1.0, rz: wag(t, 5) }); f.world.label({ text: 'CONCRETE-ISH', pos: P(LAKE, 0.5, 1.72, 0.1), k: LBL(t, W.concrete - 0.2), size: 0.2 }); },
    },
    // ------------------------------------------------ something that stops him slowly
    {
      id: 'park: the egg', a: N.egg, b: N.trees, look: PARK_L, hand: 0.7,
      cam: path(PARK, [[N.egg, [-0.2, 2.1, 5.4], [0.1, 2.05, -0.6], 52], [N.trees, [0.2, 1.9, 4.9], [0.15, 1.8, -0.6], 52]]),
      act: (t, f) => { f.world.park({ t, egg: t - (W.stops - 0.35) }); const d = t > W.stops - 0.35; f.put('mabel', P(PARK, -0.72, 0, 0.1), { face: d ? 'laugh' : 'smirk', arms: d ? 'point' : 'raise', look: 0.8, talk: talk(t), phase: t }); },
    },
    {
      id: 'woods: trees', a: N.trees, b: N.snow, look: WOODS_L, hand: 0.7,
      cam: path(WOODS, [[N.trees, [-0.6, 3.0, 5.6], [-0.1, 3.0, -1.6], 54], [N.snow, [-0.3, 2.4, 5.6], [0.0, 2.3, -1.4], 54]]),
      act: (t, f) => { f.world.woods({ t }); f.world.squirrel({ pos: P(WOODS, -0.55, 0.2, 0.5), mood: 'stand', size: 1.0, rz: wag(t, 5) }); },
    },
    {
      id: 'woods: snow', a: N.snow, b: N.bomb, look: WOODS_L, hand: 0.7,
      cam: path(WOODS, [[N.snow, [-0.3, 2.4, 5.6], [0.0, 2.3, -1.4], 54], [N.bomb, [0.3, 1.7, 4.8], [0.05, 1.55, -0.6], 54]]),
      act: (t, f) => { f.world.woods({ t, hit: (t - W.snow + 0.1) / 0.9 }); const h = t > W.snow - 0.1; f.world.squirrel({ pos: P(WOODS, -0.55, 0.2 + (h ? 0.1 * Math.abs(Math.sin(t * 9)) : 0), 0.5), mood: h ? 'happy' : 'stand', size: 1.0, rz: wag(t, 7) }); },
    },
    // ------------------------------------------------ 1944
    {
      id: 'sky: the bomber', a: N.bomb, b: N.pine, look: NIGHT_L(0), hand: 1.0,
      cam: path(SKY, [[N.bomb, [-0.6, 2.6, 7.2], [0.1, 3.4, -1.0], 52], [W.jumped, [-0.2, 2.8, 6.4], [0.1, 3.2, -1.0], 52], [N.pine, [0.3, 3.2, 5.6], [0.05, 2.6, 0], 52]]),
      act: (t, f) => {
        const u = t - N.bomb, j = W.jumped - 0.05, bx = -0.35 + 0.2 * u; f.world.sky({ t, alt: 60, v: 5, streaks: 0.35, clouds: 0.8, extras: 0, bomber: { pos: V(bx, 4.4 + 0.25 * Math.max(0, t - j), -1.2), rz: -0.06 + 0.03 * Math.sin(t * 3) } }); f.world.label({ text: '1944', pos: P(SKY, 0.0, 5.5 - 0.1 * u, -0.6), k: LBL(t, N.bomb + 0.3) * (1 - remap(t, W.five - 0.4, W.five - 0.1)), size: 0.3 });
        if (t > j) { const k = Math.min(1, (t - j) / 1.4); f.world.airman({ pos: P(SKY, lerp(-0.35, 0.1, k), lerp(4.1, 2.45, k * k) + 0.06 * Math.sin(t * 3), 0.1), mood: (t * 6) % 1 < 0.5 ? 'fall' : 'fallB', size: lerp(0.8, 1.6, k), rz: -0.5 + 0.35 * Math.sin(t * 2.4), mid: true }); }
      },
    },
    {
      id: 'woods: pine and snow', a: N.pine, b: N.leg, look: WNIGHT_L, hand: 0.9,
      cam: (t) => shake(path(WOODS, [[N.pine, [0.5, 2.9, 6.0], [0.05, 2.7, -0.8], 54], [W.caught, [0.2, 2.2, 5.4], [0.05, 1.6, -0.8], 54], [N.leg, [0.1, 1.9, 5.0], [0.05, 1.3, -0.6], 54]])(t), t, W.caught + 0.05, 0.12, 4),
      act: (t, f) => { const l = W.caught + 0.05, u = remap(t, N.pine, l); f.world.woods({ t, night: true, hit: (t - l) / 0.95, shake: t < l ? 1 : Math.exp(-(t - l) * 4) }); if (t < l) f.world.airman({ pos: P(WOODS, 0.1 + 0.3 * Math.sin(t * 7), lerp(5.2, 0.9, u * u * 0.6 + u * 0.4), 0.4), mood: (t * 7) % 1 < 0.5 ? 'fall' : 'fallB', size: 1.45, rz: 0.5 * Math.sin(t * 6), mid: true }); else f.world.airman({ pos: P(WOODS, 0.1, 0.2, 0.62), mood: 'sit', size: 1.45, sy: 1 - 0.3 * Math.exp(-(t - l) * 6) }); },
    },
    {
      id: 'woods: his leg', a: N.leg, b: N.diver, look: WNIGHT_L, hand: 0.7,
      cam: path(WOODS, [[N.leg, [0.1, 1.9, 5.0], [0.05, 1.3, -0.6], 54], [N.diver, [-0.2, 1.8, 4.7], [0.05, 1.22, -0.4], 54]]),
      act: (t, f) => { f.world.woods({ t, night: true }); f.world.airman({ pos: P(WOODS, 0.1, 0.2 + (t > W.thats ? 0.04 * Math.abs(Math.sin(t * 8)) : 0), 0.62), mood: 'sit', size: 1.45, rz: wag(t, 4) }); f.world.label({ text: 'OW', pos: P(WOODS, -0.72, 1.85, 0.6), k: LBL(t, W.leg), size: 0.24 }); },
    },
    // ------------------------------------------------ 2016, on purpose
    {
      id: 'sky: on purpose', a: N.diver, b: N.net, look: SKY2_L, hand: 1.0,
      cam: path(SKY, [[N.diver, [0.6, 3.3, 5.4], [0.05, 2.75, 0], 52], [N.net, [0.1, 3.1, 4.7], [0.0, 2.65, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 40, v: 11, streaks: 0.8, plane: { pos: V(-1.4 + 0.55 * (t - N.diver), 5.1, -3.5), rz: 0.04 } }); const b = t > W.purpose - 0.1; f.world.diver({ pos: P(SKY, 0.02 + 0.08 * Math.sin(t * 2), 2.65 + 0.07 * Math.sin(t * 3), 0.1), mood: b ? 'cheer' : (t * 6) % 1 < 0.5 ? 'fall' : 'fallB', size: 1.75, rz: 0.25 * Math.sin(t * 2.2), mid: true }); f.world.label({ text: '2016', pos: P(SKY, 0.66, 3.95, 0), k: LBL(t, N.diver + 0.3), size: 0.26 }); },
    },
    {
      id: 'net: caught', a: N.net, b: N.recap, look: NET_L, hand: 0.8,
      cam: (t) => shake(path(NET, [[N.net, [0.5, 3.4, 6.2], [0.0, 2.35, -1.2], 54], [N.recap, [0.1, 3.0, 5.6], [0.0, 2.05, -1.2], 54]])(t), t, W.net - 0.1, 0.08, 3),
      act: (t, f) => { const l = W.net - 0.1, e = t - l, sag = e > 0 ? 0.35 + 0.75 * Math.exp(-e * 2.6) * Math.cos(e * 9) : 0; f.world.net({ t, sag }); const y = e < 0 ? lerp(4.7, 1.75, remap(t, N.net, l) ** 1.6) : 1.5 - sag + 0.05; f.world.diver({ pos: P(NET, 0, y, -1.45), mood: e < 0 ? 'fall' : 'cheer', size: 1.45, rz: e < 0 ? 0.3 : wag(t, 5, 0.05) }); burst(f, t, l, P(NET, 0, 1.75, -1.0), 1, 16, 2.4); },
    },
    // ------------------------------------------------ so: the ground wins; the backpack
    {
      id: 'sky: so', a: N.recap, b: N.score, look: SKY2_L, hand: 1.0,
      cam: path(SKY, [[N.recap, [-0.6, 3.6, 5.7], [0.0, 2.6, 0], 52], [N.score, [0.1, 3.3, 5.0], [0.0, 2.55, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 15, v: 11, streaks: 0.8, junk: 1, sign: { i: 3, pos: V(-0.8, 3.7 + 0.05 * Math.sin(t * 2), -0.6) } }); air(f, t, 'otto', SKY, -0.05, 2.35, 0, 0.55 + 0.25 * Math.sin(t * 2), { face: 'worried', arms: 'flail', phase: t * 1.3, walk: t * 2 }); kite(f, t, SKY, 1.05, 3.6, -0.2, 0.9); },
    },
    {
      id: 'park: the score', a: N.score, b: N.check, look: PARK_L, hand: 0.7,
      cam: path(PARK, [[N.score, [-0.4, 2.0, 5.9], [0.05, 2.1, -1.0], 53], [N.check, [0.1, 1.9, 5.7], [0.05, 2.02, -1.0], 53]]),
      act: (t, f) => { f.world.park({ t, score: true }); const w = t > W.wins - 0.05; f.put('mabel', P(PARK, -0.05, 0, 0.2), { face: w ? 'smirk' : 'neutral', arms: w ? 'shrug' : 'raise', talk: talk(t, !w), phase: t }); burst(f, t, W.wins, P(PARK, -0.5, 2.6, -0.9), 0.9, 12, 0.9); },
    },
    {
      id: 'sky: check', a: N.check, b: N.who, look: SKY2_L, hand: 0.9,
      cam: path(SKY, [[N.check, [0.4, 3.0, 5.0], [0.05, 2.6, 0], 52], [N.who, [0.1, 3.0, 5.0], [0.05, 2.75, 0], 52]]),
      act: (t, f) => { f.world.sky({ t, alt: 12, v: 9, streaks: 0.6, extras: 2 }); air(f, t, 'otto', SKY, -0.5, 2.4, 0, 0.1, { face: t > W.your ? 'shock' : 'worried', arms: 'grope', look: t > W.your ? 0.9 : 0, turn: t > W.your ? 0.5 : 0, walk: t * 1.5 }); kite(f, t, SKY, 0.8, 2.95, 0.1, t > W.your ? 1.4 : 1.2, t > W.your ? 'wide' : 'fly'); },
    },
    {
      id: 'sky: who is wearing it', a: N.who, b: W.end + 0.01, look: SKY2_L, hand: 0.7,
      cam: path(SKY, [[N.who, [0.1, 3.0, 5.0], [0.05, 2.75, 0], 52], [N.who + 0.55, [0.2, 3.3, 7.0], [0.0, 3.3, 0], 52], [W.end, [-0.2, 3.3, 6.7], [0.0, 3.25, 0], 52]]),
      act: (t, f) => { const o = N.who + 0.25, k = easeOutCubic(remap(t, o, o + 0.45)), s = 0.09 * Math.sin(t * 2.2); f.world.sky({ t: t, alt: 11, v: 3, streaks: 0.2, extras: 2, chute: { pos: V(0 + s, 4.7, 0), k, rz: s * 0.6 } }); if (k < 0.05) { air(f, t, 'otto', SKY, -0.5, 2.4, 0, 0.1, { face: 'shock', arms: 'grope', look: 0.9, turn: 0.5, walk: t * 1.5 }); kite(f, t, SKY, 0.8, 2.95, 0.1, t > W.your ? 1.4 : 1.2, t > W.your ? 'wide' : 'fly'); } else { f.world.squirrel({ pos: P(SKY, s * 0.8, 2.72, 0.12), mood: 'hang', size: 1.05, rz: s }); f.put('otto', P(SKY, s * 0.5, 1.15, 0.05), { face: t > W.whos + 0.3 ? 'smirk' : 'laugh', arms: 'up', walk: undefined, phase: 0 }, false, { blob: false, sx: 0.85, sy: 0.85, roll: s * 1.4 }); burst(f, t, o + 0.05, P(SKY, 0, 4.6, 0.6), 1, 14, 1.7); } },
    },
  ];
  joinAt(S, 'sky: push', N.stop, 0.4);
  joinAt(S, 'tower: from a plane', N.tower2, 0.4);
  joinAt(S, 'woods: trees', N.snow, 0.35);
  joinAt(S, 'woods: pine', N.leg, 0.35);
  joinAt(S, 'sky: check', N.who, 0.2);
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

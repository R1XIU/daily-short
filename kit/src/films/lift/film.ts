// "What happens if your elevator cable snaps?": Otto cuts the cables one by one, a little wheel upstairs stops him, a snail
// takes the stairs (an original story and cast: films/21-lift/PILES.md), in the Ricks Clips format (STYLE.md). The machinery
// is the pepper film's. Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CAFE, CINEMA, CITY, EXPO, EXY, GOV, LOBBY, PIT, RAIL, SCALE, scaleCw, STAGE, TOP, TOWER, World } from './world';
import { CAFE_L, CINEMA_L, CITY_L, DROP_L, EnvKind, EXPO_L, LOBBY_L, Look, PIT_L, RAIL_F, RAIL_L, SCALE_L, SHAFT_L, skyLight, STAGE_L, TOP_F, TOP_L, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`lift: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`lift: no word "${s}" ${n}`); return k.s; };
const W = {
  snaps: at('snaps'), nowhere: at('nowhere'), so0: at('So'), long: at('long'), drop: at('drop'), like: at('Like'), sub: at('subscribe'), before: at('before'), close: at('close'), see: at('See'), one0: at('one'), hangs: at('hangs'), several: at('several'), each: at('each'), hold: at('hold'), so1: at('So', 1), snip1: at('snips'), noth: at('Nothing'), he0: at('He'), snip2: at('snips', 1), still: at('Still'), mabel: at('Mabel'), stairs: at('stairs'), then: at('Then'), cuts: at('cuts'), all: at('all', 1),
  now: at('Now'), falls: at('falls'), for0: at('For'), because: at('Because'), wheel: at('wheel'), watching: at('watching'), too: at('Too'), yanks: at('yanks'), steel: at('steel'), bite: at('bite'), in0: at('In'), stood: at('stood'), had: at('had'), cut0: at('cut'), cut1: at('cut', 1), he1: at('He', 1), inches: at('inches'), but: at('But'), fail: at('fail'), surely: at('Surely'), jump: at('jump'), nope: at('Nope'), floor: at('floor'),
  in1: at('In', 1), york: at('York'), it1: at('It', 1), fell: at('fell'), floors: at('floors'), the: at('The'), lived: at('lived'), the1: at('The', 1), piled: at('piled'), spring: at('spring'), and: at('And'), strange: at('strange'), an: at('An'), weighs: at('weighs'), counter: at('counterweight'), so2: at('So', 2), brakes: at('brakes'), up: at('up', 1), so3: at('So', 3), snaps2: at('snaps', 1), other: at('The', 2), hold2: at('hold', 1), jaws: at('jaws', 2), catch: at('catch'), and2: at('and', 5), lunch: at('lunch'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  snap: W.snaps - 0.22, movie: W.so0 - L, ask: W.like - L, see: W.see - L, stage: W.each - L, snip: W.so1 - L, snip2: W.he0 - L, stairs: W.mabel - L, cut: W.then - L, fall: W.now - L, gov: W.because - L, fast: W.too - L, jaws: W.steel - L, expo: W.in0 - L, axe: W.had - L, inch: W.he1 - L, gums: W.but - L, jump: W.surely - L, nope: W.nope - L,
  city: W.in1 - L, tower: W.it1 - L, pit: W.the - L, coil: W.the1 - L, wink: W.and - L, scale: W.an - L, up: W.so2 - L, recap: W.so3 - L, hold: W.other - L, catch: W.jaws - L, lunch: W.and2 - L,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
const wag = (t: number, hz = 5, a = 0.03) => a * Math.sin(t * hz);
const O = V(0, 0, 0);
/** how far he has fallen since t0: it builds up to a steady rush */
const fallen = (t: number, t0: number, v = 15) => { const u = Math.max(0, t - t0), T = 0.9; return u < T ? (v * u * u) / (2 * T) : v * (u - T / 2); };

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  /** the snail on the shaft's left wall, climbing */
  const climb = (f: Film, y: number, t: number, mood: 'crawl' | 'blink' | 'sweat' | 'wide' = 'sweat', size = 0.5) => f.world.snail({ pos: V(-1.4, y, 0.15), mood, size, flip: true, rz: -Math.PI / 2, sy: 1 + 0.06 * Math.sin(t * 7) });
  const grit = (f: Film, t: number, o: THREE.Vector3, k: number, side: number, from = 0, n = 18) => f.world.sparks(from, n, t, 2.6, (u, i) => { const a = 0.5 + 2.2 * ((i * 0.7549) % 1); return [P(o, side * (0.1 + 1.1 * u * Math.sin(a)), 0.95 * u * Math.cos(a) + 0.7 * u - 0.4 * u * u, 0.15 + 0.3 * Math.sin(i * 2) * u), k * (1.35 - 0.9 * u), i + 5 * u]; });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: the car, the ropes, the bang
    {
      id: 'hook: falling? (short)', a: 0, b: N.snap, look: DROP_L, hand: 1.2,
      cam: (t) => shake(path(O, [[0, [0.4, 1.4, 5.6], [-0.1, 1.45, 0], 52], [N.snap, [0.05, 1.5, 4.9], [-0.1, 1.5, 0], 52]])(t), t, 0, 0.1, 2.5),
      act: (t, f) => {
        f.world.shaft({ t, scroll: 6 + 14 * t, cables: 0, snapT: -0.3, rz: 0.05 * Math.sin(t * 9), light: 1.8 });
        f.put('otto', V(-0.1, 0.24 + 0.06 * Math.sin(t * 7), 0.1), { face: 'shock', arms: 'flail', phase: t * 1.2, frizz: 1, shake: 4 * Math.sin(t * 55) }, false, { blob: false });
        climb(f, 2.6 - 0.4 * t, t, 'wide', 0.55);
      },
    },
    {
      id: 'shaft: one snaps, nothing moves', a: N.snap, b: N.movie, look: SHAFT_L, hand: 0.8,
      cam: (t) => shake(path(O, [[N.snap, [0.45, 2.9, 5.5], [-0.05, 2.15, -0.1], 52], [W.snaps + 0.45, [0.3, 2.6, 5.4], [-0.05, 2.0, -0.1], 52], [W.nowhere, [0.05, 1.75, 5.4], [-0.1, 1.5, 0], 52], [N.movie, [0.0, 1.65, 4.9], [-0.1, 1.45, 0], 52]])(t), t, W.snaps, 0.12, 4),
      act: (t, f) => {
        const sn = t > W.snaps - 0.02;
        f.world.shaft({ t, scroll: 6, cables: sn ? 4 : 5, snapT: W.snaps - 0.02, y: sn ? -0.05 * Math.exp(-(t - W.snaps) * 5) * Math.cos((t - W.snaps) * 26) : 0 });
        f.put('otto', V(-0.08, 0.02, 0.1), { face: t < W.nowhere - 0.2 ? 'shock' : t < W.nowhere + 0.5 ? 'worried' : 'neutral', arms: t < W.nowhere - 0.2 ? 'up' : 'down', armsFrom: 'up', armsK: remap(t, W.nowhere - 0.2, W.nowhere + 0.1), look: t < W.nowhere ? 0 : Math.sin(t * 4) });
        climb(f, 0.6 + 0.25 * (t - N.snap), t);
        if (sn) grit(f, W.snaps + (t - W.snaps) * 0.35, V(-0.36, 3.2, 0), clamp01(1.2 - (t - W.snaps) * 2), 1);
        f.world.label({ text: 'SNAP!', pos: V(0.55, 3.75, 0.3), k: LBL(t, W.snaps, 0.05, 0.15) * (1 - remap(t, W.nowhere - 0.25, W.nowhere)), size: 0.2 });
      },
    },
    // ------------------------------------------------ as films show it
    {
      id: 'cinema: the long drop', a: N.movie, b: N.ask, look: CINEMA_L, hand: 0.8,
      cam: path(CINEMA, [[N.movie, [0.7, 2.6, 4.9], [0.1, 2.3, -1.6], 52], [N.ask, [0.1, 2.5, 4.1], [0.05, 2.5, -1.8], 52]]),
      act: (t, f) => {
        f.world.cinema({ t });
        f.put('otto', P(CINEMA, -0.5, 0.02, -0.55), { face: 'shock', arms: 'up', shake: 2 * Math.sin(t * 40), turn: 0.2 });
        f.world.snail({ pos: P(CINEMA, 0.62, 1.0, 0.35), mood: 'wide', size: 0.62, flip: true, rz: wag(t, 9) });
      },
    },
    // ------------------------------------------------ the early ask, before the doors close
    {
      id: 'lobby: ask', a: N.ask, b: N.see, look: LOBBY_L, hand: 0.8,
      cam: path(LOBBY, [[N.ask, [0.3, 1.8, 5.7], [0.05, 1.75, -0.6], 50], [N.see, [0.0, 1.75, 5.2], [0.05, 1.72, -0.6], 50]]),
      act: (t, f) => {
        const press = t > W.sub - 0.05 && t < W.before - 0.05, up = remap(t, N.ask - 0.12, W.like + 0.2);
        f.world.lobby({ t, open: 1 - 0.93 * easeInOutSine(remap(t, W.before + 0.1, W.close + 0.35)), stool: P(O, 0.62, 0, 0.95), board: { pos: V(0.62, 2.28, 0.35), k: 0.78 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } });
        f.put('otto', P(LOBBY, -0.32, 0.04, -1.3), { face: t > W.close - 0.3 ? 'shock' : 'laugh', arms: 'wave', phase: t, look: 0.7 });
        f.world.snail({ pos: P(LOBBY, 0.55, 0.64, 0.98), mood: press ? 'wide' : (t * 1.1) % 1 < 0.12 ? 'blink' : 'crawl', size: 0.72, rz: press ? 0.12 * Math.sin((t - W.sub) * 14) : wag(t, 4) });
        f.put('mabel', P(LOBBY, -0.92, 0, -0.2), { face: 'smirk', arms: 'hips', look: 0.8, turn: 0.3 });
      },
    },
    // ------------------------------------------------ not one cable
    {
      id: 'shaft: from one to several', a: N.see, b: N.stage, look: SHAFT_L, hand: 0.8,
      cam: path(O, [[N.see, [0.1, 1.7, 5.3], [0.0, 1.5, 0], 52], [W.one0, [0.25, 3.3, 4.8], [0.0, 2.9, -0.1], 52], [W.several, [0.0, 4.3, 4.2], [-0.05, 3.5, -0.2], 52], [N.stage, [-0.1, 4.35, 3.8], [-0.05, 3.55, -0.2], 52]]),
      act: (t, f) => {
        f.world.shaft({ t, scroll: 6 - 1.6 * (t - N.see), cables: 5, cw: 5.2 - 1.4 * (t - N.see) }); f.world.cw({ pos: V(1.72, 3.2 - 1.4 * (t - N.see) + 0.2, -0.7), mood: 'calm', size: 0.95 });
        f.put('otto', V(-0.1, 0.02, 0.1), { face: 'smug', arms: 'hips', look: 0.4 });
        climb(f, 1.0 + 0.95 * (t - N.see), t);
        // each rope counted, with a tick of light
        CXN.forEach((x, i) => { const k = remap(t, W.hangs + i * 0.13, W.hangs + 0.16 + i * 0.13); if (k > 0 && k < 1) f.world.sparks(i * 5, 5, t, 1, (u, j) => [V(x + 0.2 * k * Math.cos(j * 1.257), 3.7 + 0.2 * k * Math.sin(j * 1.257), 0.05), 0.75 * (1 - k)]); });
      },
    },
    {
      id: 'stage: one holds it all', a: N.stage, b: N.snip, look: STAGE_L, hand: 0.8,
      cam: path(STAGE, [[N.stage, [-0.5, 3.4, 5.9], [0.0, 3.5, -0.4], 52], [N.snip, [0.1, 3.2, 6.6], [0.0, 3.1, -0.4], 52]]),
      act: (t, f) => { f.world.stage({ t }); f.world.snail({ pos: P(STAGE, 1.35, 0.18, 0.75), mood: 'sweat', size: 0.8, rz: wag(t, 6, 0.06) }); },
    },
    // ------------------------------------------------ snip, snip
    {
      id: 'roof: one', a: N.snip, b: N.snip2, look: SHAFT_L, hand: 0.8,
      cam: (t) => shake(path(O, [[N.snip, [0.45, 4.3, 4.6], [0.0, 3.55, 0], 52], [N.snip2, [0.1, 4.2, 4.1], [-0.02, 3.6, 0], 52]])(t), t, W.snip1 + 0.12, 0.06, 5),
      act: (t, f) => roof(t, f, 5, W.snip1 + 0.12, W.noth, 1.0),
    },
    {
      id: 'roof: another', a: N.snip2, b: N.stairs, look: SHAFT_L, hand: 0.8,
      cam: (t) => shake(path(O, [[N.snip2, [-0.3, 4.0, 4.0], [0.02, 3.6, 0], 52], [N.stairs, [-0.05, 4.2, 4.5], [0.0, 3.6, 0], 52]])(t), t, W.snip2 + 0.12, 0.06, 5),
      act: (t, f) => { roof(t, f, 4, W.snip2 + 0.12, W.still + 0.2, 2.3); f.world.label({ text: 'STILL HERE', pos: V(0.05, 4.95, 0.3), k: LBL(t, W.still + 0.25), size: 0.14 }); },
    },
    {
      id: 'lobby: the stairs', a: N.stairs, b: N.cut, look: LOBBY_L, hand: 0.8,
      cam: path(LOBBY, [[N.stairs, [1.3, 1.8, 5.2], [1.95, 1.75, -1], 50], [N.cut, [1.9, 1.75, 4.4], [2.3, 1.75, -1.2], 50]]),
      act: (t, f) => {
        const u = easeInOutSine(remap(t, N.stairs - 0.2, N.cut + 0.2)); f.world.lobby({ t, open: 0.02, dial: 0.3 });
        f.put('mabel', P(LOBBY, lerp(1.55, 2.6, u), 0.0 + (u > 0.75 ? 0.27 : 0), lerp(0.3, -0.9, u)), { face: 'smug', arms: 'hips', walk: t * 2.2, look: 0.5, turn: 0.3 });
        f.world.snail({ pos: P(LOBBY, lerp(0.95, 1.75, u), 0, 0.75), mood: 'crawl', size: 0.6, sy: 1 + 0.07 * Math.sin(t * 9) });
      },
    },
    {
      id: 'roof: all of them (short)', a: N.cut, b: N.fall, look: SHAFT_L, lookFn: (t) => mixL(SHAFT_L, DROP_L, smoothstep(W.all - 0.1, W.all + 0.15, t)), hand: 1.0,
      cam: (t) => shake(path(O, [[N.cut, [0.2, 3.95, 3.8], [0.0, 3.55, 0], 52], [N.fall, [0.0, 3.9, 4.6], [0.0, 3.6, 0], 52]])(t), t, W.all - 0.02, 0.14, 4),
      act: (t, f) => {
        const go = t > W.all; f.world.shaft({ t, scroll: 6 + fallen(t, W.all, 13), cables: go ? 0 : 3, snapT: go ? W.all : W.cuts, rz: 0 });
        f.put('otto', V(-0.62, 2.45, 0.32), { face: go ? 'shock' : 'determined', arms: 'point', grip: 'cutter', look: 1, turn: 0.4, shake: go ? 5 * Math.sin(t * 60) : 3 * Math.sin(t * 40), frizz: go ? 1 : 0 });
        if (go) grit(f, W.all + (t - W.all) * 0.7, V(0, 3.4, 0.1), clamp01(1.4 - (t - W.all) * 3), 1, 0, 24);
      },
    },
    // ------------------------------------------------ he falls, for a moment
    {
      id: 'shaft: he falls', a: N.fall, b: N.gov, look: DROP_L, hand: 1.3,
      cam: path(O, [[N.fall, [0.1, 2.2, 6.6], [0.15, 1.7, 0], 54], [W.for0, [0.35, 1.5, 5.9], [0.05, 1.5, 0], 54], [N.gov, [0.1, 1.4, 5.2], [-0.05, 1.4, 0], 54]]),
      act: (t, f) => {
        f.world.shaft({ t, scroll: 12 + 14 * (t - N.fall), cables: 0, snapT: W.all, rz: 0.06 * Math.sin(t * 8), light: 1.8 });
        f.put('otto', V(-0.05 + 0.1 * Math.sin(t * 2.3), 1.12 + 0.1 * Math.sin(t * 3), 0.1), { face: 'shock', arms: 'flail', phase: t * 1.2, frizz: 1, tilt: 0.12 * Math.sin(t * 5) }, false, { blob: false, roll: 0.16 * Math.sin(t * 2.6), pivot: 0.9 });
        const pass = (t - W.for0 + 0.7) / 1.4; climb(f, -2.2 + 7.5 * pass, t, 'wide', 0.6);
      },
    },
    // ------------------------------------------------ the little wheel upstairs
    {
      id: 'machine room: the little wheel', a: N.gov, b: N.fast, look: TOP_L, hand: 0.8,
      cam: path(TOP, [[N.gov, [-0.9, 2.4, 5.1], [-0.35, 2.2, -0.6], 50], [W.wheel, [0.1, 2.3, 4.0], [0.25, 2.15, -0.5], 50], [N.fast, [0.45, 2.4, 4.1], [0.33, 2.2, -0.5], 50]]),
      act: (t, f) => {
        const k = 0.75 * remap(t, W.watching, N.fast); f.world.top({ t, spin: 4 * (t - N.gov) + 2 * Math.max(0, t - W.watching) ** 2, out: k });
        f.world.gov({ pos: P(TOP, GOV.x, GOV.y - 0.52, GOV.z + 0.08), mood: t < W.watching ? 'calm' : 'look', size: 1.06, rz: wag(t, 3) });
        f.world.label({ text: 'GOVERNOR', pos: P(TOP, 0.35, 3.5, 0.0), k: LBL(t, W.wheel), size: 0.16 });
      },
    },
    {
      id: 'machine room: too fast', a: N.fast, b: N.jaws, look: TOP_F, hand: 1.2,
      cam: (t) => shake(path(TOP, [[N.fast, [0.45, 2.4, 4.1], [0.33, 2.2, -0.5], 50], [W.yanks, [0.5, 2.3, 4.4], [0.42, 2.15, -0.5], 50], [N.jaws, [0.6, 2.3, 4.1], [0.48, 2.15, -0.5], 50]])(t), t, W.yanks, 0.1, 4),
      act: (t, f) => {
        const y = remap(t, W.yanks, W.yanks + 0.25); f.world.top({ t, spin: 9 * Math.min(t, W.yanks) - 9 * N.fast + 7, out: 1, yank: y });
        f.world.gov({ pos: P(TOP, GOV.x + 0.03 * Math.sin(t * 60) * (1 - y), GOV.y - 0.52, GOV.z + 0.08), mood: 'alarm', size: 1.12 });
        f.world.label({ text: 'TOO FAST', pos: P(TOP, 0.4, 3.5, 0.0), k: LBL(t, W.too + 0.1), size: 0.16 });
        if (y > 0) grit(f, t, P(TOP, 1.15, 1.35, 0), 0.9, 1, 0, 14);
      },
    },
    // ------------------------------------------------ the jaws
    {
      id: 'rail: the jaws bite', a: N.jaws, b: N.expo, look: RAIL_F, lookFn: (t) => mixL(RAIL_F, RAIL_L, smoothstep(W.bite + 0.5, W.bite + 0.9, t)), hand: 1.0,
      cam: (t) => shake(path(RAIL, [[N.jaws, [0.6, 0.4, 5.5], [0.05, 0.75, 0], 50], [W.bite, [0.15, 0.45, 4.9], [0.0, 0.62, 0], 50], [N.expo, [0.0, 0.6, 5.2], [0.0, 0.85, 0], 50]])(t), t, W.bite, 0.13, 3.5),
      act: (t, f) => {
        const k = easeInOutCubic(remap(t, W.steel + 0.05, W.bite + 0.08)), b = t > W.bite - 0.02, T = 0.65, u = Math.max(0, t - W.bite), v = 12, sc = b ? v * (Math.min(u, T) - Math.min(u, T) ** 2 / (2 * T)) : v * (t - W.bite), hot = b ? clamp01(1.25 - u / T) : 0;
        f.world.rail({ t, scroll: 20 + sc, spark: hot });
        for (const s of [-1, 1]) f.world.jaw(s < 0 ? 0 : 1, { pos: P(RAIL, s * lerp(1.0, 0.59, k), -0.42 + 0.03 * Math.sin(t * 50 + s) * hot, 0.2), mood: b ? 'bite' : 'open', size: 0.98, flip: s > 0 });
        if (hot > 0) for (const s of [-1, 1]) grit(f, t, P(RAIL, s * 0.12, 0.3, 0.3), hot, s, s < 0 ? 0 : 20, 20);
        f.world.label({ text: 'BRAKES', pos: P(RAIL, 0, 1.55, 0.5), k: LBL(t, W.bite + 0.45), size: 0.18 });
      },
    },
    // ------------------------------------------------ 1854
    {
      id: 'expo: above a crowd', a: N.expo, b: N.axe, look: EXPO_L, hand: 0.8,
      cam: path(EXPO, [[N.expo, [-1.0, 1.8, 7.2], [-0.1, 2.5, -0.7], 54], [W.stood, [-0.2, 2.4, 6.6], [-0.1, 3.0, -0.7], 54], [N.axe, [0.1, 2.7, 6.0], [-0.1, 3.2, -0.7], 54]]),
      act: (t, f) => {
        f.world.expo({ t }); f.world.gent(0, { pos: P(EXPO, 0.05, EXY, -0.5), mood: t < W.stood ? 'stand' : 'wave', size: 1.75, rz: wag(t, 4) }); f.world.gent(1, { pos: P(EXPO, -0.86, 4.52, -0.35), mood: 'axe', size: 1.45, rz: wag(t, 3) });
        f.world.snail({ pos: P(EXPO, 0.76, EXY + 0.48, -0.55), mood: 'crawl', size: 0.42 });
        f.world.label({ text: '1854', pos: P(EXPO, 0.7, 5.15, -0.1), k: LBL(t, W.in0 + 0.5), size: 0.24 });
      },
    },
    {
      id: 'expo: the rope is cut', a: N.axe, b: N.gums, look: EXPO_L, hand: 0.9,
      cam: (t) => shake(path(EXPO, [[N.axe, [0.3, 4.6, 5.1], [-0.15, 4.4, -0.7], 52], [W.cut0, [0.15, 4.3, 5.0], [-0.12, 4.05, -0.7], 52], [W.he1 + 0.1, [0.3, 3.7, 4.6], [0.0, 3.2, -0.7], 52], [N.gums, [0.1, 3.6, 4.5], [0.0, 3.2, -0.7], 52]])(t), t, W.cut0 + 0.34, 0.12, 5),
      act: (t, f) => {
        const c = t > W.cut0 + 0.05, u = Math.max(0, t - W.cut0 - 0.05), y = EXY - 0.26 * Math.min(1, (u / 0.26) ** 2) - (u > 0.26 ? 0.03 * Math.exp(-(u - 0.26) * 8) * Math.cos((u - 0.26) * 34) : 0); f.world.expo({ t, y, cut: c });
        f.world.gent(0, { pos: P(EXPO, 0.05, y + (u > 0 && u < 0.3 ? 0.08 : 0), -0.5), mood: c && t < W.inches - 0.25 ? 'wobble' : 'wave', size: 1.75, rz: c ? 0.06 * Math.sin(u * 14) * Math.exp(-u * 2) : 0 }); f.world.gent(1, { pos: P(EXPO, -0.86, 4.52, -0.35), mood: t > W.cut0 - 0.08 ? 'chop' : 'axe', size: 1.45, rz: t < W.cut0 - 0.08 ? 0.12 * remap(t, N.axe, W.cut0 - 0.1) : 0 });
        f.world.snail({ pos: P(EXPO, 0.76, y + 0.48, -0.55), mood: c ? 'wide' : 'crawl', size: 0.42 });
        if (c) grit(f, W.cut0 + u * 0.5, P(EXPO, 0, 5.0, -0.7), clamp01(1.2 - u * 3), 1);
        f.world.label({ text: 'A FEW INCHES', pos: P(EXPO, 0.0, 4.55, 0.1), k: LBL(t, W.inches - 0.25), size: 0.155 });
      },
    },
    // ------------------------------------------------ what if they fail
    {
      id: 'rail: no teeth', a: N.gums, b: N.jump, look: RAIL_L, lookFn: (t) => mixL(RAIL_L, RAIL_F, smoothstep(W.fail - 0.2, W.fail + 0.1, t)), hand: 0.9,
      cam: path(RAIL, [[N.gums, [-0.3, 0.6, 5.4], [0.0, 0.75, 0], 50], [N.jump, [0.1, 0.55, 5.0], [0.0, 0.6, 0], 50]]),
      act: (t, f) => {
        const d = remap(t, W.fail - 0.35, W.fail + 0.55), g = t > W.fail - 0.35; f.world.rail({ t, scroll: 27 + fallen(t, W.fail - 0.1, 10), teeth: g ? d : undefined });
        for (const s of [-1, 1]) f.world.jaw(s < 0 ? 0 : 1, { pos: P(RAIL, s * (g ? 0.74 : 0.62), -0.42, 0.2), mood: g ? 'gums' : 'bite', size: 0.98, flip: s > 0, rz: g ? wag(t, 14, 0.03) : 0 });
      },
    },
    {
      id: 'shaft: jump at the last second', a: N.jump, b: N.city, look: DROP_L, hand: 1.0,
      cam: (t) => shake(path(O, [[N.jump, [0.45, 1.5, 4.6], [0.0, 1.35, 0], 52], [W.nope - 0.1, [0.05, 1.45, 4.0], [0.0, 1.35, 0], 52], [N.city, [-0.3, 1.45, 4.5], [0.0, 1.45, 0], 52]])(t), t, W.nope, 0.1, 4),
      act: (t, f) => {
        const j = remap(t, W.jump, W.jump + 0.35), no = t > W.nope - 0.05, y = no ? 0.2 : 0.2 * easeOutCubic(j) + 0.02; f.world.shaft({ t, scroll: 4 + 14 * (t - N.jump), cables: 0, snapT: W.all, rz: 0.03 * Math.sin(t * 8), light: 1.8 });
        f.put('otto', V(-0.05, y + 0.02 * Math.sin(t * 6), 0.1), { face: no ? 'worried' : t < W.jump ? 'determined' : 'laugh', arms: no ? 'shrug' : t < W.jump ? 'press' : 'up', phase: 0.5 + 0.5 * Math.sin(t * 12), armsFrom: no ? 'up' : 'press', armsK: no ? remap(t, W.nope - 0.05, W.nope + 0.2) : j, squash: t < W.jump ? 0.9 : 1, frizz: 0.8 }, false, { blob: false });
        // two arrows: the floor and he go down at the same speed
        const a = remap(t, W.nope + 0.4, W.nope + 0.7); f.world.arrows(a, t, V(0.66, 1.15, 0.45), V(-0.76, 0.75, 0.45));
        f.world.label({ text: 'NOPE', pos: V(0.0, 2.75, 0.5), k: LBL(t, W.nope), size: 0.24 });
      },
    },
    // ------------------------------------------------ 1945
    {
      id: 'city: 1945', a: N.city, b: N.tower, look: CITY_L, hand: 0.8,
      cam: path(CITY, [[N.city, [-3.4, 2.2, 11.5], [-0.4, 4.6, -1], 54], [W.york, [-1.4, 6.5, 10.0], [0.0, 8.4, -1], 54], [N.tower, [-0.3, 9.6, 7.0], [0.0, 9.9, -1], 54]]),
      act: (t, f) => { { const u = t - W.cut1; f.world.city({ t, y: 9.7 - (u > 0 ? 0.14 * (1 - Math.exp(-u * 6) * Math.cos(u * 22)) : 0) }); if (u > 0) grit(f, W.cut1 + u * 0.5, P(CITY, 0, 10.7, -0.3), clamp01(1.3 - u * 2.2) * 0.9, 1); } f.world.label({ text: '1945', pos: P(CITY, 0.1, 11.45, 1.2), k: LBL(t, W.york - 0.5) * (1 - remap(t, N.tower - 0.35, N.tower - 0.15)), size: 0.34 }); },
    },
    {
      id: 'city: it fell', a: N.tower, b: N.pit, look: CITY_L, hand: 0.9,
      cam: path(CITY, [[N.tower, [-0.3, 9.6, 7.0], [0.0, 9.9, -1], 54], [W.fell + 0.35, [-0.2, 8.4, 6.6], [0.0, 7.6, -1], 54], [W.floors, [0.3, 3.6, 7.2], [0.0, 3.0, -1], 54], [N.pit, [0.4, 3.0, 7.4], [0.0, 2.6, -1], 54]]),
      act: (t, f) => { const u = remap(t, W.fell - 0.05, W.floors + 0.1); f.world.city({ t, y: lerp(9.56, 1.3, u * u * 0.45 + u * 0.55), drop: u > 0 }); f.world.label({ text: '75 FLOORS', pos: P(CITY, 0.0, 5.35, 1.0), k: LBL(t, W.floors - 0.1), size: 0.27 }); },
    },
    {
      id: 'pit: she lived', a: N.pit, b: N.coil, look: PIT_L, hand: 0.7,
      cam: path(PIT, [[N.pit, [-0.7, 2.3, 5.4], [0.15, 1.55, 0], 50], [N.coil, [0.1, 1.9, 5.1], [0.2, 1.45, 0], 50]]),
      act: (t, f) => { f.world.pit({ t }); f.world.two(0, P(PIT, 0.75, 0.85, 1.05), 1, 0.02 * Math.sin(t * 2)); f.world.two(1, P(PIT, -0.52, 0.79, 0.95), 1, 0.03 * Math.sin(t * 3)); },
    },
    {
      id: 'pit: the giant spring', a: N.coil, b: N.wink, look: PIT_L, hand: 0.7,
      cam: path(PIT, [[N.coil, [0.1, 1.9, 5.1], [0.2, 1.45, 0], 50], [W.piled, [0.4, 2.2, 5.0], [0.0, 1.55, -0.6], 50], [N.wink, [-0.2, 2.0, 5.3], [0.0, 1.55, -0.6], 50]]),
      act: (t, f) => {
        const u = Math.max(0, t - W.spring + 0.25); f.world.pit({ t, squash: u > 0 ? 0.38 * Math.abs(Math.sin(u * 7)) * Math.exp(-u * 1.6) : 0 }); const o = easeInOutSine(remap(t, N.coil - 0.1, W.piled - 0.1)); if (o < 0.98) { f.world.two(0, P(PIT, 0.75 + 2.6 * o, 0.85, 1.05), 1); f.world.two(1, P(PIT, -0.52 + 2.9 * o, 0.79, 0.95), 1); }
        f.world.snail({ pos: P(PIT, lerp(-1.7, 0.1, remap(t, W.the1, N.wink + 0.3)), 0.3 * Math.abs(Math.sin(u * 7)) * Math.exp(-u * 1.6), 1.15), mood: u > 0 ? 'wide' : 'crawl', size: 0.72, sy: 1 + 0.06 * Math.sin(t * 8) });
      },
    },
    // ------------------------------------------------ the strange part
    {
      id: 'scale: the strange part', a: N.wink, b: N.scale, look: SCALE_L, hand: 0.8,
      cam: path(SCALE, [[N.wink, [1.4, 3.5, 4.2], [0.95, 3.2, -0.3], 50], [N.scale, [1.15, 3.5, 3.6], [0.98, 3.25, -0.3], 50]]),
      act: (t, f) => { f.world.scale({ t, k: 0 }); f.world.cw({ pos: P(SCALE, 1.02, scaleCw(0), -0.3), mood: t > W.strange - 0.1 ? 'wink' : 'calm', size: 0.95, rz: wag(t, 2) }); },
    },
    {
      id: 'scale: heavier', a: N.scale, b: N.up, look: SCALE_L, hand: 0.8,
      cam: path(SCALE, [[N.scale, [-0.6, 2.8, 7.8], [0.0, 2.75, -0.3], 52], [W.counter, [0.2, 2.7, 7.7], [-0.05, 2.75, -0.3], 52], [N.up, [0.3, 2.7, 7.5], [-0.05, 2.75, -0.3], 52]]),
      act: (t, f) => {
        const k = 0.9 * easeInOutCubic(remap(t, W.weighs - 0.1, W.counter + 0.45)); f.world.scale({ t, k }); f.world.cw({ pos: P(SCALE, 1.02, scaleCw(k), -0.3), mood: 'calm', size: 0.95 });
        f.world.snail({ pos: P(SCALE, 1.02, scaleCw(k) + 1.86, -0.2), mood: 'crawl', size: 0.42 });
      },
    },
    {
      id: 'shaft: it falls up', a: N.up, b: N.recap, look: SHAFT_L, lookFn: (t) => mixL(SHAFT_L, DROP_L, 0.5), hand: 1.2,
      cam: (t) => shake(path(O, [[N.up, [0.5, 1.2, 5.4], [0.05, 1.5, 0], 54], [W.brakes, [0.3, 1.1, 5.8], [0.1, 1.55, 0], 54], [N.recap, [0.0, 0.8, 6.2], [0.1, 1.75, 0], 54]])(t), t, W.up, 0.08, 3),
      act: (t, f) => {
        const s = -fallen(t, W.brakes + 0.15, 17); f.world.shaft({ t, scroll: 10 + s, cables: 5, cw: 5.6 + s * 0.9, light: 1.6 }); if (5.6 + s * 0.9 > -3) f.world.cw({ pos: V(1.72, 3.6 + s * 0.9, -0.7), mood: 'wink', size: 0.95 });
        const go = t > W.brakes + 0.2; f.put('otto', V(-0.05, 0.02, 0.1), { face: go ? 'shock' : 'worried', arms: go ? 'ears' : 'down', squash: go ? 0.8 : 1, look: go ? 0 : 1, shake: go ? 3 * Math.sin(t * 50) : 0 });
        climb(f, 1.9 + 0.25 * (t - N.up) + Math.max(s, -9) * 0.9, t, 'wide', 0.55);
        f.world.label({ text: 'UP?!', pos: V(0.0, 3.3, 0.4), k: LBL(t, W.up - 0.05), size: 0.24 });
      },
    },
    // ------------------------------------------------ so
    {
      id: 'shaft: so it snaps', a: N.recap, b: N.hold, look: SHAFT_L, hand: 0.9,
      cam: (t) => shake(path(O, [[N.recap, [-0.7, 2.6, 7.4], [0.2, 2.1, 0], 54], [N.hold, [0.0, 2.4, 6.4], [0.1, 2.1, 0], 54]])(t), t, W.snaps2, 0.1, 4),
      act: (t, f) => {
        const sn = t > W.snaps2; f.world.shaft({ t, scroll: 9 - 2.2 * Math.min(t - N.recap, W.snaps2 - N.recap), cables: sn ? 4 : 5, snapT: W.snaps2, cw: 5.5 }); f.world.cw({ pos: V(1.72, 3.5, -0.7), mood: 'calm', size: 0.95 });
        f.put('otto', V(-0.1, 0.02, 0.1), { face: sn ? 'shock' : 'smug', arms: sn ? 'up' : 'hips', look: 0.3 });
        if (sn) grit(f, W.snaps2 + (t - W.snaps2) * 0.4, V(-0.36, 3.2, 0), clamp01(1.2 - (t - W.snaps2) * 2), 1);
      },
    },
    {
      id: 'shaft: the others hold', a: N.hold, b: N.catch, look: SHAFT_L, hand: 0.8,
      cam: path(O, [[N.hold, [0.0, 2.4, 6.4], [0.1, 2.1, 0], 54], [N.catch, [0.1, 2.5, 4.6], [0.0, 2.0, 0], 54]]),
      act: (t, f) => { f.world.shaft({ t, scroll: 9 - 2.2 * (W.snaps2 - N.recap), cables: 4, snapT: W.snaps2, cw: 5.5 }); f.world.cw({ pos: V(1.72, 3.5, -0.7), mood: 'wink', size: 0.95 }); f.put('otto', V(-0.1, 0.02, 0.1), { face: 'laugh', arms: 'up', armsFrom: 'up', look: 0 }); },
    },
    {
      id: 'rail: the jaws catch (short)', a: N.catch, b: N.lunch, look: RAIL_L, hand: 1.0,
      cam: (t) => shake(path(RAIL, [[N.catch, [0.2, 0.4, 5.2], [0.0, 0.65, 0], 50], [N.lunch, [0.05, 0.45, 4.9], [0.0, 0.62, 0], 50]])(t), t, W.catch - 0.05, 0.1, 4),
      act: (t, f) => {
        const k = easeInOutCubic(remap(t, N.catch, W.catch)), b = t > W.catch - 0.03, hot = b ? clamp01(1.1 - (t - W.catch) * 2) : 0; f.world.rail({ t, scroll: 20 + (b ? 0 : 9 * (t - W.catch)), spark: hot });
        for (const s of [-1, 1]) f.world.jaw(s < 0 ? 0 : 1, { pos: P(RAIL, s * lerp(0.95, 0.59, k), -0.42, 0.2), mood: b ? 'bite' : 'open', size: 0.98, flip: s > 0 }); if (hot > 0) for (const s of [-1, 1]) grit(f, t, P(RAIL, s * 0.12, 0.3, 0.3), hot, s, s < 0 ? 0 : 20, 16);
      },
    },
    {
      id: 'cafe: late for lunch', a: N.lunch, b: W.end, look: CAFE_L, hand: 0.7,
      cam: path(CAFE, [[N.lunch, [0.0, 1.9, 6.3], [0.3, 1.7, -0.2], 50], [W.lunch, [0.4, 1.85, 6.0], [0.3, 1.65, -0.1], 50], [W.end, [0.42, 1.8, 5.9], [0.3, 1.62, -0.1], 50]]),
      act: (t, f) => {
        f.world.cafe({ t }); f.put('otto', P(CAFE, -0.8, 0.04, -0.9), { face: t < W.lunch ? 'worried' : 'shock', arms: t < W.lunch ? 'down' : 'show', look: 1, turn: 0.35, frizz: 1, soot: 0.25 });
        f.world.snail({ pos: P(CAFE, 0.72, 0.86, 0.3), mood: 'lunch', size: 0.82, flip: true, rz: wag(t, 5, 0.05) }); f.put('mabel', P(CAFE, 1.72, 0, -0.5), { face: 'smug', arms: 'cross', look: -1, turn: -0.3 });
      },
    },
  ];
  joinAt(S, 'roof: one', N.snip2, 0.3);
  joinAt(S, 'expo: above', N.axe, 0.4);
  joinAt(S, 'machine room: the little', N.fast, 0.24);
  joinAt(S, 'city: 1945', N.tower, 0.3);
  joinAt(S, 'pit: she', N.coil, 0.3);
  joinAt(S, 'shaft: so it', N.hold, 0.3);
  return S;
}
const CXN = [-0.36, -0.18, 0, 0.18, 0.36];
/** Otto on the car's roof with his cutters: one more rope goes at `cut` (n are whole before it), and nothing happens */
function roof(t: number, f: Film, n: number, cut: number, calm: number, snail: number) {
  const c = t > cut, u = Math.max(0, t - cut); f.world.shaft({ t, scroll: 6, cables: c ? n - 1 : n, snapT: cut, y: c ? -0.03 * Math.exp(-u * 6) * Math.cos(u * 30) : 0 });
  f.put('otto', V(-0.62, 2.45, 0.32), { face: t > calm ? 'worried' : c ? 'shock' : 'determined', arms: 'point', grip: 'cutter', look: 1, turn: 0.4, lean: c ? 0 : 0.05 * remap(t, cut - 0.4, cut) });
  if (c) f.world.sparks(0, 14, cut + u * 0.5, 2.6, (k, i) => [V(0.05 + 0.7 * k * Math.cos(i * 2.4), 3.35 + 0.7 * k * Math.sin(i * 2.4), 0.15), clamp01(1.3 - u * 3) * (1 - 0.6 * k), i]);
  f.world.snail({ pos: V(1.12, 2.62 + 0.22 * (t - cut) + 0.35 * (snail - 1), 0.05), mood: 'sweat', size: 0.46, rz: Math.PI / 2, sy: 1 + 0.06 * Math.sin(t * 7) });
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

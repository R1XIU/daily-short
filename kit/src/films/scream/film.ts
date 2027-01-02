// "What happens if you scream on a snowy mountain?": Otto screams at a mountain that is fast asleep; a marmot only wants some quiet
// (an original story and cast: films/26-scream/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the held-in fart film's.
// Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CAKE, CAKEY, FAIR, LINE, onRidge, RIDGE, RUN, SEARCH, SHOP, SLOPE, SPEEDS, STAND, TOP, UNDER, World } from './world';
import { CAKE_L, DUSK_L, EnvKind, FAIR_L, LINE_L, Look, RIDGE_L, RUN_L, SEARCH_L, SHOP_L, NOSE_L, skyLight, SLOPE_L, STAND_L, TRIM, UNDER_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`scream: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`scream: no word "${s}" ${n}`); return k.s; };
const W = {
  scream: at('scream'), mountain: at('mountain'), notice: at('notice'), poor: at('Poor'), whisper: at('whispering'), like: at('Like'), sub: at('subscribe'), before: at('before'), lets: at('lets'), see: at('See'), air: at('air'), push: at('push'), a0: at('A'), hundred: at('hundred'), weak: at('weak'), even: at('Even'), jet: at('jet'), cant: at("can't"),
  so0: at('So'), look: at('Look'), down: at('down'), snow: at('Snow'), layers: at('layers'), cake: at('cake'), and0: at('And'), weak1: at('weak', 1), sugar: at('sugar'), then: at('Then'), steps: at('steps'), crack: at('Crack'), the: at('The'), loose: at('loose'), top: at('top'), in0: at('In'), victim: at('victim'), friend: at('friend'),
  surely: at('Surely'), outrun: at('outrun'), nope: at('Nope'), in1: at('In', 1), km: at('kilometers'), hour: at('hour'), when: at('When'), stops: at('stops'), concrete: at('concrete'), he: at('He'), finger: at('finger'), and1: at('And', 1), ticking: at('ticking'), found: at('Found'), nine: at('nine'), live: at('live'), after: at('After'), one: at('one', 1), three: at('three'),
  so1: at('So', 1), alone: at('alone'), bring: at('Bring'), beacon: at('beacon'), probe: at('probe'), shovel: at('shovel'), or: at('Or'), nose: at('nose'), a1: at('A', 1), smell: at('smell'), two: at('two'), snow2: at('snow', 4), so2: at('So', 2), scream2: at('scream', 2), you: at('You'), throat: at('throat'), echo: at('echo'), its: at("It's"), feet: at('feet'), listen: at('listening'),
  so3: at('So', 3), scream3: at('scream', 3), just: at('Just'), watch: at('watch'), step: at('step'), end: WORDS[WORDS.length - 1].e + 1.75,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  sleep: W.mountain - 0.17, poor: W.poor - L, ask: W.like - L, sound: W.see - L, fair: W.a0 - L, jet: W.even - L, what: W.so0 - L, cake: W.snow - L, sugar: W.and0 - L, step: W.then - L, crack: W.crack - L, line: W.in0 - L, run: W.surely - L, nope: W.nope - L, under: W.when - L, clock: W.he - L, ten: W.found - L,
  alone: W.so1 - L, gear: W.bring - L, nose: W.or - L, dog: W.a1 - L, so: W.so2 - L, throat: W.you - L, feet: W.its - L, all: W.so3 - L, just: W.just - L,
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
/** rings of sound going right from a mouth */
const shout = (f: Film, t: number, o: THREE.Vector3, k: number, len = 2.2, size = 0.5, up = 0) => { if (k > 0.02) f.world.ring(0, 4, t, 1.5, (u) => [P(o, len * u, up * u, 0), k * size * (0.4 + 0.9 * u) * (1 - u ** 4)]); };
/** the mountain's face, high on its snow */
const peakFace = (f: Film, t: number, mood: 'sleep' | 'peek' | 'wide' | 'mad', size = 3.9) => f.world.snowy({ pos: P(SLOPE, 0.35, 6.6 + 0.05 * Math.sin(t * 1.6), -13.6), mood, size: size * (1 + (mood === 'sleep' ? 0.02 * Math.sin(t * 1.9) : 0)), rz: 0.02 * Math.sin(t) });
const HOME = P(SLOPE, -0.84, 0.12, 0.62); // the marmot's front door

/** Otto set in the snow, tipped over, only his eyes moving */
const stuck = (f: Film, t: number, tries: boolean) => f.put('otto', P(UNDER, -0.68, 2.3, -0.5), { face: tries ? 'determined' : 'shock', arms: 'up', look: Math.sin(t * (tries ? 7 : 3)), shake: tries ? 2 * Math.sin(t * 40) : 0 } as Pose, false, { blob: false, roll: 0.42, pivot: 0.95, still: true });

/** swing round the place's middle while the shot runs, so the depth shows */
const orb = (o: THREE.Vector3, cam: (t: number) => Cam, a: number, b: number, y0: number, y1: number, pz = -0.2) => (t: number): Cam => {
  const c = cam(t), y = (lerp(y0, y1, easeInOutSine(remap(t, a, b))) * Math.PI) / 180, s = Math.sin(y), k = Math.cos(y);
  const r = (v: THREE.Vector3) => { const x = v.x - o.x, z = v.z - o.z - pz; return V(o.x + x * k + z * s, v.y, o.z + pz - x * s + z * k); };
  return { ...c, pos: r(c.pos), tgt: r(c.tgt) };
};

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook
    {
      id: 'slope: the scream', a: 0, b: N.sleep, look: SLOPE_L, hand: 1.4,
      cam: orb(SLOPE, (t) => shake(path(SLOPE, [[0, [0.3, 1.75, 4.5], [0.05, 1.75, 0], 50], [N.sleep, [0.1, 1.7, 3.7], [0.05, 1.7, 0], 50]])(t), t, W.scream - 0.1, 0.05, 2), 0, N.sleep, -16, -4),
      act: (t, f) => { f.world.slope({ t, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -0.25, 0, 0.2), { face: 'laugh', arms: 'up', talk: 4, lean: 0.05 * Math.sin(t * 22), squash: 1 + 0.03 * Math.sin(t * 26) } as Pose); shout(f, t, P(SLOPE, 0.25, 1.55, 0.1), 1, 0.9, 0.55, 0.4); f.world.label({ text: 'AAAAH!', pos: P(SLOPE, 0.32, 2.55, 0.3), k: LBL(t, 0.22), size: 0.25, rz: 0.1 + 0.04 * Math.sin(t * 24) }); },
    },
    {
      id: 'slope: asleep', a: N.sleep, b: N.poor, look: SLOPE_L, hand: 0.7,
      cam: orb(SLOPE, path(SLOPE, [[N.sleep, [-0.2, 2.2, 6.6], [0.15, 3.3, -3], 54], [N.poor, [0.0, 2.3, 5.8], [0.2, 3.5, -3], 54]]), N.sleep, N.poor, 14, 2),
      act: (t, f) => { f.world.slope({ t, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -1.0, 0, 0.3), { face: t > W.notice - 0.3 ? 'worried' : 'laugh', arms: t > W.notice - 0.3 ? 'down' : 'up', look: 0.5, talk: t > W.notice - 0.3 ? undefined : 4 } as Pose); f.world.label({ text: 'zzz', pos: P(SLOPE, 3.1 + 0.1 * Math.sin(t * 2), 9.6 + 0.15 * Math.sin(t * 3), -13), k: LBL(t, W.mountain + 0.5), size: 0.75, rz: 0.12 }); },
    },
    {
      id: 'slope: poor otto', a: N.poor, b: N.ask, look: SLOPE_L, hand: 0.7,
      cam: orb(SLOPE, path(SLOPE, [[N.poor, [0.7, 1.9, 5.6], [0.05, 1.8, 0], 50], [N.ask, [0.5, 1.85, 5.45], [0.02, 1.8, 0], 50]]), N.poor, N.ask, -18, -6),
      act: (t, f) => { f.world.slope({ t }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, 0.0, 0, 0.1), { face: 'worried', arms: t > W.whisper - 0.2 ? 'ears' : 'shrug', look: -0.7, tilt: -0.08, talk: talk(t) ? 1 : undefined, walk: t * 0.9 } as Pose); f.world.mar({ pos: P(HOME, 0, 0.02 + 0.03 * Math.abs(Math.sin(t * 5)), 0), mood: 'shh', size: 0.82, rz: wag(t, 6) }); },
    },
    // ------------------------------------------------ the early ask
    {
      id: 'slope: ask', a: N.ask, b: N.sound, look: SLOPE_L, hand: 0.9,
      cam: orb(SLOPE, path(SLOPE, [[N.ask, [0.4, 2.1, 5.8], [0.05, 2.1, 0], 52], [N.sound, [0.0, 2.0, 5.4], [0.05, 2.1, 0], 52]]), N.ask, N.sound, 14, 2),
      act: (t, f) => { const press = t > W.sub - 0.05 && t < W.sub + 0.6, up = easeOutCubic(remap(t, N.ask - 0.15, W.like + 0.2)), l = t > W.before + 0.2; f.world.slope({ t, shush: false, jolt: l ? 1 : 0, board: { pos: P(V(0, 0, 0), lerp(3.4, 0.62, up), 2.25, 0.1), k: press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1 } }); peakFace(f, t, l ? 'peek' : 'sleep'); f.put('otto', P(SLOPE, -0.7, 0, 0.3), { face: l ? 'shock' : 'laugh', arms: l ? 'up' : 'point', look: 0.8, talk: talk(t, !l), lean: l ? 0.05 * Math.sin(t * 16) : 0 } as Pose); f.world.mar({ pos: P(SLOPE, 0.72, 0, 1.0), mood: 'plugs', size: 0.72, flip: true, rz: wag(t, 5) }); },
    },
    // ------------------------------------------------ sound is a tiny push
    {
      id: 'slope: a tiny push', a: N.sound, b: N.fair, look: SLOPE_L, hand: 0.7,
      cam: orb(SLOPE, path(SLOPE, [[N.sound, [-0.5, 1.9, 5.2], [0.05, 1.85, 0], 50], [N.fair, [-0.1, 1.8, 4.5], [0.1, 1.75, 0], 50]]), N.sound, N.fair, -16, 0),
      act: (t, f) => { const u = remap(t, W.air, W.push + 0.6); f.world.slope({ t, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -0.68, 0, 0.2), { face: 'neutral', arms: 'point', look: 0.9, turn: 0.4, talk: 4 }); shout(f, t, P(SLOPE, -0.3, 1.5, 0.4), 1, 0.85, 0.42); f.world.feather(P(SLOPE, 0.5 + 0.28 * easeOutCubic(u), 1.72 + 0.07 * Math.sin(t * 3), 0.4), -0.15 + 0.14 * Math.sin(t * 4) - 0.35 * u); f.world.label({ text: 'TINY PUSH', pos: P(SLOPE, 0.5, 2.5, 0.2), k: LBL(t, W.push - 0.25), size: 0.15 }); f.world.mar({ pos: P(SLOPE, 0.72, 0, 1.0), mood: 'cross', size: 0.72, rz: wag(t, 4) }); },
    },
    // ------------------------------------------------ the fair: how strong is a scream?
    {
      id: 'fair: the scream', a: N.fair, b: N.jet, look: FAIR_L, hand: 0.8,
      cam: orb(FAIR, path(FAIR, [[N.fair, [-0.6, 2.0, 5.4], [-0.05, 2.0, 0], 52], [W.hundred - 0.3, [-0.3, 2.1, 5.9], [0.0, 2.05, 0], 52], [N.jet, [0.2, 2.2, 7.9], [0.05, 2.52, 0], 53]]), N.fair, N.jet, 16, 4),
      act: (t, f) => { const on = t > W.a0 + 0.1 && t < W.weak + 0.25; f.world.fair({ t, k: on ? 0.012 + 0.008 * Math.abs(Math.sin(t * 17)) : 0 }); f.put('otto', P(FAIR, -0.82, 0, 0.0), { face: on ? 'determined' : 'shock', arms: on ? 'belly' : 'shrug', look: 0.8, turn: 0.4, talk: on ? 4 : undefined, squash: on ? 1 + 0.03 * Math.sin(t * 25) : 1 } as Pose); shout(f, t, P(FAIR, 0.1, 1.48, 0.45), on ? 1 : 0, 0.65, 0.4); f.world.label({ text: '100 x TOO WEAK', pos: P(FAIR, -0.52, 3.1, 0.4), k: LBL(t, W.hundred), size: 0.19, rz: 0.04 }); f.world.mar({ pos: P(FAIR, -1.15, 0, 1.25), mood: 'plugs', size: 0.75, rz: wag(t, 4) }); },
    },
    {
      id: 'fair: the jet', a: N.jet, b: N.what, look: FAIR_L, hand: 0.9,
      cam: orb(FAIR, path(FAIR, [[N.jet, [0.2, 2.2, 7.9], [0.05, 2.52, 0], 53], [N.what, [0.0, 2.2, 7.7], [0.05, 2.5, 0], 53]]), N.jet, N.what, 4, -6),
      act: (t, f) => { const j = remap(t, N.jet + 0.1, N.what + 0.1), k = Math.sin(Math.PI * clamp01(remap(t, W.jet - 0.1, W.cant + 0.9))); f.world.fair({ t, k: 0.1 * k, jet: j }); f.put('otto', P(FAIR, -0.82, 0, 0.0), { face: 'shock', arms: 'ears', look: 0.3, lean: 0.04 * Math.sin(t * 20) } as Pose); f.world.mar({ pos: P(FAIR, -1.15, 0, 1.25), mood: 'cross', size: 0.75, rz: wag(t, 4) }); },
    },
    // ------------------------------------------------ look down
    {
      id: 'slope: so what can', a: N.what, b: W.look - L, look: SLOPE_L, hand: 0.8,
      cam: orb(SLOPE, path(SLOPE, [[N.what, [0.5, 1.8, 4.6], [0.05, 1.75, 0], 50], [W.look - L, [0.3, 1.75, 4.3], [0.05, 1.7, 0], 50]]), N.what, W.look - L, 18, 8),
      act: (t, f) => { f.world.slope({ t, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, 0.05, 0, 0.2), { face: 'worried', arms: 'shrug', look: Math.sin(t * 5), talk: talk(t) } as Pose); f.world.mar({ pos: HOME, mood: 'cross', size: 0.82 }); },
    },
    {
      id: 'slope: look down', a: W.look - L, b: N.cake, look: SLOPE_L, hand: 0.7,
      cam: orb(SLOPE, path(SLOPE, [[W.look - L, [0.3, 1.75, 4.3], [0.05, 1.7, 0], 50], [W.down + 0.15, [0.3, 1.3, 3.7], [0.1, 0.86, 0.1], 48], [N.cake, [0.25, 1.25, 3.5], [0.1, 0.84, 0.1], 48]]), W.look - L, N.cake, 8, -4),
      act: (t, f) => { const lift = Math.max(0, Math.sin((t - W.down) * 9)) * 0.1; f.world.slope({ t, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, 0.05, 0, 0.2), { face: 'worried', arms: 'down', walk: lift > 0 ? t * 1.6 : undefined } as Pose); f.world.label({ text: 'LOOK DOWN', pos: P(SLOPE, 0.32, 1.0, 0.6), k: LBL(t, W.down), size: 0.11 }); f.world.mar({ pos: HOME, mood: 'wide', size: 0.8, rz: wag(t, 8) }); },
    },
    // ------------------------------------------------ the snow cake
    {
      id: 'cake: layers', a: N.cake, b: N.sugar, look: CAKE_L, hand: 0.7,
      cam: orb(CAKE, path(CAKE, [[N.cake, [-0.3, 2.7, 6.3], [0.2, 2.02, 0], 52], [N.sugar, [0.2, 2.4, 5.5], [0.28, 1.86, 0], 52]]), N.cake, N.sugar, -20, -6),
      act: (t, f) => { f.world.cake({ t }); f.put('mabel', P(CAKE, -0.88, 0, -0.75), { face: 'laugh', arms: t > W.layers - 0.2 ? 'point' : 'show', look: 0.8, talk: talk(t) }); f.world.mar({ pos: P(CAKE, 1.12, 2.93, 0.25), mood: 'pray', size: 0.6, rz: wag(t, 5) }); burst(f, t, W.cake, P(CAKE, 0.5, 3.1, 0.4), 0.9, 12, 1.0); },
    },
    {
      id: 'cake: the weak layer', a: N.sugar, b: N.step, look: CAKE_L, hand: 0.7,
      cam: orb(CAKE, path(CAKE, [[N.sugar, [0.2, 2.4, 5.5], [0.28, 1.86, 0], 52], [W.weak1, [0.5, 2.0, 4.75], [0.5, 1.7, 0.4], 50], [N.step, [0.55, 1.95, 4.55], [0.54, 1.68, 0.4], 50]]), N.sugar, N.step, -6, 10),
      act: (t, f) => { f.world.cake({ t, crumble: remap(t, W.weak1 - 0.4, W.weak1 + 0.1) }); f.put('mabel', P(CAKE, -0.88, 0, -0.75), { face: 'shock', arms: 'show', look: 0.8 }); f.world.mar({ pos: P(CAKE, 1.12, 2.93, 0.25), mood: 'wide', size: 0.6, rz: wag(t, 5) }); },
    },
    // ------------------------------------------------ one step
    {
      id: 'ridge: a step', a: N.step, b: N.crack, look: RIDGE_L, hand: 0.7,
      cam: orb(RIDGE, path(RIDGE, [[N.step, [-0.5, 2.4, 5.8], [0.0, 2.0, 0], 52], [N.crack, [-0.1, 2.1, 5.1], [0.1, 1.6, 0], 52]]), N.step, N.crack, -16, -6),
      act: (t, f) => { const x = lerp(-1.05, 0.3, easeInOutCubic(remap(t, N.step, W.steps + 0.35))); f.world.ridge({ t }); f.put('otto', onRidge(x, 0.73, 0.25), { face: 'smirk', arms: 'hips', look: 0.6, walk: t < W.steps + 0.3 ? t * 1.6 : undefined } as Pose, false, { blob: false }); f.world.mar({ pos: onRidge(-1.0, 0.72, 0.5), mood: 'wide', size: 0.8, rz: wag(t, 9) }); },
    },
    {
      id: 'ridge: crack', a: N.crack, b: N.line, look: RIDGE_L, hand: 1.0,
      cam: orb(RIDGE, (t) => shake(path(RIDGE, [[N.crack, [-0.1, 2.1, 5.1], [0.1, 1.6, 0], 52], [W.loose, [0.2, 2.2, 5.6], [0.3, 1.8, 0], 52], [N.line, [1.3, 1.9, 6.0], [1.35, 1.5, 0], 52]])(t), t, W.crack, 0.2, 2.2), N.crack, N.line, -6, 10),
      act: (t, f) => { const s = 2.2 * Math.pow(remap(t, W.crack + 0.25, N.line), 1.7), x = 0.3 + s; f.world.ridge({ t, s, crack: remap(t, W.crack - 0.03, W.crack + 0.12) }); f.put('otto', onRidge(x, 0.73 + 0.04 * Math.abs(Math.sin(t * 15)), 0.25), { face: 'shock', arms: 'flail', phase: t * 1.5, lean: 0.14 * Math.sin(t * 9) } as Pose, false, { blob: false }); f.world.mar({ pos: onRidge(-1.0, 0.72, 0.5), mood: 'wide', size: 0.8, rz: wag(t, 12, 0.06) }); f.world.label({ text: 'CRACK!', pos: P(onRidge(-0.25, 0.9), 0, 2.15, 0.3), k: LBL(t, W.crack, 0.05, 0.12) * (1 - remap(t, W.loose, W.loose + 0.25)), size: 0.3, rz: 0.08 * Math.sin(t * 20) }); burst(f, t, W.crack, onRidge(-0.45, 0.7, 1.4), 1, 16, 1.2); },
    },
    // ------------------------------------------------ who did it
    {
      id: 'line: who', a: N.line, b: N.run, look: LINE_L, hand: 0.6,
      cam: orb(LINE, path(LINE, [[N.line, [0.5, 2.4, 6.6], [0.0, 2.25, -0.5], 52], [N.run, [0.0, 2.1, 5.8], [0.0, 2.05, -0.5], 52]]), N.line, N.run, 18, -4),
      act: (t, f) => { const v = t > W.victim - 0.1, fr = t > W.friend - 0.25; f.world.line({ t, who: fr ? 1 : v ? 0 : undefined }); f.put('otto', P(LINE, -0.41, 0.5, -0.35), { face: v && !fr ? 'shock' : 'worried', arms: v && !fr ? 'up' : 'down', look: fr ? 0.8 : 0 } as Pose, false, { blob: false }); f.put('mabel', P(LINE, 0.43, 0.5, -0.35), { face: fr ? 'shock' : 'smug', arms: fr ? 'up' : 'hips', look: fr ? 0 : -0.8 }, false, { blob: false }); f.world.mar({ pos: P(LINE, 1.27, 0.5, -0.3), mood: 'cross', size: 0.95, rz: wag(t, 3) }); f.world.label({ text: 'THE VICTIM', pos: P(LINE, -0.5, 2.85, 0.1), k: fr ? 0 : LBL(t, W.victim), size: 0.19 }); f.world.label({ text: 'A FRIEND', pos: P(LINE, 0.45, 2.65, 0.1), k: LBL(t, W.friend), size: 0.19 }, 1); },
    },
    // ------------------------------------------------ outrun it?
    {
      id: 'run: surely', a: N.run, b: N.nope, look: RUN_L, hand: 1.1,
      cam: orb(RUN, path(RUN, [[N.run, [0.6, 1.5, 5.4], [0.05, 1.85, 0], 54], [N.nope, [0.2, 1.4, 4.9], [0.05, 1.85, 0], 54]]), N.run, N.nope, -14, -4),
      act: (t, f) => { f.world.run({ t, near: 0.0 }); f.world.snowy({ pos: P(RUN, 0.2, 3.1, -8.2), mood: 'mad', size: 3.0, rz: wag(t, 7) }); f.put('otto', P(RUN, -0.15, 0, 0.3), { face: 'smug', arms: 'flail', phase: t * 1.4, walk: t * 3.2, lean: 0.05 * Math.sin(t * 12) } as Pose); },
    },
    {
      id: 'run: a hundred', a: N.nope, b: N.under, look: RUN_L, hand: 1.3,
      cam: orb(RUN, (t) => shake(path(RUN, [[N.nope, [0.2, 1.4, 4.9], [0.05, 1.85, 0], 54], [W.in1, [-0.3, 1.6, 5.8], [0.0, 2.3, 0], 54], [N.under, [0.1, 1.5, 5.4], [0.0, 2.15, 0], 54]])(t), t, W.nope, 0.14, 1.2), N.nope, N.under, -4, 8),
      act: (t, f) => { const k = easeInOutCubic(remap(t, W.nope - 0.1, W.nope + 0.6)), i = Math.min(4, Math.floor(remap(t, W.in1, W.km + 0.1) * 4.99)); f.world.run({ t, near: lerp(0, 1, k), v: 1.0 }); f.world.snowy({ pos: P(RUN, 0.1, lerp(3.1, 3.35, k), lerp(-8.2, -1.35, k)), mood: 'mad', size: lerp(3.0, 1.9, k), rz: wag(t, 11, 0.06) }); f.put('otto', P(RUN, -0.35, 0, 0.6), { face: 'shock', arms: 'up', walk: t * 4.2, lean: 0.06 * Math.sin(t * 14) } as Pose); const m = easeOutCubic(remap(t, W.nope, W.in1 + 0.2)); f.world.mar({ pos: P(RUN, lerp(1.9, 0.62, m), 0.1 + 0.08 * Math.abs(Math.sin(t * 7)), lerp(-1.5, 1.0, m)), mood: 'board', size: 0.95, rz: wag(t, 5, 0.1) }); if (t > W.in1 - 0.1) f.world.label({ text: SPEEDS[i], pos: P(RUN, 0.05, 4.15, 0.2), k: LBL(t, W.in1), size: i === 4 ? 0.27 + 0.02 * Math.sin(t * 20) : 0.23 }); },
    },
    // ------------------------------------------------ under the snow
    {
      id: 'under: concrete', a: N.under, b: N.clock, look: UNDER_L, hand: 0.5,
      cam: orb(UNDER, (t) => shake(path(UNDER, [[N.under, [0.3, 3.9, 6.8], [0.0, 3.6, -1], 52], [W.concrete, [0.0, 2.7, 5.6], [0.0, 2.75, -0.8], 52], [N.clock, [-0.1, 2.7, 5.4], [0.0, 2.75, -0.8], 52]])(t), t, W.stops, 0.12, 4), N.under, N.clock, -16, -3),
      act: (t, f) => { f.world.under({ t, min: 0.02 * (t - N.under) }); stuck(f, t, false); f.world.mar({ pos: P(UNDER, 1.0, 1.98, -0.5), mood: 'sleep', size: 0.72, sy: 1 + 0.02 * Math.sin(t * 2.4) }); f.world.label({ text: 'LIKE CONCRETE', pos: P(UNDER, -0.25, 3.95, 0.1), k: LBL(t, W.concrete - 0.1), size: 0.17, rz: -0.03 }); },
    },
    {
      id: 'under: the clock', a: N.clock, b: N.ten, look: UNDER_L, hand: 0.5,
      cam: orb(UNDER, path(UNDER, [[N.clock, [-0.9, 2.6, 4.0], [-0.55, 2.35, -0.6], 50], [W.and1 - 0.2, [-0.8, 2.6, 3.7], [-0.5, 2.35, -0.6], 50], [W.ticking - 0.1, [0.75, 2.75, 3.0], [0.9, 2.5, -0.7], 48], [N.ten, [0.85, 2.75, 2.8], [0.95, 2.5, -0.7], 48]]), N.clock, N.ten, -12, 6),
      act: (t, f) => { f.world.under({ t, min: 0.05 + 0.16 * remap(t, W.and1, N.ten) }); stuck(f, t, t > W.he); f.world.mar({ pos: P(UNDER, 1.0, 1.98, -0.5), mood: t > W.ticking - 0.2 ? 'cross' : 'sleep', size: 0.72, rz: wag(t, 4) }); },
    },
    // ------------------------------------------------ ten minutes, half an hour
    {
      id: 'stand: ten', a: N.ten, b: W.after - L, look: STAND_L, hand: 0.6,
      cam: orb(STAND, path(STAND, [[N.ten, [0.6, 2.9, 7.0], [0.0, 2.75, -0.5], 52], [W.after - L, [0.2, 2.7, 6.4], [0.0, 2.65, -0.5], 52]]), N.ten, W.after - L, 20, 8),
      act: (t, f) => { f.world.stand({ t, gone: remap(t, W.nine - 0.25, W.nine + 0.15), min: 10 * easeOutCubic(remap(t, N.ten, W.nine)) }); f.world.mar({ pos: P(STAND, 1.0, 0, 1.0), mood: 'pray', size: 0.8, rz: wag(t, 4) }); f.world.label({ text: '10 MIN', pos: P(STAND, 0, 3.68, 0.2), k: LBL(t, W.found + 0.5), size: 0.24 }); },
    },
    {
      id: 'stand: three', a: W.after - L, b: N.alone, look: STAND_L, hand: 0.6,
      cam: orb(STAND, path(STAND, [[W.after - L, [0.2, 2.7, 6.4], [0.0, 2.65, -0.5], 52], [N.alone, [-0.1, 2.6, 5.8], [0.0, 2.55, -0.5], 52]]), W.after - L, N.alone, 8, -6),
      act: (t, f) => { f.world.stand({ t, gone: 1 + 6 * remap(t, W.after + 0.2, W.one + 0.1), min: 10 + 20 * easeInOutCubic(remap(t, W.after, W.one)) }); f.world.mar({ pos: P(STAND, 1.0, 0, 1.0), mood: 'wide', size: 0.8, rz: wag(t, 7) }); f.world.label({ text: '30 MIN', pos: P(STAND, 0, 3.68, 0.2), k: LBL(t, W.after + 0.5), size: 0.24 }); },
    },
    // ------------------------------------------------ the shop
    {
      id: 'shop: never alone', a: N.alone, b: N.gear, look: SHOP_L, hand: 0.6,
      cam: orb(SHOP, path(SHOP, [[N.alone, [0.5, 2.3, 6.2], [0.0, 2.45, -0.5], 52], [N.gear, [0.1, 2.2, 5.6], [0.0, 2.35, -0.5], 52]]), N.alone, N.gear, -20, -4),
      act: (t, f) => { f.world.shop({ t }); const k = easeOutCubic(remap(t, N.alone, W.alone)); f.put('otto', P(SHOP, lerp(-1.3, -0.45, k), 0, -0.3), { face: 'worried', arms: 'point', look: 0.7, walk: k < 1 ? t * 2 : undefined, talk: talk(t) } as Pose); f.put('mabel', P(SHOP, lerp(1.5, 0.45, k), 0, -0.3), { face: 'laugh', arms: 'wave', look: -0.7, phase: t, walk: k < 1 ? t * 2 : undefined } as Pose); f.world.mar({ pos: P(SHOP, 1.12, 0, 0.9), mood: 'helmet', size: 0.8, rz: wag(t, 5) }); },
    },
    {
      id: 'shop: the gear', a: N.gear, b: N.nose, look: SHOP_L, hand: 0.6,
      cam: orb(SHOP, path(SHOP, [[N.gear, [0.4, 2.3, 5.0], [0.0, 2.2, 0], 50], [N.nose, [0.0, 2.2, 4.8], [0.0, 2.1, 0], 50]]), N.gear, N.nose, -4, 3),
      act: (t, f) => { const c = (w: number) => easeOutCubic(remap(t, w - 0.2, w + 0.15)); f.world.shop({ t, counter: true, n: c(W.beacon) + c(W.probe) + c(W.shovel) }); f.put('otto', P(SHOP, -0.36, 0.25, -0.75), { face: 'laugh', arms: 'down', look: 0.3 }, false, { blob: false }); f.put('mabel', P(SHOP, 0.36, 0.62, -0.75), { face: 'smug', arms: 'down', look: -0.3 }, false, { blob: false }); ([['BEACON', -0.64, W.beacon], ['PROBE', 0, W.probe], ['SHOVEL', 0.64, W.shovel]] as [string, number, number][]).forEach(([s, x, w]) => f.world.label({ text: s, pos: P(SHOP, x, x ? 2.84 : 3.25, 0.7), k: LBL(t, w), size: 0.11 })); },
    },
    {
      id: 'shop: the nose', a: N.nose, b: N.dog, look: NOSE_L, hand: 0.8,
      cam: orb(SHOP, path(SHOP, [[N.nose, [-0.4, 1.9, 4.6], [0.0, 1.75, 0.4], 50], [N.dog, [0.1, 1.8, 3.6], [0.15, 1.7, 0.4], 50]]), N.nose, N.dog, -16, 0),
      act: (t, f) => { const u = easeOutCubic(remap(t, N.nose - 0.05, N.nose + 0.3)), h = t > W.nose + 0.1; f.world.shop({ t, counter: true, n: 0 }); f.world.dog({ pos: P(SHOP, lerp(-1.2, 0.0, u), lerp(0.4, 1.02, u) + 0.03 * Math.abs(Math.sin(t * 8)), 0.75), mood: h ? 'happy' : 'sit', size: 1.35, rz: wag(t, 7) }); f.world.label({ text: 'NOSE', pos: P(SHOP, 0.38, 2.62, 1.0), k: LBL(t, W.nose), size: 0.17, rz: 0.05 }); burst(f, t, W.nose, P(SHOP, 0.42, 1.9, 1.0), 0.8, 12, 0.7); },
    },
    // ------------------------------------------------ the search
    {
      id: 'search: the dog', a: N.dog, b: N.so, look: SEARCH_L, hand: 0.7,
      cam: orb(SEARCH, path(SEARCH, [[N.dog, [-0.7, 3.6, 6.6], [0.0, 3.55, -0.5], 53], [W.two, [-0.2, 2.9, 6.5], [-0.05, 3.05, -0.3], 53], [N.so, [0.0, 2.9, 6.1], [-0.05, 3.05, -0.3], 53]]), N.dog, N.so, 16, -4),
      act: (t, f) => { const d = t > W.two - 0.1, x = lerp(1.1, -0.15, easeInOutCubic(remap(t, N.dog, W.smell))); f.world.search({ t, dig: d ? 1 : 0 }); f.world.dog({ pos: P(SEARCH, x, TOP - 0.03, 0.05), mood: d ? (Math.sin(t * 26) > 0 ? 'dig' : 'dig2') : 'sniff', size: 1.35, flip: !d && x > 0.0, rz: d ? 0 : wag(t, 12, 0.03) }); f.put('otto', P(SEARCH, 0.25, 1.3, 0.6), { face: d ? 'laugh' : 'worried', arms: d ? 'wave' : 'down', phase: t, look: 0.4 } as Pose, false, { blob: false, roll: Math.PI / 2 - 0.05, pivot: 1.0 }); f.world.whiff(0, 4, t, 0.55, (u, i) => [P(SEARCH, -0.35 + 0.5 * i * 0.6, 1.85 + 1.3 * u, 0.3), 0.55 * Math.sin(Math.PI * u) * remap(t, W.smell - 0.4, W.smell)]); f.world.label({ text: 'FOUND!', pos: P(SEARCH, 0.6, TOP + 1.42, 0.2), k: LBL(t, W.two + 0.15), size: 0.2, rz: 0.05 }); },
    },
    // ------------------------------------------------ so
    {
      id: 'dusk: so', a: N.so, b: N.throat, look: DUSK_L, hand: 1.1,
      cam: orb(SLOPE, path(SLOPE, [[N.so, [-0.4, 2.0, 6.4], [0.1, 3.0, -2], 54], [N.throat, [-0.1, 2.2, 5.8], [0.15, 3.6, -3], 54]]), N.so, N.throat, -16, -2),
      act: (t, f) => { const on = t > W.scream2 - 0.1; f.world.slope({ t, sun: true, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -1.0, 0, 0.3), { face: on ? 'laugh' : 'smirk', arms: on ? 'up' : 'hips', talk: on ? 4 : talk(t), look: 0.5, squash: on ? 1 + 0.03 * Math.sin(t * 24) : 1 } as Pose); if (on) f.world.label({ text: 'HELLO!', pos: P(SLOPE, lerp(0.15, 0.9, remap(t, W.scream2, N.throat)), 2.5 + 0.9 * remap(t, W.scream2, N.throat), 0.2), k: LBL(t, W.scream2), size: 0.22, rz: 0.08 }); f.world.mar({ pos: P(SLOPE, 0.75, 0, -0.5), mood: 'plugs', size: 0.85, rz: wag(t, 5) }); },
    },
    {
      id: 'dusk: the echo', a: N.throat, b: N.feet, look: DUSK_L, hand: 0.7,
      cam: orb(SLOPE, path(SLOPE, [[N.throat, [0.4, 1.8, 4.7], [0.05, 1.85, 0], 50], [W.echo - 0.3, [0.1, 1.9, 5.0], [0.05, 2.1, 0], 50], [N.feet, [0.0, 2.2, 5.8], [0.1, 3.0, -1], 52]]), N.throat, N.feet, 16, 4),
      act: (t, f) => { const e = W.echo - 0.45; f.world.slope({ t, sun: true, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -0.45, 0, 0.2), { face: t < e ? 'worried' : 'laugh', arms: t < e ? 'cough' : 'ears', phase: t * 2, look: 0.7 } as Pose); ([['HELLO!', 0.62, 2.72, 0.19, 0], ['HELLO', 0.92, 3.3, 0.15, 0.25], ['hello', 0.84, 3.78, 0.12, 0.5]] as [string, number, number, number, number][]).forEach(([s, x, y, z, d]) => f.world.label({ text: s, pos: P(SLOPE, x, y + 0.04 * Math.sin(t * 4 + d * 9), 0.0), k: LBL(t, e + d), size: z, rz: -0.06 })); f.world.mar({ pos: P(SLOPE, 0.72, 0, -0.5), mood: 'cross', size: 0.85, rz: wag(t, 5) }); },
    },
    {
      id: 'dusk: it listens', a: N.feet, b: N.all, look: DUSK_L, hand: 0.6,
      cam: orb(SLOPE, path(SLOPE, [[N.feet, [0.5, 0.9, 3.9], [0.15, 2.0, -1], 54], [N.all, [0.3, 0.8, 3.5], [0.15, 2.1, -1], 54]]), N.feet, N.all, -14, -2),
      act: (t, f) => { f.world.slope({ t, sun: true, shush: false }); peakFace(f, t, t > W.feet + 0.1 ? 'peek' : 'sleep', 4.2); f.put('otto', P(SLOPE, -0.45, 0, 0.0), { face: 'shock', arms: 'up', look: 0.6, walk: 0.25 } as Pose); },
    },
    {
      id: 'dusk: all you like', a: N.all, b: N.just, look: DUSK_L, hand: 1.1,
      cam: orb(SLOPE, path(SLOPE, [[N.all, [-0.3, 1.9, 5.2], [0.05, 1.9, 0], 57], [N.just, [0.0, 1.9, 4.8], [0.05, 1.85, 0], 57]]), N.all, N.just, -10, 0),
      act: (t, f) => { f.world.slope({ t, sun: true, shush: false }); peakFace(f, t, 'sleep'); f.put('otto', P(SLOPE, -0.55, 0, 0.1), { face: 'laugh', arms: 'up', talk: 4, squash: 1 + 0.03 * Math.sin(t * 24) } as Pose); f.put('mabel', P(SLOPE, 0.5, 0, 0.1), { face: 'laugh', arms: 'up', talk: 4, squash: 1 + 0.03 * Math.sin(t * 22 + 1) } as Pose); f.world.label({ text: 'AAAAH!', pos: P(SLOPE, 0.0, 2.75, 0.2), k: LBL(t, W.scream3), size: 0.24, rz: 0.05 * Math.sin(t * 22) }); },
    },
    {
      id: 'dusk: watch your step', a: N.just, b: W.end + 0.01, look: DUSK_L, hand: 0.6,
      cam: orb(SLOPE, (t) => shake(path(SLOPE, [[N.just, [-0.3, 1.2, 5.1], [-0.12, 1.7, 0], 54], [W.step, [-0.1, 1.1, 4.7], [-0.12, 1.6, 0], 54], [W.step + 0.55, [0.1, 1.2, 5.9], [0.15, 2.45, -1.5], 54], [W.end, [0.1, 1.2, 6.2], [0.15, 2.6, -1.5], 54]])(t), t, W.step + 0.12, 0.1, 2.5), N.just, W.end + 0.01, -12, 4),
      act: (t, f) => { const g = W.step + 0.12, o = t > g, x = lerp(-0.5, 0.18, remap(t, N.just, W.step)), hop = o ? 0 : 0.14 * Math.abs(Math.sin((t - N.just) * 8)); f.world.slope({ t, sun: true, shush: false, jolt: o ? 1 : 0, crack: easeOutCubic(remap(t, g, g + 0.7)) }); peakFace(f, t, t > g + 0.3 ? 'wide' : 'sleep', 4.0); f.put('otto', P(SLOPE, -0.85, 0, -0.5), { face: o ? 'shock' : 'smirk', arms: o ? 'up' : 'hips', look: 0.7 } as Pose); f.put('mabel', P(SLOPE, 0.95, 0, -0.5), { face: o ? 'shock' : 'neutral', arms: o ? 'up' : 'down', look: -0.7 } as Pose); f.world.mar({ pos: P(SLOPE, x, hop, 0.9), mood: o ? 'wide' : 'tip', size: 0.82, rz: o ? 0.04 * Math.sin(t * 22) : wag(t, 8, 0.07) }); f.world.label({ text: 'crunch', pos: P(SLOPE, 0.12, 1.85, 0.6), k: LBL(t, g, 0.02, 0.12) * (1 - remap(t, g + 0.8, g + 1.0)), size: 0.15, rz: -0.08 }); burst(f, t, g, P(SLOPE, 0.2, 0.1, 1.1), 0.7, 10, 0.6); },
    },
  ];
  joinAt(S, 'fair: the scream', N.jet, 0.3);
  joinAt(S, 'slope: so what', W.look - L, 0.3);
  joinAt(S, 'cake: layers', N.sugar, 0.3);
  joinAt(S, 'ridge: a step', N.crack, 0.2);
  joinAt(S, 'run: surely', N.nope, 0.3);
  joinAt(S, 'stand: ten', W.after - L, 0.3);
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

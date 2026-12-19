// "What Happens If You Get Struck by Lightning?": Otto flies a kite on a hilltop as a storm comes in; a bolt hits him,
// the current races over his wet skin (a flashover), his shoes fly off, fern marks grow on his arm, his heart stops and
// Mabel brings him back with CPR; next time he waits in the car (an original story and cast: PILES.md), in the Ricks
// Clips format (STYLE.md). The machinery is the ant film's: Shot, join(), the camera helpers, the motion blur, the ink
// pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CAR, CAR_YAW, HEART, hillY, SKIN, TOP, World } from './world';
import { ARM, EnvKind, HEART_L, Look, skyLight, STORM, SUNNY, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`lightning: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`lightning: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  lightning0: at('Lightning'),
  five: at('five'),
  times: at('times'),
  hotter: at('hotter'),
  surface: at('surface'),
  sun: at('Sun'),
  and0: at('and'),
  most0: at('most'),
  survive: at('survive'),
  see: at('See'),
  bolt0: at('bolt'),
  split: at('split'),
  too: at('too'),
  cook: at('cook'),
  otto0: at('Otto'),
  why: at('why'),
  hard: at('hard'),
  hes: at("He's"),
  kite: at('kite'),
  hilltop: at('hilltop'),
  sky: at('sky'),
  black: at('black'),
  wind: at('wind'),
  mabel0: at('Mabel'),
  yells: at('yells'),
  down: at('down'),
  but: at('but'),
  otto1: at('Otto', 1),
  waves: at('waves'),
  crack: at('Crack'),
  a1: at('A'),
  hits1: at('hits', 1),
  most1: at('Most'),
  races: at('races'),
  wet: at('wet'),
  instead: at('instead'),
  through: at('through'),
  its: at("It's"),
  flashover: at('flashover'),
  the1: at('The'),
  flashes: at('flashes'),
  steam: at('steam'),
  blast: at('blast'),
  knocks: at('knocks'),
  shoes0: at('shoes'),
  off: at('off'),
  red: at('Red'),
  ferns: at('ferns'),
  arm: at('arm'),
  theyre: at("They're"),
  lichtenberg: at('Lichtenberg'),
  path: at('path'),
  fade: at('fade'),
  days: at('days'),
  surely: at('Surely'),
  then: at('Then'),
  heart0: at('heart'),
  stops: at('stops'),
  thats: at("That's"),
  one: at('one'),
  struck0: at('struck'),
  mabel1: at('Mabel', 1),
  runs: at('runs'),
  calls: at('calls'),
  starts0: at('starts'),
  cpr: at('CPR'),
  dont: at("Don't"),
  charge: at('charge'),
  safe: at('safe'),
  his2: at('His'),
  again: at('again'),
  next: at('Next'),
  otto2: at('Otto', 2),
  car1: at('car', 1),
  metal: at('metal'),
  around: at('around'),
  so: at('So'),
  struck2: at('struck', 2),
  you: at('You'),
  live: at('live'),
  your: at('Your'),
  not: at('not'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const ground = (x: number, z: number) => V(x, hillY(x, z), z);
const rotY = (p: THREE.Vector3, a: number) => p.clone().applyAxisAngle(V(0, 1, 0), a);
const inCar = (p: THREE.Vector3) => CAR.clone().add(rotY(p, CAR_YAW));
/** Otto on the hilltop; his hand on the kite string; the kite */
const OTTO = TOP.clone();
const HAND = OTTO.clone().add(V(0.42, 1.5, 0.1));
const kiteAt = (t: number, wind = 0) => OTTO.clone().add(V(-5 + 1.2 * Math.sin(t * 0.7) + wind * 1.5 * Math.sin(t * 3.1), 12 + 0.8 * Math.sin(t * 0.9) - wind * 1.5, -9));
/** Mabel by the car; where she kneels by Otto */
const MABEL_CAR = ground(CAR.x - 2.4, CAR.z - 1.2);
const MABEL_CPR = ground(0.6, 0.35);
const mabelRun = (t: number) => {
  const k = easeInOutSine(remap(t, W.mabel1 - 0.06, W.cpr - 0.3));
  const x = lerp(MABEL_CAR.x, MABEL_CPR.x, k), z = lerp(MABEL_CAR.z, MABEL_CPR.z, k);
  return ground(x, z);
};
/** Otto lying on the hilltop (feet at OTTO, the body along +x) */
const LYING = OTTO.clone().add(V(0, 0.32, 0));
/** Otto in the car's front seat */
const OTTO_CAR = inCar(V(-0.42, 0.3, 0.1));
/** the strikes: the bolt's top in the clouds, the times it lands */
const CLOUD = (p: THREE.Vector3) => p.clone().add(V(-6, 44, -8));
// round 2 (cuts): v2 still counted three strikes as cuts (0.43, 55.2, 58.17 s): each now lands on its shot's first frame
// round 3 (cuts): v3 counted the flash's rise just after each of these cuts (0.03, 53.53, 57.83 s): the strike now lands
// 0.15 s before its shot starts, so the flash is at its peak on the first frame and only fades inside the shot
const HOOK_S = -0.15;
const CAR_S = W.again - 0.06 - 0.15;
const SO_S = W.so - 0.06 - 0.15;
// round 4 (short shots): "Crack" is a quick 0.82 s shot; the second strike lands 0.15 s before the close shot starts
const HITS_CUT = W.hits1 - 0.2;
const HITS_S = HITS_CUT - 0.15;
const STRIKES = () => [HOOK_S, W.crack, HITS_S, CAR_S, SO_S];
function flash(t: number) {
  let f = 0;
  // round 1 (cuts): v1 counted each flash as a cut (an instant jump in brightness): it now ramps in over 0.12 s and
  // dies over about half a second, lower, with a gentle flicker
  for (const s of STRIKES()) if (t >= s - 0.04) f += smoothstep(s - 0.04, s + 0.12, t) * Math.exp(-Math.max(0, t - s - 0.12) * 4) * (1 + 0.15 * Math.sin((t - s) * 40));
  return Math.max(0, f);
}
const flashGrade = (look: Look, k = 1) => (t: number): Partial<Grade> => ({ exposure: (look.grade.exposure ?? 1) * (1 + 0.45 * k * flash(t)) });
const bolt = (f: Film, t: number, s: number, to: THREE.Vector3, seed: number, w = 0.12, halo = 3.5) => {
  const u = t - s;
  if (u < -0.15 || u > 1.1) return;
  // round 1 (cuts): no flicker, a slow even fade (v1 and a test counted the glow's drop as a cut)
  f.world.bolt({ from: CLOUD(to), to, grow: clamp01((u + 0.15) / 0.15), k: 1 - smoothstep(0.1, 1.05, u), seed, w });
  f.world.flash({ pos: to.clone().add(V(0, 1, 0)), k: smoothstep(-0.04, 0.15, u) * (1 - smoothstep(0.15, 1.0, u)), size: halo });
};
const STORMY = (k: number): Look => mixLook(SUNNY, STORM, k);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const otto = (f: Film, pose: Pose, o: { soot?: number } = {}) => f.put('otto', OTTO, { ...pose, soot: o.soot ?? pose.soot });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: a bolt hits Otto on the hilltop
    {
      id: 'hook: the bolt hits Otto',
      a: 0, b: W.times - 0.25, look: STORM,
      grade: flashGrade(STORM),
      hand: 0.9,
      cam: (t) => shake({ pos: OTTO.clone().add(move(t, 0, 1.2, V(3.2, 0.9, 6.2), V(2.9, 1.0, 5.6), easeOutCubic)), tgt: OTTO.clone().add(V(-0.4, 2.4, 0)), fov: 58 }, t, HOOK_S, 0.12, 5),
      act: (t, f) => {
        f.world.sky(1);
        bolt(f, t, HOOK_S, OTTO.clone().add(V(0, 1.9, 0)), 3);
        f.world.skin({ pos: OTTO, k: 1, t });
        otto(f, { face: 'shock', arms: 'up', look: 0.3, shake: 4 });
      },
    },
    {
      id: 'five times hotter than the Sun',
      a: W.times - 0.25, b: W.and0 - 0.06, look: STORM,
      grade: flashGrade(STORM, 0.5),
      hand: 0.6,
      // up the bolt, frozen in the air, to the clouds
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.times - 0.25, W.and0));
        const p = OTTO.clone().add(V(-1.5, 4 + 10 * k, 10));
        return { pos: p, tgt: OTTO.clone().add(V(-2.2, 6 + 12 * k, -2)), fov: 56 };
      },
      act: (t, f) => {
        f.world.sky(1);
        f.world.bolt({ from: CLOUD(OTTO.clone().add(V(0, 1.9, 0))), to: OTTO.clone().add(V(0, 1.9, 0)), grow: 1, k: 0.9 + 0.1 * Math.sin(t * 30), seed: 3 });
        f.world.label({ text: '5 × HOTTER THAN THE SUN', pos: OTTO.clone().add(V(-2.6, 6.0 + 11 * easeInOutSine(remap(t, W.times, W.and0)), -0.5)), k: smoothstep(W.hotter - 0.1, W.hotter + 0.25, t), size: 0.45 });
        otto(f, { face: 'shock', arms: 'up', look: 0.3, shake: 3 });
      },
    },
    {
      id: 'most survive',
      a: W.and0 - 0.06, b: W.see - 0.06, look: STORM,
      hand: 0.7,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.and0, W.see, V(1.4, 1.5, 4.0), V(0.9, 1.4, 3.3), easeInOutSine)), tgt: OTTO.clone().add(V(0, 1.2, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.sky(1);
        f.world.steam({ pos: OTTO, k: 0.6, t, size: 1 });
        f.world.label({ text: '9 IN 10 SURVIVE', pos: OTTO.clone().add(V(0.4, 2.25, 0.3)), k: smoothstep(W.most0 - 0.1, W.most0 + 0.25, t), size: 0.1 });
        otto(f, { face: t < W.survive - 0.3 ? 'shock' : 'laugh', arms: t < W.survive - 0.3 ? 'up' : 'wave', phase: t, look: 0.3 }, { soot: 0.7 });
      },
    },
    // ------------------------------------------------ See: a bolt is over in a split second, too quick to cook you
    {
      id: 'see: a split second',
      a: W.see - 0.06, b: W.otto0 - 0.06, look: STORM,
      grade: flashGrade(STORM, 0.6),
      hand: 0.6,
      cam: keyPath([
        K(W.see - 0.06, OTTO.clone().add(V(-4.5, 2.2, 8.5)), OTTO.clone().add(V(0, 3.5, 0)), 52),
        K(W.too, OTTO.clone().add(V(-3.2, 1.8, 6.4)), OTTO.clone().add(V(0, 2.4, 0)), 50),
        K(W.otto0 - 0.06, OTTO.clone().add(V(-2.0, 1.6, 4.8)), OTTO.clone().add(V(0, 1.4, 0)), 48),
      ]),
      act: (t, f) => {
        f.world.sky(1);
        // the bolt flicks on and is gone: a split second
        bolt(f, t, W.bolt0, OTTO.clone().add(V(-3, 0, -6)), 7);
        f.world.label({ text: 'SPLIT SECOND', pos: OTTO.clone().add(V(-0.3, 3.1, 0)), k: smoothstep(W.split - 0.1, W.split + 0.25, t), size: 0.28 });
        otto(f, { face: t < W.too ? 'worried' : 'smug', arms: t < W.too ? 'down' : 'hips', look: -0.4 }, { soot: 0.7 });
      },
    },
    // ------------------------------------------------ Otto wants to find out why (in the sun, before the storm)
    {
      id: 'Otto wants to find out why',
      a: W.otto0 - 0.06, b: W.hes - 0.06, look: SUNNY,
      hand: 0.7,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.otto0, W.hes, V(1.2, 1.4, 4.2), V(0.8, 1.35, 3.6), easeInOutSine)), tgt: OTTO.clone().add(V(-0.1, 1.3, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.sky(0);
        f.world.kite({ pos: kiteAt(t), hand: HAND, t });
        otto(f, { face: t < W.hard ? 'determined' : 'smug', arms: 'point', look: -0.5 });
      },
    },
    // ------------------------------------------------ flying a kite; the sky turns black; the wind picks up
    {
      id: 'the kite; the sky turns black',
      a: W.hes - 0.06, b: W.mabel0 - 0.06, look: SUNNY,
      lookFn: (t) => STORMY(smoothstep(W.sky - 0.2, W.black + 0.4, t)),
      grade: (t) => ({ exposure: lerp(SUNNY.grade.exposure ?? 1, STORM.grade.exposure ?? 1, smoothstep(W.sky - 0.2, W.black + 0.4, t)) }),
      hand: 0.8,
      cam: keyPath([
        K(W.hes - 0.06, OTTO.clone().add(V(4.5, 1.0, 7.5)), OTTO.clone().add(V(-1.5, 3.5, -2)), 54),
        K(W.hilltop, OTTO.clone().add(V(6.5, 1.6, 9.0)), OTTO.clone().add(V(-2.5, 6.5, -5)), 56),
        K(W.black, OTTO.clone().add(V(5.0, 1.2, 7.0)), OTTO.clone().add(V(-1.0, 5.5, -4)), 56),
        K(W.mabel0 - 0.06, OTTO.clone().add(V(3.6, 0.9, 5.8)), OTTO.clone().add(V(-0.6, 3.5, -2)), 54),
      ]),
      act: (t, f) => {
        const k = smoothstep(W.sky - 0.2, W.black + 0.4, t);
        f.world.sky(k);
        const wind = smoothstep(W.wind - 0.2, W.wind + 0.5, t);
        f.world.kite({ pos: kiteAt(t, wind), hand: HAND, t: t * (1 + 2 * wind) });
        otto(f, { face: k < 0.5 ? 'laugh' : 'worried', arms: 'point', look: -0.4, tilt: -0.1 * wind });
      },
    },
    // ------------------------------------------------ Mabel yells from the car; Otto waves back
    {
      id: 'Mabel yells from the car',
      a: W.mabel0 - 0.06, b: W.but - 0.06, look: STORM,
      hand: 0.8,
      cam: (t) => ({ pos: MABEL_CAR.clone().add(move(t, W.mabel0, W.but, V(-2.4, 1.3, 3.6), V(-2.0, 1.25, 3.1), easeInOutSine)), tgt: MABEL_CAR.clone().add(V(0.7, 1.0, 0)), fov: 50 }),
      act: (t, f) => {
        f.world.sky(1);
        f.put('mabel', MABEL_CAR, { face: 'angry', arms: t < W.down ? 'raise' : 'point', look: -0.5, talk: 2 + Math.round(1.5 + 1.5 * Math.sin(t * 13)) }, true);
      },
    },
    {
      id: 'Otto waves back',
      a: W.but - 0.06, b: W.crack - 0.06, look: STORM,
      hand: 0.7,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.but, W.crack, V(-1.2, 1.2, 3.8), V(-0.9, 1.25, 3.3), easeInOutSine)), tgt: OTTO.clone().add(V(0, 1.3, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.sky(1);
        f.world.kite({ pos: kiteAt(t, 1), hand: HAND, t: t * 3 });
        otto(f, { face: 'laugh', arms: 'wave', phase: t, look: 0.5 });
      },
    },
    // ------------------------------------------------ Crack. A bolt hits him.
    {
      id: 'crack',
      a: W.crack - 0.06, b: HITS_CUT, look: STORM, // round 1: the cut lands on the second strike (v1 counted the strike as one more cut)
      grade: flashGrade(STORM),
      hand: 1.2,
      cam: (t) => shake({ pos: OTTO.clone().add(V(-6, 2.0, 14)), tgt: OTTO.clone().add(V(-1.5, 8, -3)), fov: 62 }, t, W.crack, 0.2, 4),
      act: (t, f) => {
        f.world.sky(1);
        bolt(f, t, W.crack, OTTO.clone().add(V(0, 1.9, 0)), 11, 0.16);
        f.world.kite({ pos: kiteAt(t, 1), hand: HAND, t: t * 3 });
        otto(f, { face: 'shock', arms: 'up', look: 0.2, shake: 4 });
      },
    },
    {
      id: 'a bolt hits him',
      a: HITS_CUT, b: W.most1 - 0.06, look: STORM,
      grade: flashGrade(STORM),
      hand: 1.0,
      cam: (t) => shake({ pos: OTTO.clone().add(move(t, W.hits1, W.most1, V(2.2, 1.3, 4.4), V(1.6, 1.3, 3.6), easeOutCubic)), tgt: OTTO.clone().add(V(0, 1.4, 0)), fov: 50 }, t, W.hits1, 0.12, 5),
      act: (t, f) => {
        f.world.sky(1);
        bolt(f, t, HITS_S, OTTO.clone().add(V(0, 1.9, 0)), 13, 0.12, 1.2);
        f.world.skin({ pos: OTTO, k: smoothstep(W.hits1, W.hits1 + 0.3, t), t });
        f.world.zap({ pos: OTTO.clone().add(V(0, 0.1, 0)), k: 0.6 * smoothstep(W.hits1, W.hits1 + 0.25, t), t, size: 0.5 });
        otto(f, { face: 'shock', arms: 'up', look: 0, shake: t > W.hits1 ? 5 : 1 });
      },
    },
    // ------------------------------------------------ the current races over his wet skin: a flashover
    {
      id: 'over his wet skin: a flashover',
      a: W.most1 - 0.06, b: W.the1 - 0.06, look: STORM,
      grade: (t) => ({ exposure: (STORM.grade.exposure ?? 1) * (1 + 0.15 * Math.sin(t * 23)) }),
      hand: 0.8,
      cam: keyPath([
        K(W.most1 - 0.06, OTTO.clone().add(V(1.8, 1.4, 3.8)), OTTO.clone().add(V(0, 1.2, 0)), 48),
        K(W.through, OTTO.clone().add(V(0.6, 1.2, 3.0)), OTTO.clone().add(V(0, 1.0, 0)), 46),
        K(W.the1 - 0.06, OTTO.clone().add(V(-0.8, 1.3, 3.2)), OTTO.clone().add(V(0, 1.0, 0)), 46),
      ]),
      act: (t, f) => {
        f.world.sky(1);
        f.world.skin({ pos: OTTO, k: 1, t });
        f.world.zap({ pos: OTTO.clone().add(V(0, 0.05, 0)), k: 0.35, t, size: 0.35 });
        f.world.label({ text: 'FLASHOVER', pos: OTTO.clone().add(V(0.5, 2.25, 0.3)), k: smoothstep(W.flashover - 0.1, W.flashover + 0.2, t), size: 0.13 });
        otto(f, { face: 'shock', arms: 'up', look: 0.1, shake: 3 });
      },
    },
    // ------------------------------------------------ the rain flashes into steam; the blast knocks his shoes off
    {
      id: 'steam',
      a: W.the1 - 0.06, b: W.blast - 0.06, look: STORM,
      hand: 0.7,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.the1, W.blast, V(-1.6, 1.0, 3.6), V(-1.1, 1.1, 3.0), easeInOutSine)), tgt: OTTO.clone().add(V(0, 1.2, 0)), fov: 48 }),
      act: (t, f) => {
        f.world.sky(1);
        f.world.skin({ pos: OTTO, k: 1 - smoothstep(W.flashes, W.steam, t), t });
        f.world.steam({ pos: OTTO, k: smoothstep(W.flashes - 0.1, W.steam, t), t, size: 1.1 });
        otto(f, { face: 'shock', arms: 'up', look: 0.1, shake: 2 }, { soot: smoothstep(W.flashes, W.steam, t) * 0.7 });
      },
    },
    {
      id: 'the shoes fly off',
      a: W.blast - 0.06, b: W.red - 0.06, look: STORM,
            hand: 1.0,
      cam: (t) => shake({ pos: OTTO.clone().add(move(t, W.blast, W.red, V(2.6, 0.5, 3.4), V(2.0, 0.7, 3.0), easeOutCubic)), tgt: OTTO.clone().add(V(-0.3, 0.9, 0)), fov: 52 }, t, W.blast, 0.08, 6),
      act: (t, f) => {
        f.world.sky(1);
        f.world.steam({ pos: OTTO, k: 0.8, t, size: 1.1 });
        const u = Math.max(0, t - W.knocks + 0.1);
        const arc = (vx: number, vy: number, vz: number) => OTTO.clone().add(V(vx * u, Math.max(0.05, 0.05 + vy * u - 4.9 * u * u), vz * u));
        f.world.shoes({ a: arc(-1.6, 4.2, 0.6), b: arc(1.9, 4.8, -0.4), ra: u * 9, rb: -u * 11 });
        otto(f, { face: t < W.shoes0 ? 'shock' : 'worried', arms: 'up', look: -0.3, shake: 2 }, { soot: 0.7 });
      },
    },
    // ------------------------------------------------ fern marks spread across his arm: Lichtenberg figures; they fade
    {
      id: 'fern marks on his arm',
      a: W.red - 0.06, b: W.surely - 0.06, look: ARM,
      hand: 0.5,
      cam: keyPath([
        K(W.red - 0.06, SKIN.clone().add(V(2.2, 0.4, 13.5)), SKIN.clone().add(V(1.6, 0.0, 0)), 46),
        K(W.arm, SKIN.clone().add(V(1.0, 0.2, 12.2)), SKIN.clone().add(V(0.6, -0.1, 0)), 46),
        K(W.path, SKIN.clone().add(V(-0.6, 0.6, 12.8)), SKIN.clone().add(V(0.0, 0.0, 0)), 46),
        K(W.surely - 0.06, SKIN.clone().add(V(-1.4, 0.8, 13.6)), SKIN.clone().add(V(-0.4, 0.1, 0)), 46),
      ]),
      act: (t, f) => {
        f.world.arm({ grow: smoothstep(W.red - 0.1, W.arm + 0.2, t), fade: smoothstep(W.fade, W.days + 0.4, t) * 0.8 });
        // round 2 (cuts): v2 counted the label's pop (33.8 s) and the swap (36.5 s) as cuts in this close shot: one label,
        // smaller, growing in over 0.7 s; the marks fading say the rest
        f.world.label({ text: 'LICHTENBERG FIGURES', pos: SKIN.clone().add(V(0.2, 2.3, 3)), k: smoothstep(W.lichtenberg - 0.3, W.lichtenberg + 0.4, t), size: 0.3 });
      },
    },
    // ------------------------------------------------ surely the danger is over
    {
      id: 'surely it is over',
      a: W.surely - 0.06, b: W.then - 0.06, look: STORM,
      hand: 0.6,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.surely, W.then, V(1.5, 1.3, 4.0), V(1.0, 1.3, 3.4), easeInOutSine)), tgt: OTTO.clone().add(V(0, 1.2, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.sky(1);
        f.world.shoes({ a: OTTO.clone().add(V(-2.4, 0.05, 0.9)), b: OTTO.clone().add(V(2.6, 0.05, -0.6)), ra: 0, rb: 1.2 });
        otto(f, { face: 'smug', arms: 'hips', look: 0.3 }, { soot: 0.7 });
      },
    },
    // ------------------------------------------------ then his heart stops
    {
      id: 'his heart stops',
      a: W.then - 0.06, b: W.stops + 0.3, look: HEART_L, // round 4: a short insert (0.95 s); he falls on the cut
      hand: 0.6,
      cam: (t) => ({ pos: HEART.clone().add(move(t, W.then, W.stops + 0.3, V(0.6, 0.4, 8.6), V(0.3, 0.3, 7.8), easeInOutSine)), tgt: HEART.clone().add(V(0, 0.3, 0)), fov: 42 }),
      act: (t, f) => f.world.heart({ t, flatFrom: W.stops, restart: W.his2 + 0.25 }),
    },
    {
      id: 'he falls; 1 in 10',
      a: W.stops + 0.3, b: W.mabel1 - 0.06, look: STORM,
      hand: 0.6,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.stops + 0.3, W.mabel1, V(1.2, 2.2, 4.2), V(1.0, 1.8, 3.6), easeInOutSine)), tgt: OTTO.clone().add(V(0.8, 0.5, 0)), fov: 48 }),
      act: (t, f) => {
        f.world.sky(1);
        const k = easeOutCubic(clamp01((t - W.stops - 0.3) / 0.5));
        f.put('otto', LYING.clone().multiplyScalar(k).add(OTTO.clone().multiplyScalar(1 - k)), { face: 'sleepy', arms: 'down', look: 0, soot: 0.7 }, false, { roll: -Math.PI / 2 * k, pivot: 0, blob: false });
        f.world.label({ text: 'ABOUT 1 IN 10', pos: OTTO.clone().add(V(0.9, 1.6, 0.3)), k: smoothstep(W.one - 0.1, W.one + 0.25, t), size: 0.13 });
      },
    },
    // ------------------------------------------------ Mabel runs over, calls for help, starts CPR
    {
      id: 'Mabel runs up the hill',
      a: W.mabel1 - 0.06, b: W.cpr - 0.3, look: STORM,
      hand: 0.9,
      cam: (t) => {
        const p = mabelRun(t);
        return { pos: p.clone().add(V(2.4, 1.6, 3.6)), tgt: p.clone().add(V(-0.4, 1.0, -0.6)), fov: 50 };
      },
      act: (t, f) => {
        f.world.sky(1);
        const p = mabelRun(t);
        f.put('mabel', p, { face: 'worried', arms: t > W.calls - 0.1 && t < W.starts0 ? 'raise' : 'flail', phase: t, walk: t * 3, look: -0.5 }, true);
        f.put('otto', LYING, { face: 'sleepy', arms: 'down', look: 0, soot: 0.7 }, false, { roll: -Math.PI / 2, pivot: 0, blob: false });
      },
    },
    {
      id: 'CPR; safe to touch',
      a: W.cpr - 0.3, b: W.his2 - 0.06, look: STORM,
      hand: 0.6,
      cam: keyPath([
        K(W.cpr - 0.3, OTTO.clone().add(V(0.6, 1.6, 4.4)), OTTO.clone().add(V(0.9, 0.6, 0)), 46),
        K(W.charge, OTTO.clone().add(V(1.8, 1.4, 3.8)), OTTO.clone().add(V(0.9, 0.6, 0)), 46),
        K(W.his2 - 0.06, OTTO.clone().add(V(2.4, 1.2, 3.6)), OTTO.clone().add(V(0.9, 0.6, 0)), 44),
      ]),
      act: (t, f) => {
        f.world.sky(1);
        f.put('mabel', MABEL_CPR.clone().add(V(0.2, 0, -0.4)), { face: 'determined', arms: 'hammer', phase: (t * 1.9) % 1, look: 0.5, lean: 0.25 }, true);
        f.put('otto', LYING, { face: 'sleepy', arms: 'down', look: 0, soot: 0.7 }, false, { roll: -Math.PI / 2, pivot: 0, blob: false });
        f.world.label({ text: 'NO CHARGE', pos: OTTO.clone().add(V(1.0, 1.55, 0.3)), k: smoothstep(W.charge - 0.15, W.charge + 0.2, t), size: 0.16 });
      },
    },
    // ------------------------------------------------ his heart starts again
    {
      id: 'his heart starts again',
      a: W.his2 - 0.06, b: W.again - 0.06, look: HEART_L, // round 4: a short insert (0.92 s) // round 1: runs on to "Next" (v1 had a 0.14 s shot after it)
      hand: 0.6,
      cam: (t) => ({ pos: HEART.clone().add(move(t, W.his2, W.again, V(-0.4, 0.4, 8.4), V(-0.2, 0.3, 7.8), easeInOutSine)), tgt: HEART.clone().add(V(0, 0.3, 0)), fov: 42 }),
      act: (t, f) => f.world.heart({ t, flatFrom: W.stops, restart: W.his2 + 0.25 }),
    },
    // ------------------------------------------------ next time he waits in the car; the bolt runs round the metal
    {
      id: 'in the car; the bolt hits it',
      a: W.again - 0.06, b: W.so - 0.06, look: STORM,
      grade: flashGrade(STORM),
      hand: 0.8,
      cam: keyPath([
        K(W.again - 0.06, inCar(V(-4.6, 1.6, 4.6)), inCar(V(0, 1.1, 0)), 50),
        K(W.car1, inCar(V(-5.4, 2.0, 5.6)), inCar(V(0, 1.4, 0)), 52),
        K(W.so - 0.06, inCar(V(-4.2, 1.5, 3.8)), inCar(V(0, 1.0, 0)), 50),
      ]),
      act: (t, f) => {
        f.world.sky(1);
        bolt(f, t, CAR_S, inCar(V(0, 1.72, -0.25)), 17, 0.12);
        f.world.carZap({ k: smoothstep(CAR_S, CAR_S + 0.3, t) * (1 - smoothstep(W.around + 0.3, W.so, t)), t });
        f.world.label({ text: 'METAL SHELL', pos: inCar(V(0, 2.5, 0)), k: smoothstep(W.metal - 0.1, W.metal + 0.25, t), size: 0.34 });
        f.put('otto', OTTO_CAR, { face: t < W.car1 ? 'shock' : 'laugh', arms: t < W.car1 ? 'up' : 'wave', phase: t, look: 0.3 }, false, { sx: 0.7, sy: 0.7, blob: false });
      },
    },
    // ------------------------------------------------ so what happens if you get struck by lightning?
    {
      id: 'so: the hill in the storm',
      a: W.so - 0.06, b: W.live - 0.06, look: STORM, // round 4: runs on to "live"
      grade: flashGrade(STORM),
      hand: 0.7,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.so, W.live, V(10, 2.4, 22), V(7, 2.8, 16), easeInOutSine)), tgt: OTTO.clone().add(V(0, 4, 0)), fov: 54 }),
      act: (t, f) => {
        f.world.sky(1);
        bolt(f, t, SO_S, OTTO.clone().add(V(-4, 0, -5)).setY(hillY(-4, -5)), 21, 0.18);
      },
    },
    {
      id: 'you will probably live',
      a: W.live - 0.06, b: W.your - 0.06, look: STORM, // round 4: a short shot (0.52 s)
      hand: 0.6,
      cam: (t) => ({ pos: OTTO.clone().add(move(t, W.live, W.your, V(-1.0, 1.3, 3.6), V(-0.7, 1.3, 3.1), easeInOutSine)), tgt: OTTO.clone().add(V(0, 1.2, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.sky(1);
        otto(f, { face: 'laugh', arms: 'up', look: 0.2 }, { soot: 0.7 });
      },
    },
    {
      id: 'your shoes might not',
      a: W.your - 0.06, b: W.end, look: STORM,
      hand: 0.5,
      cam: (t) => ({ pos: OTTO.clone().add(V(-2.4, 0, 0.9)).add(move(t, W.your, W.end, V(1.3, 0.7, 2.3), V(1.0, 0.6, 1.9), easeInOutSine)), tgt: OTTO.clone().add(V(-2.4, 0.12, 0.9)), fov: 44 }),
      act: (t, f) => {
        f.world.sky(1);
        f.world.shoes({ a: OTTO.clone().add(V(-2.4, 0.05, 0.9)), b: OTTO.clone().add(V(-2.1, 0.05, 1.1)), ra: 0, rb: 1.2 });
        f.world.steam({ pos: OTTO.clone().add(V(-2.25, -0.2, 1.0)), k: 0.8, t, size: 0.35 });
      },
    },
  ];
  // the yell joins the wave back: one move up the hill
  joinAt(S, 'Mabel yells from the car', W.but - 0.06, 1.0);
  // the CPR follows the run as one move
  joinAt(S, 'Mabel runs up the hill', W.cpr - 0.3, 0.9);
  // round 1 (cuts): his fall joins Mabel's run, one move on the hilltop
  joinAt(S, 'he falls', W.mabel1 - 0.06, 0.9);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`lightning: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  return S;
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
    // the cast (PILES.md, yours): Otto and Mabel, from the brain film
    this.cast = {
      otto: new Actor({ body: '#9fd8c4', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', apron: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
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
    // a shrunk Otto: his shadow blob shrinks with him
    a.blob.scale.set(Math.abs(o.sx ?? 1), Math.abs(o.sx ?? 1), 1);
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

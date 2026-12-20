// "What Happens If You Fall Into Quicksand?": Otto steps into quicksand on a beach, sinks to his waist and floats; he
// can't pull free (the grains pack round him), the tide comes in, and Mabel's advice (wiggle slowly, lean back, spread
// your arms) gets him out (an original story and cast: PILES.md), in the Ricks Clips format (STYLE.md). The machinery
// is the lightning film's: Shot, join(), the camera helpers, the motion blur, the ink pass and the grade. Every time
// comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BALL, buildWorld, CAR, CAR_YAW, CUT, QS, QS_R, sandY, World } from './world';
import { BEACH_L, CUT_L, EnvKind, Look, skyLight, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`quicksand: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`quicksand: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  quick0: at('quicksand'),
  under: at('under'),
  see: at('See'),
  dense: at('dense'),
  water0: at('water'),
  beach0: at('beach'),
  otto0: at('Otto'),
  test: at('test'),
  he0: at('He'),
  patch: at('patch'),
  steps: at('steps'),
  in0: at('in'),
  feet: at('feet'),
  the0: at('The'),
  liquid: at('liquid'),
  waist: at('waist'),
  then0: at('Then'),
  stops: at('stops'),
  hes: at("He's"),
  surely: at('Surely'),
  home: at('home'),
  he1: at('He', 1),
  pulls: at('pulls'),
  nothing: at('nothing'),
  when: at('When'),
  struggles: at('struggles'),
  squeezes: at('squeezes'),
  grains: at('grains'),
  pack: at('pack'),
  cement: at('cement'),
  pulling: at('Pulling'),
  force: at('force'),
  car: at('car'),
  then1: at('Then', 1),
  tide: at('tide'),
  thats: at("That's"),
  danger: at('danger'),
  rises: at('rises'),
  mabel: at('Mabel'),
  shouts: at('shouts'),
  wiggle: at('Wiggle'),
  slowly0: at('slowly'),
  lean0: at('lean'),
  spread: at('spread'),
  otto1: at('Otto', 1),
  wiggles: at('wiggles'),
  water1: at('Water'),
  seeps: at('seeps'),
  loosens: at('loosens'),
  he2: at('He', 2),
  lies: at('lies'),
  floats: at('floats'),
  paddles: at('paddles'),
  ground: at('ground'),
  reach: at('reach'),
  so1: at('So'),
  you2: at('You'),
  youll: at("You'll"),
  move: at('Move'),
  lean1: at('lean', 1),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const ground = (x: number, z: number) => V(x, sandY(x, z), z);
const rotY = (p: THREE.Vector3, a: number) => p.clone().applyAxisAngle(V(0, 1, 0), a);
/** how deep Otto's feet are under the quicksand's surface (0.9: up to his waist) */
const WAIST = 0.9;
function depth(t: number) {
  if (t < W.the0) return 0.12 * smoothstep(W.feet, W.the0, t);
  if (t < W.he2) return WAIST * easeInOutSine(remap(t, W.the0, W.waist)) + (t > W.waist ? 0.03 * Math.sin(t * 1.6) : 0);
  return lerp(WAIST, 0.45, easeInOutSine(remap(t, W.lies, W.floats)));
}
/** his walk to the patch: from START to the middle by "in" */
const START = ground(-5.5, 2.5);
const walkTo = (t: number) => {
  const k = easeInOutSine(remap(t, W.he0 - 0.06, W.in0));
  const x = lerp(START.x, QS.x, k), z = lerp(START.z, QS.z, k);
  return V(x, Math.max(sandY(x, z), QS.y), z);
};
const sunk = (d: number) => QS.clone().add(V(0, -d, 0));
/** paddling out, lying back: from the middle to firm ground (+x) by "ground" */
const FIRM = ground(QS_R + 0.9, 0.2);
const paddle = (t: number) => QS.clone().lerp(FIRM, easeInOutSine(remap(t, W.paddles - 0.3, W.ground + 0.2))).add(V(0, -lerp(0.45, 0, smoothstep(W.ground - 0.4, W.ground + 0.3, t)), 0));
/** Mabel on top of the dunes */
const MABEL = ground(-3.5, 22.5);
/** the car by the dunes; Otto at its front bumper, trying to lift it */
const CAR_FRONT = CAR.clone().add(rotY(V(0, 0, 2.45), CAR_YAW)).setY(sandY(CAR.x, CAR.z) + 0);
/** the tide: low until "tide", rising to the patch's edge by "reach" */
const tideAt = (t: number) => (t < W.tide ? 0 : 0.6 * easeInOutSine(remap(t, W.tide, W.rises)) + 0.4 * easeInOutSine(remap(t, W.rises, W.reach)));
const LBL = (t: number, w: number, a = 0.3, b = 0.5) => smoothstep(w - a, w + b, t); // labels grow in over 0.8 s (a pop reads as a cut)

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const beach = (f: Film, t: number, liquid = 1) => f.world.beach(t, { tide: tideAt(t), liquid });
  const otto = (f: Film, p: THREE.Vector3, pose: Pose, o: { roll?: number; pivot?: number } = {}) => f.put('otto', p, pose, false, { blob: false, ...o });
  const inSand = (f: Film, t: number, pose: Pose) => otto(f, sunk(depth(t)), pose);
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto up to his waist in quicksand
    {
      id: 'hook: waist deep',
      a: 0, b: W.quick0 + 0.2, look: BEACH_L,
      hand: 0.9,
      cam: (t) => ({ pos: QS.clone().add(move(t, 0, 1.2, V(2.2, 0.9, 4.0), V(1.9, 0.9, 3.5), easeOutCubic)), tgt: QS.clone().add(V(-0.3, 0.55, 0)), fov: 50 }),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.8, t });
        otto(f, sunk(WAIST), { face: 'shock', arms: 'up', look: 0.3, shake: 2 });
      },
    },
    {
      id: "can't sink; twice as dense; a beach ball",
      a: W.quick0 + 0.2, b: W.otto0 - 0.06, look: BEACH_L,
      hand: 0.7,
      cam: keyPath([
        K(W.quick0 + 0.2, QS.clone().add(V(1.6, 1.1, 3.6)), QS.clone().add(V(0, 0.6, 0)), 46),
        K(W.dense, QS.clone().add(V(0.6, 1.1, 3.0)), QS.clone().add(V(0, 0.75, 0)), 46),
        K(W.dense + 1.1, QS.clone().add(V(0.4, 1.1, 2.7)), QS.clone().add(V(0, 0.75, 0)), 46),
        K(W.beach0, QS.clone().add(V(1.6, 1.4, -0.5)), BALL.clone().setY(sandY(0, -26) + 0.2), 46),
        K(W.otto0 - 0.06, BALL.clone().add(V(-1.6, 0.4, 3.0)).setY(sandY(0, -26) + 0.8), BALL.clone().setY(sandY(0, -26) + 0.2), 44),
      ]),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.5, t });
        otto(f, sunk(WAIST), { face: t < W.see ? 'smug' : 'neutral', arms: t < W.see ? 'hips' : 'down', look: 0.2 });
        f.world.label({ text: '2× DENSER THAN YOU', pos: QS.clone().add(V(0.08, 1.42, 0.2)), k: LBL(t, W.dense) * (1 - smoothstep(W.water0 - 0.6, W.water0 - 0.3, t)), size: 0.065 });
      },
    },
    // ------------------------------------------------ Otto wants to test it: he walks to the patch and steps in
    {
      id: 'Otto wants to test it; steps in',
      a: W.otto0 - 0.06, b: W.feet - 0.06, look: BEACH_L,
      hand: 0.7,
      cam: keyPath([
        K(W.otto0 - 0.06, START.clone().add(V(1.2, 1.4, 3.6)), START.clone().add(V(0, 1.3, 0)), 46),
        K(W.patch, START.clone().add(V(3.0, 1.6, 5.0)), START.clone().add(V(2.5, 0.9, -1)), 50),
        K(W.steps, QS.clone().add(V(0.6, 1.6, 5.4)), QS.clone().add(V(-1.0, 0.8, 0)), 50),
        K(W.feet - 0.06, QS.clone().add(V(1.0, 1.5, 4.6)), QS.clone().add(V(0, 0.9, 0)), 48),
      ]),
      act: (t, f) => {
        beach(f, t, 0);
        const p = walkTo(t);
        const walking = t > W.he0 && t < W.in0;
        otto(f, p, { face: t < W.he0 ? 'determined' : 'smug', arms: t < W.he0 ? 'point' : 'down', look: 0.4, walk: walking ? (t - W.he0) * 2 : undefined }, {});
      },
    },
    // round 2: feet first, a short low close on his shoes going in (one more shot under 1 s)
    {
      id: 'feet first (short)',
      a: W.feet - 0.06, b: W.the0 - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.feet, W.the0, V(0.9, 0.35, 1.7), V(0.8, 0.32, 1.5), easeInOutSine)), tgt: QS.clone().add(V(0, 0.2, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t, smoothstep(W.feet, W.the0, t));
        f.world.ripple({ pos: QS, k: smoothstep(W.feet, W.the0, t), t });
        inSand(f, t, { face: 'smug', arms: 'down', look: 0.2 });
      },
    },
    // ------------------------------------------------ the sand turns to liquid; he slides down to his waist
    {
      id: 'slides down to his waist',
      a: W.the0 - 0.06, b: W.then0 - 0.06, look: BEACH_L,
      hand: 0.8,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.the0, W.then0, V(1.6, 1.5, 4.2), V(1.1, 0.9, 3.4), easeInOutSine)), tgt: QS.clone().add(V(0, lerp(0.9, 0.3, easeInOutSine(remap(t, W.the0, W.waist))), 0)), fov: 48 }),
      act: (t, f) => {
        const liq = smoothstep(W.the0 - 0.1, W.liquid + 0.3, t);
        beach(f, t, liq);
        f.world.ripple({ pos: QS, k: liq, t });
        inSand(f, t, { face: 'shock', arms: 'up', look: 0.1, shake: 2 * liq });
      },
    },
    // ------------------------------------------------ then he stops: floating; surely he can climb out and go home
    {
      id: 'he stops; floating; surely he can go home',
      a: W.then0 - 0.06, b: W.he1 - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: keyPath([
        K(W.then0 - 0.06, QS.clone().add(V(1.1, 0.9, 3.4)), QS.clone().add(V(0, 0.35, 0)), 48),
        K(W.hes + 0.3, QS.clone().add(V(-0.6, 1.0, 3.2)), QS.clone().add(V(0, 0.4, 0)), 46),
        K(W.he1 - 0.06, QS.clone().add(V(-1.8, 1.3, 3.4)), QS.clone().add(V(0, 0.5, 0)), 46),
      ]),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.4, t });
        inSand(f, t, { face: t < W.hes ? 'worried' : t < W.surely ? 'laugh' : 'smug', arms: t < W.surely ? 'up' : 'point', look: -0.4 });
      },
    },
    // ------------------------------------------------ he pulls as hard as he can; nothing moves
    {
      id: 'pulls hard',
      a: W.he1 - 0.06, b: W.nothing - 0.06, look: BEACH_L,
      hand: 1.0,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.he1, W.nothing, V(1.4, 0.8, 3.0), V(1.0, 0.75, 2.6), easeInOutSine)), tgt: QS.clone().add(V(0, 0.45, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t);
        inSand(f, t, { face: 'angry', arms: 'up', look: 0, shake: 4, lean: 0.12 * Math.sin(t * 6) });
      },
    },
    {
      id: 'nothing moves (short)',
      a: W.nothing - 0.06, b: W.when - 0.06, look: BEACH_L,
      hand: 0.4,
      cam: (t) => ({ pos: QS.clone().add(V(-0.5, 0.55, 1.9)), tgt: QS.clone().add(V(0, 0.35, 0)), fov: 44 }),
      act: (t, f) => {
        beach(f, t);
        inSand(f, t, { face: 'worried', arms: 'down', look: 0.6 });
      },
    },
    // ------------------------------------------------ the cutaway: the water squeezes out and the grains pack tight
    {
      id: 'cutaway: the grains pack',
      a: W.when - 0.06, b: W.pulling - 0.06, look: CUT_L,
      hand: 0.5,
      cam: (t) => ({ pos: CUT.clone().add(move(t, W.when, W.pulling, V(0.4, -0.8, 7.4), V(0.1, -1.0, 6.4), easeInOutSine)), tgt: CUT.clone().add(V(0, -1.1, 0)), fov: 44 }),
      act: (t, f) => {
        f.world.cut({ pack: smoothstep(W.struggles, W.pack + 0.4, t), water: smoothstep(W.squeezes - 0.1, W.grains + 0.4, t), t });
        f.world.label({ text: 'PACKED TIGHT', pos: CUT.clone().add(V(0, 0.55, 0.6)), k: LBL(t, W.pack), size: 0.2, dim: 0.75 });
      },
    },
    // ------------------------------------------------ the force to lift a car
    {
      id: 'the force to lift a car',
      a: W.pulling - 0.06, b: W.then1 - 0.06, look: BEACH_L,
      hand: 0.8,
      cam: (t) => ({ pos: CAR_FRONT.clone().add(rotY(move(t, W.pulling, W.then1, V(2.6, 1.3, 3.4), V(2.2, 1.2, 2.8), easeInOutSine), CAR_YAW)), tgt: CAR_FRONT.clone().add(V(0, 0.9, 0)), fov: 50 }),
      act: (t, f) => {
        beach(f, t);
        otto(f, CAR_FRONT.clone().add(rotY(V(0.1, 0, 0.35), CAR_YAW)), { face: 'angry', arms: 'grope', phase: t, look: -0.5, shake: 4, lean: 0.15 }, { blob: true } as { roll?: number });
        f.world.label({ text: 'FORCE TO LIFT A CAR', pos: CAR_FRONT.clone().add(V(0, 2.25, 0)), k: LBL(t, W.force), size: 0.12 });
      },
    },
    // ------------------------------------------------ the tide comes in: the real danger, stuck while the water rises
    {
      id: 'the tide comes in',
      a: W.then1 - 0.06, b: W.mabel - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: keyPath([
        K(W.then1 - 0.06, QS.clone().add(V(0.8, 2.2, 4.5)), QS.clone().add(V(0, -1, -12)), 52),
        K(W.tide + 0.8, QS.clone().add(V(-1.5, 2.6, 5.5)), QS.clone().add(V(0, -1, -16)), 54),
        K(W.danger, QS.clone().add(V(-3.0, 0.7, -1.5)), QS.clone().add(V(0, 0.5, 0)), 50),
        K(W.mabel - 0.06, QS.clone().add(V(-3.2, 0.6, -2.6)), QS.clone().add(V(0, 0.55, 0)), 48),
      ]),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.3, t });
        inSand(f, t, { face: 'worried', arms: t < W.danger ? 'down' : 'up', look: -0.6 });
        f.world.label({ text: 'THE REAL DANGER', pos: QS.clone().add(V(0.3, 1.3, 0.4)), k: LBL(t, W.danger), size: 0.13 });
      },
    },
    // ------------------------------------------------ Mabel shouts from the dunes: wiggle your legs slowly
    {
      id: 'Mabel on the dunes',
      a: W.mabel - 0.06, b: W.wiggle - 0.06, look: BEACH_L,
      hand: 0.7,
      cam: (t) => ({ pos: MABEL.clone().add(move(t, W.mabel, W.wiggle, V(1.8, 1.3, -3.8), V(1.5, 1.3, -3.2), easeInOutSine)), tgt: MABEL.clone().add(V(0, 1.0, 0)), fov: 48 }),
      act: (t, f) => {
        beach(f, t);
        f.put('mabel', MABEL, { face: 'worried', arms: 'raise', look: 0.5, talk: 2 + Math.round(1.5 + 1.5 * Math.sin(t * 13)) }, false);
      },
    },
    {
      id: 'wiggle (short)',
      a: W.wiggle - 0.06, b: W.slowly0 - 0.1, look: BEACH_L,
      hand: 0.8,
      cam: (t) => ({ pos: MABEL.clone().add(V(0.6, 1.2, -2.0)), tgt: MABEL.clone().add(V(0, 1.15, 0)), fov: 44 }),
      act: (t, f) => {
        beach(f, t);
        f.put('mabel', MABEL, { face: 'determined', arms: 'wiggle', phase: t, look: 0.3, talk: 2 + Math.round(1.5 + 1.5 * Math.sin(t * 13)) }, false);
      },
    },
    {
      id: 'lean back, spread your arms',
      a: W.slowly0 - 0.1, b: W.otto1 - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.slowly0, W.otto1, V(1.4, 1.2, 3.6), V(1.0, 1.1, 3.1), easeInOutSine)), tgt: QS.clone().add(V(0, 0.5, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t);
        inSand(f, t, { face: 'worried', arms: t < W.spread ? 'down' : 'up', look: -0.7, lean: -0.15 * smoothstep(W.lean0, W.lean0 + 0.5, t) });
      },
    },
    {
      id: 'Otto wiggles (short)',
      a: W.otto1 - 0.06, b: W.water1 - 0.12, look: BEACH_L,
      hand: 0.8,
      cam: (t) => ({ pos: QS.clone().add(V(-1.0, 0.7, 2.4)), tgt: QS.clone().add(V(0, 0.4, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 1, t: t * 2 });
        inSand(f, t, { face: 'determined', arms: 'up', look: 0, shake: 3, lean: -0.15 });
      },
    },
    // ------------------------------------------------ the cutaway again: water seeps back down, the sand loosens
    {
      id: 'cutaway: the sand loosens',
      a: W.water1 - 0.12, b: W.he2 - 0.06, look: CUT_L,
      hand: 0.5,
      cam: (t) => ({ pos: CUT.clone().add(move(t, W.water1, W.he2, V(-0.3, -1.4, 6.6), V(-0.1, -1.2, 7.4), easeInOutSine)), tgt: CUT.clone().add(V(0, -1.2, 0)), fov: 44 }),
      act: (t, f) => {
        const k = smoothstep(W.seeps - 0.2, W.loosens + 0.3, t);
        f.world.cut({ pack: 1 - k, water: lerp(1, -1, smoothstep(W.water1, W.seeps + 1.4, t)), t });
      },
    },
    // ------------------------------------------------ he lies back, floats, paddles to firm ground as the waves reach him
    {
      id: 'lies back; paddles to firm ground',
      a: W.he2 - 0.06, b: W.so1 - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => {
        const p = t < W.paddles - 0.3 ? sunk(depth(t)) : paddle(t);
        return { pos: p.clone().setY(QS.y).add(V(lerp(0.4, 1.0, remap(t, W.he2, W.so1)), 2.1, 4.2)), tgt: p.clone().setY(QS.y).add(V(-0.5, 0.3, 0)), fov: 50 };
      },
      act: (t, f) => {
        beach(f, t);
        const back = smoothstep(W.lies - 0.1, W.floats, t);
        const p = t < W.paddles - 0.3 ? sunk(depth(t)) : paddle(t);
        f.world.ripple({ pos: p.clone().setY(QS.y), k: t < W.ground ? 0.6 : 0, t });
        otto(f, p.clone().add(V(0, 0.35 * back, 0)), { face: t < W.ground ? 'determined' : 'laugh', arms: t > W.paddles - 0.3 && t < W.ground ? 'swim' : 'up', phase: t * 0.8, look: 0.3 }, { roll: 1.2 * back, pivot: 0.9 * back });
      },
    },
    // ------------------------------------------------ so what happens if you fall into quicksand?
    {
      id: 'so: the beach',
      a: W.so1 - 0.06, b: W.you2 - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.so1, W.you2, V(9, 4.0, 13), V(7.5, 3.4, 11), easeInOutSine)), tgt: QS.clone().add(V(0, 0, -2)), fov: 50 }),
      act: (t, f) => {
        beach(f, t);
        otto(f, FIRM, { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, { roll: 1.2, pivot: 0.9 });
      },
    },
    {
      id: "you won't sink (short)",
      a: W.you2 - 0.06, b: W.youll - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: FIRM.clone().add(V(-0.5, 1.3, 2.6)), tgt: FIRM.clone().add(V(-0.6, 0.3, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t);
        otto(f, FIRM, { face: 'laugh', arms: 'up', look: 0.3 }, { roll: 1.2, pivot: 0.9 });
      },
    },
    {
      id: "you'll just get stuck",
      a: W.youll - 0.06, b: W.move - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.youll, W.move, V(-1.2, 1.0, 3.0), V(-0.9, 0.95, 2.6), easeInOutSine)), tgt: QS.clone().add(V(0, 0.45, 0)), fov: 46 }),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.4, t });
        otto(f, sunk(WAIST), { face: 'smirk', arms: 'shrug', look: 0.2 });
      },
    },
    {
      id: 'move slowly and lean back',
      a: W.move - 0.06, b: W.end, look: BEACH_L,
      hand: 0.5,
      cam: (t) => ({ pos: QS.clone().add(move(t, W.move, W.end, V(1.2, 2.2, 3.8), V(0.9, 2.6, 3.4), easeInOutSine)), tgt: QS.clone().add(V(-0.6, 0.25, 0)), fov: 50 }),
      act: (t, f) => {
        beach(f, t);
        f.world.ripple({ pos: QS, k: 0.4, t: t * 0.5 });
        const back = smoothstep(W.lean1 - 0.6, W.lean1 + 0.3, t);
        otto(f, sunk(lerp(WAIST, 0.45, back)).add(V(0, 0.35 * back, 0)), { face: 'smug', arms: 'up', look: 0.2 }, { roll: 1.2 * back, pivot: 0.9 * back });
      },
    },
  ];
  // Mabel's wide joins her close-up as one push-in? (kept as a cut: the close-up is one of the short shots)
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`quicksand: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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

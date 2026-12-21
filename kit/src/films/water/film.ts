// "What Happens If You Drink Too Much Water?": Otto runs his first marathon on a hot day and gulps two cups at every
// station; his kidneys can't keep up, the salt in his blood thins, his cells swell, and his brain swells inside his
// skull. Mabel at the medical tent gives him salt instead of water (an original story and cast: PILES.md), in the
// Ricks Clips format (STYLE.md). The machinery is the quicksand film's: Shot, join(), the camera helpers, the motion
// blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CELLS, FIN_X, HEAD, KIDNEY, LANE, MILE_X, PINS, STATION, TENT, World } from './world';
import { BODY_L, EnvKind, Look, PARK_L, skyLight, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`water: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`water: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  water0: at('water'),
  brain0: at('brain'),
  swell0: at('swell'),
  see: at('See'),
  kidneys0: at('kidneys'),
  liter: at('liter'),
  hour: at('hour'),
  drink0: at('Drink'),
  faster: at('faster'),
  extra: at('extra'),
  blood0: at('blood'),
  otto0: at('Otto'),
  marathon0: at('marathon'),
  its0: at("It's"),
  hot: at('hot'),
  safe: at('safe'),
  at0: at('At'),
  station: at('station'),
  grabs: at('grabs'),
  cups: at('cups'),
  gulps: at('gulps'),
  surely: at('Surely'),
  help: at('help'),
  but: at('But'),
  thins: at('thins'),
  salt0: at('salt'),
  now: at('Now'),
  cells0: at('cells'),
  water5: at('water', 5),
  rushes: at('rushes'),
  swell1: at('swell', 1),
  balloons: at('balloons'),
  most: at('Most'),
  stretch: at('stretch'),
  his: at('His'),
  doesnt0: at("doesn't"),
  locked: at('locked'),
  skull: at('skull'),
  by: at('By'),
  mile: at('mile'),
  pounding: at('pounding'),
  headache: at('headache'),
  he: at('He'),
  sick: at('sick'),
  confused: at('confused'),
  starts: at('starts'),
  wrong: at('wrong'),
  mabel: at('Mabel'),
  spots: at('spots'),
  tent: at('tent'),
  she0: at('She'),
  more2: at('more', 2),
  she1: at('She', 1),
  sits: at('sits'),
  medics: at('medics'),
  salt1: at('salt', 1),
  drip: at('drip'),
  slowly: at('Slowly'),
  kidneys1: at('kidneys', 1),
  and6: at('and', 6),
  shrink: at('shrink'),
  back: at('back'),
  normal: at('normal'),
  in0: at('In'),
  study: at('study'),
  about1: at('about', 1),
  eight: at('eight'),
  watery1: at('watery', 1),
  so: at('So'),
  your3: at('Your'),
  swell2: at('swell', 2),
  drink2: at('Drink', 1),
  thirsty: at('thirsty'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.3, b = 0.5) => smoothstep(w - a, w + b, t); // labels grow in over 0.8 s (a pop reads as a cut)
/** the run to the station: he slows and stops at the table by "grabs" */
const STOP = W.grabs - 0.2;
const runIn = (t: number) => {
  const x = STATION.x - 0.6 - 3.0 * Math.max(0, STOP - t) - 0.4 * (1 - smoothstep(STOP - 0.6, STOP, t)) * clamp01((t - (STOP - 0.6)) / 0.6);
  const z = lerp(LANE, STATION.z - 0.95, smoothstep(W.at0, STOP, t));
  return V(x, 0, z);
};
const AT_TABLE = V(STATION.x - 0.6, 0, STATION.z - 0.95);
/** Mabel in front of the medical tent; the cot inside (Otto lies on it) */
const MABEL_P = TENT.clone().add(V(1.2, 0, 3.4));
const COT = TENT.clone().add(V(-0.6, 0.62, -1.2));
const lying = (f: Film, pose: Pose) => f.put('otto', COT.clone().add(V(0.15, 0.12, 0)), pose, false, { roll: 1.45, pivot: 0.85, blob: false });

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const park = (f: Film, t: number) => f.world.park(t);
  const run = (t: number, t0: number) => (t - t0) * 2.3; // a run: 2.3 strides a second
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto at the station gulping cup after cup
    {
      id: 'hook: gulping',
      a: 0, b: W.water0 - 0.12, look: PARK_L,
      hand: 0.8,
      cam: (t) => ({ pos: AT_TABLE.clone().add(move(t, 0, 1.0, V(-0.9, 1.75, -2.4), V(-0.7, 1.7, -2.0), easeOutCubic)), tgt: AT_TABLE.clone().add(V(0, 1.45, 0)), fov: 46 }),
      act: (t, f) => {
        park(f, t);
        f.put('otto', AT_TABLE, { face: 'smug', arms: 'drink', look: 0.2, tilt: -0.15, emanata: 0.3 }, false);
      },
    },
    // ------------------------------------------------ the brain can swell (a first look inside the head)
    {
      id: 'brain can swell',
      a: W.water0 - 0.12, b: W.see - 0.06, look: BODY_L,
      hand: 0.5,
      cam: (t) => ({ pos: HEAD.clone().add(move(t, W.water0, W.see, V(0.6, 0.4, 11.0), V(0.2, 0.2, 9.4), easeInOutSine)), tgt: HEAD.clone().add(V(0, -0.2, 0)), fov: 44 }),
      act: (t, f) => {
        f.world.brain({ swell: 0.55 * smoothstep(W.brain0, W.swell0 + 0.4, t), t });
      },
    },
    // ------------------------------------------------ the kidneys: about a liter an hour; faster, and the rest stays in the blood
    {
      id: 'kidney: a liter an hour',
      a: W.see - 0.06, b: W.otto0 - 0.06, look: BODY_L,
      hand: 0.5,
      cam: keyPath([
        K(W.see - 0.06, KIDNEY.clone().add(V(0.4, 1.6, 13.0)), KIDNEY.clone().add(V(0.6, 0.8, 0)), 46),
        K(W.hour, KIDNEY.clone().add(V(0.6, 1.2, 11.6)), KIDNEY.clone().add(V(0.8, 0.6, 0)), 46),
        K(W.extra, KIDNEY.clone().add(V(1.4, 1.2, 12.2)), KIDNEY.clone().add(V(1.2, 0.3, 0)), 48),
        K(W.otto0 - 0.06, KIDNEY.clone().add(V(1.6, 0.8, 11.0)), KIDNEY.clone().add(V(1.3, 0.1, 0)), 46),
      ]),
      act: (t, f) => {
        const flow = 0.4 + 0.6 * smoothstep(W.see, W.kidneys0 + 0.4, t) + smoothstep(W.drink0, W.faster + 0.5, t);
        f.world.kidney({ flow, extra: smoothstep(W.extra - 0.2, W.blood0 + 0.6, t), t });
        f.world.label({ text: 'ABOUT 1 LITER AN HOUR', pos: KIDNEY.clone().add(V(0.7, 2.6, 1.2)), k: LBL(t, W.liter) * (1 - smoothstep(W.drink0, W.drink0 + 0.3, t)), size: 0.27, dim: 0.75 });
      },
    },
    // ------------------------------------------------ Otto's first marathon; a hot day; he plays it safe; to the station
    {
      id: 'the run to the station',
      a: W.otto0 - 0.06, b: W.gulps - 0.06, look: PARK_L,
      hand: 0.7,
      cam: (t) => {
        const o = runIn(t);
        const k1 = smoothstep(W.its0 - 0.3, W.hot + 0.3, t) * (1 - smoothstep(W.safe - 0.3, W.safe + 0.2, t));
        const k2 = smoothstep(W.safe - 0.2, W.grabs + 0.2, t); // round 1: a slow swing (a fast one counted as two cuts)
        const side = V(2.4, 1.3, -3.0).lerp(V(3.0, 0.6, -1.6), k1); // from the -z side, so the swing to the station never passes behind the table
        const pos = o.clone().add(side).lerp(AT_TABLE.clone().add(V(-2.6, 1.5, -2.6)), k2);
        const tgt = o.clone().add(V(0.3 * k2, 1.1 + 0.5 * k1, 0.2 * k2)); // always on Otto (round 1: mid-swing frames lost him)
        return { pos, tgt, fov: 48 };
      },
      act: (t, f) => {
        park(f, t);
        const o = runIn(t);
        const running = t < STOP;
        const face = t < W.its0 ? 'determined' : t < W.safe ? 'worried' : 'smug';
        const arms = !running ? 'cups' : t > W.safe - 0.1 && t < W.at0 ? 'point' : 'down';
        f.put('otto', o, { face, arms, phase: t, look: 0.3, walk: running ? run(t, W.otto0) : undefined, emanata: t > W.hot && t < W.safe ? 0.6 : 0 }, false);
      },
    },
    {
      id: 'gulps them down (short)',
      a: W.gulps - 0.06, b: W.surely - 0.12, look: PARK_L,
      hand: 0.9,
      cam: (t) => ({ pos: AT_TABLE.clone().add(V(0.5, 1.6, -1.4)), tgt: AT_TABLE.clone().add(V(0, 1.55, 0)), fov: 40 }),
      act: (t, f) => {
        park(f, t);
        f.put('otto', AT_TABLE, { face: 'smug', arms: 'drink', look: 0, tilt: -0.25, shake: 2 }, false);
      },
    },
    // ------------------------------------------------ surely more water can only help
    {
      id: 'surely it helps',
      a: W.surely - 0.12, b: W.but - 0.06, look: PARK_L,
      hand: 0.7,
      cam: (t) => {
        const x = 1.5 + 3.0 * (t - W.surely);
        return { pos: V(x + 2.2, 1.3, LANE - 3.2), tgt: V(x, 1.15, LANE), fov: 48 }; // from the -z side: the station table bloomed white in the corner
      },
      act: (t, f) => {
        park(f, t);
        const x = 1.5 + 3.0 * (t - W.surely);
        f.put('otto', V(x, 0, LANE), { face: 'smug', arms: 'point', look: 0.4, walk: run(t, W.surely) }, false, { sx: 1.04 });
      },
    },
    // ------------------------------------------------ the cells: the salt thins, water rushes in, they swell like balloons
    {
      id: 'cells: salt thins, cells swell',
      a: W.but - 0.06, b: W.most - 0.06, look: BODY_L,
      hand: 0.5,
      cam: keyPath([
        K(W.but - 0.06, CELLS.clone().add(V(0.2, 0.4, 9.6)), CELLS.clone().add(V(0, 0, 0)), 46),
        K(W.now, CELLS.clone().add(V(-0.4, 0.2, 8.4)), CELLS.clone().add(V(0, -0.1, 0)), 46),
        K(W.rushes, CELLS.clone().add(V(-1.2, 0.0, 6.2)), CELLS.clone().add(V(-0.6, -0.3, 0)), 46),
        K(W.most - 0.06, CELLS.clone().add(V(-0.4, 0.3, 8.6)), CELLS.clone().add(V(0, 0, 0)), 48),
      ]),
      act: (t, f) => {
        const thin = smoothstep(W.thins - 0.2, W.salt0 + 0.8, t);
        const rush = smoothstep(W.water5 - 0.1, W.rushes + 1.3, t);
        const swell = smoothstep(W.rushes + 0.2, W.balloons + 0.5, t);
        f.world.cells({ thin, rush, swell, t });
        f.world.label({ text: 'LESS SALT', pos: CELLS.clone().add(V(0, 2.3, 1.4)), k: LBL(t, W.salt0) * (1 - smoothstep(W.now + 0.4, W.now + 0.7, t)), size: 0.24, dim: 0.75 });
        f.world.label({ text: 'CELLS SWELL', pos: CELLS.clone().add(V(-0.4, 1.5, 1.6)), k: LBL(t, W.swell1) * (1 - smoothstep(W.most - 0.5, W.most - 0.2, t)), size: 0.3, dim: 0.75 });
      },
    },
    // ------------------------------------------------ most of his body has room to stretch (Otto runs on, puffy)
    {
      id: 'room to stretch',
      a: W.most - 0.06, b: W.his - 0.06, look: PARK_L,
      hand: 0.7,
      cam: (t) => {
        const x = 20 + 2.6 * (t - W.most);
        return { pos: V(x + 1.6, 1.2, LANE - 3.0), tgt: V(x, 1.1, LANE), fov: 48 };
      },
      act: (t, f) => {
        park(f, t);
        const x = 20 + 2.6 * (t - W.most);
        const puff = smoothstep(W.most, W.stretch + 0.3, t);
        f.put('otto', V(x, 0, LANE), { face: 'worried', arms: 'belly', look: -0.3, walk: run(t, W.most) * 0.9 }, false, { sx: 1 + 0.12 * puff, sy: 1 + 0.03 * puff });
      },
    },
    // ------------------------------------------------ his brain doesn't: locked in a hard skull
    {
      id: "his brain doesn't (short)",
      a: W.his - 0.06, b: W.doesnt0 + 0.26, look: BODY_L,
      hand: 0.6,
      cam: (t) => ({ pos: HEAD.clone().add(V(0.3, 0.2, 7.8)), tgt: HEAD.clone().add(V(0, -0.1, 0)), fov: 44 }),
      act: (t, f) => {
        f.world.brain({ swell: lerp(0.55, 0.75, smoothstep(W.his, W.doesnt0 + 0.3, t)), t });
      },
    },
    {
      id: 'a hard skull',
      a: W.doesnt0 + 0.26, b: W.by - 0.06, look: BODY_L,
      hand: 0.5,
      cam: (t) => ({ pos: HEAD.clone().add(move(t, W.doesnt0, W.by, V(-2.8, 1.2, 10.4), V(-2.0, 0.8, 9.2), easeInOutSine)), tgt: HEAD.clone().add(V(0, -0.2, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.brain({ swell: lerp(0.75, 1, smoothstep(W.locked, W.skull + 0.3, t)), t });
        f.world.label({ text: 'HARD SKULL', pos: HEAD.clone().add(V(0, 2.75, 1.4)), k: LBL(t, W.skull), size: 0.28, dim: 0.75 });
      },
    },
    // ------------------------------------------------ mile twenty: a pounding headache
    {
      id: 'mile twenty: headache',
      a: W.by - 0.06, b: W.he - 0.06, look: PARK_L,
      hand: 0.8,
      cam: (t) => ({ pos: V(MILE_X + lerp(6.5, 5.0, remap(t, W.by, W.he)), 1.5, LANE + 2.2), tgt: V(MILE_X - 2, lerp(2.4, 1.4, smoothstep(W.by, W.by + 1.2, t)), LANE), fov: 50 }),
      act: (t, f) => {
        park(f, t);
        const x = MILE_X - 4.6 + 2.0 * (t - W.by);
        const ache = smoothstep(W.pounding - 0.2, W.headache, t);
        f.put('otto', V(x, 0, LANE), { face: ache > 0.5 ? 'worried' : 'determined', arms: ache > 0.5 ? 'ears' : 'down', look: 0, walk: run(t, W.by) * 0.75, shake: 3 * ache, emanata: ache }, false, { sx: 1.1 });
      },
    },
    {
      id: 'sick and confused (short)',
      a: W.he - 0.06, b: W.confused - 0.09, look: PARK_L,
      hand: 1.0,
      cam: (t) => ({ pos: V(MILE_X + 0.3, 1.6, LANE + 1.9), tgt: V(MILE_X, 1.5, LANE), fov: 42 }),
      act: (t, f) => {
        park(f, t);
        f.put('otto', V(MILE_X, 0, LANE), { face: 'sleepy', arms: 'ears', look: Math.sin(t * 5), lean: 0.12 * Math.sin(t * 3), emanata: 1 }, false, { sx: 1.1 });
      },
    },
    // ------------------------------------------------ he runs the wrong way
    {
      id: 'the wrong way',
      a: W.confused - 0.09, b: W.mabel - 0.06, look: PARK_L,
      hand: 0.7,
      cam: (t) => {
        const x = MILE_X + 1.2 - 2.6 * Math.max(0, t - W.starts);
        return { pos: V(x + 0.4, 1.7, -3.4), tgt: V(x + 0.2, 1.1, LANE + 1), fov: 50 };
      },
      act: (t, f) => {
        park(f, t);
        const back = Math.max(0, t - W.starts);
        const x = MILE_X + 1.2 - 2.6 * back;
        f.put('otto', V(x, 0, LANE), { face: t < W.starts ? 'sleepy' : 'shock', arms: t < W.starts ? 'ears' : 'flail', phase: t, look: -0.5, walk: back > 0 ? back * 2.3 : undefined, emanata: 0.7 }, t > W.starts, { sx: 1.1 });
      },
    },
    // ------------------------------------------------ Mabel spots him from the medical tent
    {
      id: 'Mabel spots him',
      a: W.mabel - 0.06, b: W.she0 - 0.06, look: PARK_L,
      hand: 0.7,
      cam: (t) => ({ pos: MABEL_P.clone().add(move(t, W.mabel, W.she0, V(1.6, 1.3, 2.6), V(2.6, 1.9, 5.2), easeInOutSine)), tgt: MABEL_P.clone().add(V(-0.4, 1.3, -1.2)), fov: 48 }),
      act: (t, f) => {
        park(f, t);
        f.put('mabel', MABEL_P, { face: t < W.spots + 0.3 ? 'shock' : 'determined', arms: t < W.spots ? 'down' : 'point', look: 0.6 }, false);
      },
    },
    {
      id: 'no more water (short)',
      a: W.she0 - 0.06, b: W.more2 - 0.1, look: PARK_L,
      hand: 0.8,
      cam: (t) => ({ pos: MABEL_P.clone().add(V(0.4, 1.35, 1.7)), tgt: MABEL_P.clone().add(V(0, 1.2, 0)), fov: 44 }),
      act: (t, f) => {
        park(f, t);
        f.put('mabel', MABEL_P, { face: 'determined', arms: 'cross', look: 0.3 * Math.sin(t * 9), talk: 2 + Math.round(1.5 + 1.5 * Math.sin(t * 13)) }, false);
      },
    },
    // ------------------------------------------------ she sits him down; the medics give him salt through a drip
    {
      id: 'in the tent: lying down',
      a: W.more2 - 0.1, b: W.medics - 0.06, look: PARK_L,
      hand: 0.6,
      cam: (t) => ({ pos: TENT.clone().add(move(t, W.more2, W.medics, V(-0.1, 2.0, 5.0), V(-0.3, 1.8, 4.3), easeInOutSine)), tgt: TENT.clone().add(V(0.0, 0.9, -1.0)), fov: 50 }),
      act: (t, f) => {
        park(f, t);
        lying(f, { face: 'sleepy', arms: 'belly', look: 0.3 });
        f.put('mabel', TENT.clone().add(V(0.6, 0, -0.1)), { face: 'worried', arms: t < W.sits + 0.3 ? 'raise' : 'point', look: -0.6, talk: 2 + Math.round(1.5 + 1.5 * Math.sin(t * 13)) }, false);
        f.world.drip(1, t);
      },
    },
    {
      id: 'the drip',
      a: W.medics - 0.06, b: W.slowly - 0.06, look: PARK_L,
      hand: 0.4,
      cam: (t) => ({ pos: TENT.clone().add(move(t, W.medics, W.slowly, V(1.4, 1.65, 0.3), V(-1.0, 1.55, 1.2), easeInOutSine)), tgt: TENT.clone().add(V(0.9, 1.5, -1.46)).lerp(TENT.clone().add(V(-1.35, 0.95, -1.2)), smoothstep(W.drip - 0.2, W.slowly, t)), fov: 40 }),
      act: (t, f) => {
        park(f, t);
        lying(f, { face: 'sleepy', arms: 'belly', look: 0.3 });
        f.world.drip(1, t);
      },
    },
    // ------------------------------------------------ the kidneys catch up; the cells shrink back (a flight from one to the other)
    {
      id: 'kidneys catch up',
      // round 2: the kidney holds through "and his cells shrink"; the cells get a snap under 1 s
      a: W.slowly - 0.06, b: W.back - 0.08, look: BODY_L,
      hand: 0.5,
      cam: keyPath([
        K(W.slowly - 0.06, KIDNEY.clone().add(V(1.2, 1.0, 11.2)), KIDNEY.clone().add(V(1.2, 0.3, 0)), 48),
        K(W.back - 0.08, KIDNEY.clone().add(V(1.7, 0.75, 10.0)), KIDNEY.clone().add(V(1.4, 0.2, 0)), 48),
      ]),
      act: (t, f) => {
        f.world.kidney({ flow: 1, extra: lerp(0.8, 0.1, smoothstep(W.slowly, W.back - 0.1, t)), t });
      },
    },
    // round 1: the flight from the kidney to the cells counted as two cuts; a plain cut now
    {
      id: 'cells shrink back',
      a: W.back - 0.08, b: W.in0 - 0.2, look: BODY_L,
      hand: 0.5,
      cam: (t) => ({ pos: CELLS.clone().add(move(t, W.back - 0.08, W.in0 - 0.2, V(-0.8, 0.4, 8.0), V(-0.2, 0.3, 9.4), easeOutCubic)), tgt: CELLS.clone().add(V(-0.3, 0, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.cells({ thin: 0.3, rush: 0, swell: 1 - smoothstep(W.back - 0.1, W.normal + 0.15, t), t });
      },
    },
    // ------------------------------------------------ one in eight runners: the pins at the finish
    {
      id: 'one in eight runners',
      a: W.in0 - 0.2, b: W.so - 0.06, look: PARK_L,
      hand: 0.6,
      cam: keyPath([
        K(W.in0 - 0.2, V(FIN_X - 22, 2.0, LANE + 1.8), V(FIN_X, 3.0, 0), 50),
        K(W.about1, V(PINS.x + 0.3, 3.0, PINS.z + 8.4), PINS.clone().add(V(0, 0.9, -0.45)), 44),
        K(W.so - 0.06, V(PINS.x + 0.2, 2.7, PINS.z + 7.4), PINS.clone().add(V(0, 0.9, -0.45)), 44),
      ]),
      act: (t, f) => {
        park(f, t);
        f.world.pins({ k: smoothstep(W.about1 - 0.3, W.about1 + 0.6, t), blue: smoothstep(W.eight, W.eight + 0.6, t), t });
        f.world.label({ text: '1 IN 8 RUNNERS', pos: PINS.clone().add(V(0, 2.2, -0.45)), k: LBL(t, W.eight), size: 0.22, dim: 0.8 });
      },
    },
    // ------------------------------------------------ so: he's fine now, on the cot
    {
      id: 'so: safe on the cot',
      a: W.so - 0.06, b: W.your3 - 0.06, look: PARK_L,
      hand: 0.6,
      cam: (t) => ({ pos: TENT.clone().add(move(t, W.so, W.your3, V(-0.2, 2.1, 5.4), V(-0.3, 1.9, 4.6), easeInOutSine)), tgt: TENT.clone().add(V(0.0, 1.0, -0.9)), fov: 50 }),
      act: (t, f) => {
        park(f, t);
        lying(f, { face: 'laugh', arms: 'wave', phase: t, look: 0.4 });
        f.put('mabel', TENT.clone().add(V(0.6, 0, -0.1)), { face: 'laugh', arms: 'point', look: -0.6 }, false);
        f.world.drip(1, t);
      },
    },
    // ------------------------------------------------ drink when you're thirsty: one cup, calmly
    {
      id: 'drink when thirsty',
      a: W.your3 - 0.06, b: W.end, look: PARK_L,
      hand: 0.5,
      cam: (t) => ({ pos: AT_TABLE.clone().add(move(t, W.your3, W.end, V(-2.2, 1.6, -2.6), V(-1.6, 1.55, -2.1), easeInOutSine)), tgt: AT_TABLE.clone().add(V(0.4, 1.2, 0.3)), fov: 48 }),
      act: (t, f) => {
        park(f, t);
        const sip = smoothstep(W.drink2 - 0.2, W.drink2 + 0.3, t);
        f.put('otto', AT_TABLE, { face: sip > 0.5 ? 'laugh' : 'smug', arms: sip > 0.5 ? 'drink' : 'point', look: 0.2, tilt: -0.1 * sip }, false);
        f.put('mabel', AT_TABLE.clone().add(V(1.3, 0, 0.2)), { face: 'laugh', arms: 'point', look: -0.6 }, false);
      },
    },
  ];
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`water: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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

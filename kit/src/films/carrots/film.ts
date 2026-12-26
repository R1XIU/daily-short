// "What happens if you eat too many carrots?": Otto eats ten a day to see in the dark, turns orange, and still walks into
// the clock; the pigment, the flamingos, the tank in the eye, the radar behind the old story, and a rabbit who gets the
// last carrots (an original story and cast: films/18-carrots/PILES.md), in the Ricks Clips format (STYLE.md). The
// machinery is the gum film's: Shot, join(), the camera helpers, the motion blur, the ink pass and the grade. Every time
// comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BATH, BODY, buildWorld, CLOCK, EYE, GARDEN, HALLW, KITCH, LAG, MARKET, PLANE, PRESS, SKIN_Y, SKYP, VES, World } from './world';
import { BATH_L, BODY_L, EnvKind, EYE_L, GARDEN_D, GARDEN_E, GARDEN_N, HALL_L, KITCH_L, LAG_L, Look, MARKET_D, MARKET_N, PLANE_L, PRESS_L, SKY_L, skyLight, SOIL_L, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`carrots: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`carrots: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  if0: at('If'), eat0: at('eat'), you0: at('you', 1), turn0: at('turn'), orange0: at('orange'),
  see0: at('See'), bump: at('bumping'), night0: at('night'), and0: at('And'), carrots1: at('carrots', 1), dark0: at('dark'),
  so0: at('So'), ten: at('ten'), day: at('day'), weeks: at('weeks'), then0: at('Then'), morning: at('morning'), hands: at('hands'), orange1: at('orange', 1),
  then1: at('Then', 1), nose: at('nose'), then2: at('Then', 2), rest: at('rest'), him: at('him'),
  carrots2: at('Carrots'), pigment: at('pigment'), beta: at('beta-carotene'), your0: at('Your'), turns0: at('turns'), vitamin0: at('vitamin'),
  but0: at('But'), drift: at('drift'), blood: at('blood'), settle: at('settle'), skin: at('skin'),
  flamingos: at('Flamingos'), they: at('They'), gray: at('gray'), food: at('food'), pink: at('pink'),
  but1: at('But', 1), otto1: at('Otto', 1), dark1: at('dark', 1), nope: at('Nope'), your1: at('Your', 1), eyes: at('eyes'), but2: at('But', 2), full: at('full'), nothing: at('nothing'),
  so1: at('So', 1), why: at('why'), in0: at('In'), world: at('World'), suddenly: at('suddenly'), good: at('good'), finding: at('finding'), planes0: at('planes'),
  the0: at('The'), papers: at('newspapers'), carrots3: at('carrots', 2), the1: at('The', 1), secret: at('secret'), radar: at('radar'), hidden: at('hidden'),
  so2: at('So', 2), fix: at('fix'), easy: at('Easy'), put: at('Put'), carrots4: at('carrots', 3), its: at("It's"), color: at('color'), fades: at('fades'),
  so3: at('So', 3), what: at('what'), carrots5: at('carrots', 4), you3: at('You'), orange4: at('orange', 4), and3: at('And', 1), still: at('still'), flash: at('flashlight'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const CUTS = {
  close: W.you0 - 0.13, hall: W.see0 - 0.2, market: W.and0 - L, bath: W.then0 - L, nose: W.then1 - L, rest: W.then2 - L, soil: W.carrots2 - 0.14, body: W.your0 - L,
  lagoon: W.flamingos - L, night: W.but1 - L, nope: W.nope - L, eye: W.your1 - L, sky: W.in0 - L, press: W.the0 - L, radar: W.the1 - L, fix: W.so2 - L, put: W.put - 0.12, fade: W.its - 0.17,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const arc = (a: THREE.Vector3, b: THREE.Vector3, u: number, h: number) => a.clone().lerp(b, u).add(V(0, h * 4 * u * (1 - u), 0));
/** Otto's colour: hands, nose, then the rest, from the chin up (k 0..1) */
const TAN = '#ffb45c';
const orange = (k = 1, tan = TAN): Partial<Pose> => ({ skin: tan, skinK: k, hands: tan, nose: k > 0.6 ? '#ff9438' : TAN });
const NIGHT_TAN = '#ff9a3c'; // under the moon's blue the day's orange reads yellow
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
/** the days racing past the stall: 0 day, 1 night */
const dayNight = (t: number) => 0.5 - 0.5 * Math.cos(smoothstep(W.ten - 0.1, W.then0 + 0.1, t) * Math.PI * 6);
const nightK = (t: number) => smoothstep(W.color - 0.1, W.what + 0.35, t);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const N = CUTS;
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: the colour climbs his face as he eats
    {
      id: 'hook: ten at once', a: 0, b: N.close, look: KITCH_L, hand: 1.1,
      cam: path(KITCH, [[0, [0.35, 1.95, 4.3], [0.0, 1.62, 0.2], 50], [N.close, [0.12, 1.85, 3.6], [0.0, 1.58, 0.2], 50]]),
      act: (t, f) => {
        f.world.kitchen({ t, crunch: 1 });
        f.put('otto', P(KITCH, 0, 0.1, 0.1), { face: 'laugh', arms: 'eat', grip: 'carrot', shake: 3 * Math.sin(t * 40), tilt: 0.06 * Math.sin(t * 16), look: 0.4, ...orange(lerp(0.3, 0.72, remap(t, 0, N.close))) });
        f.world.rabbit({ pos: P(KITCH, 0.62, 1.2, 1.0), mood: 'want', size: 0.52, rz: 0.05 * Math.sin(t * 9) });
      },
    },
    {
      id: 'hook: orange (short)', a: N.close, b: N.hall, look: KITCH_L, hand: 1.0,
      cam: (t) => shake(path(KITCH, [[N.close, [0.1, 1.72, 2.75], [0, 1.5, 0.1], 46], [N.hall, [0.02, 1.66, 2.15], [0, 1.5, 0.1], 46]])(t), t, W.orange0, 0.03, 6),
      act: (t, f) => {
        f.world.kitchen({ t });
        f.put('otto', P(KITCH, 0, 0.1, 0.1), { face: 'shock', arms: 'show', armsFrom: 'eat', armsK: remap(t, N.close, N.close + 0.25), tilt: 0.04 * Math.sin(t * 20), ...orange(lerp(0.72, 1, remap(t, N.close, W.orange0))) });
        f.world.rabbit({ pos: P(KITCH, 0.6, 1.0, 0.95), mood: 'shock', size: 0.34 });
      },
    },
    // ------------------------------------------------ the hall at night: into the clock, and the vase goes
    {
      id: 'hall: bump', a: N.hall, b: N.market, look: HALL_L, hand: 1.0,
      cam: (t) => shake(path(HALLW, [[N.hall, [-1.1, 1.75, 5.2], [-0.7, 1.5, 0], 50], [W.bump, [-0.1, 1.75, 4.9], [0.35, 1.55, 0], 50], [N.market, [-0.25, 1.7, 4.4], [0.1, 1.5, 0], 50]])(t), t, W.bump + 0.05, 0.09, 5),
      act: (t, f) => {
        const h = W.bump + 0.05, k = t - h;
        f.world.hallway({ t, hit: k >= 0 ? k : undefined, vase: remap(t, h + 0.28, h + 0.78), star: { pos: P(HALLW, 0.2, 1.95, 0.35), k: remap(t, h, h + 1.6) } });
        const x = k < 0 ? lerp(-1.25, 0.52, remap(t, N.hall - 0.2, h)) : 0.52 - 0.34 * easeOutCubic(remap(k, 0, 0.3));
        f.put('otto', P(HALLW, x, 0, 0.35), { face: k < 0 ? 'worried' : 'shock', arms: k < 0 ? 'grope' : 'flail', walk: k < 0 ? t * 2.0 : undefined, phase: t * 0.7, turn: 0.35, look: 0.6, lean: k < 0 ? 0.05 : -0.2 * Math.exp(-k * 2.2), squash: k >= 0 && k < 0.14 ? 0.86 : 1 });
        const r = remap(t, h + 0.5, N.market + 0.4);
        f.world.rabbit({ pos: P(HALLW, lerp(-2.4, 1.4, r), 0.06 * Math.abs(Math.sin(t * 14)), 1.0), mood: Math.floor(t * 9) % 2 ? 'runA' : 'runB', size: 0.6 });
      },
    },
    // ------------------------------------------------ the market: what everyone says, then ten a day as the days race past
    {
      id: 'market: everyone says, ten a day', a: N.market, b: N.bath, look: MARKET_D, lookFn: (t) => mixL(MARKET_D, MARKET_N, dayNight(t)), hand: 0.9,
      cam: path(MARKET, [[N.market, [0.7, 2.3, 6.4], [0.1, 2.05, -0.8], 52], [W.dark0, [0.25, 2.0, 5.5], [0.1, 1.9, -0.6], 52], [W.ten, [0.1, 1.95, 4.9], [0.2, 1.8, -0.3], 52], [N.bath, [0.0, 1.95, 4.3], [0.18, 1.8, -0.1], 52]]),
      act: (t, f) => {
        const go = t > W.so0 - 0.06, wk = remap(t, W.so0, N.bath);
        f.world.market({ t, day: wk, tops: go ? 0.15 + 0.85 * wk : 0, night: dayNight(t) });
        f.put('farmer', P(MARKET, -0.15, 0.12, -1.95), { face: go ? 'shock' : 'laugh', arms: go ? 'raise' : 'hips', talk: talk(t, t > W.and0 + 0.6 && !go), look: go ? -0.4 : 0 });
        f.put('mabel', P(MARKET, 1.05, 0, 0.1), { face: go ? 'worried' : 'smug', arms: go ? 'hips' : 'point', grip: 'carrot', talk: talk(t, t > W.and0 && !go), look: -1, turn: -0.3 }, true);
        f.put('otto', P(MARKET, -0.35, 0, 0.35), go ? { face: 'determined', arms: 'eat', grip: 'carrot', shake: 3 * Math.sin(t * 44), tilt: 0.07 * Math.sin(t * 21) } : { face: t > W.carrots1 ? 'laugh' : 'neutral', arms: 'down', look: 0.9, turn: 0.35 });
        f.world.rabbit({ pos: P(MARKET, 0.36, 0, 1.3), mood: go ? 'want' : 'sit', size: 0.62, rz: go ? 0.07 * Math.sin(t * 12) : 0 });
        f.world.label({ text: '10 A DAY', pos: P(MARKET, 0.1, 2.72, 0.45), k: LBL(t, W.ten), size: 0.27 });
      },
    },
    // ------------------------------------------------ the mirror: hands, nose, the rest
    {
      id: 'bath: his hands', a: N.bath, b: N.nose, look: BATH_L, hand: 0.9,
      cam: path(BATH, [[N.bath, [-0.45, 1.75, 4.6], [0.05, 1.55, 0.2], 50], [N.nose, [0.05, 1.7, 3.7], [0.0, 1.52, 0.3], 50]]),
      act: (t, f) => {
        f.world.bath({ t });
        const up = remap(t, W.hands - 0.22, W.hands + 0.12);
        f.put('otto', P(BATH, 0, 0, 0.55), { face: t < W.hands - 0.05 ? 'sleepy' : t < W.orange1 ? 'worried' : 'shock', arms: 'show', armsFrom: 'down', armsK: up, phase: t * 1.2, hands: t > W.hands - 0.2 ? TAN : undefined, look: t > W.hands ? (t < W.orange1 ? -1 : 1) : 0 });
        f.world.rabbit({ pos: P(BATH, 0.92, 0.8, 1.35), mood: 'sit', size: 0.5, rz: 0.04 * Math.sin(t * 5) });
      },
    },
    {
      id: 'bath: his nose (short)', a: N.nose, b: N.rest, look: BATH_L, hand: 0.8,
      cam: path(BATH, [[N.nose, [0.2, 1.56, 2.75], [0.0, 1.42, 0.55], 40], [N.rest, [0.05, 1.5, 2.15], [0.0, 1.41, 0.55], 40]]),
      act: (t, f) => { f.world.bath({ t }); f.put('otto', P(BATH, 0, 0, 0.55), { face: 'worried', arms: 'down', hands: TAN, nose: t > W.nose - 0.12 ? TAN : undefined, tilt: 0.05 * Math.sin(t * 9), squash: 1 + 0.05 * Math.sin(remap(t, W.nose - 0.12, W.nose + 0.2) * Math.PI) }); },
    },
    {
      id: 'bath: the rest of him (short)', a: N.rest, b: N.soil, look: BATH_L, hand: 1.0,
      cam: path(BATH, [[N.rest, [0.1, 1.75, 4.1], [-0.3, 1.55, 0], 50], [N.soil, [0.15, 1.75, 4.5], [-0.32, 1.55, 0], 50]]),
      act: (t, f) => {
        f.world.bath({ t, open: smoothstep(W.rest - 0.1, W.rest + 0.2, t) });
        f.put('otto', P(BATH, 0.12, 0, 0.55), { face: 'shock', arms: 'up', ...orange(smoothstep(N.rest + 0.02, W.him, t)), shake: 3 * Math.sin(t * 50) });
        if (t > W.rest - 0.1) f.put('mabel', P(BATH, -0.86, 0, -1.5), { face: 'shock', arms: 'ears', bob: -6 * Math.abs(Math.sin(t * 12)) });
      },
    },
    // ------------------------------------------------ down into the ground: what's inside a carrot
    {
      id: 'soil: beta-carotene', a: N.soil, b: N.body, look: GARDEN_D, lookFn: (t) => mixL(GARDEN_D, SOIL_L, smoothstep(N.soil + 0.2, W.pigment, t)), hand: 0.8,
      cam: path(GARDEN, [[N.soil, [-0.7, 1.3, 6.4], [-0.3, 0.75, 0.8], 52], [N.soil + 0.5, [-0.6, 1.0, 6.2], [-0.25, 0.45, 0.8], 52], [W.pigment, [0.3, -1.4, 6.0], [0.1, -1.55, 0.9], 52], [N.body, [0.0, -1.55, 4.9], [0.1, -1.55, 0.9], 52]]),
      act: (t, f) => {
        f.world.garden({ t, sun: 0.3, glow: remap(t, W.carrots2, W.pigment) });
        f.put('otto', P(GARDEN, -0.8, 0, 0.55), { face: 'determined', arms: 'lever', phase: 0.2 + 0.2 * Math.sin(t * 9), lean: -0.1 - 0.06 * Math.sin(t * 9), ...orange() });
        f.world.rabbit({ pos: P(GARDEN, -1.5, -2.42, 1.3), mood: 'want', size: 0.72, rz: 0.05 * Math.sin(t * 8) });
        f.world.label({ text: 'BETA-CAROTENE', pos: P(GARDEN, 0.1, -0.42, 2.1), k: LBL(t, W.beta), size: 0.14 });
      },
    },
    // ------------------------------------------------ inside: the works, the blood, the skin, in one flight
    {
      id: 'body: liver, blood, skin', a: N.body, b: N.lagoon, look: BODY_L, hand: 0.8,
      cam: path(BODY, [[N.body, [-0.2, 3.0, 6.0], [0.0, 2.75, -0.8], 50], [W.vitamin0, [0.55, 2.35, 5.4], [0.6, 2.05, -0.6], 50], [W.but0 + 0.15, [1.5, 2.6, 5.6], [1.6, 2.3, -0.4], 50], [W.blood - 0.1, [VES - 0.2, 2.3, 5.2], [VES, 2.2, 0], 50], [W.settle, [VES + 0.8, 3.4, 5.4], [VES + 0.8, 3.5, 0], 50], [W.skin, [VES + 1.3, 5.6, 5.0], [VES + 1.3, 5.75, -0.3], 50], [N.lagoon, [VES + 1.5, 5.8, 4.6], [VES + 1.5, 5.85, -0.3], 50]]),
      act: (t, f) => {
        f.world.body({ t, skin: remap(t, W.settle - 0.1, N.lagoon + 0.1) });
        f.world.label({ text: 'VITAMIN A', pos: P(BODY, 0.85, 3.35, 0.4), k: LBL(t, W.vitamin0) * (1 - remap(t, W.but0 + 0.3, W.but0 + 0.55)), size: 0.26 });
        f.world.label({ text: 'BLOOD', pos: P(BODY, VES + 0.3 + 0.35 * remap(t, W.blood, W.settle), 3.55, 0.9), k: LBL(t, W.blood) * (1 - remap(t, W.settle - 0.12, W.settle + 0.06)), size: 0.27 }, 1);
        if (t > W.skin - 0.2) f.world.label({ text: 'SKIN', pos: P(BODY, VES + 1.45, SKIN_Y + 1.35, 0.6), k: LBL(t, W.skin), size: 0.3 });
      },
    },
    // ------------------------------------------------ the flamingos, and a chick at its lunch
    {
      id: 'lagoon: the same trick', a: N.lagoon, b: N.night, look: LAG_L, hand: 0.8,
      cam: path(LAG, [[N.lagoon, [-0.5, 2.0, 6.3], [0.0, 1.5, -1], 50], [W.they - 0.2, [0.1, 1.8, 5.2], [0.15, 1.35, -0.6], 50], [W.gray + 0.15, [0.45, 1.45, 3.7], [0.5, 1.12, 0.7], 50], [N.night, [0.5, 1.4, 3.35], [0.5, 1.12, 0.7], 50]]),
      act: (t, f) => {
        f.world.lagoon({ t, food: remap(t, W.food - 0.35, W.pink - 0.1), pink: remap(t, W.pink - 0.15, W.pink + 0.35) });
        f.put('otto', P(LAG, -0.12, -0.12, -1.15), { face: 'smug', arms: 'hips', look: Math.sin(t * 2), ...orange() });
        f.world.rabbit({ pos: P(LAG, 0.06, 0.02, 1.05), mood: t < W.pink ? 'sit' : 'shock', size: 0.36 });
        f.world.label({ text: 'GRAY', pos: P(LAG, 0.52, 1.72, 0.9), k: LBL(t, W.gray) * (1 - remap(t, W.pink - 0.25, W.pink - 0.12)), size: 0.17 });
        if (t > W.pink - 0.12) f.world.label({ text: 'PINK', pos: P(LAG, 0.52, 1.86, 0.9), k: LBL(t, W.pink, 0.1), size: 0.2 }, 1);
      },
    },
    // ------------------------------------------------ the hall again: surely now?
    {
      id: 'hall: surely now', a: N.night, b: N.nope, look: HALL_L, hand: 0.9,
      cam: path(HALLW, [[N.night, [-1.5, 1.7, 4.9], [-1.3, 1.5, 0.2], 48], [N.nope, [0.0, 1.65, 3.9], [0.05, 1.5, 0.2], 48]]),
      act: (t, f) => {
        f.world.hallway({ t });
        f.put('otto', P(HALLW, lerp(-1.75, 0.3, remap(t, N.night, N.nope)), 0, 0.35), { face: 'smug', arms: t < W.dark1 ? 'hips' : 'point', walk: t * 1.6, look: 0.8, turn: 0.35, lean: 0.03, ...orange(1, NIGHT_TAN) });
        f.world.rabbit({ pos: P(HALLW, lerp(-2.9, -0.75, remap(t, N.night, N.nope)), 0.05 * Math.abs(Math.sin(t * 9)), 0.75), mood: 'want', size: 0.62 });
      },
    },
    {
      id: 'hall: nope (short)', a: N.nope, b: N.eye, look: HALL_L, hand: 1.0,
      cam: (t) => shake(path(HALLW, [[N.nope, [0.35, 1.75, 3.9], [0.45, 1.7, 0.1], 48], [N.eye, [0.45, 1.75, 3.5], [0.5, 1.7, 0.1], 48]])(t), t, N.nope + 0.02, 0.1, 6),
      act: (t, f) => {
        const k = t - N.nope;
        f.world.hallway({ t, hit: k, star: { pos: P(HALLW, 0.42, 1.95, 0.35), k: 0.1 + remap(k, 0, 1.3) } });
        f.put('otto', P(HALLW, 0.52 - 0.12 * easeOutCubic(remap(k, 0, 0.25)), 0, 0.35), { face: 'shock', arms: 'flail', phase: t * 0.7, turn: 0.35, lean: 0.12 - 0.3 * easeOutCubic(remap(k, 0, 0.3)), squash: k < 0.1 ? 0.84 : 1, ...orange(1, NIGHT_TAN) });
        f.world.label({ text: 'NOPE', pos: P(HALLW, 0.46, 2.62, 0.7), k: LBL(t, W.nope, 0.06, 0.12), size: 0.3 });
      },
    },
    // ------------------------------------------------ the eye and its tank, and who believes it
    {
      id: 'eye: the tank', a: N.eye, b: N.sky, look: EYE_L, hand: 0.8,
      cam: path(EYE, [[N.eye, [-1.2, 2.6, 5.4], [-0.75, 2.4, -0.9], 52], [W.but2 - 0.3, [0.1, 2.7, 6.0], [0.05, 2.5, -0.7], 52], [W.full, [0.95, 3.2, 4.9], [0.95, 3.05, -0.5], 52], [W.nothing + 0.15, [0.85, 3.1, 5.1], [0.9, 2.95, -0.5], 52], [W.why + 0.25, [-0.7, 1.9, 5.2], [-0.72, 1.75, 0.8], 50], [N.sky, [-0.72, 1.85, 4.7], [-0.75, 1.72, 0.8], 50]]),
      act: (t, f) => {
        f.world.eye({ t, level: lerp(0.12, 1, easeInOutSine(remap(t, W.eyes, W.full))), full: t - W.full, quiet: t > W.so1 + 0.25 });
        const ask = t > W.so1 - 0.1;
        if (t > W.full + 0.3) f.world.rabbit({ pos: P(EYE, 1.02, 3.52, -0.2), mood: 'chew', size: 0.72, rz: 0.05 * Math.sin(t * 11) });
        f.put('otto', P(EYE, -1.28, 0, 1.0), { face: ask ? 'worried' : 'neutral', arms: ask ? 'shrug' : 'down', look: ask ? 0 : 0.8, turn: ask ? 0 : 0.3, ...orange() });
        f.put('mabel', P(EYE, -0.2, 0, 1.1), { face: ask ? 'worried' : 'neutral', arms: ask ? 'shrug' : 'down', look: ask ? 0 : 0.8 });
        f.world.label({ text: 'VITAMIN A', pos: P(EYE, 1.0, 1.62, 0.5), k: LBL(t, W.but2 - 0.3) * (1 - remap(t, W.so1 - 0.36, W.so1 - 0.18)), size: 0.2 });
        f.world.label({ text: 'FULL', pos: P(EYE, 1.0, 2.55, 0.5), k: LBL(t, W.full) * (1 - remap(t, W.so1 - 0.32, W.so1 - 0.14)), size: 0.32 }, 1);
      },
    },
    // ------------------------------------------------ 1940: the pilot, and the shapes in the searchlights
    {
      id: 'sky: the pilots', a: N.sky, b: N.press, look: SKY_L, hand: 1.0,
      cam: path(SKYP, [[N.sky, [4.4, 2.0, 11.5], [0.4, 1.0, 0], 48], [W.suddenly, [1.7, 3.0, 6.6], [0.65, 1.2, 0], 48], [W.good, [2.0, 2.0, 9.0], [0.7, 1.7, -1], 50], [N.press, [-1.5, 2.6, 13.5], [1.2, 3.0, -4], 52]]),
      act: (t, f) => {
        const o = { pos: P(SKYP, lerp(-4.2, 0, easeOutCubic(remap(t, N.sky - 0.4, W.world + 0.8))), 0.14 * Math.sin(t * 2.2), 0), ry: -0.42, rz: 0.05 + 0.05 * Math.sin(t * 1.7), rx: 0.1 * Math.sin(t * 1.3) };
        f.world.sky.set({ t, own: o, foe: { x: lerp(9, 2.4, easeOutCubic(remap(t, W.good - 0.1, W.planes0 + 0.3))), y: 5.6, z: -9, k: t > W.good - 0.1 ? 1 : 0 } });
        const spot = t > W.finding - 0.1;
        f.put('pilot', f.world.sky.on(o, 0.75, -0.62, 0.12), { face: spot ? 'laugh' : 'smug', arms: 'eat', grip: 'carrot', look: 0.8, turn: 0.3, tilt: 0.05 * Math.sin(t * 15) }, false, { roll: o.rz, blob: false });
        f.world.rabbit({ pos: f.world.sky.on(o, -1.75, 0.72, 0.1), mood: 'pilot', size: 0.95, rz: o.rz + 0.05 * Math.sin(t * 13) });
        f.world.label({ text: '1940', pos: P(SKYP, 1.0, 3.1, 0.5), k: LBL(t, W.world) * (1 - remap(t, W.good - 0.3, W.good - 0.05)), size: 0.5 });
      },
    },
    {
      id: 'press: it was the carrots', a: N.press, b: N.radar, look: PRESS_L, hand: 0.9,
      cam: path(PRESS, [[N.press, [0.7, 2.0, 5.6], [0.1, 1.9, 0], 50], [W.carrots3, [0.05, 2.1, 4.3], [0, 2.05, 0.4], 50], [N.radar, [0, 2.1, 4.0], [0, 2.05, 0.4], 50]]),
      act: (t, f) => {
        const k = easeOutCubic(remap(t, W.papers - 0.05, W.papers + 0.45));
        f.world.press({ t, page: { pos: P(PRESS, 0, lerp(1.4, 2.42, k), 0.75), k: 0.13 + 0.74 * k, rz: 0.5 * (1 - k) + 0.03 * Math.sin(t * 4) } });
        f.put('news', P(PRESS, -0.62, 0, 0.5), { face: 'laugh', arms: 'raise', talk: talk(t), look: 0.3 });
        f.put('mabel', P(PRESS, 0.68, 0, 0.45), { face: 'shock', arms: 'down', look: -0.6 }, true);
        f.world.rabbit({ pos: P(PRESS, 0.04, 0.7, 1.3), mood: 'hold', size: 0.6 });
      },
    },
    {
      id: 'plane: the radar', a: N.radar, b: N.fix, look: PLANE_L, hand: 0.9,
      cam: path(PLANE, [[N.radar, [-1.0, 2.0, 5.0], [-0.1, 1.8, -0.3], 50], [W.radar, [0.05, 2.15, 4.5], [0.18, 2.15, -0.6], 50], [W.hidden, [0.05, 2.2, 4.4], [0.18, 2.2, -0.6], 50], [N.fix, [-0.5, 2.1, 5.2], [0.0, 1.9, -0.4], 50]]),
      act: (t, f) => {
        f.world.plane({ t });
        const hush = t > W.hidden - 0.1;
        f.put('pilot', P(PLANE, -0.5, 0, 0.2), { face: hush ? 'smirk' : 'determined', arms: hush ? 'wiggle' : 'point', phase: t * 0.8, look: hush ? 0 : 0.8, turn: hush ? 0 : 0.35 });
        f.world.rabbit({ pos: P(PLANE, 0.42, 2.52, -0.7), mood: hush ? 'chew' : 'pilot', size: 0.62, rz: 0.03 * Math.sin(t * 9) });
        f.world.label({ text: 'RADAR', pos: P(PLANE, 0.55, 3.42, -0.2), k: LBL(t, W.radar), size: 0.27 });
      },
    },
    // ------------------------------------------------ the fix
    {
      id: 'kitchen: how do you fix him', a: N.fix, b: N.put, look: KITCH_L, hand: 0.9,
      cam: path(KITCH, [[N.fix, [-0.6, 1.95, 4.9], [-0.05, 1.6, 0.2], 50], [W.easy - 0.15, [0.0, 1.8, 4.3], [0.1, 1.55, 0.2], 50], [W.easy + 0.12, [0.5, 1.6, 3.5], [0.55, 1.42, 0.2], 48], [N.put, [0.52, 1.6, 3.4], [0.56, 1.42, 0.2], 48]]),
      act: (t, f) => {
        f.world.kitchen({ t, end: true });
        const e = t > W.easy - 0.1;
        f.put('otto', P(KITCH, -0.5, 0, 0.1), { face: 'worried', arms: 'shrug', look: 0.5, ...orange() });
        f.put('mabel', P(KITCH, 0.74, 0, 0.2), { face: e ? 'smug' : 'worried', arms: e ? 'raise' : 'hips', look: e ? 0 : -1, turn: e ? 0 : -0.3, talk: talk(t, !e) });
        f.world.rabbit({ pos: P(KITCH, 0.0, 1.1, 1.12), mood: 'want', size: 0.38 });
      },
    },
    {
      id: 'garden: put them down (short)', a: N.put, b: N.fade, look: GARDEN_D, hand: 0.9,
      cam: path(GARDEN, [[N.put, [-0.2, 1.75, 4.9], [-0.15, 1.35, 0], 50], [N.fade, [-0.25, 1.65, 4.4], [-0.2, 1.3, 0], 50]]),
      act: (t, f) => {
        const d = t > W.carrots4 - 0.05;
        f.world.garden({ t, dug: true, sun: 0.3, basket: d ? easeOutCubic(remap(t, W.carrots4 - 0.05, W.carrots4 + 0.2)) : 0 });
        f.put('otto', P(GARDEN, 0.15, 0, -0.1), { face: d ? 'neutral' : 'worried', arms: 'down', armsFrom: 'shrug', armsK: remap(t, W.put, W.carrots4), grip: d ? undefined : 'carrots', look: -0.7, ...orange() });
        f.world.rabbit({ pos: P(GARDEN, -1.02, 0, 0.9), mood: 'want', size: 0.66, rz: 0.08 * Math.sin(t * 16) });
      },
    },
    // ------------------------------------------------ the colour drains, the day goes, and the rabbit has the lot
    {
      id: 'garden: it fades, night, the rabbit', a: N.fade, b: W.end, look: GARDEN_D, hand: 0.8,
      lookFn: (t) => { const n = nightK(t); return n < 0.5 ? mixL(GARDEN_D, GARDEN_E, n * 2) : mixL(GARDEN_E, GARDEN_N, n * 2 - 1); },
      cam: path(GARDEN, [[N.fade, [-0.35, 1.65, 4.6], [-0.2, 1.4, 0], 50], [W.fades + 0.1, [-0.1, 1.65, 4.0], [0.0, 1.4, 0], 50], [W.what + 0.5, [2.0, 1.75, 4.4], [2.1, 1.35, -0.4], 50], [W.you3 - 0.1, [2.15, 1.75, 3.7], [2.2, 1.4, -0.4], 50], [W.orange4 + 0.25, [2.15, 1.72, 3.1], [2.22, 1.42, -0.4], 50], [W.still + 0.15, [1.5, 1.7, 5.0], [1.5, 1.45, -0.3], 50], [W.end, [1.45, 1.7, 4.8], [1.48, 1.45, -0.3], 50]]),
      act: (t, f) => {
        const n = nightK(t), late = t > W.you3 - 0.3, R = P(GARDEN, 2.25, 0.8 * remap(t, W.color, W.what), -0.05), lit = remap(t, W.still - 0.02, W.still + 0.1);
        const O = late ? P(GARDEN, lerp(-0.6, 0.68, easeOutCubic(remap(t, W.and3 - 0.9, W.and3 + 0.15))), 0, 0.2) : P(GARDEN, 0.15, 0, -0.1);
        f.world.garden({ t, dug: true, sun: lerp(0.3, 1.02, remap(t, N.fade, W.so3)), night: n, basket: 1 - remap(t, W.its + 0.2, W.fades), pile: easeOutCubic(remap(t, W.color, W.what)), beam: lit > 0 ? { a: P(O, 0.62, 1.1, 0.12), b: P(GARDEN, 2.1, 1.35, 0), k: lit * (t < W.still + 0.18 && Math.sin(t * 60) > 0 ? 0.4 : 1) } : null });
        if (!late) f.put('otto', O, { face: t < W.color ? 'neutral' : 'laugh', arms: 'show', phase: t * 0.7, look: t < W.color ? -0.6 : 0, ...orange(1 - remap(t, W.its + 0.1, W.fades + 0.2)), ...(t > W.fades + 0.1 ? { skin: undefined, hands: undefined, nose: undefined } : {}) });
        else if (t > W.and3 - 0.9) f.put('otto', O, { face: lit > 0 ? 'shock' : 'worried', arms: 'point', grip: 'flash', look: 0.8, turn: 0.35, walk: t < W.and3 + 0.1 ? t * 2 : undefined });
        const run = t < W.fades - 0.2 && t > W.its + 0.15, u = remap(t, W.its + 0.15, W.fades - 0.2), z = (u * 2.5) % 1;
        if (run) f.world.rabbit({ pos: P(GARDEN, lerp(-1.1, 2.2, z), 0.08 * Math.abs(Math.sin(t * 15)), 0.7), mood: Math.floor(t * 9) % 2 ? 'runA' : 'runB', size: 0.66 });
        else f.world.rabbit({ pos: t < W.its + 0.2 ? P(GARDEN, -1.02, 0, 0.9) : R, mood: t < W.its + 0.2 ? 'want' : t < W.orange4 - 0.1 || t > W.still + 0.6 ? 'chew' : 'shock', size: t < W.its + 0.2 ? 0.66 : 0.95, tan: t > W.orange4 - 0.12 ? 1 : 0, rz: 0.03 * Math.sin(t * 11) });
      },
    },
  ];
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
type Who = 'otto' | 'mabel' | 'farmer' | 'pilot' | 'news';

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
    // the cast (PILES.md, yours): Otto and Mabel from the other films, a farmer, a 1940 pilot, a paper seller (nobody real)
    this.cast = {
      otto: new Actor({ body: '#5aa8b8', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', scarf: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
      farmer: new Actor({ body: '#6a9a5c', shirt: '#fbf3e4', hat: 'flatcap', hatColor: '#c98f6c', hair: '#c9c4d2', apron: '#f5dc8a', blush: true, height: 1.78, belly: 0.5, seed: 33 }),
      pilot: new Actor({ body: '#8a6248', shirt: '#fbf3e4', hat: 'beanie', hatColor: '#7a5240', hair: '#d8a050', scarf: '#fbf3e4', blush: true, height: 1.8, seed: 44 }),
      news: new Actor({ body: '#8b78c8', shirt: '#fbf3e4', hat: 'flatcap', hatColor: '#5a6ab0', hair: '#5a3a2a', waistcoat: true, height: 1.6, seed: 55 }),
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

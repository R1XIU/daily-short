// "What happens if you get struck by lightning?": Otto flies a kite in a storm, and what the bolt does to him; Mabel, the
// CPR and the car; a sheep who ends up with his boots (an original story and cast: films/19-lightning/PILES.md), in the
// Ricks Clips format (STYLE.md). The machinery is the carrots film's. Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { ARM, buildWorld, gy, HEARTP, HILL, PAN, ROAD, SKINP, SUNP, TEN, World } from './world';
import { RED } from './critters';
import { ARM_L, DAWN_L, DAY_L, EnvKind, FLASH_L, HEART_D, HEART_L, Look, PAN_L, ROAD_F, ROAD_L, SKIN_L, skyLight, STORM_L, SUN_L, TEN_L, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`bolt: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`bolt: no word "${s}" ${n}`); return k.s; };
const W = {
  five: at('five'), hotter: at('hotter'), sun: at('Sun'), and0: at('And'), survive: at('survive'), see: at('See'), split: at('split'), cook: at('cook'), and1: at('And', 1),
  hes: at("He's"), sky: at('sky'), black: at('black'), mabel: at('Mabel'), waves: at('waves'), crack: at('Crack'), the0: at('The'), but1: at('But'), races: at('races'), flash: at('flashover'),
  the1: at('The', 1), steam: at('steam'), blast: at('blast'), shoes0: at('shoes'), then: at('Then'), ferns: at('ferns'), licht: at('Lichtenberg'), fade: at('fade'), surely: at('Surely'), not: at('Not'),
  his: at('His'), stops: at('stops'), thats: at("That's"), ten: at('ten'), so1: at('So'), help: at('help'), cpr: at('CPR'), dont: at("Don't"), charge: at('charge'), theyre: at("They're", 1), touch: at('touch'),
  and2: at('And', 2), again: at('again'), next: at('Next'), the2: at('The', 2), metal: at('metal'), around: at('around'), so2: at('So', 1), you: at('You'), your: at('Your'), so3: at('So', 2), like: at('like'), sub: at('subscribe', 1), ask: at('Like'), sub0: at('subscribe'), next0: at('next'), hits: at('hits', 1), hold: at('hold'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  sun: W.five + 0.17, live: W.and0 - L, ask: W.ask - L, pan: W.see - L, kite: W.and1 - L, road: W.mabel - L, wave: W.waves + 0.02, crack: W.crack - L, hit: W.the0 - L, skin: W.but1 - L, steam: W.the1 - L, boots: W.shoes0 + 0.06,
  arm: W.then - L, surely: W.surely - L, not: W.not - L, stop: W.his - L, ten: W.thats - L, cpr: W.so1 - L, safe: W.dont - L, start: W.and2 - L, car: W.next - L, dawn: W.so2 - L, board: W.so3 - L,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
/** a flash: up at once, then one smooth fall (no flicker: more than three flashes a second can harm people with photosensitive epilepsy) */
const flashK = (t: number, t0: number, len = 0.55) => (t < t0 || t > t0 + len ? 0 : easeInOutSine(1 - (t - t0) / len));
/** Otto's raised hand with the spool, flipped to his left, and the kite up the wind from it */
const HAND = V(-0.45, 1.78, 0.02);
const kite = (t: number, x = -1.0, y = 3.75) => ({ hand: HAND, pos: V(x + 0.14 * Math.sin(t * 2.1), y + 0.1 * Math.sin(t * 3.3), -0.9) });
const STRUCK: Partial<Pose> = { soot: 0.55, frizz: 1 };
const G = (x: number, z: number) => V(x, gy(x, z), z);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const lie = (t: number, f: Film, pose: Partial<Pose>) => f.put('otto', V(0, 0.3, 0.4), { face: 'sleepy', arms: 'down', boots: 'none', ...STRUCK, ...pose }, false, { roll: -Math.PI / 2, pivot: 0.9, blob: false });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: it hits him in the first tenth of a second
    {
      id: 'hook: struck (short)', a: 0, b: N.sun, look: STORM_L, lookFn: (t) => mixL(STORM_L, FLASH_L, Math.max(flashK(t, 0, 1.4), 0.25)), hand: 1.2,
      cam: (t) => shake(path(HILL, [[0, [0.35, 1.7, 6.2], [0, 2.0, 0], 52], [N.sun, [0.15, 1.75, 5.3], [0, 1.85, 0], 52]])(t), t, 0, 0.11, 3),
      act: (t, f) => {
        const on = true;
        f.world.hill({ t: t + 7, storm: 1, rain: 1, hit: on && t < 0.7 ? 1 : 0, aura: on ? { pos: V(0, 0, 0), k: 1 } : null, kite: kite(t), far: 0 });
        f.world.rain(1, t);
        f.put('otto', V(0, 0, 0), { face: on ? 'shock' : 'laugh', arms: on ? 'flail' : 'wave', phase: t * 1.4, boots: RED, frizz: on ? 1 : 0, shake: on ? 7 * Math.sin(t * 70) : 0 }, true);
        f.world.sheep({ pos: G(0.88, 0.7), mood: on ? 'shock' : 'brolly', size: 0.72, rz: 0.04 * Math.sin(t * 40) });
      },
    },
    // ------------------------------------------------ five Suns
    {
      id: 'sun: five times hotter', a: N.sun, b: N.live, look: SUN_L, hand: 0.9,
      cam: path(SUNP, [[N.sun, [0.25, 1.95, 6.3], [0.05, 1.8, 0], 50], [N.live, [-0.05, 1.9, 5.7], [0.0, 1.88, 0], 50]]),
      act: (t, f) => {
        f.world.sun({ t, k: easeOutCubic(remap(t, N.sun, W.hotter + 0.35)) });
        f.world.sheep({ pos: P(SUNP, -0.72 + 0.06 * Math.sin(t * 2), 0.92 + 0.06 * Math.sin(t * 3), 0.5), mood: 'astro', size: 0.62, rz: 0.16 * Math.sin(t * 1.8) });
        f.world.label({ text: '5 × HOTTER', pos: P(SUNP, 0.0, 3.74, 0.5), k: LBL(t, W.hotter - 0.2), size: 0.26 });
      },
    },
    // ------------------------------------------------ and yet: he's fine
    {
      id: 'hill: most survive', a: N.live, b: N.ask, look: STORM_L, hand: 0.9,
      cam: path(HILL, [[N.live, [0.5, 1.7, 5.0], [0.1, 1.45, 0], 50], [N.ask, [0.1, 1.65, 4.3], [0.08, 1.5, 0], 50]]),
      act: (t, f) => {
        f.world.hill({ t: t + 3, storm: 1, rain: 0.6, smoke: V(-0.2, 1.4, 0) });
        f.world.rain(0.4, t);
        f.put('otto', V(-0.2, 0, 0), { face: t < W.survive - 0.35 ? 'worried' : 'laugh', arms: t < W.survive - 0.35 ? 'down' : 'shrug', boots: RED, ...STRUCK, look: 0.6 });
        f.world.sheep({ pos: G(0.7, 0.55), mood: 'shock', size: 0.8, rz: 0.03 * Math.sin(t * 20) });
        f.world.label({ text: '9 IN 10 LIVE', pos: V(0.1, 2.5, 0.4), k: LBL(t, W.survive - 0.25), size: 0.2 });
      },
    },
    // ------------------------------------------------ the early ask (the user, 2026-12-26: near the start): the board, before the next bolt
    {
      id: 'hill: ask, before the next bolt', a: N.ask, b: N.pan, look: STORM_L, lookFn: (t) => mixL(STORM_L, FLASH_L, 0.7 * flashK(t, W.hits, 0.6)), hand: 0.8,
      cam: (t) => shake(path(HILL, [[N.ask, [0.25, 1.45, 5.5], [0.05, 1.3, 0], 50], [N.pan, [0.05, 1.4, 5.25], [0.0, 1.3, 0], 50]])(t), t, W.hits, 0.06, 5),
      act: (t, f) => {
        const up = remap(t, N.ask - 0.12, W.ask + 0.2), press = t > W.sub0 - 0.05 && t < W.next0 - 0.2, scared = t > W.next0;
        f.world.hill({ t, storm: 1, rain: 0.7, far: 0, hit: t > W.hits ? 1 : 0, smoke: V(-0.74, 1.4, 0), board: { pos: V(0.42, 1.72, 0.32), k: 0.8 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub0) * 14) : 1) } });
        f.world.rain(0.5, t);
        f.put('otto', V(-0.74, 0, 0), { face: scared ? 'shock' : 'smirk', arms: 'point', boots: RED, ...STRUCK, look: 1, turn: 0.35, shake: scared ? 3 * Math.sin(t * 55) : 0 });
        f.world.sheep({ pos: G(0.5, 1.9), mood: scared ? 'shock' : 'calm', size: 0.62, rz: (scared ? 0.05 : 0.02) * Math.sin(t * (scared ? 34 : 5)) });
      },
    },
    // ------------------------------------------------ no time to cook you: the giant pan
    {
      id: 'pan: a split second', a: N.pan, b: N.kite, look: PAN_L, hand: 0.8,
      cam: path(PAN, [[N.pan, [0.4, 2.6, 6.1], [-0.05, 2.35, 0], 50], [W.split, [0.1, 2.7, 5.9], [-0.05, 2.6, 0], 50], [N.kite, [0.0, 2.6, 5.5], [0.0, 2.6, 0.2], 50]]),
      act: (t, f) => {
        f.world.pan({ t, flash: flashK(t, W.split, 0.35), run: t < W.split ? 0 : Math.min(1, (t - W.split) * 5) });
        f.put('otto', P(PAN, 0.16, 1.05, 0.2), { face: t < W.split ? 'worried' : t < W.cook ? 'smug' : 'laugh', arms: t < W.cook - 0.3 ? 'down' : 'shrug', boots: RED, look: -0.6 });
        f.put('mabel', P(PAN, -0.6, 0.42, 1.35), { face: t < W.cook - 0.2 ? 'determined' : 'worried', arms: 'up', armsFrom: 'point', armsK: 0.6 + 0.4 * Math.sin(t * 6), grip: 'spatula', look: 1, turn: 0.35 });
        f.world.sheep({ pos: P(PAN, 0.82, 1.06, 0.1), mood: t < W.cook ? 'calm' : 'chew', size: 0.5, rz: 0.04 * Math.sin(t * 5) });
        f.world.label({ text: 'SPLIT SECOND', pos: P(PAN, 0.0, 4.5, 0.6), k: LBL(t, W.split), size: 0.2 });
      },
    },
    // ------------------------------------------------ a sunny hill, a kite, and the sky turns
    {
      id: 'hill: a kite, then black', a: N.kite, b: N.road, look: DAY_L, lookFn: (t) => mixL(DAY_L, STORM_L, smoothstep(W.sky - 0.5, W.black + 0.2, t)), hand: 0.9,
      cam: path(HILL, [[N.kite, [0.5, 2.5, 7.6], [-0.1, 1.9, 0], 52], [W.hes, [0.15, 1.8, 6.6], [-0.15, 2.0, 0], 52], [W.sky, [0.0, 1.5, 6.0], [-0.12, 2.05, 0], 52], [N.road, [-0.1, 1.45, 5.6], [-0.12, 1.98, 0], 52]]),
      act: (t, f) => {
        const s = smoothstep(W.sky - 0.7, W.black + 0.25, t);
        f.world.hill({ t, storm: s, rain: s > 0.9 ? 0.7 : 0, kite: kite(t), far: 1, sign: -1.32 });
        f.world.rain(0.7 * smoothstep(W.black, N.road, t), t);
        f.put('otto', V(0, 0, 0), { face: s < 0.6 ? 'laugh' : 'smug', arms: 'wave', phase: 0.05 * Math.sin(t * 3), grip: 'spool', boots: RED, look: -0.8, turn: 0.3, lean: 0.03 * Math.sin(t * 2) }, true);
        f.world.sheep({ pos: G(0.85, 0.75), mood: s > 0.75 ? 'shock' : Math.floor(t * 2.2) % 2 ? 'chew' : 'calm', size: 0.75 });
      },
    },
    // ------------------------------------------------ Mabel yells from the car
    {
      id: 'road: come down', a: N.road, b: N.wave, look: ROAD_L, hand: 1.0,
      cam: path(ROAD, [[N.road, [0.7, 1.6, 6.6], [-0.1, 2.35, -0.5], 52], [N.wave, [0.0, 1.6, 6.1], [-0.35, 2.55, -0.5], 50]]),
      act: (t, f) => {
        f.world.road({ t, storm: 1, rain: 1, man: true });
        f.world.rain(1, t);
        f.put('mabel', P(ROAD, 0.02, 0.42, -0.45), { face: 'angry', arms: 'blow', talk: talk(t), look: -0.8, bob: -7 * Math.abs(Math.sin(t * 10)) }, true, { sx: 0.95, sy: 0.95, blob: false });
        f.world.sheep({ pos: P(ROAD, -1.0, 0, 1.0), mood: 'brolly', size: 0.95, rz: 0.03 * Math.sin(t * 4) });
      },
    },
    {
      id: 'hill: waves back (short)', a: N.wave, b: N.crack, look: STORM_L, hand: 0.9,
      cam: path(HILL, [[N.wave, [-0.4, 1.75, 4.2], [0.05, 1.7, 0], 48], [N.crack, [-0.1, 1.7, 3.6], [0.05, 1.7, 0], 48]]),
      act: (t, f) => {
        f.world.hill({ t: t + 1, storm: 1, rain: 1, far: 0 });
        f.world.rain(1, t);
        f.put('otto', V(0.0, 0, 0), { face: 'laugh', arms: 'wave', phase: t * 0.8, boots: RED, tilt: 0.08 * Math.sin(t * 9), frizz: 0.7 * remap(t, N.wave, N.crack) });
        f.world.sheep({ pos: G(-0.6, -0.9), mood: 'shock', size: 0.8, rz: 0.05 * Math.sin(t * 30) }, 0);
      },
    },
    {
      id: 'hill: crack (short)', a: N.crack, b: N.hit, look: FLASH_L, lookFn: (t) => mixL(STORM_L, FLASH_L, 0.3 + 0.7 * flashK(t, N.crack, 0.8)), hand: 1.2,
      cam: (t) => shake(path(HILL, [[N.crack, [-1.4, 0.55, 8.2], [0.3, 3.6, 0], 62], [N.hit, [-1.1, 0.6, 7.6], [0.25, 3.3, 0], 62]])(t), t, N.crack + 0.02, 0.2, 3.5),
      act: (t, f) => {
        f.world.hill({ t, storm: 1, rain: 1, hit: 1, kite: kite(t, -1.3, 4.2) });
        f.world.rain(1, t);
        f.put('otto', V(0, 0, 0), { face: 'shock', arms: 'wave', boots: RED, frizz: 1 }, true);
      },
    },
    {
      id: 'hill: it hits him', a: N.hit, b: N.skin, look: FLASH_L, lookFn: (t) => mixL(STORM_L, FLASH_L, 0.35 + 0.65 * flashK(t, N.hit, 1.0)), hand: 1.1,
      cam: (t) => shake(path(HILL, [[N.hit, [0.3, 1.6, 4.9], [0, 1.4, 0], 48], [N.skin, [0.0, 1.45, 3.5], [0, 1.4, 0], 48]])(t), t, N.hit, 0.08, 3),
      act: (t, f) => {
        f.world.hill({ t, storm: 1, rain: 1, hit: t < N.hit + 0.5 ? 1 : 0, aura: { pos: V(0, 0, 0), k: 1 }, far: 0 });
        f.world.rain(0.8, t);
        f.put('otto', V(0, 0, 0), { face: 'shock', arms: 'flail', phase: t * 1.5, boots: RED, frizz: 1, shake: 8 * Math.sin(t * 74) });
        f.world.sheep({ pos: G(1.0 + 0.6 * remap(t, N.hit + 0.3, N.skin), -0.7), mood: Math.floor(t * 10) % 2 ? 'runA' : 'runB', size: 0.7, flip: true });
      },
    },
    // ------------------------------------------------ over the skin, not through it
    {
      id: 'skin: flashover', a: N.skin, b: N.steam, look: SKIN_L, hand: 0.7,
      cam: path(SKINP, [[N.skin, [-1.0, 1.7, 5.0], [-0.7, 1.5, 0], 50], [W.races, [-0.4, 1.85, 5.6], [-0.2, 1.7, 0], 50], [N.steam, [0.35, 1.85, 5.2], [0.2, 1.72, 0], 50]]),
      act: (t, f) => {
        f.world.skin({ t, go: remap(t, N.skin - 0.3, W.races + 0.3) });
        f.world.sheep({ pos: P(SKINP, lerp(-1.7, 0.95, remap(t, W.but1, N.steam)), 1.66 + 0.05 * Math.sin(t * 4), 0.3), mood: 'brolly', size: 0.85, rz: 0.09 * Math.sin(t * 3) });
        f.world.label({ text: 'FLASHOVER', pos: P(SKINP, 0.2, 3.25, 0.7), k: LBL(t, W.flash), size: 0.27 });
      },
    },
    // ------------------------------------------------ the rain flashes to steam; the boots go
    {
      id: 'hill: steam', a: N.steam, b: N.boots, look: STORM_L, hand: 1.0,
      cam: (t) => shake(path(HILL, [[N.steam, [-0.5, 1.6, 4.6], [0, 1.4, 0], 50], [N.boots, [0.0, 1.35, 5.2], [0, 1.4, 0], 50]])(t), t, W.blast, 0.1, 5),
      act: (t, f) => {
        f.world.hill({ t: t + 1.5, storm: 1, rain: 0.8, steam: { pos: V(0, 0, 0), u: remap(t, N.steam + 0.35, W.blast + 1.2) }, aura: t < W.steam ? { pos: V(0, 0, 0), k: 0.6 } : null });
        f.world.rain(0.7, t);
        f.put('otto', V(0, 0.05 * remap(t, W.blast, W.blast + 0.15), 0), { face: t < W.blast ? 'worried' : 'shock', arms: t < W.blast ? 'show' : 'flail', phase: t, boots: RED, frizz: 1, soot: 0.55 * remap(t, W.steam, W.blast), look: t < W.blast ? -1 : 0, shake: 4 * Math.sin(t * 60) });
        f.world.sheep({ pos: G(-0.92, -0.9), mood: 'shock', size: 0.8 });
      },
    },
    {
      id: 'hill: boots off (short)', a: N.boots, b: N.arm, look: STORM_L, hand: 1.1,
      cam: path(HILL, [[N.boots, [0.1, 0.75, 5.0], [0, 1.0, 0], 52], [N.arm, [0.0, 0.85, 4.7], [0, 1.15, 0], 52]]),
      act: (t, f) => {
        const u = remap(t, N.boots - 0.06, N.arm + 0.12), j = 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.1));
        f.world.hill({ t, storm: 1, rain: 0.8, steam: { pos: V(0, 0, 0), u: 0.4 + 0.6 * u }, boots: { u: 0.12 + 0.62 * u, from: V(0, 0.1, 0) } });
        f.world.rain(0.7, t);
        f.put('otto', V(0, j * 0.7, 0), { face: 'shock', arms: 'up', boots: 'none', ...STRUCK });
        f.world.sheep({ pos: G(0.95, -0.9), mood: 'shock', size: 0.75, flip: true });
      },
    },
    // ------------------------------------------------ the ferns
    {
      id: 'arm: Lichtenberg figures', a: N.arm, b: N.surely, look: ARM_L, hand: 0.8,
      cam: path(ARM, [[N.arm, [-0.5, 2.1, 5.8], [-0.2, 2.0, 0], 50], [W.licht, [0.0, 2.35, 5.4], [0.0, 2.2, 0], 50], [N.surely, [0.15, 2.45, 5.6], [0.12, 2.35, 0], 50]]),
      act: (t, f) => {
        f.world.arm({ t, grow: remap(t, W.then + 0.05, W.ferns + 1.1), fade: smoothstep(W.fade - 0.1, N.surely - 0.1, t), day: t > W.fade - 0.25 ? remap(t, W.fade - 0.1, N.surely) : -1 });
        f.world.label({ text: 'LICHTENBERG FIGURES', pos: P(ARM, 0.02, 3.3, 0.8), k: LBL(t, W.licht) * (1 - remap(t, W.fade - 0.4, W.fade - 0.22)), size: 0.158 });
        f.world.sheep({ pos: P(ARM, 0.6, 0, -0.35), mood: Math.floor(t * 2.5) % 2 ? 'chew' : 'calm', size: 0.95 });
      },
    },
    // ------------------------------------------------ surely?
    {
      id: 'hill: surely over', a: N.surely, b: N.not, look: STORM_L, hand: 0.9,
      cam: path(HILL, [[N.surely, [-0.5, 1.5, 4.7], [0.1, 1.35, 0], 50], [N.not, [-0.1, 1.5, 4.0], [0.05, 1.4, 0], 50]]),
      act: (t, f) => {
        f.world.hill({ t: t + 2, storm: 1, rain: 0.5, smoke: V(-0.1, 1.45, 0), boots: { u: 9, from: V(0.5, gy(0.5, 0.5), 0.5) } });
        f.world.rain(0.3, t);
        f.put('otto', V(-0.1, 0, 0), { face: 'smug', arms: 'hips', boots: 'none', ...STRUCK, tilt: 0.08 * Math.sin(t * 5) });
        f.world.sheep({ pos: G(0.98, -0.8), mood: 'calm', size: 0.85, rz: 0.05 * Math.sin(t * 7) });
      },
    },
    // ------------------------------------------------ the heart: a beat, and nothing
    {
      id: 'heart: not yet (short)', a: N.not, b: N.stop, look: HEART_L, hand: 1.0,
      cam: path(HEARTP, [[N.not, [0.4, 2.6, 5.4], [0.0, 2.5, -0.5], 48], [N.stop, [0.1, 2.6, 4.6], [0.0, 2.52, -0.5], 48]]),
      act: (t, f) => f.world.heart({ t, on: 1 }),
    },
    {
      id: 'heart: stops', a: N.stop, b: N.ten, look: HEART_D, lookFn: (t) => mixL(HEART_L, HEART_D, smoothstep(W.stops - 0.08, W.stops + 0.16, t)), hand: 0.7,
      cam: path(HEARTP, [[N.stop, [-0.2, 2.4, 6.9], [0.0, 2.2, -0.2], 50], [N.ten, [0.0, 2.3, 6.3], [0.0, 2.15, -0.2], 50]]),
      act: (t, f) => f.world.heart({ t: t < W.stops ? t : W.stops + (t - W.stops) * 0.25, on: t < W.stops ? 1 : 0 }),
    },
    {
      id: 'ten: one in ten', a: N.ten, b: N.cpr, look: TEN_L, hand: 0.8,
      cam: path(TEN, [[N.ten, [0.5, 2.0, 7.7], [0.0, 1.7, -0.3], 50], [N.cpr, [0.0, 2.0, 7.1], [0.0, 1.7, -0.3], 50]]),
      act: (t, f) => {
        f.world.ten({ t, k: remap(t, W.ten - 0.65, W.ten + 0.35) });
        f.world.rain(0.6, t);
        f.world.label({ text: '1 IN 10', pos: P(TEN, 0, 3.8, 0.2), k: LBL(t, W.ten - 0.1), size: 0.34 });
      },
    },
    // ------------------------------------------------ Mabel: the call, the CPR, and no charge in him
    {
      id: 'hill: help and CPR', a: N.cpr, b: N.safe, look: STORM_L, hand: 1.0,
      cam: path(HILL, [[N.cpr, [0.6, 1.5, 5.0], [0.0, 0.95, 0.2], 50], [N.safe, [0.1, 1.45, 4.7], [0.0, 0.95, 0.2], 50]]),
      act: (t, f) => {
        const go = t > W.cpr - 0.45;
        f.world.hill({ t: t + 5, storm: 1, rain: 0.5, van: remap(t, N.cpr - 0.5, N.start + 1), far: 0, sign: -1.1 });
        f.world.rain(0.35, t);
        lie(t, f, {});
        f.put('mabel', V(0.08, -0.03, 0.02), go ? { face: 'determined', arms: 'press', phase: 0.5 + 0.5 * Math.sin(t * 11.5), bob: 9 + 9 * Math.sin(t * 11.5), look: 0 } : { face: 'worried', arms: 'eat', grip: 'phone', talk: talk(t), look: 0.6 }, false, { blob: false });
        f.world.sheep({ pos: G(-1.0, -0.75), mood: 'brolly', size: 0.95 });
      },
    },
    {
      id: 'hill: safe to touch', a: N.safe, b: N.start, look: STORM_L, lookFn: (t) => mixL(STORM_L, DAWN_L, 0.35 * smoothstep(W.theyre, N.start, t)), hand: 0.9,
      cam: path(HILL, [[N.safe, [0.1, 1.45, 4.7], [0.0, 1.0, 0.2], 50], [N.start, [0.25, 1.4, 4.45], [0.0, 1.0, 0.2], 50]]),
      act: (t, f) => {
        f.world.hill({ t: t + 5, storm: 1, rain: 0.4, van: remap(t, N.cpr - 0.5, N.start + 1), far: 0, sign: -1.1, battery: { pos: V(0.72, 1.5, 0.0), k: LBL(t, W.charge - 0.5) } });
        f.world.rain(0.3, t);
        lie(t, f, {});
        f.put('mabel', V(0.08, -0.03, 0.02), { face: t < W.theyre ? 'determined' : 'neutral', arms: 'press', phase: 0.5 + 0.5 * Math.sin(t * 11.5), bob: 9 + 9 * Math.sin(t * 11.5) }, false, { blob: false });
        f.world.sheep({ pos: G(-0.92, -0.8), mood: 'calm', size: 0.9, rz: 0.04 * Math.sin(t * 6) });
        f.world.label({ text: 'NO CHARGE', pos: V(0.02, 2.05, 0.5), k: LBL(t, W.charge), size: 0.23 });
      },
    },
    {
      id: 'heart: starts again', a: N.start, b: N.car, look: HEART_L, lookFn: (t) => mixL(HEART_D, HEART_L, smoothstep(W.again - 0.35, W.again - 0.1, t)), hand: 0.9,
      cam: path(HEARTP, [[N.start, [0.0, 2.3, 6.2], [0.0, 2.15, -0.2], 50], [N.car, [0.1, 2.4, 6.6], [0.0, 2.2, -0.2], 50]]),
      act: (t, f) => f.world.heart({ t, on: t > W.again - 0.25 ? 1 : 0 }),
    },
    // ------------------------------------------------ next time: the car
    {
      id: 'car: around, not through', a: N.car, b: N.dawn, look: ROAD_L, lookFn: (t) => mixL(ROAD_L, ROAD_F, flashK(t, W.the2 - 0.15, 1.1)), hand: 0.9,
      cam: (t) => shake(path(ROAD, [[N.car, [0.0, 1.7, 7.0], [0.65, 1.75, -0.4], 50], [W.the2, [0.45, 1.75, 6.8], [0.6, 2.0, -0.4], 50], [N.dawn, [0.8, 1.75, 5.9], [0.68, 1.85, -0.4], 50]])(t), t, W.the2 - 0.15, 0.12, 4),
      act: (t, f) => {
        const h = W.the2 - 0.15, on = t > h;
        f.world.road({ t, storm: 1, rain: 1, hit: on && t < h + 0.6 ? 1 : 0, shell: on ? 1 : 0 });
        f.world.rain(0.9, t);
        f.put('otto', P(ROAD, 0.84, 0.32, -0.45), { face: on && t < h + 0.6 ? 'shock' : t > W.around ? 'laugh' : 'smug', arms: t > W.around - 0.2 ? 'raise' : 'down', phase: t, talk: undefined }, false, { sx: 0.8, sy: 0.8, blob: false });
        f.world.sheep({ pos: P(ROAD, 0.05, 0.92, -0.42), mood: on && t < h + 0.6 ? 'shock' : 'calm', size: 0.85 });
        f.world.label({ text: 'METAL SHELL', pos: P(ROAD, 0.56, 2.95, 0.5), k: LBL(t, W.metal), size: 0.25 });
      },
    },
    // ------------------------------------------------ the morning after: he lived; the boots went to someone else
    {
      id: 'hill: dawn', a: N.dawn, b: N.board, look: DAWN_L, hand: 0.8,
      cam: path(HILL, [[N.dawn, [-0.9, 1.9, 6.4], [0.0, 1.45, 0], 50], [W.you, [-0.2, 1.6, 5.2], [0.0, 1.3, 0], 50], [N.board, [0.1, 1.35, 4.9], [0.05, 1.1, 0], 50]]),
      act: (t, f) => dawn(t, f),
    },
    {
      id: 'hill: like, subscribe', a: N.board, b: W.end, look: DAWN_L, hand: 0.8,
      cam: path(HILL, [[N.board, [0.1, 1.35, 4.9], [0.05, 1.1, 0], 50], [W.end, [0.0, 1.3, 5.0], [0.0, 1.12, 0], 50]]),
      act: (t, f) => dawn(t, f),
    },
  ];
  function dawn(t: number, f: Film) {
    const e = easeInOutSine(remap(t, W.your - 0.55, W.your + 0.45)), up = remap(t, W.so3 - 0.1, W.like + 0.05), sx = lerp(1.9, 0.42, e), press = t > W.sub - 0.05 && t < W.hold;
    f.world.hill({ t, dawn: 1, storm: 0, board: up > 0 ? { pos: V(0.42, 1.72, 0.32), k: 0.8 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } : null });
    const seen = t > W.your + 0.1;
    f.put('otto', V(-0.74, 0, 0), { face: t < W.you - 0.1 ? 'neutral' : !seen ? 'laugh' : t < W.so3 ? 'shock' : 'smirk', arms: t < W.you - 0.1 ? 'down' : !seen ? 'up' : t < W.so3 ? 'shrug' : 'point', armsFrom: seen && t < W.so3 ? 'up' : undefined, armsK: remap(t, W.your + 0.1, W.your + 0.35), boots: 'none', frizz: 0.8, look: seen ? 1 : 0, turn: seen ? 0.35 : 0 });
    if (!seen || t < W.so3) f.put('mabel', V(lerp(0.42, 0.42, 0), 0, -0.55), { face: seen ? 'shock' : 'laugh', arms: 'hips', look: seen ? 1 : -1 });
    f.world.sheep({ pos: V(sx + 0.18 * e, gy(sx, 0.45) + 0.05 * Math.abs(Math.sin(t * 9)) * (e < 1 ? 1 : 0), 0.45), mood: 'boots', size: 0.92, rz: e < 1 ? 0.06 * Math.sin(t * 9) : 0.02 * Math.sin(t * 5) });
  }
  joinAt(S, 'hill: help', N.safe, 0.5);
  joinAt(S, 'hill: dawn', N.board, 0.4);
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

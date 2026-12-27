// "What happens if you eat the world's hottest pepper?": Otto eats Pepper X at a chili festival, his brain fights a fire that
// isn't there, a parrot feels nothing (an original story and cast: films/20-pepper/PILES.md), in the Ricks Clips format
// (STYLE.md). The machinery is the carrots film's. Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BOARD, BRAIN, buildWorld, JUNGLE, MOUTH, STALL, SW, tongueY, VALLEY, VOLC, WARD, World } from './world';
import { BOARD_L, BRAIN_F, BRAIN_J, BRAIN_L, DAY_L, EnvKind, EVE_L, HOT_L, JUNGLE_L, Look, MOUTH_L, skyLight, TRIM, VALLEY_L, VOLC_L, WARD_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`pepper: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`pepper: no word "${s}" ${n}`); return k.s; };
const W = {
  pep: at('pepper'), hot: at('hot'), so0: at('So'), fire0: at('fire'), like: at('Like'), sub: at('subscribe'), before: at('before'), bite: at('bite'), see: at('See'), cap: at('capsaicin'), it: at('It'), switches: at('switches'), feel: at('feel', 1), heat: at('heat'),
  so1: at('So', 1), message: at('message'), Fire: at('Fire'), now: at('Now'), X: at('X'), hundreds: at('hundreds'), hotter: at('hotter'), jal: at('jalapeno'), mabel: at('Mabel'), lick: at('lick'), eats: at('eats'), otto2: at('Otto', 2), whole: at('whole'), thing: at('thing'), for0: at('For'), nothing: at('nothing'),
  then: at('Then'), boom: at('boom'), his: at('His'), spr: at('sprinklers'), he: at('He'), sweats: at('sweats'), eyes: at('eyes'), nose: at('nose'), his1: at('His', 1), isnt: at("isn't", 1), surely: at('Surely'), nope: at('Nope'), cap1: at('Capsaicin'), just: at('just', 1), spreads: at('spreads'), milk: at('Milk'), prot: at('proteins'), grab: at('grab'),
  but: at('But'), a: at('A'), hosp: at('hospital'), then1: at('Then', 1), makes: at('makes'), pain: at('painkillers'), endo: at('endorphins'), they: at('They'), love: at('love'), but1: at('But', 1), parrot: at('parrot'), feels: at('feels'), nothing1: at('nothing', 1), birds: at('Birds'), burn: at('burn'), birds1: at('Birds', 1), seeds: at('seeds'), drop: at('drop'), far: at('far'),
  so2: at('So', 2), your: at('Your'), calls: at('calls'), dept: at('department'), for1: at('for', 0), nothing2: at('nothing', 2), and1: at('And'), asks: at('asks'), seconds: at('seconds'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  cool: W.pep + 0.1, burn: W.so0 - L, ask: W.like - L, cut: W.see - L, sw: W.it - L, msg: W.so1 - L, fire: W.Fire - L, find: W.now - L, volc: W.hundreds - L, lick: W.mabel - L, eat: W.otto2 - L, wait: W.for0 - L, boom: W.then + 0.18, spr: W.his - L, face: W.he - L, hose: W.his1 - L, water: W.surely - L, spread: W.cap1 - L, milk: W.milk - L,
  dont: W.but - L, ward: W.a - L, joy: W.then1 - L, love: W.they - L, parrot: W.but1 - L, jungle: W.birds - L, valley: W.birds1 - L, recap: W.so2 - L, truck: W.your - L, more: W.and1 - L,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
const HOTSKIN = '#ff705a';
const blush = (k: number) => '#' + new THREE.Color('#fbf9f4').lerp(new THREE.Color(HOTSKIN), clamp01(k)).getHexString(); // cooling: the whole face fades
const wag = (t: number, hz = 5, a = 0.03) => a * Math.sin(t * hz);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  /** Otto breathing fire to his left (screen right), Mabel toasting a marshmallow in it, the parrot unmoved */
  const blaze = (t: number, f: Film, k: number, x = -0.72) => {
    f.world.fire(V(x + 0.3, 1.4, 0.25), V(0.97, 0.24, 0).normalize(), 1.5, k, t);
    f.put('otto', V(x, 0, 0.05), { face: 'shock', arms: 'flail', phase: t * 1.3, skin: HOTSKIN, look: 0.8, turn: 0.5, shake: 5 * Math.sin(t * 60), frizz: 0.5 });
  };
  const S: Shot[] = [
    // ------------------------------------------------ the hook: a man breathing fire at a chili stall
    {
      id: 'hook: fire (short)', a: 0, b: N.cool, look: HOT_L, hand: 1.2,
      cam: (t) => shake(path(STALL, [[0, [0.3, 1.6, 5.7], [0.05, 1.5, 0], 50], [N.cool, [0.1, 1.6, 4.9], [0.05, 1.5, 0], 50]])(t), t, 0, 0.07, 3),
      act: (t, f) => {
        f.world.stall({ t, glow: 1, empty: 1 });
        blaze(t, f, 1);
        f.world.bird({ pos: V(0.62, 0, 0.75), mood: 'eat', size: 0.8, rz: wag(t, 9, 0.04) });
      },
    },
    {
      id: 'stall: it is not hot', a: N.cool, b: N.burn, look: DAY_L, hand: 0.8,
      cam: path(STALL, [[N.cool, [0.35, 1.65, 1.6], [0.1, 1.33, -1.05], 50], [N.burn, [0.1, 1.6, 1.25], [0.1, 1.3, -1.05], 50]]),
      act: (t, f) => {
        f.world.stall({ t, dome: 0, therm: remap(t, W.hot - 0.35, W.hot + 0.1), jug: false });
        f.world.bird({ pos: V(-0.52, 1.03, -0.98), mood: (t * 1.1) % 1 < 0.12 ? 'blink' : 'calm', size: 0.62, rz: wag(t, 3) });
        f.world.label({ text: 'NOT HOT', pos: V(0.1, 2.02, -0.72), k: LBL(t, W.hot), size: 0.14 });
      },
    },
    {
      id: 'stall: so why the fire', a: N.burn, b: N.ask, look: HOT_L, hand: 1.1,
      cam: (t) => shake(path(STALL, [[N.burn, [-0.5, 1.75, 5.4], [0.12, 1.45, 0], 50], [N.ask, [0.2, 1.6, 4.9], [0.12, 1.42, 0], 50]])(t), t, W.fire0 - 0.1, 0.06, 4),
      act: (t, f) => {
        f.world.stall({ t, glow: 1, empty: 1 });
        blaze(t, f, 0.85 + 0.3 * smoothstep(W.fire0 - 0.2, W.fire0 + 0.1, t));
        f.put('mabel', V(0.86, 0, 0.42), { face: 'smirk', arms: 'lever', phase: 0.15, grip: 'marsh', look: 0.8, turn: 0.3 }, true);
        f.world.bird({ pos: V(0.2, 0, 0.95), mood: Math.floor(t * 2.2) % 2 ? 'calm' : 'blink', size: 0.6 });
      },
    },
    // ------------------------------------------------ the early ask: before the bite
    {
      id: 'stall: ask', a: N.ask, b: N.cut, look: DAY_L, hand: 0.8,
      cam: path(STALL, [[N.ask, [0.25, 1.6, 5.3], [0.05, 1.38, 0], 50], [N.cut, [0.0, 1.55, 4.8], [0.04, 1.42, 0], 50]]),
      act: (t, f) => {
        const press = t > W.sub - 0.05 && t < W.before - 0.05, up = remap(t, N.ask - 0.12, W.like + 0.2), eat = remap(t, W.before + 0.2, W.bite);
        f.world.stall({ t, empty: 1, dome: 0, stool: V(0.2, 0.62, 0.7), board: { pos: V(0.5, 1.92, 0.25), k: 0.84 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } });
        f.put('otto', V(-0.68, 0, 0.1), { face: eat > 0.3 ? 'determined' : 'laugh', arms: t < W.before ? 'point' : 'eat', armsFrom: 'point', armsK: t < W.before ? 1 : remap(t, W.before, W.before + 0.3), grip: t < W.before ? undefined : 'chili', look: 1, turn: 0.3, tilt: 0.12 * eat });
        f.world.bird({ pos: V(0.2, 0.62, 0.72), mood: press ? 'press' : 'calm', size: 0.92, rz: press ? 0.1 * Math.sin((t - W.sub) * 14) : wag(t, 4) });
      },
    },
    // ------------------------------------------------ what's in it
    {
      id: 'board: capsaicin', a: N.cut, b: N.sw, look: BOARD_L, hand: 0.8,
      cam: path(BOARD, [[N.cut, [-0.7, 2.6, 5.2], [-0.05, 1.8, 0], 50], [W.cap, [0.1, 2.7, 5.9], [0.03, 2.1, 0], 50], [N.sw, [0.2, 2.7, 5.8], [0.03, 2.12, 0], 50]]),
      act: (t, f) => {
        f.world.board({ t, pop: remap(t, N.cut, N.cut + 0.6), mol: LBL(t, W.cap - 0.4) });
        [[-0.95, 1.1, 0.5], [-0.35, 1.95, 0.45], [0.25, 1.05, 0.55], [0.7, 1.75, 0.42], [1.05, 1.1, 0.4]].forEach(([x, y, s], i) => { const k = easeOutCubic(remap(t, N.cut + 0.25 + i * 0.16, N.cut + 0.6 + i * 0.16)); if (k > 0.02) f.world.imp(i, { pos: P(BOARD, x, y - 0.25 * (1 - k) + 0.07 * Math.abs(Math.sin(t * 6 + i)), 0.1 + 0.03 * i), mood: i % 2 ? 'cheer' : 'grin', size: s * 1.25 * k, rz: wag(t + i, 6, 0.1) }); });
        f.world.bird({ pos: P(BOARD, -1.28, 0.7, 1.0), mood: Math.floor(t * 3) % 2 ? 'eat' : 'calm', size: 0.72, flip: false });
        f.world.label({ text: 'CAPSAICIN', pos: P(BOARD, 0.05, 4.2, -0.4), k: LBL(t, W.cap), size: 0.26 });
      },
    },
    {
      id: 'mouth: the switches', a: N.sw, b: N.msg, look: MOUTH_L, hand: 0.8,
      cam: path(MOUTH, [[N.sw, [0.9, 1.9, 5.4], [0.0, 1.2, -0.6], 50], [W.switches, [-0.1, 1.85, 5.0], [0.0, 1.2, -0.6], 50], [N.msg, [0.0, 1.9, 4.87], [0.0, 1.22, -0.6], 50]]),
      act: (t, f) => {
        const n = remap(t, W.switches - 0.35, W.heat + 0.1) * 4.6;
        f.world.mouth({ t, on: n });
        SW.forEach((x, i) => { const done = n - i > 0.45, k = remap(t, N.sw - 0.3 + i * 0.12, W.switches - 0.35 + i * 0.3); f.world.imp(i, { pos: P(MOUTH, x - 0.3 + (1 - easeOutCubic(k)) * -1.2, tongueY(x - 0.3, 0.1) + 0.12 * Math.abs(Math.sin(t * 8 + i)) * (done || k < 1 ? 1 : 0), 0.1), mood: done ? 'cheer' : k > 0.9 ? 'push' : 'grin', size: 0.5 }); });
      },
    },
    // ------------------------------------------------ the message, and what it says
    {
      id: 'brain: one message', a: N.msg, b: N.fire, look: BRAIN_L, hand: 0.8,
      cam: path(BRAIN, [[N.msg, [0.6, 2.4, 5.7], [0.0, 2.15, -1], 50], [N.fire, [0.1, 2.4, 5.0], [0.0, 2.15, -1], 50]]),
      act: (t, f) => {
        f.world.brain({ t, mode: 'calm' });
        f.world.op({ pos: P(BRAIN, -0.55, 0.98, -0.42), mood: t < W.message - 0.2 ? 'tea' : 'look', size: 1.35, rz: wag(t, 2.5) });
        f.world.cat({ pos: P(BRAIN, 0.85, 1.05, -0.45), mood: 'sleep', size: 0.75, sy: 1 + 0.03 * Math.sin(t * 3) });
      },
    },
    {
      id: 'brain: fire! (short)', a: N.fire, b: N.find, look: BRAIN_F, hand: 1.3,
      cam: (t) => shake(path(BRAIN, [[N.fire, [0.0, 2.5, 4.8], [0.0, 2.2, -1], 50], [N.find, [0.0, 2.5, 4.2], [0.0, 2.3, -1], 50]])(t), t, N.fire, 0.12, 4),
      act: (t, f) => {
        f.world.brain({ t, mode: 'fire' });
        f.world.op({ pos: P(BRAIN, -0.55, 0.98 + 0.12 * Math.abs(Math.sin(t * 14)), -0.42), mood: 'panic', size: 1.35, rz: wag(t, 24, 0.05) });
        f.world.cat({ pos: P(BRAIN, 0.85, 1.05 + 0.4 * Math.sin(Math.PI * remap(t, N.fire, N.fire + 0.5)), -0.45), mood: 'up', size: 0.75 });
      },
    },
    // ------------------------------------------------ Pepper X
    {
      id: 'stall: finds Pepper X', a: N.find, b: N.volc, look: DAY_L, hand: 0.8,
      cam: path(STALL, [[N.find, [-0.6, 1.8, 4.5], [-0.05, 1.5, -0.4], 50], [N.volc, [-0.1, 1.7, 3.7], [-0.05, 1.5, -0.6], 50]]),
      act: (t, f) => {
        f.world.stall({ t, jug: false, plates: 1 });
        f.put('otto', V(-0.78, 0, -0.35), { face: t < W.X ? 'shock' : 'laugh', arms: 'point', look: 1, turn: 0.4, lean: 0.07 });
        f.world.bird({ pos: V(0.72, 1.03, -0.85), mood: Math.floor(t * 3) % 2 ? 'eat' : 'calm', size: 0.7, flip: true });
      },
    },
    {
      id: 'volcano: hundreds of times', a: N.volc, b: N.lick, look: VOLC_L, hand: 0.9,
      cam: (t) => shake(path(VOLC, [[N.volc, [-0.75, 1.75, 4.3], [-0.55, 1.65, 0], 50], [W.hundreds + 0.25, [-0.6, 1.8, 4.8], [-0.35, 1.8, 0], 50], [W.hotter, [0.0, 1.85, 6.4], [-0.08, 2.45, 0], 52], [N.lick, [0.05, 1.85, 6.2], [-0.08, 2.5, 0], 52]])(t), t, W.hundreds + 0.45, 0.09, 1.6),
      act: (t, f) => {
        f.world.volc({ t, go: easeOutCubic(remap(t, W.hundreds + 0.25, W.hotter)) });
        f.world.bird({ pos: P(VOLC, 0.98, 0.4, 0.55), mood: 'shades', size: 0.85, rz: 0.22, flip: true });
        f.world.label({ text: 'PEPPER X', pos: P(VOLC, 0.72, 4.05, -2), k: LBL(t, W.hotter - 0.35), size: 0.3 });
        f.world.label({ text: 'JALAPENO', pos: P(VOLC, -0.78, 2.45, 0.95), k: LBL(t, W.jal), size: 0.17 }, 1);
      },
    },
    // ------------------------------------------------ one lick, she says
    {
      id: 'stall: a tiny lick', a: N.lick, b: N.eat, look: DAY_L, hand: 0.8,
      cam: path(STALL, [[N.lick, [0.45, 1.6, 4.7], [0.05, 1.35, 0], 50], [N.eat, [0.1, 1.6, 4.2], [0.02, 1.38, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 2 });
        f.put('otto', V(-0.62, 0, 0), { face: 'smirk', arms: 'raise', grip: undefined, look: 1, turn: 0.25 });
        f.put('mabel', V(0.64, 0, 0.1), { face: 'worried', arms: 'wiggle', phase: t * 0.5, talk: talk(t, t > W.mabel + 0.5), look: -1, turn: -0.3 });
        f.world.bird({ pos: V(0.02, 1.03, -1.0), mood: 'calm', size: 0.6, rz: wag(t, 4) });
      },
    },
    {
      id: 'stall: the whole thing', a: N.eat, b: N.wait, look: DAY_L, hand: 0.9,
      cam: path(STALL, [[N.eat, [0.1, 1.55, 3.6], [-0.05, 1.42, 0], 50], [N.wait, [-0.05, 1.55, 2.95], [-0.02, 1.42, 0], 50]]),
      act: (t, f) => {
        const up = remap(t, N.eat, W.eats + 0.15), in_ = t > W.whole + 0.1;
        f.world.stall({ t, empty: 1, dome: 0, plates: 3 });
        f.put('otto', V(-0.02, 0, 0), { face: in_ ? 'laugh' : 'determined', arms: in_ ? 'hips' : 'eat', armsFrom: in_ ? 'eat' : 'raise', armsK: in_ ? remap(t, W.whole + 0.1, W.thing + 0.1) : up, grip: in_ ? undefined : 'chili', tilt: in_ ? 0.05 * Math.sin(t * 16) : 0.1 });
        f.put('mabel', V(0.85, 0, -0.6), { face: 'shock', arms: 'show', look: -1, turn: -0.3 });
        f.world.bird({ pos: V(-0.86, 1.03, -0.95), mood: in_ ? 'wide' : 'calm', size: 0.66 });
      },
    },
    {
      id: 'stall: nothing', a: N.wait, b: N.boom, look: DAY_L, hand: 0.5,
      cam: path(STALL, [[N.wait, [-0.05, 1.55, 2.95], [-0.02, 1.42, 0], 50], [N.boom, [0.0, 1.55, 2.6], [0.0, 1.42, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 3 });
        const k = remap(t, W.nothing + 0.25, N.boom);
        f.put('otto', V(-0.02, 0, 0), { face: k > 0.35 ? 'neutral' : 'smug', arms: 'hips', skin: HOTSKIN, skinK: 0.95 * k, look: k > 0.35 ? 0 : 0.7, shake: 3 * k * Math.sin(t * 70) });
        f.put('mabel', V(0.85, 0, -0.6), { face: 'worried', arms: 'down', look: -1, turn: -0.3 });
        f.world.bird({ pos: V(-0.86, 1.03, -0.95), mood: 'calm', size: 0.66 });
      },
    },
    {
      id: 'stall: boom (short)', a: N.boom, b: N.spr, look: HOT_L, hand: 1.4,
      cam: (t) => shake(path(STALL, [[N.boom, [0.0, 1.0, 5.4], [0.0, 1.9, 0], 56], [N.spr, [0.0, 1.0, 5.8], [0.0, 2.05, 0], 56]])(t), t, W.boom - 0.05, 0.2, 3.5),
      act: (t, f) => {
        f.world.stall({ t, glow: 1.3, empty: 1, dome: 0, plates: 3 });
        f.world.fire(V(-0.1, 1.5, 0.3), V(0.1, 1, 0).normalize(), 2.2, easeOutCubic(remap(t, W.boom - 0.12, W.boom + 0.15)) * 1.15, t);
        f.put('otto', V(-0.1, 0, 0), { face: 'shock', arms: 'flail', phase: t * 1.4, skin: HOTSKIN, shake: 7 * Math.sin(t * 66), frizz: 1, tilt: -0.1 });
        f.put('mabel', V(0.92, 0, -0.4), { face: 'shock', arms: 'up', look: -1 });
        f.world.bird({ pos: V(-0.95, 0, 0.5), mood: 'calm', size: 0.8 });
        f.world.label({ text: 'BOOM!', pos: V(0.62, 2.3, 0.7), k: LBL(t, W.boom), size: 0.21 });
      },
    },
    // ------------------------------------------------ the sprinklers
    {
      id: 'brain: sprinklers', a: N.spr, b: N.face, look: BRAIN_F, hand: 1.0,
      cam: path(BRAIN, [[N.spr, [-0.5, 2.5, 5.8], [0.05, 2.75, -0.8], 52], [N.face, [0.15, 2.6, 5.2], [0.05, 2.7, -0.8], 52]]),
      act: (t, f) => {
        const on = t > W.spr - 0.5;
        f.world.brain({ t, mode: 'fire', spray: on ? 1 : 0 });
        if (on) for (let h = 0; h < 4; h++) { const x0 = -1.8 + h * 1.2; f.world.drops(h * 20, 20, t + h * 0.13, 1.5, (u, i) => { const a = ((i * 0.7549) % 1 - 0.5) * 2; return [P(BRAIN, x0 + a * 0.95 * u, 5.05 - 0.4 * u - 3.9 * u * u, -0.4 + 0.5 * Math.sin(i * 2.1) * u + 0.15), 1.25 * Math.min(1, u * 7), a * 0.4]; }); }
        f.world.op({ pos: P(BRAIN, -0.55, 0.98 + 0.05 * Math.abs(Math.sin(t * 10)), -0.42), mood: on ? 'happy' : 'panic', size: 1.35, rz: wag(t, 10, 0.05) });
        f.world.cat({ pos: P(BRAIN, 0.85, 1.05, -0.45), mood: on ? 'brolly' : 'up', size: 0.85 });
      },
    },
    {
      id: 'stall: sweat, tears, nose', a: N.face, b: N.hose, look: HOT_L, lookFn: (t) => mixL(HOT_L, DAY_L, 0.5), hand: 0.9,
      cam: path(STALL, [[N.face, [0.35, 1.6, 2.7], [0.03, 1.4, 0], 50], [N.hose, [-0.05, 1.58, 2.35], [0.0, 1.38, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 4 });
        f.put('otto', V(0, 0, 0), { face: 'worried', arms: 'show', phase: t, skin: HOTSKIN, shake: 2 * Math.sin(t * 50), tilt: 0, frizz: 0.3 }, false);
        const F = (x: number, y: number) => V(x, y, 0.12), sw = remap(t, W.sweats - 0.2, W.sweats + 0.1), ey = remap(t, W.eyes - 0.05, W.eyes + 0.3), no = remap(t, W.nose, W.nose + 0.25);
        if (sw > 0) f.world.drops(0, 22, t, 1.1, (u, i) => { const s = i % 2 ? 1 : -1, r = 0.3 + 0.03 * (i % 3); const a = 0.2 + 1.1 * ((i * 0.7549) % 1); return [F(s * (r * Math.cos(a) + 0.35 * u), 1.52 + r * Math.sin(a) + 0.35 * u - 0.95 * u * u), sw * 0.95 * Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.1)), -s * 0.5]; });
        if (ey > 0) f.world.drops(22, 26, t, 1.5, (u, i) => { const s = i % 2 ? 1 : -1; return [F(s * (0.17 + 0.42 * u), 1.5 + 0.35 * u - 1.25 * u * u), ey * (0.8 + 0.7 * u), -s * (0.9 - 1.2 * u)]; });
        f.world.tap(V(0.0, 1.43, 0.16), 1.15 * easeOutCubic(no));
        if (no > 0.5) f.world.drops(48, 26, t, 2.2, (u, i) => [V(0.0 + 0.025 * Math.sin(i * 3), 1.32 - 1.3 * u * (0.5 + 0.5 * u), 0.19), 1.05, 0]);
        f.world.bird({ pos: V(-0.86, 1.03, -0.95), mood: Math.floor(t * 2.6) % 2 ? 'eat' : 'calm', size: 0.62 });
        f.put('mabel', V(0.95, 0, -0.75), { face: 'worried', arms: 'up', look: -1 });
      },
    },
    // ------------------------------------------------ and there was no fire
    {
      id: 'brain: no fire', a: N.hose, b: N.water, look: BRAIN_L, hand: 0.8,
      cam: path(BRAIN, [[N.hose, [0.5, 2.4, 5.5], [0.0, 2.2, -0.8], 50], [N.water, [0.0, 2.4, 5.0], [0.0, 2.2, -0.8], 50]]),
      act: (t, f) => {
        const on = t < W.isnt - 0.1;
        f.world.brain({ t, mode: 'temp' });
        f.world.op({ pos: P(BRAIN, -0.75, 0.98, -0.38), mood: on ? 'hose' : 'look', size: 1.4, rz: on ? wag(t, 18, 0.03) : 0 });
        f.world.drops(0, 60, t, 2.1, (u, i) => { const live = on || u > remap(t, W.isnt - 0.1, W.isnt + 0.4), a = ((i * 0.7549) % 1 - 0.5); return [P(BRAIN, -0.24 + 1.85 * u, 1.56 + 1.5 * u - 1.85 * u * u + 0.55 * a * u, -0.2 + 0.25 * Math.sin(i) * u), live ? 1.25 : 0, -1.0 + 1.6 * u]; });
        f.world.cat({ pos: P(BRAIN, 1.05, 1.05, -0.45), mood: 'brolly', size: 0.95 });
      },
    },
    // ------------------------------------------------ water, then milk
    {
      id: 'stall: water', a: N.water, b: N.spread, look: DAY_L, lookFn: (t) => mixL(DAY_L, HOT_L, smoothstep(W.nope - 0.1, W.nope + 0.1, t)), hand: 1.0,
      cam: (t) => shake(path(STALL, [[N.water, [0.35, 1.6, 4.0], [0.05, 1.45, 0], 50], [N.spread, [0.05, 1.6, 4.4], [0.08, 1.45, 0], 50]])(t), t, W.nope, 0.08, 4),
      act: (t, f) => {
        const no = t > W.nope - 0.05; f.world.stall({ t, empty: 1, dome: 0, plates: 5, glow: no ? 1 : 0 });
        if (no) f.world.fire(V(-0.12, 1.42, 0.25), V(0.95, 0.4, 0).normalize(), 1.25, easeOutCubic(remap(t, W.nope - 0.05, W.nope + 0.2)), t);
        f.put('otto', V(-0.42, 0, 0), { face: no ? 'shock' : 'sleepy', arms: no ? 'flail' : 'drink', phase: t * 1.2, skin: HOTSKIN, tilt: no ? 0 : -0.12, turn: no ? 0.4 : 0, shake: no ? 5 * Math.sin(t * 60) : 0 });
        f.put('mabel', V(0.86, 0, -0.45), { face: no ? 'shock' : 'worried', arms: 'down', look: -1 });
        f.world.bird({ pos: V(0.5, 0, 0.7), mood: no ? 'blink' : 'calm', size: 0.72 });
      },
    },
    {
      id: 'mouth: water spreads it', a: N.spread, b: N.milk, look: MOUTH_L, hand: 0.8,
      cam: path(MOUTH, [[N.spread, [-0.6, 2.3, 4.9], [0.0, 1.2, -0.5], 50], [N.milk, [0.1, 2.3, 4.7], [0.0, 1.2, -0.5], 50]]),
      act: (t, f) => {
        const lv = 0.98 * smoothstep(N.spread - 0.5, W.spreads, t); f.world.mouth({ t, on: 1 + 3.6 * remap(t, W.just, N.milk - 0.1), water: lv, pourW: true });
        [[-0.5, -0.1], [0.2, 0.05], [0.0, -0.25], [-0.3, 0.3], [0.5, -0.1], [0.05, 0.35]].forEach(([x, z], i) => { const k = easeInOutSine(remap(t, W.cap1 + 0.7, W.spreads + 0.7)), X = lerp(x, [-1.35, 1.3, 0.0, -0.75, 0.72, 0.1][i], k), Z = lerp(z, [0.3, 0.5, -0.1, 1.0, 1.15, 0.8][i], k); f.world.imp(i, { pos: P(MOUTH, X, Math.max(tongueY(X, Z), lv - 0.13 + 0.05 * Math.sin(t * 4 + i * 1.7)), Z), mood: 'ring', size: 0.66, rz: 0.1 * Math.sin(t * 3 + i) }); });
      },
    },
    {
      id: 'mouth: milk', a: N.milk, b: N.dont, look: MOUTH_L, hand: 0.8,
      cam: path(MOUTH, [[N.milk, [0.1, 2.3, 4.7], [0.0, 1.2, -0.5], 50], [N.dont, [0.0, 2.2, 4.3], [0.0, 1.15, -0.4], 50]]),
      act: (t, f) => {
        const lv = 0.98 * smoothstep(N.milk - 0.6, N.milk + 0.5, t), hug = W.grab; f.world.mouth({ t, on: 4.6 * (1 - remap(t, W.grab, N.dont - 0.2)), milk: lv, pourM: t < W.prot });
        [[-1.15, 0.35], [-0.4, 0.75], [0.4, 0.35], [1.12, 0.8]].forEach(([x, z], i) => { const h = t > hug + i * 0.16 - 0.1, y = lv - 0.13 + 0.05 * Math.sin(t * 3 + i * 1.7), k = easeOutCubic(remap(t, W.milk + 0.4 + i * 0.12, hug + i * 0.16)); f.world.imp(i, { pos: P(MOUTH, x, y, z), mood: h ? 'caught' : 'ring', size: h ? 0.5 : 0.6 }); f.world.blob(i, { pos: P(MOUTH, x + (1 - k) * (i < 2 ? -1.3 : 1.3), y - 0.05, z - 0.06), mood: h ? 'hug' : 'smile', size: h ? 0.88 : 0.7, rz: wag(t + i, 5, 0.06) }); });
        f.world.label({ text: 'PROTEINS', pos: P(MOUTH, 0, 2.72, 0.2), k: LBL(t, W.prot), size: 0.2 });
      },
    },
    // ------------------------------------------------ don't
    {
      id: 'stall: do not copy (short)', a: N.dont, b: N.ward, look: DAY_L, hand: 0.8,
      cam: path(STALL, [[N.dont, [0.3, 1.5, 4.5], [0.05, 1.45, 0], 50], [N.ward, [0.1, 1.5, 4.0], [0.05, 1.45, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 5 });
        f.put('mabel', V(0.42, 0, 0.35), { face: 'angry', arms: 'cross', talk: talk(t), look: 0 });
        f.put('otto', V(-0.6, 0, -0.2), { face: 'worried', arms: 'down', skin: blush(0.85), look: 0.8 });
        f.world.bird({ pos: V(1.02, 1.03, -0.95), mood: 'calm', size: 0.6, flip: true });
        f.world.label({ text: "DON'T TRY THIS", pos: V(0.05, 2.2, 0.5), k: LBL(t, W.but + 0.25), size: 0.165 });
      },
    },
    {
      id: 'ward: the hospital', a: N.ward, b: N.joy, look: WARD_L, hand: 0.8,
      cam: path(WARD, [[N.ward, [-0.7, 2.2, 5.6], [0.0, 1.95, -0.4], 50], [N.joy, [0.1, 2.15, 5.1], [0.05, 1.95, -0.4], 50]]),
      act: (t, f) => {
        f.world.ward({ t });
        f.world.bird({ pos: P(WARD, 1.05, 0.95, 0.1), mood: 'nurse', size: 1.05, flip: true, rz: wag(t, 3) });
      },
    },
    // ------------------------------------------------ the brain's own painkillers
    {
      id: 'brain: endorphins', a: N.joy, b: N.love, look: BRAIN_L, lookFn: (t) => mixL(BRAIN_L, BRAIN_J, smoothstep(W.makes - 0.3, W.pain + 0.2, t)), hand: 0.8,
      cam: path(BRAIN, [[N.joy, [-0.5, 2.3, 5.0], [0.15, 2.15, -0.6], 50], [W.pain, [0.1, 2.4, 5.0], [0.1, 2.3, -0.6], 50], [N.love, [0.1, 2.6, 5.9], [0.0, 2.75, -0.8], 50]]),
      act: (t, f) => {
        const go = t > W.pain - 0.15; f.world.brain({ t, mode: go ? 'joy' : 'temp', joy: Math.max(0.01, remap(t, W.pain - 0.1, W.endo + 0.6)) });
        f.world.op({ pos: P(BRAIN, -0.62, 0.98 + (go ? 0.08 * Math.abs(Math.sin(t * 8)) : 0), -0.38), mood: go ? 'happy' : 'look', size: 1.4, rz: wag(t, 6, 0.05) });
        f.world.cat({ pos: P(BRAIN, -1.6, 0, 0.35), mood: 'sleep', size: 0.8, sy: 1 + 0.03 * Math.sin(t * 3) });
        f.world.label({ text: 'ENDORPHINS', pos: P(BRAIN, 0.0, 4.2, 1.0), k: LBL(t, W.endo), size: 0.2, dim: 0.6 });
      },
    },
    {
      id: 'stall: some love it', a: N.love, b: N.parrot, look: EVE_L, hand: 0.8,
      cam: path(STALL, [[N.love, [0.5, 1.7, 5.0], [0.05, 1.65, 0], 50], [N.parrot, [0.0, 1.65, 4.6], [0.05, 1.6, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 6, hearts: remap(t, N.love, N.love + 0.3) });
        f.put('otto', V(-0.35, 0, 0), { face: 'laugh', arms: 'up', skin: blush(0.5), tilt: 0.12 * Math.sin(t * 5), lean: 0.05 * Math.sin(t * 5), look: 0 });
        f.world.bird({ pos: V(0.32, 1.03, -0.85), mood: Math.floor(t * 4) % 2 ? 'eat' : 'calm', size: 0.95 });
      },
    },
    // ------------------------------------------------ the parrot
    {
      id: 'stall: the parrot', a: N.parrot, b: N.jungle, look: EVE_L, hand: 0.6,
      cam: path(STALL, [[N.parrot, [0.65, 1.7, 2.2], [0.5, 1.42, -0.95], 50], [N.jungle, [0.6, 1.65, 1.6], [0.5, 1.4, -0.95], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 7, jug: false });
        f.put('otto', V(-0.35, 0, 0), { face: 'laugh', arms: 'up', skin: blush(0.5), tilt: 0.12 * Math.sin(t * 5), lean: 0.05 * Math.sin(t * 5) });
        f.world.bird({ pos: V(0.32, 1.03, -0.85), mood: t < W.feels ? (Math.floor(t * 4) % 2 ? 'eat' : 'calm') : (t * 0.9) % 1 < 0.15 ? 'blink' : 'calm', size: 0.95 });
        f.world.label({ text: 'FEELS NOTHING', pos: V(0.5, 2.15, -0.6), k: LBL(t, W.nothing1), size: 0.108 });
      },
    },
    {
      id: 'jungle: no burn', a: N.jungle, b: N.valley, look: JUNGLE_L, hand: 0.8,
      cam: path(JUNGLE, [[N.jungle, [-0.7, 1.8, 5.2], [0.0, 1.55, 0], 50], [W.burn, [-0.1, 1.65, 4.8], [0.02, 1.5, 0], 50], [N.valley, [0.1, 1.7, 5.0], [0.05, 1.55, 0], 50]]),
      act: (t, f) => {
        const b = t > W.burn - 0.2; f.world.jungle({ t, mouse: b ? 'burn' : 'sniff', gone: t > W.birds + 0.6 ? (t > W.burn + 0.5 ? 4 : 2) : 0 });
        if (b) f.world.fire(P(JUNGLE, -0.64, 0.55, 0.6), V(-0.25, 1, 0).normalize(), 0.75, 0.55 * remap(t, W.burn - 0.2, W.burn), t);
        f.world.bird({ pos: P(JUNGLE, 0.12, 1.66, -0.1), mood: Math.floor(t * 2.6) % 2 ? 'eat' : 'calm', size: 1.05, rz: wag(t, 5) });
      },
    },
    {
      id: 'valley: far from home', a: N.valley, b: N.recap, look: VALLEY_L, hand: 0.8,
      cam: path(VALLEY, [[N.valley, [-0.6, 2.4, 6.6], [-0.1, 2.0, 0], 50], [N.recap, [0.2, 2.2, 6.2], [0.05, 1.75, 0], 50]]),
      act: (t, f) => {
        const x = -1.9 + (3.8 * (t - N.valley + 0.2)) / 2.1, hit = (X: number) => N.valley - 0.2 + (2.1 * (X + 1.9)) / 3.8;
        f.world.valley({ t, drop: [-1.05, -0.35, 0.42, 1.1].map((X) => Math.max(0, (t - hit(X)) / 0.6)) });
        f.world.bird({ pos: P(VALLEY, x < 0.35 ? x : 0.35 + 0.4 * (1 - Math.exp(-(x - 0.35) * 2.5)), 2.75 + 0.1 * Math.sin(t * 9), 0.3), mood: Math.floor(t * 7) % 2 ? 'flyA' : 'flyB', size: 1.35 });
        f.world.label({ text: 'SEEDS', pos: P(VALLEY, -0.45, 1.65, 1.2), k: LBL(t, W.seeds) * (1 - remap(t, W.far, W.far + 0.2)), size: 0.2 });
      },
    },
    // ------------------------------------------------ so
    {
      id: 'stall: so what happens', a: N.recap, b: N.truck, look: EVE_L, lookFn: (t) => mixL(EVE_L, HOT_L, 0.5), hand: 1.0,
      cam: path(STALL, [[N.recap, [-0.5, 1.75, 5.2], [0.1, 1.5, 0], 50], [N.truck, [0.0, 1.65, 5.6], [0.1, 1.55, 0], 50]]),
      act: (t, f) => {
        f.world.stall({ t, glow: 1, empty: 1, dome: 0, plates: 7 });
        blaze(t, f, 0.9);
        f.put('mabel', V(0.9, 0, 0.35), { face: 'laugh', arms: 'lever', phase: 0.15, grip: 'marsh', look: 0.8, turn: 0.3 }, true);
        f.world.bird({ pos: V(0.22, 0, 0.95), mood: 'eat', size: 0.62, rz: wag(t, 8) });
      },
    },
    {
      id: 'stall: the fire department', a: N.truck, b: N.more, look: EVE_L, hand: 0.9,
      cam: path(STALL, [[N.truck, [0.0, 1.65, 5.6], [0.1, 1.55, 0], 50], [W.dept, [0.35, 1.7, 6.1], [0.12, 1.6, 0], 50], [N.more, [0.1, 1.65, 5.7], [0.1, 1.5, 0], 50]]),
      act: (t, f) => {
        const wet = remap(t, W.dept - 0.2, W.dept + 0.15), out = t > W.dept + 0.3, calm = t > W.nothing2 - 0.15;
        f.world.stall({ t, empty: 1, dome: 0, plates: 7, truck: easeOutCubic(remap(t, N.truck, W.dept - 0.1)), glow: out ? 0 : 0.35 });
        if (t < N.truck + 0.5) f.put('mabel', V(lerp(0.9, 2.3, easeInOutSine(remap(t, N.truck - 0.25, N.truck + 0.4))), 0, 0.35), { face: 'shock', arms: 'flail', phase: t, look: 1, turn: 0.4 });
        if (!out) f.world.fire(V(-0.42, 1.4, 0.25), V(0.97, 0.24, 0).normalize(), 1.5, 0.9 * (1 - wet), t);
        f.put('otto', V(-0.72, 0, 0.05), { face: calm ? 'neutral' : 'shock', arms: calm ? 'down' : 'flail', phase: t * 1.2, skin: blush(out ? 1 - 0.75 * remap(t, W.dept + 0.3, W.nothing2) : 1), look: 0.8, turn: 0.4, shake: calm ? 0 : 4 * Math.sin(t * 55) });
        f.world.op({ pos: V(lerp(2.6, 0.86, easeOutCubic(remap(t, N.truck + 0.35, W.calls + 0.35))), 0, 0.1), mood: 'hose', size: 1.6, flip: true, rz: calm ? 0 : wag(t, 20, 0.025) });
        if (wet > 0) f.world.drops(0, 70, t, 2.0, (u, i) => { const a = (i * 0.7549) % 1 - 0.5; return [V(0.42 - 1.05 * u, 0.62 + 1.75 * u - 0.75 * u * u + 0.6 * a * u, 0.25 + 0.2 * Math.sin(i)), (calm && u < remap(t, W.nothing2 - 0.15, W.nothing2 + 0.3) ? 0 : 1.15) * wet, 0.9 + 0.9 * u]; });
        f.world.bird({ pos: V(0.15, 0, 0.95), mood: 'calm', size: 0.62 });
      },
    },
    {
      id: 'stall: seconds', a: N.more, b: W.end, look: EVE_L, hand: 0.7,
      cam: path(STALL, [[N.more, [0.4, 1.7, 3.6], [0.06, 1.4, -0.6], 50], [W.seconds, [0.12, 1.65, 3.0], [0.05, 1.36, -0.7], 50], [W.end, [0.08, 1.65, 2.9], [0.05, 1.36, -0.7], 50]]),
      act: (t, f) => {
        f.world.stall({ t, empty: 1, dome: 0, plates: 7, truck: 1 });
        const m = t > W.asks - 0.15; f.world.bird({ pos: V(0.02, 1.03, -0.7), mood: m ? 'more' : 'calm', size: 1.05 * (m ? 1 + 0.05 * Math.sin(Math.min(1, (t - W.asks + 0.15) * 4) * Math.PI) : 1), rz: wag(t, 4) });
        f.put('otto', V(-0.72, 0, -0.45), { face: m ? 'shock' : 'neutral', arms: m ? 'show' : 'down', look: 1, turn: 0.35, frizz: 0.6, skin: blush(0.25) });
        f.put('mabel', V(0.82, 0, -0.5), { face: m ? 'shock' : 'neutral', arms: 'hips', look: -1, turn: -0.3 });
      },
    },
  ];
  joinAt(S, 'brain: one', N.fire, 0.3);
  joinAt(S, 'stall: the whole', N.wait, 0.4);
  joinAt(S, 'stall: the whole', N.boom, 0.24);
  joinAt(S, 'mouth: water', N.milk, 0.5);
  joinAt(S, 'stall: some', N.parrot, 0.6);
  joinAt(S, 'stall: so what', N.truck, 0.4);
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

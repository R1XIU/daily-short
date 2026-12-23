// "What happens if you race a T. rex?": Otto lines up against a full-grown T. rex, freezes, is seen anyway, runs, and
// wins: she is so heavy that she may never have truly run. Then her long-legged teenager steps out of the bushes (an
// original story, cast and dinosaur: PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the tunnel
// film's: Shot, join(), the camera helpers, the motion blur, the ink pass and the grade. Every time comes from W.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BEACH, buildWorld, BUSH, CINEMA, FOREST, LAB, MEADOW, ROAD, SCALES, TRACK, World, XRAY } from './world';
import { BEACH_L, CINEMA_L, EnvKind, FOREST_L, LAB_L, Look, MEADOW_L, ROAD_L, SCALES_L, skyLight, TRACK_L, TRIM, XRAY_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`trex: no shot "${id}" with a shot after it to join`);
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


/** one number moved from p to q between a and b, eased */
const move1 = (t: number, a: number, b: number, p: number, q: number) => lerp(p, q, easeInOutSine(remap(t, a, b)));

// ---------------------------------------------------------------- the words we cut on
const WORDS = words as Word[];
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`trex: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
const L = 0.06; // cuts land this much before the word
export const W = {
  rex0: at('T. rex'), might: at('might'), win: at('win'), see: at('See'), eight: at('eight'), as: at('as'), six: at('six'), cars: at('cars'),
  otto: at('Otto'), read: at('read'), mabel: at('Mabel'), drops: at('drops'), flag: at('flag'), dino: at('dinosaur'), roars: at('roars'), and0: at('and'), freezes: at('freezes'),
  inn: at('In'), movies: at('movies'), cant: at("can't"), move: at('move'), but: at('But'), eyes: at('eyes'), forward: at('forward'), hawks: at("hawk's"),
  so0: at('so'), saw: at('saw'), fine: at('fine'), otto1: at('Otto', 1), runs: at('runs'), surely: at('Surely'), catches: at('catches'), in1: at('in'), three: at('three'), steps: at('steps'),
  heres: at("Here's"), problem: at('problem'), when: at('When'), run: at('run'), both: at('both'), leave: at('leave'), every: at('every'), landing: at('landing'), hits: at('hits'), twice: at('twice'), weight: at('weight'),
  at8: at('At'), brk: at('break'), bones: at('bones'), so2: at('So', 1), scientists: at('scientists'), never: at('never'), ran: at('ran'), all: at('all'),
  it2: at('It'), walked: at('walked'), one: at('one'), ground1: at('ground', 1), at2: at('at', 1), twenty: at('twenty'),
  other: at('Other'), closer: at('closer'), forty: at('forty'), so3: at('so', 1), cocky: at('cocky'), but1: at('But', 1), sprint: at('sprint'), t25: at('twenty-five'), least: at('least'), few: at('few'),
  and3: at('And'), even: at('even'), turn: at('turn'), second: at('second'), two: at('two'), otto2: at('Otto', 2), zig: at('zigzags'), and4: at('and', 2), dives: at('dives'), finish: at('finish'), first: at('first'),
  then: at('Then'), shake: at('shake'), its: at("It's"), teen: at('teenager'), young: at('Young'), light: at('light'), long: at('long', 1), legs: at('legs', 1), and5: at('and', 3), lot: at('lot'), faster: at('faster'),
  so4: at('So', 3), happens: at('happens'), you: at('You'), beat: at('beat'), mother: at('mother'), just: at('Just'), kids: at('kids'), kids0: at('kids') - 0.08,
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.2, b = 0.4) => smoothstep(w - a, w + b, t); // labels grow in
const FRONT = -Math.PI / 2; // the dinosaur faces the camera (+z)
const from = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
/** a runner's stride: legs, a hop, a lean, pumping arms */
const running = (t: number, rate = 3.0): { hop: number; pose: Partial<Pose> } => ({
  hop: 0.16 * Math.abs(Math.sin(t * rate * Math.PI * 2)),
  pose: { walk: t * rate, lean: 0.07 * Math.sin(t * rate * Math.PI * 2), tilt: 0.06 * Math.sin(t * rate * Math.PI * 2 + 1) },
});
const talk = (t: number) => [1, 2, 3, 2, 4, 2][Math.floor(t * 9) % 6];
const REXV = 5.5; // m/s: 20 km/h

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto and a T. rex, neck and neck, straight at us
    {
      id: 'hook: the race',
      a: 0, b: W.rex0 + 0.22, look: TRACK_L, hand: 1.1,
      cam: (t) => { const z = 6 * t; return { pos: from(TRACK, 0.25, 0.75, z + lerp(4.3, 3.7, t)), tgt: from(TRACK, 0.05, 2.15, z), fov: 60 }; },
      act: (t, f) => {
        const z = 6 * t, r = running(t);
        f.world.rex({ pos: from(TRACK, 0.95, 0, z - 6.6), ry: FRONT, t, gait: 'walk', dist: z + 1, jaw: 0.55 + 0.25 * Math.sin(t * 9), neck: -0.55, yaw: -0.08, brow: 0.7, look: [0.3, -0.4], pump: 1, lid: 0.1 });
        f.world.dust([-0.3, 0, 0.3, 0.6].map((t0) => ({ p: from(TRACK, -0.6, 0, 6 * t0 - 0.2), t0, k: 0.8 })), t);
        f.put('otto', from(TRACK, -0.45, r.hop, z), { face: 'laugh', arms: 'up', look: 0.4, ...r.pose }, false);
      },
    },
    // ------------------------------------------------ ...you might actually win: the podium
    {
      id: 'the podium',
      a: W.rex0 + 0.22, b: W.see - L, look: BEACH_L, hand: 0.6,
      cam: (t) => ({ pos: from(BEACH, move1(t, W.rex0, W.see, 0.3, -0.3), 1.5, move1(t, W.rex0, W.see, 12.4, 11.2)), tgt: from(BEACH, -0.2, 1.6, 1), fov: 50 }),
      act: (t, f) => {
        f.world.podium(true); f.world.arch(false);
        f.world.rex({ pos: from(BEACH, 1.0, 0, -4.7), ry: FRONT, t, neck: -0.72, crouch: 0.5, brow: 1, lid: 0.45, look: [0.8, -0.2], yaw: -0.12, pitch: -0.05, jaw: 0.02 });
        const j = 0.22 * Math.abs(Math.sin((t - W.might) * 6.5));
        f.put('otto', from(BEACH, -0.95, 0.9 + j, 2.05), { face: 'laugh', arms: 'up', look: 0.2 }, false);
        f.put('mabel', from(BEACH, -1.78, 0, 2.8), { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, false);
      },
    },
    // ------------------------------------------------ eight tonnes: six small cars
    {
      id: 'the scales',
      a: W.see - L, b: W.otto - L, look: SCALES_L, hand: 0.5,
      cam: keyPath([
        K(W.see - L, from(SCALES, -3.6, 3.4, 15.5), from(SCALES, -2.6, 5.0, 0), 46),
        K(W.eight, from(SCALES, -2.4, 3.6, 18), from(SCALES, -1.9, 4.9, 0), 46),
        K(W.six, from(SCALES, 0.4, 4.2, 24.5), from(SCALES, 0, 4.4, 0), 46),
        K(W.otto - L, from(SCALES, 0.6, 4.0, 23.6), from(SCALES, 0, 4.4, 0), 46),
      ]),
      act: (t, f) => {
        const n = 6.2 * remap(t, W.as - 0.1, W.cars + 0.1);
        const tilt = 1 - smoothstep(W.six - 0.3, W.cars + 0.2, t) * 1.0 + 0.12 * Math.exp(-Math.max(0, t - W.cars) * 4) * Math.sin((t - W.cars) * 14) * (t > W.cars ? 1 : 0);
        f.world.scales({ tilt, cars: n, t });
        const y = 1.85 + 0.26 - 2.95 * Math.sin(0.16 * tilt);
        f.world.rex({ pos: from(SCALES, -2.95, y, -0.1), ry: FRONT, t, neck: -0.1 + 0.1 * Math.sin(t * 1.4), yaw: 0.35 * smoothstep(W.as, W.six, t), brow: t > W.as ? -0.7 : 0.1, look: [t > W.as ? -0.9 : 0, -0.3], lid: 0.12, sway: 0.4 });
        f.world.label({ text: '8 TONNES', pos: from(SCALES, -1.9, y + 7.9, 0.5), k: LBL(t, W.eight), size: 0.55, dim: 0.9 });
        f.world.label2({ text: '6 CARS', pos: from(SCALES, 2.7, 7.3, 0.5), k: LBL(t, W.six + 0.1), size: 0.5, dim: 0.9 });
      },
    },
    // ------------------------------------------------ the start line: Otto hasn't read that part; Mabel drops the flag
    {
      id: 'the start line',
      a: W.otto - L, b: W.dino - L, look: TRACK_L, hand: 0.7,
      cam: keyPath([
        K(W.otto - L, from(TRACK, -1.2, 1.3, 6.6), from(TRACK, -1.2, 2.25, 0), 56),
        K(W.mabel - 0.25, from(TRACK, -1.4, 1.35, 6.2), from(TRACK, -1.35, 2.2, 0), 56),
        K(W.drops - 0.1, from(TRACK, -3.0, 1.4, 5.7), from(TRACK, -4.0, 1.5, 0.8), 50),
        K(W.dino - L, from(TRACK, -3.0, 1.4, 5.5), from(TRACK, -4.0, 1.45, 0.8), 50),
      ]),
      act: (t, f) => {
        const low = 0.5 + 0.5 * Math.sin(t * 1.2);
        f.world.rex({ pos: from(TRACK, -0.35, 0, -5.4), ry: FRONT, t, neck: -0.7 - 0.12 * low, crouch: 0.4, yaw: -0.25, brow: 0.6, look: [0.8, -0.5], jaw: 0.12 + 0.06 * Math.sin(t * 5), lid: 0.25 });
        const st = t > W.read ? 'cross' : 'hips';
        f.put('otto', from(TRACK, -2.5, 0, 0.2), { face: t > W.read ? 'smirk' : 'smug', arms: st, armsFrom: 'hips', armsK: smoothstep(W.read, W.read + 0.35, t), look: 0.3, lean: 0.05 * Math.sin(t * 5) }, false);
        const d = smoothstep(W.drops + 0.05, W.flag + 0.12, t);
        const mp = from(TRACK, -4.45, 0, 1.0);
        const k = MABEL_H / 832;
        const e = d * d * (3 - 2 * d);
        const hx = lerp(180, 112, e), hy = lerp(208, 654, e);
        f.world.flag({ pos: mp.clone().add(V(hx * k, (1000 - hy) * k, 0.08)), rz: lerp(0.25 + 0.12 * Math.sin(t * 6), -1.75, e), t });
        f.put('mabel', mp, { face: d > 0.5 ? 'laugh' : 'determined', arms: 'down', armsFrom: 'up', armsK: d, look: 0.5, talk: t > W.drops && t < W.flag ? talk(t) : undefined }, false);
      },
    },
    // ------------------------------------------------ the roar
    {
      id: 'the roar (short)',
      a: W.dino - L, b: W.and0 - L, look: TRACK_L, hand: 1.0,
      cam: (t) => shake({ pos: from(TRACK, 1.0, 3.3, move1(t, W.dino, W.and0, 5.4, 4.5)), tgt: from(TRACK, 1.75, 4.35, -1.5), fov: 56 }, t, W.roars - 0.05, 0.07, 1.5, 16),
      act: (t, f) => {
        const k = smoothstep(W.dino + 0.1, W.roars + 0.08, t);
        f.world.rex({ pos: from(TRACK, 1.9, 0, -5.2), ry: FRONT, t, neck: lerp(-0.1, -0.32, k), jaw: 0.1 + 0.72 * k + 0.05 * Math.sin(t * 60) * k, pitch: 0.18 * k, brow: 1, lid: 0.3 * k, roll: 0.08 * Math.sin(t * 24) * k, yaw: -0.18, sway: 0.7 });
      },
    },
    // ------------------------------------------------ ...and he freezes, her nose beside him
    {
      id: 'he freezes',
      a: W.and0 - L, b: W.inn - 0.27, look: TRACK_L, hand: 0.4,
      cam: (t) => ({ pos: from(TRACK, move1(t, W.and0, W.inn, -1.4, -1.6), 1.45, move1(t, W.and0, W.inn, 5.4, 4.7)), tgt: from(TRACK, -1.75, 1.85, 0), fov: 56 }),
      act: (t, f) => {
        const s = Math.sin(t * 7);
        f.world.rex({ pos: from(TRACK, -0.75, 0, -5.7), ry: FRONT, t, neck: -1.0 + 0.05 * s, crouch: 0.95, yaw: -0.3, look: [0.9, 0], brow: 0.3, lid: 0.2, jaw: 0.05 + 0.05 * s, pitch: 0.05 * s });
        f.put('otto', from(TRACK, -2.5, 0, 0.3), { face: 'shock', arms: 'down', look: 0.0, shake: 2.5 * Math.sin(t * 60), emanata: 0.9 }, false);
      },
    },
    // ------------------------------------------------ in the movies it can't see you if you don't move
    {
      id: 'the movies',
      a: W.inn - 0.27, b: W.but - L, look: CINEMA_L, hand: 0.5,
      cam: (t) => ({ pos: from(CINEMA, move1(t, W.inn, W.but, 0.9, 0.2), 2.1, move1(t, W.inn, W.but, 12.6, 10.9)), tgt: from(CINEMA, 0, 3.35, 0), fov: 50 }),
      act: (t, f) => {
        f.world.cinema(Math.floor((t - W.inn) / 1.05) % 2, t);
        f.put('mabel', from(CINEMA, -1.3, 0, 3.4), { face: 'smug', arms: t > W.movies ? 'point' : 'hips', armsFrom: 'hips', armsK: smoothstep(W.movies - 0.1, W.movies + 0.25, t), look: 0.5, talk: talk(t) }, false);
        f.put('otto', from(CINEMA, 1.3, 0, 3.4), { face: 'neutral', arms: 'down', look: -0.6, tilt: -0.08 }, false);
      },
    },
    // ------------------------------------------------ but its eyes faced forward, like a hawk's
    {
      id: 'eyes like a hawk',
      a: W.but - L, b: W.so0 - L, look: TRACK_L, hand: 0.6,
      cam: (t) => ({ pos: from(TRACK, move1(t, W.but, W.so0, 0.9, 0.3), 5.3, move1(t, W.but, W.so0, 7.6, 6.2)), tgt: from(TRACK, 0.0, 5.55, 0), fov: 46 }),
      act: (t, f) => {
        const blink = 1 - smoothstep(W.eyes - 0.15, W.eyes + 0.2, t);
        const r = f.world.rex({ pos: from(TRACK, 0, 0, -4.2), ry: FRONT, t, neck: -0.08, lid: 0.05 + 0.6 * blink, brow: 0.35, look: [0, -0.1], jaw: 0.02 });
        const top = r.head.localToWorld(V(0.02, 0.8, 0));
        // the hawk glides in with its wings spread, lands on her head and folds them
        const u = easeInOutCubic(remap(t, W.but - 0.05, W.forward + 0.3)), fold = smoothstep(W.forward + 0.3, W.forward + 0.6, t);
        f.world.hawk({ pos: top.add(V(4.9 * (1 - u), 1.7 * (1 - u) ** 1.5, 0)), ry: FRONT, t, tilt: 0.15 * Math.sin(t * 2), wing: 1 - fold, bank: 0.3 * (1 - u) });
      },
    },
    // ------------------------------------------------ so it probably saw him just fine
    {
      id: 'it sees him',
      a: W.so0 - L, b: W.runs - 0.2, look: TRACK_L, hand: 0.6,
      cam: (t) => ({ pos: from(TRACK, move1(t, W.so0, W.runs, -1.3, -1.0), 4.0, move1(t, W.so0, W.runs, -4.0, -3.0)), tgt: from(TRACK, -0.1, 2.0, 4), fov: 54 }),
      act: (t, f) => {
        const r = f.world.rex({ pos: from(TRACK, 0.95, 0, -4.4), ry: FRONT, t, neck: -0.95, crouch: 1.0, look: [0.4, 0], brow: 0.5, yaw: -0.3, jaw: 0.04 });
        const op = from(TRACK, -0.75, 0, 4.4);
        const eyes = [-1, 1].map((s) => r.head.localToWorld(V(0.5, 0.72, s * 0.45)));
        f.world.beams({ a: eyes, b: op.clone().add(V(0, 1.1, 0)), k: smoothstep(W.saw - 0.5, W.saw, t) });
        const seen = t > W.saw;
        f.put('otto', op, { face: seen ? 'worried' : 'shock', arms: seen ? 'wave' : 'down', phase: t * 0.8, armsFrom: 'down', armsK: smoothstep(W.saw, W.saw + 0.3, t), look: 0.2, emanata: seen ? 0.8 : 0, shake: seen ? 0 : 2 * Math.sin(t * 60) }, false);
      },
    },
    // ------------------------------------------------ so Otto runs
    {
      id: 'Otto runs (short)',
      a: W.runs - 0.2, b: W.surely - L, look: TRACK_L, hand: 1.1,
      cam: (t) => ({ pos: from(TRACK, 1.0, 0.7, lerp(5.6, 9.0, remap(t, W.runs - 0.2, W.surely))), tgt: from(TRACK, -0.5, 1.6, lerp(0.6, 4.8, remap(t, W.runs - 0.2, W.surely))), fov: 54 }),
      act: (t, f) => {
        const u = Math.max(0, t - W.runs + 0.12), z = 1.0 + 6.4 * u * u + 1.2 * u;
        const r = running(t, 3.4);
        f.world.rex({ pos: from(TRACK, 1.0, 0, -7.0 + 1.5 * u), ry: FRONT, t, gait: 'walk', dist: 1.5 * u, neck: -0.5, jaw: 0.4 * u, brow: 0.8, look: [0.4, -0.3], pump: 0.6 });
        f.world.dust([0, 0.14, 0.28, 0.42, 0.56].map((d) => ({ p: from(TRACK, -0.7, 0, 0.8 + 6.4 * d * d + 1.0 * d), t0: W.runs - 0.12 + d, k: 1.0 })), t);
        f.put('otto', from(TRACK, -0.7, r.hop, z), { face: 'shock', arms: 'flail', phase: t * 0.8, ...r.pose, emanata: 0.6 }, false);
      },
    },
    // ------------------------------------------------ surely it catches him in three steps?
    {
      id: 'the forest chase',
      a: W.surely - L, b: W.heres - L, look: FOREST_L, hand: 1.1,
      cam: (t) => { const z = REXV * (t - W.surely); let c: Cam = { pos: from(FOREST, move1(t, W.surely, W.heres, 1.2, 0.5), 0.95, -14 + z + move1(t, W.surely, W.heres, 5.6, 4.9)), tgt: from(FOREST, 0.15, 2.7, -14 + z - 2), fov: 58 }; for (const w of [W.in1, W.three, W.steps]) c = shake(c, t, w, 0.1, 9, 24); return c; },
      act: (t, f) => {
        const d = REXV * (t - W.surely), z = -14 + d, r = running(t, 3.2);
        const rx = f.world.rex({ pos: from(FOREST, 0.95, 0, z - 8.6), ry: FRONT, t, gait: 'walk', dist: d + 1.0, neck: -0.5, jaw: 0.35 + 0.2 * Math.sin(t * 7), brow: 0.9, look: [0.3, -0.4], pump: 1 });
        f.world.dust([W.catches, W.in1, W.three, W.steps].map((w, i) => ({ p: from(FOREST, 0.95 + (i % 2 ? 0.55 : -0.55), 0, -14 + REXV * (w - W.surely) - 6.9), t0: w, k: 1.6 })), t);
        void rx;
        const n = t > W.steps - 0.05 ? 3 : t > W.three - 0.05 ? 2 : 1;
        const w0 = [W.in1, W.three, W.steps][n - 1];
        f.world.label({ text: String(n), pos: from(FOREST, -1.5, 4.3, z - 4), k: smoothstep(w0 - 0.05, w0 + 0.16, t), size: 0.75, dim: 0.95 });
        f.put('otto', from(FOREST, -0.6, r.hop, z), { face: t < W.three ? 'worried' : 'shock', arms: 'flail', phase: t * 0.7, look: 0.3, emanata: 0.7, ...r.pose }, false);
      },
    },
    // ------------------------------------------------ the problem: both feet leave the ground; each landing is 2x your weight
    {
      id: 'the treadmill',
      a: W.heres - L, b: W.at8 - L, look: LAB_L, hand: 0.6,
      cam: keyPath([
        K(W.heres - L, from(LAB, -0.8, 1.45, 5.5), from(LAB, -0.5, 1.6, 0), 50),
        K(W.when - 0.1, from(LAB, -0.6, 1.4, 5.4), from(LAB, -0.4, 1.6, 0), 50),
        K(W.leave, from(LAB, 0.4, 1.0, 5.2), from(LAB, 0.25, 1.65, 0), 50),
        K(W.hits - 0.1, from(LAB, 0.9, 0.95, 4.9), from(LAB, 0.3, 1.5, 0), 50),
        K(W.at8 - L, from(LAB, 0.7, 0.9, 4.4), from(LAB, 0.3, 1.45, 0), 50),
      ]),
      act: (t, f) => {
        const T = 0.56; // one bound; the third word "landing" lands a foot
        const u = (((t - W.hits) / T) % 1 + 1) % 1;
        const on = smoothstep(W.when - 0.2, W.when + 0.3, t);
        // on "both your feet leave the ground" he hangs in the air, and comes down on "landing"
        const slow = t > W.leave - 0.2 && t < W.hits, up = smoothstep(W.leave - 0.15, W.leave + 0.12, t), down = smoothstep(W.landing - 0.12, W.landing + 0.08, t);
        const air0 = u < 0.72 ? Math.sin((Math.PI * u) / 0.72) : 0;
        const air = slow ? lerp(air0 * (1 - up), 1, up) * (1 - down) : air0;
        const land = slow ? Math.sin(Math.PI * remap(t, W.landing + 0.02, W.landing + 0.32)) : u >= 0.72 ? Math.sin((Math.PI * (u - 0.72)) / 0.28) : 0;
        f.world.treadmill(-3.2 * Math.max(0, t - W.when + 0.2), land);
        f.put('otto', from(LAB, 0.35, 0.26 + 0.42 * air * on, 0.1), { face: t < W.every ? 'determined' : 'worried', arms: air > 0.3 ? 'flail' : 'shrug', phase: t * 0.6, walk: slow ? 0.25 : on > 0.1 ? ((t - W.hits) / T) * 0.5 : undefined, squash: 1 - 0.16 * land * on, look: 0.1, emanata: t > W.hits ? 0.6 * land : 0 }, false, { blob: air * on < 0.12 });
        f.put('mabel', from(LAB, -1.25, 0, 0.9), { face: t < W.when ? 'determined' : 'neutral', arms: 'raise', armsFrom: 'hips', armsK: smoothstep(W.problem - 0.2, W.problem + 0.15, t), look: 0.5, talk: t < W.when ? talk(t) : undefined }, true);
        f.world.label({ text: 'BOTH FEET UP', pos: from(LAB, 0.35, 2.95, 0.4), k: LBL(t, W.leave) * (1 - smoothstep(W.landing - 0.12, W.landing + 0.02, t)), size: 0.24, dim: 0.95 });
        f.world.label2({ text: '2X YOUR WEIGHT', pos: from(LAB, 0.32, 2.85, 0.4), k: LBL(t, W.twice), size: 0.165, dim: 0.95 });
        f.world.press({ pos: from(LAB, 1.02, 0.3 + 0.28 * (1 - land), 0.5), k: LBL(t, W.hits, 0.1, 0.25), size: 0.7 });
      },
    },
    // ------------------------------------------------ at eight tonnes, that might break the bones
    {
      id: 'the X-ray',
      a: W.at8 - L, b: W.so2 - L, look: XRAY_L, hand: 0.7,
      cam: (t) => shake(keyPath([
        K(W.at8 - L, from(XRAY, 5.6, 2.6, 17.5), from(XRAY, 1.3, 3.9, 0), 52),
        K(W.brk - 0.35, from(XRAY, 4.6, 2.3, 16), from(XRAY, 1.2, 3.7, 0), 52),
        K(W.brk + 0.15, from(XRAY, 1.6, 1.5, 6.4), from(XRAY, 0.15, 2.1, 0.5), 48),
        K(W.so2 - L, from(XRAY, 1.3, 1.5, 5.6), from(XRAY, 0.15, 2.05, 0.5), 48),
      ])(t), t, W.brk, 0.12, 6, 28),
      act: (t, f) => {
        const u = Math.min(t, W.brk) - W.brk + 0.12 * Math.max(0, t - W.brk);
        const d = 7 * u - 2.5 / 0.36 * 0.36; // foot 1 is planted when the word "break" lands
        f.world.xgrid(-d);
        const k = LBL(t, W.brk, 0.05, 0.2);
        f.world.xrex({ pos: from(XRAY, 0, 0, 0), ry: -0.75, t, gait: 'run', dist: d, crack: k * (0.85 + 0.15 * Math.sin(t * 20)), neck: -0.12 - 0.15 * k, jaw: 0.1 + 0.7 * k, sway: 0.4 });
      },
    },
    // ------------------------------------------------ so some scientists think an adult never really ran at all
    {
      id: 'no running',
      a: W.so2 - L, b: W.it2 - L, look: ROAD_L, hand: 0.6,
      cam: (t) => ({ pos: from(ROAD, move1(t, W.so2, W.it2, 0.5, 0.1), 1.6, move1(t, W.so2, W.it2, 10.0, 9.2)), tgt: from(ROAD, 0.1, 2.5, 0), fov: 54 }),
      act: (t, f) => {
        f.world.noRunning(true);
        const d = 4.2 * easeOutCubic(remap(t, W.so2 - 0.4, W.scientists + 0.5));
        const st = t > W.scientists + 0.5;
        const nod = smoothstep(W.never - 0.2, W.never + 0.3, t);
        f.world.rex({ pos: from(ROAD, 0.35, 0, -9.6 + d), ry: FRONT, t, band: true, gait: st ? 'stand' : 'walk', dist: d + 1.4, neck: lerp(-0.35, -0.82, nod), crouch: 0.35 * nod, yaw: -0.22 * nod, look: [0.8 * nod, -0.6 * nod], brow: lerp(0.4, -0.9, nod), lid: 0.15, jaw: 0.02, sway: 0.3 });
        f.put('mabel', from(ROAD, 1.3, 0, 1.4), { face: t > W.all ? 'smug' : 'determined', arms: t > W.never ? 'wiggle' : 'hips', phase: t * 0.5, look: -0.5, talk: t < W.all ? talk(t) : undefined }, true);
      },
    },
    // ------------------------------------------------ it power walked: one foot always on the ground
    {
      id: 'power walking',
      a: W.it2 - L, b: W.at2 - L, look: ROAD_L, hand: 0.6,
      cam: (t) => { const z = -5.4 + REXV * Math.max(0, t - W.it2); return { pos: from(ROAD, move1(t, W.it2, W.at2, -2.0, -2.0), move1(t, W.it2, W.at2, 1.1, 0.85), z + 13.6), tgt: from(ROAD, 1.0, 3.5, z + 1.5), fov: 54 }; },
      act: (t, f) => {
        const d = REXV * Math.max(0, t - W.it2), z = -5.4 + d, k = smoothstep(W.it2, W.it2 + 0.35, t);
        f.world.noRunning(true);
        if (t < W.it2 + 0.6) f.put('mabel', from(ROAD, 1.3 + 5.5 * smoothstep(W.it2, W.it2 + 0.6, t), 0.5 * Math.sin(Math.PI * remap(t, W.it2 + 0.05, W.it2 + 0.6)), 1.4), { face: 'shock', arms: 'up', look: -0.5 }, true);
        const r = f.world.rex({ pos: from(ROAD, lerp(0.35, 1.3, k), 0, z), crouch: 0.35 * (1 - k), ry: FRONT, t, gait: 'walk', dist: d + 5.6, band: true, pump: 1.6, neck: lerp(-0.82, -0.12, k) + 0.04 * Math.sin(t * 8), yaw: lerp(-0.22, -0.2, k), brow: lerp(-0.9, 0.55, k), look: [0, 0], lid: 0.2, roll: 0.06 * Math.sin(t * 8.5), sway: 0.6, jaw: 0.05 });
        if (r) {
          const i = r.down[0] && (!r.down[1] || r.feetW[0].z > r.feetW[1].z) ? 0 : 1;
          const p = r.feetW[i];
          f.world.ring({ pos: V(p.x, 0.1, p.z + 0.25), k: LBL(t, W.one, 0.2, 0.2), size: 0.95 });
        }
        f.world.label({ text: 'ONE FOOT DOWN', pos: from(ROAD, 1.05, 7.6, z + 3.5), k: LBL(t, W.one), size: 0.44, dim: 0.95 });
      },
    },
    // ------------------------------------------------ the speed sign: 20; other studies: 40, so don't get cocky
    {
      id: 'the speed sign',
      a: W.at2 - L, b: W.but1 - L, look: ROAD_L, hand: 0.6,
      cam: keyPath([
        K(W.at2 - L, from(ROAD, 0.2, 1.9, 9.8), from(ROAD, 0.5, 2.7, 0), 54),
        K(W.other, from(ROAD, 0.3, 1.8, 9.2), from(ROAD, 0.55, 2.6, 0), 54),
        K(W.so3 - 0.1, from(ROAD, 0.4, 1.75, 8.9), from(ROAD, 0.55, 2.55, 0), 54),
        K(W.cocky, from(ROAD, 0.5, 1.65, 8.8), from(ROAD, 0.6, 2.45, 0), 54),
        K(W.but1 - L, from(ROAD, 0.5, 1.65, 8.8), from(ROAD, 0.6, 2.45, 0), 54),
      ]),
      act: (t, f) => {
        const d = Math.min(REXV * (t - W.at2), 10.5 + 0.6 * (t - W.at2));
        const st = REXV * (t - W.at2) > 10.5;
        const forty = t > W.closer;
        f.world.speed(forty ? '40?' : '20', Math.exp(-Math.max(0, t - (forty ? W.closer : W.twenty)) * 5) * (t > W.twenty ? 1 : 0));
        f.world.rex({ pos: from(ROAD, -0.5, 0, -17.2 + d), ry: FRONT, t, gait: st ? 'walk' : 'walk', dist: d, band: true, pump: 1.2, neck: -0.2, brow: forty ? 0.2 : 0.5, lid: forty ? 0.4 : 0.15, yaw: 0.3 * smoothstep(W.other, W.closer, t), look: [-0.6 * smoothstep(W.other, W.closer, t), -0.3], jaw: forty ? 0.18 : 0.04 });
        const c = smoothstep(W.cocky - 0.1, W.cocky + 0.15, t);
        f.put('otto', from(ROAD, -0.62, 0, 2.2), { face: c > 0.5 ? 'shock' : t > W.other ? 'smug' : 'neutral', arms: c > 0.5 ? 'up' : 'cross', armsFrom: 'cross', armsK: c, look: c > 0.5 ? 0.8 : 0.2, lean: 0.06 * Math.sin(t * 3), emanata: c > 0.5 ? 0.8 : 0 }, false);
      },
    },
    // ------------------------------------------------ a fit person can sprint at 25, for a few seconds
    {
      id: 'Otto sprints',
      a: W.but1 - L, b: W.and3 - L, look: ROAD_L, hand: 0.8,
      cam: keyPath([
        K(W.but1 - L, from(ROAD, 0.0, 1.0, 9.6), from(ROAD, 0.55, 2.4, -1), 54),
        K(W.t25, from(ROAD, 0.2, 1.2, 9.2), from(ROAD, 0.55, 2.45, 0), 54),
        K(W.least, from(ROAD, 0.4, 1.35, 8.8), from(ROAD, 0.6, 2.35, 0), 54),
        K(W.and3 - L, from(ROAD, 0.4, 1.4, 8.3), from(ROAD, 0.6, 2.3, 0), 54),
      ]),
      act: (t, f) => {
        const t0 = W.least - 0.1;
        const z = t < t0 ? 2.2 - 6.94 * (t0 - t) : 2.2 + 0.5 * (1 - Math.exp(-(t - t0) * 5));
        const r = running(t, 3.6);
        const go = t < t0;
        f.world.speed('25', t > W.t25 ? Math.exp(-(t - W.t25) * 4) : 0);
        f.world.dust(Array.from({ length: 14 }, (_, i) => ({ p: from(ROAD, -0.45, 0, 2.2 - 6.94 * (0.15 * i + 0.05) - 0.3), t0: t0 - 0.15 * i, k: 0.8 })), t);
        f.put('otto', from(ROAD, -0.45, go ? r.hop : 0, z), go ? { face: 'determined', arms: 'flail', phase: t * 0.5, look: 0.2, ...r.pose } : { face: 'sleepy', arms: 'belly', look: 0, lean: 0.1 * Math.sin((t - t0) * 6), bob: 10 * Math.sin((t - t0) * 12), talk: Math.floor(t * 5) % 2 ? 4 : 2, emanata: 0.5 }, false);
      },
    },
    // ------------------------------------------------ with a body that long, even a small turn took a second or two
    {
      id: 'the slow turn',
      a: W.and3 - L, b: W.otto2 - L, look: MEADOW_L, hand: 0.5,
      cam: (t) => ({ pos: from(MEADOW, move1(t, W.and3, W.otto2, -1.2, 1.4), move1(t, W.and3, W.otto2, 17.5, 16), move1(t, W.and3, W.otto2, 14.5, 13.5)), tgt: from(MEADOW, 0.6, 0.5, 1.8), fov: 56 }),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.even - 0.1, W.two + 0.4));
        const tw = Math.sin(Math.PI * k);
        f.world.arc(LBL(t, W.even, 0.3, 0.6) * 1.01);
        f.world.rex({ pos: from(MEADOW, 0, 0, 0), ry: FRONT + (Math.PI / 4) * k, t, gait: k > 0.01 && k < 0.99 ? 'walk' : 'stand', dist: 2.0 * k + 0.4, bend: 0.28 * tw + 0.1 * Math.sin(t * 2), sway: 0.6, neck: -0.3, brow: 0.5, look: [0, -0.2] });
        f.world.label({ text: '1 TO 2 SECONDS', pos: from(MEADOW, 0.2, 6.5, -3.5), k: LBL(t, W.second), size: 0.62, dim: 0.72 });
      },
    },
    // ------------------------------------------------ so Otto zigzags
    {
      id: 'zigzag (short)',
      a: W.otto2 - L, b: W.and4 - L, look: { ...FOREST_L, shadow: [2000, -42, 20, 0] }, hand: 0.5,
      cam: (t) => { const z = -40 + 5.8 * (t - W.otto2); return { pos: from(FOREST, 0.2, 1.05, z + 5.6), tgt: from(FOREST, 0.05, 2.35, z - 2), fov: 60 }; },
      act: (t, f) => {
        const u = t - W.otto2, z = -40 + 5.8 * u, r = running(t, 3.6);
        const zig = (x: number) => (2 / Math.PI) * Math.asin(Math.sin(x)); // a triangle wave: sharp corners
        const x = 1.05 * zig(u * 6.2 + 0.6), xr = 0.45 * Math.sin(u * 6.2 - 1.1);
        f.world.rex({ pos: from(FOREST, xr, 0, z - 8.2), ry: FRONT + 0.1 * Math.cos(u * 6.2 - 1.1), t, gait: 'walk', dist: 5.5 * u, bend: -0.3 * Math.cos(u * 6.2 - 0.6), neck: -0.5, jaw: 0.35, brow: -0.6, look: [zig(u * 6.2) * -0.9, -0.3], roll: 0.15 * Math.sin(u * 6.2) });
        f.world.dust([0.1, 0.42, 0.9].map((d) => ({ p: from(FOREST, 1.05 * zig(d * 6.2 + 0.6), 0, -40 + 5.8 * d), t0: W.otto2 + d, k: 1.0 })), t);
        f.put('otto', from(FOREST, x, r.hop, z), { face: 'smirk', arms: 'flail', phase: t * 0.6, ...r.pose, lean: 0.22 * Math.sign(Math.cos(u * 6.2 + 0.6)) }, false);
      },
    },
    // ------------------------------------------------ and dives over the finish line first
    {
      id: 'the finish',
      a: W.and4 - L, b: W.then - L, look: BEACH_L, hand: 0.8,
      cam: (t) => ({ pos: from(BEACH, move1(t, W.and4, W.then, 1.4, 0.4), 1.15, move1(t, W.and4, W.then, 9.8, 9.6)), tgt: from(BEACH, 0, 1.75, 0), fov: 58 }),
      act: (t, f) => {
        const t0 = W.dives - 0.05, t1 = W.finish + 0.35; // take-off, landing
        const u = remap(t, t0, t1);
        const z = t < t0 ? -4.2 - 6.5 * (t0 - t) : lerp(-4.2, 1.5, u) + 0.9 * easeOutCubic(remap(t, t1, t1 + 0.4));
        const r = running(t, 3.6);
        f.world.tape(remap(t, W.finish - 0.02, W.finish + 0.6));
        const tilt = smoothstep(0, 0.35, u) * 1.25;
        const up = t > W.first ? smoothstep(W.first, W.first + 0.3, t) : 0;
        const d = Math.min(REXV * (t - W.and4), 7.5);
        f.world.rex({ pos: from(BEACH, 0.9, 0, -19 + d), ry: FRONT, t, gait: d < 7.5 ? 'walk' : 'stand', dist: d, neck: -0.45, jaw: d < 7.5 ? 0.4 : 0.1, brow: t > W.first ? -1 : 0.6, look: [0.3, -0.4] });
        const ph = t < t0 ? 0 : 1;
        f.world.dust([t1, t1 + 0.12, t1 + 0.24].map((w, i) => ({ p: from(BEACH, -0.35, 0, 1.6 + i * 0.35), t0: w, k: 1.2 })), t);
        f.put('otto', from(BEACH, -0.35, (ph ? lerp(0.95 + 1.15 * Math.sin(Math.PI * Math.min(1, u)), 0.5, u * u) : 0.95 + r.hop) - 0.0 + up * 0.45, z), { face: u >= 1 ? 'laugh' : ph ? 'determined' : 'worried', arms: 'up', ...(ph ? {} : r.pose), look: 0.2 }, false, { roll: -tilt * (1 - up), pivot: 0.95 });
        f.put('mabel', from(BEACH, 1.75, 0.12 * Math.abs(Math.sin(t * 8)) * (t > W.finish ? 1 : 0), 1.2), { face: 'laugh', arms: t > W.finish ? 'up' : 'wave', phase: t, look: -0.5 }, true);
      },
    },
    // ------------------------------------------------ then the bushes shake: it's her teenager, light, with long skinny legs (one take)
    {
      id: 'the teenager',
      a: W.then - L, b: W.and5 - L, look: BEACH_L, hand: 0.7,
      cam: keyPath([
        K(W.then - L, BUSH.clone().add(V(-1.3, 1.6, 9.4)), BUSH.clone().add(V(-0.8, 1.9, 0)), 50),
        K(W.shake + 0.2, BUSH.clone().add(V(-0.9, 1.6, 8.8)), BUSH.clone().add(V(-0.7, 1.9, 0)), 50),
        K(W.its + 0.15, BUSH.clone().add(V(-0.7, 1.6, 10.8)), BUSH.clone().add(V(-0.4, 2.2, 1)), 52),
        K(W.young - 0.1, BUSH.clone().add(V(-0.5, 1.6, 10.4)), BUSH.clone().add(V(-0.35, 2.1, 1.5)), 52),
        K(W.long, BUSH.clone().add(V(2.4, 0.8, 8.6)), BUSH.clone().add(V(0.1, 2.05, 2)), 54),
        K(W.and5 - L, BUSH.clone().add(V(2.9, 0.75, 8.1)), BUSH.clone().add(V(0.1, 2.05, 2)), 54),
      ]),
      act: (t, f) => {
        f.world.tape(1);
        const u = remap(t, W.its - L, W.teen + 0.15);
        const e = easeOutCubic(u);
        f.world.bushes(smoothstep(W.then + 0.1, W.shake, t) * (1 - smoothstep(W.teen, W.teen + 0.6, t)), t < W.its ? smoothstep(W.shake, W.shake + 0.2, t) : 0, t);
        const s = t > W.shake, sh = t > W.its + 0.1;
        // her mother has stopped behind the finish, and watches; Otto runs a victory lap to the bushes, and later sneaks off
        f.world.rex({ pos: from(BEACH, 0.9, 0, -11.5), ry: FRONT + 0.35 * smoothstep(W.its - 0.2, W.teen, t), t, gait: 'stand', dist: 7.5, neck: -0.45, jaw: 0.1, brow: -1, look: [0.6, -0.2] });
        if (t < W.shake) f.put('mabel', from(BEACH, 1.75, 0.12 * Math.abs(Math.sin(t * 8)), 1.2), { face: 'laugh', arms: 'up', phase: t, look: -0.5 }, true);
        const lap = easeInOutCubic(remap(t, W.then - 0.1, W.shake + 0.05)), off = smoothstep(W.teen + 0.35, W.young + 0.25, t), rr = running(t, 3.4), mv = (lap > 0.02 && lap < 0.98) || (off > 0.02 && off < 0.98);
        if (off < 0.99) f.put('otto', from(BEACH, lerp(-0.35, 3.0, lap) - 3.4 * off, mv ? rr.hop : 0, lerp(2.4, -0.9, lap) + 1.2 * off), { ...(mv ? rr.pose : {}), face: sh ? 'shock' : s ? 'worried' : 'laugh', arms: s ? 'shrug' : 'up', armsFrom: 'up', armsK: smoothstep(W.shake - 0.1, W.shake + 0.2, t), look: 0.7, emanata: s ? 0.7 : 0, lean: sh ? -0.1 : 0, shake: sh ? 2 * Math.sin(t * 60) : 0 }, false);
        const jump = 1.25 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (u < 1 ? 1 : 0);
        const paw = t > W.long;
        const d = paw ? 0.55 * Math.sin((t - W.long) * 5) : 0;
        if (t > W.its - 0.1) f.world.teen({ pos: BUSH.clone().add(V(-0.1, Math.max(0, jump), lerp(-3.8, 1.9, e))), ry: FRONT + 0.25 * smoothstep(W.young, W.long, t), t, gait: paw ? 'walk' : u < 1 ? 'run' : 'stand', dist: paw ? 0.3 + d : 4 * e, jaw: 0.35 + 0.2 * Math.sin(t * 6), neck: 0.12 + 0.08 * Math.sin(t * 5), roll: 0.12 * Math.sin(t * 3.2), brow: -0.4, look: [0, -0.2], sway: 1.0, pump: 1.2, lid: 0.02 });
        f.world.dust([W.teen + 0.1, W.teen + 0.2].map((w) => ({ p: BUSH.clone().add(V(-0.1, 0, 2.2)), t0: w, k: 1.2 })), t);
        f.world.label({ text: 'LIGHT', pos: BUSH.clone().add(V(1.15, 3.3, 2.6)), k: LBL(t, W.light) * (1 - smoothstep(W.long - 0.25, W.long, t)), size: 0.27, dim: 0.95 });
        f.world.label2({ text: 'LONG LEGS', pos: BUSH.clone().add(V(1.05, 3.3, 2.4)), k: LBL(t, W.long + 0.1), size: 0.24, dim: 0.95 });
      },
    },
    // ------------------------------------------------ and probably a lot faster than their parents
    {
      id: 'the teenager sprints',
      a: W.and5 - L, b: W.so4 - L, look: ROAD_L, hand: 0.9,
      cam: (t) => shake({ pos: from(ROAD, move1(t, W.and5, W.so4, 0.7, 0.3), 1.5, 9.6), tgt: from(ROAD, 0.5, 2.8, 0), fov: 56 }, t, W.faster + 0.35, 0.12, 4, 22),
      act: (t, f) => {
        const tp = W.faster + 0.35; // she passes the sign
        const d = 11.5 * (t - tp);
        f.world.teen({ pos: from(ROAD, -0.35, 0, 1.0 + d), ry: FRONT, t, gait: 'run', dist: d, jaw: 0.45, neck: -0.25, brow: 0.2, look: [0, -0.1], sway: 0.7, pump: 1, lid: 0 });
        const m = REXV * (t - W.and5);
        f.world.rex({ pos: from(ROAD, 1.6, 0, -27 + m), ry: FRONT, t, gait: 'walk', dist: m, band: true, neck: -0.05, brow: t > tp ? -1 : 0.4, jaw: 0.05, pump: 1.4, look: [t > tp - 0.4 ? 0.7 : 0, -0.2] });
        f.world.speed('??', t > tp - 0.35 ? 0.5 + 0.5 * Math.sin(t * 30) : 0);
        f.world.dust(Array.from({ length: 14 }, (_, i) => ({ p: from(ROAD, -0.35, 0, 1.0 + 11.5 * (0.12 * (i - 9))), t0: tp + 0.12 * (i - 9), k: i < 10 ? 1.1 : 0.5 })), t);
      },
    },
    // ------------------------------------------------ so: you might beat the mother
    {
      id: 'beat the mother',
      a: W.so4 - L, b: W.kids0, look: BEACH_L, hand: 0.6,
      cam: keyPath([
        K(W.so4 - L, from(BEACH, -1.0, 1.7, 12.0), from(BEACH, -0.3, 1.7, 1), 50),
        K(W.you - 0.2, from(BEACH, -0.4, 1.8, 11.0), from(BEACH, -0.1, 1.45, 1), 50),
        K(W.kids0, from(BEACH, -0.1, 1.8, 10.0), from(BEACH, -0.2, 1.3, 1), 50),
      ]),
      act: (t, f) => {
        f.world.podium(true); f.world.arch(false);
        const h = smoothstep(W.beat - 0.1, W.mother + 0.1, t);
        f.world.rex({ pos: from(BEACH, 1.0, 0, -4.6), ry: FRONT, t, neck: -0.74, crouch: 0.55, brow: lerp(-0.2, 1, h), lid: 0.3 + 0.15 * h, look: [0.9, 0], yaw: -0.25 * h, jaw: 0.03 + 0.12 * h * Math.max(0, Math.sin(t * 9)), pitch: -0.06 });
        f.put('otto', from(BEACH, -0.95, 0.9, 2.05), { face: t > W.just ? 'worried' : t > W.you ? 'smug' : 'laugh', arms: t > W.you ? 'point' : 'up', armsFrom: 'up', armsK: smoothstep(W.you - 0.1, W.you + 0.3, t), look: 0.6, talk: t < W.you ? undefined : talk(t), lean: 0.05 * Math.sin(t * 4) }, false);
        f.put('mabel', from(BEACH, -1.78, 0, 2.8), { face: 'laugh', arms: t > W.happens ? 'up' : 'wave', phase: t, look: 0.3 }, false);
      },
    },
    // ------------------------------------------------ just don't race the kids (and we are back at the race)
    {
      id: 'the kids',
      a: W.kids0, b: W.end, look: TRACK_L, hand: 1.1,
      cam: (t) => { const z = -30 + 8 * (t - W.just); return { pos: from(TRACK, 0.35, 0.8, z + move1(t, W.just, W.end, 5.0, 4.0)), tgt: from(TRACK, 0.1, 1.95, z), fov: 58 }; },
      act: (t, f) => {
        const d = 8 * (t - W.just), z = -30 + d, r = running(t, 3.8);
        f.world.teen({ pos: from(TRACK, 0.75, 0, z - move1(t, W.just, W.end, 5.6, 4.0)), ry: FRONT, t, gait: 'run', dist: d * 1.05, jaw: 0.6 + 0.25 * Math.sin(t * 9), neck: -0.4, yaw: -0.1, brow: -0.3, look: [0.4, -0.4], sway: 0.8, pump: 1.2, lid: 0, roll: 0.1 * Math.sin(t * 6) });
        f.world.dust(Array.from({ length: 13 }, (_, i) => ({ p: from(TRACK, -0.6, 0, -30 + 8 * (0.16 * i - 0.2) - 0.3), t0: W.just - 0.2 + 0.16 * i, k: 0.9 })), t);
        f.put('otto', from(TRACK, -0.65, r.hop, z), { face: 'shock', arms: 'flail', phase: t * 0.7, look: 0.4, emanata: 0.8, ...r.pose }, false);
      },
    },
  ];
  // two pairs in the same place run on without a cut: the camera travels instead
  joinAt(S, 'no running', W.it2, 0.9);
  joinAt(S, 'the finish', W.then + 0.15, 0.8);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`trex: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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

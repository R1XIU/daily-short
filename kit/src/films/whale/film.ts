// "What Happens If You Get Swallowed by a Whale?": a blue whale's throat is grapefruit-sized, Otto rows out to check, a
// humpback scoops him up and spits him out, he meets the one whale that could do it (an original story and cast:
// PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the tunnel film's: Shot, join(), the camera helpers,
// the motion blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BELLY1, BELLY2, buildWorld, CHART, CHART2, chartPos, DECK, DEPTH, MOUTH, PIER, UNDER, waveY, World } from './world';
import { BELLY1_L, BELLY2_L, CHART2_L, CHART_L, DEEP_L, DEPTH_L, DIVE_L, DUSK_L, EnvKind, Look, MOUTH_L, PIER_L, SEA_L, skyLight, TRIM, UNDER_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`whale: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`whale: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  you: at('you'), spit: at('spit'), out0: at('out'),
  see: at('See'), biggest: at('biggest'), but0: at('but'), krill: at('krill'),
  so0: at('So'), throat0: at('throat'), wide: at('wide'), grapefruit: at('grapefruit'),
  otto0: at('Otto'), believe: at('believe'), rows: at('He'), closer: at('closer'),
  and0: at('and'), humpback: at('humpback'), scoops: at('scoops'), up: at('up'), mistake: at('mistake'),
  its: at("It's"), wet: at('wet'), smells: at('smells'), old: at('old'), but1: at('But'), fit: at('fit'), throat1: at('throat', 1), he0: at('he'), goes: at('goes'),
  that: at('That'), kayaker: at('kayaker'), and1: at('and', 2), hurt: at('hurt'),
  surely: at('Surely'), person: at('person'), then: at('Then'), meets: at('meets'), it: at('It'), kilometer: at('kilometer'), dark: at('dark', 1),
  one: at('one'), ten: at('ten-meter'), whole: at('whole', 1), a1: at('A'), room: at('room'), too: at('too'),
  whales: at('Whales'), without: at('without'), chewing: at('chewing'), so1: at('so', 1), crushes: at('crushes'), muscles: at('muscles'),
  next2: at('The'), acid: at('acid'), and3: at('And'), air: at('air'), minutes: at('minutes'),
  but2: at('But', 1), nobody: at('Nobody'), swallowed: at('swallowed', 1), and4: at('and', 4), far: at('far'), meet: at('meet'),
  so2: at('So', 1), almost: at('Almost'), spat: at('spat'), just: at('Just'), dress: at('dress'), squid: at('squid', 2),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.3, b = 0.4) => smoothstep(w - a, w + b, t);
const S2 = easeInOutSine;
/** a mouth moving while he speaks */
const chat = (t: number) => [0, 2, 1, 2, 4, 1][Math.floor(t * 9) % 6];
const DP = (x: number, y: number, z: number) => PIER.clone().add(V(x, DECK + y, z));
const U = (x: number, y: number, z: number) => UNDER.clone().add(V(x, y, z));
const M = (x: number, y: number, z: number) => MOUTH.clone().add(V(x, y, z));
const boatY = (x: number, z: number, t: number) => waveY(x, z, t) * 0.8;

/** how far he has walked from the lamp-lit tongue (0) to the throat (1) */
const toThroat = (t: number) => smoothstep(W.but1 - 0.25, W.fit + 0.15, t);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const cutLunge = W.you - 0.17;
  /** Otto sitting in the boat at p */
  const inBoat = (f: Film, p: THREE.Vector3, pose: Pose) => f.put('otto', p.clone().add(V(0, -0.2, 0.12)), pose, false, { blob: false });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: jaws come up round the little boat
    {
      id: 'hook: swallowed', a: 0, b: cutLunge, look: SEA_L, hand: 0.9,
      cam: (t) => shake({ pos: move(t, 0, 1.05, V(0.5, 1.6, 9.2), V(0.3, 2.2, 12.6), easeInOutSine), tgt: move(t, 0, 1.05, V(0, 1.35, 0), V(0, 2.5, 0), easeInOutSine), fov: 50 }, t, 0, 0.1, 1.2, 14),
      act: (t, f) => {
        const u = S2(remap(t, -0.25, cutLunge + 0.1));
        const y = lerp(-3.9, -0.5, u);
        const b = V(0, Math.max(0.05, y + 1.5), 0.1);
        f.world.sea({ t, boat: { pos: b, ry: 0.35, tip: -0.06 }, lunge: { pos: V(0, y, 0), open: t < 0.45 ? lerp(0.62, 0.9, S2(remap(t, 0, 0.45))) : lerp(0.9, 0.3, S2(remap(t, 0.45, cutLunge + 0.1))) } });
        inBoat(f, b, { face: 'shock', arms: 'flail', phase: t, look: 0.2, emanata: 1 });
        f.world.splash(V(0, 0, 0), 0.04 + t * 0.8, 1.45);
      },
    },
    // ------------------------------------------------ and out he flies, into the boat
    {
      id: 'spat right out', a: cutLunge, b: W.see - 0.06, look: SEA_L, hand: 0.8,
      cam: (t) => shake({ pos: move(t, cutLunge, W.see, V(-3.2, 2.2, 17.5), V(-2.2, 2.0, 14.5), S2), tgt: move(t, W.spit, W.out0, V(-0.6, 3.0, 0), V(0.6, 2.4, 2), S2), fov: 50 }, t, W.out0 + 0.12, 0.12, 5, 20),
      act: (t, f) => {
        const t0 = W.spit + 0.02, t1 = W.out0 + 0.12;
        const open = smoothstep(t0 - 0.16, t0 + 0.05, t) * (1 - 0.5 * smoothstep(t1, t1 + 0.6, t));
        const puff = t < t0 ? 0.12 * Math.sin(t * 22) * smoothstep(cutLunge, t0, t) : 0;
        const wy = -0.7 - 3.6 * smoothstep(t1 - 0.2, W.see + 0.3, t);
        const bp = V(1.5, boatY(1.5, 5, t) - 0.25 * Math.exp(-(Math.max(0, t - t1)) * 5) * (t > t1 ? 1 : 0), 5);
        f.world.sea({ t, boat: { pos: bp, ry: 0.5 }, lunge: { pos: V(-0.9, wy, -1), open: Math.max(open, 0.05 + puff), tilt: -0.1 } });
        if (t > t0 && t < t1) {
          const u = remap(t, t0, t1);
          f.put('otto', V(lerp(-0.6, 1.5, u), lerp(4.6, 1.0, u) + 3.6 * Math.sin(Math.PI * u), lerp(-0.6, 5.1, u)), { face: 'shock', arms: 'flail', phase: t, emanata: 0.7 }, false, { roll: -Math.PI * 2 * u, pivot: 0.95, blob: false });
        } else if (t >= t1) inBoat(f, bp, { face: t < t1 + 0.25 ? 'shock' : 'worried', arms: 'shrug', squash: 1 - 0.22 * Math.exp(-(t - t1) * 7), look: -0.6, emanata: 0.8 });
        f.world.splash(V(-0.9, 0, -1), 0.5 + (t - cutLunge) * 0.9, 1.15);
      },
    },
    // ------------------------------------------------ the blue whale, thirty metres of it
    {
      id: 'the blue whale', a: W.see - 0.06, b: W.but0 - 0.06, look: UNDER_L, hand: 0.5,
      cam: (t) => ({ pos: U(0, 0, 0).add(move(t, W.see, W.but0, V(1.5, -2.0, 17), V(-0.5, -1.2, 14), S2)), tgt: U(0, 1.6, -4), fov: 54 }),
      act: (t, f) => {
        f.world.under({ t, dark: 0 });
        const u = t - W.see;
        f.world.blue(U(-6.4 + 0.75 * u, 2.4, -13 + 0.6 * u), -0.85, 0.05, t);
        f.put('otto', U(2.3 - 0.2 * u, -2.6 + 0.12 * Math.sin(t * 2), 5), { face: 'shock', arms: 'swim', phase: t * 0.8, look: -0.5, tilt: -0.15 }, false, { blob: false });
        f.world.shoal(U(-5, -6, -2), t, 1);
        f.world.label({ text: '30 METERS LONG', pos: U(-0.3, 5.7, 1), k: LBL(t, W.biggest) * (1 - smoothstep(W.but0 - 0.15, W.but0 + 0.15, t)), size: 0.66, glow: 0.5 });
      },
    },
    {
      id: 'krill', a: W.but0 - 0.06, b: W.so0 - 0.06, look: UNDER_L, hand: 0.5,
      cam: (t) => ({ pos: U(-4, -2.2, 7.5).add(move(t, W.but0, W.so0, V(0.7, 0.1, 4.8), V(0.1, 0, 3.4), S2)), tgt: U(-4, -2.2, 7.5), fov: 48 }),
      act: (t, f) => {
        f.world.under({ t, dark: 0 });
        const u = t - W.see;
        f.world.blue(U(-6.4 + 0.75 * u, 2.4, -13 + 0.6 * u), -0.85, 0.05, t);
        f.world.krill(U(-4.1 + 0.12 * (t - W.but0), -2.4, 7.5), t, 2.2, 0.3);
        f.world.label({ text: 'KRILL: 6 CM', pos: U(-3.95, -1.62, 8.6), k: LBL(t, W.krill), size: 0.115, glow: 0.5 });
      },
    },
    // ------------------------------------------------ the poster: a mouth like a room, a throat like a pipe
    {
      id: 'poster: the throat', a: W.so0 - 0.06, b: W.otto0 - 0.06, look: CHART_L, hand: 0.4,
      cam: keyPath([
        K(W.so0 - 0.06, CHART.clone().add(V(-0.6, 0.2, 15.0)), CHART.clone().add(V(0, 0.2, 0)), 44),
        K(W.throat0 + 0.2, CHART.clone().add(V(-0.3, -0.4, 13.0)), CHART.clone().add(V(0, -0.5, 0)), 44),
        K(W.wide, CHART.clone().add(V(0.25, -1.4, 6.6)), CHART.clone().add(V(0.05, -1.75, 0)), 44),
        K(W.otto0 - 0.06, CHART.clone().add(V(0.35, -1.5, 5.4)), CHART.clone().add(V(0.05, -1.75, 0)), 44),
      ]),
      act: (t, f) => {
        const u = smoothstep(W.throat0 + 0.2, W.wide + 0.25, t);
        const wob = 4 * Math.sin(t * 30) * smoothstep(W.wide, W.grapefruit, t) * (1 - smoothstep(W.grapefruit, W.grapefruit + 0.4, t));
        f.world.chart({ t, fruit: chartPos(CHART, 600 + wob, lerp(760, 1345, u), 0.24) });
        f.world.label({ text: 'GRAPEFRUIT', pos: chartPos(CHART, 600, 1130, 0.6), k: LBL(t, W.grapefruit), size: 0.2 });
      },
    },
    // ------------------------------------------------ Otto doesn't believe Mabel's poster
    {
      id: 'Otto doesn\'t believe it', a: W.otto0 - 0.06, b: W.rows - 0.06, look: PIER_L, hand: 0.7,
      cam: (t) => ({ pos: DP(0, 0, 0).add(move(t, W.otto0, W.rows, V(0.5, 1.55, 6.9), V(0.25, 1.5, 6.1), S2)), tgt: DP(0, 1.35, -0.3), fov: 46 }),
      act: (t, f) => {
        f.world.pier({ t, board: 'poster', boardAt: V(-0.12, DECK, -1.0) });
        f.put('mabel', DP(-1.02, 0, 0.1), { face: 'neutral', talk: chat(t), arms: 'point', turn: 0.4, look: 0.5 }, false);
        f.put('otto', DP(0.98, 0, 0.35), { face: 'smug', arms: 'cross', turn: -0.4, look: -0.5, tilt: 0.14 * Math.sin((t - W.otto0) * 7), lean: 0.05 }, false);
      },
    },
    // ------------------------------------------------ he rows out
    {
      id: 'rowing out', a: W.rows - 0.06, b: W.and0 - 0.06, look: SEA_L, hand: 0.8,
      cam: (t) => ({ pos: move(t, W.rows, W.and0, V(2.6, 1.5, 7.2), V(1.7, 1.3, 5.6), S2), tgt: move(t, W.rows, W.and0, V(-0.3, 1.25, 0), V(0.05, 1.2, 0.6), S2), fov: 48 }),
      act: (t, f) => {
        const u = t - W.rows;
        const p = V(-0.7 + 0.5 * u, 0, -1.6 + 1.3 * u);
        p.y = boatY(p.x, p.z, t);
        f.world.sea({ t, boat: { pos: p, ry: 0.36, row: t * 1.1 } });
        inBoat(f, p, { face: 'determined', arms: 'belly', look: 0.4, lean: 0.09 * Math.cos(t * 1.1 * Math.PI * 2), tilt: 0.05 });
      },
    },
    // ------------------------------------------------ something big is coming up
    {
      id: 'from below', a: W.and0 - 0.06, b: W.scoops - 0.18, look: UNDER_L, hand: 0.7,
      cam: (t) => ({ pos: U(4.5, -3.5, 13).add(V(0, 0.8 * (t - W.and0), 0)), tgt: U(0.2, 6.0, -1), fov: 58 }),
      act: (t, f) => {
        const u = remap(t, W.and0 - 0.06, W.scoops - 0.18);
        f.world.under({ t, dark: 0 });
        f.world.hump(U(-2.6 + 1.6 * u, -1.5 + 5.2 * u * (0.6 + 0.4 * u), -2.5), -0.35, 1.05, t);
        f.world.shoal(U(0.8, 9.3, -1), t * 2, 0.9);
        f.world.hull(U(1.3, 12.75, -0.5), 1.1);
      },
    },
    // ------------------------------------------------ scooped up
    {
      id: 'scooped up', a: W.scoops - 0.18, b: W.its - 0.1, look: SEA_L, hand: 1,
      cam: (t) => shake({ pos: move(t, W.scoops, W.its, V(-4.6, 1.2, 12.5), V(-3.6, 2.6, 14.5), S2), tgt: move(t, W.scoops, W.mistake, V(0, 1.6, 0), V(0, 2.6, 0), S2), fov: 50 }, t, W.scoops, 0.14, 1.6, 16),
      act: (t, f) => {
        const u = remap(t, W.scoops - 0.12, W.up + 0.1);
        const down = smoothstep(W.mistake + 0.1, W.its + 0.3, t);
        const y = lerp(-7.2, 0.1, S2(u)) - 2.8 * down;
        const b = V(0, Math.max(boatY(0, 0, t), y + 1.5), 0.1);
        const close = smoothstep(W.up - 0.1, W.up + 0.35, t);
        f.world.sea({ t, boat: { pos: b, ry: -0.3, tip: -0.1 * u }, lunge: { pos: V(0, y, 0), open: 1 - 0.97 * close, tilt: 0.06 * Math.sin(t * 3) } });
        inBoat(f, b, { face: 'shock', arms: 'up', look: -0.3, emanata: 1 });
        f.world.splash(V(0, 0, 0), Math.max(0, t - W.scoops) * 1.0, 1.2);
      },
    },
    // ------------------------------------------------ inside: dark, wet, old fish; and a throat like a fist
    {
      id: 'inside the mouth', a: W.its - 0.1, b: W.but1 - 0.02, look: MOUTH_L, hand: 0.8,
      cam: (t) => ({ pos: M(0, 0, 0).add(move(t, W.its, W.but1, V(0.55, 1.75, 4.1), V(0.15, 1.6, 3.2), S2)), tgt: M(-0.05, 1.25, -0.6), fov: 56 }),
      act: (t, f) => {
        f.world.mouth({ t, gulp: 0 });
        const nose = smoothstep(W.smells - 0.15, W.smells + 0.2, t);
        const wk = toThroat(t);
        f.put('otto', M(-0.1 - 0.02 * wk, 0, -2.75 * wk), { walk: wk > 0.01 ? t * 2.2 : undefined, face: t < W.wet ? 'worried' : t < W.smells ? 'shock' : 'worried', arms: nose > 0.02 ? 'cough' : 'lantern', armsFrom: 'lantern', armsK: nose, lanternLit: true, phase: nose > 0.02 ? 0 : 0.3 + 0.15 * Math.sin(t * 2), turn: 0.35 * Math.sin((t - W.its) * 1.9), look: 0.8 * Math.sin((t - W.its) * 1.9), emanata: 0.7, tilt: -0.1 * nose }, false);
      },
    },
    {
      id: 'the throat is too small', a: W.but1 - 0.02, b: W.he0 - 0.08, look: MOUTH_L, hand: 0.7,
      cam: (t) => ({ pos: M(0, 0, 0).add(move(t, W.but1, W.he0, V(0.3, 1.5, 1.5), V(0.25, 1.4, 0.7), S2)), tgt: M(0.1, 1.2, -3.4), fov: 48 }),
      act: (t, f) => {
        const push = 0.5 + 0.5 * Math.sin((t - W.but1) * 13);
        f.world.mouth({ t, gulp: push });
        const wk = toThroat(t);
        f.put('otto', M(-0.1 - 0.02 * wk + 0.03 * push * wk, 0, -2.75 * wk), { walk: wk < 0.98 ? t * 2.2 : undefined, face: t < W.throat1 ? 'determined' : 'worried', arms: 'lever', armsFrom: 'cough', armsK: smoothstep(0.35, 0.8, wk), phase: 0.06 * push, turn: 0.4, look: 0.8, lean: 0.05 + 0.05 * push, emanata: 0.6 }, false);
        f.world.label({ text: 'TOO SMALL!', pos: M(0.12, 2.32, -2.4), k: LBL(t, W.fit), size: 0.17, glow: 0.4 });
      },
    },
    // ------------------------------------------------ out he goes
    {
      id: 'out he goes', a: W.he0 - 0.08, b: W.that - 0.12, look: SEA_L, hand: 0.8,
      cam: (t) => ({ pos: V(2.6, 1.2, 12.5), tgt: V(0.2, 3.3, 0), fov: 52 }),
      act: (t, f) => {
        const u = remap(t, W.he0 - 0.1, W.that + 0.1);
        f.world.sea({ t, lunge: { pos: V(-1.6, -1.2, -3), open: lerp(0.35, 1, easeOutCubic(u * 3)), tilt: -0.3 } });
        f.put('otto', V(lerp(-0.9, 1.6, u), 3.6 + 3.4 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1)) - 1.2 * u, lerp(-2.5, 7.0, u)), { face: 'shock', arms: 'up', emanata: 0.8 }, false, { roll: -0.4 - 5.2 * u, pivot: 0.95, blob: false });
        f.world.splash(V(-1.6, 0, -3), 0.35 + u * 0.9, 1.1);
      },
    },
    // ------------------------------------------------ it's in the paper; and he wasn't even hurt
    {
      id: 'in the paper', a: W.that - 0.12, b: W.surely - 0.06, look: PIER_L, hand: 0.6,
      cam: keyPath([
        K(W.that - 0.12, DP(-0.45, 1.1, 3.7), DP(-0.6, 0.86, 0), 44),
        K(W.kayaker + 0.2, DP(-0.5, 1.05, 3.45), DP(-0.6, 0.86, 0), 44),
        K(W.and1 + 0.35, DP(0.14, 1.4, 6.8), DP(0.1, 1.15, 0), 46),
        K(W.surely - 0.06, DP(0.12, 1.4, 6.6), DP(0.1, 1.15, 0), 46),
      ]),
      act: (t, f) => {
        const peek = smoothstep(W.and1 - 0.1, W.and1 + 0.4, t);
        f.world.pier({ t, board: null, paper: { pos: DP(-0.6, 0.66 - 0.06 * peek, 0.42), ry: 0.02 + 0.1 * peek } });
        f.put('mabel', DP(-0.6, 0, 0.1), { face: peek > 0.5 ? 'laugh' : 'neutral', talk: peek > 0.5 ? 0 : chat(t), arms: 'belly', turn: 0.5 * peek, look: peek * 0.8 }, false);
        f.put('otto', DP(0.92, 0, 0.2), { face: 'laugh', arms: 'wave', phase: t * 0.8, turn: -0.2, look: -0.3, bob: 4 * Math.sin(t * 6) }, false);
        f.world.headFish(DP(0.92, 1.96 + 0.01 * Math.sin(t * 6), 0.22), t);
      },
    },
    // ------------------------------------------------ surely no whale...? (one is right behind him); then the deep
    {
      id: 'Otto meets the sperm whale', a: W.surely - 0.06, b: W.one - 0.12, look: UNDER_L, hand: 0.6, blur: 3,
      lookFn: (t) => {
        const k = smoothstep(W.it - 0.5, W.kilometer + 0.45, t);
        return k <= 0 ? UNDER_L : k >= 1 ? DEEP_L : mixLook(UNDER_L, k < 0.5 ? DIVE_L : { ...DEEP_L, snowSpeed: -9 * (2 - 2 * k) + 0.2 }, k);
      },
      cam: keyPath([
        K(W.surely - 0.06, U(0.35, 0.95, 3.9), U(0.05, 1.05, 0), 48),
        K(W.person + 0.3, U(0.3, 0.9, 3.5), U(0.05, 1.05, 0), 48),
        K(W.meets + 0.25, U(1.0, 0.3, 10.0), U(-0.6, 0.9, -2), 54),
        K(W.it, U(0.8, 0.2, 10.4), U(-0.6, 0.7, -2), 54),
        K(W.kilometer, U(0.5, -0.4, 15.0), U(0.2, -0.3, -2), 54),
        K(W.one - 0.12, U(-0.4, -0.2, 13.5), U(0.4, -0.2, -2), 54),
      ]),
      act: (t, f) => {
        const dk = smoothstep(W.it - 0.5, W.kilometer + 0.45, t);
        f.world.under({ t, dark: dk });
        // he glides in behind Otto, stops nose to nose, then dives after a squid
        const g = easeInOutSine(remap(t, W.surely - 0.4, W.meets + 0.1));
        const dv = smoothstep(W.it - 0.1, W.kilometer, t);
        const px = lerp(lerp(-20, -7.2, g), -4.6, dv), py = lerp(0.9 + 0.12 * Math.sin(t), 1.6, dv), pz = lerp(lerp(-12, -4.2, g), -3.2, dv);
        f.world.sperm(U(px, py, pz), lerp(-0.5, -0.32, g), -0.1 * g - 0.42 * dv + 0.06 * Math.sin(t * 2) * dv, t, { jaw: 0.75 * dv + 0.1, amp: 0.4 + 0.7 * dv });
        if (dv > 0.15) f.world.squid(U(1.35 + 0.2 * Math.sin(t * 3), lerp(-9.0, -4.35, smoothstep(W.it + 0.2, W.kilometer, t)) + 0.2 * Math.sin(t * 2.3), 0.6), -0.45, -0.75, t * 1.3, 0.72);
        if (dv < 0.98) {
          const up = 7.5 * smoothstep(W.it - 0.2, W.kilometer - 0.3, t) ** 1.2;
          const see = t > W.then + 0.35;
          const p = U(lerp(0, 1.5, smoothstep(W.then, W.meets, t)) + 0.1 * Math.sin(t * 2.1), 0.1 + 0.13 * Math.sin(t * 3.4) + up, 0);
          f.put('otto', p, { face: see ? 'shock' : 'smug', arms: see ? 'up' : 'shrug', armsFrom: 'shrug', armsK: smoothstep(W.then + 0.3, W.then + 0.55, t), turn: see ? -0.5 : 0, look: see ? -0.8 : 0.2, emanata: see ? 1 : 0 }, false, { blob: false });
          f.world.snorkel(p.clone().add(V(0, 1.6, 0.02)));
        }
        f.world.label({ text: '1 KM DOWN', pos: U(0.2, 5.1, 0), k: LBL(t, W.kilometer + 0.1), size: 0.72, glow: 0.45 });
      },
    },
    // ------------------------------------------------ the second poster: a ten-metre squid, whole; and room for Otto
    {
      id: 'poster: the squid inside', a: W.one - 0.12, b: W.without - 0.06, look: CHART2_L, hand: 0.4,
      cam: keyPath([
        K(W.one - 0.12, CHART2.clone().add(V(0.6, 0.1, 15.0)), CHART2.clone().add(V(0, 0.1, 0)), 44),
        K(W.ten - 0.1, CHART2.clone().add(V(0.4, 0.6, 9.6)), CHART2.clone().add(V(0, 0.5, 0)), 44),
        K(W.whole + 0.3, CHART2.clone().add(V(0.1, 0.4, 8.6)), CHART2.clone().add(V(0, 0.3, 0)), 44),
        K(W.room, CHART2.clone().add(V(0.5, -2.1, 6.6)), CHART2.clone().add(V(0.4, -2.35, 0)), 44),
        K(W.without - 0.06, CHART2.clone().add(V(0.3, -2.0, 5.8)), CHART2.clone().add(V(0.3, -2.3, 0)), 44),
      ]),
      act: (t, f) => {
        f.world.chart({ t });
        f.world.label({ text: '10 METERS', pos: chartPos(CHART2, 590, 560, 0.4), k: LBL(t, W.ten) * (1 - smoothstep(W.a1 - 0.2, W.a1 + 0.2, t)), size: 0.32 });
        const u = smoothstep(W.a1 + 0.1, W.too + 0.2, t);
        if (t > W.a1 - 0.3) {
          const way = [[775, 2060], [748, 1760], [722, 1560], [640, 1470], [592, 1340]];
          const q = u * 4, qi = Math.min(3, Math.floor(q)), qk = q - qi;
          const px = lerp(way[qi][0], way[qi + 1][0], qk), py = lerp(way[qi][1], way[qi + 1][1], qk);
          f.put('otto', chartPos(CHART2, px, py + 48, 0.3), { face: u > 0.75 ? 'worried' : 'shock', arms: 'up', look: -0.3, emanata: 0.6 }, false, { sx: 0.26, sy: 0.26, blob: false });
        }
      },
    },
    // ------------------------------------------------ gulp: no chewing
    {
      id: 'gulp', a: W.without - 0.06, b: W.so1 - 0.08, look: DEEP_L, hand: 0.7,
      cam: (t) => ({ pos: U(0, 0, 0).add(move(t, W.without, W.so1, V(6.4, -1.6, 14.5), V(5.6, -1.4, 13.0), S2)), tgt: U(3.2, 0.2, 0), fov: 54 }),
      act: (t, f) => {
        f.world.under({ t, dark: 1 });
        const u = remap(t, W.without - 0.2, W.chewing + 0.2);
        f.world.sperm(U(-1.6, 0.9, -0.3), -0.42, -0.02, t, { jaw: 0.95 * smoothstep(0, 0.2, u) * (1 - smoothstep(0.86, 1, u)), amp: 0.3 });
        const v = remap(u, 0, 0.84) ** 1.4;
        if (u < 0.93) f.put('otto', U(lerp(6.6, 2.75, v), lerp(-2.0, -0.5, v), lerp(3.0, 0.3, v)), { face: 'shock', arms: 'flail', phase: t, emanata: 0.8 }, false, { roll: 0.5 + 2.6 * v, pivot: 0.95, sx: lerp(1, 0.6, v), sy: lerp(1, 0.6, v), blob: false });
      },
    },
    // ------------------------------------------------ the first stomach squeezes
    {
      id: 'the first stomach', a: W.so1 - 0.08, b: W.next2 - 0.08, look: BELLY1_L, hand: 0.7,
      cam: (t) => ({ pos: BELLY1.clone().add(move(t, W.so1, W.next2, V(0.25, 1.7, 4.3), V(0, 1.55, 3.5), S2)), tgt: BELLY1.clone().add(V(0, 1.3, 0)), fov: 58 }),
      act: (t, f) => {
        const beat = t < W.crushes - 0.15 ? 0.1 : 0.35 + 0.65 * (0.5 - 0.5 * Math.cos((t - W.crushes + 0.15) * 5.6));
        f.world.belly1({ t, squeeze: beat });
        f.put('otto', BELLY1.clone().add(V(0, 0.02, 0.5)), { face: beat > 0.7 ? 'shock' : 'worried', arms: 'up', armsFrom: 'shrug', armsK: beat, look: 0.6 * Math.sin(t * 4), emanata: beat, blink: beat > 0.93 }, false, { sx: 1 - 0.2 * beat, sy: 1 + 0.07 * beat });
      },
    },
    // ------------------------------------------------ the second: acid; and nothing to breathe
    {
      id: 'the second stomach', a: W.next2 - 0.08, b: W.and3 - 0.04, look: BELLY2_L, hand: 0.6,
      cam: (t) => ({ pos: BELLY2.clone().add(move(t, W.next2, W.and3, V(0.7, 2.0, 4.6), V(0.4, 1.9, 4.0), S2)), tgt: BELLY2.clone().add(V(0, 1.25, 0)), fov: 56 }),
      act: (t, f) => {
        f.world.belly2({ t });
        f.put('otto', BELLY2.clone().add(V(0, 0.2 + 0.05 * Math.sin(t * 2.1), 0.05)), { face: 'worried', arms: 'shrug', look: 0.7 * Math.sin(t * 3), lean: 0.1 * Math.sin(t * 2.1), emanata: 0.8 }, false, { blob: false });
        f.world.label({ text: 'ACID', pos: BELLY2.clone().add(V(0.05, 2.75, 0)), k: LBL(t, W.acid - 0.2) * (1 - smoothstep(W.and3 - 0.05, W.and3 + 0.25, t)), size: 0.34, glow: 0.4 });
      },
    },
    {
      id: 'no air', a: W.and3 - 0.04, b: W.but2 - 0.08, look: BELLY2_L, hand: 0.5,
      cam: (t) => ({ pos: BELLY2.clone().add(move(t, W.and3, W.but2, V(0.2, 1.75, 2.9), V(0.08, 1.7, 2.4), S2)), tgt: BELLY2.clone().add(V(0, 1.5, 0)), fov: 52 }),
      act: (t, f) => {
        f.world.belly2({ t, sink: 0.06 * (t - W.and3) });
        const late = t > W.minutes - 0.1;
        f.put('otto', BELLY2.clone().add(V(0, 0.2 + 0.05 * Math.sin(t * 2.1), 0.05)), { face: late ? 'shock' : 'blow', arms: 'cough', turn: 0.1, look: 0.4 * Math.sin(t * 5), shake: late ? 3 * Math.sin(t * 60) : 0, emanata: 0 }, false, { blob: false });
        f.world.label({ text: 'NO AIR', pos: BELLY2.clone().add(V(0, 2.28, 0)), k: LBL(t, W.air), size: 0.17, glow: 0.4 });
      },
    },
    // ------------------------------------------------ nobody has ever proved it
    {
      id: 'zero proven cases', a: W.but2 - 0.08, b: W.and4 - 0.06, look: PIER_L, hand: 0.6,
      cam: (t) => ({ pos: DP(0, 0, 0).add(move(t, W.but2, W.and4, V(-0.5, 1.5, 6.4), V(-0.2, 1.5, 6.15), S2)), tgt: DP(move(t, W.but2, W.and4, V(0.05, 0, 0), V(0.14, 0, 0), S2).x, 1.3, 0), fov: 46 }),
      act: (t, f) => {
        f.world.pier({ t, board: 'zero', boardAt: V(0.5, DECK, -0.35) });
        const no = t > W.nobody;
        // Otto, behind the board all along (his legs show), hops up to look over it
        const hop = easeOutCubic(remap(t, W.swallowed - 0.1, W.swallowed + 0.3));
        f.put('otto', DP(0.62, 0.92 * hop + 0.04 * hop * Math.sin(t * 7), -0.75), { face: 'smirk', arms: 'down', look: -0.7, turn: -0.3, tilt: 0.08 * Math.sin(t * 5) }, false, { blob: hop < 0.1 });
        f.put('mabel', DP(-0.82, 0, 0.1), { face: no ? 'smirk' : 'laugh', talk: no ? chat(t) : 0, arms: no ? 'point' : 'shrug', armsFrom: 'shrug', armsK: smoothstep(W.nobody - 0.2, W.nobody + 0.15, t), turn: no ? 0.3 : 0, look: no ? 0.5 : 0, tilt: 0.1 * Math.sin(t * (no ? 6.5 : 5)), bob: 4 * Math.sin(t * 6.5) }, false);
      },
    },
    // ------------------------------------------------ down, down to where they hunt
    {
      id: 'far too deep', a: W.and4 - 0.06, b: W.so2 - 0.08, look: DEPTH_L, hand: 0.4,
      cam: (t) => {
        const u = easeInOutSine(remap(t, W.and4 + 0.35, W.meet));
        return { pos: DEPTH.clone().add(V(0.2, lerp(1.3, -31.5, u), lerp(8.0, 13.5, u))), tgt: DEPTH.clone().add(V(0, lerp(0.9, -32.2, u), 0)), fov: 50 };
      },
      act: (t, f) => {
        f.world.depth({ t });
        const p = DEPTH.clone().add(V(0, -0.05 + 0.04 * Math.sin(t * 3), -0.6));
        f.world.hull(p, 0.45);
        f.put('otto', p.clone().add(V(0, -0.2, 0.12)), { face: 'laugh', arms: 'wave', phase: t, look: 0.2 }, false, { blob: false });
        f.world.sperm(DEPTH.clone().add(V(-0.6 + 0.35 * (t - W.meet), -32.6, -0.6)), -0.25, -0.05, t, { k: 0.4, amp: 0.8, jaw: 0.3 });
        f.world.squid(DEPTH.clone().add(V(2.6, -34.2, -0.4)), -0.3, -0.35, t, 0.36);
      },
    },
    // ------------------------------------------------ so: evening on the pier
    {
      id: 'so what happens', a: W.so2 - 0.08, b: W.spat - 0.02, look: DUSK_L, hand: 0.6,
      cam: (t) => ({ pos: DP(0, 0, 0).add(move(t, W.so2, W.spat, V(-0.9, 1.2, 7.0), V(-0.1, 1.35, 5.5), S2)), tgt: DP(0.05, 1.25, 0), fov: 46 }),
      act: (t, f) => {
        f.world.pier({ t, board: null });
        f.put('mabel', DP(-0.75, 0, 0.3), { face: t > W.almost ? 'smirk' : 'neutral', talk: chat(t), arms: t > W.almost ? 'point' : 'raise', armsFrom: 'raise', armsK: smoothstep(W.almost - 0.2, W.almost + 0.15, t), turn: 0.2, look: 0.4, tilt: 0.08 * Math.sin(t * 4) }, false);
        f.put('otto', DP(0.78, 0, 0.2), { face: t > W.almost + 0.3 ? 'worried' : 'neutral', arms: 'shrug', armsFrom: 'hips', armsK: smoothstep(W.almost - 1.3, W.almost - 0.9, t), turn: -0.3, look: -0.6, tilt: -0.1 + 0.08 * Math.sin(t * 3.3) }, false);
      },
    },
    // ------------------------------------------------ you get spat out
    {
      id: 'almost always spat out', a: W.spat - 0.02, b: W.just - 0.08, look: SEA_L, hand: 0.8,
      cam: (t) => ({ pos: move(t, W.spat, W.just, V(3.6, 1.1, 10.5), V(2.6, 1.6, 9.2), S2), tgt: move(t, W.spat - 0.1, W.just, V(0.4, 3.0, 0), V(0.9, 1.9, 1.5), S2), fov: 52 }),
      act: (t, f) => {
        const t0 = W.spat - 0.1, t1 = W.just - 0.3;
        const o = smoothstep(t0 - 0.12, t0 + 0.05, t);
        const wob = t < t0 ? 0.1 * Math.sin(t * 26) * smoothstep(W.almost, t0, t) : 0;
        f.world.sea({ t, lunge: { pos: V(-0.8, -1.5, -3), open: Math.max(0.05 + wob, o), tilt: -0.12 } });
        if (t > t0 && t < t1 + 0.05) {
          const u = remap(t, t0, t1);
          f.put('otto', V(lerp(-0.5, 2.0, u), lerp(3.6, -1.4, u) + 3.2 * Math.sin(Math.PI * u), lerp(-2.6, 3.0, u)), { face: 'laugh', arms: 'up', emanata: 0.6 }, false, { roll: -5.8 * u, pivot: 0.95, blob: false });
        }
        if (t < t1) f.world.splash(V(-0.8, 0, -3), 0.35 + (t - W.spat) * 0.9, 1.1);
        else f.world.splash(V(2.0, 0, 3.0), t - t1, 0.55);
      },
    },
    // ------------------------------------------------ just don't dress up as a squid
    {
      id: 'the squid suit', a: W.just - 0.08, b: W.end, look: DUSK_L, hand: 0.7,
      cam: (t) => shake({ pos: DP(0, 0, 0).add(move(t, W.just, W.squid + 0.2, V(0.2, 1.3, 5.4), V(-0.2, 1.1, 7.6), S2)), tgt: DP(0, 0, 0).add(move(t, W.just, W.squid + 0.2, V(0, 1.45, 0), V(0.15, 2.3, 0), S2)), fov: 50 }, t, W.squid, 0.05, 3, 18),
      act: (t, f) => {
        const up = easeOutCubic(remap(t, W.dress - 0.3, W.squid + 0.25));
        f.world.pier({ t, board: null, sperm: Math.max(0.001, up) });
        const seen = t > W.squid - 0.1;
        const p = DP(0.62, 0, 0.3);
        f.put('otto', p, { face: 'laugh', arms: 'hips', look: -0.2, bob: 5 * Math.sin(t * 8), lean: 0.05 * Math.sin(t * 5) }, false);
        f.world.costume(p.clone().add(V(0, -0.011 * Math.sin(t * 8), 0)), OTTO_H, t);
        f.put('mabel', DP(-0.85, 0, 0.3), { face: seen ? 'shock' : 'smirk', arms: seen ? 'point' : 'cross', turn: seen ? 0.3 : 0.5, look: seen ? 0.6 : 0.8, emanata: seen ? 1 : 0 }, false);
      },
    },
  ];
  // the same camera carries on: no cut
  joinAt(S, 'the blue whale', W.but0 + 0.35, 1.1);
  joinAt(S, 'inside the mouth', W.but1 + 0.15, 1.6);
  joinAt(S, 'the second stomach', W.and3 + 0.15, 1.5);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`whale: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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
    w.face(this.core.camera, (this.blendAt(shot, t).look.grade?.exposure ?? 0.5) * (TRIM.exposure ?? 1));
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

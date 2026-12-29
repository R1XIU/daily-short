// "What happens if you fall into a volcano?": Otto falls in and lies on top, a goat is after his marshmallows, something with a
// face lives in the lava (an original story and cast: films/22-lava/PILES.md), in the Ricks Clips format (STYLE.md). The
// machinery is the lift film's. Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CAMP, CRATER, DINER, FIELD, LAB, LEDGE, LIVING, LOOKOUT, MAP, mapPin, OFFICE, PIZZA, ROCKS, VENTS, World } from './world';
import { CAMP_L, DINER_L, EnvKind, FIELD_L, LAB_L, LAKE_L, LIVING_L, Look, LOOKOUT_L, MAP_L, OFFICE_L, PIZZA_L, ROCKS_L, skyLight, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`lava: no shot "${id}" with a shot after it to join`);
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
const at = (s: string, n = 0) => { const k = WORDS.filter((x) => x.w.replace(/[^\w'-]/g, '') === s)[n]; if (!k) throw new Error(`lava: no word "${s}" ${n}`); return k.s; };
const W = {
  fall: at('fall'), volcano: at('volcano'), wont: at("won't"), sink: at('sink'), so0: at('So'), movies: at('movies'), like: at('Like'), sub: at('subscribe'), blows: at('blows'), see: at('See'), melted: at('melted'), its: at("It's"), three: at('three'), heavy: at('heavy'), and0: at('and', 1), mostly: at('mostly'),
  so1: at('So', 1), tries: at('tries'), duck: at('duck'), floats: at('floats'), for0: at('For'), moment: at('moment'), and1: at('And'), thick: at('thick'), ketchup: at('ketchup'), so2: at('So', 2), flop: at('flop'), bugLike: at('like'), bug: at('bug'), jam: at('jam'), but: at('But'), lava: at('Lava'), twice: at('twice'), pizza: at('pizza'), and2: at('And', 1), gas: at('gas'), acid: at('acid'), eyes: at('eyes'),
  surely: at('Surely'), lived0: at('lived'), some0: at('Somebody'), in0: at('In'), sci: at('scientist'), hawaii: at('Hawaii'), broke: at('broke'), crust: at('crust'), lava1: at('lava', 3), a0: at('A'), pulled: at('pulled'), he: at('He'), burned: at('burned'), lived1: at('lived', 1), and3: at('And', 2), strange: at('strange'), most: at('Most'), no: at('no'), only: at('Only'), handful: at('handful'),
  so3: at('So', 3), land: at('land'), rocks: at('rocks'), then: at('Then'), toast: at('toast'), marsh: at('marshmallow'), some1: at('Somebody', 1), asked: at('asked'), the0: at('The'), scis: at('scientists'), please: at('please'), the1: at('The', 1), taste: at('taste'), horrible: at('horrible'), so4: at('So', 4), volcano2: at('volcano', 2), you: at('You'), sink2: at('sink', 1), sizzle: at('sizzle'), and4: at('and', 3), snack: at('snack'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word
const N = {
  flop: W.volcano + 0.22, movie: W.so0 - L, ask: W.like - L, see: W.see - L, scale: W.its - L, jar: W.and0 - L, duck: W.so1 - L, floats: W.floats - L, ketchup: W.and1 - L, onTop: W.so2 - L, bug: W.bugLike - L, oven: W.but - L, gas: W.and2 - L, surely: W.surely - L, field: W.in0 - L, crack: W.broke - 0.3, pull: W.a0 - L, mend: W.he - L,
  map: W.and3 - L, only: W.only - L, rocks: W.so3 - L, toast: W.then - L, office: W.some1 - L, no: W.the0 - L, yuck: W.the1 - L, recap: W.so4 - L, last: W.you - L,
};

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85, MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const mixL = (A: Look, B: Look, k: number): Look => blendObj(A, { ...B, envKind: A.envKind }, k) as Look;
const wag = (t: number, hz = 5, a = 0.03) => a * Math.sin(t * hz);
const O = CRATER;
type Put = Parameters<Film['put']>;
/** steam going up from a point */
const steam = (f: Film, t: number, o: THREE.Vector3, k = 1, from = 0, n = 6, w = 0.3, h = 1.5) => f.world.puffs(from, n, t, 0.6, (u, i) => [P(o, w * Math.sin(i * 4.4 + 2 * u) * (0.5 + 0.7 * u), h * u, 0.04 * i), k * (0.35 + 0.9 * u) * (u > 0.7 ? (1 - u) / 0.3 : 1)]);
/** little stars bursting from a point, once, from t0 */
const burst = (f: Film, t: number, t0: number, o: THREE.Vector3, k = 1, n = 14, R = 0.9) => { const u = (t - t0) / 0.6; if (u > 0 && u < 1) f.world.sparks(0, n, 0, 0, (_, i) => { const a = i * 2.4, r = R * (0.5 + 0.5 * ((i * 0.618) % 1)) * easeOutCubic(u); return [P(o, r * Math.cos(a), r * Math.sin(a), 0.1), k * (1 - u), i]; }); };
/** Otto on his back on the lava: he bobs, he doesn't sink */
const lie = (f: Film, t: number, x: number, z: number, pose: Put[2], dip = 0) => f.put('otto', P(O, x, 0.3 + 0.03 * Math.sin(t * 3) - dip, z), pose, false, { roll: Math.PI / 2 + 0.03 * Math.sin(t * 2.3), pivot: 0.85, blob: false });

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const path = (o: THREE.Vector3, ks: [number, number[], number[], number][]) => keyPath(ks.map(([t, p, q, f]) => K(t, P(o, p[0], p[1], p[2]), P(o, q[0], q[1], q[2]), f)));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: he falls, he lands, he stays on top
    {
      id: 'crater: he falls (short)', a: 0, b: N.flop, look: LAKE_L, hand: 1.2,
      cam: path(O, [[0, [0.4, 4.1, 5.9], [0.0, 3.6, -0.6], 54], [N.flop, [0.2, 2.6, 5.7], [0.1, 1.9, -0.6], 54]]),
      act: (t, f) => {
        f.world.crater({ t }); f.put('otto', P(O, 0.35 + 0.1 * Math.sin(t * 3), lerp(3.7, 1.5, (t / N.flop) ** 1.2), 0), { face: 'shock', arms: 'flail', phase: t * 1.3, frizz: 1, tilt: 0.1 * Math.sin(t * 6) }, false, { blob: false, roll: 0.25 * Math.sin(t * 3 + 0.4), pivot: 0.9 });
        f.world.goat({ pos: P(O, -1.3, LEDGE, -0.9), mood: 'wide', size: 1.05 }); f.world.blob(0, { pos: P(O, 1.6, -0.1, -1.3), mood: 'calm', size: 0.8, rz: wag(t, 4) });
      },
    },
    {
      id: 'crater: flop, not sink', a: N.flop, b: N.movie, look: LAKE_L, hand: 0.9,
      cam: (t) => shake(path(O, [[N.flop, [2.3, 1.3, 4.3], [0.1, 1.35, -0.1], 52], [W.wont, [2.0, 1.4, 4.6], [0.1, 0.45, -0.1], 52], [N.movie, [1.5, 1.5, 4.5], [0.15, 0.4, -0.1], 52]])(t), t, W.wont - 0.4, 0.13, 4),
      act: (t, f) => {
        const h = W.wont - 0.4, u = t - h; f.world.crater({ t, splash: { t0: h, x: 0.1, z: 0.0, k: 1.1 } });
        if (u < 0) f.put('otto', P(O, 0.1, lerp(2.4, 0.3, (remap(t, N.flop, h)) ** 1.4), 0), { face: 'shock', arms: 'flail', phase: t * 1.3, frizz: 1 }, false, { blob: false, roll: Math.PI / 2 * remap(t, N.flop, h), pivot: 0.85 });
        else { lie(f, t, 0.1, 0, { face: t < W.sink ? 'shock' : 'neutral', arms: 'up', frizz: 1, soot: 0.12 }, 0.16 * Math.exp(-u * 4) * Math.cos(u * 14)); steam(f, t, P(O, 0.1, 0.45, -0.35), 0.7, 0, 8, 0.9, 1.2); }
        f.world.blob(0, { pos: P(O, 0.5, lerp(-0.7, -0.08, easeOutCubic(remap(t, h, h + 0.35))), -1.6), mood: t > W.sink - 0.1 ? 'grin' : 'burp', size: 0.95, rz: wag(t, 5) }); f.world.goat({ pos: P(O, -1.25, LEDGE, -0.8), mood: 'wide', size: 1.0 });
      },
    },
    // ------------------------------------------------ as films show it
    {
      id: 'living: the film', a: N.movie, b: N.ask, look: LIVING_L, hand: 0.8,
      cam: path(LIVING, [[N.movie, [0.4, 2.0, 6.5], [0.15, 1.75, -1.4], 52], [N.ask, [0.3, 2.05, 5.8], [0.2, 1.8, -1.5], 52]]),
      act: (t, f) => { f.world.living({ t, sink: easeInOutSine(remap(t, N.movie + 0.2, W.movies + 0.35)), corn: true }); f.put('mabel', P(LIVING, -0.95, 0, -0.35), { face: 'shock', arms: 'eat', phase: t * 1.4, look: 1, turn: 0.4 }); f.world.goat({ pos: P(LIVING, 1.25, 0, -0.1), mood: (t * 2.2) % 1 < 0.5 ? 'chew' : 'stand', size: 1.35, flip: true }); },
    },
    // ------------------------------------------------ the early ask, before this one blows
    {
      id: 'lookout: ask', a: N.ask, b: N.see, look: LOOKOUT_L, hand: 0.8,
      cam: (t) => shake(path(LOOKOUT, [[N.ask, [0.4, 1.9, 6.4], [0.1, 1.9, -0.6], 52], [N.see, [0.1, 1.7, 5.9], [0.1, 2.05, -0.6], 52]])(t), t, W.blows, 0.13, 2.5),
      act: (t, f) => {
        const press = t > W.sub - 0.05 && t < W.sub + 0.6, up = remap(t, N.ask - 0.12, W.like + 0.2), b = t > W.blows; f.world.lookout({ t, blow: b ? t - W.blows : undefined, stool: V(1.3, 0, 0.55), board: { pos: V(0.72, 2.3, 0.3), k: 0.86 * easeOutCubic(up) * (press ? 1 + 0.06 * Math.sin((t - W.sub) * 14) : 1) } });
        f.put('otto', P(LOOKOUT, -0.45, 0, 0.25), { face: b ? 'shock' : 'laugh', arms: b ? 'ears' : 'wave', phase: t, look: 0.7, frizz: b ? 0.8 : 0 }); f.world.goat({ pos: P(LOOKOUT, 1.3, 0.55, 0.6), mood: b ? 'wide' : press ? 'chew' : 'stand', size: 0.95, flip: true, rz: press ? 0.08 * Math.sin((t - W.sub) * 14) : 0 });
      },
    },
    // ------------------------------------------------ melted rock, three times as heavy, mostly water
    {
      id: 'lab: melted rock', a: N.see, b: N.scale, look: LAB_L, hand: 0.8,
      cam: path(LAB, [[N.see, [-2.0, 2.4, 5.0], [-2.5, 2.05, -0.5], 50], [N.scale, [-2.3, 2.35, 4.5], [-2.5, 2.0, -0.5], 50]]),
      act: (t, f) => {
        const m = t > W.melted + 0.1; f.world.lab({ t, tip: 0, lampX: -2.2 }); f.world.stone({ pos: P(LAB, -2.6, 1.68, -0.3), mood: m ? 'melt' : t > W.see + 0.25 ? 'warm' : 'cold', size: m ? 0.98 : 0.9, sy: m ? 0.75 + 0.25 * Math.exp(-(t - W.melted) * 3) : 1, rz: m ? 0 : wag(t, 26, 0.025) }); f.put('otto', P(LAB, -3.45, 0.35, -1.2), { face: m ? 'laugh' : 'neutral', arms: 'point', grip: 'spatula', look: 0.9, turn: 0.4 });
        f.world.goat({ pos: P(LAB, -1.55, 0.6, -1.25), mood: m ? 'wide' : 'stand', size: 1.3, flip: true });
      },
    },
    {
      id: 'lab: three buckets', a: N.scale, b: N.jar, look: LAB_L, hand: 0.8,
      cam: path(LAB, [[N.scale, [-0.1, 2.6, 6.8], [0.15, 2.3, -0.6], 50], [N.jar, [0.3, 2.5, 6.4], [0.15, 2.3, -0.6], 50]]),
      act: (t, f) => { f.world.lab({ t, tip: lerp(-2.6, 1.0, easeInOutCubic(remap(t, N.scale, W.three + 0.1))), lampX: 0.2 }); f.world.label({ text: 'x3', pos: P(LAB, 0.15, 3.65, 0.0), k: LBL(t, W.three), size: 0.24 }); f.world.goat({ pos: P(LAB, 1.0, 1.07, -0.15), mood: (t * 1.6) % 1 < 0.15 ? 'blink' : 'stand', size: 0.7, flip: true }); },
    },
    {
      id: 'lab: mostly water', a: N.jar, b: N.duck, look: LAB_L, hand: 0.8,
      cam: path(LAB, [[N.jar, [2.7, 2.4, 4.6], [2.7, 2.05, -0.5], 50], [N.duck, [2.8, 2.3, 4.0], [2.7, 2.0, -0.5], 50]]),
      act: (t, f) => { f.world.lab({ t, lampX: 2.8 }); f.put('otto', P(LAB, 2.0, 0.55, -1.15), { face: t > W.mostly ? 'worried' : 'smug', arms: t > W.mostly ? 'belly' : 'hips', look: 1, turn: 0.4 }); },
    },
    // ------------------------------------------------ the duck
    {
      id: 'crater: the duck goes in', a: N.duck, b: N.floats, look: LAKE_L, hand: 0.9,
      cam: path(O, [[N.duck, [-0.6, 3.1, 4.9], [-0.7, 2.75, -1.0], 52], [W.duck, [-0.2, 2.8, 4.8], [-0.4, 2.35, -0.9], 52], [N.floats, [0.6, 1.7, 4.6], [0.5, 0.6, -0.3], 52]]),
      act: (t, f) => {
        const th = W.duck + 0.05, u = remap(t, th, N.floats + 0.02), held = t < th, a = P(O, -1.0, LEDGE + 1.35, -0.45); f.world.crater({ t, duck: { pos: held ? a : a.clone().lerp(P(O, 0.55, 0.18, 0.1), u).add(V(0, 1.1 * u * (1 - u), 0)), rz: held ? 0 : -6.28 * u } });
        f.put('otto', P(O, -1.5, LEDGE, -0.8), { face: held ? 'smirk' : 'laugh', arms: held ? 'point' : 'show', look: 0.8, turn: 0.4 }); f.world.goat({ pos: P(O, -2.35, LEDGE, -1.1), mood: 'stand', size: 0.95 }); f.world.blob(0, { pos: P(O, 1.6, -0.08, -1.0), mood: 'calm', size: 0.9, rz: wag(t, 4) });
      },
    },
    {
      id: 'crater: it floats', a: N.floats, b: N.ketchup, look: LAKE_L, hand: 0.8,
      cam: path(O, [[N.floats, [0.7, 1.7, 4.6], [0.75, 0.4, 0], 48], [N.ketchup, [0.75, 1.4, 3.7], [0.8, 0.3, 0], 48]]),
      act: (t, f) => {
        const h = W.floats - 0.05, m = W.moment, u = remap(t, m, m + 0.45); f.world.crater({ t, splash: { t0: h, x: 0.55, z: 0.1, k: 0.55 }, duck: { pos: P(O, 0.55, 0.28 - 0.42 * u + 0.04 * Math.sin(t * 6), 0.1), rz: 0.1 * Math.sin(t * 5) + 0.5 * u, k: 1.25 } });
        f.world.blob(0, { pos: P(O, 1.38, -0.08, -0.35), mood: t > m + 0.1 ? 'burp' : t > W.for0 - 0.1 ? 'down' : 'grin', size: 0.9, rz: wag(t, 5) }); if (t > m - 0.15) f.world.flames(0, 4, t, 2.4, (k, i) => [P(O, 0.3 + 0.17 * i, 0.3 + 0.4 * k, 0.25), 0.9 * (1 - k)]); if (t > m) steam(f, t, P(O, 0.55, 0.5, -0.25), 0.7, 0, 6, 0.25, 0.8);
      },
    },
    // ------------------------------------------------ ketchup
    {
      id: 'diner: as thick as ketchup', a: N.ketchup, b: N.onTop, look: DINER_L, hand: 0.8,
      cam: path(DINER, [[N.ketchup, [-0.3, 2.6, 5.7], [0.0, 2.3, -0.4], 50], [N.onTop, [0.15, 2.5, 5.2], [0.0, 2.25, -0.4], 50]]),
      act: (t, f) => { f.world.diner({ t, pour: remap(t, N.ketchup, W.ketchup) + 0.5 * remap(t, W.ketchup, N.onTop) }); f.put('mabel', P(DINER, -1.62, 0.5, -1.4), { face: 'sleepy', arms: 'hips', look: 1, turn: 0.4 }); f.world.goat({ pos: P(DINER, 1.5, 0.75, -1.4), mood: (t * 2) % 1 < 0.5 ? 'chew' : 'stand', size: 1.4, flip: true }); },
    },
    {
      id: 'crater: flop on top', a: N.onTop, b: N.bug, look: LAKE_L, hand: 1.0,
      cam: (t) => shake(path(O, [[N.onTop, [-0.2, 2.9, 5.9], [0.1, 1.5, -0.2], 52], [W.flop + 0.1, [0.0, 2.4, 5.6], [0.15, 0.6, -0.2], 52], [N.bug, [0.2, 2.1, 5.2], [0.2, 0.4, -0.2], 52]])(t), t, W.flop + 0.05, 0.12, 4),
      act: (t, f) => {
        const h = W.flop + 0.05, k = remap(t, N.onTop, h), u = t - h; f.world.crater({ t, splash: { t0: h, x: 0.3, z: 0, k: 1.1 } });
        if (u < 0) f.put('otto', P(O, lerp(-0.7, 0.3, k), lerp(LEDGE + 1.0, 0.3, k * k) + 0.7 * k * (1 - k), 0), { face: 'shock', arms: 'flail', phase: t * 1.3 }, false, { blob: false, roll: (Math.PI / 2) * k, pivot: 0.85 }); else { lie(f, t, 0.3, 0, { face: 'worried', arms: 'up', frizz: 0.7, soot: 0.12 }, 0.14 * Math.exp(-u * 4) * Math.cos(u * 14)); steam(f, t, P(O, 0.3, 0.45, -0.35), 0.6, 0, 6, 0.8, 1.0); }
        f.world.goat({ pos: P(O, -1.25, LEDGE, -0.9), mood: u > 0 ? 'wide' : 'press', size: 1.05 }); f.world.blob(0, { pos: P(O, 1.45, -0.08, -1.1), mood: u > 0 ? 'wink' : 'calm', size: 0.9, rz: wag(t, 5) });
      },
    },
    {
      id: 'diner: a bug on jam', a: N.bug, b: N.oven, look: DINER_L, hand: 0.7,
      cam: path(DINER, [[N.bug, [3.3, 2.6, 2.9], [3.1, 1.85, -0.3], 48], [N.oven, [3.0, 2.3, 2.3], [3.1, 1.72, -0.3], 48]]),
      act: (t, f) => { f.world.diner({ t, stuck: 1, lampX: 3.1 }); },
    },
    // ------------------------------------------------ hotter than a pizza oven
    {
      id: 'pizza: twice as hot', a: N.oven, b: N.gas, look: PIZZA_L, hand: 0.8,
      cam: (t) => shake(path(PIZZA, [[N.oven, [-0.9, 1.9, 5.8], [-0.35, 1.85, -0.8], 50], [W.lava, [-0.5, 2.2, 6.6], [-0.1, 2.05, -0.8], 50], [W.twice + 0.3, [0.4, 2.3, 6.9], [0.1, 2.15, -0.8], 50], [N.gas, [0.3, 2.3, 6.6], [0.1, 2.12, -0.8], 50]])(t), t, W.twice + 0.35, 0.05, 4),
      act: (t, f) => {
        const b = easeInOutCubic(remap(t, W.lava, W.twice + 0.35)); f.world.pizza({ t, a: easeOutCubic(remap(t, W.but + 0.4, W.lava - 0.1)), b }); f.put('otto', P(PIZZA, 0.2, 0, 0.1), { face: t < W.lava ? 'laugh' : b > 0.6 ? 'shock' : 'worried', arms: t < W.lava ? 'hips' : b > 0.6 ? 'ears' : 'down', look: 1, turn: 0.4, soot: 0.15 }); f.world.goat({ pos: P(PIZZA, 1.0, 0, 0.6), mood: b > 0.6 ? 'wide' : 'stand', size: 1.0, flip: true });
        steam(f, t, P(PIZZA, 1.1, 1.9, -0.6), 0.5, 0, 5, 0.3, 0.8); f.world.label({ text: '1,200 C', pos: P(PIZZA, 0.95, 4.35, -0.5), k: LBL(t, W.twice + 0.35), size: 0.19 }); f.world.label({ text: '450 C', pos: P(PIZZA, -0.75, 4.75, -0.3), k: LBL(t, W.pizza), size: 0.17 }, 1);
      },
    },
    // ------------------------------------------------ the gas
    {
      id: 'camp: acid in your eyes', a: N.gas, b: N.surely, look: CAMP_L, hand: 0.9,
      cam: path(CAMP, [[N.gas, [-0.4, 1.8, 5.8], [0.1, 1.75, -0.3], 52], [N.surely, [0.1, 1.75, 4.9], [0.1, 1.7, -0.3], 52]]),
      act: (t, f) => {
        const g = t > W.gas + 0.15, k = remap(t, W.gas, W.eyes); f.world.camp({ t, bag: t < W.acid }); for (let i = 0; i < 4; i++) steam(f, t * 1.2, P(CAMP, VENTS[i].x, VENTS[i].y, VENTS[i].z), 0.7 + 0.3 * k, i * 7, 7, 0.3, 2.0);
        f.put('otto', P(CAMP, -0.35, 0, 0.1), { face: g ? 'worried' : 'laugh', arms: g ? 'cough' : 'up', phase: t * 1.5, tears: t > W.acid ? t : undefined, skin: '#dce8a8', skinK: k * 0.9, shake: g ? 2 * Math.sin(t * 40) : 0 }); f.world.goat({ pos: P(CAMP, lerp(2.35, 0.95, easeOutCubic(remap(t, N.gas, W.gas + 0.2))) + 1.3 * easeInOutSine(remap(t, W.acid + 0.3, N.surely + 0.2)), 0, 0.85), mood: t < W.acid ? 'stand' : 'bag', size: 1.15, flip: t < W.acid, rz: wag(t, 12, 0.03) }); f.world.label({ text: 'ACID!', pos: P(CAMP, -0.35, 2.6, 0.2), k: LBL(t, W.acid), size: 0.19 });
      },
    },
    // ------------------------------------------------ surely nobody?
    {
      id: 'living: somebody has', a: N.surely, b: N.field, look: LIVING_L, hand: 0.8,
      cam: path(LIVING, [[N.surely, [-0.5, 1.8, 4.9], [-0.35, 1.7, -0.8], 50], [W.some0, [-0.1, 1.85, 4.3], [-0.1, 1.75, -0.6], 50], [N.field, [0.0, 1.85, 3.9], [0.05, 1.8, -0.4], 50]]),
      act: (t, f) => { const k = easeInOutCubic(remap(t, W.some0 - 0.15, W.some0 + 0.2)); f.world.living({ t, sink: 1, paper: k > 0.01 ? { pos: V(0.42, lerp(0.6, 1.95, k), 0.55), k: 1.05 * k, rz: -0.04 + 0.12 * (1 - k) } : null }); f.put('mabel', P(LIVING, -0.72, 0, -0.1), { face: k > 0.5 ? 'shock' : 'smug', arms: k > 0.5 ? 'show' : 'shrug', look: k > 0.5 ? 1 : 0, turn: 0.2, talk: talk(t, k < 0.5) }); f.world.goat({ pos: P(LIVING, 1.75, 0, -0.5), mood: (t * 1.8) % 1 < 0.5 ? 'chew' : 'stand', size: 1.35, flip: true }); },
    },
    // ------------------------------------------------ 1985
    {
      id: 'field: 1985', a: N.field, b: N.crack, look: FIELD_L, hand: 0.8,
      cam: path(FIELD, [[N.field, [-0.9, 2.1, 6.6], [0.0, 1.5, -0.4], 54], [N.crack, [-0.1, 2.0, 5.4], [0.15, 1.25, -0.3], 52]]),
      act: (t, f) => { const u = remap(t, N.field, N.crack); f.world.field({ t }); f.world.sci(0, { pos: P(FIELD, lerp(-1.1, 0.1, u), 0.03 * Math.abs(Math.sin(t * 9)), 0.1), mood: 'walk', size: 1.7, rz: wag(t, 9, 0.04) }); f.world.sci(1, { pos: P(FIELD, 1.4, 0, -0.9), mood: 'cheer', size: 1.6, flip: true, rz: wag(t, 3) }); f.world.label({ text: '1985', pos: P(FIELD, 0.1, 2.9, 0), k: LBL(t, W.in0 + 0.5), size: 0.24 }); },
    },
    {
      id: 'field: through the crust', a: N.crack, b: N.pull, look: FIELD_L, hand: 1.0,
      cam: (t) => shake(path(FIELD, [[N.crack, [-0.1, 2.0, 5.4], [0.15, 1.25, -0.3], 52], [W.crust, [0.2, 2.0, 4.7], [0.2, 0.5, -0.1], 52], [N.pull, [0.1, 1.9, 4.6], [0.3, 0.5, -0.1], 52]])(t), t, W.broke, 0.12, 4),
      act: (t, f) => { const k = easeInOutCubic(remap(t, W.broke, W.broke + 0.22)), s = remap(t, W.broke, W.broke + 0.3); f.world.field({ t, open: k }); f.world.sci(0, { pos: P(FIELD, 0.15, -0.42 * s, 0.12), mood: k > 0.1 ? 'stuck' : 'walk', size: 1.7, rz: k > 0.1 ? wag(t, 15, 0.05) : 0 }); f.world.sci(1, { pos: P(FIELD, 1.4 - 0.2 * remap(t, W.lava1, N.pull), 0.05 * Math.abs(Math.sin(t * 11)) * remap(t, W.lava1, W.lava1 + 0.1), lerp(-0.9, 0.3, easeInOutSine(remap(t, W.lava1, N.pull)))), mood: k > 0.4 ? 'oops' : 'cheer', size: 1.6, flip: true }); if (k > 0.1) steam(f, t, P(FIELD, 0.15, 0.2, -0.45), 0.6, 0, 7, 0.7, 1.3); burst(f, t, W.broke, P(FIELD, 0.15, 0.4, 0.4), 1.2); },
    },
    {
      id: 'field: pulled straight out', a: N.pull, b: N.mend, look: FIELD_L, hand: 0.9,
      cam: path(FIELD, [[N.pull, [0.5, 1.9, 5.4], [0.75, 0.95, -0.1], 52], [N.mend, [0.8, 1.8, 5.2], [0.8, 1.05, -0.1], 52]]),
      act: (t, f) => { const k = easeOutCubic(remap(t, W.pulled - 0.05, W.pulled + 0.55)); f.world.field({ t, open: 1 }); f.world.sci(0, { pos: P(FIELD, lerp(0.15, 0.62, k), -0.42 * (1 - k) + 0.55 * Math.sin(Math.PI * k) * 0.6, 0.35), mood: 'stuck', size: 1.7, rz: -0.35 * Math.sin(Math.PI * k) }); f.world.sci(1, { pos: P(FIELD, lerp(1.4, 1.65, k), 0, 0.3), mood: 'pull', size: 1.7, rz: -0.12 + wag(t, 16, 0.03) * (1 - k) }); steam(f, t, P(FIELD, 0.15, 0.2, -0.4), 0.55, 0, 6, 0.5, 1.2); burst(f, t, W.pulled + 0.1, P(FIELD, 0.3, 0.6, 0.5), 1.0); },
    },
    {
      id: 'field: he lived', a: N.mend, b: N.map, look: FIELD_L, hand: 0.7,
      cam: path(FIELD, [[N.mend, [1.3, 1.75, 5.4], [1.05, 1.15, -0.1], 50], [N.map, [1.0, 1.7, 4.9], [1.1, 1.15, -0.1], 50]]),
      act: (t, f) => { f.world.field({ t, open: 1 }); f.world.sci(0, { pos: P(FIELD, 0.72, 0, 0.4), mood: 'mend', size: 1.7, rz: wag(t, 3) }); f.world.sci(1, { pos: P(FIELD, 1.68, 0, 0.1), mood: 'cheer', size: 1.7, flip: true, rz: wag(t, 4) }); if (t < W.burned + 0.5) steam(f, t, P(FIELD, 0.72, 0.6, 0.1), 0.4, 0, 5, 0.2, 0.9); f.world.label({ text: 'HE LIVED', pos: P(FIELD, 1.15, 2.3, 0.2), k: LBL(t, W.lived1), size: 0.17 }); burst(f, t, W.lived1, P(FIELD, 1.15, 2.3, 0.1), 1.0, 14, 1.2); },
    },
    // ------------------------------------------------ the strange part
    {
      id: 'map: no lake at all', a: N.map, b: N.only, look: MAP_L, hand: 0.8,
      cam: path(MAP, [[N.map, [-0.4, 2.4, 6.0], [0.0, 2.15, -1.4], 52], [N.only, [0.1, 2.5, 5.4], [0.0, 2.2, -1.4], 52]]),
      act: (t, f) => { const k = remap(t, W.most, W.only - 0.2); f.world.map({ t, plug: k }); f.put('mabel', P(MAP, -0.95, 0, -0.1), { face: 'determined', arms: 'point', look: 0.7, turn: 0.3 }); f.world.goat({ pos: P(MAP, 0.72, 0.97, -1.0), mood: 'stand', size: 0.62, flip: true }); f.world.label({ text: 'NO LAKE', pos: P(MAP, 0.35, 1.78, -1.7), k: LBL(t, W.no), size: 0.17 }); },
    },
    {
      id: 'map: a handful', a: N.only, b: N.rocks, look: MAP_L, hand: 0.8,
      cam: path(MAP, [[N.only, [0.1, 2.5, 5.4], [0.0, 2.2, -1.4], 52], [N.rocks, [0.0, 2.8, 3.8], [0.0, 2.55, -2.0], 52]]),
      act: (t, f) => { f.world.map({ t, plug: 1, hot: remap(t, W.only, W.handful + 0.3) }); f.world.sparks(0, 8, 0, 0, (_, i) => { const u = remap(t, W.handful + i * 0.05, W.handful + 0.45 + i * 0.05); return [mapPin(i).add(MAP).add(V(0, 0.25 * u, 0.1)), 0.8 * Math.sin(Math.PI * u), i + 2 * u]; }); f.world.goat({ pos: P(MAP, 0.72, 0.97, -1.0), mood: 'wide', size: 0.62, flip: true }); },
    },
    // ------------------------------------------------ rocks
    {
      id: 'rocks: you land on rocks', a: N.rocks, b: N.toast, look: ROCKS_L, hand: 1.0,
      cam: (t) => shake(path(ROCKS, [[N.rocks, [0.4, 2.7, 6.2], [0.1, 1.9, -0.4], 52], [W.land + 0.1, [0.2, 2.3, 5.8], [0.0, 1.0, -0.4], 52], [N.toast, [0.0, 2.0, 5.2], [0.0, 0.45, -0.4], 52]])(t), t, W.land + 0.3, 0.15, 4),
      act: (t, f) => {
        const h = W.land + 0.3, k = remap(t, N.rocks, h), u = t - h; f.world.rocks({ t, hit: u > 0 ? u / 1.0 : undefined });
        if (u < 0) f.put('otto', P(ROCKS, 0.1, lerp(3.3, 0.0, k * k), 0.2), { face: 'shock', arms: 'flail', phase: t * 1.3, frizz: 1 }, false, { blob: false, roll: 0.2 * Math.sin(t * 5), pivot: 0.9 }); else f.put('otto', P(ROCKS, 0.1, 0.3, 0.2), { face: 'worried', arms: 'up', soot: 0.1 }, false, { roll: Math.PI / 2, pivot: 0.85 });
        f.world.goat({ pos: P(ROCKS, -1.35, 0.6, -0.75), mood: u > 0 ? 'wide' : 'stand', size: 1.05 }); burst(f, t, h, P(ROCKS, 0.1, 0.5, 0.4), 1.2); f.world.label({ text: 'OUCH', pos: P(ROCKS, -0.1, 1.55, 0.4), k: LBL(t, W.rocks), size: 0.19 });
      },
    },
    // ------------------------------------------------ the marshmallow
    {
      id: 'crater: at least a marshmallow', a: N.toast, b: N.office, look: LAKE_L, hand: 0.8,
      cam: path(O, [[N.toast, [-0.9, 3.2, 4.5], [-0.95, 2.95, -1.0], 50], [N.office, [-0.6, 3.15, 3.8], [-0.85, 2.9, -1.0], 50]]),
      act: (t, f) => { f.world.crater({ t }); f.put('otto', P(O, -1.3, LEDGE, -0.75), { face: 'laugh', arms: 'lever', phase: 0.15, grip: 'marsh', look: 0.8, turn: 0.3, soot: 0.1 }); f.world.goat({ pos: P(O, -2.05, LEDGE, -1.15), mood: t > W.marsh ? 'chew' : 'wide', size: 1.0 }); f.world.blob(0, { pos: P(O, 0.15, lerp(0.4, 1.4, easeOutCubic(remap(t, N.toast, W.marsh))), -1.6), mood: t > W.marsh ? 'burp' : 'grin', size: 1.5, rz: wag(t, 5) }); steam(f, t, P(O, 0.2, 1.4, -0.6), 0.45, 0, 6, 0.7, 1.7); },
    },
    {
      id: 'office: somebody asked', a: N.office, b: N.no, look: OFFICE_L, hand: 0.8,
      cam: path(OFFICE, [[N.office, [0.3, 2.1, 5.9], [0.0, 2.2, -0.4], 52], [N.no, [0.0, 2.1, 5.4], [0.0, 2.15, -0.4], 52]]),
      act: (t, f) => { f.world.office({ t, ring: t < W.asked, ask: { pos: V(0.52, 3.35, 0.3), k: 0.9 * remap(t, W.some1 + 0.05, W.some1 + 0.4) } }); f.world.sci(0, { pos: P(OFFICE, -0.55, 0.62, -0.35), mood: 'shrug', size: 1.9, rz: wag(t, 4) }); },
    },
    {
      id: "office: please don't", a: N.no, b: N.yuck, look: OFFICE_L, hand: 0.8,
      cam: path(OFFICE, [[N.no, [0.1, 2.1, 5.4], [0.0, 2.15, -0.4], 52], [N.yuck, [0.05, 2.15, 4.7], [0.0, 2.2, -0.4], 52]]),
      act: (t, f) => { f.world.office({ t }); f.world.sci(0, { pos: P(OFFICE, -0.62, 0.62, -0.35), mood: 'no', size: 1.9, rz: wag(t, 7, 0.05) }); f.world.sci(1, { pos: P(OFFICE, 0.62, 0.62, -0.35), mood: 'no', size: 1.9, rz: -wag(t, 7, 0.05) }); f.world.label({ text: "PLEASE DON'T", pos: P(OFFICE, 0.0, 3.1, 0.3), k: LBL(t, W.please), size: 0.155 }); },
    },
    {
      id: 'camp: it tastes horrible', a: N.yuck, b: N.recap, look: CAMP_L, hand: 0.8,
      cam: path(CAMP, [[N.yuck, [0.3, 1.8, 5.2], [0.25, 1.65, -0.2], 50], [N.recap, [0.2, 1.75, 4.5], [0.25, 1.65, -0.2], 50]]),
      act: (t, f) => { const y = t > W.taste + 0.1; f.world.camp({ t, bag: false }); for (let i = 0; i < 4; i++) steam(f, t, P(CAMP, VENTS[i].x, VENTS[i].y, VENTS[i].z), 0.75, i * 7, 7, 0.3, 1.8); f.put('otto', P(CAMP, -0.25, 0, 0.1), { face: y ? 'shock' : 'smirk', arms: y ? 'fan' : 'lever', phase: y ? t * 1.6 : 0.6, grip: y ? undefined : 'marsh', skin: '#b8dc88', skinK: remap(t, W.taste, W.horrible + 0.2), look: 0.5 }); f.world.goat({ pos: P(CAMP, 0.72, 0, 0.9), mood: 'bag', size: 1.2, rz: wag(t, 9, 0.04) }); f.world.label({ text: 'YUCK', pos: P(CAMP, -0.25, 2.5, 0.2), k: LBL(t, W.horrible), size: 0.19 }); },
    },
    // ------------------------------------------------ so
    {
      id: 'crater: so you fall', a: N.recap, b: N.last, look: LAKE_L, hand: 1.1,
      cam: path(O, [[N.recap, [-0.5, 4.3, 5.8], [-0.3, 4.0, -0.7], 54], [W.volcano2 - 0.35, [0.0, 3.3, 5.8], [0.0, 2.3, -0.6], 54], [W.volcano2 + 0.4, [0.15, 2.5, 5.8], [0.0, 0.8, -0.4], 54], [N.last, [0.2, 2.2, 5.7], [0.0, 0.6, -0.4], 54]]),
      act: (t, f) => { const h = W.volcano2 + 0.45, k = remap(t, N.recap, h), u = t - h; f.world.crater({ t, splash: { t0: h, x: 0.2, z: 0, k: 1.1 } }); if (u < 0) f.put('otto', P(O, 0.2, lerp(4.6, 0.3, k ** 1.5), 0), { face: 'shock', arms: 'flail', phase: t * 1.3, frizz: 1 }, false, { blob: false, roll: (Math.PI / 2) * k + 0.2 * Math.sin(t * 5) * (1 - k), pivot: 0.85 }); else lie(f, t, 0.2, 0, { face: 'shock', arms: 'up', frizz: 1, soot: 0.15 }, 0.14 * Math.exp(-u * 4) * Math.cos(u * 14)); f.world.goat({ pos: P(O, -1.2, LEDGE, -0.8), mood: 'bag', size: 1.05, rz: wag(t, 6) }); f.world.blob(0, { pos: P(O, 1.4, -0.08, -1.1), mood: u > 0 ? 'burp' : 'calm', size: 0.95, rz: wag(t, 4) }); },
    },
    {
      id: 'crater: nobody gets a snack', a: N.last, b: W.end, look: LAKE_L, hand: 0.7,
      cam: path(O, [[N.last, [0.2, 2.2, 5.7], [0.0, 0.6, -0.4], 54], [W.and4, [0.0, 2.5, 5.9], [-0.1, 0.75, -0.4], 54], [W.end, [-0.1, 2.5, 5.6], [-0.15, 0.75, -0.4], 54]]),
      act: (t, f) => { f.world.crater({ t }); const z = t > W.sizzle; lie(f, t, 0.35, 0, { face: t > W.and4 ? 'angry' : z ? 'worried' : 'neutral', arms: t > W.and4 ? 'cross' : 'up', frizz: 1, soot: 0.15 + 0.35 * remap(t, W.sizzle, W.sizzle + 0.4) }); steam(f, t, P(O, 0.35, 0.45, -0.35), z ? 0.95 : 0.4, 0, 12, 0.9, 1.5); f.world.goat({ pos: P(O, -1.2, LEDGE, -0.8), mood: t > W.and4 && (t * 3) % 1 < 0.5 ? 'munch' : 'bag', size: 1.2, rz: wag(t, 8, 0.04) }); f.world.blob(0, { pos: P(O, 1.4, -0.08, -1.1), mood: t > W.snack ? 'wink' : t > W.and4 ? 'down' : 'grin', size: 1.0, rz: wag(t, 4) }); },
    },
  ];
  joinAt(S, 'lab: melted', N.scale, 0.4);
  joinAt(S, 'crater: the duck', N.floats, 0.3);
  joinAt(S, 'field: 1985', N.crack, 0.2);
  joinAt(S, 'field: pulled', N.mend, 0.4);
  joinAt(S, 'map: no lake', N.only, 0.3);
  joinAt(S, 'office: somebody', N.no, 0.4);
  joinAt(S, 'crater: so', N.last, 0.3);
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

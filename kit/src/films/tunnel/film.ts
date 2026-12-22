// "What Happens If You Jump Through the Earth?": Otto digs a hole through the planet to visit Mabel on the other
// side, jumps in, falls for 19 minutes to the centre, floats through it weightless, slows down all the way up and stops
// right at the edge of Mabel's end of the hole, where she has to grab him (an original story and cast: PILES.md), in the
// Ricks Clips format (STYLE.md). The machinery is the water film's: Shot, join(), the camera helpers, the motion blur,
// the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BORE, buildWorld, EARTH, ER, HOLE, HOUSE, NHOLE, NHOUSE, NIGHT, TUNNEL, World } from './world';
import { CORE_L, DAY_L, EnvKind, FAST_L, Look, NIGHT_L, RISE_L, SPACE_L, STUDIO_L, TUNNEL_L, skyLight, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`tunnel: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`tunnel: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  jumped: at('jumped'),
  hole0: at('hole'),
  fall: at('fall'),
  thirty0: at('thirty-eight'),
  pop: at('pop'),
  side0: at('side'),
  see: at('See'),
  gravity0: at('gravity'),
  pulls0: at('pulls'),
  center0: at('center'),
  otto0: at('Otto'),
  visit: at('visit'),
  who: at('who'),
  opposite: at('opposite'),
  planet: at('planet'),
  so0: at('So'),
  grabs: at('grabs'),
  shovel: at('shovel'),
  starts: at('starts'),
  digging: at('digging'),
  the0: at('The'),
  deepest: at('deepest'),
  twelve: at('twelve'),
  deep: at('deep'),
  and1: at('and', 1),
  hotter: at('hotter'),
  boiling: at('boiling'),
  water: at('water'),
  ottos: at("Otto's"),
  thirteen: at('thirteen'),
  km1: at('kilometers', 1),
  right0: at('right'),
  core: at('core'),
  hot: at('hot'),
  sun: at('Sun'),
  but: at('But'),
  tunnel: at('tunnel'),
  perfect: at('perfect'),
  no0: at('no'),
  air: at('air'),
  heat: at('heat'),
  otto1: at('Otto', 1),
  jumps: at('jumps'),
  surely: at('Surely'),
  smash: at('smash'),
  bottom0: at('bottom'),
  there: at('There'),
  bottom1: at('bottom', 1),
  he0: at('He'),
  faster0: at('faster'),
  after: at('after'),
  nineteen: at('nineteen'),
  shoots: at('shoots'),
  center1: at('center', 1),
  thirty5: at('thirty-five'),
  floating: at('floating'),
  weightless: at('weightless'),
  now: at('Now'),
  back0: at('back'),
  slows: at('slows'),
  up: at('up'),
  just0: at('Just'),
  reaches: at('reaches'),
  stops: at('stops'),
  edge: at('edge'),
  if1: at('If', 1),
  grab: at('grab'),
  falls1: at('falls', 1),
  swinging: at('swinging'),
  forever: at('forever'),
  so1: at('So', 1),
  thirty2: at('thirty-eight', 1),
  just1: at('Just', 1),
  hold: at('hold'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.3, b = 0.5) => smoothstep(w - a, w + b, t); // labels grow in over 0.8 s
const OTTO_P = HOLE.clone().add(V(-1.5, 0, 0.7));
const MABEL_P = NHOLE.clone().add(V(1.5, 0, 0.6));
/** where Otto is on the diagram (in radii, +1 Otto's end, -1 Mabel's): the fall is a swing, a cosine in time */
const swingY = (u: number) => Math.cos(Math.PI * clamp01(u));
/** in the tunnel: Otto's mark (the walls slide, he stays) */
const TO = TUNNEL.clone();

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const tunnelOtto = (f: Film, t: number, pose: Pose, roll: number) => f.put('otto', TO, pose, false, { roll, pivot: 0.9, blob: false });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto leaps into the hole (seen from low, by the rim)
    {
      id: 'hook: the leap',
      a: 0, b: W.hole0, look: DAY_L,
      hand: 0.8,
      cam: (t) => ({ pos: HOLE.clone().add(move(t, 0, 1.0, V(2.4, 0.45, 3.4), V(2.1, 0.4, 3.0), easeOutCubic)), tgt: HOLE.clone().add(V(-0.3, 1.25, 0)), fov: 50 }),
      act: (t, f) => {
        f.world.yard({ hole: 1, dirt: 0, t, sign: HOLE.clone().add(V(-0.58, 0, -1.55)) });
        const u = clamp01(t / 0.95);
        const x = lerp(-1.3, -0.1, u);
        const y = 1.1 * Math.sin(Math.PI * Math.min(u * 0.75, 1)) * 1.0;
        f.put('otto', HOLE.clone().add(V(x, y, 0.1)), { face: 'laugh', arms: 'up', look: -0.3, squash: u < 0.12 ? 0.9 : 1 }, false);
      },
    },
    // ------------------------------------------------ the diagram: through the Earth, 38 minutes, out the other side
    {
      id: 'diagram: the fall',
      a: W.hole0, b: W.see - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: EARTH.clone().add(move(t, W.hole0, W.see, V(0.6, 0.4, 27), V(0.2, 0.1, 23.5), easeInOutSine)), tgt: EARTH.clone().add(V(0, 0, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.earth({ tunnel: 1, dot: swingY(remap(t, W.fall - 0.1, W.side0 + 0.2)), arrows: 0, core: 0.3, t });
        f.world.label({ text: '38 MINUTES', pos: EARTH.clone().add(V(0, ER + 1.4, 1.5)), k: LBL(t, W.thirty0), size: 0.5, dim: 0.9 });
      },
    },
    {
      id: 'diagram: gravity pulls to the centre',
      a: W.see - 0.06, b: W.otto0 - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: EARTH.clone().add(move(t, W.see, W.otto0, V(3.0, -2.0, 24.5), V(2.0, -1.3, 22.5), easeInOutSine)), tgt: EARTH.clone().add(V(0.2, -0.2, 0)), fov: 44 }),
      act: (t, f) => {
        f.world.earth({ tunnel: 0, dot: 1.0, arrows: LBL(t, W.pulls0, 0.3, 0.6), core: 0.3, t });
      },
    },
    // ------------------------------------------------ Otto in his yard, thinking of Mabel
    {
      id: 'Otto wants to visit',
      a: W.otto0 - 0.06, b: W.who - 0.06, look: DAY_L,
      hand: 0.8,
      cam: (t) => ({ pos: OTTO_P.clone().add(move(t, W.otto0, W.who, V(1.0, 1.55, 3.0), V(0.8, 1.5, 2.5), easeInOutSine)), tgt: OTTO_P.clone().add(V(-0.2, 1.3, 0)), fov: 46 }),
      act: (t, f) => {
        f.world.yard({ hole: 0, dirt: 0, t });
        f.put('otto', OTTO_P, { face: 'smug', arms: t < W.visit ? 'hips' : 'point', armsFrom: 'hips', armsK: smoothstep(W.visit - 0.3, W.visit + 0.2, t), look: -0.5, tilt: -0.1, emanata: 0.3 }, false);
      },
    },
    // ------------------------------------------------ Mabel, on the other side of the planet, at night
    {
      id: 'Mabel on the other side',
      a: W.who - 0.06, b: W.so0 - 0.06, look: NIGHT_L,
      hand: 0.6,
      cam: keyPath([
        K(W.who - 0.06, MABEL_P.clone().add(V(0.6, 1.3, 2.6)), MABEL_P.clone().add(V(0, 1.15, 0)), 44),
        K(W.so0 - 0.06, MABEL_P.clone().add(V(-0.6, 2.2, 8.0)), MABEL_P.clone().add(V(1.6, 1.9, -4)), 50),
      ]),
      act: (t, f) => {
        f.world.night(t, NHOLE.clone().add(V(2.85, 0, -0.15)), 0.6);
        f.put('mabel', MABEL_P, { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, false);
      },
    },
    // ------------------------------------------------ he grabs a shovel and starts digging
    {
      id: 'grabs a shovel',
      a: W.so0 - 0.06, b: W.starts - 0.06, look: DAY_L,
      hand: 0.8,
      cam: (t) => ({ pos: OTTO_P.clone().add(move(t, W.so0, W.starts, V(3.2, 1.4, 3.6), V(2.8, 1.3, 3.1), easeInOutSine)), tgt: OTTO_P.clone().add(V(0.9, 1.0, -0.2)), fov: 46 }),
      act: (t, f) => {
        const up = smoothstep(W.grabs, W.grabs + 0.35, t); // stuck in the lawn; he takes the handle and pulls it out
        f.world.yard({ hole: 0.001, dirt: 0, t, shovel: { pos: OTTO_P.clone().add(V(1.0, 0.36 + 0.16 * up, -0.2)), rz: 0.06 - 0.1 * up, ry: 0.63 } });
        f.put('otto', OTTO_P.clone().add(V(0.6, 0, 0)), { face: 'determined', arms: t > W.grabs ? 'lever' : 'down', armsFrom: 'down', armsK: smoothstep(W.grabs - 0.2, W.grabs + 0.2, t), look: 0.5, lean: 0.06 }, false);
      },
    },
    {
      id: 'digging (short)',
      a: W.starts - 0.06, b: W.the0 - 0.06, look: DAY_L,
      hand: 1.0,
      cam: (t) => ({ pos: HOLE.clone().add(V(0.5, 1.15, 4.4)), tgt: HOLE.clone().add(V(-0.4, 0.75, 0)), fov: 46 }),
      act: (t, f) => {
        const ph = 0.5 - 0.5 * Math.cos(t * 13); // his hand and the shovel go down and up together
        f.world.yard({ hole: 0.35 + 0.3 * remap(t, W.starts, W.the0), dirt: 1, t, shovel: { pos: HOLE.clone().add(V(-0.24, 0.42 - 0.28 * ph, 0.12)), rz: 0.45, ry: 0.2 } });
        f.put('otto', HOLE.clone().add(V(-1.0, 0, 0.2)), { face: 'determined', arms: 'lever', phase: ph, look: 0.5, lean: 0.05 * ph, emanata: 0.6 }, false);
      },
    },
    // ------------------------------------------------ the deepest hole ever dug: 12 km, and hotter than boiling water
    {
      id: 'the deepest hole',
      a: W.the0 - 0.06, b: W.ottos - 0.06, look: STUDIO_L,
      hand: 0.5,
      cam: keyPath([
        K(W.the0 - 0.06, BORE.clone().add(V(0.2, -1.6, 23)), BORE.clone().add(V(0, -2.4, 0)), 46),
        K(W.deep, BORE.clone().add(V(-0.4, -3.4, 19)), BORE.clone().add(V(0.4, -3.8, 0)), 46),
        K(W.hotter, BORE.clone().add(V(2.4, -5.4, 13.5)), BORE.clone().add(V(2.6, -5.6, 0)), 44),
        K(W.ottos - 0.06, BORE.clone().add(V(2.8, -5.6, 12.0)), BORE.clone().add(V(3.0, -5.6, 0)), 44),
      ]),
      act: (t, f) => {
        f.world.bore({ depth: smoothstep(W.deepest - 0.2, W.deep + 0.3, t), heat: smoothstep(W.hotter - 0.3, W.water + 0.4, t), t });
        f.world.label({ text: '12 KM DEEP', pos: BORE.clone().add(V(2.0, -4.9, 1.4)), k: LBL(t, W.twelve) * (1 - smoothstep(W.hotter - 0.2, W.hotter + 0.2, t)), size: 0.42, dim: 0.85 });
        f.world.label2({ text: '180°C', pos: BORE.clone().add(V(3.3, -3.0, 1.8)), k: LBL(t, W.boiling), size: 0.3, dim: 0.85 });
      },
    },
    // ------------------------------------------------ Otto's hole: almost 13,000 km, through a core as hot as the Sun
    {
      id: 'diagram: the tunnel and the core',
      a: W.ottos - 0.06, b: W.but - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: keyPath([
        K(W.ottos - 0.06, EARTH.clone().add(V(-1.0, 0.8, 26)), EARTH.clone().add(V(0, 0.2, 0)), 46),
        K(W.right0, EARTH.clone().add(V(-0.6, 0.4, 21)), EARTH.clone().add(V(0, 0.1, 0)), 46),
        K(W.hot, EARTH.clone().add(V(0.2, 0.3, 13.5)), EARTH.clone().add(V(0, 0.3, 0)), 44),
        K(W.but - 0.06, EARTH.clone().add(V(0.4, 0.3, 12.0)), EARTH.clone().add(V(0, 0.35, 0)), 44),
      ]),
      act: (t, f) => {
        f.world.earth({ tunnel: smoothstep(W.ottos, W.km1 + 0.5, t), dot: 1.0, arrows: 0, core: smoothstep(W.core - 0.3, W.core + 0.6, t), t });
        f.world.label({ text: '13,000 KM', pos: EARTH.clone().add(V(0, ER + 1.5, 1.5)), k: LBL(t, W.thirteen) * (1 - smoothstep(W.right0 - 0.2, W.right0 + 0.2, t)), size: 0.5, dim: 0.9 });
        f.world.label2({ text: 'AS HOT AS THE SUN', pos: EARTH.clone().add(V(0, 1.9, 1.8)), k: LBL(t, W.hot), size: 0.25, dim: 0.9 });
      },
    },
    // ------------------------------------------------ but say the tunnel is perfect: no air, no heat
    {
      id: 'the perfect tunnel',
      a: W.but - 0.06, b: W.jumps - 0.15, look: TUNNEL_L,
      hand: 0.5,
      cam: (t) => ({ pos: TO.clone().add(move(t, W.but, W.jumps, V(0.9, 5.0, 1.3), V(0.7, 2.6, 1.0), easeInOutSine)), tgt: TO.clone().add(V(0, -18, 0)), fov: 52 }),
      act: (t, f) => {
        f.world.tunnel({ scroll: 0, heat: 0, t });
        const cy = lerp(5.0, 2.6, easeInOutSine(remap(t, W.but, W.jumps)));
        f.world.label({ text: 'NO AIR, NO HEAT', pos: TO.clone().add(V(-0.03, cy - 3.2, 0)), k: LBL(t, W.no0), size: 0.115, dim: 0.9 });
      },
    },
    // ------------------------------------------------ Otto jumps in
    {
      id: 'jumps in (short)',
      a: W.jumps - 0.15, b: W.surely - 0.12, look: DAY_L,
      hand: 0.9,
      cam: (t) => ({ pos: HOLE.clone().add(V(-0.4, 1.4, 4.6)), tgt: HOLE.clone().add(V(-0.6, 0.9, 0)), fov: 48 }),
      act: (t, f) => {
        f.world.yard({ hole: 1, dirt: 0, t, sign: HOLE.clone().add(V(0.2, 0, -1.7)) });
        const u = remap(t, W.jumps - 0.15, W.surely - 0.12);
        const y = 0.9 * Math.sin(Math.PI * Math.min(u * 1.3, 1)) - 2.6 * smoothstep(0.6, 1, u);
        f.put('otto', HOLE.clone().add(V(lerp(-1.3, 0, u), y, 0.05)), { face: 'determined', arms: 'up', look: 0.2 }, false);
      },
    },
    // ------------------------------------------------ surely he'll smash into the bottom? (falling, from below)
    {
      id: 'falling: the bottom?',
      a: W.surely - 0.12, b: W.there - 0.06, look: TUNNEL_L,
      hand: 0.8,
      cam: (t) => ({ pos: TO.clone().add(V(0.4, 0.45, 2.05)), tgt: TO.clone().add(V(0, 0.15, 0)), fov: 68 }),
      act: (t, f) => {
        const d = t - W.surely;
        f.world.tunnel({ scroll: 4 * d + 3 * d * d, heat: 0, t });
        tunnelOtto(f, t, { face: t < W.smash ? 'worried' : 'shock', arms: 'flail', phase: t, look: -0.6, emanata: 0.8 }, 0.15 * Math.sin(t * 2.2));
      },
    },
    {
      id: 'no bottom (short)',
      a: W.there - 0.06, b: W.bottom1 + 0.36, look: TUNNEL_L,
      hand: 0.6,
      cam: (t) => ({ pos: TO.clone().add(V(0.6, 1.0, 0.8)), tgt: TO.clone().add(V(0, -30, 0)), fov: 56 }),
      act: (t, f) => {
        const d = t - W.surely;
        f.world.tunnel({ scroll: 4 * d + 3 * d * d, heat: 0, t });
      },
    },
    // ------------------------------------------------ faster and faster
    {
      id: 'faster and faster',
      a: W.bottom1 + 0.36, b: W.after - 0.06, look: FAST_L,
      hand: 1.0,
      cam: (t) => shake({ pos: TO.clone().add(V(0.2, 0.75, 2.05)), tgt: TO.clone().add(V(0, 0.2, 0)), fov: 62 }, t, W.he0, 0.03, 0.2, 18),
      act: (t, f) => {
        const d = t - W.surely;
        f.world.tunnel({ scroll: 4 * d + 3 * d * d + 25 * Math.max(0, t - W.faster0) ** 2, heat: 0.15 * smoothstep(W.faster0, W.after, t), t });
        tunnelOtto(f, t, { face: 'shock', arms: 'flail', phase: t * 1.5, look: 0.4, shake: 3 }, 0.6 * Math.sin(t * 1.3) + 0.3 * (t - W.he0));
      },
    },
    // ------------------------------------------------ the diagram: through the centre at 35,000 km/h after 19 minutes
    {
      id: 'diagram: through the centre',
      a: W.after - 0.06, b: W.floating - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: EARTH.clone().add(move(t, W.after, W.floating, V(-2.2, 1.0, 19), V(-1.0, 0.2, 15.5), easeInOutSine)), tgt: EARTH.clone().add(V(0.4, 0, 0)), fov: 46 }),
      act: (t, f) => {
        const u = t < W.center1 ? lerp(0.18, 0.5, remap(t, W.after - 0.06, W.center1)) : lerp(0.5, 0.6, remap(t, W.center1, W.floating - 0.06));
        f.world.earth({ tunnel: 1, dot: swingY(u), arrows: 0, core: 0.5, t });
        f.world.label({ text: '35,000 KM/H', pos: EARTH.clone().add(V(0.9, 2.6, 1.5)), k: LBL(t, W.thirty5), size: 0.38, dim: 0.9 });
      },
    },
    // ------------------------------------------------ floating, weightless, at the centre
    {
      id: 'weightless (short)',
      a: W.floating - 0.06, b: W.weightless + 0.28, look: CORE_L,
      hand: 0.6,
      cam: (t) => ({ pos: TO.clone().add(V(0.3, 1.0, 2.05)), tgt: TO.clone().add(V(0, 0.6, 0)), fov: 74 }),
      act: (t, f) => {
        f.world.tunnel({ scroll: 300 + 2 * t, heat: 1, t });
        tunnelOtto(f, t, { face: 'laugh', arms: 'up', phase: t, look: 0.2 }, 0.5 + 0.5 * (t - W.floating));
        f.world.label({ text: 'WEIGHTLESS', pos: TO.clone().add(V(0.15, 1.5, 0.6)), k: LBL(t, W.weightless, 0.35, 0.4), size: 0.09, dim: 0.9 });
      },
    },
    // ------------------------------------------------ gravity pulls him back: slower and slower the whole way up
    {
      id: 'slowing on the way up',
      a: W.weightless + 0.28, b: W.just0 - 0.06, look: RISE_L,
      hand: 0.7,
      cam: (t) => ({ pos: TO.clone().add(move(t, W.now, W.just0, V(-0.35, 1.25, 2.05), V(-0.25, 1.15, 1.95), easeInOutSine)), tgt: TO.clone().add(V(0, 0.15, 0)), fov: 66 }),
      act: (t, f) => {
        const d = remap(t, W.weightless + 0.28, W.just0);
        f.world.tunnel({ scroll: 300 - 30 * (d - d * d / 2), heat: 1 - smoothstep(0, 0.4, d), t });
        tunnelOtto(f, t, { face: t < W.slows ? 'worried' : 'determined', arms: 'up', look: 0.3, tilt: -0.2 }, 0.1 * Math.sin(t * 1.5));
      },
    },
    // ------------------------------------------------ Mabel's side: he rises out of the hole and stops at the edge
    {
      id: 'up at Mabel\'s side',
      a: W.just0 - 0.06, b: W.grab - 0.3, look: NIGHT_L,
      hand: 0.6,
      cam: keyPath([
        K(W.just0 - 0.06, NHOLE.clone().add(V(2.4, 2.6, 8.5)), NHOLE.clone().add(V(0.7, 1.4, -1.0)), 48),
        K(W.stops, NHOLE.clone().add(V(1.0, 1.5, 5.0)), NHOLE.clone().add(V(0.6, 0.9, 0)), 58),
        K(W.grab - 0.3, NHOLE.clone().add(V(0.9, 1.3, 4.8)), NHOLE.clone().add(V(0.6, 0.9, 0)), 60),
      ]),
      act: (t, f) => {
        f.world.night(t, NHOLE.clone().add(V(-0.9, 0, -1.8)));
        const rise = smoothstep(W.reaches - 0.4, W.stops, t);
        const y = lerp(-2.0, -1.05, Math.sin(rise * Math.PI / 2)) - 0.15 * smoothstep(W.if1, W.grab, t);
        f.put('otto', NHOLE.clone().add(V(0, y, 0.1)), { face: t < W.stops ? 'determined' : 'shock', arms: 'up', look: 0.6, emanata: t > W.stops ? 0.8 : 0 }, false, { blob: false });
        f.put('mabel', NHOLE.clone().add(V(1.15, 0, 0.6)), { face: t < W.stops ? 'neutral' : 'shock', arms: t < W.stops ? 'down' : 'shrug', look: -0.7 }, true);
      },
    },
    {
      id: 'Mabel grabs (short)',
      a: W.grab - 0.3, b: W.falls1 - 0.27, look: NIGHT_L,
      hand: 1.0,
      cam: (t) => ({ pos: NHOLE.clone().add(V(0.5, 1.1, 5.0)), tgt: NHOLE.clone().add(V(0.5, 0.6, 0)), fov: 60 }),
      act: (t, f) => {
        f.world.night(t, NHOLE.clone().add(V(-0.9, 0, -1.8)));
        f.put('otto', NHOLE.clone().add(V(0, -1.25 - 0.2 * remap(t, W.grab - 0.3, W.falls1), 0.1)), { face: 'shock', arms: 'up', look: 0.6, emanata: 0.8 }, false, { blob: false });
        f.put('mabel', NHOLE.clone().add(V(1.2, 0, 0.55)), { face: 'determined', arms: 'raise', look: -0.8, lean: 0.2 }, true);
      },
    },
    // ------------------------------------------------ if she doesn't: back and forth forever
    {
      id: 'diagram: swinging forever',
      a: W.falls1 - 0.27, b: W.so1 - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: EARTH.clone().add(move(t, W.falls1, W.so1, V(2.0, -0.8, 25), V(1.0, -0.3, 22), easeInOutSine)), tgt: EARTH.clone().add(V(0, 0, 0)), fov: 46 }),
      act: (t, f) => {
        const ph = (t - (W.falls1 - 0.27)) * 0.55;
        f.world.earth({ tunnel: 1, dot: -Math.cos(Math.PI * 2 * ph), arrows: 0.6, core: 0.4, t });
        f.world.label({ text: 'FOREVER', pos: EARTH.clone().add(V(0, ER + 1.5, 1.5)), k: LBL(t, W.forever), size: 0.5, dim: 0.9 });
      },
    },
    // ------------------------------------------------ so: Mabel holds on; 38 minutes; don't forget to hold on
    {
      id: 'ending: hold on',
      a: W.so1 - 0.06, b: W.end, look: NIGHT_L,
      hand: 0.6,
      cam: (t) => ({ pos: NHOLE.clone().add(move(t, W.so1, W.end, V(1.0, 1.55, 7.1), V(0.8, 1.45, 6.3), easeInOutSine)), tgt: NHOLE.clone().add(V(0.25, 1.1, 0.9)), fov: 52 }),
      act: (t, f) => {
        f.world.night(t);
        const hug = smoothstep(W.just1 - 0.2, W.just1 + 0.3, t);
        f.put('otto', NHOLE.clone().add(V(-0.3 + 0.12 * hug, 0, 1.85)), { face: 'laugh', arms: hug > 0.5 ? 'raise' : 'wave', phase: t, look: 0.5 }, false);
        f.put('mabel', NHOLE.clone().add(V(0.75, 0, 1.85)), { face: hug > 0.5 ? 'smug' : 'laugh', arms: hug > 0.5 ? 'cross' : 'point', look: -0.5 }, true);
        f.world.label({ text: '38 MINUTES', pos: NHOLE.clone().add(V(0.2, 2.45, 1.5)), k: LBL(t, W.thirty2) * (1 - smoothstep(W.just1 - 0.3, W.just1, t)), size: 0.22, dim: 1, glow: 0.9 });
      },
    },
  ];
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`tunnel: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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

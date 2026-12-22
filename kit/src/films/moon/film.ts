// "What Happens If the Moon Disappears?": Otto finds a cord hanging from the sky, pulls it, and the Moon clicks off. He walks
// into a post, sees more stars than ever, waits for a giant wave that never comes, and watches the slower changes: smaller
// tides, a squeezed beach, corals with no signal and, over millions of years, a planet that wobbles, until Mabel pulls the
// cord again (an original story and cast: films/13-moon/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the
// tunnel film's. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Arms, Face, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BEACH, BLOCK, buildWorld, CORD, ER, GALLERY, MOON_P, POLE_Z, POST, REEF, SPACE, STUDY, World, YARD } from './world';
import { BEACH_L, BLOCK_L, EnvKind, GALLERY_L, Look, MOONLESS, MOONLIT, REEF_DARK, REEF_LIT, SPACE_L, STARRY, STUDY_L, SUMMER_L, WINTER_L, skyLight, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`moon: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`moon: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  vanished: at('vanished'), tonight: at('tonight'), nothing: at('nothing'), but0: at('but'), start: at('start'), tip: at('tip'),
  see: at('See'), tugs: at('tugs'), ocean0: at('ocean'), and0: at('and'), makes: at('makes'), tides0: at('tides'),
  otto0: at('Otto'), fishing: at('fishing'), spots: at('spots'), cord0: at('cord'), hanging: at('hanging'), sky: at('sky'),
  he0: at('He'), pulls0: at('pulls'), click: at('Click'), the0: at('The'), goes: at('goes'), out0: at('out'), first: at('First'), black: at('black'),
  a0: at('A'), hundred: at('hundred'), starlight: at('starlight'), so0: at('so'), otto1: at('Otto', 1), walks: at('walks'), straight: at('straight'), post: at('post'),
  but1: at('But'), stars: at('stars'), better: at('better'), surely: at('Surely'), giant: at('giant'), coming: at('coming'),
  otto2: at('Otto', 2), grabs: at('grabs'), ring: at('ring'), waits: at('waits'), no: at('No'), wave1: at('wave', 1),
  in0: at('In'), lifts: at('lifts'), less: at('less'), meter: at('meter'), instead: at('Instead'), shrink: at('shrink'), more: at('more'), half: at('half'),
  whats: at("What's"), left: at('left'), sun: at('Sun'), crabs: at('Crabs'), lose: at('lose'), most1: at('most', 1), beach: at('beach'),
  corals: at('Corals'), release: at('release'), eggs: at('eggs'), miss: at('miss'), signal: at('signal'),
  but2: at('But', 1), biggest: at('biggest'), slowest: at('slowest'), the1: at('The', 1), keeps: at('keeps'), steady: at('steady'), twenty: at('twenty-three'),
  without: at('Without'), wander: at('wander'), ten: at('ten'), millions: at('millions'), scramble: at('scramble'), seasons: at('seasons'),
  so1: at('So'), mabel: at('Mabel'), pulls1: at('pulls', 1), clicks: at('clicks'), on: at('on', 1), what: at('What'), disappears: at('disappears'),
  dark: at('Dark'), tiny: at('tiny'), and2: at('and', WORDS.filter((x) => x.w === 'and').length - 1), still: at('still'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.2, b = 0.35) => smoothstep(w - a, w + b, t); // a label grows in as its word is said
const DEG = Math.PI / 180;
/** Otto at the pier's end */
const OP = V(-0.05, 0, 0.1);
/** the click: the Moon's light at t (it goes in a tenth of a second) */
const OFF = W.click + 0.04;
const ON = W.clicks + 0.06;
/** talking: a mouth shape that changes about seven times a second */
const yap = (t: number) => [2, 4, 1, 2, 4, 1][Math.floor(t * 7) % 6];

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const S: Shot[] = [
    // ------------------------------------------------ the hook: the Moon over Otto's head vanishes
    {
      id: 'hook: the Moon vanishes (short)',
      a: 0, b: W.tonight, look: MOONLIT,
      lookFn: (t) => mixLook(MOONLIT, MOONLESS, 0.75 * smoothstep(W.vanished + 0.05, W.vanished + 0.18, t)),
      hand: 0.8,
      cam: (t) => ({ pos: move(t, 0, 1, V(0.5, 0.75, 6.0), V(0.35, 0.8, 5.1), easeOutCubic), tgt: V(-0.1, 2.35, 0), fov: 52 }),
      act: (t, f) => {
        const g = remap(t, W.vanished + 0.02, W.vanished + 0.16);
        f.world.pier({ t, moon: 1 - g, cord: V(0, -90, 0), click: remap(t, W.vanished + 0.05, W.vanished + 0.45), ring: null });
        f.put('otto', V(0.45, 0, 0.1), { face: t < W.vanished + 0.1 ? 'smug' : 'shock', arms: t < W.vanished + 0.1 ? 'raise' : 'flail', phase: t * 0.5, look: -0.6, turn: -0.4, emanata: t > W.vanished + 0.12 ? 0.9 : 0 }, false);
      },
    },
    {
      id: 'nothing would crash',
      a: W.tonight, b: W.but0 - 0.06, look: { ...STARRY, tint: [0.75, 0.78, 1.0] },
      hand: 0.7,
      cam: (t) => ({ pos: move(t, W.tonight, W.but0, V(-0.5, 1.45, 3.7), V(-0.3, 1.4, 3.1), easeInOutSine), tgt: V(0.1, 1.25, 0), fov: 48 }),
      act: (t, f) => {
        f.world.pier({ t, moon: 0, cord: V(0, -90, 0), ring: null });
        const calm = smoothstep(W.nothing, W.nothing + 0.3, t);
        f.put('otto', V(0.1, 0, 0.1), { face: t < W.nothing + 0.15 ? 'worried' : 'neutral', arms: 'shrug', armsFrom: 'ears', armsK: calm, look: Math.sin(t * 5) * 0.8, turn: 0.3 * Math.sin(t * 3) }, false);
      },
    },
    // ------------------------------------------------ space: the planet starts to tip; then what the Moon does to the sea
    {
      id: 'the planet tips',
      a: W.but0 - 0.06, b: W.see - 0.25, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: SPACE.clone().add(move(t, W.but0, W.see, V(1.0, 0.5, 21.5), V(0, 0.2, 20.5), easeInOutSine)), tgt: SPACE.clone().add(V(0, -0.6, 0)), fov: 46 }),
      act: (t, f) => {
        const k = smoothstep(W.start - 0.5, W.see - 0.2, t);
        f.world.space({ t, tilt: 23 * DEG + 40 * DEG * k + 0.05 * Math.sin(t * 7) * (1 - k) });
      },
    },
    {
      id: 'the Moon tugs on the ocean',
      a: W.see - 0.25, b: W.and0 - 0.06, look: SPACE_L,
      hand: 0.4,
      cam: (t) => ({ pos: SPACE.clone().add(move(t, W.see, W.and0, V(0.9, 1.4, 21), V(0.6, 1.2, 19.8), easeInOutSine)), tgt: SPACE.clone().add(V(0.55, 0.75, 0)), fov: 46 }),
      act: (t, f) => {
        const k = smoothstep(W.see - 0.2, W.see + 0.5, t);
        const p = smoothstep(W.tugs - 0.3, W.tugs + 0.2, t);
        f.world.space({ t, tilt: lerp(63, 23, k) * DEG, axis: false, moon: k, bulgeDir: 0.5, pull: p, bulge: p * (0.85 + 0.15 * Math.sin(t * 6)) + 0.001 });
      },
    },
    // ------------------------------------------------ the beach: the tide comes up the pole and goes down again
    {
      id: 'the tides',
      a: W.and0 - 0.06, b: W.otto0 - 0.06, look: BEACH_L,
      hand: 0.5,
      cam: (t) => ({ pos: BEACH.clone().add(move(t, W.and0, W.otto0, V(-0.9, 1.75, 1.2), V(0.0, 1.6, 0.4), easeInOutSine)), tgt: BEACH.clone().add(V(0.05, 0.05, POLE_Z)), fov: 50 }),
      act: (t, f) => {
        const u = (t - W.and0) / (W.otto0 - W.and0);
        f.world.beach({ t, level: 0.14 - 0.52 * Math.cos(u * Math.PI * 3), high: 0.87, low: -0.57, deep: true });
      },
    },
    // ------------------------------------------------ Otto fishes off the pier; a cord hangs from the sky
    {
      id: 'fishing, and a cord',
      a: W.otto0 - 0.06, b: W.he0 - 0.05, look: MOONLIT,
      hand: 0.7,
      cam: keyPath([
        K(W.otto0 - 0.06, V(2.2, 1.4, 9.6), V(-0.45, 2.45, 0), 52),
        K(W.fishing + 0.5, V(1.7, 1.35, 7.8), V(-0.35, 2.2, 0), 52),
        K(W.cord0, V(0.75, 1.4, 4.9), V(0.15, 1.6, 0), 48),
        K(W.he0 - 0.05, V(0.45, 1.0, 4.6), V(0.2, 1.85, 0), 50),
      ]),
      act: (t, f) => {
        const s = smoothstep(W.spots - 0.2, W.spots + 0.15, t);
        const pose: Pose = { face: s < 0.5 ? 'smug' : t < W.hanging ? 'shock' : 'smirk', arms: 'lever', phase: 0.25 + 0.08 * Math.sin(t * 2.4), turn: lerp(0.3, 0.7, s), look: lerp(0.5, 0.9, s), tilt: 0.1 * s, emanata: s > 0.5 && t < W.hanging ? 0.8 : 0 };
        f.put('otto', V(-0.3, 0, 0.1), pose, false);
        f.world.pier({ t, moon: 1, rod: { hand: f.hand('otto', V(-0.3, 0, 0.1), 215, 458 + 150 * (pose.phase ?? 0)), dir: 1 } });
      },
    },
    {
      id: 'he pulls it (short)',
      a: W.he0 - 0.05, b: W.click - 0.02, look: MOONLIT,
      hand: 0.9,
      cam: (t) => ({ pos: V(0.75, 1.75, lerp(3.1, 2.75, remap(t, W.he0, W.click))), tgt: V(0.42, 1.6, 0), fov: 50 }),
      act: (t, f) => {
        const p = smoothstep(W.pulls0, W.pulls0 + 0.3, t);
        const o = V(0.2, 0, 0.1);
        f.put('otto', o, { face: 'determined', arms: p > 0.05 ? 'lever' : 'hang', armsFrom: 'hang', armsK: p, phase: 0, turn: 0.5, look: 0.7, squash: 1 - 0.05 * p }, false);
        const h0 = f.hand('otto', o, 200, 168), h1 = f.hand('otto', o, 215, 458);
        f.world.pier({ t, moon: 1, cord: h0.lerp(h1, p) });
      },
    },
    {
      id: 'click (short)',
      a: W.click - 0.02, b: W.the0 - 0.04 + 0.32, look: MOONLIT,
      lookFn: (t) => mixLook(MOONLIT, MOONLESS, smoothstep(OFF, OFF + 0.12, t)),
      hand: 0.3,
      cam: (t) => ({ pos: V(0, 1.5, 5), tgt: MOON_P.clone().add(V(0, -5, 0)), fov: lerp(21, 19.5, remap(t, W.click, W.the0)) }),
      act: (t, f) => {
        f.world.pier({ t, moon: 1 - smoothstep(OFF, OFF + 0.12, t), cord: V(0, -90, 0), ring: null, farCord: true, click: remap(t, OFF + 0.02, OFF + 0.5) });
      },
    },
    // ------------------------------------------------ the night turns black
    {
      id: 'the night turns black',
      a: W.the0 + 0.28, b: W.a0 - 0.06, look: MOONLESS,
      lookFn: (t) => mixLook({ ...MOONLESS, tint: [0.6, 0.64, 0.92] }, { ...MOONLESS, hemi: 0.75, key: 0.35, tint: [0.46, 0.49, 0.76] }, smoothstep(W.first, W.black, t)),
      hand: 0.7,
      cam: (t) => ({ pos: move(t, W.the0, W.a0, V(1.2, 1.5, 4.2), V(1.9, 1.7, 6.4), easeInOutSine), tgt: move(t, W.the0, W.a0, V(0.2, 1.45, 0), V(-0.2, 1.9, 0)), fov: 50 }),
      act: (t, f) => {
        const o = V(0.2, 0, 0.1);
        const hold = t < W.first - 0.1;
        f.put('otto', o, { face: hold ? 'shock' : 'worried', arms: hold ? 'lever' : 'grope', armsFrom: 'lever', armsK: smoothstep(W.first - 0.15, W.first + 0.2, t), phase: hold ? 0 : t * 0.8, look: Math.sin(t * 4) * 0.9, turn: 0.4 * Math.sin(t * 2.2), emanata: hold ? 0.8 : 0 }, false);
        f.world.pier({ t, moon: 0, cord: hold ? f.hand('otto', o, 215, 458) : undefined });
      },
    },
    // ------------------------------------------------ the same bay by full moon and by starlight
    {
      id: 'a hundred times brighter',
      a: W.a0 - 0.06, b: W.so0 - 0.04, look: GALLERY_L,
      hand: 0.4,
      cam: keyPath([
        K(W.a0 - 0.06, GALLERY.clone().add(V(-0.2, 3.5, 5.6)), GALLERY.clone().add(V(0, 3.35, 0)), 50),
        K(W.hundred, GALLERY.clone().add(V(0, 2.7, 7.7)), GALLERY.clone().add(V(0, 2.0, 0)), 52),
        K(W.so0 - 0.04, GALLERY.clone().add(V(0.15, 2.4, 7.4)), GALLERY.clone().add(V(0, 1.85, 0)), 52),
      ]),
      act: (t, f) => {
        f.world.gallery();
        f.world.label('FULL MOON', GALLERY.clone().add(V(-0.62, 2.86, 0.35)), LBL(t, W.a0 + 0.3), 0.23, 0.8, 0);
        f.world.label('100×', GALLERY.clone().add(V(-0.85, 4.3, 0.4)), LBL(t, W.hundred), 0.32, 0.8, 0);
        f.world.label('STARLIGHT', GALLERY.clone().add(V(-0.62, 2.12, 0.35)), LBL(t, W.starlight), 0.23, 0.8, 0);
      },
    },
    // ------------------------------------------------ straight into a post, and the best stars ever
    {
      id: 'into the post, and the stars',
      a: W.so0 - 0.04, b: W.surely - 0.06, look: STARRY,
      hand: 0.7,
      cam: (t) => {
        const c: Cam = shake({ pos: V(0.1, 1.35, 6.0), tgt: V(-0.1, 1.45, 1.2), fov: 48 }, t, W.post + 0.05, 0.09, 6);
        const k = easeInOutCubic(remap(t, W.but1 - 0.3, W.stars + 0.5));
        return { pos: c.pos.lerp(V(0.3, 0.75, 5.4), k), tgt: c.tgt.lerp(V(-0.15, 2.5, -0.5), k), fov: lerp(48, 58, k) };
      },
      act: (t, f) => {
        f.world.pier({ t, moon: 0, ringY: 0.62 }); // the ring hangs low: his face meets the bare post
        const hit = W.post + 0.05;
        const u = remap(t, W.so0, hit);
        const HOLD = 0.13; // his face stays on the post for four frames, then he bounces back
        const X0 = POST.x + 0.43;
        const x = t < hit ? lerp(1.25, X0, u) : lerp(X0, POST.x + 0.72, easeOutCubic(remap(t, hit + HOLD, hit + HOLD + 0.45)));
        const flat = t >= hit && t < hit + HOLD ? 1 : 0;
        const up = smoothstep(W.but1 - 0.1, W.but1 + 0.4, t);
        const face: Face = t < hit ? 'worried' : up < 0.5 ? 'shock' : 'laugh';
        const arms: Arms = t < hit + HOLD ? 'hang' : up < 0.5 ? 'ears' : 'up';
        const hurt = t >= hit ? Math.exp(-Math.max(0, t - hit - HOLD) * 5) * (1 - flat) : 0;
        f.put('otto', V(x, 0, POST.z), { face, arms, armsFrom: t < hit + HOLD ? undefined : up < 0.5 ? 'hang' : 'ears', armsK: up < 0.5 ? remap(t, hit + HOLD, hit + HOLD + 0.15) : smoothstep(W.but1 + 0.15, W.but1 + 0.5, t), phase: t * 0.8, walk: t < hit ? t * 1.7 : undefined, turn: t < hit ? 0.8 : 0.5 * (1 - up), look: t < hit ? 0.9 : 0, tilt: -0.22 * up, lean: -0.12 * hurt, emanata: t >= hit && up < 0.5 ? 1 : 0 }, true);
      },
    },
    // ------------------------------------------------ surely a giant wave? he puts on the rubber ring and waits
    {
      id: 'waiting for the wave',
      a: W.surely - 0.06, b: W.no - 0.05, look: { ...STARRY, tint: [0.75, 0.78, 1.0] },
      hand: 0.7,
      cam: keyPath([
        K(W.surely - 0.06, V(0.35, 1.7, 5.2), V(0.15, 1.95, 0), 50),
        K(W.coming + 0.2, V(0.3, 1.65, 4.8), V(0.15, 1.95, 0), 50),
        K(W.ring, V(-0.3, 1.35, 4.3), V(0, 1.2, 0), 48),
        K(W.no - 0.05, V(-0.2, 1.3, 3.8), V(0, 1.2, 0), 48),
      ]),
      act: (t, f) => {
        const g = smoothstep(W.grabs + 0.12, W.grabs + 0.58, t);
        const p = OP.clone();
        // off its hook on the post, over his head, then down round his waist
        // straight up beside him first, then across: it never passes in front of his face
        const up = easeOutCubic(remap(t, W.grabs - 0.1, W.grabs + 0.06)), over = easeInOutSine(remap(t, W.grabs - 0.02, W.grabs + 0.14));
        const ringAt = V(lerp(POST.x, p.x, over), lerp(lerp(0.62, 2.6, up), 0.83, g), lerp(POST.z + 0.2, p.z, over));
        const tk = LBL(t, W.giant - 0.2) * (1 - smoothstep(W.otto2 - 0.1, W.otto2 + 0.15, t));
        f.world.pier({ t, moon: 0, cord: V(0, -90, 0), ringY: 0.62, ring: t < W.grabs - 0.1 ? 'post' : ringAt, thought: { pos: V(0.4, 2.78, 0.2), k: tk } });
        const w = t > W.waits - 0.1;
        f.put('otto', p, { face: t < W.otto2 ? 'worried' : w ? 'smirk' : 'determined', arms: t < W.grabs - 0.1 ? 'shrug' : g < 0.98 ? 'up' : 'hips', armsFrom: t < W.grabs - 0.1 ? undefined : g < 0.98 ? 'shrug' : 'up', armsK: g < 0.98 ? smoothstep(W.grabs - 0.1, W.grabs + 0.1, t) : smoothstep(W.grabs + 0.5, W.grabs + 0.75, t), look: t < W.otto2 ? 0.7 : Math.sin(t * 3.5) * 0.9, turn: t < W.otto2 ? 0.4 : 0.3 * Math.sin(t * 2.6), talk: t < W.coming + 0.3 ? yap(t) : undefined, squash: 1 + 0.03 * Math.sin(t * 9) }, false);
      },
    },
    {
      id: 'no wave (short)',
      a: W.no - 0.05, b: W.in0 - 0.05, look: STARRY,
      hand: 0.5,
      cam: (t) => ({ pos: V(1.6, 2.5, 9.5), tgt: V(-0.4, 1.7, -4), fov: lerp(52, 50, remap(t, W.no, W.in0)) }),
      act: (t, f) => {
        f.world.pier({ t, moon: 0, cord: V(0, -90, 0), ring: V(OP.x, 0.83, OP.z), calm: 0.25 });
        f.put('otto', OP, { face: 'neutral', arms: 'shrug', armsFrom: 'hips', armsK: smoothstep(W.no, W.no + 0.35, t), look: -0.6, turn: -0.5 }, false);
      },
    },
    // ------------------------------------------------ the open ocean: the Moon lifts it less than a metre
    {
      id: 'less than a meter',
      a: W.in0 - 0.05, b: W.instead - 0.06, look: BLOCK_L,
      hand: 0.4,
      cam: (t) => ({ pos: BLOCK.clone().add(move(t, W.in0, W.instead, V(-1.4, 2.0, 10.4), V(0.2, 1.6, 9.4), easeInOutSine)), tgt: BLOCK.clone().add(V(0.05, 0.55, 0)), fov: 48 }),
      act: (t, f) => {
        const lift = 0.7 * smoothstep(W.lifts - 0.25, W.less, t) + 0.03 * Math.sin(t * 2);
        const o = BLOCK.clone().add(V(-0.55, lift - 0.78, 0.1));
        f.world.block({ t, lift, ring: V(o.x, o.y + 0.86, o.z) });
        f.put('otto', o, { face: t < W.lifts ? 'worried' : t < W.less ? 'shock' : 'laugh', arms: t < W.less ? 'flail' : 'up', armsFrom: t < W.less ? undefined : 'flail', armsK: smoothstep(W.less, W.less + 0.3, t), phase: t * 0.35, look: 0.7, turn: 0.4, tilt: 0.08 * Math.sin(t * 2.2) }, false, { blob: false });
        f.world.label('UNDER 1 METER', BLOCK.clone().add(V(0.15, 2.35, 0.6)), LBL(t, W.less), 0.31);
      },
    },
    // ------------------------------------------------ the tides shrink; the Sun makes the rest
    {
      id: 'the tides shrink, the Sun is left',
      a: W.instead - 0.06, b: W.crabs - 0.06, look: BEACH_L,
      hand: 0.5,
      cam: keyPath([
        K(W.instead - 0.06, BEACH.clone().add(V(0.9, 1.6, 0.4)), BEACH.clone().add(V(0.05, 0.05, POLE_Z)), 50),
        K(W.half + 0.3, BEACH.clone().add(V(0.5, 1.5, 0.4)), BEACH.clone().add(V(0.0, 0.05, POLE_Z)), 50),
        K(W.left + 0.3, BEACH.clone().add(V(-0.1, 1.4, 0.8)), BEACH.clone().add(V(0.1, 0.62, POLE_Z)), 54),
        K(W.crabs - 0.06, BEACH.clone().add(V(-0.1, 1.35, 0.8)), BEACH.clone().add(V(0.1, 0.65, POLE_Z)), 54),
      ]),
      act: (t, f) => {
        const k = smoothstep(W.shrink - 0.1, W.more + 0.3, t);
        const a = lerp(0.72, 0.31, k);
        f.world.beach({ t, level: 0.14 + (a - 0.2) * Math.sin((t - W.instead) * 4.2), high: 0.15 + a, low: 0.15 - a, old: true, deep: true });
        f.world.label('LESS THAN HALF', BEACH.clone().add(V(0.02, 1.6, POLE_Z + 0.5)), LBL(t, W.more) * (1 - smoothstep(W.whats - 0.1, W.whats + 0.15, t)), 0.155);
        f.world.label("THE SUN'S SHARE", BEACH.clone().add(V(0.35, 1.25, POLE_Z + 0.5)), LBL(t, W.left), 0.17);
      },
    },
    // ------------------------------------------------ the crabs lose most of their beach
    {
      id: 'crabs squeezed',
      a: W.crabs - 0.06, b: W.corals - 0.06, look: BEACH_L,
      hand: 0.6,
      cam: (t) => ({ pos: BEACH.clone().add(move(t, W.crabs, W.corals, V(-1.5, 2.3, 9.0), V(-0.4, 1.75, 7.6), easeInOutSine)), tgt: BEACH.clone().add(move(t, W.crabs, W.corals, V(0, 0.55, 2.4), V(0, 0.35, 2.5))), fov: 46 }),
      act: (t, f) => {
        const k = smoothstep(W.lose - 0.1, W.beach + 0.1, t);
        const a = lerp(0.36, 0.13, k);
        f.world.beach({ t, level: 0.3 - a, high: 0.3 + a, low: 0.3 - a, crabs: k, tags: false });
      },
    },
    // ------------------------------------------------ the corals wait for the full moon, and miss it
    {
      id: 'corals miss the signal',
      a: W.corals - 0.06, b: W.but2 - 0.06, look: REEF_LIT,
      lookFn: (t) => mixLook(REEF_LIT, REEF_DARK, smoothstep(W.miss - 0.15, W.miss + 0.1, t)),
      hand: 0.5,
      cam: keyPath([
        K(W.corals - 0.06, REEF.clone().add(V(-0.8, 1.9, 6.6)), REEF.clone().add(V(0.1, 1.05, -0.6)), 50),
        K(W.eggs, REEF.clone().add(V(0.1, 1.5, 6.0)), REEF.clone().add(V(0.15, 0.75, -0.3)), 50),
        K(W.but2 - 0.06, REEF.clone().add(V(0.4, 1.2, 4.9)), REEF.clone().add(V(0.25, 0.45, 0)), 50),
      ]),
      act: (t, f) => {
        const off = smoothstep(W.miss - 0.15, W.miss, t);
        f.world.reef({ t, moon: 1 - off, eggs: smoothstep(W.release - 0.1, W.miss - 0.1, t) * (1 - off) });
        f.world.label('NO SIGNAL', REEF.clone().add(V(0.25, 1.95, 0.4)), LBL(t, W.signal - 0.1), 0.2, 1, 0.35);
      },
    },
    // ------------------------------------------------ Mabel in her study: the slowest change
    {
      id: 'Mabel: the slowest change',
      a: W.but2 - 0.06, b: W.the1 - 0.06, look: STUDY_L,
      hand: 0.6,
      cam: (t) => ({ pos: STUDY.clone().add(move(t, W.but2, W.the1, V(0.5, 1.65, 6.1), V(0.35, 1.55, 5.6), easeInOutSine)), tgt: STUDY.clone().add(V(0.22, 1.4, 0)), fov: 48 }),
      act: (t, f) => {
        f.world.study({ t });
        const slow = t > W.slowest - 0.15;
        f.put('mabel', STUDY.clone().add(V(-0.55, 0, 0.35)), { face: slow ? 'smirk' : 'neutral', arms: slow ? 'lever' : 'raise', armsFrom: slow ? 'raise' : 'down', armsK: slow ? smoothstep(W.slowest - 0.15, W.slowest + 0.2, t) : smoothstep(W.but2, W.biggest, t), phase: 0.1, turn: 0.5, look: slow ? 0.8 : 0.1, tilt: slow ? 0.1 : -0.05, talk: yap(t) }, false);
      },
    },
    // ------------------------------------------------ the tilt: held at 23 degrees, then let go
    {
      id: 'the tilt',
      a: W.the1 - 0.06, b: W.scramble - 0.05, look: SPACE_L,
      hand: 0.4,
      cam: keyPath([
        K(W.the1 - 0.06, SPACE.clone().add(V(-1.2, 1.4, 18.6)), SPACE.clone().add(V(0.35, 0.8, 0)), 48),
        K(W.without, SPACE.clone().add(V(0.2, 1.0, 17.2)), SPACE.clone().add(V(0.35, 0.8, 0)), 48),
        K(W.scramble - 0.05, SPACE.clone().add(V(0.8, 0.8, 15.8)), SPACE.clone().add(V(0.2, 0.75, 0)), 48),
      ]),
      act: (t, f) => {
        const off = smoothstep(W.without, W.without + 0.2, t);
        const w = smoothstep(W.wander - 0.35, W.ten + 0.3, t);
        const a = t * 0.75;
        const tilt = 23 + w * (13 * Math.sin((t - W.wander + 0.35) * 2.6)) + 0.6 * Math.sin(t * 3) * (1 - w);
        f.world.space({ t, tilt: tilt * DEG, spin: t * 1.2, arc: 1, moon: 1 - off, moonPos: V(4.0 * Math.sin(a), 0.9 * Math.cos(a) - 0.6, 5.0 * Math.cos(a)) });
        f.world.label('23°', SPACE.clone().add(V(0.9, ER + 2.15, 0.6)), LBL(t, W.twenty) * (1 - smoothstep(W.without - 0.1, W.without + 0.15, t)), 0.55);
        f.world.label('10° OR MORE', SPACE.clone().add(V(0.1, ER + 2.35, 0.6)), LBL(t, W.ten), 0.52);
      },
    },
    // ------------------------------------------------ the seasons, scrambled: one deckchair, two extremes
    {
      id: 'winter (short)',
      a: W.scramble - 0.05, b: W.seasons - 0.05, look: WINTER_L,
      hand: 0.8,
      cam: (t) => ({ pos: YARD.clone().add(V(-0.2, 1.5, lerp(5.9, 5.6, remap(t, W.scramble, W.seasons)))), tgt: YARD.clone().add(V(0.05, 1.45, 0)), fov: 50 }),
      act: (t, f) => {
        f.world.yard({ t, cold: true });
        f.put('otto', YARD.clone().add(V(-0.25, 0.05, 0.1)), { face: 'worried', arms: 'cross', shake: 7 * Math.sin(t * 70), look: 0.5 }, false);
      },
    },
    {
      id: 'summer (short)',
      a: W.seasons - 0.05, b: W.so1 - 0.06, look: SUMMER_L,
      hand: 0.8,
      cam: (t) => ({ pos: YARD.clone().add(V(0.6, 1.25, lerp(5.6, 5.3, remap(t, W.seasons, W.so1)))), tgt: YARD.clone().add(V(0.25, 1.5, 0)), fov: 50 }),
      act: (t, f) => {
        f.world.yard({ t, cold: false });
        f.put('otto', YARD.clone().add(V(-0.25, 0.05, 0.1)), { face: 'blow', arms: 'fan', phase: t * 0.6, look: -0.4, lean: 0.06 * Math.sin(t * 3), emanata: 0.5 }, false);
      },
    },
    // ------------------------------------------------ Mabel pulls the cord: the Moon clicks back on
    {
      id: 'Mabel turns it back on',
      a: W.so1 - 0.06, b: W.and2 - 0.05, look: MOONLIT,
      lookFn: (t) => mixLook({ ...STARRY, tint: [0.72, 0.75, 1.0] }, MOONLIT, smoothstep(ON, ON + 0.15, t)),
      hand: 0.7,
      cam: keyPath([
        K(W.so1 - 0.06, V(0.25, 1.35, 5.5), V(0.05, 1.45, 0), 48),
        K(W.pulls1 + 0.3, V(0.2, 1.3, 5.2), V(0.03, 1.5, 0), 48),
        K(W.on, V(0.45, 0.95, 5.4), V(-0.05, 1.8, 0), 54),
        K(W.dark, V(0.5, 0.95, 5.7), V(-0.05, 1.8, 0), 54),
        K(W.and2 - 0.05, V(0.6, 1.0, 6.2), V(-0.05, 1.8, 0), 54),
      ]),
      act: (t, f) => {
        const p = smoothstep(W.pulls1 + 0.05, W.pulls1 + 0.4, t);
        const rel = smoothstep(W.on + 0.25, W.on + 0.6, t);
        const m = V(0.32, 0, 0.25);
        const o = V(-0.62, 0, 0.1);
        const mPose: Pose = rel > 0
          ? { face: t > W.dark ? 'smirk' : 'smug', arms: t > W.dark ? 'cross' : 'hips', armsFrom: t > W.dark ? 'hips' : 'lever', armsK: t > W.dark ? smoothstep(W.dark, W.dark + 0.3, t) : rel, look: -0.7, turn: -0.5, tilt: -0.06 }
          : { face: 'determined', arms: p > 0.05 ? 'lever' : 'hang', armsFrom: p > 0.05 ? 'hang' : 'down', armsK: p > 0.05 ? p : smoothstep(W.so1 - 0.05, W.mabel + 0.1, t), phase: 0, look: 0.6, turn: 0.4, squash: 1 - 0.05 * p };
        f.put('mabel', m, mPose, false);
        const h0 = f.hand('mabel', m, 200, 168), h1 = f.hand('mabel', m, 215, 458);
        const back = CORD.clone().setY(1.95);
        const cord = h0.lerp(h1, p).lerp(back, rel);
        f.world.pier({ t, moon: smoothstep(ON, ON + 0.14, t), cord, ring: null, click: remap(t, ON, ON + 0.5) });
        const lit = t > ON + 0.05;
        const q = t > W.what - 0.1;
        f.put('otto', o, { face: !lit ? 'worried' : q ? (t > W.dark ? 'worried' : 'smug') : 'laugh', arms: !lit ? 'grope' : q ? (t > W.dark ? 'shrug' : 'point') : 'up', armsFrom: !lit ? undefined : q ? (t > W.dark ? 'point' : 'up') : 'grope', armsK: !lit ? 1 : q ? (t > W.dark ? smoothstep(W.dark - 0.05, W.dark + 0.25, t) : smoothstep(W.what - 0.1, W.what + 0.2, t)) : smoothstep(ON + 0.05, ON + 0.25, t), phase: t * 0.8, look: q ? 0.8 : 0.4, turn: 0.45, talk: q && t < W.disappears + 0.7 ? yap(t) : undefined, bob: lit && !q ? -12 * Math.abs(Math.sin((t - ON) * 9)) : 0 }, false);
      },
    },
    // ------------------------------------------------ a planet that can't sit still
    {
      id: 'ending: the wobbling planet',
      a: W.and2 - 0.05, b: W.end, look: SPACE_L,
      hand: 0.5,
      cam: (t) => ({ pos: SPACE.clone().add(move(t, W.and2, W.end, V(0.4, 3.7, 9.0), V(0, 3.6, 8.2), easeInOutSine)), tgt: SPACE.clone().add(V(0, 3.0, 0)), fov: 48 }),
      act: (t, f) => {
        const w = 0.24 * Math.sin((t - W.and2) * 5.2);
        f.world.space({ t, tilt: w, axis: false, spin: 1.2 });
        const stand = (who: 'otto' | 'mabel', a0: number, pose: Pose, flip: boolean) => {
          const a = a0 + w;
          f.put(who, SPACE.clone().add(V(Math.sin(a) * (ER - 0.02), Math.cos(a) * (ER - 0.02), 0.25)), { ...pose, lean: -w * 0.5 }, flip, { roll: -a, blob: false });
        };
        stand('otto', -0.17, { face: 'shock', arms: 'flail', phase: t * 0.45, look: 0.4, emanata: 0.6 }, false);
        stand('mabel', 0.17, { face: 'worried', arms: 'shrug', look: -0.7, turn: -0.4 }, false);
      },
    },
  ];
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`moon: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  joinAt(S, 'the planet tips', W.see - 0.25, 0.7);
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
    this.key.shadow.mapSize.set(2048, 2048);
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

  /** where a point of a figure drawn at p is in the world: x px from its middle, y px down its canvas (cast.ts), a little in front */
  hand(who: Who, p: THREE.Vector3, x: number, y: number) {
    const c = this.core.camera.position;
    const yaw = Math.atan2(c.x - p.x, c.z - p.z);
    const m = (who === 'otto' ? OTTO_H : MABEL_H) / 832;
    return p.clone().add(V(Math.cos(yaw) * x * m, (1000 - y) * m, -Math.sin(yaw) * x * m)).add(V(Math.sin(yaw) * 0.04, 0, Math.cos(yaw) * 0.04));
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
    u.uMilky.value = k.milky;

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
  const fake = { hand: () => V(0, 0, 0), put: (who: string, pos: THREE.Vector3) => out.push({ who, pos: pos.toArray() }), world: noop };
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

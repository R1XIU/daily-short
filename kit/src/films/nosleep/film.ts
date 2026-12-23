// "What Happens If You Never Go to Sleep?": Otto skips bed to build the tallest house of cards in the world; his brain
// starts to sleep without him, one small part at a time, and the tower comes down (an original story and cast:
// films/12-nosleep/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the tunnel film's: Shot, join(), the
// camera helpers, the motion blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BEACH, BED, buildWorld, CLOCK, DEN, HALL, JAR, KITCHEN, LADDER, LADDER_TOP, PAGE, SIGNPOST, TOASTER, TOWER, WARD, World, XRAY } from './world';
import { BEACH_L, BED_L, DAYDEN_L, DEN_L, EnvKind, HALL_L, JAR_L, KITCHEN_L, Look, skyLight, TRIM, WARD_L, XRAY_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`nosleep: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`nosleep: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  sleep0: at('sleep'), your0: at('your'), starts: at('starts'), without: at('without'),
  see: at('See'), chemical: at('chemical'), adenosine: at('adenosine'), piles: at('piles'), makes: at('makes'), sleepier1: at('sleepier', 1),
  but0: at('But'), thinks: at('thinks'), waste: at('waste'),
  hes0: at("He's"), building: at('building'), tallest: at('tallest'), world: at('world'),
  so0: at('so'), skipping: at('skipping'), bed: at('bed'),
  at0: at('At'), feels: at('feels'), easy: at('easy'),
  but1: at('But', 1), seventeen: at('seventeen'), hours0: at('hours'), people: at('people'), react: at('react'), slowly: at('slowly'), drinking: at('drinking'),
  by0: at('By'), snaps: at('snaps'), and0: at('and', 2), puts: at('puts'), shoe: at('shoe'), toaster: at('toaster'),
  surely: at('Surely'), push: at('push'), then: at('Then'), happens0: at('happens'),
  his0: at('His'), eyes: at('eyes'), but2: at('but'), three: at('three'), nobodys: at("nobody's"), thats: at("That's"), micro: at('microsleep'),
  tiny: at('Tiny'), switching: at('switching'), one0: at('one'), whileW: at('while'), stays: at('stays'),
  and1: at('And'), notice: at('notice'), until: at('until'), whole1: at('whole', 2), tower: at('tower'), down: at('down'),
  in1: at('In'), nineteen: at('nineteen'), teenager: at('teenager'), stayed: at('stayed'), days: at('days'), doctor: at('doctor'),
  by1: at('By', 1), thought: at('thought'), street: at('street'), was0: at('was'), person: at('person'),
  when: at('When'), slept: at('slept'), fourteen: at('fourteen'),
  record: at('Record'), dont: at("don't"), because: at('because'), just1: at('just', 1), dangerous: at('dangerous'),
  so1: at('So'), never1: at('never', 1), sleep2: at('sleep', 2), you3: at('You'), cant: at("can't"),
  always: at('always'), catches: at('catches'), so2: at('so', 1), pillow: at('pillow'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;
/** he hops down off the ladder as the camera turns to the clock */
const hop = (t: number) => { const u = Math.max(0, t - (W.but1 - 0.42)); return V(0.25 * u, 0.6 * u - 17 * u * u, 0); };

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.2, b = 0.3) => remap(t, w - a, w + b); // a label pops in over half a second (the world's own overshoot)
const UP = LADDER.clone().add(V(0, LADDER_TOP, 0)); // Otto on top of the ladder
/** a sleeper on his back in one of the beds: the feet, for a figure turned on its side with its head on the pillow */
const lie = (bed: THREE.Vector3, h: number) => bed.clone().add(V(-1.0 + 0.82 * h, 1.08, 0.56));
/** kitchen: Otto turns from Mabel and shuffles over to the toaster */
const toToaster = (t: number) => V(0.55, 0, 0.05).lerp(V(0.02, 0, -0.78), smoothstep(W.and0 - 0.4, W.and0 + 0.45, t)).add(KITCHEN);
const mouth = (t: number, on: boolean) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: wide awake at night, a cup in each hand
    {
      id: 'hook: wide awake',
      a: 0, b: W.sleep0 + 0.04, look: DEN_L,
      hand: 0.9,
      cam: (t) => ({ pos: P(DEN, 0, 0, 0).add(move(t, 0, 0.9, V(1.5, 1.9, 4.6), V(1.3, 1.72, 2.75), easeOutCubic)), tgt: P(DEN, 1.12, 1.5, 0.3), fov: 46 }),
      act: (t, f) => {
        f.world.den({ hour: 2.2 + t * 0.6, day: false, cards: 0.35, t, title: false });
        f.put('otto', P(DEN, 1.12, 0, 0.3), { face: 'shock', arms: 'cups', phase: t * 1.5, look: 0.3 * Math.sin(t * 9), emanata: 0.6, shake: 2 * Math.sin(t * 60) }, false);
      },
    },
    // ------------------------------------------------ inside his head: the lamps go to sleep on their own
    {
      id: 'xray: sleeping without you',
      a: W.sleep0 + 0.04, b: W.see - 0.08, look: XRAY_L,
      hand: 0.4,
      cam: (t) => ({ pos: P(XRAY, 0, 0, 0).add(move(t, W.your0, W.see, V(1.4, 0.5, 15.5), V(0.4, 0.2, 13.2), easeInOutSine)), tgt: P(XRAY, 0, -0.35, 0), fov: 42 }),
      act: (t, f) => {
        const k = 0.72 * smoothstep(W.starts - 0.3, W.without + 0.4, t);
        f.world.xray({ asleep: k, lid: 0, look: 0.7 * Math.sin(t * 3), t });
        f.world.zs(P(XRAY, 0.6, 2.35, 0.6), t, 0.55, smoothstep(W.starts, W.without, t));
        f.world.zs(P(XRAY, -1.3, 2.0, 0.6), t + 0.7, 0.45, smoothstep(W.starts + 0.3, W.without, t));
      },
    },
    // ------------------------------------------------ the gumball head fills with adenosine, the lids come down
    {
      id: 'jar: adenosine piles up',
      a: W.see - 0.08, b: W.but0 - 0.08, look: JAR_L,
      hand: 0.4,
      cam: keyPath([
        K(W.see - 0.08, P(JAR, 1.6, 2.2, 10.6), P(JAR, 0, 2.75, 0), 46),
        K(W.adenosine, P(JAR, 0.9, 2.5, 9.2), P(JAR, 0, 3.0, 0), 44),
        K(W.makes - 0.2, P(JAR, 0.3, 2.6, 7.8), P(JAR, 0, 2.5, 0), 44),
        K(W.but0 - 0.08, P(JAR, -0.5, 2.5, 6.6), P(JAR, 0, 2.3, 0), 44),
      ]),
      act: (t, f) => {
        const fill = lerp(0.06, 1, remap(t, W.see, W.sleepier1 + 0.3));
        f.world.jar({ fill, lid: 0.12 + 0.88 * smoothstep(W.makes - 0.2, W.sleepier1 + 0.4, t), t });
        f.world.label({ text: 'ADENOSINE', pos: P(JAR, 0, 5.0, 0.9), k: LBL(t, W.adenosine) * (1 - LBL(t, W.makes - 0.75)), size: 0.31, dim: 0.95 });
      },
    },
    // ------------------------------------------------ Otto by his bed: a waste of time
    {
      id: 'a waste of time',
      a: W.but0 - 0.08, b: W.hes0 - 0.08, look: BED_L,
      hand: 0.8,
      cam: (t) => ({ pos: P(BED, 0, 0, 0).add(move(t, W.but0, W.hes0, V(1.0, 1.7, 5.9), V(0.7, 1.6, 5.1), easeInOutSine)), tgt: P(BED, 0.05, 1.45, 0.4), fov: 48 }),
      act: (t, f) => {
        f.world.bed({ inBed: false, lamp: 1, t });
        const k = smoothstep(W.waste - 0.3, W.waste + 0.15, t);
        f.put('otto', P(BED, 0.42, 0, 1.35), { face: t < W.waste ? 'smug' : 'smirk', arms: t < W.waste - 0.3 ? 'hips' : 'shrug', armsFrom: 'hips', armsK: k, look: t < W.waste ? -0.9 : 0.2, turn: lerp(-0.7, 0.1, k), tilt: -0.08 + 0.18 * k, lean: 0.03 * Math.sin(t * 3) }, false);
      },
    },
    // ------------------------------------------------ the house of cards, from its foot to the top
    {
      id: 'the tallest house of cards',
      a: W.hes0 - 0.08, b: W.so0 - 0.08, look: DEN_L,
      hand: 0.7,
      cam: keyPath([
        K(W.hes0 - 0.08, P(TOWER, 0.9, 0.55, 2.3), P(TOWER, 0.05, 0.45, 0), 50),
        K(W.tallest, P(TOWER, 0.7, 0.8, 4.0), P(TOWER, -0.3, 1.35, 0), 52),
        K(W.so0 - 0.08, P(TOWER, 0.3, 0.95, 5.3), P(TOWER, -0.4, 1.75, 0), 52),
      ]),
      act: (t, f) => {
        f.world.den({ hour: 18.6 + 0.5 * (t - W.hes0), day: false, cards: lerp(0.55, 0.86, remap(t, W.hes0, W.world)), t, cardUp: -0.35 });
        f.put('otto', UP, { face: 'determined', arms: 'lever', phase: 0.35 + 0.3 * Math.sin(t * 7), look: 0.7, turn: 0.5, lean: 0.03 * Math.sin(t * 3.5) }, false, { blob: false });
      },
    },
    // ------------------------------------------------ skipping bed: he strolls past it
    {
      id: 'skipping bed (short)',
      a: W.so0 - 0.08, b: W.skipping + 0.13, look: BED_L,
      hand: 0.7,
      cam: (t) => ({ pos: P(BED, 0, 0, 0).add(move(t, W.so0, W.at0, V(-0.7, 1.15, 5.0), V(0.5, 1.25, 5.0), easeInOutSine)), tgt: P(BED, 0, 0, 0).add(move(t, W.so0, W.at0, V(-0.35, 1.45, -0.3), V(0.35, 1.45, -0.3), easeInOutSine)), fov: 50 }),
      act: (t, f) => {
        f.world.bed({ inBed: false, lamp: 1, t });
        const u = remap(t, W.so0 - 0.08, W.at0);
        f.put('otto', P(BED, lerp(-1.0, 0.95, u), 0.12, -1.25), { face: t < W.skipping ? 'smirk' : 'laugh', arms: t < W.skipping - 0.2 ? 'down' : 'wave', armsFrom: 'down', armsK: smoothstep(W.skipping - 0.2, W.skipping + 0.15, t), phase: t * 0.8, walk: t * 1.8, turn: 0.4, look: t < W.skipping ? 0.6 : -0.4 }, false, { blob: false });
      },
    },
    {
      id: 'night night (short)',
      a: W.skipping + 0.13, b: W.at0 - 0.1, look: BED_L,
      hand: 0.7,
      cam: (t) => ({ pos: P(BED, 0, 0, 0).add(move(t, W.skipping, W.at0, V(0.75, 1.5, 2.1), V(0.95, 1.5, 1.8), easeInOutSine)), tgt: P(BED, 0, 0, 0).add(move(t, W.skipping, W.at0, V(0.2, 1.42, -1.25), V(0.8, 1.42, -1.25), easeInOutSine)), fov: 48 }),
      act: (t, f) => {
        f.world.bed({ inBed: false, lamp: 1, t });
        const u = remap(t, W.so0 - 0.08, W.at0);
        f.put('otto', P(BED, lerp(-1.0, 0.95, u), 0.12, -1.25), { face: t < W.skipping ? 'smirk' : 'laugh', arms: t < W.skipping - 0.2 ? 'down' : 'wave', armsFrom: 'down', armsK: smoothstep(W.skipping - 0.2, W.skipping + 0.15, t), phase: t * 0.8, walk: t * 1.8, turn: 0.4, look: t < W.skipping ? 0.6 : -0.4 }, false, { blob: false });
      },
    },
    // ------------------------------------------------ at first, it feels easy
    {
      id: 'it feels easy',
      a: W.at0 - 0.1, b: W.but1 - 0.1, look: DEN_L,
      hand: 0.8,
      cam: (t) => ({ pos: P(DEN, 0, 0, 0).add(move(t, W.at0, W.but1, V(-2.0, 2.1, 4.1), V(-1.75, 2.3, 3.7), easeInOutSine)), tgt: P(DEN, -0.2, 2.35, -0.7), fov: 47 }),
      act: (t, f) => {
        f.world.den({ hour: 20.4 + 0.5 * (t - W.at0), day: false, cards: lerp(0.86, 0.97, remap(t, W.at0, W.easy + 0.3)), t, title: false });
        f.put('otto', UP.clone().add(hop(t)), { face: t < W.feels ? 'smug' : 'laugh', arms: t < W.feels ? 'lever' : 'up', armsFrom: 'lever', armsK: smoothstep(W.feels - 0.1, W.feels + 0.3, t), phase: 0.3, look: 0.4, turn: 0.25, emanata: t > W.feels ? 0.8 : 0 }, false, { blob: false });
      },
    },
    // ------------------------------------------------ the clock: seventeen hours; then Mabel's ruler test, and he grabs too late
    {
      id: 'seventeen hours awake',
      a: W.but1 - 0.1, b: W.by0 - 0.1, look: DEN_L,
      hand: 0.6,
      cam: keyPath([
        K(W.but1 - 0.1, P(CLOCK, 0.7, -0.05, 3.7), P(CLOCK, 0.03, -0.12, 0), 38),
        K(W.hours0 + 0.3, P(CLOCK, 0.45, 0.0, 3.4), P(CLOCK, 0.03, -0.1, 0), 38),
        K(W.react - 0.1, P(DEN, 0.3, 1.55, 5.7), P(DEN, 0.1, 1.35, 0.6), 46),
        K(W.by0 - 0.1, P(DEN, 0.12, 1.5, 5.6), P(DEN, 0.1, 1.38, 0.6), 46),
      ]),
      act: (t, f) => {
        const go = W.react + 0.05; // Mabel lets go
        const d = Math.max(0, t - go);
        const y = Math.max(0.43, 1.12 - 2.6 * d * d);
        f.world.den({ hour: lerp(21.4, 24, smoothstep(W.but1, W.seventeen + 0.35, t)), day: false, cards: 0.97, t, ruler: y, title: t > W.seventeen });
        f.world.label({ text: '17 HOURS AWAKE', pos: P(CLOCK, 0.06, 0.74, 0.3), k: LBL(t, W.seventeen) * (1 - LBL(t, W.people - 0.5)), size: 0.084 });
        const grab = smoothstep(W.drinking - 0.25, W.drinking - 0.05, t);
        if (t < W.seventeen + 0.1) f.put('otto', UP.clone().add(hop(t)), { face: 'laugh', arms: 'up', look: 0.4, turn: 0.25 }, false, { blob: false });
        else f.put('mabel', P(DEN, -0.36, 0, 0.6), { face: t < go ? 'neutral' : t < W.drinking ? 'worried' : 'shock', arms: 'wave', phase: 0, look: 0.6, turn: 0.3 }, false);
        if (t >= W.seventeen + 0.1) f.put('otto', P(DEN, 0.66, 0, 0.55), { face: grab < 0.5 ? 'sleepy' : 'shock', arms: 'lever', phase: lerp(0.75, 1, grab) + 0.04 * Math.sin(t * 4), look: 0.5, turn: 0.35, lean: 0.05 * Math.sin(t * 1.7) + 0.08 * grab, tilt: 0.12 * (1 - grab), emanata: grab }, true);
        f.world.label({ text: 'TOO SLOW', pos: P(DEN, 0.14, 2.98, 0.7), k: LBL(t, W.drinking - 0.1), size: 0.17 }, 1);
      },
    },
    // ------------------------------------------------ morning: he snaps at Mabel
    {
      id: 'kitchen: snaps at Mabel',
      a: W.by0 - 0.1, b: W.and0 - 0.02, look: KITCHEN_L,
      hand: 0.9,
      cam: (t) => ({ pos: P(KITCHEN, 0, 0, 0).add(move(t, W.by0, W.and0, V(-0.6, 1.5, 4.6), V(-0.2, 1.5, 4.0), easeInOutSine)), tgt: P(KITCHEN, 0.0, 1.4, 0), fov: 48 }),
      act: (t, f) => {
        f.world.kitchen({ shoe: t > W.and0 - 0.15 ? 0 : -1, popK: 0, t });
        const m = t > W.snaps - 0.15;
        const calm = smoothstep(W.and0 - 0.35, W.and0 - 0.05, t);
        f.put('mabel', P(KITCHEN, -0.52, 0, 0), { face: m ? 'shock' : 'laugh', arms: m ? 'shrug' : 'wave', phase: t, look: 0.7, turn: 0.4, lean: m ? -0.1 : 0 }, false);
        if (calm > 0) f.put('otto', toToaster(t), { face: 'sleepy', arms: 'raise', armsFrom: 'point', armsK: calm, look: 0.7 - 1.4 * calm, turn: 0.4 * (1 - calm), tilt: -0.1 * calm, lean: 0.1 - 0.14 * calm }, true);
        else f.put('otto', toToaster(t), { face: m ? 'angry' : 'sleepy', arms: m ? 'point' : 'down', armsFrom: 'down', armsK: smoothstep(W.snaps - 0.15, W.snaps + 0.1, t), look: 0.7, turn: 0.4, lean: m ? 0.1 : 0.03, emanata: m ? 1 : 0, talk: mouth(t, m), shake: m ? 3 * Math.sin(t * 50) : 0 }, true);
      },
    },
    {
      id: 'kitchen: the shoe goes in',
      a: W.and0 - 0.02, b: W.toaster + 0.12, look: KITCHEN_L,
      hand: 0.8,
      cam: (t) => ({ pos: P(KITCHEN, 0, 0, 0).add(move(t, W.and0, W.toaster, V(0.9, 1.75, 2.7), V(0.75, 1.75, 2.3), easeInOutSine)), tgt: P(KITCHEN, 0.36, 1.5, -1.0), fov: 48 }),
      act: (t, f) => {
        const k = smoothstep(W.shoe - 0.05, W.toaster - 0.05, t);
        f.world.kitchen({ shoe: k, popK: 0, t });
        if (t < W.and0 + 0.8) f.put('mabel', P(KITCHEN, -0.52, 0, 0), { face: 'shock', arms: 'shrug', phase: t, look: 0.7, turn: 0.4, lean: -0.1 }, false);
        f.put('otto', toToaster(t), { face: 'sleepy', arms: k > 0.55 ? 'down' : 'raise', armsFrom: 'raise', armsK: smoothstep(0.55, 1, k), look: -0.7, tilt: -0.1, lean: -0.04 }, true);
      },
    },
    {
      id: 'toaster pops (short)',
      a: W.toaster + 0.12, b: W.surely - 0.08, look: KITCHEN_L,
      hand: 1.2,
      cam: (t) => shake({ pos: P(TOASTER, 0.3, 0.55, 2.5), tgt: P(TOASTER, -0.2, 0.55, 0), fov: 48 }, t, W.toaster + 0.2, 0.05, 6),
      act: (t, f) => {
        f.world.kitchen({ shoe: 1, popK: remap(t, W.toaster + 0.18, W.surely + 0.3), t });
        f.put('otto', P(KITCHEN, 0.02, 0, -0.95), { face: 'shock', arms: 'up', look: 0.8, turn: 0.3, emanata: 1, lean: -0.1 }, false);
      },
    },
    // ------------------------------------------------ surely he can push through: up the ladder again, day two
    {
      id: 'push through?',
      a: W.surely - 0.08, b: W.then - 0.08, look: DAYDEN_L,
      hand: 0.8,
      cam: (t) => ({ pos: P(DEN, 0, 0, 0).add(move(t, W.surely, W.then, V(1.3, 1.5, 4.6), V(0.7, 1.7, 4.2), easeInOutSine)), tgt: P(DEN, -0.45, 2.0, -0.6), fov: 48 }),
      act: (t, f) => {
        f.world.den({ hour: 9.1, day: true, dayCard: 3, title: false, cards: lerp(0.97, 0.99, remap(t, W.surely, W.then)), t });
        const nod = Math.max(0, Math.sin((t - W.surely) * 4.2)) ** 3;
        f.put('otto', UP, { face: nod > 0.4 ? 'sleepy' : 'determined', arms: 'lever', phase: 0.3 + 0.35 * nod, look: 0.6, turn: 0.4, tilt: 0.28 * nod, lean: 0.06 * nod - 0.02 }, false, { blob: false });
      },
    },
    {
      id: 'then it happens',
      a: W.then - 0.08, b: W.his0 - 0.1, look: DAYDEN_L,
      hand: 0.6,
      cam: (t) => ({ pos: P(UP, 0, 0, 0).add(move(t, W.then, W.his0, V(0.5, 1.55, 2.15), V(0.35, 1.52, 1.75), easeInOutSine)), tgt: P(UP, 0.02, 1.4, 0), fov: 44 }),
      act: (t, f) => {
        f.world.den({ hour: 9.1, day: true, dayCard: 3, title: false, cards: 0.99, t });
        const k = smoothstep(W.then, W.happens0 + 0.35, t);
        f.put('otto', UP, { face: k < 0.8 ? 'sleepy' : 'neutral', arms: 'lever', phase: 0.3, look: 0.6 * (1 - k), turn: 0.4 * (1 - k), tilt: 0.16 * Math.sin(k * Math.PI) }, false, { blob: false, still: true });
      },
    },
    // ------------------------------------------------ the microsleep: eyes open, nobody home
    {
      id: 'nobody home',
      a: W.his0 - 0.1, b: W.tiny - 0.1, look: DAYDEN_L,
      hand: 0.35,
      cam: keyPath([
        K(W.his0 - 0.1, P(UP, 0.0, 1.4, 2.35), P(UP, 0.05, 1.42, 0), 46),
        K(W.nobodys, P(UP, 0.1, 1.45, 2.7), P(UP, 0.03, 1.5, 0), 46),
        K(W.tiny - 0.1, P(UP, 0.35, 1.45, 2.75), P(UP, 0.03, 1.55, 0), 46),
      ]),
      act: (t, f) => {
        f.world.den({ hour: 9.1, day: true, dayCard: 3, title: false, cards: 0.99, t });
        f.put('otto', UP, { face: 'neutral', arms: 'lever', phase: 0.3, look: 0, turn: 0, tilt: 0.04 * Math.sin(t * 1.4), bob: 3 * Math.sin(t * 2) }, false, { blob: false, still: true });
        const c = f.core.camera.position.clone().sub(P(UP, 0, 1.72, 0)).setY(0).normalize().multiplyScalar(0.1);
        f.world.home(P(UP, 0, 1.83, 0).add(c), LBL(t, W.nobodys, 0.1, 0.35));
        f.world.zs(P(UP, 0.4, 1.6, 0.15), t, 0.12, smoothstep(W.but2, W.three + 0.2, t));
        f.world.label({ text: '3 SECONDS', pos: P(UP, 0.03, 2.27, 0.1), k: LBL(t, W.three) * (1 - LBL(t, W.nobodys - 0.55)), size: 0.14 });
        f.world.label({ text: 'MICROSLEEP', pos: P(UP, 0.03, 2.27, 0.1), k: LBL(t, W.micro - 0.05), size: 0.118 }, 1);
      },
    },
    // ------------------------------------------------ inside: small parts switch off, one by one
    {
      id: 'xray: one by one',
      a: W.tiny - 0.1, b: W.and1 - 0.08, look: XRAY_L,
      hand: 0.35,
      cam: keyPath([
        K(W.tiny - 0.1, P(XRAY, -0.9, 1.2, 7.4), P(XRAY, 0.0, 0.85, 0), 42),
        K(W.one0 + 0.3, P(XRAY, 0.3, 1.2, 8.6), P(XRAY, 0.05, 1.0, 0), 42),
        K(W.and1 - 0.08, P(XRAY, 0.9, 1.4, 10.6), P(XRAY, 0, 1.3, 0), 42),
      ]),
      act: (t, f) => {
        f.world.xray({ asleep: 0.6 * remap(t, W.tiny + 0.2, W.whileW + 0.2), lid: 0, look: 0, t });
        f.world.label({ text: 'ASLEEP', pos: P(XRAY, 0, 2.6, 0.8), k: LBL(t, W.switching) * (1 - LBL(t, W.whileW - 0.3)), size: 0.24 });
        f.world.label({ text: 'STILL AWAKE', pos: P(XRAY, 0, 3.2, 0.8), k: LBL(t, W.stays - 0.1), size: 0.3 }, 1);
      },
    },
    // ------------------------------------------------ he doesn't notice, until the whole tower comes down
    {
      id: 'the tower comes down',
      a: W.and1 - 0.08, b: W.in1 - 0.08, look: DAYDEN_L,
      hand: 0.8,
      cam: (t) => shake({ pos: P(DEN, 0, 0, 0).add(move(t, W.and1, W.down, V(-0.5, 1.5, 5.0), V(0.7, 1.3, 5.9), easeInOutSine)), tgt: P(DEN, 0.02, 1.62, -0.6), fov: 51 }, t, W.until + 0.75, 0.07, 3),
      act: (t, f) => {
        const t0 = W.until - 0.05;
        f.world.den({ hour: 9.1, day: true, dayCard: 2, cardUp: 0.25, title: false, cards: 0.99, t: t + (t > W.notice ? 0.4 * Math.sin(t * 22) : 0), crash: t > t0 ? t - t0 : null });
        const awake = t > W.whole1 + 0.15;
        f.put('otto', UP, awake ? { face: 'shock', arms: 'flail', phase: t * 0.8, look: 0.6, turn: 0.35, emanata: 1 } : { face: 'neutral', arms: 'lever', phase: 0.3, look: 0 }, false, { blob: false, still: !awake });
        if (!awake) f.world.zs(P(UP, 0.3, 1.8, 0.15), t, 0.2, 1);
      },
    },
    // ------------------------------------------------ 1964: eleven days, a doctor watching
    {
      id: '1964: eleven days',
      a: W.in1 - 0.08, b: W.by1 - 0.1, look: BEACH_L,
      hand: 0.6,
      cam: keyPath([
        K(W.in1 - 0.08, P(BEACH, 0.9, 2.3, 9.2), P(BEACH, -0.2, 2.1, -1), 46),
        K(W.teenager, P(BEACH, 0.2, 1.8, 7.0), P(BEACH, -0.15, 1.75, 0), 46),
        K(W.by1 - 0.1, P(BEACH, -0.2, 1.7, 6.0), P(BEACH, -0.15, 1.6, 0), 46),
      ]),
      act: (t, f) => {
        const day = lerp(1, 11, remap(t, W.stayed, W.days));
        f.world.beach({ person: 0, day, t });
        const k = remap(t, W.stayed, W.days);
        f.put('teen', P(BEACH, -0.12, 0, 0.3), { face: k < 0.4 ? 'smug' : 'sleepy', arms: t < W.stayed ? 'wave' : 'down', armsFrom: 'wave', armsK: smoothstep(W.stayed, W.stayed + 0.3, t), phase: t, tilt: 0.2 * k * Math.sin(t * 2.2), lean: 0.07 * k * Math.sin(t * 1.6), look: 0.2 }, false);
        f.put('doc', P(BEACH, 0.72, 0, 0.1), { face: t > W.doctor - 0.2 ? 'worried' : 'neutral', arms: 'cross', look: 0.7, turn: 0.45, tilt: 0.05 }, true);
        f.world.label({ text: '1964', pos: P(BEACH, 0.0, 3.35, 0.2), k: LBL(t, W.nineteen + 0.2) * (1 - LBL(t, W.stayed)), size: 0.34 });
      },
    },
    // ------------------------------------------------ day four: the street sign is a person
    {
      id: 'the street sign',
      a: W.by1 - 0.1, b: W.when - 0.1, look: BEACH_L,
      hand: 0.6,
      cam: keyPath([
        K(W.by1 - 0.1, P(BEACH, -0.65, 1.9, 4.0), P(BEACH, -0.95, 1.9, -0.75), 44),
        K(W.thought - 0.22, P(BEACH, -0.6, 1.9, 3.8), P(BEACH, -0.9, 1.9, -0.75), 44),
        K(W.street + 0.3, P(SIGNPOST, -0.5, 1.6, 5.7), P(SIGNPOST, -0.32, 1.5, 0), 46),
        K(W.when - 0.1, P(SIGNPOST, -0.2, 1.6, 5.4), P(SIGNPOST, -0.3, 1.5, 0), 46),
      ]),
      act: (t, f) => {
        const k = remap(t, W.was0 - 0.1, W.was0 + 0.4);
        f.world.beach({ person: k, day: 4, t });
        f.put('teen', P(SIGNPOST, -1.12, 0, 0.1), { face: k > 0.2 ? 'laugh' : 'sleepy', arms: k > 0.2 ? 'wave' : 'down', armsFrom: 'down', armsK: smoothstep(W.was0, W.was0 + 0.3, t), phase: t, look: 0.7, turn: 0.5, tilt: 0.08 * Math.sin(t * 2) }, false);
      },
    },
    // ------------------------------------------------ then he slept for fourteen hours
    {
      id: 'fourteen hours',
      a: W.when - 0.1, b: W.record - 0.1, look: WARD_L,
      hand: 0.5,
      cam: (t) => ({ pos: P(WARD, 0, 0, 0).add(move(t, W.when, W.record, V(0.5, 2.0, 7.2), V(-0.1, 1.9, 6.2), easeInOutSine)), tgt: P(WARD, -0.08, 1.8, 0), fov: 48 }),
      act: (t, f) => {
        f.world.ward({ hour: lerp(8, 22, smoothstep(W.slept - 0.4, W.fourteen + 0.5, t)), t });
        f.put('teen', lie(WARD, 1.7), { face: 'smug', blink: true, arms: 'belly' }, false, { roll: 1.47, blob: false, still: true });
        f.put('doc', P(WARD, 0.85, 0.15, -1.15), { face: 'smug', arms: 'cross', look: -0.6, turn: -0.3 }, false, { blob: false });
        f.world.zs(P(WARD, -0.75, 1.5, 0.7), t, 0.24, 1);
        f.world.label({ text: '14 HOURS', pos: P(WARD, 0, 4.0, -1.2), k: LBL(t, W.fourteen), size: 0.26 });
      },
    },
    // ------------------------------------------------ the record book: closed, too dangerous
    {
      id: 'the record book',
      a: W.record - 0.1, b: W.because - 0.08, look: HALL_L,
      hand: 0.6,
      cam: (t) => ({ pos: P(HALL, 0, 0, 0).add(move(t, W.record, W.because, V(-0.9, 1.6, 6.6), V(-0.2, 1.85, 5.7), easeInOutSine)), tgt: P(HALL, 0.03, 1.8, 0), fov: 48 }),
      act: (t, f) => {
        f.world.hall({ stamp: 0, t });
        const no = t > W.dont - 0.1;
        f.put('mabel', P(HALL, -0.74, 0, 1.0), { face: no ? 'determined' : 'neutral', arms: no ? 'raise' : 'cross', armsFrom: 'cross', armsK: smoothstep(W.dont - 0.1, W.dont + 0.2, t), look: 0.5, turn: no ? 0.25 * Math.sin(t * 7) : 0.4 }, true);
      },
    },
    {
      id: 'the stamp',
      a: W.because - 0.08, b: W.so1 - 0.1, look: HALL_L,
      hand: 0.8,
      cam: (t) => shake({ pos: P(PAGE, 0, 0, 0).add(move(t, W.because, W.so1, V(1.5, 0.35, 3.4), V(0.9, 0.2, 2.9), easeInOutSine)), tgt: P(PAGE, 0.52, 0.02, 0), fov: 44 }, t, W.just1, 0.05, 6),
      act: (t, f) => {
        f.world.hall({ stamp: t < W.just1 ? 0.5 * remap(t, W.because, W.just1) : 0.5 + 0.5 * remap(t, W.just1 + 0.15, W.dangerous), t });
        f.put('mabel', P(HALL, -0.74, 0, 1.0), { face: 'determined', arms: 'raise', look: 0.5, turn: 0.25 }, true);
      },
    },
    // ------------------------------------------------ so: Otto among the fallen cards, going under
    {
      id: 'going under',
      a: W.so1 - 0.1, b: W.always - 0.36, look: DEN_L,
      hand: 0.6,
      cam: (t) => ({ pos: P(DEN, 0, 0, 0).add(move(t, W.so1, W.cant, V(0.9, 1.3, 5.3), V(0.4, 1.55, 3.6), easeInOutSine)), tgt: P(DEN, 0, 0, 0).add(move(t, W.so1, W.cant, V(0.15, 1.3, 0.4), V(0.12, 1.5, 0.4), easeInOutSine)), fov: 46 }),
      act: (t, f) => {
        f.world.den({ hour: 22.5, day: false, dayCard: 2, cardUp: -0.35, crash: 20, t });
        const gone = t > W.you3 - 0.05;
        const k = remap(t, W.so1, W.sleep2 + 0.3);
        f.put('otto', P(DEN, 0.12, 0, 0.45), { face: k < 0.35 ? 'worried' : 'sleepy', blink: gone, arms: k < 0.35 ? 'shrug' : 'down', armsFrom: 'shrug', armsK: remap(k, 0.35, 0.55), tilt: (0.1 + 0.16 * k) * Math.sin(t * 1.9), lean: 0.09 * k * Math.sin(t * 1.5 + 1), look: 0.1 }, false);
        f.world.zs(P(DEN, 0.4, 1.75, 0.6), t, 0.2, gone ? remap(t, W.you3 - 0.05, W.you3 + 0.2) : 0);
      },
    },
    // ------------------------------------------------ sleep always catches you: a pillow does, with Mabel behind it
    {
      id: 'tipping over (short)',
      a: W.always - 0.36, b: W.catches - 0.06, look: BED_L,
      hand: 0.8,
      cam: (t) => ({ pos: P(BED, 0, 0, 0).add(move(t, W.always - 0.36, W.catches, V(0.9, 1.55, 4.9), V(0.45, 1.4, 4.7), easeInOutSine)), tgt: P(BED, 0, 0, 0).add(move(t, W.always - 0.36, W.catches, V(0.85, 1.45, 1.9), V(0.4, 1.2, 1.9), easeInOutSine)), fov: 46 }),
      act: (t, f) => {
        const u = remap(t, W.always - 0.3, W.catches + 0.05);
        const hit = Math.max(0, t - W.catches - 0.05);
        const bounce = 0.09 * Math.exp(-hit * 5) * Math.sin(hit * 16);
        f.world.bed({ inBed: false, lamp: 1, t, pillow: { pos: P(BED, -0.3, 0.28 - bounce * 0.4, 1.1), rz: 0.04 } });
        f.put('otto', P(BED, 1.0, 0.2 * smoothstep(0.4, 1, u), 1.95), { face: 'smug', blink: true, arms: 'down' }, false, { roll: 1.3 * u * u + bounce, blob: false, still: true });
        f.put('mabel', P(BED, 0.28, 0, 0.6), { face: t < W.catches ? 'shock' : 'laugh', arms: t < W.catches ? 'raise' : 'up', armsFrom: 'raise', armsK: smoothstep(W.catches, W.catches + 0.25, t), look: 0.7, emanata: 0.6 }, true);
      },
    },
    {
      id: 'caught (short)',
      a: W.catches - 0.06, b: W.so2 - 0.05, look: BED_L,
      hand: 0.8,
      cam: (t) => shake({ pos: P(BED, 0.15, 1.35, 6.6), tgt: P(BED, 0.1, 1.2, 1.2), fov: 46 }, t, W.catches + 0.05, 0.05, 5),
      act: (t, f) => {
        const u = remap(t, W.always - 0.3, W.catches + 0.05);
        const hit = Math.max(0, t - W.catches - 0.05);
        const bounce = 0.09 * Math.exp(-hit * 5) * Math.sin(hit * 16);
        f.world.bed({ inBed: false, lamp: 1, t, pillow: { pos: P(BED, -0.3, 0.28 - bounce * 0.4, 1.1), rz: 0.04 } });
        f.put('otto', P(BED, 1.0, 0.2 * smoothstep(0.4, 1, u), 1.95), { face: 'smug', blink: true, arms: 'down' }, false, { roll: 1.3 * u * u + bounce, blob: false, still: true });
        f.put('mabel', P(BED, 0.28, 0, 0.6), { face: t < W.catches ? 'shock' : 'laugh', arms: t < W.catches ? 'raise' : 'up', armsFrom: 'raise', armsK: smoothstep(W.catches, W.catches + 0.25, t), look: 0.7, emanata: 0.6 }, true);
      },
    },
    // ------------------------------------------------ use a pillow: in bed at last, Mabel puts the lamp out
    {
      id: 'ending: the pillow',
      a: W.so2 - 0.05, b: W.end, look: BED_L,
      hand: 0.4,
      cam: (t) => ({ pos: P(BED, 0, 0, 0).add(move(t, W.so2, W.end, V(0.4, 1.9, 6.3), V(-0.3, 1.65, 5.0), easeInOutSine)), tgt: P(BED, 0, 0, 0).add(move(t, W.so2, W.end, V(-0.2, 1.55, 0), V(-0.55, 1.4, 0), easeInOutSine)), fov: 47 }),
      act: (t, f) => {
        f.world.bed({ inBed: true, lamp: 1 - 0.75 * smoothstep(W.pillow + 0.05, W.pillow + 0.3, t), t });
        f.put('sleeper', lie(BED, OTTO_H), { face: 'smug', blink: true, arms: 'belly' }, false, { roll: 1.47, blob: false, still: true });
        f.put('mabel', P(BED, 0.12, 0.35, -1.2), { face: 'laugh', arms: t < W.pillow - 0.2 ? 'belly' : 'point', armsFrom: 'belly', armsK: smoothstep(W.pillow - 0.2, W.pillow, t), look: -0.2, tilt: 0.08 }, true, { blob: false });
        f.world.zs(P(BED, -0.72, 1.5, 0.7), t, 0.26, 1);
      },
    },
  ];
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`nosleep: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  joinAt(S, 'kitchen: snaps', W.and0 - 0.02, 1.5, 0, false, true, easeInOutSine);
  joinAt(S, 'it feels easy', W.but1 - 0.1, 0.9);
  joinAt(S, 'then it happens', W.his0 - 0.1, 0.9);
  joinAt(S, 'push through', W.then - 0.08, 1.0);
  joinAt(S, 'the record book', W.because - 0.08, 0.9);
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
type Who = 'otto' | 'mabel' | 'teen' | 'doc' | 'sleeper';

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
      // the 1964 pair: nobody real, a boy with curls and a doctor in white
      teen: new Actor({ body: '#f2a65a', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#5a3a2a', hairStyle: 'curls', height: 1.7, seed: 33 }),
      doc: new Actor({ body: '#f4f6fa', shirt: '#8fc4e0', hat: 'none', hatColor: '#000000', hair: '#c9c4d2', glasses: true, height: 1.8, seed: 44 }),
      // Otto in his pyjamas
      sleeper: new Actor({ body: '#8fb4e6', shirt: '#fbf3e4', hat: 'beanie', hatColor: '#ef7a6a', hair: '#8a6248', mustache: true, height: OTTO_H, belly: 0.05, seed: 11 }),
    };
    // the hook's two cups: this film draws them as coffee mugs, with steam (the shared cast has a glass of water)
    (this.cast.otto as unknown as { cup: (x: number, y: number, tilt: number) => void }).cup = (x, y) => this.mug(x, y);
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  private mug(x: number, y: number) {
    const c = (this.cast.otto as unknown as { ctx: CanvasRenderingContext2D }).ctx;
    const out = x < 256 ? -1 : 1;
    c.save();
    c.translate(x, y - 12);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#1c161e';
    c.lineWidth = 20; c.beginPath(); c.arc(out * 40, 0, 20, -Math.PI / 2, Math.PI / 2, out < 0); c.stroke();
    c.strokeStyle = '#ef7a6a'; c.lineWidth = 8; c.stroke();
    c.strokeStyle = '#1c161e'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(-40, -44); c.lineTo(-36, 32); c.quadraticCurveTo(-34, 42, -24, 42); c.lineTo(24, 42); c.quadraticCurveTo(34, 42, 36, 32); c.lineTo(40, -44); c.closePath();
    c.fillStyle = '#ef7a6a'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -44, 40, 15, 0, 0, 7); c.fillStyle = '#fbf3e4'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -42, 31, 9.5, 0, 0, 7); c.fillStyle = '#7a4526'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 8;
    for (const k of [-13, 13]) { c.beginPath(); for (let i = 0; i <= 12; i++) { const h = i / 12, px = k + 8 * Math.sin(h * 6 + this.curT * 7 + k), py = -64 - h * 52; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); }
    c.restore();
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

// "What Happens If You Travel at Almost the Speed of Light?": Otto flies his rocket to Vega and back at 99.5% of light
// speed while Mabel's dinner is in the oven. Five years for him; fifty at home (an original story and cast: PILES.md), in
// the Ricks Clips format (STYLE.md). The machinery is the tunnel film's: Shot, the camera helpers, the motion blur, the ink
// pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BUTTON, buildWorld, CABIN, COCKPIT, KIT, LAB, LATER, NOW, OVEN, PAD, ROAD, SHIP_CANOPY, ShipPose, SPACE, TABLE, World } from './world';
import { AHEAD_L, CABIN_L, COCK_L, EnvKind, LAB_L, LATER_L, Look, NOW_L, SPACE_L, skyLight, TRIM } from './looks';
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
  if (!hit) throw new Error(`lightspeed: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  the0: at('the'), could0: at('could'), late: at('late'), dinner0: at('dinner'),
  see: at('See'), outrun: at('outrun'), light1: at('light', 1), it: at('It'), seven: at('seven'), second0: at('second'),
  otto: at('Otto'), visit: at('visit'), star: at('star'), vega0: at('Vega'), twentyfive: at('twenty-five'), away: at('away'),
  so0: at('So'), builds: at('builds'), almost1: at('almost', 1),
  mabel0: at('Mabel'), puts: at('puts'), oven: at('oven'), and0: at('and'), waves0: at('waves'),
  hits: at('hits'), button: at('button'), and1: at('and', 1), squeeze: at('squeeze'), together: at('together'), turn: at('turn'), blue: at('blue'),
  surely: at('Surely'), strange: at('strange'), not: at('Not'), clock: at('clock'), his0: at('His'), his1: at('his'), steams: at('steams'), heart: at('heart'), beats: at('beats'),
  but: at('But'), road: at('road'), shrinks: at('shrinks'), tenth: at('tenth'), length: at('length'),
  so1: at('So', 1), two: at('two'), waves1: at('waves', 1), turns: at('turns'), flies: at('flies'), five: at('Five'), back0: at('back'),
  then: at('Then'), opens: at('opens'), on: at('On'), fifty1: at('fifty', 1), gone: at('gone'), by: at('by'), tree: at('tree'), very1: at('very', 1), and6: WORDS.filter((x) => x.w === 'and' && x.s < at('burnt')).pop()!.s, is4: WORDS.filter((x) => x.w === 'is' && x.s < at('burnt')).pop()!.s,
  mabels: at("Mabel's"), gray: at('gray'), little: at('little'), giant: at('giant'), dinner2: at('dinner', 2), burnt: at('burnt'),
  and7: at('And'), real: at('real'), seventyone: at('seventy-one'), flew1: at('flew', 1), around1: at('around', 1), airliners: at('airliners'), they: at('they'), billionths: at('billionths'), from: at('from'), home2: at('home', 2),
  so2: at('So', 2), travel: at('travel'), you1: at('You'), future: at('future'), no: at('no'), back2: at('back', 2),
  so3: at('So', 3), eat: at('eat'), first: at('first'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.2, b = 0.3) => smoothstep(w - a, w + b, t);
const N = (x: number, y: number, z: number) => NOW.clone().add(V(x, y, z));
const L8 = (x: number, y: number, z: number) => LATER.clone().add(V(x, y, z));
const S0 = (x: number, y: number, z: number) => SPACE.clone().add(V(x, y, z));
const CP = (x: number, y: number, z: number) => COCKPIT.clone().add(V(x, y, z));
const CB = (x: number, y: number, z: number) => CABIN.clone().add(V(x, y, z));
const LB = (x: number, y: number, z: number) => LAB.clone().add(V(x, y, z));
const RD = (x: number, y: number, z: number) => ROAD.clone().add(V(x, y, z));
const TBL = KIT.clone().add(TABLE); // the table, from the cliff's centre
const OTTO_C = CP(0.02, 0, BUTTON.z); // his mark in the cockpit: his right hand lands on the button
const PADY = 0.7; // the rocket stands on its fins
const UP = V(0, 1, 0);
const tock = (t: number) => { const s = Math.floor(t); return s + smoothstep(0, 0.18, t - s); }; // a second hand that ticks

/** the rocket in flight with Otto under the bubble: c is the canopy's place on the hull's axis */
function fly(f: Film, c: THREE.Vector3, o: { dir: THREE.Vector3; scale?: number; flame?: number; t: number }, pose: Pose) {
  const s = o.scale ?? 1;
  const d = o.dir.clone().normalize();
  const up = UP.clone().addScaledVector(d, -d.y).normalize();
  const sp: ShipPose = { pos: c.clone().addScaledVector(d, -SHIP_CANOPY * s), dir: d, up, flame: o.flame ?? 1, scale: s, t: o.t };
  f.world.ship.set(sp);
  f.put('otto', c.clone().addScaledVector(up, 0.98 * s).add(V(0, -1.12 * s, 0)), pose, false, { blob: false, sx: s, sy: s });
}
/** the burnt or golden dinner's smoke */
const smoke = (f: Film, O: THREE.Vector3, t: number, burnt: boolean) =>
  f.world.puffs({ pos: O.clone().add(TBL).add(V(0, 1.16, 0.05)), t, rise: burnt ? 1.5 : 0.8, size: burnt ? 0.17 : 0.09, color: burnt ? '#6f6478' : '#ffffff', alpha: burnt ? 0.62 : 0.5, n: burnt ? 14 : 7, spread: 0.16, rate: 0.5 });

/** the old rocket on its pad, fifty years on, its hatch open */
const parked = (f: Film, t: number) => f.world.ship.set({ pos: LATER.clone().add(PAD).add(V(0, PADY, 0)), door: 1, old: 0.4, t });

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  // the turn round Vega and the flight home
  const homeC = new THREE.CatmullRomCurve3([S0(3.6, 3.4, -9), S0(1.6, 4.4, -14), S0(-3.4, 4.0, -12), S0(-2.6, 2.0, -5), S0(-0.5, 0.4, -0.6)], false, 'centripetal');
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Otto tears past the stars
    {
      id: 'hook: the rocket',
      a: 0, b: W.the0 - 0.22, look: SPACE_L, hand: 1.2,
      cam: (t) => ({ pos: S0(...(move(t, 0, 1.1, V(1.9, 1.5, 6.6), V(1.3, 1.35, 4.6), easeOutCubic).toArray() as [number, number, number])), tgt: S0(-0.05, 0.75, 0), fov: 50 }),
      act: (t, f) => {
        const d = V(0.42, 0.1, 0.9);
        f.world.streaks({ pos: S0(0, 0, -6), dir: d, k: 1, speed: 60, t });
        fly(f, S0(0, 0.06 * Math.sin(t * 9), 0), { dir: d, t }, { face: 'laugh', arms: 'down', look: 0.3, shake: 3 * Math.sin(t * 50) });
      },
    },
    // ------------------------------------------------ home, fifty years late for dinner
    {
      id: 'late for dinner',
      a: W.the0 - 0.22, b: W.see - 0.06, look: LATER_L, hand: 0.7,
      cam: (t) => ({ pos: L8(TBL.x + lerp(0.5, 0.1, easeInOutSine(remap(t, 1, W.see))), 1.75, TBL.z + lerp(5.3, 4.5, easeInOutSine(remap(t, 1, W.see)))), tgt: L8(TBL.x, 1.32, TBL.z - 0.4), fov: 50 }),
      act: (t, f) => {
        smoke(f, LATER, t, true);
        const k = smoothstep(W.could0, W.could0 + 0.35, t);
        f.put('otto', L8(TBL.x - 0.68, 0.15, TBL.z - 0.92), { face: t < W.late ? 'laugh' : 'worried', arms: t < W.late ? 'wave' : 'shrug', phase: t * 0.6, armsFrom: t < W.late ? 'down' : 'wave', armsK: t < W.late ? k : smoothstep(W.late, W.late + 0.3, t), look: 0.6, turn: 0.3, emanata: t > W.late ? 0.8 : 0 }, false);
        f.put('old', L8(TBL.x + 0.7, 0.15, TBL.z - 0.92), { face: t < W.late ? 'smug' : 'angry', arms: 'hips', look: 0.7, turn: 0.35, tilt: 0.06 }, true);
        f.label({ text: '50 YEARS LATE', k: LBL(t, W.late - 0.5), ny: 0.72, w: 0.74 });
      },
    },
    // ------------------------------------------------ see: light leaves the rocket behind, then laps the Earth 7 times
    {
      id: 'nothing outruns light',
      a: W.see - 0.06, b: W.otto - 0.06, look: SPACE_L, hand: 0.5,
      cam: keyPath([
        K(W.see - 0.06, S0(1.4, 0.9, 8.6), S0(0.1, 0.9, 0), 48),
        K(W.outrun, S0(1.0, 1.4, 9.6), S0(0.1, 1.6, 0), 48),
        K(W.it, S0(0.4, 13.2, 9.5), S0(0, 14, -4), 48),
        K(W.otto - 0.06, S0(-0.4, 14.6, 7.6), S0(0, 14.2, -4), 48),
      ]),
      act: (t, f) => {
        const d = V(0.2, 1, -0.12);
        if (t < W.it + 0.3) {
          f.world.streaks({ pos: S0(0, 0, -4), dir: d, k: 0.6, speed: 40, t });
          const lag = 1.4 * smoothstep(W.outrun - 0.3, W.light1, t);
          fly(f, S0(-0.35, 0.9 - lag, 0), { dir: V(0.42, 0.5, 0.7), scale: 0.8, t }, { face: t < W.outrun ? 'determined' : 'shock', arms: 'down', look: 0.8, emanata: t > W.outrun ? 0.8 : 0 });
          const h = lerp(-4, 16, easeInOutSine(remap(t, W.see + 0.1, W.it + 0.1)));
          f.world.beam({ from: S0(1.35 - 0.08, h - 7, 0.2), to: S0(1.35 - 0.08 * h * 0.5, h, 0.2 - h * 0.2), k: 1 - smoothstep(W.it - 0.1, W.it + 0.25, t) });
        }
        f.world.earth({ pos: S0(0, 14, -4), r: 2.35, spin: 3.4 + t * 0.12 });
        const u = remap(t, W.it, W.second0 + 0.35);
        if (t > W.it - 0.05) f.world.orbit({ centre: S0(0, 14, -4), r: 2.8, a: 0.6 + Math.PI * 14 * u, trail: 2.0 * smoothstep(0, 0.08, u), k: 1 });
        f.label({ text: '7 TIMES A SECOND', k: LBL(t, W.seven), ny: 0.74, w: 0.8 });
      },
    },
    // ------------------------------------------------ Otto points at Vega; the camera tips up to it, then down to the rocket he builds
    {
      id: 'Otto wants to see Vega, builds a rocket',
      a: W.otto - 0.06, b: W.mabel0 - 0.06, look: NOW_L, hand: 0.7,
      cam: keyPath([
        K(W.otto - 0.06, N(2.7, 1.35, 3.6), N(2.5, 1.5, 0), 48),
        K(W.visit, N(2.8, 1.3, 3.7), N(2.7, 1.6, 0), 48),
        K(W.vega0, N(2.3, 1.2, 6.2), N(1.5, 4.85, -4), 50),
        K(W.twentyfive + 0.5, N(2.4, 1.2, 6.3), N(1.5, 4.95, -4), 50),
        K(W.builds - 0.05, N(4.3, 1.7, 5.4), N(4.85, 2.7, -3), 54),
        K(W.mabel0 - 0.06, N(4.0, 1.6, 4.8), N(4.9, 2.6, -3), 54),
      ]),
      act: (t, f) => {
        f.world.now({ t });
        f.world.vega({ pos: N(-12, 42, -78), r: 2.7, t, tilt: 1.1, glow: 1.4 });
        f.world.ship.set({ pos: PAD.clone().add(V(0, PADY + (t < W.vega0 ? -30 : 0), 0)), t, nose: 1 - easeInOutCubic(remap(t, W.builds + 0.1, W.almost1 + 0.1)) });
        if (t < W.twentyfive + 0.95) f.put('otto', N(2.25, 0, 0), { face: t < W.visit ? 'smug' : 'laugh', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.visit - 0.35, W.visit + 0.1, t), look: 0.9, turn: 0.35, tilt: 0.12 * smoothstep(W.visit, W.star, t) }, false);
        else {
          const hit = t * 2.1;
          f.put('otto', N(3.95, 0.24, -1.9), { face: 'determined', arms: 'hammer', phase: hit % 1, look: 0.8, turn: 0.4, lean: 0.05 }, false);
          const u = (hit + 0.35) % 1;
          if (t > W.so0) f.world.puffs({ pos: N(4.35, 1.35, -1.7), t: u, rise: 0.25, size: 0.055, color: '#ffd27a', alpha: 1 - u, n: 8, spread: 0.1, out: 0.45, rate: 1 });
        }
        f.label({ text: 'VEGA', k: LBL(t, W.vega0) * (1 - LBL(t, W.twentyfive, 0.1, 0.05)), ny: 0.72, w: 0.4 });
        f.label({ text: '25 LIGHT-YEARS', k: LBL(t, W.twentyfive) * (1 - smoothstep(W.away - 0.1, W.away + 0.08, t)), ny: 0.72, w: 0.74 }, 1);
        f.label({ text: '99.5% OF LIGHT SPEED', k: LBL(t, W.almost1), ny: 0.84, w: 0.84 }, 2);
      },
    },
    // ------------------------------------------------ dinner goes into the oven
    {
      id: 'dinner in the oven',
      a: W.mabel0 - 0.06, b: W.waves0 + 0.04, look: NOW_L, hand: 0.6,
      cam: (t) => ({ pos: N(-2.0, 1.55, lerp(1.5, 0.9, easeInOutSine(remap(t, W.mabel0, W.and0)))), tgt: N(-2.62, 1.05, -3.2), fov: 48 }),
      act: (t, f) => {
        const u = smoothstep(W.puts - 0.25, W.oven - 0.25, t);
        const p = V(1.12, 0.86, 0.3).lerp(V(OVEN.x, 0.6, OVEN.z + 0.05), u);
        p.y += 0.1 * Math.sin(Math.PI * u);
        f.world.now({ t, door: 1 - easeInOutSine(remap(t, W.oven - 0.2, W.oven + 0.4)), roast: p });
        f.put('mabel', N(-3.05, 0.15, -2.62), { face: u < 1 ? 'smirk' : 'laugh', arms: 'lever', phase: 0.35 * u + 0.35 * smoothstep(W.oven - 0.2, W.oven, t), look: 0.9, turn: 0.4, lean: 0.1 * u }, false);
      },
    },
    // ------------------------------------------------ she waves; the rocket goes up behind her
    {
      id: 'waves goodbye',
      a: W.waves0 + 0.04, b: W.hits - 0.25, look: NOW_L, hand: 0.9,
      cam: (t) => ({ pos: N(2.9, 1.1, 5.9), tgt: N(3.8, lerp(1.9, 2.5, easeInOutSine(remap(t, W.and0, W.hits))), -1.5), fov: 54 }),
      act: (t, f) => {
        f.world.now({ t });
        const u = remap(t, W.waves0 - 0.12, W.hits - 0.15);
        f.world.ship.set({ pos: PAD.clone().add(V(0.02 * Math.sin(t * 60), PADY + 5.5 * u * u, 0)), flame: smoothstep(0, 0.12, u), t });
        f.world.puffs2({ pos: N(PAD.x, 0.35, PAD.z), t, rise: 0.7, size: 0.8, color: '#fff0e4', alpha: 0.85 * smoothstep(0, 0.15, u), n: 26, spread: 0.3, out: 2.6, rate: 0.9 });
        f.put('mabel', N(2.6, 0, 0.7), { face: 'laugh', arms: 'wave', phase: t * 0.7, look: 0.3, turn: 0.15 }, false);
      },
    },
    // ------------------------------------------------ the button
    {
      id: 'the button (short)',
      a: W.hits - 0.25, b: W.and1 - 0.06, look: COCK_L, hand: 0.8,
      cam: (t) => ({ pos: CP(0.42, 1.55, lerp(2.85, 2.5, easeOutCubic(remap(t, W.hits - 0.18, W.button)))), tgt: CP(0.2, 1.12, 0.1), fov: 48 }),
      act: (t, f) => {
        const p = smoothstep(W.hits - 0.1, W.button + 0.02, t);
        f.world.cockpit({ press: smoothstep(0.85, 1, p), clock: 3 * 3600 + tock(t), t });
        f.put('otto', OTTO_C, { face: 'determined', arms: 'lever', phase: p, look: 0.8, turn: 0.3 }, false);
      },
    },
    // ------------------------------------------------ the stars crowd together ahead and turn blue
    {
      id: 'the stars squeeze together',
      a: W.and1 - 0.06, b: W.surely - 0.06, look: AHEAD_L, hand: 0.5,
      cam: (t) => ({ pos: S0(0.25, 1.5, lerp(8.4, 7.2, easeInOutSine(remap(t, W.and1, W.surely)))), tgt: S0(0.1, 1.5, -20), fov: 58 }),
      act: (t, f) => {
        // rapidity rises evenly, so the squeeze is smooth: beta 0 to 0.995
        const y = 2.993 * easeInOutSine(remap(t, W.and1 + 0.1, W.turn + 0.2));
        f.world.stars({ beta: Math.tanh(y), blue: smoothstep(W.squeeze + 0.2, W.blue + 0.15, t), k: 1, t });
        fly(f, S0(0.05, -0.75 + 0.05 * Math.sin(t * 5), 0), { dir: V(0, 0.1, -1), scale: 0.8, t }, { face: 'shock', arms: 'down', look: 0.2 });
      },
    },
    // ------------------------------------------------ does time feel strange in there? not at all
    {
      id: 'does it feel strange',
      a: W.surely - 0.06, b: W.his0 - 0.04, look: COCK_L, hand: 0.6,
      cam: (t) => ({ pos: CP(lerp(0.45, 0.12, easeInOutSine(remap(t, W.surely, W.his0))), 1.95, lerp(4.0, 3.5, easeInOutSine(remap(t, W.surely, W.his0)))), tgt: CP(0.02, 1.72, 0), fov: 54 }),
      act: (t, f) => {
        f.world.cockpit({ press: 1, clock: 3 * 3600 + tock(t), t });
        f.world.streaks({ pos: CP(0, 3, -16), dir: V(-1, 0, 0), k: 0.6, speed: 30, t });
        const no = smoothstep(W.not - 0.1, W.not + 0.25, t);
        f.put('otto', OTTO_C, { face: t < W.not ? 'worried' : 'smirk', arms: t < W.not ? 'ears' : 'shrug', armsFrom: t < W.not ? 'down' : 'ears', armsK: t < W.not ? smoothstep(W.strange - 0.5, W.strange - 0.15, t) : no, look: t < W.not ? Math.sin(t * 5) : 0, emanata: t < W.not ? 0.7 : 0 }, false);
      },
    },
    {
      id: 'the clock (short)',
      a: W.his0 - 0.04, b: W.his1 - 0.04, look: COCK_L, hand: 0.5,
      cam: (t) => ({ pos: CP(-0.62, 2.02, lerp(0.28, 0.08, remap(t, W.his0, W.his1))), tgt: CP(-0.78, 1.86, -1.08), fov: 40 }),
      act: (t, f) => f.world.cockpit({ press: 1, clock: 3 * 3600 + tock(t * 1.0 + 0.35), t }),
    },
    {
      id: 'the tea, then his heart',
      a: W.his1 - 0.04, b: W.but - 0.06, look: COCK_L, hand: 0.6,
      cam: keyPath([
        K(W.his1 - 0.04, CP(-0.72, 1.3, 1.35), CP(-0.99, 1.02, 0.1), 42),
        K(W.steams + 0.18, CP(-0.7, 1.28, 1.35), CP(-0.95, 1.03, 0.1), 42),
        K(W.heart + 0.05, CP(0.1, 1.3, 2.85), CP(0.02, 1.12, 0), 48),
        K(W.but - 0.06, CP(0.1, 1.3, 2.6), CP(0.02, 1.12, 0), 48),
      ]),
      act: (t, f) => {
        f.world.cockpit({ press: 1, clock: 3 * 3600 + tock(t), t });
        f.world.streaks({ pos: CP(0, 3, -16), dir: V(-1, 0, 0), k: 0.6, speed: 30, t });
        f.world.puffs({ pos: CP(-1.0, 1.1, 0.1), t, rise: 0.34, size: 0.034, color: '#ffffff', alpha: 0.75, n: 9, spread: 0.035, rate: 0.7 });
        const ph = ((t - W.heart) / 0.75 + 4) % 1; // about 80 beats a minute: normal
        const beat = Math.exp(-ph * 7) + 0.6 * Math.exp(-(((ph + 0.75) % 1) * 9));
        f.world.heart({ pos: CP(0.02, 0.96, 0.3), k: 0.3 * easeOutCubic(remap(t, W.heart - 0.16, W.heart + 0.15)), beat });
        f.put('otto', OTTO_C, { face: 'smug', arms: 'hips', look: 0.2 + 0.3 * Math.sin(t * 2) }, false);
      },
    },
    // ------------------------------------------------ the road to Vega shrinks to a tenth
    {
      id: 'the road shrinks',
      a: W.but - 0.06, b: W.so1 - 0.06, look: SPACE_L, hand: 0.4,
      cam: keyPath([
        K(W.but - 0.06, RD(1.6, 1.2, 24), RD(0, 0.95, 0), 46),
        K(W.shrinks, RD(0.8, 1.1, 23), RD(0, 0.9, 0), 46),
        K(W.length + 0.1, RD(0.7, -3.6, 9.6), RD(0, -4.3, 0), 46),
        K(W.so1 - 0.06, RD(0.4, -3.8, 8.8), RD(0, -4.3, 0), 46),
      ]),
      act: (t, f) => {
        const k = easeInOutCubic(remap(t, W.shrinks - 0.05, W.length + 0.1));
        const len = lerp(1, 0.1, k);
        f.world.road({ len, at: 0, t });
        const s = lerp(0.46, 0.14, k);
        const y = -5.2 + lerp(0.7, 0.05, k) + 0.5 * remap(t, W.but, W.shrinks) + 0.05 * Math.sin(t * 6);
        f.world.ship.set({ pos: RD(lerp(-1.05, -0.95, k), y, 1.3), flame: 0.8, scale: s, t });
        f.label({ text: '25 LIGHT-YEARS', k: LBL(t, W.road) * (1 - LBL(t, W.shrinks, 0.1, 0.15)), ny: 0.9, w: 0.72 });
        f.label({ text: '2.5 LIGHT-YEARS', k: LBL(t, W.tenth), ny: 0.7, w: 0.76 }, 1);
      },
    },
    // ------------------------------------------------ two and a half years later: Vega
    {
      id: 'arriving at Vega',
      a: W.so1 - 0.06, b: W.waves1 - 0.2, look: SPACE_L, hand: 0.6,
      cam: (t) => ({ pos: S0(lerp(-1.6, -0.8, easeInOutSine(remap(t, W.so1, W.waves1))), 1.2, 7.4), tgt: S0(0.25, 1.9, -3), fov: 52 }),
      act: (t, f) => {
        const u = remap(t, W.so1, W.waves1);
        f.world.vega({ pos: S0(1.2, 5.0, -12), r: lerp(1.2, 2.4, easeInOutSine(u)), t, tilt: 1.18 });
        f.world.streaks({ pos: S0(0, 1, -19), dir: V(0.3, 0.35, -0.9), k: 0.7 * (1 - u), speed: lerp(40, 14, u), t });
        fly(f, S0(-0.35, 0.05, 0), { dir: V(0.55, 0.3, -0.62), scale: 0.95, flame: 1 - 0.6 * u, t }, { face: u < 0.45 ? 'determined' : 'laugh', arms: 'down', look: 0.7, turn: 0.4 });
        f.label({ text: '2.5 YEARS', k: LBL(t, W.two), ny: 0.8, w: 0.6 });
      },
    },
    {
      id: 'waves at the star (short)',
      a: W.waves1 - 0.2, b: W.turns - 0.12, look: COCK_L, hand: 0.6,
      cam: (t) => ({ pos: CP(-0.25, 1.9, 3.7), tgt: CP(0.05, 1.75, 0), fov: 54 }),
      act: (t, f) => {
        f.world.cockpit({ press: 1, clock: 9 * 3600 + tock(t), t });
        f.world.vega({ pos: CP(1.4, 7.1, -17), r: 1.7, t, tilt: 1.2, glow: 2.2 });
        f.put('otto', OTTO_C, { face: 'laugh', arms: 'wave', phase: t * 0.8, look: 0.4, turn: 0.2, tilt: 0.08 }, false);
      },
    },
    // ------------------------------------------------ round the star and home
    {
      id: 'round Vega and home',
      a: W.turns - 0.12, b: W.then - 0.06, look: SPACE_L, hand: 0.5,
      cam: (t) => ({ pos: S0(lerp(0.8, -0.2, easeInOutSine(remap(t, W.turns, W.then))), 1.2, 9.5), tgt: S0(-0.1, 1.5, -4), fov: 52 }),
      act: (t, f) => {
        f.world.vega({ pos: S0(0.6, 4.4, -12), r: 1.8, t, tilt: 1.2 });
        f.world.earth({ pos: S0(1.2, -4.0, 1.0), r: 2.9, spin: 3.6 + 0.2 * t });
        const u = lerp(0.03, 0.97, easeInOutSine(remap(t, W.turns - 0.2, W.then + 0.1)));
        const d = homeC.getTangentAt(u);
        fly(f, homeC.getPointAt(u), { dir: d, scale: 1.0, t }, { face: 'laugh', arms: 'down', look: 0.3 });
        f.label({ text: '5 YEARS', k: LBL(t, W.five), ny: 0.8, w: 0.5 });
      },
    },
    // ------------------------------------------------ he opens the door: fifty years have gone by
    {
      id: 'opens the door; fifty years; gray hair, a giant tree, a burnt dinner',
      a: W.then - 0.06, b: W.and7 - 0.06, look: LATER_L, hand: 0.6,
      cam: keyPath([
        K(W.then - 0.06, L8(4.9, 2.2, 1.6), L8(5.35, 2.0, -3), 50),
        K(W.on - 0.1, L8(4.7, 2.3, 2.3), L8(5.2, 2.1, -3), 50),
        K(W.fifty1 + 0.35, L8(3.0, 3.6, 13.6), L8(2.0, 5.0, -5), 57),
        K(W.by, L8(2.6, 3.5, 13.2), L8(1.8, 4.6, -5), 57),
        K(W.mabels + 0.12, L8(-0.95, 1.35, 3.3), L8(-0.98, 1.05, 0.4), 48),
        K(W.gray + 0.25, L8(-1.05, 1.28, 2.75), L8(-0.96, 1.04, 0.4), 46),
        K(W.tree, L8(-1.9, 1.3, 11.6), L8(-0.8, 5.6, -5.2), 62),
        K(W.and6 - 0.1, L8(-2.0, 1.3, 12.0), L8(-0.9, 5.8, -5.2), 62),
        K(W.is4 + 0.35, L8(TBL.x + 0.5, 1.75, TBL.z + 3.0), L8(TBL.x, 1.12, TBL.z), 49),
        K(W.and7 - 0.06, L8(TBL.x + 0.45, 1.75, TBL.z + 2.3), L8(TBL.x, 1.12, TBL.z), 48),
      ]),
      act: (t, f) => {
        const d = easeOutCubic(remap(t, W.opens - 0.1, W.opens + 0.45));
        f.world.ship.set({ pos: LATER.clone().add(PAD).add(V(0, PADY, 0)), door: d, old: 0.4, t });
        const out = easeOutCubic(remap(t, W.opens + 0.12, W.opens + 0.6));
        smoke(f, LATER, t, true);
        // he stands at his hatch until the camera is on Mabel, and at the table by the time it gets there
        // he steps down and runs over behind Mabel while the camera is on the tree, and is at the table when it gets there
        const run = [[W.little - 0.1, PAD.x, 1.12, PAD.z + 1.35], [W.tree, 4.3, 0, -1.3], [W.and6 + 0.1, -0.7, 0, -1.7], [W.is4 + 0.1, -2.6, 0.15, -2.75], [W.very1 + 0.1, TBL.x - 0.62, 0.15, TBL.z - 0.95]];
        const leg = run.findIndex((q, i) => i > 0 && t < q[0]);
        if (t > run[0][0] && leg > 0) {
          const [A, B] = [run[leg - 1], run[leg]], u = (t - A[0]) / (B[0] - A[0]);
          f.put('otto', L8(lerp(A[1], B[1], u), lerp(A[2], B[2], u), lerp(A[3], B[3], u)), { face: 'shock', arms: 'down', walk: t * 3.4, look: 0.9, turn: 0.5, lean: 0.12 }, true);
        } else if (t >= run[4][0]) f.put('otto', L8(TBL.x - 0.62, 0.15, TBL.z - 0.95), { face: 'worried', arms: 'down', look: 0.6, turn: 0.35, emanata: 0.6 }, false);
        else if (out > 0.01) f.put('otto', L8(PAD.x + 0.02, 1.12, PAD.z + 1.0 + 0.35 * out), { face: t < W.on ? 'laugh' : 'shock', arms: t < W.on ? 'up' : 'flail', armsFrom: t < W.on ? 'down' : 'up', armsK: t < W.on ? remap(t, W.opens + 0.3, W.opens + 0.6) : remap(t, W.on, W.on + 0.3), phase: 0.1 * Math.sin(t * 2), look: t < W.on ? 0 : -0.8, emanata: t < W.on ? 0.5 : 1 }, false, { sx: 0.88 + 0.12 * out });
        const up = smoothstep(W.little - 0.2, W.little + 0.2, t);
        if (t > W.on) f.put('old', L8(-1.0, 0, 0.4), { face: t < W.gray ? 'neutral' : 'smirk', arms: t < W.little - 0.2 ? 'raise' : 'point', armsFrom: t < W.little - 0.2 ? 'hips' : 'raise', armsK: t < W.little - 0.2 ? smoothstep(W.mabels + 0.1, W.gray, t) : up, look: 0.3, tilt: 0.08 * Math.sin(t * 3) }, false);
        f.label({ text: '50 YEARS LATER', k: LBL(t, W.fifty1) * (1 - smoothstep(W.by + 0.05, W.by + 0.3, t)), ny: 0.8, w: 0.76 });
      },
    },
    // ------------------------------------------------ this is real: 1971, an atomic clock in an airliner's seat
    {
      id: '1971: the clock has a seat',
      a: W.and7 - 0.06, b: W.around1 + 0.25, look: CABIN_L, hand: 0.5,
      cam: keyPath([
        K(W.and7 - 0.06, CB(0.35, 1.6, 5.2), CB(0.0, 1.45, 0), 48),
        K(W.seventyone, CB(0.2, 1.57, 4.65), CB(0.02, 1.4, 0), 48),
        K(W.around1 + 0.25, CB(0.1, 1.5, 4.15), CB(0.05, 1.36, 0), 48),
      ]),
      act: (t, f) => {
        f.world.cabin({ t: tock(t) });
        f.put('sci', CB(-0.62, -0.06, -0.12), { face: t < W.real ? 'smug' : 'laugh', arms: t < W.flew1 ? 'cross' : 'point', armsFrom: 'cross', armsK: smoothstep(W.flew1 - 0.6, W.flew1 - 0.2, t), look: 0.7, turn: 0.35 }, false, { blob: false });
        f.label({ text: '1971', k: LBL(t, W.seventyone), ny: 0.78, w: 0.4 });
      },
    },
    {
      id: 'round the world',
      a: W.around1 + 0.25, b: W.around1 + 1.21, look: SPACE_L, hand: 0.5,
      cam: (t) => ({ pos: S0(lerp(-1.4, 0.6, easeInOutSine(remap(t, W.around1 + 0.2, W.around1 + 1.3))), 1.4, 11.8), tgt: S0(0, 0.35, 0), fov: 46 }),
      act: (t, f) => {
        const u = remap(t, W.around1 + 0.2, W.around1 + 1.25);
        f.world.earth({ pos: S0(0, 0.2, 0), r: 2.05, spin: 4.0 + 0.15 * t });
        f.world.orbit({ centre: S0(0, 0.2, 0), r: 2.45, a: 3.7 + 3.6 * u, trail: 0.3 + 2.0 * u, plane: true, k: 1.2 });
      },
    },
    {
      id: 'two clocks',
      a: W.around1 + 1.21, b: W.so2 - 0.06, look: LAB_L, hand: 0.5,
      cam: (t) => ({ pos: LB(lerp(0.5, -0.2, easeInOutSine(remap(t, W.they, W.so2))), 2.2, lerp(6.7, 6.2, easeInOutSine(remap(t, W.they, W.so2)))), tgt: LB(0, 1.95, -0.4), fov: 48 }),
      act: (t, f) => {
        f.world.lab({ t: tock(t), k: smoothstep(W.billionths - 0.4, W.billionths + 0.5, t) });
        f.put('sci', LB(0, 1.12, -1.15), { face: t < W.billionths ? 'neutral' : 'shock', arms: t < W.billionths ? 'down' : 'up', armsFrom: 'down', armsK: smoothstep(W.billionths - 0.1, W.billionths + 0.25, t), look: Math.sin(t * 4), emanata: t > W.billionths ? 0.8 : 0 }, false, { blob: false });
        f.label({ text: '59 BILLIONTHS OF A SECOND', k: LBL(t, W.billionths), ny: 0.82, w: 0.9 });
        f.label({ text: 'FLEW', k: LBL(t, W.they - 0.1), ny: -0.15, nx: -0.46, w: 0.27 }, 1);
        f.label({ text: 'STAYED HOME', k: LBL(t, W.they + 0.2), ny: -0.15, nx: 0.41, w: 0.36 }, 2);
      },
    },
    // ------------------------------------------------ so what happens?
    {
      id: 'so what happens',
      a: W.so2 - 0.06, b: W.you1 - 0.06, look: SPACE_L, hand: 0.8,
      cam: (t) => ({ pos: S0(lerp(-3.4, 1.0, easeInOutSine(remap(t, W.so2, W.you1))), lerp(0.2, 1.9, easeInOutSine(remap(t, W.so2, W.you1))), 6.2), tgt: S0(0.35, 0.65, 0), fov: 54 }),
      act: (t, f) => {
        const d = V(0.75, 0.3, 0.6);
        f.world.streaks({ pos: S0(0, 0, -6), dir: d, k: 0.6 + 0.8 * smoothstep(W.travel - 0.2, W.you1, t), speed: 60, t });
        fly(f, S0(0, 0.06 * Math.sin(t * 7), 0), { dir: d, t }, { face: t < W.travel ? 'smug' : 'determined', arms: 'down', look: 0.7, turn: 0.35 });
      },
    },
    // ------------------------------------------------ you jump into the future, one way
    {
      id: 'the future, one way',
      a: W.you1 - 0.06, b: W.so3 - 0.06, look: LATER_L, hand: 0.6,
      cam: (t) => ({ pos: L8(lerp(2.0, 2.4, easeInOutSine(remap(t, W.you1, W.so3))), 1.7, lerp(7.4, 6.4, easeInOutSine(remap(t, W.you1, W.so3)))), tgt: L8(2.45, 1.75, 0), fov: 50 }),
      act: (t, f) => {
        f.world.later({ t, sign: L8(3.1, 0, 0.3) });
        parked(f, t);
        const land = remap(t, W.you1 - 0.1, W.future - 0.1);
        const y = 1.1 * Math.sin(Math.PI * land);
        const back = smoothstep(W.no - 0.15, W.no + 0.2, t);
        f.put('otto', L8(lerp(1.35, 1.85, easeInOutSine(land)), y, 0.9), { face: t < W.no ? 'laugh' : 'worried', arms: t < W.no ? 'up' : 'shrug', armsFrom: 'up', armsK: t < W.no ? 1 : back, look: t < W.no ? 0.8 : -0.8, turn: t < W.no ? 0.35 : -0.35, squash: land >= 1 && t < W.future + 0.1 ? 0.92 : 1, emanata: t < W.no ? 0.4 : 0.7 }, false, { blob: y < 0.05 });
      },
    },
    // ------------------------------------------------ so maybe eat dinner first (then, with Mabel, while it's hot)
    {
      id: 'eat dinner first',
      a: W.so3 - 0.06, b: W.end, look: NOW_L, hand: 0.5,
      cam: (t) => ({ pos: N(TBL.x + lerp(-0.3, 0.1, easeInOutSine(remap(t, W.so3, W.end))), 1.75, TBL.z + lerp(5.0, 4.3, easeInOutSine(remap(t, W.so3, W.end)))), tgt: N(TBL.x, 1.32, TBL.z - 0.4), fov: 50 }),
      act: (t, f) => {
        f.world.now({ t, roast: TABLE.clone().add(V(0, 0.82, 0.05)) });
        smoke(f, NOW, t, false);
        f.put('otto', N(TBL.x - 0.68, 0.15, TBL.z - 0.92), { face: 'laugh', arms: 'up', armsFrom: 'down', armsK: smoothstep(W.eat - 0.2, W.eat + 0.2, t), look: 0.5, turn: 0.25, emanata: 0.6 }, false);
        f.put('mabel', N(TBL.x + 0.7, 0.15, TBL.z - 0.92), { face: 'smirk', arms: 'point', armsFrom: 'hips', armsK: smoothstep(W.eat, W.eat + 0.35, t), look: 0.6, turn: 0.35 }, true);
      },
    },
  ];
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`lightspeed: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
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
type Who = 'otto' | 'mabel' | 'old' | 'sci';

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
    // the cast (PILES.md, yours): Otto and Mabel, from the brain film; Mabel fifty years on; a clock scientist of 1971
    this.cast = {
      otto: new Actor({ body: '#9fd8c4', shirt: '#fbf3e4', hat: 'none', hatColor: '#000000', hair: '#8a6248', mustache: true, glasses: true, waistcoat: true, height: OTTO_H, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', apron: '#f5dc8a', blush: true, height: MABEL_H, seed: 22 }),
      old: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#c9c6c4', hairStyle: 'bob', apron: '#f5dc8a', blush: true, glasses: true, height: MABEL_H * 0.96, seed: 22 }),
      sci: new Actor({ body: '#dfe6f4', shirt: '#8fb4d8', hat: 'none', hatColor: '#000000', hair: '#5a4a56', hairStyle: 'curls', height: 1.7, seed: 33 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
    this.core.veils.push(...(this.world.veils as unknown as THREE.Points[])); // the pass only needs a visible flag and a material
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

  label(o: { text: string; k: number; ny: number; w?: number; nx?: number; bright?: number }, slot = 0) {
    this.world.label(this.core.camera, o, slot);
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
    this.world.starSize(this.core.H);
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
  const noop: unknown = new Proxy(() => undefined, { get: () => noop, apply: () => undefined });
  const fake = { label: () => undefined, put: (who: string, pos: THREE.Vector3) => out.push({ who, pos: pos.toArray() }), world: noop };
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

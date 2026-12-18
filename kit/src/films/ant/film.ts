// "What Happens If You Shrink to the Size of an Ant?": Mabel's ray shrinks Otto to 6 mm; he jumps off a picnic table and
// drifts down like a feather, then a raindrop traps him (an original story and cast: PILES.md), in the Ricks Clips format (STYLE.md: a strange claim in the first second, "See,"
// and the background, the hero's try, the turn, the explainer, a last line as a statement; one-word captions; a camera
// always moving; 6 to 20 cuts a minute). The machinery is the Earth film's: Shot, join(), the camera helpers, the
// motion blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, EDGE, MICRO, ROOF_Y, TABLE_Y, TOWER, World, YARD } from './world';
import { CITY, COLD, EnvKind, GARDEN, Look, MICRO as MICRO_LOOK, RAIN, skyLight, TABLE, TRIM } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`ant: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`ant: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  if0: at('If'),
  size0: at('size'),
  ant0: at('ant'),
  jump: at('jump'),
  sky0: at('skyscraper'),
  and0: at('and'),
  walk0: at('walk'),
  away0: at('away'),
  see: at('See'),
  smaller: at('smaller'),
  air: at('air'),
  up: at('up'),
  otto0: at('Otto'),
  wants: at('wants'),
  himself: at('himself'),
  mabel0: at('Mabel'),
  builds: at('builds'),
  ray: at('ray'),
  shed: at('shed'),
  aims: at('aims'),
  and1: at('and', 1),
  zap: at('zap'),
  otto1: at('Otto', 1),
  six: at('six'),
  mm: at('millimeters'),
  tall: at('tall'),
  blades: at('Blades'),
  tower: at('tower'),
  trees: at('trees'),
  crumb: at('crumb'),
  boulder: at('boulder'),
  ant1: at('ant', 1),
  strolls: at('strolls'),
  past: at('past'),
  he0: at('He'),
  climbs: at('climbs'),
  edge: at('edge'),
  table: at('table'),
  jumps: at('jumps'),
  he1: at('He', 1),
  drifts: at('drifts'),
  slowly: at('slowly'),
  feather: at('feather'),
  lands: at('lands'),
  scratch: at('scratch'),
  an2: at('An'),
  fall0: at('fall'),
  sky1: at('skyscraper', 1),
  walk1: at('walk', 1),
  too: at('too'),
  then: at('Then'),
  starts: at('starts'),
  rain0: at('rain'),
  one: at('One'),
  raindrop: at('raindrop'),
  ten: at('ten'),
  heavier: at('heavier'),
  it: at('It'),
  slams: at('slams'),
  wraps: at('wraps'),
  bubble: at('bubble'),
  at0: at('At'),
  water: at('water'),
  clings: at('clings'),
  glue: at('glue'),
  cant: at("can't"),
  push: at('push'),
  out0: at('out'),
  ants: at('Ants'),
  waxy: at('waxy'),
  drops: at('drops'),
  roll: at('roll'),
  surely: at('Surely'),
  wait: at('wait'),
  but: at('But'),
  cold: at('cold'),
  fast: at('fast'),
  small: at('Small'),
  heat: at('heat'),
  eat: at('eat'),
  weight: at('weight'),
  food: at('food'),
  day: at('day'),
  mabel1: at('Mabel', 1),
  back: at('back'),
  zaps: at('zaps'),
  normal: at('normal'),
  size2: at('size', 2),
  so2: at('So'),
  shrink: at('shrink'),
  ant3: at('ant', 3),
  falling: at('Falling'),
  easy: at('easy'),
  rain1: at('Rain'),
  danger: at('danger'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
/** Otto shrunk, in the city (a cartoon scale: the tower is real, he is drawn at a tenth so we can see him) */
const TINY = 0.1;

/** a value through the story's marks, eased between them */
function through(t: number, keys: [number, number][]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, da] = keys[i];
    const [tb, db] = keys[i + 1];
    if (t <= tb) return lerp(da, db, easeInOutSine(remap(t, ta, tb)));
  }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- the places the shots use
// the city: the roof's edge, the fall past the glass, the pavement
const ROOF_EDGE = TOWER.clone().add(V(0, ROOF_Y + 0.6, 0.1));
/** tiny Otto stepping off the roof (shot 1), then falling to the pavement by "and" (shot 2), then walking away */
const STEP = 0.72;
function ottoCity(t: number) {
  const p = ROOF_EDGE.clone();
  if (t < STEP) return p;
  const land = W.and0;
  const out = Math.min(t - STEP, 0.6) * 2.0; // he steps out off the parapet and keeps clear of the glass (1.2 m)
  if (t < land) {
    const u = remap(t, STEP, land);
    // slow at first, then a steady drift: the air holds him at a gentle speed (terminal velocity)
    const y = ROOF_EDGE.y * (1 - (0.35 * u * u + 0.65 * u));
    return V(p.x + 0.06 * Math.sin(t * 5), y, p.z + out);
  }
  const walk = Math.max(0, t - W.walk0) * 0.45;
  return V(p.x + walk, TOWER.y, p.z + 1.2);
}
/** the air shot: tiny Otto in mid-air in front of the glass, drifting gently down */
const AIR_AT = TOWER.clone().add(V(3.2, 26, 0.8));
const ottoAir = (t: number) => AIR_AT.clone().add(V(0.03 * Math.sin(t * 2.1), -0.35 * (t - W.see), 0));
/** the ant's fall (the same as his) */
const ANT_TOP = TOWER.clone().add(V(-6, ROOF_Y + 0.4, 0.1));
function antCity(t: number) {
  const t0 = W.an2 - 0.06;
  const land = W.walk1;
  if (t < land) {
    const u = remap(t, t0, land);
    return V(ANT_TOP.x + 0.05 * Math.sin(t * 6), ANT_TOP.y * (1 - (0.25 * u * u + 0.75 * u)) + TOWER.y * 0, ANT_TOP.z + 1.2);
  }
  return V(ANT_TOP.x + (t - land) * 0.32, TOWER.y + 0.02, ANT_TOP.z + 1.2);
}
// the garden at our size
const OTTO_Y = YARD.clone().add(V(1.2, 0, 0.6));
const SHED = YARD.clone().add(V(-3.2, 0, -4.2));
const SHED_YAW = 0.35;
const inShed = (p: THREE.Vector3) => SHED.clone().add(p.clone().applyAxisAngle(V(0, 1, 0), SHED_YAW));
const MABEL_SHED = inShed(V(0, 0, 0.5));
const MABEL_AIM = YARD.clone().add(V(-1.4, 0, -1.9));
const MABEL_BACK = YARD.clone().add(V(-0.6, 0, 1.4));
/** where Otto stands at his size (the clearing in the grass) */
const OTTO_M = MICRO.clone();
const OTTO_C = MICRO.clone().add(V(1.4, 0, -0.3)); // by the crumb
const CRUMB = MICRO.clone().add(V(3.6, 0, -2.4));
const RULER = MICRO.clone().add(V(1.5, 0, -0.2));
const CLOVER = MICRO.clone().add(V(-9, 0, 6));
const UNDER = CLOVER.clone().add(V(0.7, 0, 0.6));
const ANT_WALK_Z = 2.4;
const antGrass = (t: number) => MICRO.clone().add(V(-7.5 + 4.8 * Math.max(0, t - (W.ant1 - 0.6)), 0, ANT_WALK_Z));
/** the picnic table: he walks to the edge, jumps, drifts down to the soil */
const LAND = MICRO.clone().add(V(-22, 0, -8));
function ottoTable(t: number) {
  if (t < W.jumps) {
    const k = clamp01(remap(t, W.he0 - 0.06, W.table));
    return EDGE.clone().add(V(-7 + 6.2 * easeInOutSine(k), 0, 0));
  }
  const tau = t - W.jumps;
  // a hop up and out, then the slow drift down
  if (t < W.lands) {
    const u = remap(t, W.jumps, W.lands);
    const hop = Math.sin(Math.PI * clamp01(tau / 0.45)) * 0.9 * (tau < 0.45 ? 1 : 0);
    const x = EDGE.x - 0.8 + (LAND.x - EDGE.x + 0.8) * easeOutCubic(clamp01(u * 1.4));
    const y = TABLE_Y * (1 - smoothstep(0.08, 1, u) * (0.55 + 0.45 * u)) + hop;
    return V(x + 0.5 * Math.sin(t * 2.6), Math.max(0, y), LAND.z + 0.6 * Math.sin(t * 1.9));
  }
  return LAND.clone().add(V(0.5 * Math.sin(W.lands * 2.6), 0, 0.6 * Math.sin(W.lands * 1.9)));
}
/** the drop: falling slow-motion from above him, slamming at "slams" */
function dropAt(t: number) {
  const h = through(t, [[W.one - 0.06, 8.5], [W.it, 3.6], [W.slams, 1.0]]);
  return OTTO_M.clone().add(V(0.1, h, 0));
}
const BUBBLE_R = 1.22;
/** the garden in the rain, at our size */
const YARD_RAIN: Look = { ...RAIN, shadow: GARDEN.shadow, fogDensity: 0.01 };

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const tiny = (f: Film, p: THREE.Vector3, pose: Pose, o: { roll?: number; sy?: number } = {}) =>
    f.put('otto', p, pose, false, { sx: TINY, sy: TINY * (o.sy ?? 1), roll: o.roll, pivot: o.roll ? 0.09 : 0 });
  const rain = (t: number, f: Film, k: number, o: { drop?: THREE.Vector3 | null; bubble?: { pos: THREE.Vector3; r: number; wob: number } | null } = {}) =>
    f.world.micro(t, { rain: k, at: f.core.camera.position.clone().setY(MICRO.y), drop: o.drop ?? null, bubble: o.bubble ?? null });
  const bubbleOf = (t: number, wob: number) => ({ pos: OTTO_M.clone().add(V(0, 0.92, 0)), r: BUBBLE_R, wob });
  const S: Shot[] = [
    // ------------------------------------------------ the hook: a tiny Otto steps off a skyscraper
    {
      id: 'hook: off the roof',
      a: 0, b: W.size0, look: CITY, // round 4 (short shots): the first cut at 0.94 s (v4 measured 1.0, not under a second)
      hand: 0.8,
      // behind him on the roof, looking over the edge to the street far below
      cam: (t) => ({ pos: ROOF_EDGE.clone().add(move(t, 0, 1, V(0.8, 0.32, 0.9), V(0.7, 0.24, 0.8), easeOutCubic)), tgt: ROOF_EDGE.clone().add(V(-0.05, -0.3, 0.15)), fov: 56 }),
      act: (t, f) => {
        const p = ottoCity(t);
        tiny(f, p, { face: t < STEP ? 'smug' : 'shock', arms: t < STEP ? 'hips' : 'up', look: -0.6, walk: t > 0.45 && t < STEP ? t * 2 : undefined });
      },
    },
    {
      id: 'down past the glass; lands; walks away',
      a: W.size0, b: W.see - 0.06, look: CITY,
      hand: 0.9,
      cam: (t) => {
        // round 1 (cuts): the camera no longer stops dead when he lands (v1 counted a cut at 3.4 s): it slows onto the
        // landing spot over the last second of the fall
        const q = ottoCity(t).lerp(ottoCity(W.and0 + 0.001), smoothstep(W.and0 - 1.1, W.and0 + 0.15, t));
        // round 3 (cuts): v3 counted 10 cuts in this fall, the glass sweeping past; the camera now sits between him and the
        // glass and looks out over the city, which moves past slowly
        const off = V(0.25, 0.28, -0.8).lerp(V(0.5, 0.5, -1.0), smoothstep(W.and0 - 0.8, W.see, t));
        return shake({ pos: q.clone().add(off), tgt: q.clone().add(V(-0.1, 0.06, 0)), fov: 54 }, t, W.and0, 0.02, 6);
      },
      act: (t, f) => {
        const p = ottoCity(t);
        const sq = t > W.and0 ? 1 - 0.25 * Math.exp(-(t - W.and0) * 9) * Math.sin(Math.min(1, (t - W.and0) * 6) * Math.PI) : 1;
        if (t < W.and0) tiny(f, p, { face: t < 1.7 ? 'shock' : 'laugh', arms: t < 1.7 ? 'up' : 'wave', phase: t, look: 0.3 });
        else tiny(f, p, { face: 'laugh', arms: 'down', walk: t > W.walk0 ? (t - W.walk0) * 2 : undefined, squash: sq, look: 0.5 });
      },
    },
    // ------------------------------------------------ See: the smaller you are, the more the air holds you up
    {
      id: 'see: the air holds him up',
      a: W.see - 0.06, b: W.otto0 - 0.06, look: CITY,
      hand: 0.6,
      cam: (t) => {
        const p = ottoAir(t);
        const a = lerp(0.65, -0.25, easeInOutSine(remap(t, W.see, W.otto0)));
        return { pos: p.clone().add(V(Math.sin(a) * 1.05, lerp(-0.25, 0.12, remap(t, W.see, W.otto0)), Math.cos(a) * 1.05)), tgt: p.clone().add(V(0, 0.08, 0)), fov: 50 };
      },
      act: (t, f) => {
        const p = ottoAir(t);
        tiny(f, p, { face: t < W.air ? 'neutral' : 'laugh', arms: 'up', look: 0.2 }, { roll: 0.12 * Math.sin(t * 1.6) });
        f.world.air({ pos: p.clone().add(V(0, 0.1, 0)), k: smoothstep(W.see, W.smaller, t), t, scale: 0.07 });
        f.world.label({ text: 'AIR', pos: p.clone().add(V(-0.05, 0.3, 0.08)), k: smoothstep(W.air - 0.1, W.air + 0.25, t), size: 0.07 });
      },
    },
    // ------------------------------------------------ Otto wants to feel it; Mabel builds a shrinking ray in the shed
    {
      id: 'Otto wants to; Mabel builds a ray',
      a: W.otto0 - 0.06, b: W.aims - 0.1, look: GARDEN,
      hand: 0.7,
      cam: keyPath([
        K(W.otto0 - 0.06, OTTO_Y.clone().add(V(0.9, 1.3, 3.6)), OTTO_Y.clone().add(V(0, 1.35, 0)), 46),
        K(W.himself, OTTO_Y.clone().add(V(0.5, 1.2, 3.3)), OTTO_Y.clone().add(V(-0.2, 1.3, 0)), 46),
        K(W.builds + 0.2, inShed(V(0.8, 1.4, 4.6)), inShed(V(0, 1.1, 0.2)), 46),
        K(W.aims - 0.1, inShed(V(0.4, 1.3, 3.6)), inShed(V(0, 1.05, 0.3)), 44),
      ]),
      act: (t, f) => {
        f.world.yard(t, { door: smoothstep(W.mabel0 - 0.3, W.builds, t) });
        f.put('otto', OTTO_Y, { face: 'determined', arms: t < W.himself ? 'point' : 'hips', look: -0.4, breath: undefined }, false);
        const building = t < W.ray;
        f.put('mabel', MABEL_SHED, { face: building ? 'determined' : 'laugh', arms: building ? 'hammer' : 'raise', phase: (t * 2.2) % 1, look: 0.3 }, false);
        // the ray on the bench while she works, then held up
        const held = smoothstep(W.ray - 0.2, W.ray + 0.3, t);
        const pos = inShed(V(0.35, 0.98, 0.3)).lerp(MABEL_SHED.clone().add(V(0.32, 1.25, 0.25)), held);
        f.world.ray({ pos, to: pos.clone().add(V(1, 0.6 * held, 0.4)), beam: 0, t });
        f.world.zap({ pos: inShed(V(0.35, 1.1, 0.3)), k: building ? 0.25 + 0.2 * Math.sin(t * 9) : 0, t, size: 0.25 });
      },
    },
    {
      id: 'aims',
      a: W.aims - 0.1, b: W.zap - 0.06, look: GARDEN,
      hand: 1.0,
      cam: (t) => {
        const d = OTTO_Y.clone().sub(MABEL_AIM).setY(0).normalize();
        const side = V(-d.z, 0, d.x);
        return { pos: MABEL_AIM.clone().addScaledVector(d, -1.0).addScaledVector(side, -1.15).add(V(0, 1.45 - 0.1 * remap(t, W.aims, W.zap), 0)), tgt: OTTO_Y.clone().add(V(0, 1.0, 0)), fov: lerp(42, 36, easeInOutSine(remap(t, W.aims - 0.1, W.zap))) };
      },
      act: (t, f) => {
        f.world.yard(t);
        f.put('mabel', MABEL_AIM, { face: 'smirk', arms: 'point', look: 0.6 }, false);
        f.put('otto', OTTO_Y, { face: 'worried', arms: 'down', look: -0.5 }, false);
        const pos = MABEL_AIM.clone().add(V(0.3, 1.1, 0.25));
        f.world.ray({ pos, to: OTTO_Y.clone().add(V(0, 1.0, 0)), beam: 0, t });
      },
    },
    {
      id: 'zap',
      a: W.zap - 0.06, b: W.otto1 - 0.06, look: GARDEN,
      hand: 1.2,
      cam: (t) => shake({ pos: OTTO_Y.clone().add(V(0.5, 1.1, 2.6)), tgt: OTTO_Y.clone().add(V(0, 0.7, 0)), fov: 46 }, t, W.zap, 0.05, 4),
      act: (t, f) => {
        f.world.yard(t);
        const pos = MABEL_AIM.clone().add(V(0.3, 1.1, 0.25));
        const hit = OTTO_Y.clone().add(V(0, 0.9 * (1 - smoothstep(W.zap + 0.05, W.otto1 - 0.06, t)), 0));
        f.world.ray({ pos, to: hit, beam: smoothstep(W.zap - 0.06, W.zap + 0.05, t), t });
        f.world.zap({ pos: OTTO_Y.clone().add(V(0, 0.8, 0)), k: smoothstep(W.zap - 0.04, W.zap + 0.1, t), t, size: 1.0 });
        const s = lerp(1, 0.03, easeInOutCubic(remap(t, W.zap + 0.05, W.otto1 - 0.08)));
        f.put('otto', OTTO_Y, { face: 'shock', arms: 'up', look: 0, shake: 4 }, false, { sx: s, sy: s });
      },
    },
    // ------------------------------------------------ six millimetres tall
    {
      id: 'six millimetres',
      a: W.otto1 - 0.06, b: W.blades - 0.06, look: MICRO_LOOK,
      hand: 0.6,
      cam: (t) => ({ pos: OTTO_M.clone().add(move(t, W.otto1, W.blades, V(1.1, 1.3, 5.4), V(0.9, 1.15, 4.3), easeInOutSine)), tgt: OTTO_M.clone().add(V(0.7, 1.15, -0.2)), fov: 48 }),
      act: (t, f) => {
        f.world.micro(t);
        f.put('otto', OTTO_M, { face: t < W.six ? 'shock' : 'worried', arms: t < W.six ? 'up' : 'down', look: 0.6 }, false);
        f.world.ruler({ pos: RULER, k: smoothstep(W.otto1 - 0.06, W.six, t), mark: smoothstep(W.six - 0.1, W.six + 0.25, t) });
        f.world.label({ text: '6 MM', pos: OTTO_M.clone().add(V(0.6, 2.55, 0.3)), k: smoothstep(W.mm - 0.1, W.mm + 0.25, t), size: 0.38 });
      },
    },
    // ------------------------------------------------ the grass towers, a crumb like a boulder, an ant strolls past
    {
      id: 'grass like trees; a crumb; an ant',
      a: W.blades - 0.06, b: W.he0 - 0.06, look: MICRO_LOOK,
      hand: 0.7,
      cam: keyPath([
        K(W.blades - 0.06, OTTO_C.clone().add(V(-2.4, 0.5, 4.6)), OTTO_C.clone().add(V(1.8, 5.0, -8)), 62),
        K(W.trees, OTTO_C.clone().add(V(-3.2, 1.0, 4.2)), OTTO_C.clone().add(V(2.5, 5.5, -8)), 60),
        K(W.boulder, OTTO_C.clone().add(V(-0.6, 1.3, 3.6)), CRUMB.clone().add(V(-0.8, 1.2, 0)), 50),
        K(W.ant1 + 0.2, OTTO_C.clone().add(V(-1.4, 1.0, 6.2)), OTTO_C.clone().add(V(-0.4, 0.9, 1.4)), 52),
        K(W.he0 - 0.06, OTTO_C.clone().add(V(0.4, 0.9, 7.0)), OTTO_C.clone().add(V(1.6, 0.8, 1.6)), 52),
      ]),
      act: (t, f) => {
        f.world.micro(t);
        const antP = antGrass(t);
        f.world.ant({ pos: antP, yaw: Math.PI / 2, t, walk: (antP.x - MICRO.x) / 1.2, scale: 1.05 });
        const look = t < W.crumb ? -0.4 : t < W.ant1 ? 0.6 : -0.6 + 1.2 * remap(t, W.ant1, W.he0);
        f.put('otto', OTTO_C, { face: t < W.crumb ? 'shock' : t < W.ant1 ? 'smirk' : 'worried', arms: t < W.crumb ? 'up' : t < W.ant1 ? 'point' : 'down', look }, t > W.ant1);
      },
    },
    // ------------------------------------------------ up on the picnic table: he walks to the edge and jumps
    {
      id: 'to the edge of the table; jumps',
      a: W.he0 - 0.06, b: W.drifts, look: TABLE,
      hand: 0.8,
      cam: keyPath([
        K(W.he0 - 0.06, EDGE.clone().add(V(-9.5, 1.6, 4.2)), EDGE.clone().add(V(-6, 0.9, 0)), 52),
        K(W.table, EDGE.clone().add(V(-4.6, 2.2, 3.4)), EDGE.clone().add(V(0.2, 0.2, 0)), 54),
        K(W.jumps, EDGE.clone().add(V(-3.0, 2.8, 2.4)), EDGE.clone().add(V(4, -6, 0)), 58),
        K(W.drifts, EDGE.clone().add(V(0.5, 3.0, 4.2)), ottoTable(W.drifts).add(V(0, 0.5, 0)), 56),
      ]),
      act: (t, f) => {
        f.world.micro(t);
        const p = ottoTable(t);
        const air = t > W.jumps;
        f.put('otto', p, { face: !air ? 'determined' : 'shock', arms: !air ? 'down' : 'up', walk: t < W.table ? (t - W.he0) * 2.2 : undefined, look: 0.5 }, false, { blob: !air });
      },
    },
    {
      id: 'drifts down like a feather; lands',
      a: W.drifts, b: W.an2 - 0.06, look: MICRO_LOOK,
      hand: 0.6,
      cam: (t) => {
        const k = smoothstep(W.slowly, W.lands, t);
        // round 1 (cuts): slows onto the landing spot (v1 counted a cut at 26.8 s)
        const q = ottoTable(t).lerp(ottoTable(W.lands + 0.001), smoothstep(W.lands - 1.2, W.lands + 0.15, t));
        const off = V(2.6, 4.0, 5.0).lerp(V(1.6, 1.5, 4.6), k);
        return { pos: q.clone().add(off), tgt: q.clone().add(V(0, lerp(-2.5, 0.7, k), 0)), fov: 54 };
      },
      act: (t, f) => {
        f.world.micro(t);
        const p = ottoTable(t);
        const down = t >= W.lands;
        const sq = down ? 1 - 0.28 * Math.exp(-(t - W.lands) * 7) * Math.sin(Math.min(1, (t - W.lands) * 5) * Math.PI) : 1;
        f.put('otto', p, down ? { face: 'laugh', arms: t < W.scratch ? 'down' : 'up', squash: sq, look: 0.3 } : { face: t < W.feather ? 'worried' : 'smug', arms: 'up', look: 0.2 }, false, { roll: down ? 0 : 0.22 * Math.sin(t * 2.6), pivot: down ? 0 : 0.9, blob: down });
      },
    },
    // ------------------------------------------------ an ant can fall from a skyscraper and walk away too
    {
      id: 'an ant off the skyscraper',
      a: W.an2 - 0.06, b: W.starts + 0.07, look: CITY,
      hand: 0.8,
      cam: (t) => {
        // round 1 (cuts): slows onto the landing spot (v1 counted a cut at 30.9 s)
        const q = antCity(t).lerp(antCity(W.walk1 + 0.001), smoothstep(W.walk1 - 1.1, W.walk1 + 0.15, t));
        const off = V(-0.3, 0.25, -0.75).lerp(V(-0.5, 0.42, -0.95), smoothstep(W.walk1 - 0.8, W.too, t)); // round 3: looks out, as his fall
        return shake({ pos: q.clone().add(off), tgt: q.clone().add(V(0.1, 0.05, 0)), fov: 52 }, t, W.walk1, 0.015, 6);
      },
      act: (t, f) => {
        const p = antCity(t);
        const falling = t < W.walk1;
        f.world.ant({ pos: p, yaw: falling ? 0.8 : Math.PI / 2, t, walk: falling ? t * 0.6 : (t - W.walk1) * 2.2, scale: TINY, tilt: falling ? 0.5 * Math.sin(t * 2.2) : 0 });
      },
    },
    // ------------------------------------------------ then it starts to rain
    {
      id: 'rain begins',
      a: W.starts + 0.07, b: W.one - 0.06, look: RAIN,
      hand: 0.9,
      cam: (t) => ({ pos: OTTO_M.clone().add(move(t, W.starts, W.one, V(2.2, 0.6, 4.6), V(1.8, 0.7, 4.0))), tgt: OTTO_M.clone().add(V(0, 1.6, 0)), fov: 54 }),
      act: (t, f) => {
        rain(t, f, 0.25 + 0.35 * remap(t, W.starts, W.one));
        f.put('otto', OTTO_M, { face: 'worried', arms: 'down', look: 0.2, tilt: -0.2 }, false);
      },
    },
    // ------------------------------------------------ one big raindrop, ten times heavier than he is
    {
      id: 'one big raindrop',
      a: W.one - 0.06, b: W.it - 0.06, look: RAIN,
      hand: 0.6,
      cam: keyPath([
        K(W.one - 0.06, OTTO_M.clone().add(V(3.4, 0.4, 7.2)), OTTO_M.clone().add(V(0.1, 4.2, 0)), 60),
        K(W.ten, OTTO_M.clone().add(V(3.6, 0.6, 7.6)), OTTO_M.clone().add(V(0.1, 3.4, 0)), 60),
        K(W.it - 0.06, OTTO_M.clone().add(V(3.0, 1.0, 6.4)), OTTO_M.clone().add(V(0.05, 2.4, 0)), 56),
      ]),
      act: (t, f) => {
        const d = dropAt(t);
        rain(t, f, 0.4, { drop: d });
        f.put('otto', OTTO_M, { face: 'shock', arms: t < W.ten ? 'down' : 'up', look: 0, tilt: -0.25 }, false);
        f.world.label({ text: '10 × HIS WEIGHT', pos: d.clone().add(V(0, 1.3, 0.3)), k: smoothstep(W.ten - 0.1, W.ten + 0.3, t) * (1 - smoothstep(W.it - 0.5, W.it - 0.1, t)), size: 0.5 });
      },
    },
    // ------------------------------------------------ it slams into him and wraps round him like a bubble
    {
      id: 'it slams; a bubble',
      a: W.it - 0.06, b: W.at0, look: RAIN,
      hand: 0.8,
      cam: (t) => shake({ pos: OTTO_M.clone().add(move(t, W.it, W.at0, V(2.0, 1.6, 4.8), V(1.4, 1.3, 3.9))), tgt: OTTO_M.clone().add(V(0, 1.1, 0)), fov: 50 }, t, W.slams, 0.14, 4),
      act: (t, f) => {
        const hit = t >= W.slams;
        const k = smoothstep(W.slams, W.wraps + 0.3, t);
        rain(t, f, 0.4, { drop: hit ? null : dropAt(t), bubble: hit ? { pos: OTTO_M.clone().add(V(0, lerp(1.4, 0.92, k), 0)), r: lerp(0.7, BUBBLE_R, k), wob: 1.4 - 0.8 * k } : null });
        f.put('otto', OTTO_M, { face: 'shock', arms: 'up', look: 0.1, shake: hit ? 3 * (1 - k) : 0 }, false, { sy: hit ? 1 - 0.15 * Math.exp(-(t - W.slams) * 6) : 1 });
      },
    },
    {
      id: 'water clings like glue; he cannot push out',
      a: W.at0, b: W.ants - 0.06, look: RAIN,
      hand: 0.7,
      cam: keyPath([
        K(W.at0, OTTO_M.clone().add(V(1.4, 1.3, 3.9)), OTTO_M.clone().add(V(0, 1.1, 0)), 50),
        K(W.glue, OTTO_M.clone().add(V(0.6, 1.2, 3.0)), OTTO_M.clone().add(V(0, 1.05, 0)), 46),
        K(W.ants - 0.06, OTTO_M.clone().add(V(-0.8, 1.0, 3.0)), OTTO_M.clone().add(V(0.1, 1.0, 0)), 44),
      ]),
      act: (t, f) => {
        const pushing = t > W.cant - 0.2;
        rain(t, f, 0.4, { bubble: bubbleOf(t, pushing ? 0.9 + 0.5 * Math.sin(t * 4) : 0.45) });
        f.put('otto', OTTO_M, { face: pushing ? 'angry' : 'worried', arms: pushing ? 'grope' : 'flail', phase: t, look: 0.3, shake: pushing ? 2 : 0 }, false);
      },
    },
    // ------------------------------------------------ ants have waxy coats: drops roll off them
    {
      id: 'waxy coats',
      a: W.ants - 0.06, b: W.surely - 0.06, look: RAIN,
      hand: 0.6,
      cam: (t) => {
        const A = MICRO.clone().add(V(4.5, 0, 3.6));
        return { pos: A.clone().add(move(t, W.ants, W.surely, V(-3.2, 1.6, 4.2), V(-3.6, 1.3, 3.0), easeInOutSine)), tgt: A.clone().add(V(0, 0.8, -0.3)), fov: 46 };
      },
      act: (t, f) => {
        const A = MICRO.clone().add(V(4.5, 0, 3.6));
        rain(t, f, 0.4);
        f.world.ant({ pos: A.clone().add(V(0, 0, -0.3 + 0.12 * (t - W.ants))), yaw: 0, t, walk: (t - W.ants) * 0.4, scale: 1.05, beads: smoothstep(W.drops - 0.3, W.drops, t) });
        f.world.label({ text: 'WAXY COAT', pos: A.clone().add(V(0.9, 1.75, 0.2)), k: smoothstep(W.waxy - 0.1, W.waxy + 0.25, t), size: 0.36 });
      },
    },
    // ------------------------------------------------ surely he can wait it out; but he is getting cold, fast; small bodies lose heat
    {
      id: 'waits; cold; heat leaves him',
      a: W.surely - 0.06, b: W.eat - 0.06, look: RAIN,
      lookFn: (t) => mixLook(RAIN, COLD, smoothstep(W.but, W.cold + 0.3, t)),
      hand: 0.6,
      cam: keyPath([
        K(W.surely - 0.06, OTTO_M.clone().add(V(2.4, 1.2, 4.2)), OTTO_M.clone().add(V(0, 1.0, 0)), 48),
        K(W.cold, OTTO_M.clone().add(V(1.4, 1.1, 3.2)), OTTO_M.clone().add(V(0, 1.15, 0)), 44),
        K(W.heat, OTTO_M.clone().add(V(-0.6, 1.4, 4.6)), OTTO_M.clone().add(V(0, 1.1, 0)), 48),
        K(W.eat - 0.06, OTTO_M.clone().add(V(-1.4, 1.5, 5.0)), OTTO_M.clone().add(V(0, 1.1, 0)), 48),
      ]),
      act: (t, f) => {
        const cold = t > W.but;
        rain(t, f, 0.35, { bubble: bubbleOf(t, 0.3) });
        f.put('otto', OTTO_M, { face: !cold ? 'smug' : 'worried', arms: !cold ? 'cross' : 'belly', look: 0.2, shake: cold ? 2.5 * smoothstep(W.but, W.cold, t) : 0, breath: cold ? t : undefined }, false);
        f.world.heat({ pos: OTTO_M.clone().add(V(0, 1.0, 0)), k: smoothstep(W.small - 0.1, W.heat, t), t });
        f.world.label({ text: 'HEAT', pos: OTTO_M.clone().add(V(1.9, 2.3, 0.4)), k: smoothstep(W.heat - 0.15, W.heat + 0.2, t), size: 0.4 });
      },
    },
    // ------------------------------------------------ he'd need to eat more than his own weight in food every day
    {
      id: 'more than his weight in food a day',
      a: W.eat - 0.06, b: W.mabel1 - 0.06, look: COLD,
      hand: 0.6,
      cam: (t) => ({ pos: OTTO_M.clone().add(move(t, W.eat, W.mabel1, V(1.8, 2.0, 8.0), V(1.6, 1.7, 7.0), easeInOutSine)), tgt: OTTO_M.clone().add(V(1.5, 1.2, 0)), fov: 50 }),
      act: (t, f) => {
        rain(t, f, 0.3, { bubble: bubbleOf(t, 0.3) });
        f.put('otto', OTTO_M, { face: 'worried', arms: 'belly', look: 0.6, shake: 2, breath: t }, false);
        f.world.food({ pos: OTTO_M.clone().add(V(2.9, 0, 0.3)), k: 0.6 * smoothstep(W.eat - 0.1, W.weight, t) });
        f.world.label({ text: 'FOOD A DAY > HIS WEIGHT', pos: OTTO_M.clone().add(V(1.5, 2.9, 0.6)), k: smoothstep(W.food - 0.2, W.food + 0.15, t), size: 0.36 });
      },
    },
    // ------------------------------------------------ Mabel zaps him back to normal size
    {
      // round 4 (short shots): a quick insert first, up at Mabel from where tiny Otto stands, as she fires
      id: 'insert: Mabel fires',
      a: W.mabel1 - 0.06, b: W.zaps + 0.3, look: YARD_RAIN,
      hand: 1.1,
      cam: (t) => shake({ pos: OTTO_Y.clone().add(move(t, W.mabel1, W.zaps + 0.3, V(0.3, 0.3, 1.9), V(0.2, 0.28, 1.7))), tgt: MABEL_BACK.clone().add(V(0.25, 0.85, 0)), fov: 50 }, t, W.zaps, 0.03, 5),
      act: (t, f) => {
        f.world.yard(t);
        const pos = MABEL_BACK.clone().add(V(0.45, 0.85, 0.25));
        const beam = smoothstep(W.zaps - 0.05, W.zaps + 0.1, t);
        f.world.ray({ pos, to: OTTO_Y.clone().add(V(0, 0.05, 0)), beam, t });
        f.put('mabel', MABEL_BACK, { face: 'determined', arms: 'point', look: 0.3 }, false);
      },
    },
    {
      id: 'Mabel zaps him back',
      a: W.zaps + 0.3, b: W.so2 - 0.06, look: YARD_RAIN,
      hand: 0.8,
      cam: (t) => shake({ pos: OTTO_Y.clone().add(move(t, W.mabel1, W.so2, V(1.8, 1.6, 4.4), V(1.4, 1.4, 3.8), easeInOutSine)), tgt: OTTO_Y.clone().add(V(-0.7, 0.8, -0.3)), fov: 52 }, t, W.normal - 0.1, 0.04, 4),
      act: (t, f) => {
        f.world.yard(t);
        const pos = MABEL_BACK.clone().add(V(0.45, 0.85, 0.25));
        const beam = smoothstep(W.zaps - 0.05, W.zaps + 0.1, t) * (1 - smoothstep(W.size2, W.size2 + 0.3, t));
        f.world.ray({ pos, to: OTTO_Y.clone().add(V(0, 0.2, 0)), beam, t });
        f.world.zap({ pos: OTTO_Y.clone().add(V(0, 0.6, 0)), k: beam, t, size: 0.45 }); // round 1 (cuts): a smaller flash (v1 counted it as a cut at 54.6 s)
        const s = lerp(0.03, 1, easeOutBackish(remap(t, W.back, W.size2)));
        f.put('mabel', MABEL_BACK, { face: t < W.size2 ? 'determined' : 'laugh', arms: 'point', look: 0.5 }, true);
        f.put('otto', OTTO_Y, { face: t < W.size2 ? 'shock' : 'laugh', arms: t < W.size2 ? 'up' : 'wave', phase: t, look: -0.5, shake: t > W.size2 ? 1.5 : 0 }, false, { sx: s, sy: s });
      },
    },
    // ------------------------------------------------ so: what happens if you shrink to the size of an ant?
    {
      id: 'so: the ant in the grass',
      a: W.so2 - 0.06, b: W.falling - 0.02, look: MICRO_LOOK,
      hand: 0.6,
      cam: keyPath([
        K(W.so2 - 0.06, MICRO.clone().add(V(-4, 2.4, 9.5)), MICRO.clone().add(V(1.5, 1.2, 0)), 54),
        K(W.falling - 0.06, MICRO.clone().add(V(-0.6, 1.2, 6.6)), MICRO.clone().add(V(2.2, 0.8, 1.4)), 50),
      ]),
      act: (t, f) => {
        f.world.micro(t);
        const x = -4 + 1.6 * (t - W.so2);
        f.world.ant({ pos: MICRO.clone().add(V(x, 0, 1.6)), yaw: Math.PI / 2, t, walk: x / 1.2, scale: 1.05 });
      },
    },
    // ------------------------------------------------ falling is easy
    {
      id: 'falling is easy',
      a: W.falling - 0.02, b: W.rain1 - 0.12, look: CITY, // round 4: 0.92 s (v4 measured 1.0)
      hand: 0.7,
      cam: (t) => {
        const p = ottoAir(t);
        return { pos: p.clone().add(V(-0.5, 0.15 - 0.1 * remap(t, W.falling, W.rain1), 0.75)), tgt: p.clone().add(V(0, 0.08, 0)), fov: 50 };
      },
      act: (t, f) => {
        const p = ottoAir(t);
        tiny(f, p, { face: 'laugh', arms: 'up', look: -0.2 }, { roll: 0.1 * Math.sin(t * 2) });
        f.world.air({ pos: p.clone().add(V(0, 0.1, 0)), k: 1, t, scale: 0.07 });
      },
    },
    // ------------------------------------------------ rain is the danger
    {
      id: 'rain is the danger',
      a: W.rain1 - 0.12, b: W.end, look: RAIN,
      hand: 0.6,
      cam: (t) => ({ pos: UNDER.clone().add(move(t, W.rain1, W.end, V(2.8, 0.6, 6.4), V(2.2, 0.7, 5.6), easeInOutSine)), tgt: UNDER.clone().add(V(-0.6, 2.9, 0)), fov: 60 }),
      act: (t, f) => {
        rain(t, f, 0.75);
        f.put('otto', UNDER, { face: 'worried', arms: 'cross', look: 0.5, shake: 1.5, breath: t }, false);
      },
    },
  ];
  // the table: one camera move from the edge into the fall (no cut on the jump)
  joinAt(S, 'to the edge of the table', W.he1 + 0.1, 0.9);
  // the drop's fall into its slam: one move
  joinAt(S, 'it slams', W.at0, 0.6);
  // round 4: the food beat joins the cold shot (same place) as one move, so the Mabel insert adds no cut
  joinAt(S, 'waits; cold', W.eat - 0.06, 0.9);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`ant: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  return S;
}
/** a pop that overshoots a little and settles */
function easeOutBackish(x: number) {
  const c = 1.4;
  const u = clamp01(x) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}
void CLOVER;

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

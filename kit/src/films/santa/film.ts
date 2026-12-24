// "What if Santa visits every house in one night?": 200 million homes, 33 hours of night, 1,700 homes a second, 1,000 km a
// second: a fireball, a boom, a squash and a mountain of cookies, until the elves take twenty homes each (an original
// story and cast: films/17-santa/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the gum film's: Shot,
// join(), the camera helpers, the motion blur, the ink pass and the grade. Every time comes from W (the words).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { CatMood, SleighPose } from './critters';
import { BALCONY, BLOCK, buildWorld, GLOBE, HALL, HEAP, HILL, LIVING, PLAIN, RULER, VILL, World, YARD } from './world';
import { AIR_L, BLOCK_L, EnvKind, GLOBE_L, HALL_L, HEAP_D, HEAP_N, HIGH_L, LIVING_L, Look, PLAIN_L, RULER_L, skyLight, TRIM, VILL_L, YARD_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`santa: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`santa: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  santa0: at('Santa'), every0: at('every'), house0: at('house'), night0: at('night'), turns0: at('turns'), fireball: at('fireball'),
  say: at('Say'), two: at('two'), homes0: at('homes'), list0: at('list'), and0: at('and'), only: at('only'), xmas0: at('Christmas'), eve0: at('Eve'),
  luckily: at('Luckily'), earth0: at('Earth'), if1: at('If', 1), chases: at('chases'), zone1: at('zone', 1), thirty: at('thirty-three'), hours: at('hours'),
  but: at('But'), seventeen: at('seventeen'), homes1: at('homes', 1), every1: at('every', 1), second0: at('second'),
  blink: at('Blink'), and1: at('and', 1), done: at('done'), five: at('five'), hundred2: at('hundred', 2),
  so0: at('So'), fly: at('fly'), about1: at('about', 1), thousand0: at('thousand'), second1: at('second', 1),
  the1: at('The'), stars0: at('stars'), hit: at('hit'), air: at('air'), seventy: at('seventy'), and2: at('and', 2), burn: at('burn'), up1: at('up'),
  so1: at('So', 1), light: at('light'), sky: at('sky'),
  his1: at('His'), sonic: at('sonic'), boom: at('boom'), wake: at('wake'), kid: at('kid'), earth1: at('Earth', 1),
  and3: at('And'), stop: at('stop'), squash: at('squash'), flat: at('flat'), ginger: at('gingerbread'), man: at('man'),
  then: at('Then'), cookies: at('cookies'), just0: at('Just'), house1: at('house', 1), enough: at('enough'), thirteen: at('thirteen'), years: at('years'),
  so2: at('So', 2), pull: at('pull'), off: at('off'), easy: at('Easy'), he4: at('He'), help: at('help'),
  split: at('Split'), list1: at('list', 1), ten: at('ten'), elves: at('elves'), and4: at('and', 3), each: at('each'), twenty: at('twenty'), visit: at('visit'),
  so3: at('So', 3), house2: at('house', 2), night2: at('night', 2), he5: at('He', 1), shines: at('shines'), shooting1: at('shooting', 1), star: at('star'),
  so4: at('So', 4), see: at('see'), xmas1: at('Christmas', 1), dont: at("don't"), wave: at('wave'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word

// ---------------------------------------------------------------- the cast's marks
const SANTA_H = 1.9;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
// the drop down the front of the block, and its sign: always at the same height in the picture, whatever the camera does
const boomCam = keyPath([
  K(W.his1 - L, P(BLOCK, 0.9, 11.0, 16.5), P(BLOCK, 0, 13.4, 0), 52),
  K(W.boom, P(BLOCK, 0.5, 10.2, 15.8), P(BLOCK, 0, 12.0, 0), 52),
  K(W.wake + 0.02, P(BLOCK, 0.2, 8.5, 14.8), P(BLOCK, 0, 8.5, 0), 52),
  K(W.and3 - L, P(BLOCK, 0, 7.6, 13.2), P(BLOCK, 0, 7.7, 0), 52),
]);
const boomSign = (t: number) => {
  const c = boomCam(t), z = BLOCK.z + 1.6, u = (c.pos.z - z) / (c.pos.z - c.tgt.z), d = c.pos.z - z, half = d * Math.tan(((c.fov ?? 52) * Math.PI) / 360);
  return V(lerp(c.pos.x, c.tgt.x, u), lerp(c.pos.y, c.tgt.y, u) + half * lerp(0.56, 0.84, remap(t, W.boom + 0.1, W.wake + 0.1)), z);
};
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const arc = (a: THREE.Vector3, b: THREE.Vector3, u: number, h: number) => a.clone().lerp(b, u).add(V(0, h * 4 * u * (1 - u), 0));
/** a night place lit by the fireball: k 0 the night, 1 as bright as a warm day */
const fireLook = (A: Look, k: number, day = 1): Look => {
  const c = (a: string, b: string) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k * day).getHexString()}`;
  return { ...A, hemiSky: c(A.hemiSky, '#ffd8a0'), hemiGround: c(A.hemiGround, '#e09a78'), hemi: lerp(A.hemi, 1.25, k), key: lerp(A.key, 1.9, k), keyColor: c(A.keyColor, '#ffd090'), fog: c(A.fog, '#f0a070'), clear: c(A.clear, '#f0a070'), sky: { ...A.sky, top: c(A.sky.top, '#e07a50'), bottom: c(A.sky.bottom, '#ffd890'), stars: A.sky.stars * (1 - 0.9 * k * day) } };
};
/** how high Santa has climbed on the speed ruler (m) */
const climb = (t: number) => lerp(0.15, 28.6, easeInOutSine(remap(t, W.fly - 0.04, W.thousand0 + 0.42)));
/** the days racing past the cookie mountain */
const spin = (t: number) => 9 * easeInOutSine(remap(t, W.house1, W.years + 0.4)) * 2 + 0.6;
const heapLook = (t: number): Look => { const d = 0.5 + 0.5 * Math.cos(spin(t) - 1.1); return blendObj(HEAP_N, { ...HEAP_D, envKind: HEAP_N.envKind }, smoothstep(0.25, 0.75, d)) as Look; };

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const mv = (o: THREE.Vector3, t: number, a: number, b: number, p0: number[], p1: number[], e = easeInOutSine) => o.clone().add(move(t, a, b, V(p0[0], p0[1], p0[2]), V(p1[0], p1[1], p1[2]), e));
  /** Santa in his seat, and the cat in the sack behind him */
  const ride = (f: Film, o: SleighPose, pose: Pose, cat?: { mood: CatMood; y?: number; cookie?: boolean } | null) => {
    f.world.sleigh(o); const s = o.size ?? 1, near = Math.cos(o.ry ?? 0) < 0 ? -1 : 1; // whoever rides sits on the camera's side, whichever way he flies
    f.put('santa', f.world.on(o, -0.12, 0.06, 0.1 * near), pose, false, { roll: o.rz ?? 0, blob: false, sx: s, sy: s });
    if (cat) f.world.cat({ pos: f.world.on(o, -1.02, 2.12 + (cat.y ?? 0), 0.42 * near), mood: cat.mood, size: 0.66 * s, rz: (o.rz ?? 0) + 0.08 * Math.sin(o.t * 13), cookie: cat.cookie });
  };
  const S: Shot[] = [
    // ------------------------------------------------ the hook: Santa roars past, on fire
    {
      id: 'hook: Santa on fire (short)', a: 0, b: W.every0 - 0.07, look: VILL_L, lookFn: (t) => fireLook(VILL_L, 0.35 + 0.1 * Math.sin(t * 19), 0.5), hand: 1.2,
      cam: (t) => shake({ pos: mv(VILL, t, 0, 0.95, [1.7, 11.4, 9.6], [1.3, 11.0, 8.3], easeOutCubic), tgt: mv(VILL, t, 0, 0.95, [0.5, 10.1, 0], [0.75, 10.35, 0], easeOutCubic), fov: 50 }, t, 0, 0.05, 1.2),
      act: (t, f) => {
        f.world.village({ t, done: 0.5, aur: 0.45 });
        const u = easeOutCubic(remap(t, -0.45, 0.5));
        const o: SleighPose = { pos: P(VILL, lerp(-3.6, 0.1, u) + 0.5 * t, lerp(8.3, 9.3, u) + 0.06 * Math.sin(t * 14), lerp(-3.5, 0, u)), t, ry: -0.42, rz: 0.24, fire: 0.62 + 0.38 * smoothstep(0.1, 0.8, t), size: 1 };
        ride(f, o, { face: 'laugh', arms: 'up', look: 0.6, turn: 0.3, tilt: -0.08 }, { mood: 'shock' });
      },
    },
    // ------------------------------------------------ roof to roof, faster and faster, until he burns
    {
      id: 'village: roof to roof', a: W.every0 - 0.07, b: W.say - L, look: VILL_L, lookFn: (t) => fireLook(VILL_L, 0.55 * smoothstep(W.turns0, W.fireball + 0.25, t) * (1 + 0.08 * Math.sin(t * 23)), 0.8), hand: 0.9,
      cam: keyPath([
        K(W.every0 - 0.07, P(VILL, 0.9, 9.8, 13.5), P(VILL, 0.1, 7.6, -8), 50),
        K(W.night0, P(VILL, 0.2, 9.4, 15.0), P(VILL, 0.0, 8.4, -4), 50),
        K(W.turns0 + 0.1, P(VILL, 0.1, 9.4, 16.4), P(VILL, 0.1, 9.0, 0), 50),
        K(W.say - L, P(VILL, 0.5, 9.7, 15.4), P(VILL, 0.35, 9.9, 1), 50),
      ]),
      act: (t, f) => {
        const a0 = W.every0 - 0.07, ts = [a0 - 0.1, a0 + 0.55, a0 + 1.12, a0 + 1.9, W.say], ip = (v: number[]) => { let i = 0; while (i < ts.length - 2 && t > ts[i + 1]) i++; return lerp(v[i], v[i + 1], easeInOutSine(remap(t, ts[i], ts[i + 1]))); };
        const turn = (c: number) => smoothstep(c - 0.13, c + 0.13, t), ry = -Math.PI * turn(ts[1]) - Math.PI * turn(ts[2]) - 0.22 * smoothstep(ts[2] + 0.1, ts[3], t);
        const cx = ip([-5.5, 2.0, -2.0, 0.35, 0.6]), cy = ip([7.4, 8.4, 8.0, 9.0, 9.35]) + 0.05 * Math.sin(t * 15), cz = ip([-15, -9, -5, 0.5, 1.2]);
        f.world.village({ t, done: lerp(0.2, 1, remap(t, a0, ts[2] + 0.2)), aur: 1 - 0.72 * smoothstep(ts[2], W.fireball + 0.2, t) });
        const o: SleighPose = { pos: P(VILL, cx - 1.7 * Math.cos(ry), cy - 0.9, cz + 1.7 * Math.sin(ry)), t, ry, rz: 0.13, trail: 1 - smoothstep(ts[2], ts[3], t), fire: smoothstep(ts[2] + 0.1, W.fireball + 0.2, t), gal: 6 };
        const oh = t > W.fireball + 0.3; ride(f, o, { face: oh ? 'shock' : 'laugh', arms: oh ? 'flail' : 'up', phase: t * 0.8, look: 0.4, emanata: oh ? 0.9 : 0 }, { mood: 'shock' });
      },
    },
    // ------------------------------------------------ the list; one Christmas Eve
    {
      id: 'workshop: the list', a: W.say - L, b: W.luckily - L, look: HALL_L, hand: 0.6,
      cam: keyPath([
        K(W.say - L, P(HALL, 0.75, 1.75, 5.0), P(HALL, 0.1, 1.5, 0.2), 48),
        K(W.two + 0.25, P(HALL, 0.05, 2.2, 6.6), P(HALL, 0.0, 1.88, 0.2), 48),
        K(W.and0 - 0.08, P(HALL, 0.0, 2.3, 6.9), P(HALL, 0.0, 1.92, 0.2), 48),
        K(W.xmas0 - 0.1, P(HALL, 2.6, 2.1, 5.7), P(HALL, 2.86, 1.86, -1.6), 48),
        K(W.luckily - L, P(HALL, 2.75, 2.1, 5.25), P(HALL, 2.86, 1.86, -1.6), 48),
      ]),
      act: (t, f) => {
        const g = smoothstep(W.and0 - 0.1, W.only + 0.3, t);
        f.world.hall({ t, list: true, ate: 0 });
        f.put('santa', P(HALL, -0.02, 0, 0.35), { face: t < W.homes0 ? 'neutral' : 'shock', arms: 'wave', phase: 0, look: t < W.list0 ? 0.9 : 0.6, turn: 0.35, tilt: 0.05, emanata: t > W.homes0 ? 0.7 * (1 - g) : 0 }, false);
        f.put('elfA', P(HALL, -0.98, 0, 0.9), { face: t < W.homes0 ? 'determined' : 'worried', arms: 'point', look: 0.6, turn: 0.3, talk: talk(t, t < W.list0) }, false);
        f.world.cat({ pos: P(HALL, 2.92, 0, 0.5), mood: Math.floor(t * 3) % 2 ? 'bat' : 'sit', size: 0.8, rz: 0.05 * Math.sin(t * 6) });
        f.world.label({ text: '200 MILLION HOMES', pos: P(HALL, 0.0, 3.98, 0.9), k: LBL(t, W.two) * (1 - smoothstep(W.and0 - 0.28, W.and0 - 0.06, t)), size: 0.175 });
      },
    },
    // ------------------------------------------------ the Earth turns; he stays in the night
    {
      id: 'globe: chasing the night', a: W.luckily - L, b: W.but - L, look: GLOBE_L, hand: 0.5,
      cam: keyPath([
        K(W.luckily - L, P(GLOBE, -0.5, 2.2, 14.6), P(GLOBE, 0, 1.6, 0), 50),
        K(W.if1 - 0.2, P(GLOBE, 0.2, 2.5, 13.6), P(GLOBE, 0.05, 1.75, 0), 50),
        K(W.zone1 - 0.6, P(GLOBE, 0.6, 2.9, 12.2), P(GLOBE, 0.15, 2.3, 0.8), 50),
        K(W.thirty, P(GLOBE, 0.4, 2.9, 11.9), P(GLOBE, 0.1, 2.45, 0.8), 50),
        K(W.but - L, P(GLOBE, 0.1, 2.9, 12.3), P(GLOBE, 0.05, 2.45, 0.8), 50),
      ]),
      act: (t, f) => {
        const u = easeOutCubic(remap(t, W.luckily - 0.2, W.if1 + 0.2)), b = 0.07 * Math.sin(t * 3.1);
        const o: SleighPose = { pos: P(GLOBE, lerp(4.6, 1.05, u), lerp(3.6, 1.95, u) + b, lerp(1.5, 3.35, u)), t, ry: Math.PI + 0.12, rz: 0.1 + 0.04 * Math.sin(t * 2), size: 0.46, trail: 1, gal: 4 };
        f.world.globe({ t, spin: 2.2 + 0.72 * (t - W.luckily), from: u > 0.8 ? f.world.on(o, -0.6, 0.2, 0.4) : undefined });
        ride(f, o, { face: 'laugh', arms: t > W.thirty ? 'up' : 'wave', phase: t * 0.5, look: -0.5, turn: -0.2 }, { mood: t > W.zone1 ? 'bat' : 'sit' });
        f.world.label({ text: '33 HOURS', pos: P(GLOBE, 0.08, 5.95, 3.0), k: LBL(t, W.thirty), size: 0.44 });
      },
    },
    // ------------------------------------------------ one second: 1,700 homes light up
    {
      id: 'plain: 1,700 a second', a: W.but - L, b: W.blink - L, look: PLAIN_L, hand: 0.5,
      cam: (t) => ({ pos: mv(PLAIN, t, W.but, W.blink, [1.5, 12.5, 25], [0, 16.5, 21]), tgt: mv(PLAIN, t, W.but, W.blink, [0, 3.2, -14], [0, 1.0, -26]), fov: 52 }),
      act: (t, f) => {
        const k = remap(t, W.seventeen - 0.05, W.second0 + 0.25); f.world.plain({ t, k });
        const u = remap(t, W.seventeen - 0.3, W.second0 + 0.25), z = lerp(12, -96, u);
        if (u > 0 && u < 1) f.world.star(0, { pos: P(PLAIN, 6 * Math.sin(u * 7) * (1 - u * 0.5), 6.5 + 5 * u, z), ang: Math.PI / 2 - 0.5 * Math.cos(u * 7), len: 6 + 10 * u, size: 1.5 + 1.8 * u });
        f.world.label({ text: '1,700 A SECOND', pos: P(PLAIN, 0, lerp(12.6, 15.4, remap(t, W.but, W.blink)), 6), k: LBL(t, W.homes1), size: 0.6 });
      },
    },
    // ------------------------------------------------ blink
    {
      id: 'street: blink (short)', a: W.blink - L, b: W.and1 + 0.02, look: VILL_L, hand: 0.4,
      cam: (t) => ({ pos: P(VILL, 0.32, 1.62, 11.6 - 0.25 * remap(t, W.blink - L, W.and1)), tgt: P(VILL, -0.02, 1.42, 8.6), fov: 46 }),
      act: (t, f) => {
        const shut = t > W.blink - 0.01 && t < W.blink + 0.3; f.world.village({ t, all: t > W.blink + 0.18 ? 1 : 0 });
        f.put('otto', P(VILL, 0, 0, 8.6), { face: 'neutral', arms: 'down', blink: shut, look: shut ? 0 : 0.1 }, false, { still: shut });
      },
    },
    // ------------------------------------------------ and five hundred homes are done
    {
      id: 'street: five hundred', a: W.and1 + 0.02, b: W.so0 - L, look: VILL_L, hand: 0.7,
      cam: (t) => ({ pos: mv(VILL, t, W.and1, W.so0, [0.5, 2.1, 13.4], [0.3, 2.5, 15.0]), tgt: mv(VILL, t, W.and1, W.so0, [0.1, 1.75, 6], [0.12, 1.62, 5]), fov: 50 }),
      act: (t, f) => {
        const j = Math.sin(Math.PI * remap(t, W.and1 + 0.02, W.and1 + 0.42)); f.world.village({ t, all: 1, shock: true });
        f.put('otto', P(VILL, -0.35, 0.28 * j, 8.7), { face: 'shock', arms: 'up', look: t > W.five ? 0.5 : -0.4, emanata: 0.9, squash: 1 + 0.05 * j }, false);
        f.world.cat({ pos: P(VILL, 0.75, 0, 9.2), mood: 'sit', hat: 'bow', size: 0.82, rz: 0.05 * Math.sin(t * 4) });
        const u = remap(t, W.and1, W.and1 + 0.8); if (u < 1) f.world.star(0, { pos: P(VILL, lerp(1.5, 7, u), lerp(9, 17, u), lerp(-10, -50, u)), ang: 0.9, len: 9, size: 1.3, k: 1 - u * u });
        f.world.label({ text: '+500 HOMES', pos: P(VILL, 0.12, 4.1, 8.6), k: LBL(t, W.five), size: 0.3 });
      },
    },
    // ------------------------------------------------ the speed ruler: rocket, shooting star, Santa
    {
      id: 'ruler: a thousand', a: W.so0 - L, b: W.the1 - L, look: RULER_L, lookFn: (t) => blendObj(RULER_L, HIGH_L, smoothstep(W.about1 - 0.3, W.thousand0 + 0.5, t)) as Look, hand: 0.6, blur: 4,
      cam: (t) => {
        const y = Math.max(climb(t) + 0.55, 0.66), up = smoothstep(W.fly, W.about1 + 0.3, t), sy = y + 0.25 * Math.exp(-Math.pow(climb(t) - 0.4, 2) * 2);
        const late = Math.max(0, t - W.thousand0 - 0.4);
        return { pos: P(RULER, lerp(0.7, 0.1, up) - 0.75 * late, sy + lerp(0.35, -0.5, up) - 0.25 * late, lerp(6.6, 9.0, up) - 0.55 * late), tgt: P(RULER, lerp(0.12, 0.2, up), sy + 0.35 * up, 0), fov: 50 };
      },
      act: (t, f) => {
        const top = smoothstep(W.thousand0 - 0.1, W.thousand0 + 0.45, t);
        const o: SleighPose = { pos: P(RULER, lerp(lerp(-7.5, 0.9, easeOutCubic(remap(t, W.fly - 0.42, W.fly + 0.24))), -0.5, top), climb(t) + 0.08 * Math.sin(t * 9), lerp(-1.9, 0.9, smoothstep(W.about1 - 0.05, W.thousand0 + 0.15, t))), t, rz: lerp(lerp(0.08, 1.05, smoothstep(W.fly - 0.18, W.fly + 0.24, t)), 0.2, top), size: 0.62, trail: 1, fire: 0, gal: 7 };
        f.world.ruler({ t, dash: smoothstep(W.fly, W.about1 + 0.2, t) });
        ride(f, o, { face: top > 0.6 ? 'laugh' : 'determined', arms: 'up', look: 0.3 }, { mood: 'shock' });
        f.world.label({ text: '1,000 KM/S', pos: P(RULER, 0.15, 31.75, 0.8), k: LBL(t, W.thousand0 + 0.15), size: 0.36 });
      },
    },
    // ------------------------------------------------ a shooting star meets the air
    {
      id: 'air: the shooting star', a: W.the1 - L, b: W.and2 + 0.03, look: AIR_L, hand: 0.6,
      cam: keyPath([
        K(W.the1 - L, P(RULER, 0.3, 77.6, 7.2), P(RULER, 0.7, 77.2, 0), 50),
        K(W.hit - 0.1, P(RULER, 0.1, 75.2, 7.6), P(RULER, 0.1, 74.9, 0), 50),
        K(W.and2 + 0.03, P(RULER, 0.0, 74.2, 6.6), P(RULER, 0.0, 74.0, 0), 50),
      ]),
      act: (t, f) => {
        f.world.ruler({ t, dash: 0, air: true }); const a = remap(t, W.the1 - L, W.air), hot = smoothstep(W.hit, W.air + 0.35, t);
        const pos = P(RULER, lerp(1.35, 0.1, a) - 0.12 * Math.max(0, t - W.air), lerp(77.9, 74.35, a) - 0.35 * Math.max(0, t - W.air), 0.2);
        f.world.meteor({ pos, size: 1.15, ang: -2.0, fire: 0.18 + 0.82 * hot, face: t > W.air + 0.1 ? 'shock' : 'happy', t, tail: 4.6 });
        f.world.label({ text: '70 KM/S', pos: P(RULER, -0.44, pos.y - RULER.y + 1.75, 1.2), k: LBL(t, W.seventy), size: 0.24 });
      },
    },
    // ------------------------------------------------ gone
    {
      id: 'air: burnt up (short)', a: W.and2 + 0.03, b: W.so1 - 0.12, look: AIR_L, hand: 0.6,
      cam: (t) => ({ pos: P(RULER, -0.15, 73.6, 5.2 - 0.5 * remap(t, W.and2, W.so1)), tgt: P(RULER, 0, 73.7, 0), fov: 48 }),
      act: (t, f) => { f.world.ruler({ t, dash: 0, air: true }); f.world.meteor({ pos: P(RULER, 0.05, 73.85 - 0.25 * (t - W.and2), 0.2), size: 1.3, ang: -2.0, fire: 1, face: 'shock', burn: remap(t, W.burn - 0.1, W.up1 + 0.35), t, tail: 4.2 }); },
    },
    // ------------------------------------------------ Santa lights the whole sky
    {
      id: 'village: the whole sky', a: W.so1 - 0.12, b: W.his1 - L, look: VILL_L, lookFn: (t) => fireLook(VILL_L, smoothstep(W.so1 + 0.1, W.light + 0.25, t) * (1 + 0.04 * Math.sin(t * 21))), hand: 0.8,
      cam: keyPath([
        K(W.so1 - 0.12, P(VILL, 0.85, 1.9, 15.8), P(VILL, 0.35, 5.2, 0), 58),
        K(W.light, P(VILL, 0.55, 1.8, 16.1), P(VILL, 0.3, 5.0, 0), 58),
        K(W.his1 - L, P(VILL, 0.4, 1.7, 15.4), P(VILL, 0.25, 4.6, 0), 58),
      ]),
      act: (t, f) => {
        const u = remap(t, W.so1 - 0.25, W.his1 + 0.3), k = smoothstep(W.so1 + 0.1, W.light + 0.25, t);
        f.world.village({ t, all: 1, melt: 0.9 * smoothstep(W.light, W.his1 - 0.1, t), shock: true, aur: 0.7 * (1 - k) });
        const o: SleighPose = { pos: P(VILL, lerp(-15, 5.5, u), 11.2 + 2.2 * Math.sin(u * 2.4), -5), t, rz: 0.2 - 0.25 * u, size: 1.25, fire: 1, gal: 8 };
        ride(f, o, { face: 'shock', arms: 'flail', phase: t * 0.9, emanata: 0.6 }, { mood: 'shock' });
        f.put('otto', P(VILL, -0.8, 0, 9.3), { face: k > 0.5 ? 'laugh' : 'shock', arms: 'up', look: 0.4, turn: 0.2, tilt: -0.12, emanata: 0.5 }, false);
        f.put('kid', P(VILL, 0.35, 0.12 * Math.abs(Math.sin(t * 7)), 9.9), { face: 'laugh', arms: 'point', look: 0.4, tilt: -0.15 }, false);
      },
    },
    // ------------------------------------------------ the sonic boom wakes every kid
    {
      id: 'block: the boom', a: W.his1 - L, b: W.and3 - L, look: BLOCK_L, hand: 0.6,
      cam: (t) => shake(boomCam(t), t, W.boom, 0.22, 4),
      act: (t, f) => {
        const b = t - W.boom, u = remap(t, W.his1 - 0.2, W.boom + 0.1); f.world.block({ t, wake: remap(t, W.boom + 0.15, W.kid + 0.35), boom: b });
        if (u < 1) f.world.star(0, { pos: P(BLOCK, lerp(-6.5, 5.5, u), lerp(16.0, 18.6, u), -3), ang: 0.22, len: 8, size: 1.7 });
        const up = b > 0.35;
        f.put('otto', BALCONY.clone().add(V(-0.62, 0, 0)), { face: up ? 'shock' : 'sleepy', arms: up ? 'ears' : 'down', emanata: up ? 0.8 : 0, lean: up ? 0.02 * Math.sin(t * 40) : 0 }, false);
        f.put('mabel', BALCONY.clone().add(V(0.62, 0, 0.05)), { face: up ? 'angry' : 'sleepy', arms: up ? 'hips' : 'down', look: -0.4 }, false);
        f.world.label({ text: 'SONIC BOOM', pos: boomSign(t), k: LBL(t, W.boom - 0.12) * (1 - smoothstep(W.wake + 0.35, W.wake + 0.6, t)), size: 0.66 });
      },
    },
    // ------------------------------------------------ every stop squashes him; the plate of cookies
    {
      id: 'living room: flat', a: W.and3 - L, b: W.just0 - L, look: LIVING_L, hand: 0.6,
      cam: (t) => shake(keyPath([
        K(W.and3 - L, P(LIVING, -1.1, 1.55, 5.3), P(LIVING, -0.35, 1.5, -0.6), 50),
        K(W.squash - 0.1, P(LIVING, -0.7, 1.5, 5.0), P(LIVING, -0.3, 0.98, 0), 50),
        K(W.man + 0.25, P(LIVING, -0.35, 1.5, 4.8), P(LIVING, -0.2, 0.86, 0), 50),
        K(W.cookies - 0.15, P(LIVING, 0.85, 1.75, 3.55), P(LIVING, 0.88, 1.0, 0.9), 48),
        K(W.just0 - L, P(LIVING, 0.95, 1.65, 3.05), P(LIVING, 0.92, 1.02, 0.95), 48),
      ])(t), t, W.squash, 0.12, 6),
      act: (t, f) => {
        const mk = P(LIVING, -0.4, 0, 0.55), u = remap(t, W.and3 - 0.02, W.squash - 0.02), hit = W.squash, up = smoothstep(W.flat - 0.12, W.flat + 0.1, t), sq = t < hit ? 1 : lerp(1, 0.36, smoothstep(hit, hit + 0.09, t)) + (t > hit ? 0.05 * Math.sin((t - hit) * 26) * Math.exp(-(t - hit) * 5) : 0);
        const wob = t > W.flat ? Math.sin((t - W.flat) * 17) * Math.exp(-(t - W.flat) * 2.4) : 0;
        const run = t > W.flat + 0.35 ? remap(t, W.flat + 0.35, W.cookies + 0.1) : -1;
        f.world.living({ t, flat: up > 0.02 ? { pos: mk, k: up, wob } : null, dust: { pos: mk, k: remap(t, hit, hit + 0.6) }, run: run >= 0 && run < 1 ? { pos: P(LIVING, lerp(-1.7, 2.6, run), 0, -0.75), shock: true, flip: false } : null });
        if (u > 0 && up < 0.5) { const p = t < hit ? P(LIVING, lerp(-0.55, -0.4, u), 3.2 * (1 - u) * (1 - u), lerp(-1.6, 0.55, u)) : mk; f.put('santa', p, { face: t < hit ? 'laugh' : 'shock', arms: 'up', look: 0.2 }, false, { sx: lerp(1.9, 1, sq), sy: sq * (t < hit ? 1 + 0.1 * Math.sin(u * 3) : 1), still: t > hit }); }
        if (run >= 0 && run < 1) f.world.cat({ pos: P(LIVING, lerp(-2.95, 1.6, run), 0, -0.7), mood: Math.floor(t * 9) % 2 ? 'walkA' : 'walkB', size: 0.8 }); else if (run < 0) f.world.cat({ pos: P(LIVING, 0.95, 0, -0.3), mood: t > hit ? 'shock' : 'sit', size: 0.72 });
      },
    },
    // ------------------------------------------------ the cookie mountain; the years go by
    {
      id: 'heap: thirteen thousand years', a: W.just0 - L, b: W.so2 - L, look: HEAP_D, lookFn: heapLook, hand: 0.6,
      cam: keyPath([
        K(W.just0 - L, P(HEAP, -0.1, 1.8, 12.4), P(HEAP, -0.42, 1.66, 5.3), 48),
        K(W.house1 + 0.1, P(HEAP, -0.2, 1.95, 12.7), P(HEAP, -0.42, 1.72, 5.3), 48),
        K(W.thirteen - 0.1, P(HEAP, 0.9, 5.2, 24.5), P(HEAP, 0.1, 7.4, -2), 52),
        K(W.so2 - L, P(HEAP, 0.4, 5.6, 27.5), P(HEAP, 0.1, 8.2, -4), 52),
      ]),
      act: (t, f) => {
        const k = remap(t, W.just0, W.years + 0.2); f.world.heap({ t, year: Math.pow(remap(t, W.house1 - 0.2, W.thirteen + 0.2), 1.4), spin: spin(t) });
        const c = Math.floor(t * 6) % 2; f.put('santa', P(HEAP, 0, 0, 5.0), { face: c ? 'laugh' : 'blow', arms: 'cups', phase: t * 1.4, talk: c ? 4 : undefined, squash: 1 + 0.02 * Math.sin(t * 19) }, false, { sx: 1 + 0.28 * k });
        f.world.cat({ pos: P(HEAP, 0.92, 0, 6.05), mood: c ? 'chew' : 'sit', cookie: !c, size: 0.8, fat: 1 + 0.45 * k });
        f.world.label({ text: '13,000 YEARS', pos: P(HEAP, 0, 16.6, -9), k: LBL(t, W.thirteen), size: 1.1 });
      },
    },
    // ------------------------------------------------ so how?
    {
      id: 'workshop: how', a: W.so2 - L, b: W.easy - L, look: HALL_L, hand: 0.6,
      cam: (t) => ({ pos: mv(HALL, t, W.so2, W.easy, [-0.4, 1.75, 5.7], [-0.15, 1.7, 5.05]), tgt: P(HALL, -0.17, 1.45, 0.2), fov: 48 }),
      act: (t, f) => {
        f.world.hall({ t, open: 0 }); f.put('santa', P(HALL, -0.2, 0, 0.5), { face: 'worried', arms: 'shrug', look: 0.5 * Math.sin(t * 3), tilt: 0.1, talk: talk(t) }, false);
        f.put('elfB', P(HALL, 1.0, 0, -0.5), { face: 'neutral', arms: 'cross', look: -0.8, turn: -0.4 }, false);
        f.world.cat({ pos: P(HALL, -0.92, 0, 1.15), mood: 'sit', size: 0.66, fat: 1.35, rz: 0.03 * Math.sin(t * 2) });
      },
    },
    // ------------------------------------------------ easy
    {
      id: 'workshop: easy (short)', a: W.easy - L, b: W.he4 - 0.06, look: HALL_L, hand: 0.5,
      cam: (t) => ({ pos: P(HALL, 0.25, 1.55, 3.2 - 0.3 * remap(t, W.easy - L, W.he4)), tgt: P(HALL, -0.12, 1.4, 0.5), fov: 46 }),
      act: (t, f) => { f.world.hall({ t, open: 0 }); f.put('santa', P(HALL, -0.2, 0, 0.5), { face: 'smirk', arms: 'wiggle', phase: t * 0.5, look: 0.2, tilt: -0.08 }, false); },
    },
    // ------------------------------------------------ help is at the door
    {
      id: 'workshop: help (short)', a: W.he4 - 0.06, b: W.split - 0.11, look: HALL_L, hand: 0.8,
      cam: (t) => ({ pos: mv(HALL, t, W.he4 - 0.06, W.split, [0.1, 1.9, 5.5], [-0.1, 2.0, 6.7], easeOutCubic), tgt: P(HALL, -0.25, 1.62, 0), fov: 50 }),
      act: (t, f) => {
        const o = easeOutCubic(remap(t, W.he4 - 0.04, W.he4 + 0.35)), hop = (d: number) => { const u = remap(t, W.he4 + d, W.he4 + d + 0.42); return 0.75 * 4 * u * (1 - u) - 1.7 * (1 - smoothstep(0, 0.12, u)); };
        f.world.hall({ t, open: o }); f.put('santa', P(HALL, -0.25, 0, 0.2), { face: 'laugh', arms: 'up', tilt: -0.05 }, false);
        (['elfA', 'elfB', 'elfC', 'elfD'] as Who[]).forEach((w, i) => { const [x, z, d] = [[-1.3, 1.1, 0.0], [0.95, 1.0, 0.08], [0.72, -1.6, 0.16], [-1.15, -1.5, 0.12]][i]; const y = hop(d); if (y > -1.6) f.put(w, P(HALL, x, y, z), { face: 'laugh', arms: i % 2 ? 'wave' : 'up', phase: t, emanata: 0.5 }, false, { blob: y < 0.05 }); });
      },
    },
    // ------------------------------------------------ ten million elves; twenty homes each
    {
      id: 'yard: split the list', a: W.split - 0.11, b: W.so3 - L, look: YARD_L, hand: 0.6,
      cam: keyPath([
        K(W.split - 0.11, P(YARD, 0.7, 2.3, 7.0), P(YARD, 0.35, 2.05, 0.6), 50),
        K(W.list1 + 0.15, P(YARD, 0.55, 3.0, 8.4), P(YARD, 0.35, 2.4, 0), 50),
        K(W.elves + 0.1, P(YARD, 0.4, 6.6, 12.0), P(YARD, 0.3, 4.5, -10), 50),
        K(W.each + 0.25, P(YARD, 0.35, 3.0, 8.4), P(YARD, 0.25, 1.7, 1.8), 48),
        K(W.so3 - L, P(YARD, 0.3, 1.8, 7.3), P(YARD, 0.22, 1.42, 3.2), 48),
      ]),
      act: (t, f) => {
        const near = smoothstep(W.elves + 0.15, W.each + 0.1, t); f.world.yard({ t, list: true, split: remap(t, W.split + 0.1, W.elves + 0.35), slip: { pos: P(YARD, 0.64, 1.63, 3.35), k: LBL(t, W.twenty - 0.25) } });
        f.put('santa', P(YARD, lerp(-0.05, -0.5, near), 0.6 + 0.22 * Math.abs(Math.sin(near * Math.PI * 3)), 0.75), { face: 'laugh', arms: 'up', look: 0.2, tilt: 0.05 * Math.sin(t * 5) }, false);
        if (near > 0) f.put('elfA', P(YARD, -0.32, 0.16 * Math.abs(Math.sin(t * 7)) * (1 - LBL(t, W.twenty)), lerp(4.8, 3.2, near) * 1.0), { face: 'laugh', arms: t > W.twenty - 0.2 ? 'point' : 'up', look: 0.6, turn: 0.25, talk: talk(t, t > W.each) }, false);
        const e = t - W.elves; for (let i = 0; i < 6; i++) { const u = clamp01((e + 0.2 - i * 0.13) / 1.3); if (u > 0 && u < 1) f.world.star(i, { pos: P(YARD, (i % 2 ? 1 : -1) * (2 + 3.4 * i * 0.4) + 6 * u * (i % 3 - 1), 2 + 24 * u, -20 - 5 * i), ang: 1.2 - 0.25 * (i % 3), len: 7, size: 1.0 }); }
        f.world.cat({ pos: P(YARD, 0.78, 0, 3.55), mood: 'sit', hat: 'elf', size: 0.6, fat: 1.35, rz: 0.04 * Math.sin(t * 4) });
        f.world.label({ text: '10 MILLION ELVES', pos: P(YARD, 0.35, 7.1, 0), k: LBL(t, W.ten + 0.1) * (1 - smoothstep(W.and4, W.and4 + 0.3, t)), size: 0.38 });
      },
    },
    // ------------------------------------------------ the sky over the village; everyone waves
    {
      id: 'hill: wave', a: W.so3 - L, b: W.end, look: { ...VILL_L, shadow: [0, 15, 18, 4] }, lookFn: (t) => { const k = 0.32 * Math.sin(Math.PI * remap(t, W.shines - 0.1, W.star + 0.7)); return { ...fireLook({ ...VILL_L, shadow: [0, 15, 18, 4] }, k, 0.45) }; }, hand: 0.5,
      cam: keyPath([
        K(W.so3 - L, P(VILL, 1.6, 17.5, 31), P(VILL, 0, 4.5, -10), 52),
        K(W.house2, P(VILL, 0.6, 14, 31.5), P(VILL, 0, 6.2, -6), 52),
        K(W.he5, P(VILL, 0.5, 5.6, 32.0), P(VILL, 0.25, 5.25, 8), 50),
        K(W.star + 0.3, P(VILL, 0.35, 5.3, 31.4), P(VILL, 0.2, 5.15, 20), 50),
        K(W.dont, P(VILL, 0.25, 5.2, 30.6), P(VILL, 0.2, 4.95, 21), 48),
        K(W.end, P(VILL, 0.2, 5.1, 30.1), P(VILL, 0.2, 4.85, 21), 48),
      ]),
      act: (t, f) => {
        const wv = t > W.see - 0.1; f.world.village({ t, all: 1, wave: wv });
        // the elves' sleighs cross the sky; then the big one
        const s0 = W.so3 - 0.3; for (let i = 0; i < 11; i++) { const u = ((t - s0) * (0.3 + 0.03 * (i % 4)) + i * 0.29) % 1.25, d = i % 2 ? 1 : -1, k = (1 - smoothstep(W.night2 + 0.3, W.he5 + 0.4, t)) * Math.min(1, Math.sin(Math.PI * Math.min(1, u)) * 3); if (k > 0.02 && u < 1) f.world.star(i + 1, { pos: P(VILL, d * lerp(-24, 24, u), 9 + (i * 3.7) % 15 + 4 * Math.sin(u * 3), -14 - 4 * (i % 5)), ang: d > 0 ? 0.35 - 0.5 * u : Math.PI - 0.35 + 0.5 * u, len: 7, size: 1.1, k }); }
        const b = remap(t, W.he5 - 0.15, W.star + 0.75); if (b > 0 && b < 1) f.world.star(0, { pos: P(VILL, lerp(-13, 14, b), 11.5 + 7.5 * Math.sin(b * 2.3), -8), ang: 0.62 - 1.15 * b, len: 15, size: 3.0, k: Math.min(1, 6 * (1 - b)) });
        // Santa himself, waving back
        const q = remap(t, W.xmas1 - 0.5, W.end + 0.6); if (q > 0) ride(f, { pos: P(VILL, lerp(-9.5, 1.6, easeOutCubic(q)), 10.5 + 0.25 * Math.sin(t * 2.4), 4), t, rz: 0.12, size: 0.95, trail: 1, fire: 0.0, gal: 3 }, { face: 'laugh', arms: 'wave', phase: t * 0.6, look: 0 }, null);
        const face: Pose['face'] = 'laugh', ar = (d: number): Pose['arms'] => (t > W.see + d ? 'wave' : t > W.shines ? 'point' : 'down');
        f.put('otto', P(HILL, -0.82, 0, 0.1), { face: t < W.shines ? 'neutral' : face, arms: ar(0.0), armsFrom: 'down', phase: t * 0.55, look: 0.3 }, false);
        f.put('mabel', P(HILL, 0.02, 0, 0.25), { face: t < W.shines ? 'smirk' : face, arms: ar(0.12), phase: t * 0.5 + 0.2, look: 0.2 }, false);
        f.put('kid', P(HILL, 0.72, 0.1 * Math.abs(Math.sin(t * 6)) * (wv ? 1 : 0), 0.85), { face, arms: wv ? 'wave' : 'up', phase: t * 0.7, look: 0.1 }, false);
        f.world.cat({ pos: P(HILL, 0.06, 0, 3.6), mood: wv ? 'wave' : 'sit', hat: 'santa', cookie: !wv, size: 0.54, fat: 1.35, rz: wv ? 0.06 * Math.sin(t * 9) : 0 });
      },
    },
  ];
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
type Who = 'santa' | 'elfA' | 'elfB' | 'elfC' | 'elfD' | 'otto' | 'mabel' | 'kid';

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
    // the cast (PILES.md, yours): Santa, four elves, and Otto, Mabel and the kid from the other films in winter clothes
    this.cast = {
      santa: new Actor({ body: '#d3403c', shirt: '#ffffff', hat: 'santa', hatColor: '#d3403c', hair: '#ffffff', beard: '#ffffff', fur: '#fbfaf6', blush: true, height: SANTA_H, belly: 1, seed: 7 }),
      elfA: new Actor({ body: '#4fae7c', shirt: '#f5dc8a', hat: 'elf', hatColor: '#d3403c', hatStripes: '#f5dc8a', hair: '#c9603c', ears: true, blush: true, scarf: '#f5dc8a', height: 1.2, seed: 21 }),
      elfB: new Actor({ body: '#d3403c', shirt: '#fbf3e4', hat: 'elf', hatColor: '#4fae7c', hatStripes: '#fbf3e4', hair: '#e8b050', hairStyle: 'bob', ears: true, blush: true, scarf: '#fbf3e4', height: 1.16, seed: 22 }),
      elfC: new Actor({ body: '#6f8fd0', shirt: '#f5dc8a', hat: 'elf', hatColor: '#f0c24a', hatStripes: '#ef7a6a', hair: '#5a3a2a', ears: true, blush: true, glasses: true, height: 1.25, seed: 23 }),
      elfD: new Actor({ body: '#b07ac0', shirt: '#fbf3e4', hat: 'elf', hatColor: '#6f8fd0', hatStripes: '#f5dc8a', hair: '#3a2620', hairStyle: 'curls', ears: true, blush: true, height: 1.18, seed: 24 }),
      otto: new Actor({ body: '#4f9a9c', shirt: '#fbf3e4', hat: 'beanie', hatColor: '#f0a84a', hair: '#8a6248', mustache: true, glasses: true, scarf: '#ef7a6a', scarfDots: '#ffffff', height: 1.85, belly: 0.05, seed: 11 }),
      mabel: new Actor({ body: '#ef7a6a', shirt: '#ffffff', hat: 'none', hatColor: '#000000', hair: '#b8552e', hairStyle: 'bob', scarf: '#f5dc8a', blush: true, height: 1.55, seed: 22 }),
      kid: new Actor({ body: '#6fb4e4', shirt: '#fbf3e4', hat: 'beanie', hatColor: '#ef7a6a', hair: '#e8b050', scarf: '#7cc8a4', blush: true, height: 1.12, seed: 66 }),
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

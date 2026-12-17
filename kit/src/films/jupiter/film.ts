// "Can You Land on Jupiter?": Otto drops into Jupiter looking for the ground (an original story and cast: PILES.md),
// in the Ricks Clips format (STYLE.md: a strange claim in the first second, "See," and the background, the hero's
// try, the turn, the explainer, a last line as a statement; one-word captions; a camera always moving; 6 to 20 cuts a
// minute). The machinery is the black hole film's: Shot, join(), the camera helpers, the motion blur, the ink pass and
// the grade. Every time comes from W (the words), never raw seconds, so a new voice take moves the film.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CUT, DEEP, JUP, R_CUT, R_J, SKY_AT, SUB_R, World } from './world';
import { ABOVE, CLOUDS, COCKPIT, DIAGRAM, EnvKind, HAZE, HOT, LIQUID, Look, METAL, skyLight, SPACE, TRIM, WINDS } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`jupiter: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`jupiter: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  tried: at('tried'),
  jupiter0: at('Jupiter'),
  fall: at('fall'),
  never: at('never'),
  ground0: at('ground'),
  see: at('See'),
  giant: at('giant'),
  eleven: at('eleven'),
  earth0: at('Earth'),
  otto0: at('Otto'),
  stand: at('stand'),
  mabel: at('Mabel'),
  parks: at('parks'),
  above: at('above'),
  otto1: at('Otto', 1),
  drops: at('drops'),
  gravity: at('Gravity'),
  twice: at('twice'),
  falls: at('falls'),
  fast: at('fast'),
  first: at('First'),
  clouds1: at('clouds', 1),
  then0: at('Then'),
  winds: at('winds'),
  throw: at('throw'),
  sideways: at('sideways'),
  a0: at('A'),
  storm: at('storm'),
  bigger: at('bigger'),
  spins: at('spins'),
  right: at('right'),
  he: at('He'),
  looks: at('looks'),
  down0: at('down'),
  there0: at('There'),
  none: at('none'),
  air: at('The'),
  thicker: at('thicker'),
  heavier: at('heavier'),
  a1: at('A', 1),
  probe: at('probe'),
  galileo: at('Galileo'),
  it0: at('It'),
  lasted: at('lasted'),
  heat: at('heat'),
  silenced: at('silenced'),
  otto2: at('Otto', 2),
  keeps: at('keeps'),
  thousands: at('Thousands'),
  km1: at('kilometers', 1),
  squeezed: at('squeezed'),
  slowly: at('slowly'),
  liquid: at('liquid'),
  no0: at('No'),
  no1: at('No', 1),
  splash: at('splash'),
  surely: at('Surely'),
  then1: at('Then', 1),
  darkness: at('darkness'),
  shine: at('shine'),
  the1: at('The', 1),
  hydrogen: at('hydrogen'),
  metal0: at('metal'),
  carrying: at('carrying'),
  and1: at('and', 4),
  powering: at('powering'),
  magnetic: at('magnetic'),
  planet: at('planet'),
  and2: at('And'),
  center: at('center'),
  below: at('below'),
  so2: at('So'),
  no2: at('No', 2),
  ground2: at('ground', 2),
  just: at('Just'),
  sky: at('sky'),
  ocean: at('ocean'),
  metal1: at('metal', 1),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
/** Otto in the pod: feet on the cabin floor, his face in the window */
const IN_POD = V(0.04, -1.42, -0.32);
const inPod = (p: THREE.Vector3) => p.clone().add(IN_POD);
/** Mabel in her ship's cockpit (the ship's local frame: the dome faces +z) */
const IN_COCKPIT = V(0.1, -1.12, 2.95);

/** yaw that turns the pod's (or ship's) +z to look from p towards q */
const yawTo = (p: THREE.Vector3, q: THREE.Vector3) => Math.atan2(q.x - p.x, q.z - p.z);

/** how deep he is (km), for his display: smooth in log(depth) through the story's marks */
function depthKm(t: number) {
  const keys: [number, number][] = [[W.drops, 0], [W.first + 0.4, 2], [W.air, 100], [W.silenced, 160], [W.thousands, 1500], [W.liquid, 3000], [W.shine, 14000], [W.end, 15000]];
  if (t <= keys[0][0]) return 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, da] = keys[i];
    const [tb, db] = keys[i + 1];
    if (t <= tb) return Math.expm1(lerp(Math.log1p(da), Math.log1p(db), easeInOutSine(remap(t, ta, tb))));
  }
  return keys[keys.length - 1][1];
}
const depth = (t: number) => `${Math.round(depthKm(t)).toLocaleString('en-US')} KM`;

// ---------------------------------------------------------------- the places the shots use
/** the hook: the pod over the planet, falling in */
const HOOK_DIR = V(0.25, 0.5, 0.83).normalize();
const hookPod = (t: number) => JUP.clone().addScaledVector(HOOK_DIR, R_J + 70 - 4.0 * t);
/** where Mabel parks, above the cloud deck */
const SHIP_AT = SKY_AT.clone().add(V(0, 36, 0));
/** the ship coming in to park: from behind (-z), slowing to a stop by "above" */
const shipIn = (t: number) => SHIP_AT.clone().add(V(0, 0, -34 * (1 - easeOutCubic(remap(t, W.otto0 - 0.3, W.above + 0.4)))));
/** the pod: beside the ship until "drops", then falling (speed easing up to 16 m/s); the winds push it downwind (+x) */
function podSky(t: number) {
  const s = shipIn(t);
  const hang = s.clone().add(V(3.6, -1.6, 0.8));
  if (t < W.drops) return hang;
  const tau = t - W.drops;
  const v = 16;
  const k = 1.6;
  const fall = v * tau - v * k * (1 - Math.exp(-tau / k));
  const side = 14 * smoothstep(W.throw - 0.3, W.sideways + 0.7, t);
  return hang.add(V(side, -fall, 0));
}
/** the hook's second shot: the pod falling through the empty peach haze between two decks */
const hookSky = (t: number) => SKY_AT.clone().add(V(-40, -160 - 12 * (t - W.jupiter0), 60));
/** the deep: the pod sinking slowly through the haze, the liquid, the metal */
const podDeep = (t: number) => DEEP.clone().add(V(0, -2.2 * (t - W.air), 0));
/** the probe beside him, sinking a little slower */
const probeAt = (t: number) => podDeep(t).add(V(6.5, 2.4 + 0.35 * (t - W.a1), -3.5));
/** the storm on the planet (world.ts planetMat: lat -0.38, lon 2.35) */
const SPOT = V(Math.cos(-0.38) * Math.cos(2.35), Math.sin(-0.38), Math.cos(-0.38) * Math.sin(2.35)).normalize();
const SPOT_E = V(0, 1, 0).cross(SPOT).normalize();
const SPOT_N = SPOT.clone().cross(SPOT_E).normalize();
/** Mabel's ship in orbit for the end */
const ORBIT_SHIP = JUP.clone().addScaledVector(V(0.1, 0.45, 0.89).normalize(), R_J + 30);
/** the cutaway: the camera looks into the missing quarter from x < 0, z > 0 */
const CUT_DIR = V(-0.85, 0.45, 0.3).normalize();

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const ottoSky = (t: number, f: Film, pose: Pose, o: { yaw?: number; pitch?: number; roll?: number; flame?: number; sy?: number } = {}) => {
    const p = podSky(t);
    f.world.pod({ pos: p, t, label: 'DEPTH', value: depth(t), yaw: o.yaw ?? 0.3, pitch: o.pitch, roll: o.roll, flame: o.flame });
    f.put('otto', inPod(p), pose, false, { blob: false, sy: o.sy });
    return p;
  };
  const ottoDeep = (t: number, f: Film, pose: Pose, o: { yaw?: number; pitch?: number; roll?: number; liquid?: number; shine?: number; arcs?: number } = {}) => {
    const p = podDeep(t);
    f.world.deep(t, { at: p, liquid: o.liquid ?? 0, shine: o.shine ?? 0, arcs: o.arcs ?? 0 });
    f.world.pod({ pos: p, t, label: 'DEPTH', value: depth(t), yaw: o.yaw ?? 0.3, pitch: o.pitch, roll: o.roll ?? 0.04 * Math.sin(t * 0.8) });
    f.put('otto', inPod(p), pose, false, { blob: false });
    return p;
  };
  const cutCam = (t: number, a: number, b: number, d0: number, d1: number, look = V(0, 0, 0)): Cam => {
    const d = lerp(d0, d1, easeInOutSine(remap(t, a, b)));
    const dir = CUT_DIR.clone().applyAxisAngle(V(0, 1, 0), 0.12 * remap(t, a, b));
    return { pos: CUT.clone().addScaledVector(dir, d), tgt: CUT.clone().add(look), fov: 50 };
  };
  const S: Shot[] = [
    // ------------------------------------------------ the hook
    {
      id: 'hook: over Jupiter, falling in',
      a: 0, b: W.jupiter0 - 0.14, look: SPACE,
      hand: 0.8,
      cam: (t) => {
        const p = hookPod(t);
        const side = HOOK_DIR.clone().cross(V(0, 1, 0)).normalize();
        return { pos: p.clone().addScaledVector(HOOK_DIR, lerp(7.5, 6.6, t)).addScaledVector(side, -0.6).add(V(0, 2.2, 0)), tgt: p.clone().lerp(JUP.clone().addScaledVector(side, -R_J * 0.55).add(V(0, R_J * 0.35, 0)), 0.035), fov: 58 };
      },
      act: (t, f) => {
        const p = hookPod(t);
        f.world.planet(t);
        f.world.pod({ pos: p, t, label: 'DEPTH', value: '0 KM', yaw: yawTo(p, p.clone().add(HOOK_DIR)), pitch: -0.25, roll: 0.06 * Math.sin(t * 0.9) });
        f.put('otto', inPod(p), { face: 'laugh', arms: 'wave', phase: t, look: 0.3 }, false, { blob: false });
      },
    },
    {
      id: 'hook: falling for hours, no ground',
      a: W.jupiter0 - 0.14, b: W.see - 0.06, look: HAZE,
      hand: 0.7,
      // from above, looking down past him into the haze: nothing below but more haze
      cam: (t) => {
        const p = hookSky(t);
        return { pos: p.clone().add(V(1.6, move(t, W.jupiter0, W.see, V(0, 5.5, 0), V(0, 8.5, 0), easeInOutSine).y, 2.6)), tgt: p.clone().add(V(-0.4, -30, -2)), fov: 58 };
      },
      act: (t, f) => {
        const p = hookSky(t);
        f.world.sky(t);
        f.world.pod({ pos: p, t, label: 'DEPTH', value: depth(W.air + 1.5 * (t - W.jupiter0)), yaw: 0.4, pitch: -0.9 });
        f.put('otto', inPod(p).add(V(0, 0.1, 0.25)), { face: t > W.never ? 'worried' : 'neutral', arms: 'down', look: -0.6, tilt: -0.1 }, false, { blob: false });
      },
    },
    // ------------------------------------------------ See: a giant ball of gas, eleven Earths wide
    {
      id: 'see: a giant ball of gas',
      a: W.see - 0.06, b: W.otto0 - 0.08, look: SPACE,
      hand: 0.5,
      cam: (t) => ({ pos: JUP.clone().add(move(t, W.see - 0.06, W.otto0, V(-150, 70, 330), V(-95, 40, 300), easeInOutSine)), tgt: JUP.clone().add(V(14, -12, 0)), fov: 50 }),
      act: (t, f) => {
        f.world.planet(t, { earth: smoothstep(W.eleven - 0.1, W.eleven + 0.45, t), earthAt: JUP.clone().add(V(R_J * 0.62, -R_J * 0.55, R_J * 1.35)) });
      },
    },
    // ------------------------------------------------ Otto wants to stand on it: Mabel parks over the clouds, he drops
    {
      id: 'Otto wants to stand on it; he drops',
      a: W.otto0 - 0.08, b: W.gravity - 0.08, look: ABOVE,
      hand: 0.7,
      cam: (t) => {
        // close on him waving beside the ship, out wide as she parks, then down with him as he drops
        if (t < W.drops) {
          const p = podSky(t);
          return {
            pos: p.clone().add(move(t, W.otto0 - 0.08, W.parks, V(4.5, 1.2, 7.5), V(10, 4, 15), easeInOutSine)),
            tgt: p.clone().lerp(shipIn(t), smoothstep(W.otto0, W.parks, t) * 0.55).add(V(0, -0.4, 0)),
            fov: 52,
          };
        }
        // after the drop the aim slides from between pod and ship down onto him (v1: it snapped there, a jump cut at 11.9 s)
        const p0 = podSky(W.drops);
        const p = podSky(t);
        const pos = p0.clone().add(V(10, 4 - 4 * smoothstep(W.drops, W.gravity, t), 15));
        const was = p0.clone().lerp(shipIn(t), 0.55).add(V(0, -0.4, 0));
        return { pos, tgt: was.lerp(p.clone().lerp(p0, 0.15), easeInOutSine(remap(t, W.drops, W.drops + 0.9))), fov: 52 };
      },
      act: (t, f) => {
        f.world.sky(t);
        const s = shipIn(t);
        f.world.ship({ pos: s, t, yaw: 0, flame: 1 - smoothstep(W.parks, W.above + 0.3, t) * 0.85 });
        ottoSky(t, f, { face: t < W.otto1 ? 'laugh' : t < W.drops ? 'determined' : 'shock', arms: t < W.otto1 ? 'wave' : t < W.drops ? 'down' : 'up', phase: t, look: 0.3 }, { yaw: 0.6 });
        f.put('mabel', localTo(s, 0, IN_COCKPIT), { face: t > W.drops ? 'shock' : 'worried', arms: t > W.drops ? 'up' : 'raise', armsFrom: 'down', armsK: smoothstep(W.mabel, W.parks, t), look: 0.5 }, false, { blob: false });
      },
    },
    // ------------------------------------------------ gravity, then falling fast
    {
      id: 'gravity twice as strong; he falls fast',
      a: W.gravity - 0.08, b: W.first - 0.08, look: ABOVE,
      hand: 0.6,
      cam: (t) => {
        // falling with him, then left behind as he drops away
        const hold = Math.min(t, W.falls - 0.1);
        const p = podSky(hold);
        const pos = p.clone().add(move(t, W.gravity - 0.08, W.falls, V(4.6, 1.2, 8.4), V(4.0, 1.8, 9.6), easeInOutSine));
        return { pos, tgt: podSky(t).lerp(p, 0.35).add(V(0, 0.2, 0)), fov: 52 };
      },
      act: (t, f) => {
        f.world.sky(t);
        const p = ottoSky(t, f, { face: t < W.falls ? 'worried' : 'shock', arms: t < W.falls ? 'down' : 'up', look: -0.4 }, { yaw: 0.5, sy: 1 - 0.12 * smoothstep(W.gravity, W.twice, t) });
        f.world.gravity({ pos: p, k: smoothstep(W.gravity - 0.1, W.twice + 0.2, t) * (1 - smoothstep(W.falls, W.fast, t)), t });
      },
    },
    // ------------------------------------------------ first the clouds; then the winds
    {
      id: 'first the clouds',
      a: W.first - 0.08, b: W.then0 - 0.06, look: CLOUDS,
      hand: 0.9,
      // from under the deck, looking up: he punches down through it
      cam: (t) => {
        const p = podSky(t);
        return { pos: SKY_AT.clone().add(V(4.5 + 1.5 * remap(t, W.first, W.then0), -30, 7)), tgt: p.clone().add(V(0, 1, 0)), fov: 58 };
      },
      act: (t, f) => {
        f.world.sky(t);
        ottoSky(t, f, { face: 'shock', arms: 'up', look: -0.5 }, { yaw: 0.9, roll: 0.15 * Math.sin(t * 3) });
      },
    },
    {
      id: 'winds throw him sideways',
      a: W.then0 - 0.06, b: W.a0 - 0.86, look: WINDS,
      hand: 1.2,
      cam: (t) => {
        const p = podSky(t);
        const c = { pos: p.clone().add(move(t, W.then0, W.sideways, V(-7, 1.5, 8), V(-9, 1.0, 7), easeInOutSine)), tgt: p.clone().add(V(2.5, 0, 0)), fov: 54 };
        return shake(c, t, W.throw, 0.35, 2.5, 14);
      },
      act: (t, f) => {
        f.world.sky(t, { winds: smoothstep(W.then0 - 0.2, W.winds + 0.3, t) });
        const k = smoothstep(W.throw - 0.3, W.sideways + 0.7, t);
        ottoSky(t, f, { face: t < W.throw ? 'worried' : 'shock', arms: t < W.throw ? 'down' : 'flail', phase: t, look: 0.5 }, { yaw: 0.9 - 0.6 * k, roll: -0.9 * k + 0.08 * Math.sin(t * 7) * k });
      },
    },
    // a quick insert (round 3: short shots): his face squashed against the glass as the wind throws him
    {
      id: 'insert: squashed on the glass',
      a: W.a0 - 0.86, b: W.a0 - 0.06, look: WINDS,
      hand: 1.0,
      cam: (t) => {
        const p = podSky(t);
        const c = { pos: p.clone().add(V(0.9, 0.15, move(t, W.a0 - 0.86, W.a0, V(0, 0, 3.3), V(0, 0, 2.9)).z)), tgt: p.clone().add(V(0.05, 0.1, 0)), fov: 46 };
        return shake(c, t, W.a0 - 0.86, 0.12, 3, 20);
      },
      act: (t, f) => {
        f.world.sky(t, { winds: 1 });
        ottoSky(t, f, { face: 'shock', arms: 'up', look: 0.2, shake: 2 }, { yaw: 0.15, roll: -0.35 + 0.06 * Math.sin(t * 9) });
      },
    },
    // ------------------------------------------------ a storm bigger than the Earth
    {
      id: 'the storm, Earth beside it',
      a: W.a0 - 0.06, b: W.right - 0.08, look: SPACE,
      hand: 0.5,
      cam: (t) => {
        const tgt = JUP.clone().addScaledVector(SPOT, R_J).addScaledVector(SPOT_E, 12).addScaledVector(SPOT_N, -4);
        const d = lerp(130, 115, easeInOutSine(remap(t, W.a0, W.right)));
        return { pos: tgt.clone().addScaledVector(SPOT, d).addScaledVector(SPOT_N, 18), tgt, fov: 46 };
      },
      act: (t, f) => {
        f.world.planet(t, { earth: smoothstep(W.bigger - 0.1, W.bigger + 0.4, t), earthAt: JUP.clone().addScaledVector(SPOT, R_J + 14).addScaledVector(SPOT_E, 26).addScaledVector(SPOT_N, 2) });
      },
    },
    {
      id: 'spinning right beside him',
      a: W.right - 0.08, b: W.he - 0.12, look: WINDS,
      hand: 0.7,
      cam: (t) => {
        const p = podSky(t);
        return { pos: p.clone().add(move(t, W.right - 0.08, W.he, V(-8, 5, 7), V(-7, 4.2, 5.5), easeInOutSine)), tgt: p.clone().add(V(18, -22, -14)), fov: 58 };
      },
      act: (t, f) => {
        f.world.sky(t, { winds: 0.6, storm: 1 });
        ottoSky(t, f, { face: 'shock', arms: 'up', look: 0.6 }, { yaw: 1.2, roll: -0.5 });
      },
    },
    // ------------------------------------------------ he looks down for the ground: there is none
    // one slow crane from his window round over his shoulder to his view down (round 5: v1 0.7 s and v2 1.5 s joins
    // between two shots both measured as transition cuts)
    {
      id: 'he looks down; there is none',
      a: W.he - 0.12, b: W.air - 0.06, look: HAZE,
      hand: 0.6,
      cam: (t) => {
        const p = podSky(t);
        const k = keyPath([
          K(W.he - 0.12, V(1.2, -3.2, 3.4), V(0, -0.4, 0.3), 50),
          K(W.down0 + 0.3, V(2.6, 0.8, 5.6), V(0, -1.4, 0), 54),
          K(W.there0 + 0.2, V(1.8, 4.6, 4.6), V(0, -4.5, -0.6), 56),
          K(W.air - 0.06, V(1.0, 7.5, 3.0), V(0, -10, -1), 56),
        ])(t);
        return { pos: p.clone().add(k.pos), tgt: p.clone().add(k.tgt), fov: k.fov };
      },
      act: (t, f) => {
        f.world.sky(t, { winds: 0.3 });
        ottoSky(t, f, { face: t < W.there0 ? 'determined' : 'worried', arms: 'down', look: -0.8, tilt: -0.1 }, { yaw: 0.2, pitch: 0.55, roll: -0.25 });
      },
    },
    // ------------------------------------------------ thicker, hotter, heavier
    {
      id: 'thicker, hotter, heavier',
      a: W.air - 0.06, b: W.a1 - 0.06, look: HOT,
      lookFn: (t) => mixLook(WINDS, HOT, smoothstep(W.air, W.heavier + 0.3, t)),
      hand: 0.6,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(move(t, W.air - 0.06, W.a1, V(4.2, 1.4, 6.4), V(3.0, 0.9, 4.6), easeInOutSine)), tgt: p.clone().add(V(0, -0.3, 0)), fov: 52 };
      },
      act: (t, f) => {
        ottoDeep(t, f, { face: t < W.thicker ? 'worried' : 'shock', arms: t < W.heavier ? 'fan' : 'down', phase: t, look: 0.4 }, { yaw: 0.5 });
      },
    },
    // ------------------------------------------------ Galileo: a real probe fell in; it lasted under an hour
    {
      id: 'Galileo fell in here',
      a: W.a1 - 0.06, b: W.thousands - 0.86, look: HOT,
      hand: 0.6,
      cam: keyPath([
        K(W.a1 - 0.06, probeAt(W.a1).add(V(-7, 4.5, 15)), probeAt(W.a1).add(V(0, 2.2, 0)), 50),
        K(W.lasted, probeAt(W.lasted).add(V(-6, 2.6, 12)), probeAt(W.lasted).add(V(0, 1.6, 0)), 48),
        K(W.silenced + 0.3, probeAt(W.silenced).add(V(-5, 1.4, 9.5)), probeAt(W.silenced).add(V(0, 0.6, 0)), 46),
        // ...and down to Otto, sinking on below it
        K(W.otto2 + 0.05, podDeep(W.otto2).add(V(-1.8, 1.4, 6.8)), podDeep(W.otto2).add(V(1.2, 0.4, 0)), 50),
        K(W.thousands - 0.86, podDeep(W.thousands - 0.8).add(V(-1.4, 1.0, 6.0)), podDeep(W.thousands - 0.8).add(V(0.8, 0.2, 0)), 50),
      ]),
      act: (t, f) => {
        const heat = smoothstep(W.it0, W.silenced + 0.2, t);
        f.world.probe({ pos: probeAt(t), t, heat, signal: 1 - smoothstep(W.silenced - 0.1, W.silenced + 0.15, t) });
        ottoDeep(t, f, { face: t < W.otto2 ? 'shock' : 'worried', arms: 'down', look: t < W.otto2 ? 0.6 : 0.2 }, { yaw: 0.2 });
      },
    },
    // a quick insert: his depth display racing into the thousands
    {
      id: 'insert: the depth display',
      a: W.thousands - 0.86, b: W.thousands - 0.06, look: HOT,
      hand: 0.5,
      cam: (t) => {
        const p = podDeep(t);
        const d = V(-0.5, 0.5, 0.71).normalize();
        return { pos: p.clone().addScaledVector(d, lerp(3.2, 2.8, remap(t, W.thousands - 0.86, W.thousands))).add(V(0.2, -0.2, 0.3)), tgt: p.clone().addScaledVector(d, 1.3).add(V(0.15, -0.3, 0)), fov: 46 };
      },
      act: (t, f) => ottoDeep(t, f, { face: 'shock', arms: 'down', look: 0.6 }, { yaw: 0, roll: 0 }),
    },
    // ------------------------------------------------ thousands of km down: the gas turns into a liquid
    {
      id: 'cutaway: thousands of km down',
      a: W.thousands - 0.06, b: W.slowly - 0.08, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.thousands - 0.06, W.slowly, 120, 100, V(0, 4, 6)),
      act: (t, f) => f.world.cut(t, { k: 1, marker: lerp(0.99, 0.93, smoothstep(W.km1, W.squeezed + 0.3, t)), line: 0, label: 0 }),
    },
    {
      id: 'turns into a hot, dark liquid',
      a: W.slowly - 0.08, b: W.no0 - 0.06, look: LIQUID,
      lookFn: (t) => mixLook(HOT, LIQUID, smoothstep(W.slowly, W.liquid + 0.2, t)),
      hand: 0.6,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(move(t, W.slowly - 0.08, W.no0, V(-4.4, 1.6, 7.0), V(-3.2, 0.8, 5.6), easeInOutSine)), tgt: p.clone().add(V(0.2, -0.2, 0)), fov: 52 };
      },
      act: (t, f) => {
        ottoDeep(t, f, { face: 'worried', arms: 'down', look: 0.3 }, { yaw: -0.3, liquid: smoothstep(W.slowly, W.liquid + 0.2, t) });
      },
    },
    // ------------------------------------------------ no surface; no splash
    {
      id: 'no surface',
      a: W.no0 - 0.06, b: W.no1 - 0.06, look: LIQUID,
      hand: 0.5,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(V(0.7, 0.35, move(t, W.no0, W.no1, V(0, 0, 3.6), V(0, 0, 3.2)).z)), tgt: p.clone().add(V(0.0, 0.1, 0)), fov: 48 };
      },
      act: (t, f) => ottoDeep(t, f, { face: 'shock', arms: 'up', look: -0.5, shake: 1.5 }, { yaw: 0.15, liquid: 1 }),
    },
    {
      id: 'no splash',
      a: W.no1 - 0.06, b: W.surely - 0.06, look: LIQUID,
      hand: 0.5,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(move(t, W.no1, W.surely, V(5.6, -1.0, 6.4), V(5.0, -0.6, 5.8), easeInOutSine)), tgt: p.clone().add(V(0, -0.2, 0)), fov: 52 };
      },
      act: (t, f) => ottoDeep(t, f, { face: 'neutral', arms: 'shrug', armsFrom: 'up', armsK: smoothstep(W.no1, W.splash + 0.2, t), look: 0.2 }, { yaw: 0.5, liquid: 1 }),
    },
    // ------------------------------------------------ surely the bottom is close; then the dark starts to shine
    {
      id: 'surely the bottom is close; the dark shines',
      a: W.surely - 0.06, b: W.the1 - 0.06, look: LIQUID,
      lookFn: (t) => mixLook(LIQUID, METAL, smoothstep(W.darkness, W.shine + 0.4, t)),
      hand: 0.6,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(move(t, W.surely - 0.06, W.the1, V(-2.2, -1.6, 5.0), V(-4.6, 0.6, 6.8), easeInOutSine)), tgt: p.clone().add(V(0.2, -0.2, 0)), fov: 52 };
      },
      act: (t, f) => {
        const k = smoothstep(W.darkness, W.shine + 0.4, t);
        ottoDeep(t, f, { face: t < W.then1 ? 'laugh' : 'shock', arms: t < W.then1 ? 'down' : 'up', look: t < W.then1 ? -0.6 : 0.5 }, { yaw: 0.2, liquid: 1 - k, shine: k });
      },
    },
    {
      id: 'it acts like a metal, carrying electricity',
      a: W.the1 - 0.06, b: W.and1 - 0.8, look: METAL,
      hand: 0.7,
      cam: (t) => {
        const p = podDeep(t);
        const c = { pos: p.clone().add(move(t, W.the1 - 0.06, W.and1, V(0.8, 0.5, 4.2), V(0.6, 0.4, 3.4), easeInOutSine)), tgt: p.clone().add(V(-0.1, 0.1, 0)), fov: 50 };
        return shake(c, t, W.carrying, 0.08, 3, 22);
      },
      act: (t, f) => ottoDeep(t, f, { face: t < W.carrying ? 'laugh' : 'shock', arms: t < W.carrying ? 'down' : 'flail', phase: t, look: 0.3 }, { yaw: 0.1, shine: 1, arcs: smoothstep(W.carrying - 0.3, W.carrying + 0.2, t) }),
    },
    // a quick insert: the electricity crackling over his hull
    {
      id: 'insert: electricity on the hull',
      a: W.and1 - 0.8, b: W.and1 - 0.06, look: METAL,
      hand: 1.0,
      cam: (t) => {
        const p = podDeep(t);
        const c = { pos: p.clone().add(move(t, W.and1 - 0.8, W.and1, V(3.6, 2.0, 3.0), V(3.2, 1.7, 2.6), easeInOutSine)), tgt: p.clone().add(V(0.2, 0.3, 0.2)), fov: 50 };
        return shake(c, t, W.and1 - 0.8, 0.1, 2, 24);
      },
      act: (t, f) => ottoDeep(t, f, { face: 'shock', arms: 'flail', phase: t, look: -0.4, shake: 2 }, { yaw: 0.6, shine: 1, arcs: 1 }),
    },
    // ------------------------------------------------ the biggest magnetic field of any planet
    {
      id: 'the magnetic field',
      a: W.and1 - 0.06, b: W.and2 - 0.06, look: SPACE,
      hand: 0.5,
      cam: (t) => ({ pos: JUP.clone().add(move(t, W.and1 - 0.06, W.and2, V(-240, 150, 420), V(-200, 120, 380), easeInOutSine)), tgt: JUP.clone().add(V(0, 10, 0)), fov: 54 }),
      act: (t, f) => f.world.planet(t, { field: smoothstep(W.powering - 0.2, W.planet + 0.3, t) }),
    },
    // ------------------------------------------------ the centre is still fifty thousand km below
    {
      id: 'the centre is still 50,000 km below',
      a: W.and2 - 0.06, b: W.so2 - 0.06, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.and2 - 0.06, W.so2, 105, 92, V(0, 3, 8)),
      act: (t, f) => f.world.cut(t, { k: 1, marker: 0.8, line: smoothstep(W.center - 0.2, W.below, t), label: smoothstep(W.below - 0.6, W.below - 0.1, t) }),
    },
    // ------------------------------------------------ the end
    {
      id: 'so can you land on Jupiter?',
      a: W.so2 - 0.06, b: W.no2 - 0.06, look: SPACE,
      hand: 0.6,
      cam: (t) => ({ pos: ORBIT_SHIP.clone().add(move(t, W.so2 - 0.06, W.no2, V(-12, 9, 22), V(-10, 7.5, 18), easeInOutSine)), tgt: ORBIT_SHIP.clone().add(V(1, -5, -4)), fov: 54 }),
      act: (t, f) => {
        f.world.planet(t);
        f.world.ship({ pos: ORBIT_SHIP, t, yaw: yawTo(ORBIT_SHIP, JUP) + 0.9, pitch: 0.1, flame: 0.15 });
        f.put('mabel', localTo(ORBIT_SHIP, yawTo(ORBIT_SHIP, JUP) + 0.9, IN_COCKPIT), { face: 'worried', arms: 'raise', look: 0.3 }, false, { blob: false });
      },
    },
    {
      id: 'no; there is no ground',
      a: W.no2 - 0.06, b: W.just - 0.06, look: METAL,
      hand: 0.5,
      cam: (t) => {
        const p = podDeep(t);
        return { pos: p.clone().add(move(t, W.no2 - 0.06, W.just, V(-1.4, 0.6, 4.4), V(-1.1, 0.5, 3.9), easeInOutSine)), tgt: p.clone().add(V(0, 0.1, 0)), fov: 50 };
      },
      act: (t, f) => ottoDeep(t, f, { face: 'smirk', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.no2, W.ground2, t), look: 0.3 }, { yaw: -0.15, shine: 1, arcs: 0.4 }),
    },
    {
      id: 'a sky, an ocean, then metal',
      a: W.just - 0.06, b: W.end, look: DIAGRAM,
      hand: 0.4,
      cam: (t) => cutCam(t, W.just - 0.06, W.end, 98, 112, V(0, 2, 5)),
      act: (t, f) => {
        const m = t < W.sky + 0.2 ? 0.985 : t < W.ocean ? lerp(0.985, 0.88, smoothstep(W.sky + 0.2, W.ocean, t)) : lerp(0.88, 0.7, smoothstep(W.ocean + 0.1, W.metal1 + 0.1, t));
        f.world.cut(t, { k: 1, marker: m, line: 0, label: 0 });
      },
    },
  ];
  // the hook's two shots are one fall; the gravity shot runs on from his drop
  // the drop runs on into the gravity shot, one move (round 3: joins pay for the inserts' cuts)
  joinAt(S, 'Otto wants to stand on it', W.gravity - 0.08, 1.2, 0, false, true, easeInOutSine);
  // thicker and hotter, then over to the probe beside him: one move
  joinAt(S, 'thicker, hotter, heavier', W.a1 - 0.06, 1.2, 0, false, true, easeInOutSine);
  // the clouds, then the winds: one move with him
  joinAt(S, 'first the clouds', W.then0 - 0.06, 0.8);
  // the shine, then close on him in the metal
  joinAt(S, 'surely the bottom', W.the1 - 0.06, 1.0, 0, false, true, easeInOutSine);
  // every shot must start where the one before ends and run forwards
  S.forEach((x, i) => {
    if (!(x.b > x.a) || (i > 0 && Math.abs(x.a - S[i - 1].b) > 1e-6)) throw new Error(`jupiter: shot "${x.id}" runs ${x.a.toFixed(2)}-${x.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
  return S;
}
/** a point in a ship's frame (yaw only) to the world */
function localTo(origin: THREE.Vector3, yaw: number, p: THREE.Vector3) {
  return origin.clone().add(p.clone().applyAxisAngle(V(0, 1, 0), yaw));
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
  private podAt: THREE.Vector3 | null = null;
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
    // remember where the pod is this frame: the dust keeps out of it
    const setPod = this.world.pod;
    this.world.pod = (st) => {
      this.podAt = st ? st.pos.clone() : null;
      setPod(st);
    };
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
    // the deep's faint top light shapes the hull but casts no shadow (nothing up there to cast one)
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
    u.uScroll.value = this.curT * 0.35; // the puffs slide up as he falls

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
    su.uBox.value.set(12, 9, 12);
    if (this.podAt) su.uHole.value.set(this.podAt.x, this.podAt.y, this.podAt.z, SUB_R + 0.12);
    else su.uHole.value.set(0, 0, 0, 0);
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
      inkFar: 150, // round 4 (detail): the far cloud puffs keep their outlines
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

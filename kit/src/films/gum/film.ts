// "What happens if you swallow gum?": Otto gulps a gumball, starts a seven-year calendar, and the gum, which nothing in
// him can break down, makes itself at home until the housekeeper sweeps it out (an original story and cast:
// films/16-gum/PILES.md), in the Ricks Clips format (STYLE.md). The machinery is the tunnel film's: Shot, join(), the
// camera helpers, the motion blur, the ink pass and the grade. Every time comes from W (the words), never raw seconds.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Snow } from '../../engine/fx2';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { ARM_Y, BATH, BOWL, buildWorld, CHART, chartAt, CLINIC, EXIT, FIRE, LAB, LAMP, LUMP, MACHINE, MAP, ROOM, SHOP, STOM, STONE, STREET, TUBE, tubePath, World, ZOO } from './world';
import { BATH_L, CHART_L, CLINIC_L, EnvKind, LAB_L, Look, ROOM_L, SHOP_L, skyLight, STOM_L, STONE_L, STREET_L, SUNNY_L, TRIM, TUBE_L, ZOO_L } from './looks';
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
  if (i < 0 || i + 1 >= L.length) throw new Error(`gum: no shot "${id}" with a shot after it to join`);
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
  if (!hit) throw new Error(`gum: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
export const W = {
  gum0: at('gum'), never: at('never'), digest: at('digest'),
  see: at('See'), gulped: at('gulped'), gumball: at('gumball'), and0: at('and'), mabel: at('Mabel'), says: at('says'), inside: at('inside'), seven0: at('seven'),
  so0: at('So'), panics: at('panics'), jumps: at('jumps'), up0: at('up'), down1: at('down', 1), he1: at('He', 1), hangs: at('hangs'), he2: at('He', 2), starts: at('starts'), calendar: at('calendar'),
  but0: at('But'), happens: at('happens'), your0: at('Your'), attacks: at('attacks'), acid0: at('acid'), strong: at('strong'), eat: at('eat'), steel: at('steel'),
  it0: at('It'), strips: at('strips'), sugar: at('sugar'), flavor: at('flavor'), but1: at('But', 1), chewy: at('chewy'), basically: at('basically'), rubber: at('rubber'), acid1: at('acid', 1), cant: at("can't"), touch: at('touch'),
  so1: at('So', 1), stuck: at('stuck'), then: at('Then'), housekeeper: at('housekeeper'), every: at('Every'), hours: at('hours'), empty: at('empty'), powerful: at('powerful'), wave: at('wave'), squeezes: at('squeezes'), sweeps: at('sweeps'), left: at('left'),
  so2: at('So', 2), rides: at('rides'), through1: at('through', 1), six0: at('six'), meters: at('meters'), and5: at('and', 5), its1: at("it's", 1), out1: at('out', 1), still0: at('Still'),
  and6: at('And'), last: at('last'), longer: at('longer'), in1: at('In'), denmark: at('Denmark'), lump: at('lump'), birch: at('birch'), that2: at('that', 1), woman: at('woman'), chewed1: at('chewed', 1), six1: at('six', 1), and7: at('and', 6), held: at('held'), her: at('her'), dna: at('DNA'),
  just: at('Just'), dont: at("don't"), habit: at('habit'), a1: at('A'), kids: at('kids'), swallowed: at('swallowed'), over0: at('over'), until: at('until'), clumped: at('clumped'), plug: at('plug'), and9: at('and', 8), doctors: at('doctors'), get: at('get'), out2: at('out', 2),
  so3: at('So', 3), swallow1: at('swallow', 1), it1: at('It', 1), straight: at('straight'), about: at('About'), seven1: at('seven', 1), early: at('early'),
  end: WORDS[WORDS.length - 1].e + 0.45,
};
export const DURATION = W.end;
const L = 0.08; // a cut lands this long before its word

// ---------------------------------------------------------------- the cast's marks
const OTTO_H = 1.85;
const MABEL_H = 1.55;
const LBL = (t: number, w: number, a = 0.15, b = 0.25) => remap(t, w - a, w + b); // a label pops in (the world's own overshoot)
const P = (o: THREE.Vector3, x: number, y: number, z: number) => o.clone().add(V(x, y, z));
const talk = (t: number, on = true) => (on ? [0, 2, 4, 2, 1, 3][Math.floor(t * 9) % 6] || undefined : undefined);
const bez = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, u: number) => a.clone().lerp(b, u).lerp(b.clone().lerp(c, u), u);
const arc = (a: THREE.Vector3, b: THREE.Vector3, u: number, h: number) => a.clone().lerp(b, u).add(V(0, h * 4 * u * (1 - u), 0));
/** the stomach with the lights down: evening at the gum's place, his lamp on */
const cosy = (k: number): Look => ({ ...STOM_L, hemi: lerp(STOM_L.hemi, 0.68, k), key: lerp(STOM_L.key, 0.65, k), keyColor: k > 0.5 ? '#ffd8c8' : STOM_L.keyColor });
/** the housekeeper's walk through the stomach, pushing everything before her broom */
const HK0 = -3.3;
const hkX = (t: number) => lerp(HK0, 2.35, easeInOutSine(remap(t, W.powerful - 0.1, W.left + 0.1)));
const LV = (t: number) => lerp(0.35, 0.12, smoothstep(W.every, W.empty + 0.3, t));

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const mv = (o: THREE.Vector3, t: number, a: number, b: number, p0: number[], p1: number[], e = easeInOutSine) => o.clone().add(move(t, a, b, V(p0[0], p0[1], p0[2]), V(p1[0], p1[1], p1[2]), e));
  const S: Shot[] = [
    // ------------------------------------------------ the hook: a gumball drops into Otto's mouth
    {
      id: 'hook: the gumball (short)', a: 0, b: W.gum0 + 0.06, look: SHOP_L, hand: 0.9,
      cam: (t) => ({ pos: mv(SHOP, t, 0, 0.85, [0.75, 1.75, 4.6], [0.35, 1.6, 2.75], easeOutCubic), tgt: P(SHOP, 0.0, 1.55, 0.35), fov: 46 }),
      act: (t, f) => {
        const u = remap(t, 0.1, W.gum0 + 0.02);
        f.world.shop({ t, ball: bez(P(SHOP, 0.55, 2.5, 0.6), P(SHOP, 1.0, 1.35, 0.75), P(SHOP, 0.02, 1.36, 0.5), u), near: P(SHOP, -1.15, 0.0, 1.5) });
        f.put('otto', P(SHOP, 0, 0, 0.35), { face: 'laugh', arms: 'up', look: 0.2, tilt: -0.1, emanata: 0.6 }, false);
        f.world.cat({ pos: P(SHOP, -0.8, 1.14, -1.25), mood: 'sit', size: 0.62 });
      },
    },
    // ------------------------------------------------ the gum in the stomach, not bothered at all
    {
      id: 'stomach: never digested', a: W.gum0 + 0.06, b: W.see - L, look: STOM_L, hand: 0.5,
      cam: (t) => ({ pos: mv(STOM, t, 0.97, W.see, [1.5, 2.3, 7.4], [0.5, 1.75, 5.2]), tgt: P(STOM, 0.05, 1.3, 0), fov: 48 }),
      act: (t, f) => {
        f.world.stomach({ t, duck: P(STOM, -1.25, 0.42, -0.6) });
        f.world.gum({ pos: P(STOM, 0.1, 0.92 + 0.05 * Math.sin(t * 2.2), 0.2), size: 1.45, face: t > W.never ? 'smug' : 'calm', arms: 'behind', rz: 0.12 * Math.sin(t * 1.5), t });
      },
    },
    // ------------------------------------------------ Otto gulps; Mabel says: seven years
    {
      id: 'shop: the gulp and the warning', a: W.see - L, b: W.so0 - L, look: SHOP_L, hand: 0.7,
      cam: keyPath([
        K(W.see - L, P(SHOP, 1.3, 1.75, 5.2), P(SHOP, 0.42, 1.6, 0), 48),
        K(W.gumball, P(SHOP, 0.7, 1.7, 4.3), P(SHOP, 0.25, 1.55, 0), 48),
        K(W.mabel + 0.1, P(SHOP, -0.3, 1.65, 5.0), P(SHOP, -0.42, 1.62, 0.1), 48),
        K(W.so0 - L, P(SHOP, -0.7, 1.6, 4.7), P(SHOP, -0.45, 1.68, 0.1), 48),
      ]),
      act: (t, f) => {
        const g = t > W.gulped, z = 0.15, sw = Math.sin(Math.PI * remap(t, W.gulped, W.gulped + 0.3));
        const u = remap(t, W.see + 0.15, W.gulped - 0.05);
        const roll = remap(t, W.mabel - 0.3, W.seven0);
        f.world.shop({ t, turn: 4 * smoothstep(W.see - 0.3, W.see + 0.15, t), ball: u < 1 ? arc(P(MACHINE, -0.05, 0.95, 0.45), P(SHOP, 0.14, 1.38, z + 0.12), u, 0.35) : arc(P(SHOP, -0.75, 1.22, -1.15), P(SHOP, -0.5, 0.08, 0.6), roll, 0.12), near: P(SHOP, 1.55, 0.0, 1.9) });
        f.put('otto', P(SHOP, 0.14, 0, z), { face: !g ? 'laugh' : t < W.gumball + 0.2 ? 'blow' : t < W.inside ? 'neutral' : 'shock', arms: t < W.gulped ? 'up' : t < W.inside ? 'belly' : 'flail', armsFrom: 'belly', armsK: smoothstep(W.inside - 0.1, W.inside + 0.25, t), phase: t * 0.7, squash: 1 - 0.09 * sw, look: t > W.mabel ? -0.7 : 0.3, emanata: t > W.inside ? 0.8 : 0 }, false);
        f.put('mabel', P(SHOP, -1.12, 0, 0.3), { face: t < W.says ? 'neutral' : 'determined', arms: t > W.says ? 'wiggle' : 'hips', armsFrom: 'hips', armsK: smoothstep(W.says - 0.1, W.says + 0.2, t), phase: t * 0.6, look: 0.7, talk: talk(t, t > W.says) }, false);
        f.world.cat({ pos: P(SHOP, -0.47, 1.14, -1.2), mood: t < W.mabel ? 'bat' : 'sit', size: 0.6, rz: 0.05 * Math.sin(t * 9) });
        f.world.label({ text: '7 YEARS?', pos: P(SHOP, -0.45, 2.75, 0.4), k: LBL(t, W.seven0), size: 0.24 });
      },
    },
    // ------------------------------------------------ he bursts out into the rain, jumps, and hangs from the lamp post
    {
      id: 'street: he panics', a: W.so0 - L, b: W.he2 - L, look: STREET_L, hand: 0.9,
      cam: keyPath([
        K(W.so0 - L, P(STREET, 0.7, 1.25, 6.6), P(STREET, 0.2, 2.1, -1.5), 54),
        K(W.jumps - 0.1, P(STREET, 0.45, 1.0, 6.3), P(STREET, 0.05, 2.0, 0), 54),
        K(W.he1 - 0.05, P(STREET, 0.3, 1.1, 6.2), P(STREET, 0.0, 2.05, 0), 54),
        K(W.hangs + 0.25, P(STREET, -0.2, 2.2, 5.6), P(STREET, -0.5, 2.2, 0.2), 52),
        K(W.he2 - L, P(STREET, -0.35, 2.25, 5.2), P(STREET, -0.5, 2.2, 0.2), 52),
      ]),
      act: (t, f) => {
        f.world.street({ t, rain: true });
        const run = remap(t, W.so0 - 0.2, W.jumps - 0.1), hop = (w: number, d: number, h: number) => { const u = remap(t, w, w + d); return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0; };
        const fly = easeInOutSine(remap(t, W.he1 - 0.12, W.hangs + 0.08));
        const ground = P(STREET, lerp(1.3, 0.1, run), 0.09 * Math.abs(Math.sin(t * 11)) * (run < 1 ? 1 : 0) + hop(W.jumps - 0.1, 0.42, 0.62) + hop(W.up0 + 0.12, 0.42, 0.7), lerp(-2.4, 0.6, run));
        if (fly <= 0) f.put('otto', ground, { face: 'shock', arms: 'flail', phase: t * 0.8, walk: run < 1 ? t * 2.6 : undefined, emanata: 0.8, look: 0.1 }, false);
        else {
          const hang = P(LAMP, 0, ARM_Y + 0.02, 0.1), k = fly, piv = lerp(0.9, 0, k), sway = k >= 1 ? 0.13 * Math.sin((t - W.hangs) * 4) : 0;
          f.put('otto', ground.clone().add(V(0, 0.9, 0)).lerp(hang, k).add(V(0, 1.0 * Math.sin(Math.PI * k), 0)), { face: k < 1 ? 'shock' : 'worried', arms: 'flail', phase: t * 0.35, look: 0, emanata: 0.4 }, false, { roll: Math.PI * k + sway, pivot: piv, blob: false });
        }
        const cu = remap(t, W.so0, W.jumps + 0.3);
        f.world.cat({ pos: P(STREET, lerp(2.0, 1.0, cu), 0, 0.35), mood: cu < 1 ? (Math.floor(t * 8) % 2 ? 'walkA' : 'walkB') : 'stuck', size: 0.72, flip: cu < 1, rz: cu < 1 ? 0 : 0.06 * Math.sin(t * 16) });
      },
    },
    // ------------------------------------------------ he even starts a calendar
    {
      id: 'room: the calendar', a: W.he2 - L, b: W.but0 - L, look: ROOM_L, hand: 0.7,
      cam: (t) => ({ pos: mv(ROOM, t, W.he2, W.but0, [1.1, 1.7, 3.2], [0.9, 2.1, 5.2]), tgt: mv(ROOM, t, W.he2, W.but0, [-0.35, 2.1, -2], [-0.2, 2.5, -2]), fov: 52 }),
      act: (t, f) => {
        f.world.room({ t, made: lerp(1, 7, remap(t, W.starts, W.calendar + 0.25)), cross: LBL(t, W.starts - 0.1), near: false });
        f.put('otto', P(ROOM, -0.95, 0, -1.4), { face: 'determined', arms: 'raise', look: -0.2, lean: 0.03 * Math.sin(t * 12) }, true);
        f.world.cat({ pos: P(ROOM, 0.6, 0, -0.9), mood: 'tail', size: 0.8, rz: 0.05 * Math.sin(t * 7) });
      },
    },
    // ------------------------------------------------ the chart of him: the gum goes down
    {
      id: 'chart: down the hatch', a: W.but0 - L, b: W.your0 - L, look: CHART_L, hand: 0.4,
      cam: keyPath([
        K(W.but0 - L, P(CHART, 1.3, 2.6, 11.2), P(CHART, 0.1, 4.0, 0), 50),
        K(W.happens - 0.3, P(CHART, 0.6, 4.4, 7.6), P(CHART, 0.0, 5.3, 0), 48),
        K(W.your0 - L, P(CHART, 0.3, 4.5, 4.6), P(CHART, 0.12, 4.6, 0), 46),
      ]),
      act: (t, f) => {
        const u = lerp(0.0, 0.17, easeInOutSine(remap(t, W.but0 + 0.35, W.your0 - 0.05)));
        f.world.chart({ t, u });
        f.world.gum({ pos: chartAt(u, 0.34), size: 0.5, face: 'happy', arms: 'up', shell: 1, t });
        f.put('mabel', P(CHART, -1.55, 1.0, 1.5), { face: 'determined', arms: 'point', look: 0.6, talk: talk(t) }, false);
      },
    },
    // ------------------------------------------------ the acid attack
    {
      id: 'stomach: acid', a: W.your0 - L, b: W.eat - 0.03, look: STOM_L, hand: 0.6,
      cam: (t) => ({ pos: mv(STOM, t, W.your0, W.eat, [-1.4, 2.1, 7.2], [-0.4, 1.9, 5.6]), tgt: P(STOM, 0.0, 1.3, 0), fov: 50 }),
      act: (t, f) => {
        const drop = remap(t, W.your0 - 0.2, W.your0 + 0.25), y = lerp(4.6, 0.85, drop * drop) + 0.05 * Math.sin(t * 3) + 0.18 * Math.sin(Math.PI * remap(t, W.your0 + 0.25, W.your0 + 0.6));
        const j = smoothstep(W.attacks - 0.35, W.attacks + 0.2, t);
        f.world.stomach({ t, jets: j, target: P(STOM, 0, 1.15, 0.2) });
        f.world.gum({ pos: P(STOM, 0, y, 0.2), size: 1.3, face: t < W.attacks ? 'happy' : 'shock', arms: t < W.attacks ? 'up' : 'wave', shell: 1, t, squash: 1 - 0.18 * Math.sin(Math.PI * remap(t, W.your0 + 0.22, W.your0 + 0.5)), rz: 0.1 * Math.sin(t * 4) });
        f.world.label({ text: 'ACID', pos: P(STOM, 0.0, 3.25, 0.6), k: LBL(t, W.acid0), size: 0.3 });
      },
    },
    // ------------------------------------------------ it eats into steel
    {
      id: 'stomach: steel (short)', a: W.eat - 0.03, b: W.it0 - 0.22, look: STOM_L, hand: 0.6,
      cam: (t) => ({ pos: mv(STOM, t, W.eat, W.it0, [0.5, 1.75, 5.6], [0.2, 1.6, 4.9]), tgt: P(STOM, 0, 1.25, 0.5), fov: 46 }),
      act: (t, f) => {
        f.world.stomach({ t, jets: 0.7, target: P(STOM, 0.2, 1.2, 0.4), spanner: { pos: P(STOM, 0, 1.15 + 0.04 * Math.sin(t * 5), 0.7), k: remap(t, W.eat - 0.05, W.steel + 0.25), rz: 0.42 } });
      },
    },
    // ------------------------------------------------ off come the sugar and the flavour; what's left is rubber
    {
      id: 'stomach: what is left', a: W.it0 - 0.22, b: W.so1 - L, look: STOM_L, hand: 0.6,
      cam: keyPath([
        K(W.it0 - 0.22, P(STOM, 0.9, 1.75, 4.9), P(STOM, 0.05, 1.22, 0), 50),
        K(W.flavor + 0.3, P(STOM, 0.5, 1.8, 5.1), P(STOM, 0.0, 1.22, 0), 50),
        K(W.basically, P(STOM, -0.6, 1.6, 5.2), P(STOM, 0.05, 1.22, 0), 50),
        K(W.so1 - L, P(STOM, -0.9, 1.75, 6.0), P(STOM, 0.0, 1.4, 0), 50),
      ]),
      act: (t, f) => {
        const r = t > W.but1 - 0.1, um = smoothstep(W.rubber + 0.35, W.acid1, t), b = 0.05 * Math.sin(t * 2.4), boing = r ? 0.12 * Math.sin((t - W.rubber) * 16) * Math.exp(-Math.max(0, t - W.rubber) * 3) * (t > W.rubber ? 1 : 0) : 0;
        f.world.stomach({ t, jets: r ? um : 0.6 * (1 - smoothstep(W.flavor, W.but1, t)), target: P(STOM, 0, r ? 2.35 : 1.15, 0.2), duckLeft: true, duck: r ? P(STOM, lerp(0.1, -0.78, smoothstep(W.but1 + 0.1, W.basically + 0.2, t)), 0.56, -1.0) : null, umbrella: um > 0.02 ? P(STOM, 0.8, lerp(4.4, 1.42, um), 0.25) : null });
        f.world.gum({ pos: P(STOM, 0, 0.9 + b, 0.2), size: 1.35, face: !r ? (t < W.sugar ? 'shock' : 'calm') : t > W.cant ? 'smug' : 'calm', arms: um > 0.5 ? 'up' : 'down', shell: t < W.flavor ? 1 - remap(t, W.strips - 0.05, W.sugar + 0.1) : 0, sugar: remap(t, W.sugar - 0.15, W.flavor + 0.5), t, squash: 1 + boing, rz: 0.06 * Math.sin(t * 2) });
        const off = 1 - smoothstep(W.but1 - 0.25, W.but1 - 0.05, t);
        if (!r) { f.world.label({ text: 'SUGAR', pos: P(STOM, -0.35, 2.88, 0.6), k: LBL(t, W.sugar) * off, size: 0.23, strike: remap(t, W.sugar + 0.25, W.sugar + 0.45) }); f.world.label({ text: 'FLAVOR', pos: P(STOM, 0.36, 2.5, 0.6), k: LBL(t, W.flavor) * off, size: 0.23, strike: remap(t, W.flavor + 0.25, W.flavor + 0.45) }, 1); }
        else f.world.label({ text: 'BASICALLY RUBBER', pos: P(STOM, 0.0, 3.05, 0.6), k: LBL(t, W.rubber), size: 0.165 });
      },
    },
    // ------------------------------------------------ it has moved in; the housekeeper; the wave (one take)
    {
      id: 'stomach: the housekeeper', a: W.so1 - L, b: W.so2 - L, look: STOM_L, lookFn: (t) => cosy(smoothstep(W.so1 - L, W.stuck, t) * (1 - smoothstep(W.powerful - 0.2, W.wave + 0.2, t))), hand: 0.6,
      cam: keyPath([
        K(W.so1 - L, P(STOM, -0.9, 1.75, 6.0), P(STOM, 0.0, 1.4, 0), 50),
        K(W.stuck, P(STOM, 0.1, 1.8, 5.6), P(STOM, -0.05, 1.55, -0.4), 50),
        K(W.then - 0.15, P(STOM, 0.4, 1.8, 5.0), P(STOM, -0.1, 1.5, -0.4), 50),
        K(W.housekeeper + 0.1, P(STOM, HK0 + 0.75, 1.0, 4.1), P(STOM, HK0 + 0.25, 1.65, 0), 50),
        K(W.every - 0.1, P(STOM, HK0 + 0.65, 1.0, 3.9), P(STOM, HK0 + 0.25, 1.65, 0), 50),
        K(W.hours, P(STOM, -0.7, 2.6, 7.6), P(STOM, -0.5, 2.45, -1), 54),
        K(W.powerful, P(STOM, -0.9, 2.3, 7.8), P(STOM, -0.9, 2.1, -0.5), 54),
        K(W.sweeps, P(STOM, 0.9, 1.9, 7.0), P(STOM, 1.2, 1.5, -0.3), 54),
        K(W.so2 - L, P(STOM, 1.9, 1.8, 6.4), P(STOM, 2.95, 1.6, -1.4), 52),
      ]),
      act: (t, f) => {
        const lv = LV(t), x = hkX(t), go = t > W.powerful - 0.1, bx = x + 0.95, out = easeInOutSine(remap(t, W.sweeps + 0.25, W.left + 0.15));
        const nx = Math.max(0, bx + 1.35), seat = P(STOM, nx - 0.1, lv + 0.95, 0.1), gone = go && bx > -0.4;
        const r = smoothstep(W.so1 - L, W.so1 + 0.4, t); // his furniture comes up through the acid under him
        const nk = 1 - smoothstep(W.sweeps - 0.15, W.sweeps + 0.35, t);
        const nest = P(STOM, nx, lv + 0.05 + 0.03 * Math.sin(t * 2) - 2.6 * (1 - r), -0.35).lerp(P(EXIT, 0, 0, 0.2), 1 - nk);
        f.world.stomach({ t, level: lv, nest, nestK: nk, pict: smoothstep(W.so1 + 0.35, W.so1 + 0.8, t), umbrella: r < 1 ? P(STOM, 0.8, 1.42 + 3.4 * r, 0.25) : null, duckLeft: true, duck: P(STOM, -0.78 - 2.5 * r, 0.56 - 0.9 * r, -1.0), clockIn: smoothstep(W.every - 0.1, W.every + 0.4, t), clock: t > W.every - 0.1 && t < W.powerful + 0.6 ? 9 + 5 * smoothstep(W.every, W.powerful, t) * 1.2 : null, waveX: go ? x - 1.7 : null, sweep: go ? bx : null, broom: t > W.then - 0.3 ? { pos: P(STOM, x + (go ? 0.95 : 0.62) + 0.09 * Math.sin(t * 9) * (go ? 1 : 0), lv + 0.3, 0.35), rz: go ? 0.75 : -0.05 } : null });
        const g0 = gone ? P(STOM, bx + 0.5, lv + 0.65 + 0.12 * Math.abs(Math.sin(t * 9)), 0.35) : P(STOM, 0, 0.9 + 0.05 * Math.sin(t * 2.4), 0.2).lerp(seat, r).add(V(0, 0.35 * Math.sin(Math.PI * r), 0));
        const gp = out > 0 ? g0.lerp(P(EXIT, -0.1, 0.05, 0.25), out) : g0;
        f.world.gum({ pos: gp, size: lerp(1.35, 0.95, r) * (1 - 0.6 * smoothstep(0.75, 1, out)), face: t < W.then ? (t < W.stuck ? 'smug' : 'sleep') : go ? 'shock' : t > W.housekeeper + 0.3 ? 'shock' : 'calm', arms: go ? 'wave' : 'behind', t, rz: gone ? -3 * (bx + 0.4) : 0.05 * Math.sin(t * 1.6) });
        if (t > W.then - 0.4) f.put('maid', P(STOM, x, lv - 0.02 + (go ? 0.06 * Math.abs(Math.sin(t * 9)) : 0), 0.1), { face: go ? 'angry' : 'determined', arms: 'lever', phase: go ? 0.5 + 0.12 * Math.sin(t * 9) : 0.45, walk: go ? t * 1.6 : undefined, look: 0.6, turn: 0.3, lean: go ? 0.14 : 0, emanata: go ? 0.5 : 0 }, false);
        f.world.label({ text: 'HOUSEKEEPER', pos: P(STOM, HK0 + 0.36, 2.7, 0.3), k: LBL(t, W.housekeeper) * (1 - smoothstep(W.every - 0.1, W.every + 0.1, t)), size: 0.165 });
      },
    },
    // ------------------------------------------------ the ride
    {
      id: 'tube: the ride', a: W.so2 - L, b: W.through1 - L, look: TUBE_L, hand: 0.8,
      cam: (t) => { const d = 48 + 5.5 * (t - W.so2); return { pos: tubePath(d + lerp(3.4, 2.9, remap(t, W.so2, W.through1))).add(V(0.35, 0.15, 0)), tgt: tubePath(d).add(V(0, -0.12, 0)), fov: 62, roll: 0.06 * Math.sin(t * 2.5) }; },
      act: (t, f) => {
        const d = 48 + 5.5 * (t - W.so2);
        f.world.tube({ t, d, on: true });
        f.world.gum({ pos: tubePath(d).add(V(0.1 * Math.sin(t * 3), -0.4 + 0.12 * Math.abs(Math.sin(t * 6)), 0)), size: 1.05, face: 'happy', arms: 'up', t, rz: 0.3 * Math.sin(t * 5) });
      },
    },
    // ------------------------------------------------ six metres, beside a giraffe
    {
      id: 'zoo: six metres', a: W.through1 - L, b: W.and5 - L, look: ZOO_L, hand: 0.5,
      cam: (t) => ({ pos: mv(ZOO, t, W.through1, W.and5, [0.9, 1.5, 9.8], [0.2, 2.0, 11.2]), tgt: mv(ZOO, t, W.through1, W.and5, [-0.15, 2.1, -1], [-0.1, 2.42, -1]), fov: 50 }),
      act: (t, f) => {
        f.world.zoo({ t, k: easeOutCubic(remap(t, W.through1, W.meters + 0.1)) });
        f.put('otto', P(ZOO, 0.55, 0, 1.2), { face: t > W.six0 ? 'shock' : 'neutral', arms: t > W.six0 ? 'up' : 'hips', armsFrom: 'hips', armsK: smoothstep(W.six0 - 0.1, W.six0 + 0.25, t), look: -0.5, tilt: -0.12 }, true);
        f.put('mabel', P(ZOO, -0.35, 0, 1.0), { face: 'smug', arms: 'raise', look: -0.3 }, true);
        f.world.cat({ pos: P(ZOO, -1.35, 0, 1.7), mood: 'chew', size: 0.85, rz: 0.03 * Math.sin(t * 14) });
        f.world.label({ text: '6 METERS', pos: P(ZOO, 0.35, 6.2, 0.2), k: LBL(t, W.six0), size: 0.4 });
      },
    },
    // ------------------------------------------------ a few days later
    {
      id: 'tube: days go by (short)', a: W.and5 - L, b: W.its1 - 0.05, look: TUBE_L, hand: 0.8,
      cam: (t) => { const d = lerp(24, 40.5, remap(t, W.and5 - L, W.its1)); return { pos: tubePath(d).add(V(0, 0.3, 0)), tgt: tubePath(d + 4).add(V(0, -0.3, 0)), fov: 64 }; },
      act: (t, f) => {
        const d = lerp(24, 40.5, remap(t, W.and5 - L, W.its1)) + 3.1;
        f.world.tube({ t, d, on: true, signs: true });
        f.world.gum({ pos: tubePath(d).add(V(0, -0.58 + 0.1 * Math.abs(Math.sin(t * 9)), 0)), size: 0.85, face: 'happy', arms: 'up', t, rz: 0.4 * Math.sin(t * 9) });
      },
    },
    // ------------------------------------------------ it's out. Still gum.
    {
      id: 'bathroom: it is out (short)', a: W.its1 - 0.05, b: W.still0 - 0.06, look: BATH_L, hand: 0.8,
      cam: (t) => ({ pos: mv(BATH, t, W.its1, W.still0, [-0.5, 1.6, 4.0], [-0.8, 1.6, 3.7]), tgt: P(BATH, -1.1, 1.58, -1.4), fov: 50 }),
      act: (t, f) => {
        f.world.bath({ t, open: smoothstep(W.its1 - 0.1, W.out1 + 0.05, t) });
        const u = smoothstep(W.its1, W.out1 + 0.15, t);
        f.put('otto', P(BATH, -1.5, 0.35 * Math.sin(Math.PI * remap(t, W.out1, W.out1 + 0.4)), lerp(-2.0, -0.9, u)), { face: 'laugh', arms: 'up', emanata: 0.8 }, false);
        f.world.cat({ pos: P(BATH, -0.62, 0, -0.2), mood: 'peg', size: 0.72, rz: 0.04 * Math.sin(t * 6) });
      },
    },
    {
      id: 'bathroom: still gum (short)', a: W.still0 - 0.06, b: W.and6 - L, look: BATH_L, hand: 0.7,
      cam: (t) => ({ pos: mv(BATH, t, W.still0, W.and6, [1.0, 2.15, 2.6], [0.8, 2.0, 2.2]), tgt: P(BOWL, 0.0, 0.3, 0), fov: 46 }),
      act: (t, f) => {
        const u = remap(t, W.still0 - 0.1, W.still0 + 0.25);
        f.world.bath({ t, open: 1, splash: t - W.still0 + 0.05 });
        f.world.gum({ pos: P(BOWL, 0, lerp(-0.45, 0.36, easeOutCubic(u)) + 0.02 * Math.sin(t * 6), 0.05), size: 0.68, face: 'smug', arms: 'wave', t });
        f.world.label({ text: 'STILL GUM', pos: P(BOWL, 0.03, 1.22, 0.3), k: LBL(t, W.still0 + 0.12), size: 0.15 });
      },
    },
    // ------------------------------------------------ the laboratory: the old lump, and where it was found
    {
      id: 'lab: the lump and the map', a: W.and6 - L, b: W.that2 - L, look: LAB_L, hand: 0.6,
      cam: keyPath([
        K(W.and6 - L, P(LUMP, -0.6, 0.55, 5.3), P(LUMP, -0.4, 0.2, 0), 48),
        K(W.longer, P(LUMP, -0.3, 0.4, 4.3), P(LUMP, -0.3, 0.12, 0), 48),
        K(W.denmark - 0.05, P(MAP, 0.55, -0.4, 6.4), P(MAP, 0.22, -0.4, 0), 48),
        K(W.denmark + 0.55, P(MAP, 0.55, -0.35, 6.2), P(MAP, 0.18, -0.36, 0), 48),
        K(lerp(W.denmark + 0.55, W.lump + 0.05, 0.6), P(LUMP, -0.5, 0.95, 5.6), P(LUMP, -0.55, 1.0, 0), 48),
        K(W.lump + 0.05, P(LUMP, -0.3, 0.45, 5.0), P(LUMP, -0.42, 0.25, 0), 48),
        K(W.that2 - L, P(LUMP, -0.1, 0.4, 4.4), P(LUMP, -0.38, 0.25, 0), 48),
      ]),
      act: (t, f) => {
        const d = t > W.denmark + 0.5, lift = smoothstep(W.lump - 0.5, W.lump, t);
        f.world.lab({ t, map: smoothstep(W.in1 - 0.35, W.in1 + 0.05, t) * (1 - smoothstep(W.lump - 0.45, W.lump - 0.1, t)), pin: remap(t, W.denmark - 0.05, W.denmark + 0.2) ** 2, lift: d ? 0.55 * lift : 0 });
        f.put('doc', P(LAB, -0.42 - 0.2 * smoothstep(W.in1 - 0.35, W.in1 + 0.05, t) * (1 - smoothstep(W.lump - 0.5, W.lump, t)), 0, 0.0), { face: d ? 'shock' : 'smug', arms: d ? 'point' : 'hips', armsFrom: 'hips', armsK: smoothstep(W.lump - 0.4, W.lump, t), look: 0.7, talk: talk(t, t > W.denmark) }, false);
        f.world.cat({ pos: P(LAB, 1.12, 1.16, -0.2), mood: 'chew', size: 0.5, bubble: 0.22 + 0.12 * Math.sin(t * 2), rz: 0.02 * Math.sin(t * 13) });
        f.world.label({ text: 'BIRCH TAR', pos: P(LUMP, -0.12, 1.45, 0.3), k: LBL(t, W.birch), size: 0.17 });
      },
    },
    // ------------------------------------------------ almost six thousand years ago
    {
      id: 'stone age: she chews', a: W.that2 - L, b: W.and7 - L, look: STONE_L, hand: 0.6,
      cam: (t) => ({ pos: mv(STONE, t, W.that2, W.and7, [-1.5, 1.5, 7.0], [-0.3, 1.5, 5.4]), tgt: mv(STONE, t, W.that2, W.and7, [0.1, 2.1, -0.5], [0.1, 1.95, -0.3]), fov: 52 }),
      act: (t, f) => {
        f.world.stone({ t, near: P(STONE, -1.75, 0, 2.3) });
        const c = Math.floor(t * 5.5) % 3;
        f.put('lola', P(STONE, -0.25, 0, 0.25), { face: 'smug', arms: 'belly', talk: [1, 2, 1][c], look: 0.5, tilt: 0.06 * Math.sin(t * 11), bob: 3 * Math.sin(t * 17), breath: t }, false);
        f.world.cat({ pos: P(STONE, -0.86, 0, 0.75), mood: 'wild', size: 0.72, rz: 0.04 * Math.sin(t * 5) });
        f.world.label({ text: 'ALMOST 6,000 YEARS', pos: P(STONE, 0.05, 3.55, 0.3), k: LBL(t, W.six1), size: 0.165 });
        void FIRE;
      },
    },
    // ------------------------------------------------ her DNA
    {
      id: 'lab: her DNA', a: W.and7 - L, b: W.just - L, look: LAB_L, hand: 0.6,
      cam: (t) => ({ pos: mv(LUMP, t, W.and7, W.just, [0.7, 0.35, 4.4], [0.1, 0.75, 5.3]), tgt: mv(LUMP, t, W.and7, W.just, [-0.3, 0.45, 0], [-0.3, 1.1, 0]), fov: 50 }),
      act: (t, f) => {
        const k = remap(t, W.and7 + 0.05, W.dna + 0.1);
        f.world.lab({ t, lift: 0.0, dna: Math.max(0.001, k), face: LBL(t, W.her + 0.05, 0.1, 0.2) });
        f.put('doc', P(LAB, -0.38, 0, 0.0), { face: 'shock', arms: 'up', look: 0.7, emanata: 0.7 }, false);
        f.world.cat({ pos: P(LAB, 1.18, 1.16, -0.25), mood: 'shock', size: 0.5 });
      },
    },
    // ------------------------------------------------ don't make it a habit; a few kids did
    {
      id: 'shop: not a habit, and the kid', a: W.just - L, b: W.until - L, look: SHOP_L, hand: 0.7,
      cam: keyPath([
        K(W.just - L, P(SHOP, 0.9, 1.65, 5.0), P(SHOP, 0.15, 1.6, 0), 48),
        K(W.a1 - 0.12, P(SHOP, 0.6, 1.65, 4.6), P(SHOP, 0.1, 1.6, 0), 48),
        K(W.kids - 0.05, P(SHOP, -0.35, 1.95, 2.3), P(SHOP, -0.66, 1.55, -1), 48),
        K(W.until - L, P(SHOP, -0.75, 1.9, 1.75), P(SHOP, -0.66, 1.5, -1), 48),
      ]),
      act: (t, f) => {
        const kid = t > W.a1 - 0.1, n = (t - W.swallowed + 0.6) / 0.28, u = ((n % 1) + 1) % 1, k = t > W.kids - 0.1;
        f.world.shop({ t, pile: 26 - Math.max(0, Math.floor(n)) * 2, ball: k ? arc(P(SHOP, -0.1, 1.45, -1.05), P(SHOP, -0.88, 1.5, -0.62), u, 0.3) : null, near: kid ? null : P(SHOP, -1.55, 0.0, 1.7) });
        const aside = easeInOutSine(remap(t, W.a1 - 0.3, W.kids - 0.12));
        if (t < W.kids) {
          f.put('otto', P(SHOP, 0.42 + 1.1 * aside, 0, 0.2), { face: t < W.dont ? 'smirk' : 'worried', arms: t < W.dont + 0.1 ? 'lever' : 'shrug', phase: 0.4, armsFrom: 'lever', armsK: smoothstep(W.dont, W.dont + 0.25, t), look: t < W.dont ? 0.8 : -0.6 }, false);
          f.put('mabel', P(SHOP, -0.5 - 1.5 * aside, 0, 0.45), { face: 'determined', arms: 'wiggle', phase: t * 0.7, look: 0.7, talk: talk(t) }, false);
        }
        if (t > W.a1 - 0.2) f.put('kid', P(SHOP, -0.88, 0.62 * smoothstep(W.a1 - 0.2, W.a1 + 0.05, t), -0.72), { face: u > 0.8 || u < 0.15 ? 'blow' : 'laugh', arms: 'flail', phase: t * 0.9, look: 0.5, squash: 1 - 0.05 * Math.sin(Math.PI * u) }, false, { blob: false });
        f.world.cat({ pos: P(SHOP, -0.34, 1.14, -1.15), mood: 'chew', size: 0.6, bubble: 0.3 + 0.18 * remap(t, W.just, W.until) });
      },
    },
    // ------------------------------------------------ one big plug, and the doctors
    {
      id: 'clinic: the plug', a: W.until - L, b: W.so3 - L, look: CLINIC_L, hand: 0.7,
      cam: keyPath([
        K(W.until - L, P(CLINIC, 0.5, 2.6, 3.2), P(CLINIC, -0.08, 2.75, -2), 48),
        K(W.plug, P(CLINIC, 0.3, 2.6, 2.6), P(CLINIC, -0.08, 2.8, -2), 48),
        K(W.doctors + 0.05, P(CLINIC, -0.3, 1.75, 5.5), P(CLINIC, 0.32, 1.9, -0.4), 50),
        K(W.so3 - L, P(CLINIC, -0.2, 1.7, 5.8), P(CLINIC, 0.36, 1.8, -0.2), 50),
      ]),
      act: (t, f) => {
        const pull = t > W.and9 - 0.15, pop = remap(t, W.out2 - 0.08, W.out2 + 0.3), tug = Math.sin(t * 13), back = 0.32 * smoothstep(W.doctors, W.get, t);
        const hx = 0.42 + back + 0.04 * tug + 0.28 * pop;
        f.world.clinic({ t, clump: remap(t, W.until, W.plug), pull: pull ? P(CLINIC, hx - 0.28 - 0.58 * pop, 1.22 - 0.5 * pop, 0.32) : null, out: pop });
        if (pull) {
          f.put('doc', P(CLINIC, hx + 0.14, 0, 0.25), { face: pop > 0 ? 'shock' : 'determined', arms: 'lever', phase: 0.4, look: -0.7, lean: 0.2 + 0.05 * tug * (1 - pop) + 0.04 * pop, emanata: 0.5 }, true);
          f.put('mabel', P(CLINIC, hx + 0.84, 0, 0.0), { face: pop > 0 ? 'laugh' : 'angry', arms: 'lever', phase: 0.4, look: -0.7, lean: 0.22 + 0.05 * tug * (1 - pop) + 0.03 * pop }, true);
        }
        f.world.cat({ pos: P(CLINIC, -0.74, 0, 0.0), mood: 'chew', size: 0.8, bubble: 0.55 + 0.03 * Math.sin(t * 4) });
        f.world.label({ text: 'ONE BIG PLUG', pos: P(CLINIC, -0.08, 3.85, -1.2), k: LBL(t, W.plug) * (1 - smoothstep(W.and9, W.and9 + 0.15, t)), size: 0.15 });
      },
    },
    // ------------------------------------------------ so what happens? the street after the rain
    {
      id: 'street: after the rain', a: W.so3 - L, b: W.it1 - L, look: SUNNY_L, hand: 0.6,
      cam: (t) => ({ pos: mv(STREET, t, W.so3, W.it1, [6.2, 1.5, 2.9], [5.0, 1.5, 2.6]), tgt: P(STREET, 0.0, 1.9, 1.0), fov: 50 }),
      act: (t, f) => {
        f.world.street({ t, rain: false });
        f.put('otto', P(STREET, 0, 0, 1.6), { face: 'neutral', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.so3, W.so3 + 0.3, t), look: 0.5, tilt: 0.1 * Math.sin(t * 3) }, false);
        f.put('mabel', P(STREET, 0.1, 0, 0.3), { face: 'smug', arms: t > W.swallow1 - 0.2 ? 'up' : 'hips', armsFrom: 'hips', armsK: smoothstep(W.swallow1 - 0.2, W.swallow1 + 0.1, t), look: -0.5, talk: talk(t) }, true);
        f.world.cat({ pos: P(STREET, 1.0, 0, lerp(-0.4, 1.05, remap(t, W.so3 - 0.2, W.it1))), mood: Math.floor(t * 7) % 2 ? 'walkA' : 'walkB', size: 0.7, flip: true, bubble: 0.6 });
      },
    },
    // ------------------------------------------------ straight through
    {
      id: 'chart: straight through', a: W.it1 - L, b: W.about - L, look: CHART_L, hand: 0.4,
      cam: keyPath([
        K(W.it1 - L, P(CHART, 0.5, 4.6, 8.6), P(CHART, 0, 4.9, 0), 50),
        K(W.straight, P(CHART, 0.2, 3.6, 6.4), P(CHART, 0, 3.7, 0), 50),
        K(W.about - L, P(CHART, -0.2, 2.5, 6.0), P(CHART, 0, 2.5, 0), 50),
      ]),
      act: (t, f) => {
        const u = remap(t, W.it1 - 0.05, W.about - 0.12);
        f.world.chart({ t, u });
        f.world.gum({ pos: chartAt(u, 0.34), size: 0.55, face: 'happy', arms: 'up', t, rz: 0.4 * Math.sin(t * 12) });
      },
    },
    // ------------------------------------------------ about seven years early: down come the pages, up goes the cat
    {
      id: 'room: seven years early', a: W.about - L, b: W.end + 0.1, look: ROOM_L, hand: 0.6,
      cam: (t) => ({ pos: mv(ROOM, t, W.about, W.end, [0.6, 1.8, 4.9], [0.35, 1.85, 5.6]), tgt: mv(ROOM, t, W.about, W.end, [0.0, 1.9, -1], [0.05, 1.98, -1]), fov: 52 }),
      act: (t, f) => {
        f.world.room({ t, made: 7, cross: 1, fall: Math.max(0, t - W.about - 0.05), near: false });
        f.put('otto', P(ROOM, -0.78, 0.22 * Math.abs(Math.sin((t - W.about) * 5)) * (t < W.early + 0.2 ? 1 : 0), 0.0), { face: 'laugh', arms: 'up', emanata: 0.6, look: 0.2 }, false);
        f.put('mabel', P(ROOM, 0.2, 0, 0.1), { face: t < W.seven1 ? 'laugh' : 'smirk', arms: t < W.seven1 ? 'down' : 'shrug', armsFrom: 'down', armsK: smoothstep(W.seven1, W.seven1 + 0.3, t), look: -0.4, tilt: 0.05 }, true);
        const u = remap(t, W.about, W.end);
        f.world.cat({ pos: P(ROOM, 0.88 + 0.08 * Math.sin(t * 2.5), 0.75 + 1.1 * easeInOutSine(u), 0.45), mood: 'float', size: 0.7, bubble: 1.25, rz: 0.12 * Math.sin(t * 2.2) });
        f.world.label({ text: '7 YEARS EARLY', pos: P(ROOM, 0.0, 3.35, 0.2), k: LBL(t, W.seven1 + 0.1), size: 0.185 });
      },
    },
  ];
  S.forEach((s, i) => {
    if (s.b <= s.a || (i > 0 && Math.abs(S[i - 1].b - s.a) > 1e-6)) throw new Error(`gum: shot "${s.id}" starts at ${s.a.toFixed(2)}, ends at ${s.b.toFixed(2)}, after one ending at ${i > 0 ? S[i - 1].b.toFixed(2) : '-'}`);
  });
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
type Who = 'otto' | 'mabel' | 'maid' | 'lola' | 'doc' | 'kid';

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
      // the housekeeper of the stomach, a Stone Age woman (nobody real), a scientist who is also the doctor, a kid
      maid: new Actor({ body: '#8b78c8', shirt: '#ffffff', hat: 'beanie', hatColor: '#f5c84a', hair: '#6a4a7a', apron: '#fffaf0', blush: true, height: 1.72, belly: 0.4, seed: 33 }),
      lola: new Actor({ body: '#a8704a', shirt: '#f4e4cc', hat: 'none', hatColor: '#000000', hair: '#3a2620', hairStyle: 'curls', scarf: '#e8d4b4', blush: true, height: 1.66, seed: 44 }),
      doc: new Actor({ body: '#f4f6fa', shirt: '#8fc4e0', hat: 'none', hatColor: '#000000', hair: '#c9c4d2', glasses: true, height: 1.8, seed: 55 }),
      kid: new Actor({ body: '#6fb4e4', shirt: '#fbf3e4', hat: 'cap', hatColor: '#ef7a6a', hair: '#e8b050', blush: true, height: 1.12, seed: 66 }),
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

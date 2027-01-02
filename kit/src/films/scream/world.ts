// The screaming film's world: ten places far apart (places.ts), the marmot, the dog, the mountain's face, sound rings, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Dog, Mar, newDog, newFace, newMar, ringPic, Snowy, SpritePose, starPic, swarm, whiffPic } from './critters';
import { buildCake, buildFair, buildLine, buildRidge, buildRun, buildSearch, buildShop, buildSlope, buildStand, buildUnder, CAKE, camRef, FAIR, LINE, RIDGE, RUN, SEARCH, SHOP, SLOPE, STAND, UNDER } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; rz?: number }
export const SPEEDS = ['20 KM/H', '40 KM/H', '60 KM/H', '80 KM/H', '100 KM/H'];
const LABELS: [string, string][] = [['AAAAH!', PAL.coral], ['zzz', PAL.mint], ['TINY PUSH', PAL.mint], ['100 x TOO WEAK', PAL.butter], ['LOOK DOWN', PAL.butter], ['CRACK!', PAL.coral], ['THE VICTIM', PAL.butter], ['A FRIEND', PAL.butter], ['LIKE CONCRETE', PAL.butter], ['10 MIN', PAL.mint], ['30 MIN', PAL.coral], ['BEACON', PAL.mint], ['PROBE', PAL.mint], ['SHOVEL', PAL.mint], ['NOSE', PAL.butter], ['FOUND!', PAL.mint], ['HELLO!', PAL.butter], ['HELLO', PAL.mint], ['hello', PAL.lilac], ['crunch', PAL.cream], ...SPEEDS.map((s, i) => [s, i < 2 ? PAL.mint : i < 4 ? PAL.butter : PAL.coral] as [string, string])];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const slope = hold(buildSlope, SLOPE), fair = hold(buildFair, FAIR), cake = hold(buildCake, CAKE), ridge = hold(buildRidge, RIDGE), run = hold(buildRun, RUN), line = hold(buildLine, LINE), under = hold(buildUnder, UNDER), stand = hold(buildStand, STAND), shop = hold(buildShop, SHOP), search = hold(buildSearch, SEARCH);
  const mars = [newMar(root), newMar(root)], dogs = [newDog(root)], faces = [newFace(root)], sparks = swarm(root, 40, 0.2, 0.2, starPic), whiffs = swarm(root, 8, 0.6, 0.6, whiffPic, 0.15), rings = swarm(root, 10, 1, 1, ringPic, 0.35);
  const feather = pic(0.62, 0.62, 360, (c, W) => { c.scale(W / 300, W / 300); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = PAL.ink; c.lineWidth = 11; c.beginPath(); c.moveTo(36, 264); c.quadraticCurveTo(50, 90, 250, 36); c.quadraticCurveTo(258, 200, 78, 224); c.closePath(); c.fillStyle = '#f6f0e4'; c.fill(); c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(30, 272); c.quadraticCurveTo(120, 170, 222, 66); for (const [x, y] of [[110, 180], [150, 138], [186, 104]]) { c.moveTo(x, y); c.lineTo(x + 8, y - 44); c.moveTo(x, y); c.lineTo(x + 44, y - 4); } c.stroke(); }, root, 0, 0, 0, 0.15);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 640, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const rolls = new Map<THREE.Object3D, number>();
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); b.rotateZ(rolls.get(b) ?? 0); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    slope, fair, cake, ridge, run, line, under, stand, shop, search, dome, face, cam,
    mar: (o: SpritePose<Mar> & { mid?: boolean }, i = 0) => mars[i].set(o, cam),
    dog: (o: SpritePose<Dog> & { mid?: boolean }) => dogs[0].set(o, cam),
    /** the mountain's own face */
    snowy: (o: SpritePose<Snowy> & { mid?: boolean }) => faces[0].set({ mid: true, ...o }, cam),
    feather: (p: THREE.Vector3, rz: number) => { feather.visible = true; feather.position.copy(p); feather.rotation.set(0, 0, rz); },
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    whiff: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => whiffs.run(from, n, t, rate, cam, at),
    ring: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => rings.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`scream: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); rolls.set(s, o.rz ?? 0); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...mars, ...dogs, ...faces]) r.hide(); for (const s of [sparks, whiffs, rings]) s.hide(); feather.visible = false; for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [slope, fair, cake, ridge, run, line, under, stand, shop, search].map((b) => () => (b as (o: { t: number }) => void)({ t })); holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

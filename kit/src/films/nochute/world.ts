// The no-parachute film's world: eight places far apart (places.ts), the squirrel, the airman, the skydiver, stars, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Diver, newAirman, newDiver, newSquirrel, SpritePose, Squirrel, starPic, swarm } from './critters';
import { buildCabin, buildLake, buildNet, buildPark, buildScale, buildSky, buildTower, buildWoods, CABIN, camRef, LAKE, NET, PARK, SCALE, SKY, TOWER, WOODS } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['zzz', PAL.mint], ['FROM A PLANE', PAL.butter], ['SAME SPEED', PAL.coral], ['1944', PAL.butter], ['OW', PAL.coral], ['THIN AIR', PAL.mint], ['2016', PAL.mint], ['CONCRETE-ISH', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const sky = hold(buildSky, SKY), cabin = hold(buildCabin, CABIN), scale = hold(buildScale, SCALE), tower = hold(buildTower, TOWER), park = hold(buildPark, PARK), lake = hold(buildLake, LAKE), woods = hold(buildWoods, WOODS), net = hold(buildNet, NET);
  const squirrels = [newSquirrel(root)], airmen = [newAirman(root)], divers = [newDiver(root)], sparks = swarm(root, 40, 0.2, 0.2, starPic);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    sky, cabin, scale, tower, park, lake, woods, net, dome, face, cam,
    squirrel: (o: SpritePose<Squirrel> & { mid?: boolean }) => squirrels[0].set(o, cam),
    airman: (o: SpritePose<Diver> & { mid?: boolean }) => airmen[0].set(o, cam),
    diver: (o: SpritePose<Diver> & { mid?: boolean }) => divers[0].set(o, cam),
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`nochute: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...squirrels, ...airmen, ...divers]) r.hide(); sparks.hide(); for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [() => sky({ t }), () => cabin({ t }), () => scale({ t }), () => tower({ t }), () => park({ t }), () => lake({ t }), () => woods({ t }), () => net({ t })]; holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

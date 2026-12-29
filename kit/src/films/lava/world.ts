// The lava film's world: eleven places far apart (places.ts), the goat, the thing in the lava, the stone, the people of the
// volcano, steam, sparks, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Blob, Goat, flamePic, newBlob, newGoat, newSci, newStone, puffPic, Sci, SpritePose, starPic, Stone, swarm } from './critters';
import { buildCamp, buildCrater, buildDiner, buildField, buildLab, buildLiving, buildLookout, buildMap, buildOffice, buildPizza, buildRocks, CAMP, camRef, CRATER, DINER, FIELD, LAB, LIVING, LOOKOUT, MAP, OFFICE, PIZZA, ROCKS } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['1985', PAL.butter], ['x3', PAL.coral], ['ACID!', PAL.butter], ['OUCH', PAL.coral], ['1,200 C', PAL.coral], ['450 C', PAL.butter], ["PLEASE DON'T", PAL.coral], ['YUCK', PAL.butter], ['HE LIVED', PAL.mint], ['A HANDFUL', PAL.coral], ['NO LAKE', PAL.mint]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const crater = hold(buildCrater, CRATER), living = hold(buildLiving, LIVING), lookout = hold(buildLookout, LOOKOUT), lab = hold(buildLab, LAB), diner = hold(buildDiner, DINER), pizza = hold(buildPizza, PIZZA), camp = hold(buildCamp, CAMP), field = hold(buildField, FIELD), map = hold(buildMap, MAP), rocks = hold(buildRocks, ROCKS), office = hold(buildOffice, OFFICE);
  const goats = [newGoat(root)], blobs = [newBlob(root), newBlob(root)], stones = [newStone(root)], scis = [newSci(root, 0), newSci(root, 1)], sparks = swarm(root, 40, 0.2, 0.2, starPic), puffs = swarm(root, 30, 0.5, 0.5, puffPic), flames = swarm(root, 12, 0.3, 0.3, flamePic);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    crater, living, lookout, lab, diner, pizza, camp, field, map, rocks, office, dome, face, cam,
    goat: (o: SpritePose<Goat>) => goats[0].set(o, cam),
    blob: (i: number, o: SpritePose<Blob>) => blobs[i].set(o, cam),
    stone: (o: SpritePose<Stone>) => stones[0].set(o, cam),
    sci: (i: number, o: SpritePose<Sci>) => scis[i].set(o, cam),
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    puffs: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => puffs.run(from, n, t, rate, cam, at),
    flames: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => flames.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`lava: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...goats, ...blobs, ...stones, ...scis]) r.hide(); sparks.hide(); puffs.hide(); flames.hide(); for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [() => crater({ t }), () => living({ t }), () => lookout({ t }), () => lab({ t }), () => diner({ t }), () => pizza({ t }), () => camp({ t }), () => field({ t }), () => map({ t }), () => rocks({ t }), () => office({ t })]; holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

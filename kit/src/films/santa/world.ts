// The Santa film's world: nine places far apart (placesA.ts, placesB.ts), the sleigh, stars, a meteor, the cat, labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Cat, CatPose, Meteor, Sleigh, SleighPose, Star } from './critters';
import { buildGlobe, buildPlain, buildRuler, buildVillage, GLOBE, PLAIN, RULER, VILL } from './placesA';
import { BLOCK, buildBlock, buildHall, buildHeap, buildLiving, buildYard, HALL, HEAP, LIVING, YARD } from './placesB';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './placesA';
export * from './placesB';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['200 MILLION HOMES', PAL.butter], ['33 HOURS', PAL.butter], ['1,700 A SECOND', PAL.butter], ['+500 HOMES', PAL.mint], ['SANTA', '#f6a8a0'], ['1,000 KM/S', PAL.butter], ['70 KM/S', PAL.peach], ['SONIC BOOM', PAL.peach], ['13,000 YEARS', PAL.butter], ['10 MILLION ELVES', PAL.mint], ['20 HOMES EACH', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3; on: boolean }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c, on: true }); return b(h); };
  const village = hold(buildVillage, VILL), plain = hold(buildPlain, PLAIN), globe = hold(buildGlobe, GLOBE), ruler = hold(buildRuler, RULER), block = hold(buildBlock, BLOCK), living = hold(buildLiving, LIVING), heap = hold(buildHeap, HEAP), hall = hold(buildHall, HALL), yard = hold(buildYard, YARD);
  const cat = new Cat(root), sl = new Sleigh(root), met = new Meteor(root), stars = Array.from({ length: 14 }, (_, i) => new Star(root, '#fffbe8', ['#ffb060', '#8fd8ff', '#a8f0b8', '#f5a8d8'][i % 4]));
  const billboards: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.userData.billboard) billboards.push(o); });
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = new THREE.Vector3();
  const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const wp = new THREE.Vector3();
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion();
    for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); }
    dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  const W = {
    village, plain, globe, ruler, block, living, heap, hall, yard, dome, face, cam,
    cat: (o: CatPose) => cat.set(o, cam),
    sleigh: (o: SleighPose) => sl.set(o),
    /** a point of the sleigh in the world, for its riders */
    on: (o: SleighPose, x: number, y: number, z: number) => sl.at(o, x, y, z),
    meteor: (o: Parameters<Meteor['set']>[0]) => met.set(o, cam),
    star: (i: number, o: Parameters<Star['set']>[0]) => stars[i].set(o, cam),
    label: (o: Label, slot = 0) => {
      const s = labels[slot].get(o.text);
      if (!s) throw new Error(`santa: no label "${o.text}"`);
      const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k));
      s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z);
      const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1);
    },
    reset: (t: number) => {
      cat.hide(); sl.hide(); met.hide(); for (const s of stars) s.g.visible = false;
      for (const m of labels) for (const s of m.values()) s.visible = false;
      const rest = [() => village({ t, all: 1 }), () => plain({ t, k: 0 }), () => globe({ t, spin: 0 }), () => ruler({ t }), () => block({ t, wake: 0, boom: 0 }), () => living({ t }), () => heap({ t, year: 0, spin: 0 }), () => hall({ t }), () => yard({ t })];
      holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); });
    },
  };
  return W;
}
export type World = ReturnType<typeof buildWorld>;

// The carrots film's world: ten places far apart (placesA.ts, placesB.ts), the rabbit, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Rabbit, RabPose } from './critters';
import { BATH, buildBath, buildGarden, buildHallway, buildKitchen, buildMarket, buildSky, GARDEN, HALLW, KITCH, MARKET, SKYP } from './placesA';
import { BODY, buildBody, buildEye, buildLagoon, buildPlane, buildPress, EYE, LAG, PLANE, PRESS } from './placesB';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './placesA';
export * from './placesB';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['10 A DAY', PAL.peach], ['BETA-CAROTENE', PAL.peach], ['VITAMIN A', PAL.butter], ['BLOOD', '#f6a8a0'], ['SKIN', PAL.peach], ['GRAY', '#d4d0de'], ['PINK', PAL.rose], ['FULL', PAL.mint], ['1940', PAL.butter], ['RADAR', PAL.mint], ['NOPE', PAL.coral]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3; on: boolean }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c, on: true }); return b(h); };
  const kitchen = hold(buildKitchen, KITCH), hallway = hold(buildHallway, HALLW), market = hold(buildMarket, MARKET), sky = hold(buildSky, SKYP), bath = hold(buildBath, BATH), garden = hold(buildGarden, GARDEN), body = hold(buildBody, BODY), lagoon = hold(buildLagoon, LAG), eye = hold(buildEye, EYE), press = hold(buildPress, PRESS), plane = hold(buildPlane, PLANE);
  const rab = [new Rabbit(root), new Rabbit(root)];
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
    kitchen, hallway, market, sky, bath, garden, body, lagoon, eye, press, plane, dome, face, cam,
    rabbit: (o: RabPose, i = 0) => rab[i].set(o, cam),
    label: (o: Label, slot = 0) => {
      const s = labels[slot].get(o.text);
      if (!s) throw new Error(`carrots: no label "${o.text}"`);
      const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k));
      s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z);
      const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1);
    },
    reset: (t: number) => {
      for (const r of rab) r.hide();
      for (const m of labels) for (const s of m.values()) s.visible = false;
      const rest = [() => kitchen({ t }), () => hallway({ t }), () => market({ t }), () => sky.set({ t }), () => bath({ t }), () => garden({ t }), () => body({ t }), () => lagoon({ t }), () => eye({ t }), () => press({ t }), () => plane({ t })];
      holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); });
    },
  };
  return W;
}
export type World = ReturnType<typeof buildWorld>;

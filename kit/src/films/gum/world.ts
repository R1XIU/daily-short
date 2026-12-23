// The gum film's world: eleven places far apart (placesA.ts, placesB.ts), the gum, the cat, labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Cat, CatPose, Gum, GumPose } from './critters';
import { buildRoom, buildShop, buildStomach, buildStreet, ROOM, SHOP, STOM, STREET } from './placesA';
import { BATH, buildBath, buildChart, buildClinic, buildLab, buildStone, buildTube, buildZoo, CHART, CLINIC, LAB, STONE, TUBE, ZOO } from './placesB';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './placesA';
export * from './placesB';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number; strike?: number }
const LABELS: [string, string][] = [['7 YEARS?', PAL.butter], ['ACID', '#d8ea58'], ['SUGAR', '#f6ead8'], ['FLAVOR', '#f9a8a0'], ['BASICALLY RUBBER', PAL.rose], ['HOUSEKEEPER', PAL.lilac], ['SMALL INTESTINE', PAL.rose], ['6 METERS', PAL.butter], ['STILL GUM', PAL.rose], ['ALMOST 6,000 YEARS', PAL.butter], ['BIRCH TAR', PAL.peach], ['ONE BIG PLUG', PAL.rose], ['7 YEARS EARLY', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const dome = new SpaceSky();
  scene.add(dome.mesh);
  // each place in a holder of its own: only the one the camera is in is drawn (or moved)
  const holds: { h: THREE.Group; c: THREE.Vector3; on: boolean }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c, on: true }); return b(h); };
  const shop = hold(buildShop, SHOP), street = hold(buildStreet, STREET), roomS = hold(buildRoom, ROOM), stomach = hold(buildStomach, STOM), chart = hold(buildChart, CHART), tube = hold(buildTube, TUBE), zoo = hold(buildZoo, ZOO), bath = hold(buildBath, BATH), stone = hold(buildStone, STONE), lab = hold(buildLab, LAB), clinic = hold(buildClinic, CLINIC);
  const gum = new Gum(root), cat = new Cat(root), gum2 = new Gum(root);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const strikes = [0, 1].map(() => { const s = pic(1, 1, 256, (c, W) => { c.strokeStyle = '#d8392f'; c.lineWidth = 34; c.lineCap = 'round'; c.beginPath(); c.moveTo(24, W * 0.58); c.lineTo(W - 24, W * 0.42); c.stroke(); }, root, 0, 0, 0, 0.4); billboards.push(s); return s; });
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
    shop, street, room: roomS, stomach, chart, tube, zoo, bath, stone, lab, clinic, dome, face, cam,
    gum: (o: GumPose) => gum.set(o, cam),
    gum2: (o: GumPose) => gum2.set(o, cam),
    cat: (o: CatPose) => cat.set(o, cam),
    label: (o: Label, slot = 0) => {
      const s = labels[slot].get(o.text);
      if (!s) throw new Error(`gum: no label "${o.text}"`);
      const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k));
      s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z);
      const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1);
      const x = strikes[slot], q = clamp01(o.strike ?? 0); x.visible = q > 0.01 && s.visible;
      if (x.visible) { x.position.copy(o.pos).add(cam.clone().sub(o.pos).normalize().multiplyScalar(0.08)); x.scale.set(z * labelW(o.text) * 1.02 * q, z * 1.5, 1); }
    },
    reset: (t: number) => {
      gum.hide(); gum2.hide(); cat.hide();
      for (const m of labels) for (const s of m.values()) s.visible = false;
      for (const s of strikes) s.visible = false;
const rest = [() => shop({ t }), () => street({ t, rain: true }), () => roomS({ t, made: 7 }), () => stomach({ t }), () => chart({ t, u: 0 }), () => tube({ t, d: 6, on: false }), () => zoo({ t, k: 0 }), () => bath({ t, open: 0 }), () => stone({ t }), () => lab({ t }), () => clinic({ t, clump: 0 })];
      holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); });
    },
  };
  return W;
}
export type World = ReturnType<typeof buildWorld>;

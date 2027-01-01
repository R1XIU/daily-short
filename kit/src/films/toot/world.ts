// The held-in fart film's world: ten places far apart (places.ts), the dog, the gas, the readers, the astronauts, stars, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Astro, bellyPic, Dog, flamePic, Gas, Man, newAstro, newDog, newGas, newMan, newSci, Sci, SpritePose, starPic, swarm, whiffPic } from './critters';
import { BED, buildBed, buildClinic, buildGarden, buildGut, buildJars, buildLibrary, buildPlane, buildShip, buildTest, buildVein, camRef, CLINIC, GARDEN, GUT, JARS, LIB, PLANE, SHIP, TEST, VEIN } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['LESS THAN 1%', PAL.butter], ['NO SMELL', PAL.mint], ['FOREVER?', PAL.butter], ['zzz', PAL.mint], ['+ 1/3', PAL.coral], ['1969', PAL.butter], ['BYE!', PAL.mint], ['OW', PAL.coral], ['SNIFF', PAL.mint], ['OUT IT GOES', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const lib = hold(buildLibrary, LIB), gut = hold(buildGut, GUT), jars = hold(buildJars, JARS), vein = hold(buildVein, VEIN), clinic = hold(buildClinic, CLINIC), bed = hold(buildBed, BED), plane = hold(buildPlane, PLANE), test = hold(buildTest, TEST), ship = hold(buildShip, SHIP), garden = hold(buildGarden, GARDEN);
  const dogs = [newDog(root)], gases = Array.from({ length: 9 }, () => [newGas(root, 0), newGas(root, 1)]), men = [0, 1, 2, 3].map((i) => newMan(root, i)), astros = [0, 1].map((i) => newAstro(root, i)), scis = [newSci(root)], sparks = swarm(root, 40, 0.2, 0.2, starPic), whiffs = swarm(root, 8, 0.6, 0.6, whiffPic, 0.15), flames = swarm(root, 4, 0.4, 0.4, flamePic, 0.5);
  const belly = pic(1, 1, 560, bellyPic, root, 0, 0, 0, 0.08);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    lib, gut, jars, vein, clinic, bed, plane, test, ship, garden, dome, face, cam,
    dog: (o: SpritePose<Dog> & { mid?: boolean }) => dogs[0].set(o, cam),
    /** the gas: hue 0 smells (green), hue 1 doesn't (pale blue) */
    gas: (i: number, hue: number, o: SpritePose<Gas> & { mid?: boolean }) => gases[i][hue].set({ mid: true, ...o }, cam),
    man: (i: number, o: SpritePose<Man> & { mid?: boolean }) => men[i].set(o, cam),
    astro: (i: number, o: SpritePose<Astro> & { mid?: boolean }) => astros[i].set({ mid: true, ...o }, cam),
    sci: (o: SpritePose<Sci> & { mid?: boolean }) => scis[0].set(o, cam),
    belly: (p: THREE.Vector3, s: number, rz = 0) => { belly.visible = true; belly.position.copy(p); belly.scale.setScalar(s); belly.rotation.set(0, Math.atan2(cam.x - p.x, cam.z - p.z), rz); },
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    whiff: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => whiffs.run(from, n, t, rate, cam, at),
    flame: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => flames.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`toot: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...dogs, ...gases.flat(), ...men, ...astros, ...scis]) r.hide(); for (const s of [sparks, whiffs, flames]) s.hide(); belly.visible = false; for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [lib, gut, jars, vein, clinic, bed, plane, test, ship, garden].map((b) => () => (b as (o: { t: number }) => void)({ t })); holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

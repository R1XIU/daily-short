// The New Year film's world: twelve places far apart (places.ts), the turtle, the birds, the crew, stars, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Astro, Bird, newAstro, newBird, newTurtle, SpritePose, starPic, swarm, Turtle } from './critters';
import { AIRPORT, buildAirport, buildCabin, buildDates, buildFirst, buildGlobe, buildHawaii, buildLast, buildLine, buildLiving, buildSquare, buildStation, buildTokyo, CABIN, camRef, DATES, FIRST, GLOBE, HAWAII, LAST, LINE, LIVING, SQUARE, STATION, TOKYO } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['x2', PAL.coral], ['zzz', PAL.mint], ['26 HOURS', PAL.coral], ['FIRST!', PAL.mint], ['LAST!', PAL.coral], ['WRONG YEAR', PAL.coral], ['16 A DAY', PAL.butter], ['x16', PAL.coral], ['SAMOA', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const square = hold(buildSquare, SQUARE), living = hold(buildLiving, LIVING), globe = hold(buildGlobe, GLOBE), first = hold(buildFirst, FIRST), lastI = hold(buildLast, LAST), tokyo = hold(buildTokyo, TOKYO), cabin = hold(buildCabin, CABIN), airport = hold(buildAirport, AIRPORT), hawaii = hold(buildHawaii, HAWAII), line = hold(buildLine, LINE), station = hold(buildStation, STATION), dates = hold(buildDates, DATES);
  const turtles = [newTurtle(root)], birds = [0, 1, 0].map((h) => newBird(root, h)), astros = [newAstro(root, 0), newAstro(root, 1)], sparks = swarm(root, 40, 0.2, 0.2, starPic);
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    square, living, globe, first, lastI, tokyo, cabin, airport, hawaii, line, station, dates, dome, face, cam,
    turtle: (o: SpritePose<Turtle>) => turtles[0].set(o, cam),
    bird: (i: number, o: SpritePose<Bird>) => birds[i].set(o, cam),
    astro: (i: number, o: SpritePose<Astro>) => astros[i].set(o, cam),
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`newyear: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...turtles, ...birds, ...astros]) r.hide(); sparks.hide(); for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [() => square({ t }), () => living({ t }), () => globe({ t }), () => first({ t }), () => lastI({ t }), () => tokyo({ t }), () => cabin({ t }), () => airport({ t }), () => hawaii({ t }), () => line({ t }), () => station({ t }), () => dates({ t })]; holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

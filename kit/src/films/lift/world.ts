// The lift film's world: eleven places far apart (places.ts), the snail, the governor's face, the jaws, the counterweight,
// Mr Otis and his axe man, the two people of 1945, sparks, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Cw, Gent, Gov, Jaw, newCw, newGent, newGov, newJaw, newSnail, opPic, rescuePic, Snail, SpritePose, starPic, swarm } from './critters';
import { buildCafe, buildCinema, buildCity, buildExpo, buildLobby, buildPit, buildRail, buildScale, buildShaft, buildStage, buildTop, CAFE, camRef, CINEMA, CITY, EXPO, LOBBY, PIT, RAIL, SCALE, SHAFT, STAGE, TOP } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['SNAP!', PAL.coral], ['STILL HERE', PAL.mint], ['1854', PAL.butter], ['A FEW INCHES', PAL.mint], ['1945', PAL.butter], ['75 FLOORS', PAL.coral], ['HEAVIER', PAL.coral], ['UP?!', PAL.butter], ['TOO FAST', PAL.coral], ['NOPE', PAL.coral], ['BRAKES', PAL.mint], ['GOVERNOR', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const shaft = hold(buildShaft, SHAFT), lobby = hold(buildLobby, LOBBY), top = hold(buildTop, TOP), stage = hold(buildStage, STAGE), cinema = hold(buildCinema, CINEMA), expo = hold(buildExpo, EXPO), city = hold(buildCity, CITY), pit = hold(buildPit, PIT), rail = hold(buildRail, RAIL), scale = hold(buildScale, SCALE), cafe = hold(buildCafe, CAFE);
  const snails = [newSnail(root)], gov = newGov(root), jaws = [newJaw(root), newJaw(root)], cws = [newCw(root)], gents = [newGent(root), newGent(root)], sparks = swarm(root, 40, 0.2, 0.2, starPic);
  const two = [pic(1.15, 1.15, 640, opPic, root, 0, 0, 0, 0.12), pic(1.6, 1.6, 640, rescuePic, root, 0, 0, 0, 0.12)]; two.forEach((m) => (m.castShadow = true));
  const arrow = [0, 1].map((i) => pic(0.36, 0.72, 240, (c, W, H) => { c.lineJoin = 'round'; c.lineWidth = 13; c.strokeStyle = PAL.ink; c.beginPath(); c.moveTo(W * 0.3, 10); c.lineTo(W * 0.7, 10); c.lineTo(W * 0.7, H * 0.55); c.lineTo(W - 12, H * 0.55); c.lineTo(W / 2, H - 12); c.lineTo(12, H * 0.55); c.lineTo(W * 0.3, H * 0.55); c.closePath(); c.fillStyle = i ? '#f5c84a' : '#7cc8a4'; c.fill(); c.stroke(); }, root, 0, 0, 0, 0.2));
  const billboards: THREE.Object3D[] = [];
  const labels = [0, 1].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    shaft, lobby, top, stage, cinema, expo, city, pit, rail, scale, cafe, dome, face, cam,
    snail: (o: SpritePose<Snail>) => snails[0].set(o, cam),
    gov: (o: SpritePose<Gov>) => gov.set(o, cam),
    jaw: (i: number, o: SpritePose<Jaw>) => jaws[i].set(o, cam),
    cw: (o: SpritePose<Cw>) => cws[0].set(o, cam),
    gent: (i: number, o: SpritePose<Gent>) => gents[i].set(o, cam),
    two: (i: number, pos: THREE.Vector3, k = 1, rz = 0) => { const m = two[i]; m.visible = true; m.position.copy(pos); m.scale.setScalar(k); m.rotation.set(0, Math.atan2(cam.x - pos.x, cam.z - pos.z), rz); },
    sparks: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => sparks.run(from, n, t, rate, cam, at),
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`lift: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    /** arrows pointing down beside him and the floor */
    arrows: (k: number, t: number, a: THREE.Vector3, b: THREE.Vector3) => { [a, b].forEach((p, i) => { const m = arrow[i]; m.visible = k > 0.02; m.position.copy(p); m.position.y += 0.08 * Math.sin(t * 9); m.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(k)))); m.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z); }); },
    reset: (t: number) => { for (const r of [...snails, gov, ...jaws, ...cws, ...gents]) r.hide(); sparks.hide(); for (const m of [...two, ...arrow]) m.visible = false; for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [() => shaft({ t }), () => lobby({ t }), () => top({ t }), () => stage({ t }), () => cinema({ t }), () => expo({ t }), () => city({ t }), () => pit({ t }), () => rail({ t }), () => scale({ t }), () => cafe({ t })]; holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

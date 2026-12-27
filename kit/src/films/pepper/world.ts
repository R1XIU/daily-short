// The pepper film's world: eight places far apart (places.ts), the parrot, the imps, milk's proteins, the operator and
// the cat, the fire, the drops, the labels.
import * as THREE from 'three';
import { clamp01, easeOutBack } from '../../engine/util';
import { Bird, Blob, Cat, drops, fire, Imp, newBlob, newCat, newImp, newOp, newParrot, Op, SpritePose, tapPic } from './critters';
import { BOARD, BRAIN, buildBoard, buildBrain, buildJungle, buildMouth, buildStall, buildValley, buildVolc, buildWard, camRef, JUNGLE, MOUTH, STALL, VALLEY, VOLC, WARD } from './places';
import { LAMPS, PAL, pic, tag } from './setkit';
import { SpaceSky } from './sky';
export * from './places';

export interface Label { text: string; pos: THREE.Vector3; k: number; size?: number; dim?: number }
const LABELS: [string, string][] = [['NOT HOT', PAL.mint], ['CAPSAICIN', PAL.butter], ['HUNDREDS × HOTTER', PAL.butter], ['JALAPENO', PAL.mint], ['PEPPER X', PAL.coral], ["DON'T TRY THIS", PAL.coral], ['ENDORPHINS', PAL.butter], ['BOOM!', PAL.coral], ['PROTEINS', PAL.mint], ['FEELS NOTHING', PAL.mint], ['SEEDS', PAL.butter]];
const labelW = (s: string) => s.length * 0.66 + 1.0;

export function buildWorld(scene: THREE.Scene) {
  const root = new THREE.Group(); scene.add(root); const dome = new SpaceSky(); scene.add(dome.mesh);
  const holds: { h: THREE.Group; c: THREE.Vector3 }[] = [];
  const hold = <T,>(b: (p: THREE.Group) => T, c: THREE.Vector3): T => { const h = new THREE.Group(); root.add(h); holds.push({ h, c }); return b(h); };
  const stall = hold(buildStall, STALL), board = hold(buildBoard, BOARD), mouth = hold(buildMouth, MOUTH), brain = hold(buildBrain, BRAIN), volc = hold(buildVolc, VOLC), ward = hold(buildWard, WARD), jungle = hold(buildJungle, JUNGLE), valley = hold(buildValley, VALLEY);
  const birds = [newParrot(root), newParrot(root)], imps = Array.from({ length: 9 }, () => newImp(root)), blobs = Array.from({ length: 6 }, () => newBlob(root)), op = newOp(root), cat = newCat(root), flame = fire(root, 14), wet = drops(root, 90), tap = pic(0.2, 0.26, 200, tapPic, root, 0, 0, 0, 0.15);
  const billboards: THREE.Object3D[] = []; root.traverse((o) => { if (o.userData.billboard) billboards.push(o); });
  const labels = [0, 1, 2].map(() => { const m = new Map<string, THREE.Mesh>(); for (const [L, bg] of LABELS) { const s = pic(labelW(L), 1.3, 768, tag(L, bg), root, 0, 0, 0, 0.3); billboards.push(s); m.set(L, s); } return m; });
  const cam = camRef, wp = new THREE.Vector3(); const real = [0, 1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 10, 1.5); scene.add(l); return l; });
  const face = (c: THREE.Camera) => {
    const pq = new THREE.Quaternion(); for (const b of billboards) { if (!b.visible) continue; b.parent?.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(c.quaternion)); } dome.mesh.position.copy(c.position);
    const near = LAMPS.filter((l) => l.intensity > 0.01).map((l) => ({ l, d: l.o.getWorldPosition(wp).distanceTo(c.position) })).sort((a, b) => a.d - b.d);
    real.forEach((r, i) => { const n = near[i]; if (!n || n.d > 40) { r.intensity = 0; return; } n.l.o.getWorldPosition(r.position); r.color.set(n.l.color); r.intensity = n.l.intensity; r.distance = n.l.dist; r.decay = n.l.decay; });
  };
  return {
    stall, board, mouth, brain, volc, ward, jungle, valley, dome, face, cam,
    bird: (o: SpritePose<Bird>, i = 0) => birds[i].set(o, cam),
    imp: (i: number, o: SpritePose<Imp>) => imps[i].set(o, cam),
    blob: (i: number, o: SpritePose<Blob>) => blobs[i].set(o, cam),
    op: (o: SpritePose<Op>) => op.set(o, cam),
    cat: (o: SpritePose<Cat>) => cat.set(o, cam),
    fire: (pos: THREE.Vector3, dir: THREE.Vector3, len: number, k: number, t: number) => flame({ pos, dir, len, k, t, cam }),
    drops: (from: number, n: number, t: number, rate: number, at: (u: number, i: number) => [THREE.Vector3, number, number?]) => wet.run(from, n, t, rate, cam, at),
    tap: (pos: THREE.Vector3, k: number) => { tap.visible = k > 0.02; tap.position.copy(pos); tap.scale.setScalar(Math.max(0.01, k)); tap.rotation.y = Math.atan2(cam.x - pos.x, cam.z - pos.z); },
    label: (o: Label, slot = 0) => { const s = labels[slot].get(o.text); if (!s) throw new Error(`pepper: no label "${o.text}"`); const k = clamp01(o.k), z = (o.size ?? 0.2) * Math.max(0.01, easeOutBack(k)); s.visible = k > 0.01; s.position.copy(o.pos); s.scale.setScalar(z); const m = s.material as THREE.MeshStandardMaterial; m.color.setScalar(o.dim ?? 1); m.emissiveIntensity = 0.3 * (o.dim ?? 1); },
    reset: (t: number) => { for (const r of [...birds, ...imps, ...blobs, op, cat]) r.hide(); flame(null); wet.hide(); tap.visible = false; for (const m of labels) for (const s of m.values()) s.visible = false; const rest = [() => stall({ t }), () => board({ t }), () => mouth({ t }), () => brain({ t }), () => volc({ t }), () => ward({ t }), () => jungle({ t }), () => valley({ t })]; holds.forEach((o, i) => { const on = o.c.distanceTo(cam) < 190; o.h.visible = o.h.matrixWorldAutoUpdate = on; if (on) rest[i](); }); },
  };
}
export type World = ReturnType<typeof buildWorld>;

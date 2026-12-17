// A film's hard cuts (FILM env, default ocean), read from the camera alone (no render), for one saved take's word times:
//   node scripts/local/cutlist.mjs [take]      (take: a folder in takes/; none = the live src/films/<film>/words.json)
// A cut is a frame where the camera jumps: it moves more than 0.25 m, turns more than 6 degrees, or its lens changes
// by more than 4 degrees of fov in one frame. Blended joins are not cuts here (measure.py can still count a quick one).
import { build } from 'esbuild';
import path from 'node:path';
import * as THREE from 'three';
const take = process.argv[2];
const FILM = process.env.FILM ?? 'ocean';
// the world draws canvas textures when it loads: a stub canvas that takes any drawing call
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, width: 0 })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const out = path.resolve(`out/cutlist_${process.env.FILM ?? 'ocean'}_${take ?? 'live'}.mjs`);
const plugins = take
  ? [{ name: 'take', setup(b) { b.onResolve({ filter: /words\.json$/ }, () => ({ path: path.resolve('takes', take, 'words.json') })); } }]
  : [];
await build({ stdin: { contents: `export { debugCam, DURATION } from './src/films/${FILM}/film'; export { default as WORDS } from './src/films/${FILM}/words.json';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', plugins });
const { debugCam, DURATION, WORDS } = await import(out + '?' + Date.now());
const FPS = 30, N = Math.round(DURATION * FPS);
const wordAt = (t) => { let w = null; for (const x of WORDS) if (x.s - 0.1 <= t) w = x.w; return w; };
// a cut is a jump far bigger than the frames on either side of it: a fast but smooth move (a join, a flight) jumps
// about as much every frame, a cut only once
const cams = [];
for (let f = 0; f < N; f++) {
  const c = debugCam(f / FPS);
  const pos = new THREE.Vector3(...c.pos), dir = new THREE.Vector3(...c.tgt).sub(pos).normalize();
  cams.push({ pos, dir, fov: c.fov ?? 50, shot: c.shot });
}
const jump = (f) => {
  if (f <= 0 || f >= N) return 0;
  const a = cams[f - 1], b = cams[f];
  const dp = b.pos.distanceTo(a.pos), da = THREE.MathUtils.radToDeg(b.dir.angleTo(a.dir)), df = Math.abs(b.fov - a.fov);
  return Math.max(dp / 0.25, da / 6, df / 4);
};
const cuts = [];
for (let f = 1; f < N; f++) {
  const j = jump(f);
  if (j > 1 && j > 3 * Math.max(jump(f - 1), jump(f + 1))) cuts.push({ t: f / FPS, from: cams[f - 1].shot, to: cams[f].shot, word: wordAt(f / FPS), j });
}
const edges = [0, ...cuts.map((c) => c.t), N / FPS];
const lens = edges.slice(1).map((b, i) => b - edges[i]);
for (const [i, c] of cuts.entries()) console.log(`${c.t.toFixed(2).padStart(6)} s  "${c.word}"  ${lens[i].toFixed(2)} s before  ${c.from} -> ${c.to}`);
console.log(`${take ?? 'live'}: ${N} frames (${(N / FPS).toFixed(2)} s), ${cuts.length} hard cuts (${(cuts.length / (N / FPS) * 60).toFixed(1)} a minute), first ${cuts[0]?.t.toFixed(2)} s, shots under 1 s ${lens.filter((x) => x < 1).length} of ${lens.length}, shortest ${Math.min(...lens).toFixed(2)} s, longest ${Math.max(...lens).toFixed(2)} s`);

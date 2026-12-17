// Where does a caption sit on someone's face? node scripts/local/capface.mjs [step]
// Projects every placed character's head (its centre at 0.82 of the height, radius 0.15 of it) through the shot's
// camera (with the creep zoom) and reports heads that cross the caption band: 68.5 to 73.5% down, the middle 40%
// across (one word, centred). Small heads (under 2.5% of the frame's height) are skipped.
import { build } from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import * as THREE from 'three';
const out = path.resolve('out/cast_check.mjs');
await build({ stdin: { contents: "export { debugCam, debugCast, DURATION } from './src/films/brain/film';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam, debugCast, DURATION } = await import(out + '?' + Date.now());
const H = { otto: 1.85, mabel: 1.55, nb1: 1.72, nb2: 1.6, nb3: 1.45, gus: 1.65, pip: 1.5 };
const words = JSON.parse(fs.readFileSync('src/films/brain/words.json', 'utf8'));
const wordAt = (t) => (words.filter((w) => w.s <= t).pop() || {}).w || '';
const step = Number(process.argv[2] || 0.1);
const hits = [];
for (let t = 0; t < DURATION; t += step) {
  const c = debugCam(t);
  const { a, cast } = debugCast(t);
  const fov = c.fov / (1 + 0.03 * Math.min(Math.max(0, t - a), 2));
  const cam = new THREE.PerspectiveCamera(fov, 9 / 16, 0.05, 500);
  cam.position.set(...c.pos);
  cam.lookAt(new THREE.Vector3(...c.tgt));
  cam.updateMatrixWorld();
  for (const { who, pos } of cast) {
    const h = H[who] ?? 1.6;
    const centre = new THREE.Vector3(pos[0], pos[1] + 0.82 * h, pos[2]);
    const r = 0.15 * h;
    const q = centre.clone().project(cam);
    if (q.z > 1 || q.z < -1) continue;
    const d = cam.position.distanceTo(centre);
    const rr = r / (2 * d * Math.tan((fov * Math.PI) / 360)); // radius as a share of the frame's height
    if (rr < 0.025) continue;
    const y = (1 - q.y) / 2;
    const x = (q.x + 1) / 2;
    const rx = rr * 16 / 9;
    if (y + rr > 0.685 && y - rr < 0.735 && x + rx > 0.3 && x - rx < 0.7 && y < 1.05 && x > -0.1 && x < 1.1)
      hits.push({ t: +t.toFixed(2), who, y: +y.toFixed(2), x: +x.toFixed(2), r: +rr.toFixed(3), word: wordAt(t), shot: c.shot });
  }
}
let last = null;
for (const h of hits) {
  const key = h.who + h.shot;
  if (last && last.key === key && h.t - last.t1 <= step * 1.5) { last.t1 = h.t; last.words.add(h.word); last.maxr = Math.max(last.maxr, h.r); continue; }
  if (last) console.log(fmt(last));
  last = { key, who: h.who, shot: h.shot, t0: h.t, t1: h.t, words: new Set([h.word]), maxr: h.r, y: h.y };
}
if (last) console.log(fmt(last));
console.log(hits.length ? `${hits.length} samples with a face under the caption band` : 'no faces under the captions');
function fmt(l) { return `${l.t0.toFixed(2)}-${l.t1.toFixed(2)} s  ${l.who.padEnd(5)} head r ${(l.maxr * 100).toFixed(1)}% of the height  words: ${[...l.words].join(' ')}  (${l.shot})`; }

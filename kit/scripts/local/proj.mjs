// Where a world point lands in the 9:16 frame at some times: node scripts/local/proj.mjs x y z t1 t2 ...
// Prints the point's height from the top (0..1; the captions sit at 0.705) and across (0..1).
import { build } from 'esbuild';
import path from 'node:path';
import * as THREE from 'three';
const out = path.resolve('out/cam_check.mjs');
await build({ stdin: { contents: "export { debugCam } from './src/films/brain/film';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam } = await import(out + '?' + Date.now());
const [x, y, z, ...ts] = process.argv.slice(2).map(Number);
const p = new THREE.Vector3(x, y, z);
for (const t of ts) {
  const c = debugCam(t);
  const cam = new THREE.PerspectiveCamera(c.fov, 9 / 16, 0.05, 500);
  cam.position.set(...c.pos);
  cam.lookAt(new THREE.Vector3(...c.tgt));
  cam.updateMatrixWorld();
  const q = p.clone().project(cam);
  const d = cam.position.distanceTo(p);
  console.log(t.toFixed(2), 'down', ((1 - q.y) / 2).toFixed(2), 'across', ((q.x + 1) / 2).toFixed(2), 'dist', d.toFixed(2), c.shot);
}

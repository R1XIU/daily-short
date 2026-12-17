import { build } from 'esbuild';
import path from 'node:path';
import * as THREE from 'three';
const out = path.resolve('out/cap_check.mjs');
await build({ stdin: { contents: "export { debugCam, W } from './src/films/brain/film'; export { tubePoint } from './src/films/brain/world';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam, W, tubePoint } = await import(out + '?' + Date.now());
for (const t of [40.4, 40.6, 40.8, 41.0, 41.2, 41.4, 41.6, 41.8, 42.0, 42.2, 42.4]) {
  const c = debugCam(t);
  const cam = new THREE.PerspectiveCamera(c.fov, 9 / 16, 0.05, 500);
  cam.position.set(...c.pos); cam.lookAt(new THREE.Vector3(...c.tgt)); cam.updateMatrixWorld();
  const k = Math.min(1, Math.max(0, (t - W.copy) / (W.cerebellum + 0.1 - W.copy)));
  const q = tubePoint(k).project(cam);
  console.log(t.toFixed(1), 'k', k.toFixed(2), 'capsule down', ((1 - q.y) / 2).toFixed(2), 'across', ((q.x + 1) / 2).toFixed(2), q.z < 1 ? '' : 'BEHIND');
}

// Where world points land in the 9:16 frame at a time, without rendering (the shot's camera from debugCam; the creeping
// zoom included): FILM=ocean node scripts/local/frame.mjs <t> name=x,y,z [name=x,y,z ...]
// Prints each point's place across (0 left .. 1 right) and down (0 top .. 1 bottom; the captions sit at 0.705), and its
// distance; "OUT" when it's off the frame or behind the camera.
import { build } from 'esbuild';
import path from 'node:path';
import * as THREE from 'three';
const film = process.env.FILM || 'ocean';
// the world draws canvas textures when it loads: a stub canvas that takes any drawing call
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, width: 0 })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const out = path.resolve('out/frame_check.mjs');
await build({ stdin: { contents: `export { debugCam } from './src/films/${film}/film';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam } = await import(out + '?' + Date.now());
const [t, ...pts] = process.argv.slice(2);
const c = debugCam(Number(t));
const cam = new THREE.PerspectiveCamera(c.fov, 9 / 16, 0.05, 500);
cam.position.set(...c.pos);
cam.lookAt(new THREE.Vector3(...c.tgt));
cam.updateMatrixWorld();
console.log(`t ${t}  ${c.shot}  fov ${c.fov?.toFixed(1)}  pos ${c.pos.join(',')}  tgt ${c.tgt.join(',')}`);
for (const s of pts) {
  const [name, xyz] = s.includes('=') ? s.split('=') : ['p', s];
  const p = new THREE.Vector3(...xyz.split(',').map(Number));
  const v = p.clone().applyMatrix4(cam.matrixWorldInverse);
  const q = p.clone().project(cam);
  const a = (q.x + 1) / 2, d = (1 - q.y) / 2;
  const inside = v.z < 0 && a >= 0 && a <= 1 && d >= 0 && d <= 1;
  console.log(`  ${name.padEnd(10)} across ${a.toFixed(2)}  down ${d.toFixed(2)}  dist ${cam.position.distanceTo(p).toFixed(2)}${inside ? '' : '  OUT'}`);
}

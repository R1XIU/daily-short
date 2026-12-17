// Does the camera pass through the kitchen/garage inside wall? node scripts/local/wallcheck.mjs t0 t1
// The wall: x 2.0 to 2.2, z -6 to 0, with the door opening z -3.6 to -2.6 up to y 2.15 (world.ts). 8 cm margin.
import { build } from 'esbuild';
import path from 'node:path';
const out = path.resolve('out/cam_check.mjs');
await build({ stdin: { contents: "export { debugCam } from './src/films/brain/film';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam } = await import(out + '?' + Date.now());
const [t0, t1] = process.argv.slice(2).map(Number);
const m = 0.08;
let bad = 0;
for (let t = t0; t <= t1 + 1e-9; t += 1 / 30) {
  const [x, y, z] = debugCam(t).pos;
  const inSlab = x > 2.0 - m && x < 2.2 + m;
  const inOpening = z > -3.6 + m && z < -2.6 - m && y < 2.15 - m;
  if (inSlab && !inOpening) { bad++; console.log('IN WALL', t.toFixed(3), x.toFixed(2), y.toFixed(2), z.toFixed(2)); }
  else if (inSlab) console.log('door   ', t.toFixed(3), x.toFixed(2), y.toFixed(2), z.toFixed(2));
}
console.log(bad ? `${bad} frames in the wall` : 'clear');

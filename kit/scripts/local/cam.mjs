// Print the camera at some times without rendering: node scripts/local/cam.mjs 41 41.5 ...
import { build } from 'esbuild';
import path from 'node:path';
const out = path.resolve('out/cam_check.mjs');
await build({ stdin: { contents: "export { debugCam } from './src/films/brain/film';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
const { debugCam } = await import(out);
for (const a of process.argv.slice(2)) console.log(a, JSON.stringify(debugCam(Number(a))));

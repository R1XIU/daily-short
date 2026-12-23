// the shot list's times, from film.ts itself (debugCam), at 0.02 s: node scripts/local/trex_shots.mjs
import { build } from 'esbuild';
await build({ entryPoints: ['src/films/trex/film.ts'], bundle: true, format: 'esm', outfile: '/tmp/trexfilm.mjs', logLevel: 'error' });
const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : () => ({ addColorStop() {} })), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx, width: 1, height: 1 }) };
const { debugCam, DURATION } = await import('/tmp/trexfilm.mjs');
let p = null, a = 0; const out = [];
for (let t = 0; t < DURATION; t += 1 / 30) { const s = debugCam(t).shot; if (s !== p) { if (p) out.push([p, a, t]); p = s; a = t; } }
out.push([p, a, DURATION]);
for (const [s, x, y] of out) console.log(x.toFixed(2), (y - x).toFixed(2), s);
console.log(out.length, 'shots,', ((out.length - 1) / DURATION * 60).toFixed(1), 'cuts/min,', (100 * out.filter((x) => x[2] - x[1] < 1).length / out.length).toFixed(0) + '% under 1 s');
console.log('F', out.flatMap(([, x, y]) => [Math.round(x * 30) + 2, Math.round((x + y) * 15), Math.round(y * 30) - 3]).join(' '));

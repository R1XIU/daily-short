const w0 = console.warn, l0 = console.log;
const quiet = (f) => (...a) => { if (!/memory|Memory/.test(String(a[0]))) f(...a); };
console.warn = quiet(w0); console.log = quiet(l0);
// Stills, fast: bundle once, four browsers at a time.
//   node scripts/local/trex_stills.mjs <out dir> <scale> <frame> ... [--nocaps]
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
const [out, scale, ...rest] = process.argv.slice(2);
const frames = rest.filter((x) => /^\d+$/.test(x)).map(Number);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const id = process.env.ID || 'Trex';
const o = { chromiumOptions: { gl: 'swangle' }, browserExecutable: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell' };
const inputProps = { film: id, quality: 0, scale: Number(scale), captions: !rest.includes('--nocaps'), audio: false };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const composition = await selectComposition({ serveUrl, id, inputProps, ...o });
const t1 = Date.now();
let i = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  const b = await openBrowser('chrome', o);
  while (i < frames.length) {
    const f = frames[i++];
    await renderStill({ serveUrl, composition, frame: f, output: path.join(out, `f${String(f).padStart(4, '0')}.png`), overwrite: true, inputProps, puppeteerInstance: b, timeoutInMilliseconds: 120000, ...o, onBrowserLog: (l) => l.type === 'error' && console.log(l.text) });
  }
  await b.close({ silent: true });
}));
console.log(`bundle ${((t1 - t0) / 1000).toFixed(0)} s, ${frames.length} stills ${((Date.now() - t1) / 1000).toFixed(0)} s`);
process.exit(0);

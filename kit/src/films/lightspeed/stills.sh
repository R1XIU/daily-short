#!/bin/bash
# Half-size stills of every shot (start, 1/4, middle, 3/4, end) or of given frames, on four browsers at once, and a sheet.
#   bash src/films/lightspeed/stills.sh <name> [scale] [frame ...]
cd "$(dirname "$0")/../../.."
export REMOTION_GL=swangle REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
NAME=$1; SC=${2:-0.5}; shift; shift
FR="$*"
if [ -z "$FR" ]; then
  FR=$(node --input-type=module -e "
import { build } from 'esbuild';
await build({ stdin: { contents: \"export { debugCam, DURATION } from './src/films/lightspeed/film';\", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: 'out/ls_shots.mjs', logLevel: 'error', banner: { js: 'globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:(o,k)=>k in o?o[k]:()=>({addColorStop(){},width:9}),set:(o,k,v)=>(o[k]=v,true)})})};' } });
const { debugCam, DURATION } = await import(process.cwd() + '/out/ls_shots.mjs');
let a = 0, id = debugCam(0).shot; const S = [];
const n = Math.floor(DURATION * 30);
for (let f = 1; f <= n; f++) { const x = f < n ? debugCam(f / 30).shot : ''; if (x !== id) { S.push([a, f - 1, id]); a = f; id = x; } }
for (const [p, q, i] of S) console.error(p, q, ((q - p + 1) / 30).toFixed(2), i);
console.log(S.flatMap(([p, q]) => (q - p < 40 ? [p + 1, (p + q) >> 1, q - 1] : [p + 1, p + ((q - p) >> 2), (p + q) >> 1, p + ((3 * (q - p)) >> 2), q - 1])).join(' '));")
fi
O=out/lightspeed/st_$NAME; rm -rf $O; mkdir -p $O
i=0; declare -a P
for f in $FR; do P[$((i%4))]+=" $f"; i=$((i+1)); done
for k in 0 1 2 3; do [ -n "${P[$k]}" ] && node scripts/stills.mjs ${P[$k]} --id LightSpeed --scale $SC --out $O > $O/log$k.txt 2>&1 & done
wait
grep -h "FAILED\|Error" $O/log*.txt | head
ls $O/*.png | wc -l

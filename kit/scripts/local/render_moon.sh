#!/bin/bash
# Render the moon film from a snapshot of src/ in 150-frame parts, four parts at once (one browser each), then join them.
#   bash scripts/local/render_moon.sh <version> [quality] [<earlier version> "<t0>-<t1> ..."]
# With an earlier version, only the parts that touch the given seconds are rendered; the rest are copied from it
# (the frames are deterministic: a part whose shots didn't change is the same picture).
set -u
V=$1; Q=${2:-0}; OLD=${3:-}; CH=${4:-}
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
export REMOTION_GL=swangle REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
SNAP="$ROOT/out/snap_moon_$V"; rm -rf "$SNAP"; mkdir -p "$SNAP" "$ROOT/out/moon/parts_$V"
cp -r "$ROOT/src" "$SNAP/src"
for x in node_modules public scripts package.json tsconfig.json out; do ln -s "$ROOT/$x" "$SNAP/$x"; done
cd "$SNAP"
N=$(node -e "const w=require('./src/films/moon/words.json');console.log(Math.round((w[w.length-1].e+0.45)*30))")
P="$ROOT/out/moon/parts_$V"; : > "$P/list.txt"; TODO=()
for ((a=0; a<N; a+=150)); do
  b=$((a+149)); [ $b -ge $N ] && b=$((N-1)); p=p$(printf %04d $a); echo "file '$p.mp4'" >> "$P/list.txt"
  need=1
  if [ -n "$OLD" ]; then need=0; for r in $CH; do python3 -c "import sys;x,y=map(float,'$r'.split('-'));sys.exit(0 if x*30<=$b+1 and y*30>=$a-1 else 1)" && need=1; done; fi
  if [ $need = 0 ]; then cp "$ROOT/out/moon/parts_$OLD/$p.mp4" "$P/"; else TODO+=("$p $a $b"); fi
done
one() { set -- $1; for try in 1 2 3; do [ -s "$P/$1.mp4" ] && break; node scripts/render.mjs --id Moon --name parts_$V/$1 --quality $Q --concurrency 1 --from $2 --to $3 2>&1 | grep -E "RENDER FAILED" ; done; echo "$1 done $(date -u +%H:%M:%S)"; }
export -f one; export P V Q
printf '%s\n' "${TODO[@]}" | xargs -P 4 -I{} bash -c 'one "{}"'
for x in $(sed "s/file '\(.*\)'/\1/" "$P/list.txt"); do [ -s "$P/$x" ] || { echo "PART $x FAILED"; exit 1; }; done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$P/list.txt" -c copy "$ROOT/out/moon/$V.mp4"
cd "$ROOT" && /opt/rv/bin/python -I scripts/mix.py --film moon out/moon/$V.mp4 out/moon/${V}_mix.mp4 | tail -4
echo "ALL DONE $V $(date -u +%H:%M:%S)"

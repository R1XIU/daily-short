#!/bin/bash
# Render the film in parts of 300 frames (a fresh browser each: one long render crashed the browser at 55% here),
# retrying a failed part, then join them without re-encoding.
#   [FILM=jupiter ID=Jupiter] bash scripts/local/render_parts.sh <name> [quality] [concurrency]
set -u
NAME=$1; Q=${2:-0}; C=${3:-3}
FILM=${FILM:-jupiter}; ID=${ID:-Jupiter}
export REMOTION_GL=${REMOTION_GL:-swangle}
export REMOTION_BROWSER=${REMOTION_BROWSER:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
cd "$(dirname "$0")/../.."
# the film's own length (a payoff can run on after the last word); the words' end only if that can't be read
N=$(FILM=$FILM node scripts/local/cutlist.mjs 2>/dev/null | sed -n 's/^live: \([0-9]*\) frames.*/\1/p')
[ -n "$N" ] || N=$(FILM=$FILM node -e "const w=require('./src/films/'+process.env.FILM+'/words.json');console.log(Math.round((w[w.length-1].e+0.45)*30))")
mkdir -p out/$FILM/parts_$NAME
: > out/$FILM/parts_$NAME/list.txt
for ((a=0; a<N; a+=300)); do
  b=$((a+299)); [ $b -ge $N ] && b=$((N-1))
  part=parts_$NAME/p$(printf %04d $a)
  for try in 1 2 3; do
    [ -s out/$FILM/$part.mp4 ] && break
    node scripts/render.mjs --id $ID --name $part --quality $Q --concurrency $C --from $a --to $b 2>&1 | grep -E "RENDER FAILED|in [0-9]+ s" | head -3
  done
  [ -s out/$FILM/$part.mp4 ] || { echo "PART $a-$b FAILED"; exit 1; }
  echo "file 'p$(printf %04d $a).mp4'" >> out/$FILM/parts_$NAME/list.txt
  echo "part $a-$b done $(date +%H:%M:%S)"
done
ffmpeg -y -loglevel error -f concat -safe 0 -i out/$FILM/parts_$NAME/list.txt -c copy out/$FILM/$NAME.mp4 && echo "JOINED out/$FILM/$NAME.mp4 $(date +%H:%M:%S)"

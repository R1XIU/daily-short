#!/bin/bash
# Half-size (or full: SCALE=1) stills of the moon film in four processes at once, and one contact sheet.
#   bash scripts/local/stills_moon.sh <name> <t seconds> [<t> ...]
export REMOTION_GL=swangle REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
O=out/st_$1; shift; rm -rf $O; mkdir -p $O
i=0; declare -a A=("" "" "" "")
for t in "$@"; do f=$(python3 -c "print(round($t*30))"); A[$((i%4))]+=" $f"; i=$((i+1)); done
for k in 0 1 2 3; do [ -n "${A[$k]}" ] && BROWSER_LOG=${LOG:-} node scripts/stills.mjs ${A[$k]} --id Moon --scale ${SCALE:-0.5} --out $O 2>&1 | grep -iE "FAIL|error|done" | head -5 & done; wait
/opt/rv/bin/python -I scripts/sheet.py $O $O.jpg ${COLS:-7} ${CW:-280}

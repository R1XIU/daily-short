#!/bin/bash
# half-size stills and a contact sheet:  [SC=0.5] trex_stills.sh <name> <cols> <cell width> <frame>...
cd "$(dirname "$0")/../.."
O=out/trex/$1; C=$2; CW=$3; shift 3
node scripts/local/trex_stills.mjs $O ${SC:-0.5} "$@"
/opt/rv/bin/python -I scripts/sheet.py $O $O.jpg $C $CW

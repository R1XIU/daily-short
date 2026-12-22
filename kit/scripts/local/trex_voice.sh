#!/bin/bash
# The T. rex film's voice: "T. rex" is spoken as one word (the full stop after T made the narrator pause mid-name),
# then the caption words get the proper spelling back.
set -eu
cd "$(dirname "$0")/../.."
S=src/films/trex/script.txt; cp $S /tmp/trex_script.bak
sed -i 's/T\. rex/T-rex/g' $S
/opt/kokoro/bin/python -I scripts/local/kokoro_voice.py --film trex | tail -1
cp /tmp/trex_script.bak $S
sed -i 's/T-rex/T. rex/' src/films/trex/words.json

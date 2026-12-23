#!/bin/bash
# Mix a rendered version, then measure it: bash scripts/local/trex_measure.sh v1
V=$1; PY=/opt/rv/bin/python; RV=~/.claude/skills/reverse-video/scripts
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
cd "$(dirname "$0")/../.."
$PY -I scripts/mix.py --film trex out/trex/$V.mp4 out/trex/${V}_mix.mp4 | tail -4
( $PY -I scripts/detail.py out/trex/$V.mp4 --step 2 > out/trex/$V.detail 2>&1 ) &
rm -rf out/trex/watch_$V; mkdir -p out/trex/watch_$V
( ffmpeg -y -loglevel error -i out/trex/$V.mp4 -vf "fps=1.5,scale=216:-1,tile=10x4:padding=4" out/trex/watch_$V/%d.jpg ) &
rm -rf work/x_$V
$PY -I $RV/fetch.py out/trex/${V}_mix.mp4 work/x_$V > out/trex/$V.fetch 2>&1
$PY -I $RV/measure.py work/x_$V > out/trex/$V.measure 2>&1
wait
tail -4 out/trex/$V.detail; cat out/trex/$V.measure; ls work/x_$V out/trex/watch_$V

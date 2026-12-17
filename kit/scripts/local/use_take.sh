#!/bin/bash
# Put one saved take of the brain film in place: its voice, word times, and the music and effects made from them.
#   bash scripts/local/use_take.sh festival|piper_ryan
# A take lives in takes/<name>/: voice.wav, voice_orig.wav, words.json, and (once scripts/local/make_sound.py has run
# on it) music.wav, sfx/, sound.json. The render reads only words.json (through W); scripts/mix.py reads all of them,
# so mix a render with the take it was rendered from.
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T="$ROOT/takes/$1"
[ -f "$T/words.json" ] || { echo "no take $T"; exit 1; }
cp "$T/voice.wav" "$T/voice_orig.wav" "$ROOT/public/brain/"
cp "$T/words.json" "$ROOT/src/films/brain/words.json"
if [ -f "$T/sound.json" ]; then
  cp "$T/sound.json" "$ROOT/src/films/brain/sound.json"
  cp "$T/music.wav" "$ROOT/public/brain/music.wav"
  rm -rf "$ROOT/public/brain/sfx" && cp -r "$T/sfx" "$ROOT/public/brain/sfx"
fi
echo "take $1 in place ($(node -e "const w=require('$ROOT/src/films/brain/words.json');console.log(w.length+' words, last ends '+w[w.length-1].e+' s')"))"

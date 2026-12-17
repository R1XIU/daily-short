#!/bin/bash
# Render from a snapshot of src/, so editing the film while a long render runs can't mix two versions into one file
# (render_parts.sh bundles once per part, from whatever src/ holds at that moment).
#   bash scripts/local/render_snap.sh <name> [quality] [concurrency]
set -u
NAME=$1
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SNAP="$ROOT/out/snap_$NAME"
rm -rf "$SNAP" && mkdir -p "$SNAP"
cp -r "$ROOT/src" "$SNAP/src"
for x in node_modules public scripts package.json tsconfig.json out; do ln -s "$ROOT/$x" "$SNAP/$x"; done
cd "$SNAP" && bash scripts/local/render_parts.sh "$@"

#!/bin/sh
# make_all.sh <python with bpy> [colour ...]: the three taxis (or those named) - models, pictures, and the game's twelve sprites
cd "$(dirname "$0")" || exit 1
PY=$1; shift; [ $# -gt 0 ] || set -- red green blue
for c in "$@"; do (
  "$PY" build_taxi.py --livery $c --samples 24 &&
  "$PY" ../kit/render_sprites.py --blend out/$c/taxi.blend --collection Taxi --base ${c}Taxi --out ../../Models/traffic/taxi --info out/sprites \
    --length 4.695 --width 1.695 --scale 0.082 --grow '1.3:-0.02,0,1.53:Sign,Roof sign' --samples 64
) > "${TMPDIR:-/tmp}/taxi_$c.log" 2>&1 & done
wait

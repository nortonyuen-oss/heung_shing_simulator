#!/bin/sh
# make_all.sh <python with bpy> [livery ...]: the four minibuses and the two school buses (or those named) - models, pictures, sheets and the game's sprites
cd "$(dirname "$0")" || exit 1
PY=$1; shift; [ $# -gt 0 ] || set -- greenNew redNew redOld greenOld schoolNew schoolOld
T=${TMPDIR:-/tmp}
one() {     # livery, sprite name, title, length, width, the box's foot
  "$PY" build_coaster.py --livery $1 --samples ${SAMPLES:-20} $EXTRA &&
  "$PY" ../kit/render_sprites.py --blend out/$1/coaster.blend --collection Coaster --base $2 --out ../../Models/traffic/minibus --info out/sprites \
    --length 6.990 --width $4 --scale 0.1104 --grow "1.22:$5:Destination" --samples 64 &&
  { [ -n "$EXTRA" ] || "$PY" ../kit/sheet.py out/$1 out/$1/sheet.png "$3"; }
}
for l in "$@"; do case $l in
  greenNew) one greenNew greenMinibus  "綠色小巴 新款 Toyota Coaster" 2.080 2.75,0,2.30 ;;
  redNew)   one redNew   redMinibus1   "紅色小巴 新款 Toyota Coaster" 2.080 2.75,0,2.30 ;;
  redOld)   one redOld   redMinibus2   "紅色小巴 舊款 Toyota Coaster" 2.025 2.65,0,2.22 ;;
  greenOld) one greenOld greenMinibus2 "綠色小巴 舊款 Toyota Coaster" 2.025 2.65,0,2.22 ;;
  schoolNew) one schoolNew schoolMinibus1 "學校私家小巴 新款 Toyota Coaster" 2.080 2.75,0,2.30 ;;
  schoolOld) one schoolOld schoolMinibus2 "學校私家小巴 舊款 Toyota Coaster" 2.025 2.65,0,2.22 ;;
esac > "$T/coaster_$l.log" 2>&1 & done
wait
rm -f out/*/coaster.blend1

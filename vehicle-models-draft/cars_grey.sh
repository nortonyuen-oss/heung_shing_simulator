#!/bin/sh
# cars_grey.sh <python with bpy>: the three grey models of batch 3 - .blend, .glb and the pictures
cd "$(dirname "$0")" || exit 1
for m in odyssey-rb3/build_odyssey.py hrv/build_hrv.py hiace/build_hiace.py; do
  "$1" $m --samples 14 > "${TMPDIR:-/tmp}/$(basename $m .py).log" 2>&1 || echo "failed: $m"
done

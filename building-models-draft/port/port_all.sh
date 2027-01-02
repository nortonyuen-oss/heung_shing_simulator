#!/bin/bash
# Every picture of the container port for the game: port_all.sh PYTHON OUT [samples]. Two renders at a time; about 25 minutes on
# four cores. A module's lot is 1024 pixels across at the near level, a half module's 512, a tile of road's 256.
set -u
PY=$1; OUT=$2; N=${3:-14}; cd "$(dirname "$0")"; mkdir -p "$OUT/red" "$OUT/navy"
{
  for m in quay yard yardb yardc empty gate office cfs park; do echo "$m $OUT --px 10.344 --layers"; done
  for m in quayhalf yardhalf parkhalf; do echo "$m $OUT --px 7.24 --layers"; done
  echo "lane $OUT --px 9.05 --layers"
  for c in red navy; do
    echo "crane $OUT/$c --crane $c --pose down --px 10.344 --layers --only a,b"
    echo "crane $OUT/$c --crane $c --pose down --px 10.344 --only c,d"
    echo "crane $OUT/$c --crane $c --pose up --px 10.344"
  done
} | xargs -P 2 -I{} sh -c "$PY port_game.py {} --samples $N > \"$OUT/\$(echo '{}' | tr ' /' '__' | cut -c1-120).log\" 2>&1 || echo FAILED '{}'"
echo DONE

#!/bin/bash
set -eo pipefail
for shot in "$@"; do
read W H <<< "$(identify -format '%w %h' finalshots/$shot.png)"
convert finalshots/$shot.png -depth 8 rgb:- 2>/dev/null | LD_LIBRARY_PATH="$PWD/work" work/clean $W $H | convert -size ${W}x${H} -depth 8 rgb:- -unsharp 0x0.7+0.35+0.02 finalshots/$shot-clean.png
done

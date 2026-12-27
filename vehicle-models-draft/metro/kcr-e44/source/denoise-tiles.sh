#!/usr/bin/env bash
set -eo pipefail
export MAGICK_THREAD_LIMIT=2
magick montage finalshots/iso-{N,NE,E,SE,S,SW,W,NW}.png -background none -tile 4x2 -geometry +0+0 PNG32:work/tiles.png
magick work/tiles.png -alpha off -depth 8 rgb:- | LD_LIBRARY_PATH="$PWD/work" work/clean 3968 1408 | magick -size 3968x1408 -depth 8 rgb:- -unsharp 0x1.3+0.65+0.012 work/cleantiles.png
magick work/tiles.png -alpha extract work/mask.png
magick work/cleantiles.png work/mask.png -alpha off -compose CopyOpacity -composite -crop 992x704 +repage work/tile%d.png
i=0
for a in N NE E SE S SW W NW; do
 magick work/tile$i.png -filter Lanczos -resize 496x352 -unsharp 0x0.6+0.35+0.035 PNG32:sprites/$a.png
 i=$((i+1))
done
magick montage sprites/{NW,N,NE,W,E,SW,S,SE}.png -background '#24313c' -tile 4x2 -geometry 420x298+0+0 work/iso-clean.png


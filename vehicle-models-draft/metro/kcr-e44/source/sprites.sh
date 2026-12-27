set -e
blender -b -t 5 --python-exit-code 1 -P sprites.py > work/sprites.log 2>&1 || { tail -20 work/sprites.log; exit 1; }
for a in N NE E SE S SW W NW; do
 magick finalshots/iso-$a.png -filter Lanczos -resize 496x352 -unsharp 0x0.7+0.42+0.02 PNG32:sprites/$a.png
done
magick montage sprites/{NW,N,NE,W,E,SW,S,SE}.png -background '#24313c' -tile 4x2 -geometry 420x298+0+0 work/iso.png

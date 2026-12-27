#!/bin/sh
# cars_make_all.sh <python with bpy> [livery ...]: the private cars and the van (or those named) - models, pictures, sheets and the game's sprites
# grey models: cars_make_all.sh <python> greyRb1 greyOdyssey greyHrv greyHiace greyIce greyFish greySteel greyAlu greyGas greyTram
cd "$(dirname "$0")" || exit 1
PY=$1; shift; [ $# -gt 0 ] || set -- odysseyGreen odysseyPearl hrvWhite vanWhite vanSilver vanGarden vanNamkee iceSoftee truckBasic truckLogistic truckFish truckGas
T=${TMPDIR:-/tmp}
one() {     # folder, model, livery, title, sprite name, game folder, length, width, scale, size on the canvas, foot's height on it
  "$PY" $1/build_$2.py --livery $3 --samples ${SAMPLES:-16} $EXTRA || return 1
  [ -z "$5" ] || "$PY" kit/render_sprites.py --blend $1/out/$3/$2.blend --collection Car --base $5 --out ../Models/traffic/$6 --info $1/out/sprites --length $7 --width $8 --scale $9 --fill ${10:-240} --foot ${11:-180} --samples 64 || return 1
  [ -n "$EXTRA" ] || "$PY" kit/sheet.py $1/out/$3 $1/out/$3/sheet.png "$4"
}
for l in "$@"; do case $l in
  greyRb1)      one odyssey-rb1 odyssey_rb1 grey "Honda Odyssey Absolute（RB1）灰模" ;;
  greyOdyssey)  one odyssey-rb3 odyssey grey "Honda Odyssey Absolute（RB3）灰模" ;;
  greyHrv)      one hrv hrv grey "Honda HR-V 灰模" ;;
  greyHiace)    one hiace hiace grey "Toyota HiAce 客貨車灰模" ;;
  iceSoftee)    one icecream icecream softee "富豪雪糕車（Ford Transit）Mobile Softee" iceCream icecream 4.715 1.974 0.0852 ;;
  truckBasic)   one truck truck basic "Isuzu NPR 5.5 噸 藍色鋼密斗連尾板" basicTruck truck 5.985 2.180 0.1035 ;;
  truckLogistic) one truck truck logistic "Isuzu NPR 5.5 噸 香城運輸有限公司" logisticTruck truck 5.985 2.180 0.1035 ;;
  truckFish)    one truck truck fish "Isuzu NPR 5.5 噸 魚車" fishTruck truck 5.985 2.180 0.1035 ;;
  truckGas)     one truck truck gas "Isuzu NPR 5.5 噸 石油氣車" gasTruck truck 5.985 2.180 0.1035 ;;
  greyFish)     one truck truck greyFish "Isuzu NPR 5.5 噸 魚車斗 灰模" ;;
  greySteel)    one truck truck greySteel "Isuzu NPR 5.5 噸 鋼密斗連尾板 灰模" ;;
  greyAlu)      one truck truck greyAlu "Isuzu NPR 5.5 噸 鋁框密斗 灰模" ;;
  greyGas)      one truck truck greyGas "Isuzu NPR 5.5 噸 石油氣車斗 灰模" ;;
  tramGreen) one tram tram green "香港電車 綠色標準車身" tram_green_ ../tramways 8.890 1.981 0.1617 205 200 ;;
  tramHss) one tram tram hss "香港電車 香城模擬器" tram_hss_ ../tramways 8.890 1.981 0.1617 205 200 ;;
  tramLan) one tram tram lan "香港電車 Lan 生日快樂" tram_lan_ ../tramways 8.890 1.981 0.1617 205 200 ;;
  tramNightday) one tram tram nightday "香港電車 日夜都繽週" tram_nightday_ ../tramways 8.890 1.981 0.1617 205 200 ;;
  greyTram)     one tram tram grey "香港電車（1987 年翻新款）灰模" ;;
  greyIce)      one icecream icecream grey "富豪雪糕車（Ford Transit）灰模" ;;
  odysseyGreen) one odyssey-rb1 odyssey_rb1 green "Honda Odyssey Absolute（RB1）森林綠 TF 9853" odyssey car 4.770 1.800 0.0836 ;;
  odysseyPearl) one odyssey-rb3 odyssey pearl "Honda Odyssey Absolute（RB3）珍珠白" odyssey2 car 4.800 1.800 0.084 ;;
  hrvWhite)     one hrv hrv white "Honda HR-V 白色" hrv car 4.335 1.790 0.078 ;;
  vanWhite)     one hiace hiace white "Toyota HiAce 客貨車 白色" plainVan van 4.695 1.695 0.0825 ;;
  vanSilver)    one hiace hiace silver "Toyota HiAce 客貨車 銀色" silverVan van 4.695 1.695 0.0825 ;;
  vanGarden)    one hiace hiace garden "Toyota HiAce 客貨車 嘉頓麵包" gardenVan van 4.695 1.695 0.0825 ;;
  vanNamkee)    one hiace hiace namkee "Toyota HiAce 客貨車 南記粉麵" namkeeVan van 4.695 1.695 0.0825 ;;
esac > "$T/$l.log" 2>&1 || echo "failed: $l"; done
rm -f */out/*/*.blend1

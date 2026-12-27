// 素材大典: everything on the page but the buses (whose list, figures and names build.mjs reads from the game) - which model and
// which picture each has, and the names the game does not give (the trams' liveries, the other traffic). A name or a blurb:
// { zhHant, en, ja }; 台灣中文 is made from zhHant by zh-tw.js unless zhTW is given.
const V = 'vehicle-models-draft';

// the trams, TRAM_LIVERIES' order (tram-lines.js TRAM_SERVICE has their figures)
export const TRAMS = [
  ['green', { zhHant: '綠色電車', en: 'Green tram', ja: '緑の路面電車' }, { zhHant: '叮叮最經典嘅墨綠色車身：窄身、雙層，成個香城都認得。', zhTW: '叮叮車最經典的墨綠色車身：窄身、雙層，全香城都認得。', en: 'The ding ding\'s classic dark green: narrow, double-decked, and known to everyone in Heung Shing.', ja: 'おなじみの深緑の車体。細身の2階建てで、香城の誰もが知っている「叮叮」。' }],
  ['hss', { zhHant: '香城模擬器廣告電車', en: 'Heung Shing Simulator advert tram', ja: '香城シミュレーターの広告電車' }, { zhHant: '成架包住《香城模擬器》廣告嘅電車。', zhTW: '整輛包著《香城模擬器》廣告的電車。', en: 'A tram wrapped from end to end in the game\'s own advert.', ja: '車体全体に本作の広告をまとった電車。' }],
  ['lan', { zhHant: 'Lan 廣告電車', en: 'Lan advert tram', ja: 'Lan の広告電車' }, { zhHant: '以 Lan 做主角嘅廣告電車，車窗照樣睇到出面。', zhTW: '以 Lan 為主角的廣告電車，車窗一樣看得到外面。', en: 'An advert tram starring Lan, with its windows left clear.', ja: 'Lan が主役の広告電車。窓はそのまま残してある。' }],
  ['nightday', { zhHant: '日夜都繽週廣告電車', en: 'Night & Day advert tram', ja: '「日夜都繽週」の広告電車' }, { zhHant: '「日夜都繽週」廣告電車，半邊日頭、半邊夜晚。', zhTW: '「日夜都繽週」廣告電車，一半白天、一半夜晚。', en: 'An advert tram, half of it day and half night.', ja: '半分が昼、半分が夜の広告電車。' }],
].map(([id, name, desc]) => ({ id: `tram_${id}`, name, desc, picture: `Models/tramways/tram_${id}_SW.png`, model: `${V}/tram/out/${id}/tram_${id}.glb` }));

// the metro's designs (metro.js METRO_TRAIN_DESIGNS): its car with a cab, and the middle one
const M = `${V}/metro`;
const own = (dir, id) => [`${M}/${dir}/out/mtr/${id}_cab.glb`, `${M}/${dir}/out/mtr/${id}_mid.glb`];
export const METRO_MODELS = {
  m: [`${M}/mtr-a01/A01A_G02.glb`, `${M}/mtr-a01/A01C_G02.glb`],
  k: [`${M}/kcr-e44/KCR144_Y01.glb`, `${M}/kcr-e44/KCR244_Y01.glb`],
  mtrain: own('mtr-m-refurb', 'mtrain'), tcl: own('mtr-tung-chung', 'tcl'), ael: own('mtr-airport-express', 'ael'),
  sp1900: own('mtr-sp1900', 'sp1900'), ktrain: own('mtr-k-train', 'ktrain'), disney: own('mtr-disney', 'disney'),
  ctrain: own('mtr-c-train', 'ctrain'), strain: own('mtr-s-train', 'strain'), rtrain: own('mtr-r-train', 'rtrain'), qtrain: own('mtr-q-train', 'qtrain'),
};
export const metroPicture = (id, part) => `Models/metroTrain/car_${id === 'm' ? '' : `${id}_`}rise_${part === 'cab' ? 'cabNear' : 'mid'}.png`;

// the light rail's designs (light-rail-lines.js LIGHT_RAIL_DESIGNS): the car with its doors on the left, and the one with them
// on the right that runs behind it
const L = `${V}/lightrail/out`;
export const LIGHT_RAIL_MODELS = {
  comeng1988: 'orange/lrv_comeng', kawasaki1992: 'orange/lrv_kawasaki', comengKcr: 'kcr/lrv_comeng', goninanKcr: 'kcr/lrv_goninan',
  kawasakiKcr: 'kcr/lrv_kawasaki', phase4Mtr: 'mtr/lrv_phase4', comengRefurb: 'mtr/lrv_refurb', phase5Mtr: 'mtr/lrv_phase5',
};
export const lightRailModel = (id, side) => `${L}/${LIGHT_RAIL_MODELS[id]}${side === 'right' ? '_R' : ''}.glb`;
export const lightRailPicture = (id, side) => `Models/lightRail/lrv_${id}_${side === 'right' ? 'm_' : ''}${side === 'right' ? 'fall' : 'rise'}_front.png`;

// the rest of the traffic (traffic-visuals.js): its sprite, its real make
const other = (group, id, sprite, model, make, name, desc) => ({ group, id, make, name, desc, picture: `Models/traffic/${sprite}SW.png`, model: `${V}/${model}.glb` });
const T = (zhHant, en, ja, zhTW) => ({ zhHant, en, ja, ...(zhTW ? { zhTW } : {}) });
export const OTHERS = [
  other('taxi', 'taxi_red', 'taxi/redTaxi', 'crown-comfort/out/red/taxi_red', 'Toyota Crown Comfort', T('市區的士（紅色）', 'Urban taxi (red)', '市区タクシー（赤）', '市區計程車（紅色）'),
    T('紅色車身銀色車頂，港島、九龍、新界差唔多周圍都去得。', 'Red with a silver roof, free to go almost anywhere in the city.', '赤い車体に銀の屋根。ほぼどこへでも行ける市区タクシー。', '紅色車身配銀色車頂，港島、九龍、新界幾乎都能去。')),
  other('taxi', 'taxi_green', 'taxi/greenTaxi', 'crown-comfort/out/green/taxi_green', 'Toyota Crown Comfort', T('新界的士（綠色）', 'New Territories taxi (green)', '新界タクシー（緑）', '新界計程車（綠色）'),
    T('綠色車身銀色車頂，喺新界北同西北嘅地圖最多見。', 'Green with a silver roof, seen most on the northern and north-western New Territories maps.', '緑の車体に銀の屋根。新界の北部・北西部のマップでよく見かける。', '綠色車身配銀色車頂，在新界北與西北的地圖最常見。')),
  other('taxi', 'taxi_blue', 'taxi/blueTaxi', 'crown-comfort/out/blue/taxi_blue', 'Toyota Crown Comfort', T('大嶼山的士（藍色）', 'Lantau taxi (blue)', '大嶼山タクシー（青）', '大嶼山計程車（藍色）'),
    T('藍色車身，淨係行大嶼山。', 'Blue, and only on Lantau.', '青い車体。大嶼山だけを走る。', '藍色車身，只在大嶼山行駛。')),
  other('minibus', 'minibus_green', 'minibus/greenMinibus', 'coaster/out/greenNew/coaster_greenNew', 'Toyota Coaster', T('綠色專線小巴（新款）', 'Green minibus (new)', '緑のミニバス（新型）'),
    T('綠頂新款小巴，19 座，路線牌有路線號碼。', 'The current 19-seat minibus with a green roof and its route number up front.', '緑屋根の新型19人乗り。方向幕に路線番号が出る。', '綠頂新款小巴，19 座，路線牌有路線號碼。')),
  other('minibus', 'minibus_red1', 'minibus/redMinibus1', 'coaster/out/redNew/coaster_redNew', 'Toyota Coaster', T('紅色小巴（新款）', 'Red minibus (new)', '赤いミニバス（新型）'),
    T('紅頂新款小巴，19 座，擋風玻璃擺滿目的地牌。', 'The current 19-seat minibus with a red roof, its windscreen full of destination boards.', '赤屋根の新型19人乗り。フロントガラスには行き先の札がずらり。', '紅頂新款小巴，19 座，擋風玻璃擺滿目的地牌。')),
  other('minibus', 'minibus_green2', 'minibus/greenMinibus2', 'coaster/out/greenOld/coaster_greenOld', 'Toyota Coaster', T('綠色專線小巴（舊款）', 'Green minibus (old)', '緑のミニバス（旧型）'),
    T('舊款 16 座綠色小巴。', 'The older 16-seat green minibus.', '旧型16人乗りの緑のミニバス。')),
  other('minibus', 'minibus_red2', 'minibus/redMinibus2', 'coaster/out/redOld/coaster_redOld', 'Toyota Coaster', T('紅色小巴（舊款）', 'Red minibus (old)', '赤いミニバス（旧型）'),
    T('舊款 16 座紅色小巴。', 'The older 16-seat red minibus.', '旧型16人乗りの赤いミニバス。')),
  other('minibus', 'school_bus1', 'minibus/schoolMinibus1', 'coaster/out/schoolNew/coaster_schoolNew', 'Toyota Coaster', T('學校小巴（新款）', 'School minibus (new)', 'スクールバス（新型）'),
    T('返學放學時間先見到嘅校巴，車頂冇路線牌。', 'A school run minibus, out only when school starts and ends; no destination box on the roof.', '登下校の時間だけ走るスクールバス。屋根に方向幕がない。', '上學放學時間才看得到的校車，車頂沒有路線牌。')),
  other('minibus', 'school_bus2', 'minibus/schoolMinibus2', 'coaster/out/schoolOld/coaster_schoolOld', 'Toyota Coaster', T('學校小巴（舊款）', 'School minibus (old)', 'スクールバス（旧型）'),
    T('舊款車身嘅校巴。', 'The same school run, in the older body.', '旧型車体のスクールバス。', '舊款車身的校車。')),
  other('car', 'car_hrv', 'car/hrv', 'hrv/out/white/hrv_white', 'Honda HR-V', T('白色私家車', 'White car', '白い乗用車', '白色轎車'),
    T('街上最多見嘅一款私家車。', 'The commonest car on the streets.', '街でいちばんよく見かける乗用車。', '街上最常見的一款轎車。')),
  other('car', 'car_odyssey', 'car/odyssey', 'odyssey-rb1/out/green/odyssey_rb1_green', 'Honda Odyssey Absolute (RB1)', T('森林綠 Odyssey', 'Forest green Odyssey', 'フォレストグリーンのオデッセイ'),
    T('森林綠色七人車，喺太陽底下特別閃。', 'A forest green people carrier that comes alive in the sun.', '日差しの下で映えるフォレストグリーンの7人乗り。', '森林綠色七人座，在陽光下特別亮。')),
  other('car', 'car_odyssey2', 'car/odyssey2', 'odyssey-rb3/out/pearl/odyssey_pearl', 'Honda Odyssey Absolute (RB3)', T('珍珠白 Odyssey', 'Pearl white Odyssey', 'パールホワイトのオデッセイ'),
    T('珍珠白色七人車，下一代車身。', 'The next generation, in pearl white.', '次の世代の車体、パールホワイト。', '珍珠白色七人座，下一代車身。')),
  other('van', 'van_plain', 'van/plainVan', 'hiace/out/white/hiace_white', 'Toyota HiAce', T('白色客貨車', 'White van', '白いバン', '白色廂型車'),
    T('乜都送、周圍都停嘅客貨車。', 'The white van that delivers everything and stops everywhere.', '何でも運び、どこにでも停まる白いバン。', '什麼都送、到處都停的廂型車。')),
  other('van', 'van_silver', 'van/silverVan', 'hiace/out/silver/hiace_silver', 'Toyota HiAce', T('銀色客貨車', 'Silver van', '銀のバン', '銀色廂型車'),
    T('銀色車身嘅客貨車。', 'The same van in silver.', '銀色のバン。', '銀色車身的廂型車。')),
  other('van', 'van_garden', 'van/gardenVan', 'hiace/out/garden/hiace_garden', 'Toyota HiAce', T('麵包公司客貨車', 'Bakery van', 'パン屋のバン', '麵包公司廂型車'),
    T('一早送麵包去各區舖頭。', 'Out early with bread for the shops.', '朝早くから各地区の店へパンを届ける。', '一大早送麵包到各區商店。')),
  other('van', 'van_namkee', 'van/namkeeVan', 'hiace/out/namkee/hiace_namkee', 'Toyota HiAce', T('粉麵公司客貨車', 'Noodle van', '麺屋のバン', '粉麵公司廂型車'),
    T('送粉麵去茶餐廳嘅客貨車。', 'Takes noodles to the cafés.', '茶餐廳へ麺を届けるバン。', '送粉麵到茶餐廳的廂型車。')),
  other('truck', 'truck_basic', 'truck/basicTruck', 'truck/out/basic/truck_basic', 'Isuzu NPR', T('密斗貨車', 'Box truck', '箱型トラック', '廂式貨車'),
    T('5.5 噸鋼密斗貨車，車尾有尾板。', 'A 5.5-tonne truck with a steel box and a tail lift.', '鋼製の箱にテールゲートリフトを付けた5.5トン車。', '5.5 噸鋼製廂式貨車，車尾有升降尾門。')),
  other('truck', 'truck_logistic', 'truck/logisticTruck', 'truck/out/logistic/truck_logistic', 'Isuzu NPR', T('物流貨車', 'Logistics truck', '物流トラック'),
    T('鋁框密斗嘅物流貨車。', 'A logistics truck with an aluminium-framed box.', 'アルミ枠の箱を載せた物流トラック。', '鋁框車廂的物流貨車。')),
  other('truck', 'truck_fish', 'truck/fishTruck', 'truck/out/fish/truck_fish', 'Isuzu NPR', T('魚車', 'Fish truck', '鮮魚トラック'),
    T('運海鮮嘅貨車，天未光就去避風塘排隊攞魚。', 'Carries live seafood, and queues at the typhoon shelters before dawn.', '鮮魚を運ぶトラック。夜明け前から避風塘に並ぶ。', '運海鮮的貨車，天還沒亮就到避風塘排隊拿魚。')),
  other('truck', 'truck_gas', 'truck/gasTruck', 'truck/out/gas/truck_gas', 'Isuzu NPR', T('石油氣車', 'Gas cylinder truck', 'LPガス配送車', '瓦斯車'),
    T('車斗企滿石油氣樽，車身寫住「不准吸煙」。', 'A bed full of gas cylinders, with "no smoking" on the boards.', '荷台にガスボンベがびっしり。「禁煙」の表示付き。', '車斗站滿瓦斯桶，車身寫著「不准吸煙」。')),
  other('icecream', 'icecream_van', 'icecream/iceCream', 'icecream/out/softee/icecream_softee', 'Ford Transit', T('雪糕車', 'Ice cream van', 'アイスクリームカー', '冰淇淋車'),
    T('聽到首歌就知佢嚟咗。', 'You hear the tune before you see it.', 'あの曲が聞こえたら、すぐそこまで来ている。', '聽到那首歌就知道它來了。')),
];

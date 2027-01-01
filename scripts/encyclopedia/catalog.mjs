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

// the boats: [length, beam] in metres as each was modelled (vehicle-models-draft/boats/README.md), the height is the model's own
// above the water. `lighten`: detail smaller than this share of her is left out (the Jumbo's carvings). What glows after dark (boat_look.py, ship_night.py), by the material's name: colour and strength.
const B = `${V}/boats/out`;
const LAMPS = { bulb: [[1, .74, .38], 5], lamp: [[1, .86, .58], 4], enamel: [[1, .78, .45], .4], navred: [[1, .03, .015], 4], navgreen: [[.02, 1, .22], 3], glass: [[1, .62, .26], .8] };
const YACHT_LAMPS = { ...LAMPS, glass: [[1, .70, .38], .8], pane: [[1, .70, .38], .8], pool: [[.10, .65, .85], .9], soffit: [[1, .72, .42], .5] };
const JUMBO_LAMPS = { bulb: [[1, .62, .15], 2.6], globe: [[1, .74, .36], 2], amber: [[1, .46, .08], 1.7], glowred: [[1, .12, .03], 2.4], jumbo: [[.22, 1, .27], 1.5], zhen: [[1, .30, .26], 1.9], zhenedge: [[1, .03, .05], 1.5],
  blind: [[1, .70, .36], .5], pane: [[1, .60, .24], .5], glass: [[1, .50, .14], .3], cap: [[1, .74, .42], .55], letter: [[1, .74, .30], .7], kitchen: [[.74, .95, .93], .85], kitchen2: [[.70, .92, .90], .5], kitchen3: [[.60, .82, .80], .2], tubelight: [[.95, 1, 1], 3] };
const boat = (group, id, liveries, size, name, desc, more = {}) => ({ group, id, size, name, desc, lamps: LAMPS, ...more,
  liveries: liveries.map(([base, sprite, model, label]) => ({ base, name: label || null, picture: sprite.includes('/') ? sprite : `Models/typhoonShelter/ts_${sprite}_a.png`, model: model.includes('/') ? model : `${B}/${model}.glb` })) });
export const BOATS = [
  boat('harbour', 'boat_star_ferry', [['boat_star_ferry', 'starFerry', 'starferry_day']], [36.8, 9.2], T('天星小輪', 'Star Ferry', 'スターフェリー'),
    T('五六十年代款式嘅綠白雙層渡海小輪，兩頭一樣尖，去到對岸唔使掉頭。入夜甲板掛起一串串燈泡。', 'The green and white double-decker of the 1950s and 60s, the same at both ends, so she never turns round. Strings of bulbs light her decks at night.', '1950〜60年代型の緑と白の2層渡し船。前後が同じ形なので、対岸で向きを変えずに折り返す。夜は甲板に電球が連なる。', '五、六〇年代款式的綠白雙層渡海小輪，兩端一樣尖，到對岸不必掉頭。入夜後甲板掛起一串串燈泡。'), { ferry: true }),
  boat('harbour', 'boat_jetfoil', [['boat_jetfoil', 'jetfoil1', 'jetfoil_day']], [27.4, 8.7], T('噴射水翼船「海燕」', 'Jetfoil', 'ジェットフォイル「海燕」'),
    T('行港澳航線嘅紅色快船。泊岸時船身貼水，出到海靠水底嘅翼升起成隻船，只剩支架同船翼留喺水入面，拖住一條長長嘅白浪。', 'The red express of the Macau run. She lies on her hull at the pier; out at sea her foils lift her clear of the water and she flies, trailing a long white wake.', 'マカオ航路の赤い高速船。岸では船体を水に浮かべ、沖に出ると水中翼で船体を持ち上げ、長い白波を引いて走る。', '行駛港澳航線的紅色快船。靠岸時船身貼水，出海後靠水中翼抬起整艘船，只剩支架與水翼留在水中，拖著一道長長的白浪。'), { jetfoil: true }),
  boat('harbour', 'boat_jumbo', [['boat_jumbo', 'floatingRestaurant1', `${V}/jumbo/out/jumbo_day.glb`]], [75.7, 20.6], T('珍寶海鮮舫', 'Jumbo Floating Restaurant', '珍寶（ジャンボ）海上レストラン', '珍寶海鮮舫'),
    T('三層高嘅海上酒家，金龍紅柱，頂樓仲有座塔。海面邊度都泊得，後面係廚房，入夜成隻船金碧輝煌。', 'Three floors of restaurant afloat, all gold and red, with a pagoda on the roof and the kitchens behind. Moor her anywhere at sea; at night she blazes with light.', '金と赤に飾られた3階建ての海上レストラン。屋上には塔、裏には厨房。海のどこにでも停泊でき、夜はまばゆく輝く。', '三層樓高的海上餐廳，金碧紅柱，頂樓還有一座塔。海面哪裡都能停泊，後面是廚房，入夜後整艘船金碧輝煌。'), { lamps: JUMBO_LAMPS, front: [0, 1], lighten: 0.0004 }),
  boat('cargo', 'boat_container_ship', [['boat_container_ship', 'Models/vessels/cargoShip01-FullLoad-SE_fixed.png', 'containership_day_full']], [334, 48.4], T('貨櫃船「香城海運」', 'Container ship, Heung Shing Line', 'コンテナ船「香城海運」'),
    T('334 米長嘅巨輪，泊貨櫃碼頭上落貨，有滿載、半載同空船三個樣。遊戲入面用真實大細，差唔多 17 格長，慢慢打橫埋岸。', 'A 334 m giant that berths at the container port, fully laden, half laden or empty. In the game she keeps her true size, nearly 17 tiles, and is eased sideways on to the quay.', '全長334mの巨大船。コンテナ埠頭で荷役をし、満載・半載・空の3つの姿がある。ゲームでも実寸で、長さは約17マス。横向きにゆっくり接岸する。', '334 公尺長的巨輪，停靠貨櫃碼頭裝卸，有滿載、半載與空船三種樣貌。遊戲中採用真實大小，將近 17 格長，慢慢橫向靠岸。')),
  boat('cargo', 'boat_tanker', [['boat_tanker', 'oilTanker1', 'tanker_day']], [170.7, 21.6], T('舊式油輪「香城之光」', 'Old oil tanker Light of Heung Shing', '古い石油タンカー「香城之光」'),
    T('五十年代款式嘅油輪，駕駛樓喺船中間，機房同煙囪喺船尾。間中到訪，喺海中心拋錨過夜，約 8 格半長。', 'A tanker of the 1950s, her bridge amidships and her engines and funnel aft. She calls now and then and anchors overnight out at sea, eight and a half tiles long.', '1950年代型のタンカー。船橋は中央、機関と煙突は船尾にある。ときどき来訪し、沖合に錨を下ろして夜を過ごす。長さは約8マス半。', '五〇年代款式的油輪，駕駛樓在船身中間，機艙與煙囪在船尾。偶爾到訪，在海中央下錨過夜，約 8 格半長。')),
  boat('fishing', 'boat_seiner', [['boat_seiner', 'fishingBoat1', 'seiner_day']], [26, 6.5], T('圍網燈光船', 'Light purse seiner', '灯船巻き網船'),
    T('傍晚出海，著起成排集魚燈引魚入網，照到海水發綠，天光前返港。', 'Out at dusk, she draws the fish with rows of lamps that turn the water green, and is home before dawn.', '夕方に出漁し、並んだ集魚灯で魚を集める。海は緑に光り、夜明け前に帰港する。', '傍晚出海，點亮成排集魚燈引魚入網，把海水照成綠色，天亮前返港。')),
  boat('fishing', 'boat_gillnetter', [['boat_gillnetter', 'fishingBoat2', 'gillnetter_day']], [14, 4.36], T('刺網漁船', 'Gill netter', '刺し網漁船'),
    T('最細隻嘅漁船，14 米，甲板堆滿漁網同膠桶。傍晚落網，天光前返。', 'The smallest of the fishing boats at 14 m, her deck piled with nets and barrels. She sets her nets at dusk and is back before dawn.', 'いちばん小さい14mの漁船。甲板には網と樽が積まれている。夕方に網を入れ、夜明け前に戻る。', '最小的漁船，14 公尺，甲板堆滿漁網與塑膠桶。傍晚下網，天亮前返港。')),
  boat('fishing', 'boat_shrimp', [['boat_shrimp', 'fishingBoat3', 'shrimp_day']], [28, 6.84], T('蝦拖', 'Shrimp trawler', 'エビ漁船'),
    T('兩邊長長嘅吊臂掛住拖網，入港就豎起。下晝出海，5 至 8 月休漁期留喺港。', 'Her nets hang from two long arms, hoisted when she comes into port. She sails in the afternoon and stays in for the fishing moratorium, May to August.', '左右の長い腕に網を吊り、港では腕を立てておく。午後に出漁し、5〜8月の休漁期は港にとどまる。', '兩側長長的吊臂掛著拖網，入港時豎起。下午出海，5 至 8 月休漁期留在港內。')),
  boat('fishing', 'boat_trawler', [['boat_trawler', 'fishingBoat4', 'trawler_day']], [32, 7.36], T('拖網漁船', 'Stern trawler', '底引き網漁船'),
    T('最大隻嘅漁船，32 米鋼船身，船尾有網架。下晝出海，休漁期留港。', 'The largest of the fishing boats: a 32 m steel hull with a net gantry at the stern. She sails in the afternoon and keeps to port in the moratorium.', '最も大きい漁船。32mの鋼船で、船尾に網を引くやぐらがある。午後に出漁し、休漁期は港にいる。', '最大的漁船，32 公尺鋼製船身，船尾有網架。下午出海，休漁期留港。')),
  boat('harbour', 'boat_sampan', [['boat_sampan_blue', 'sanpan1', 'sanpan1_day', '淺藍 Light blue'], ['boat_sampan_white', 'sanpan3', 'sanpan3_day', '白 White']], [6.9, 2.5], T('舢舨', 'Sampan', 'サンパン'),
    T('避風塘入面嘅交通艇，唔夠 7 米長，船尾一部掛機。喺登岸梯級同漁船之間接送船員，又幫手卸魚。', 'The runabouts of the typhoon shelter, under 7 m, with an outboard on the stern. They carry crews between the landing steps and the fishing boats, and help land the catch.', '避難港の足になる小舟。長さは7m足らずで、船尾に船外機を付ける。上陸用の階段と漁船の間で乗組員を運び、水揚げも手伝う。', '避風塘裡的交通艇，不到 7 公尺長，船尾一具舷外機。在登岸階梯與漁船之間接送船員，也幫忙卸魚。')),
  boat('sail', 'boat_junk', [['boat_junk', 'redJunk', 'junk_day']], [19.2, 5.4], T('紅帆船「香城號」', 'Red-sailed junk Heung Shing', '赤い帆の「香城號」'),
    T('三桅紅帆觀光船，帆上仲有補丁。日頭沿岸慢駛，掛燈先返，全城得一艘。', 'A three-masted sightseeing junk, her red sails patched. She tours the shore by day and comes home by lamplight; the city has just the one.', '継ぎの当たった赤い帆を張る3本マストの観光船。昼は海岸を巡り、灯りをともして帰る。市内に1隻だけ。', '三桅紅帆觀光船，帆上還有補丁。白天沿岸慢駛，點燈後才返航，全市只有一艘。')),
  boat('sail', 'boat_ketch', [['boat_ketch', 'sailboat1', 'ketch_day']], [18.5, 4.7], T('雙桅帆船「海風」', 'Two-masted ketch Sea Breeze', '2本マストの帆船「海風」'),
    T('白船身、柚木甲板，張起全部帆出海。', 'A white hull, teak decks and every sail set.', '白い船体にチークの甲板。すべての帆を張って走る。', '白色船身、柚木甲板，張滿帆出海。')),
  boat('sail', 'boat_sloop', [['boat_sloop', 'sailboat2', 'sloop_day']], [24.6, 6.32], T('單桅帆船「追風」', 'Single-masted sloop Windchaser', '1本マストの帆船「追風」'),
    T('支桅離水 31 米，過唔到橋底，所以唔會泊喺要過橋嘅避風塘泊位。', 'Her mast stands 31 m above the water and will not go under a bridge, so she never berths behind one.', 'マストは水面から31m。橋の下を通れないため、橋の奥の泊地には入らない。', '桅杆離水 31 公尺，無法從橋下通過，所以不會停在需要過橋的泊位。')),
  boat('yacht', 'boat_motor_yacht', [['boat_motor_yacht_white', 'speedboat1', 'yacht_day', '白 White'], ['boat_motor_yacht_navy', 'speedboat2', 'yacht_day_navy', '深藍 Navy']], [22.35, 5.49], T('飛橋遊艇', 'Flybridge motor yacht', 'フライブリッジヨット'),
    T('22 米飛橋遊艇，有白色同深藍色。避風塘用途容許遊艇就會見到。', 'A 22 m flybridge yacht in white or dark blue, seen in typhoon shelters whose use allows yachts.', '22mのフライブリッジヨット。白と紺の2色。ヨットを受け入れる避難港で見られる。', '22 公尺飛橋遊艇，有白色與深藍色。避風塘用途容許遊艇時就會看到。'), { lamps: YACHT_LAMPS }),
  boat('yacht', 'boat_speedboat', [['boat_speedboat', 'speedboat4', 'speedboat4_day']], [7, 2.5], T('開篷快艇', 'Open speedboat', 'オープンボート'),
    T('7 米白色快艇，軚盤喺前面，船尾一部大掛機。避風塘用途容許遊艇就會見到。', 'A 7 m white speedboat, her wheel well forward and one big outboard astern, seen in typhoon shelters whose use allows yachts.', '全長7mの白いボート。前寄りに舵輪、船尾に大きな船外機が1基。ヨットを受け入れる避難港で見られる。', '7 公尺白色快艇，方向盤在前方，船尾一具大型舷外機。避風塘用途容許遊艇時就會看到。')),
  boat('yacht', 'boat_superyacht', [['boat_superyacht', 'superYacht1', 'superyacht_day']], [60, 11], T('超級遊艇「雲海」', 'Superyacht Sea of Clouds', '超大型ヨット「雲海」'),
    T('60 米長嘅訪客，隔一兩個月先嚟一次，過一兩晚就走。船頭甲板有曬太陽位，上層仲有個浸浴池。', 'A 60 m visitor who calls every month or two and stays a night or two, with a sun deck forward and a pool up top.', '全長60mの来訪者。1〜2か月に一度やって来て、1〜2泊して去る。船首にサンデッキ、上の甲板にはプールがある。', '60 公尺長的訪客，每隔一兩個月才來一次，停留一兩晚就離開。船頭甲板可以曬太陽，上層還有一座浸浴池。'), { lamps: YACHT_LAMPS }),
];

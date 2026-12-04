// ── Map District Naming ─────────────────────────────────────────────────────
//
// Real terrain uses researched locality anchors in the terrain's HK1980 grid.
// This is a locality naming layer, not an administrative boundary map. Fictional
// terrain keeps the seeded 18-district layout. Player district signs take priority.

const HK_DISTRICTS = [
  { zh: '中西區', en: 'Central and Western' },
  { zh: '灣仔區', en: 'Wan Chai' },
  { zh: '東區', en: 'Eastern' },
  { zh: '南區', en: 'Southern' },
  { zh: '油尖旺區', en: 'Yau Tsim Mong' },
  { zh: '深水埗區', en: 'Sham Shui Po' },
  { zh: '九龍城區', en: 'Kowloon City' },
  { zh: '黃大仙區', en: 'Wong Tai Sin' },
  { zh: '觀塘區', en: 'Kwun Tong' },
  { zh: '葵青區', en: 'Kwai Tsing' },
  { zh: '荃灣區', en: 'Tsuen Wan' },
  { zh: '屯門區', en: 'Tuen Mun' },
  { zh: '元朗區', en: 'Yuen Long' },
  { zh: '北區', en: 'North' },
  { zh: '大埔區', en: 'Tai Po' },
  { zh: '沙田區', en: 'Sha Tin' },
  { zh: '西貢區', en: 'Sai Kung' },
  { zh: '離島區', en: 'Islands' },
];

let baseCityDistrictsCache = null;
let baseCityDistrictsCacheSeedKey = null;
let baseCityDistrictCandidatesCache = null;

function getBaseCityDistrictSeedKey() {
  return typeof currentSeed !== 'undefined' && currentSeed ? String(currentSeed) : 'default';
}

function getCityGeographicReference() {
  const metadata = typeof currentTerrainMetadata !== 'undefined' ? currentTerrainMetadata : null;
  const features = Array.isArray(metadata?.features) ? metadata.features : [];
  const districtFeature = features.find((feature) => /^hk-district:/.test(feature));
  // Older city saves have the preset id in their seed, even without terrain metadata.
  const districtId = districtFeature?.slice(12)
    || (!metadata ? getBaseCityDistrictSeedKey().match(/^hk-district:([^:]+):/)?.[1] : null);
  const district = typeof HK_DISTRICT_MAPS !== 'undefined'
    ? HK_DISTRICT_MAPS.find((entry) => entry.id === districtId) : null;
  if (district) return { key: district.id, westE: district.centre.e - 2560, northN: district.centre.n + 2560, turns: 0, mirror: false };
  const sample = features.find((feature) => /^hk-sample:/.test(feature))?.match(/^hk-sample:(\d+),(\d+),([0-3])(m?)$/);
  const overview = typeof HK_DISTRICT_OVERVIEW !== 'undefined' ? HK_DISTRICT_OVERVIEW : null;
  if (sample && overview) return {
    key: sample[0], westE: overview.westE + Number(sample[1]) * 20,
    northN: overview.northN - Number(sample[2]) * 20, turns: Number(sample[3]), mirror: !!sample[4],
  };
  const territory = metadata?.profileType === 'territory' || metadata?.profileType === 'hong-kong-full';
  if (territory && overview) return { key: 'territory', westE: overview.westE, northN: overview.northN, turns: 0, mirror: false };
  return null;
}

function projectHkLocalityToTile(locality, reference) {
  const sourceRow = (reference.northN - locality.n) / 20 - 0.5;
  const sourceCol = (locality.e - reference.westE) / 20 - 0.5;
  const last = 255;
  let row = sourceRow, col = sourceCol;
  // Inverse of sampleHkTerrain's rotation/mirror, independent of camera rotation.
  if (reference.turns === 1) { row = last - sourceCol; col = sourceRow; }
  else if (reference.turns === 2) { row = last - sourceRow; col = last - sourceCol; }
  else if (reference.turns === 3) { row = sourceCol; col = last - sourceRow; }
  if (reference.mirror) col = last - col;
  return { ...locality, zhRoot: locality.zh, row, col, sourceId: `real:${locality.zh}` };
}

function buildBaseCityDistricts(seedKey) {
  const random = typeof createRandom === 'function' ? createRandom(`${seedKey}:hk-districts`) : Math.random;
  const shuffled = HK_DISTRICTS.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const width = typeof MAP_WIDTH === 'number' ? MAP_WIDTH : 256;
  const height = typeof MAP_HEIGHT === 'number' ? MAP_HEIGHT : 256;
  const margin = 0.08;
  return shuffled.map((district) => ({
    zh: district.zh,
    en: district.en,
    zhRoot: district.zh.replace(/區$/, ''),
    row: Math.round((margin + random() * (1 - margin * 2)) * height),
    col: Math.round((margin + random() * (1 - margin * 2)) * width),
  }));
}

function getBaseCityDistricts() {
  const reference = getCityGeographicReference();
  const seedKey = `${getBaseCityDistrictSeedKey()}:${reference?.key || 'fictional'}:${MAP_WIDTH}:${MAP_HEIGHT}`;
  if (!baseCityDistrictsCache || baseCityDistrictsCacheSeedKey !== seedKey) {
    baseCityDistrictCandidatesCache = reference
      ? HK_REAL_LOCALITIES.map((locality) => projectHkLocalityToTile(locality, reference))
      : buildBaseCityDistricts(getBaseCityDistrictSeedKey());
    baseCityDistrictsCache = baseCityDistrictCandidatesCache.filter((locality) => locality.row >= 0 && locality.row < MAP_HEIGHT && locality.col >= 0 && locality.col < MAP_WIDTH);
    baseCityDistrictsCacheSeedKey = seedKey;
  }
  return baseCityDistrictsCache;
}

function getNearestBaseCityDistrict(row, col) {
  getBaseCityDistricts();
  // A real map may cut through a locality whose centre is just outside its
  // border. Keep that anchor for naming, but do not draw off-map minimap labels.
  const districts = baseCityDistrictCandidatesCache;
  let nearest = districts[0];
  let nearestDistance = Infinity;
  districts.forEach((district) => {
    const distance = Math.hypot(district.row - row, district.col - col);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = district;
    }
  });
  return nearest;
}

// Single source of truth for tile names: player signs override the real
// locality layer (or the seeded 18-district layer for fictional terrain).
function getDistrictNameForTile(row, col) {
  const sign = typeof getDistrictSignForTile === 'function' ? getDistrictSignForTile(row, col) : null;
  if (sign) {
    return {
      zh: sign.name,
      en: sign.englishName || sign.name,
      zhRoot: sign.name,
      center: { row: Number(sign.row), col: Number(sign.col) },
      sourceId: `sign:${sign.id}`,
    };
  }
  const base = getNearestBaseCityDistrict(row, col);
  return {
    zh: base.zh,
    en: base.en,
    zhRoot: base.zhRoot,
    center: { row: base.row, col: base.col },
    sourceId: base.sourceId || `base:${base.zh}`,
  };
}

// BEGIN LANDSD LOCALITIES
// Lands Department Location Search; HK1980 metres. Refreshed 2026-12-04.
// See scripts/build-hk-place-names.py and docs/real-map-localities.md.
const HK_REAL_LOCALITIES = [
  {"zh": "堅尼地城", "en": "Kennedy Town", "e": 831035.0, "n": 815926.0},
  {"zh": "石塘咀", "en": "Shek Tong Tsui", "e": 831826.0, "n": 816276.0},
  {"zh": "西營盤", "en": "Sai Ying Pun", "e": 832678.0, "n": 816546.0},
  {"zh": "上環", "en": "Sheung Wan", "e": 833712.0, "n": 816280.0},
  {"zh": "中環", "en": "Central District", "e": 834463.0, "n": 815890.0},
  {"zh": "金鐘", "en": "Admiralty", "e": 834977.0, "n": 815617.0},
  {"zh": "半山區", "en": "Mid-Levels", "e": 832973.0, "n": 815757.0},
  {"zh": "山頂", "en": "The Peak", "e": 833535.0, "n": 814451.0},
  {"zh": "薄扶林", "en": "Pok Fu Lam", "e": 831997.0, "n": 813508.0},
  {"zh": "摩星嶺", "en": "Mount Davis", "e": 830908.0, "n": 815343.0},
  {"zh": "灣仔", "en": "Wan Chai", "e": 835879.0, "n": 815568.0},
  {"zh": "銅鑼灣", "en": "Causeway Bay", "e": 837230.0, "n": 815936.0},
  {"zh": "跑馬地", "en": "Happy Valley", "e": 837086.0, "n": 814413.0},
  {"zh": "大坑", "en": "Tai Hang", "e": 837881.0, "n": 815369.0},
  {"zh": "天后", "en": "Tin Hau", "e": 837811.0, "n": 815929.0},
  {"zh": "掃桿埔", "en": "So Kon Po", "e": 837357.3, "n": 815181.0},
  {"zh": "渣甸山", "en": "Jardine's Lookout", "e": 838174.0, "n": 814410.0},
  {"zh": "北角", "en": "North Point", "e": 838637.0, "n": 816591.0},
  {"zh": "鰂魚涌", "en": "Quarry Bay", "e": 839850.0, "n": 816650.0},
  {"zh": "太古", "en": "Tai Koo", "e": 840350.0, "n": 816197.0},
  {"zh": "西灣河", "en": "Sai Wan Ho", "e": 841079.0, "n": 816238.0},
  {"zh": "筲箕灣", "en": "Shau Kei Wan", "e": 841556.0, "n": 815585.0},
  {"zh": "杏花邨", "en": "Heng Fa Chuen", "e": 842744.0, "n": 815310.0},
  {"zh": "柴灣", "en": "Chai Wan", "e": 842696.0, "n": 814017.0},
  {"zh": "小西灣", "en": "Siu Sai Wan", "e": 843657.0, "n": 814078.0},
  {"zh": "香港仔", "en": "Aberdeen", "e": 834022.6, "n": 812515.4},
  {"zh": "鴨脷洲", "en": "Ap Lei Chau", "e": 834040.0, "n": 811300.0},
  {"zh": "黃竹坑", "en": "Wong Chuk Hang", "e": 835518.0, "n": 812119.0},
  {"zh": "深灣", "en": "Sham Wan", "e": 834880.0, "n": 811770.0},
  {"zh": "壽臣山", "en": "Shouson Hill", "e": 836807.0, "n": 812479.0},
  {"zh": "深水灣", "en": "Deep Water Bay", "e": 836950.0, "n": 811440.0},
  {"zh": "淺水灣", "en": "Repulse Bay", "e": 838100.0, "n": 810770.0},
  {"zh": "赤柱", "en": "Stanley", "e": 840218.0, "n": 808281.0},
  {"zh": "舂坎角", "en": "Chung Hom Kok", "e": 838806.0, "n": 808542.0},
  {"zh": "馬坑邨", "en": "MA HANG ESTATE", "e": 839321.0, "n": 809168.0},
  {"zh": "大潭", "en": "Tai Tam", "e": 840089.0, "n": 808983.0},
  {"zh": "石澳", "en": "Shek O", "e": 844154.0, "n": 810398.0},
  {"zh": "大浪灣", "en": "Big Wave Bay", "e": 843720.0, "n": 811740.0},
  {"zh": "尖沙咀", "en": "Tsim Sha Tsui", "e": 835825.0, "n": 817906.0},
  {"zh": "佐敦", "en": "Jordan", "e": 835730.0, "n": 818428.0},
  {"zh": "油麻地", "en": "Yau Ma Tei", "e": 835472.0, "n": 819054.0},
  {"zh": "京士柏", "en": "King's Park", "e": 836067.0, "n": 819121.0},
  {"zh": "旺角", "en": "Mong Kok", "e": 835713.0, "n": 820122.0},
  {"zh": "大角咀", "en": "Tai Kok Tsui", "e": 834851.0, "n": 820211.0},
  {"zh": "太子", "en": "Prince Edward", "e": 835383.0, "n": 820599.0},
  {"zh": "西九文化區", "en": "West Kowloon Cultural District", "e": 834400.0, "n": 818020.0},
  {"zh": "美孚", "en": "Mei Foo", "e": 832097.0, "n": 822097.0},
  {"zh": "荔枝角", "en": "Lai Chi Kok", "e": 833010.0, "n": 821740.0},
  {"zh": "長沙灣", "en": "Cheung Sha Wan", "e": 833765.0, "n": 821690.0},
  {"zh": "深水埗", "en": "Sham Shui Po", "e": 834678.0, "n": 821127.0},
  {"zh": "石硤尾", "en": "Shek Kip Mei", "e": 835389.0, "n": 821660.0},
  {"zh": "又一村", "en": "Yau Yat Tsuen", "e": 835973.0, "n": 821321.0},
  {"zh": "大窩坪", "en": "Tai Wo Ping", "e": 835161.0, "n": 822748.0},
  {"zh": "昂船洲", "en": "Stonecutters Island", "e": 831995.0, "n": 820298.0},
  {"zh": "紅磡", "en": "Hung Hom", "e": 837173.0, "n": 818359.0},
  {"zh": "土瓜灣", "en": "To Kwa Wan", "e": 837785.0, "n": 819860.0},
  {"zh": "馬頭角", "en": "Ma Tau Kok", "e": 837754.0, "n": 820208.0},
  {"zh": "馬頭圍", "en": "Ma Tau Wai", "e": 837290.0, "n": 820161.0},
  {"zh": "何文田", "en": "Ho Man Tin", "e": 836495.0, "n": 819741.0},
  {"zh": "九龍塘", "en": "Kowloon Tong", "e": 836584.0, "n": 821553.0},
  {"zh": "九龍城", "en": "Kowloon City", "e": 837565.0, "n": 821175.0},
  {"zh": "啟德", "en": "Kai Tak", "e": 838500.0, "n": 820700.0},
  {"zh": "黃大仙", "en": "Wong Tai Sin", "e": 838039.0, "n": 822522.0},
  {"zh": "樂富", "en": "Lok Fu", "e": 837314.0, "n": 822105.0},
  {"zh": "橫頭磡", "en": "Wang Tau Hom", "e": 837303.0, "n": 822374.0},
  {"zh": "新蒲崗", "en": "San Po Kong", "e": 838464.0, "n": 821838.0},
  {"zh": "鑽石山", "en": "Diamond Hill", "e": 839070.0, "n": 822561.0},
  {"zh": "慈雲山", "en": "Tsz Wan Shan", "e": 838676.0, "n": 823453.0},
  {"zh": "牛池灣", "en": "Ngau Chi Wan", "e": 839823.0, "n": 821973.0},
  {"zh": "彩虹", "en": "Choi Hung", "e": 839582.0, "n": 821768.0},
  {"zh": "九龍灣", "en": "Kowloon Bay", "e": 839671.7, "n": 820677.9},
  {"zh": "牛頭角", "en": "Ngau Tau Kok", "e": 840582.0, "n": 820302.0},
  {"zh": "觀塘", "en": "Kwun Tong", "e": 840960.0, "n": 819151.0},
  {"zh": "秀茂坪", "en": "Sau Mau Ping", "e": 841938.0, "n": 820029.0},
  {"zh": "佐敦谷", "en": "Jordan Valley", "e": 840910.0, "n": 820695.0},
  {"zh": "藍田", "en": "Lam Tin", "e": 842331.0, "n": 818932.0},
  {"zh": "油塘", "en": "Yau Tong", "e": 842539.0, "n": 817430.0},
  {"zh": "鯉魚門村", "en": "Lei Yue Mun Village", "e": 842600.0, "n": 816500.0},
  {"zh": "茶果嶺", "en": "Cha Kwo Ling", "e": 841713.4, "n": 817995.0},
  {"zh": "荃灣", "en": "Tsuen Wan", "e": 829096.0, "n": 826141.0},
  {"zh": "荃灣西", "en": "Tsuen Wan West", "e": 829345.0, "n": 825470.0},
  {"zh": "柴灣角", "en": "Chai Wan Kok", "e": 828776.0, "n": 826219.0},
  {"zh": "汀九", "en": "Ting Kau", "e": 826210.0, "n": 825544.0},
  {"zh": "深井", "en": "Sham Tseng", "e": 824185.0, "n": 825384.0},
  {"zh": "馬灣", "en": "Ma Wan", "e": 824130.0, "n": 823390.0},
  {"zh": "梨木樹邨", "en": "LEI MUK SHUE ESTATE", "e": 832008.0, "n": 826653.0},
  {"zh": "石圍角邨", "en": "SHEK WAI KOK ESTATE", "e": 830823.0, "n": 826324.0},
  {"zh": "象山邨", "en": "CHEUNG SHAN ESTATE", "e": 831424.0, "n": 826586.0},
  {"zh": "葵涌", "en": "Kwai Chung", "e": 831290.0, "n": 824837.0},
  {"zh": "葵芳", "en": "Kwai Fong", "e": 831212.0, "n": 824186.0},
  {"zh": "葵興", "en": "Kwai Hing", "e": 831566.0, "n": 824881.0},
  {"zh": "葵盛邨", "en": "KWAI SHING ESTATE", "e": 830984.0, "n": 824839.0},
  {"zh": "石籬邨", "en": "Shek Lei Estate", "e": 832498.0, "n": 825308.0},
  {"zh": "石蔭邨", "en": "SHEK YAM ESTATE", "e": 832397.0, "n": 825810.0},
  {"zh": "安蔭邨", "en": "ON YAM ESTATE", "e": 832646.0, "n": 825654.0},
  {"zh": "大窩口", "en": "Tai Wo Hau", "e": 830926.0, "n": 825732.0},
  {"zh": "荔景", "en": "Lai King", "e": 831047.0, "n": 823250.0},
  {"zh": "青衣", "en": "Tsing Yi", "e": 828200.0, "n": 822900.0},
  {"zh": "長安邨", "en": "Cheung On Estate", "e": 828418.0, "n": 824726.0},
  {"zh": "長青邨", "en": "CHEUNG CHING ESTATE", "e": 829053.0, "n": 823418.0},
  {"zh": "長康邨", "en": "CHEUNG HONG ESTATE", "e": 828256.0, "n": 823443.0},
  {"zh": "屯門", "en": "Tuen Mun", "e": 815402.0, "n": 828736.0},
  {"zh": "兆康", "en": "Siu Hong", "e": 815874.0, "n": 830259.0},
  {"zh": "良景邨", "en": "LEUNG KING ESTATE", "e": 814123.0, "n": 829683.0},
  {"zh": "田景邨", "en": "TIN KING ESTATE", "e": 814481.0, "n": 829706.0},
  {"zh": "山景邨", "en": "SHAN KING ESTATE", "e": 814595.0, "n": 828945.0},
  {"zh": "大興邨", "en": "TAI HING ESTATE", "e": 814947.0, "n": 829424.0},
  {"zh": "蝴蝶邨", "en": "BUTTERFLY ESTATE", "e": 814130.0, "n": 826439.0},
  {"zh": "望后石", "en": "Pillar Point", "e": 812129.8, "n": 825345.5},
  {"zh": "龍鼓灘", "en": "Lung Kwu Tan", "e": 810087.0, "n": 827573.0},
  {"zh": "藍地", "en": "Lam Tei", "e": 816572.0, "n": 831101.0},
  {"zh": "掃管笏", "en": "So Kwun Wat", "e": 818484.0, "n": 825974.0},
  {"zh": "小欖", "en": "Siu Lam", "e": 819347.0, "n": 825531.0},
  {"zh": "青龍頭", "en": "Tsing Lung Tau", "e": 822915.0, "n": 824783.0},
  {"zh": "元朗", "en": "Yuen Long", "e": 820004.0, "n": 834061.0},
  {"zh": "朗屏", "en": "Long Ping", "e": 820681.0, "n": 834251.0},
  {"zh": "十八鄉", "en": "Shap Pat Heung", "e": 821294.0, "n": 832604.0},
  {"zh": "屏山", "en": "Ping Shan", "e": 819128.0, "n": 833927.0},
  {"zh": "天水圍", "en": "Tin Shui Wai", "e": 818243.0, "n": 834993.0},
  {"zh": "洪水橋", "en": "Hung Shui Kiu", "e": 817327.0, "n": 832585.0},
  {"zh": "廈村", "en": "Ha Tsuen", "e": 816722.0, "n": 834055.0},
  {"zh": "流浮山", "en": "Lau Fau Shan", "e": 816400.0, "n": 836400.0},
  {"zh": "上白泥", "en": "Sheung Pak Nai", "e": 813575.0, "n": 834377.0},
  {"zh": "下白泥", "en": "Ha Pak Nai", "e": 812082.0, "n": 831962.0},
  {"zh": "南生圍", "en": "Nam Sang Wai", "e": 821871.0, "n": 835987.0},
  {"zh": "錦田", "en": "Kam Tin", "e": 824713.0, "n": 833698.0},
  {"zh": "八鄉", "en": "Pat Heung", "e": 827915.0, "n": 832801.0},
  {"zh": "牛潭尾", "en": "Ngau Tam Mei", "e": 825649.0, "n": 837152.0},
  {"zh": "米埔", "en": "Mai Po", "e": 823529.0, "n": 839937.0},
  {"zh": "上水", "en": "Sheung Shui", "e": 831138.0, "n": 840530.0},
  {"zh": "粉嶺", "en": "Fanling", "e": 832729.0, "n": 839704.0},
  {"zh": "聯和墟", "en": "Luen Wo Hui", "e": 832665.0, "n": 839783.0},
  {"zh": "石湖墟", "en": "Shek Wu Hui", "e": 831270.0, "n": 840497.0},
  {"zh": "祥華邨", "en": "CHEUNG WAH ESTATE", "e": 832593.0, "n": 839281.0},
  {"zh": "華明邨", "en": "WAH MING ESTATE", "e": 832467.0, "n": 838431.0},
  {"zh": "古洞", "en": "Kwu Tung", "e": 828799.0, "n": 840507.0},
  {"zh": "塱原", "en": "Long Valley", "e": 829764.7, "n": 840989.3},
  {"zh": "河上鄉", "en": "HO SHEUNG HEUNG", "e": 829237.0, "n": 841408.0},
  {"zh": "文錦渡", "en": "Man Kam To", "e": 831378.0, "n": 844240.0},
  {"zh": "打鼓嶺", "en": "Ta Kwu Ling", "e": 834423.0, "n": 844312.0},
  {"zh": "沙頭角", "en": "Sha Tau Kok", "e": 841152.0, "n": 845148.0},
  {"zh": "坪輋", "en": "Ping Che", "e": 834751.0, "n": 842873.0},
  {"zh": "鹿頸", "en": "Luk Keng", "e": 840433.0, "n": 842342.0},
  {"zh": "大埔", "en": "Tai Po", "e": 835842.0, "n": 834302.0},
  {"zh": "大埔墟", "en": "Tai Po Market", "e": 835257.0, "n": 834230.0},
  {"zh": "太和", "en": "Tai Wo", "e": 834653.0, "n": 834625.0},
  {"zh": "富亨邨", "en": "FU HENG ESTATE", "e": 835743.0, "n": 835562.0},
  {"zh": "大元邨", "en": "TAI YUEN ESTATE", "e": 835485.0, "n": 835097.0},
  {"zh": "大埔滘", "en": "Tai Po Kau", "e": 836562.0, "n": 833448.0},
  {"zh": "白石角", "en": "Pak Shek Kok", "e": 838852.0, "n": 831965.0},
  {"zh": "康樂園", "en": "Hong Lok Yuen", "e": 834233.0, "n": 835953.0},
  {"zh": "林村谷", "en": "Lam Tsuen Valley", "e": 831760.0, "n": 834444.0},
  {"zh": "汀角", "en": "Ting Kok", "e": 840646.0, "n": 836868.0},
  {"zh": "大美督", "en": "Tai Mei Tuk", "e": 842252.0, "n": 837171.0},
  {"zh": "船灣", "en": "Shuen Wan", "e": 839381.0, "n": 836370.0},
  {"zh": "沙田", "en": "Sha Tin", "e": 837737.0, "n": 827771.0},
  {"zh": "大圍", "en": "TAI WAI", "e": 836462.0, "n": 826269.0},
  {"zh": "顯徑", "en": "Hin Keng", "e": 835636.5, "n": 824952.4},
  {"zh": "沙田圍", "en": "Sha Tin Wai", "e": 838381.0, "n": 826504.0},
  {"zh": "博康邨", "en": "POK HONG ESTATE", "e": 838218.0, "n": 826424.0},
  {"zh": "秦石邨", "en": "CHUN SHEK ESTATE", "e": 837260.0, "n": 826029.0},
  {"zh": "禾輋邨", "en": "WO CHE ESTATE", "e": 838191.0, "n": 827697.0},
  {"zh": "瀝源邨", "en": "LEK YUEN ESTATE", "e": 837786.0, "n": 827323.0},
  {"zh": "石門", "en": "Shek Mun", "e": 839813.0, "n": 827957.0},
  {"zh": "火炭", "en": "Fo Tan", "e": 837915.0, "n": 828722.0},
  {"zh": "馬料水", "en": "Ma Liu Shui", "e": 839343.0, "n": 831509.0},
  {"zh": "小瀝源", "en": "Siu Lek Yuen", "e": 839944.0, "n": 826956.0},
  {"zh": "沙田第一城", "en": "CITY ONE SHATIN", "e": 838917.0, "n": 827652.0},
  {"zh": "馬鞍山", "en": "Ma On Shan", "e": 841867.0, "n": 831096.0},
  {"zh": "烏溪沙", "en": "Wu Kai Sha", "e": 842890.0, "n": 832535.0},
  {"zh": "恆安", "en": "Heng On", "e": 841313.0, "n": 830948.0},
  {"zh": "大水坑", "en": "Tai Shui Hang", "e": 841165.0, "n": 829671.0},
  {"zh": "西貢", "en": "Sai Kung", "e": 846253.0, "n": 827194.0},
  {"zh": "白沙灣", "en": "Hebe Haven", "e": 845330.0, "n": 825050.0},
  {"zh": "匡湖居", "en": "MARINA COVE", "e": 844135.0, "n": 824259.0},
  {"zh": "蠔涌", "en": "HO CHUNG", "e": 843430.0, "n": 824043.0},
  {"zh": "獅子會自然教育中心", "en": "LIONS NATURE EDUCATION CENTRE", "e": 845342.0, "n": 826140.0},
  {"zh": "對面海", "en": "Tui Min Hoi", "e": 846111.0, "n": 826404.0},
  {"zh": "北港", "en": "PAK KONG", "e": 844686.0, "n": 826675.0},
  {"zh": "大網仔", "en": "Tai Mong Tsai", "e": 849001.0, "n": 828140.0},
  {"zh": "蕉坑", "en": "TSIU HANG", "e": 845659.0, "n": 825934.0},
  {"zh": "將軍澳", "en": "Junk Bay", "e": 844750.0, "n": 817150.0},
  {"zh": "寶琳", "en": "Po Lam", "e": 844613.0, "n": 820396.0},
  {"zh": "坑口", "en": "Hang Hau", "e": 845600.0, "n": 819816.0},
  {"zh": "調景嶺", "en": "Tiu Keng Leng", "e": 843869.0, "n": 818203.0},
  {"zh": "將軍澳創新園", "en": "TSEUNG KWAN O INNOPARK", "e": 846083.0, "n": 816234.0},
  {"zh": "康城", "en": "LOHAS Park", "e": 845733.0, "n": 817410.0},
  {"zh": "清水灣", "en": "Clear Water Bay", "e": 848500.0, "n": 816170.0},
  {"zh": "坑口村", "en": "Hang Hau Village", "e": 845541.0, "n": 820246.0},
  {"zh": "大坳門", "en": "Tai Au Mun", "e": 848204.0, "n": 817332.0},
  {"zh": "布袋澳", "en": "Po Toi O", "e": 848400.0, "n": 815250.0},
  {"zh": "相思灣", "en": "Sheung Sze Wan", "e": 848086.0, "n": 818528.0},
  {"zh": "銀線灣", "en": "Silverstrand", "e": 846140.0, "n": 820450.0},
  {"zh": "東涌", "en": "Tung Chung", "e": 811740.3, "n": 816028.7},
  {"zh": "赤鱲角", "en": "Chek Lap Kok", "e": 810870.0, "n": 818653.0},
  {"zh": "昂坪", "en": "Ngong Ping", "e": 808440.0, "n": 812940.0},
  {"zh": "伯公坳", "en": "Pak Kung Au", "e": 812180.0, "n": 812210.0},
  {"zh": "石門甲", "en": "SHEK MUN KAP", "e": 810894.0, "n": 814649.0},
  {"zh": "馬灣涌", "en": "MA WAN CHUNG", "e": 811468.0, "n": 816289.0},
  {"zh": "逸東邨", "en": "YAT TUNG ESTATE", "e": 811418.0, "n": 815812.0},
  {"zh": "大澳", "en": "Tai O", "e": 803793.0, "n": 813163.0},
  {"zh": "梅窩", "en": "Mui Wo", "e": 817405.0, "n": 814373.0},
  {"zh": "愉景灣", "en": "Discovery Bay", "e": 819356.3, "n": 817635.2},
  {"zh": "坪洲", "en": "Peng Chau", "e": 822128.0, "n": 816360.0},
  {"zh": "長洲", "en": "Cheung Chau", "e": 821070.0, "n": 807840.0},
  {"zh": "南丫島", "en": "Lamma Island", "e": 830800.0, "n": 807700.0},
  {"zh": "榕樹灣", "en": "Yung Shue Wan", "e": 829410.0, "n": 809700.0},
  {"zh": "索罟灣", "en": "Picnic Bay", "e": 831860.0, "n": 807960.0},
  {"zh": "洪聖爺灣泳灘", "en": "Hung Shing Yeh Beach", "e": 830370.8, "n": 808852.4},
  {"zh": "蘆鬚城", "en": "LO SO SHING", "e": 830967.0, "n": 807422.0},
  {"zh": "鹿洲", "en": "Luk Chau", "e": 831960.0, "n": 809570.0},
  {"zh": "模達灣", "en": "MO TAT WAN", "e": 833080.0, "n": 807720.0},
];
// END LANDSD LOCALITIES

// Public-site translations (separate from the in-game i18n.js). Four
// languages: Hong Kong Traditional Chinese (source language, the default),
// Taiwan Traditional Chinese, English, Japanese.
const SITE_LANGUAGES = ["zh-HK", "zh-TW", "en", "ja"];
const SITE_LANGUAGE_LABELS = {
  "zh-HK": "中文（香港）",
  "zh-TW": "中文（台灣）",
  en: "English",
  ja: "日本語",
};
const SITE_LANGUAGE_STORAGE_KEY = "heungShingSite.language";
const SITE_DEFAULT_LANGUAGE = "zh-HK";

const SITE_INTL_LOCALE = {
  "zh-HK": "zh-Hant-HK",
  "zh-TW": "zh-Hant-TW",
  en: "en-US",
  ja: "ja-JP",
};

function detectSiteLanguage() {
  try {
    const stored = window.localStorage.getItem(SITE_LANGUAGE_STORAGE_KEY);
    if (stored && SITE_LANGUAGES.includes(stored)) return stored;
  } catch {
    // localStorage unavailable (privacy mode etc.) - fall through to browser detection
  }
  const browserLanguages = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ""];
  for (const raw of browserLanguages) {
    const lower = String(raw).toLowerCase();
    if (lower.startsWith("ja")) return "ja";
    if (lower.startsWith("zh")) {
      if (lower.includes("tw") || lower.includes("hant-tw")) return "zh-TW";
      return "zh-HK";
    }
    if (lower.startsWith("en")) return "en";
  }
  return SITE_DEFAULT_LANGUAGE;
}

// ── Gallery captions ─────────────────────────────────────────────────────────
const SITE_GALLERY = {
  "zh-HK": [
    { title: "玩轉18區：一區一章", alt: "《玩轉18區》章節地圖：香港地圖上標住第 01 至 18 章，北區第一章已經攞咗三粒星", caption: "6.0.0 全新劇情模式：由北區新市鎮開始，逐區打通香港 18 區。每章喺嗰區嘅地圖上開局，有自己嘅目標同限期，最多攞三粒星；攞到一星就解鎖下一章。" },
    { title: "序幕《女皇密令》", alt: "序幕過場：唐樓書桌上一封蓋住皇家火漆嘅信，下面係女皇陛下嘅對白", caption: "一封火漆密函，委任你做香城市長。劇情用過場插畫同角色對白推進，有時仲要你親自揀點回應。" },
    { title: "每一區都有自己嘅開場", alt: "第十六章灣仔《國際XX中心》開場插畫：會展、維港同幻彩燈光，秘書金毛玲講解今章任務", caption: "18 章各有一幅開場插畫同一段劇本：灣仔要你做「國際XX中心」，辦盛事、搞旅遊、令庫房有盈餘。每區都有地道角色同港式笑位。" },
    { title: "目標清單同限期一眼睇晒", alt: "第十六章灣仔遊戲畫面：商場、廣場同海旁高樓，右邊章節面板列出一星目標同即時進度", caption: "唔少章節開局已經有現成市鎮，好似灣仔一開始就有五萬人。右邊面板列晒目標同即時進度：會展營運、舉辦盛事、四種公共交通都有人搭、連續盈餘……一星要喺限期內完成，二星三星可以慢慢追。" },
    { title: "中段事件：紫色生日電車", alt: "東區章節中段事件插畫：一架紫色全車身生日廣告電車喺街上行，歌迷沿路影相，新聞主播報道", caption: "玩到某啲里程碑就會觸發中段事件：東區電車搭嘅人夠多，歌迷就夾錢幫偶像包起成架叮叮做生日廣告。事件仲會變成香城討論區嘅新聞同街坊留言。" },
    {"title":"公屋屋邨，成個邨一齊規劃","alt":"市區邊兩個公屋屋邨：Y 型同和諧式大廈圍住中庭、遊樂場、街市同社區中心，後面係海洋公園同市區","caption":"【屋邨仔】：拖一塊公屋區或者居屋區就係一個屋邨。座與座之間留樓距，中間有中庭、遊樂場同公園；大啲嘅邨會預留街市同社區中心，入伙過半就可以起。"},
    {"title":"行車天橋跨過街道","alt":"市區行車天橋：引道由海旁升起，橋墩之間係草地，小巴同私家車喺橋面行，橋底街道照常有車","caption":"【天橋底下】：馬路工具揀「天橋」，兩頭各四格斜路，橋面可以跨過馬路、地面路軌同海面。橋面同橋底各行各路，車同巴士唔會跳層。"},
    {"title":"黃昏嘅青馬式懸索橋","alt":"黃昏嘅懸索橋跨過海峽：兩座 H 形橋塔、亮燈主纜、金黃橋面燈帶同海面倒影，前景係貨櫃碼頭","caption":"跨十格海或以上就可以起懸索橋：H 形橋塔、主纜、吊索同鋼桁架。入夜主纜亮白燈、橋面兩邊有金黃燈帶，海面有倒影。"},
    {"title":"夜晚過橋嘅車流","alt":"夜晚嘅懸索橋：私家車、小巴同貨車喺橋面行，車頭燈同車尾燈亮住，橋腳係碼頭同市區","caption":"橋同市區馬路一樣有車流：車頭燈、車尾燈沿住橋面流過，橋塔頂有紅色航空燈。"},
    { title: "一座有香港氣息嘅城市", alt: "白天嘅香城市中心：都會大學、生產力促進局、海濱馬路同住宅商廈", caption: "由公共屋邨到玻璃幕牆商廈，大學、生產力局、海濱馬路都係原創像素模型；街上小巴、的士靠左行車，城市會隨土地價值自己重建。" },
    { title: "康文署嘅一日", alt: "運動場、室內體育館、大球場、海洋公園同教堂喺日光下並排", caption: "運動場、室內體育館、大球場、海洋公園、教堂：地標同康樂設施逐個解鎖，城市越大選擇越多。" },
    { title: "海濱住宅有自己嘅節奏", alt: "低密度海濱屋苑、跨海橋同廟宇", caption: "低密度海濱屋苑、跨海橋、廟宇同公園並排；分區密度由你決定，樓宇會隨需求同土地價值自己升級或者重建。" },
    { title: "山邊小鎮", alt: "山坡地形上嘅住宅同秋色樹林", caption: "自訂地形：山丘、坡地同樹林都係地圖一部分，屋苑順住山勢起，每個城市都唔同樣。" },
    { title: "黃昏嘅海面會閃", alt: "日落前嘅海面反光同海濱商廈", caption: "海面有流動反光，日落前後最靚；海濱地價高，商廈同豪宅自然向水邊靠攏。" },
    { title: "由高空睇一座港口城市", alt: "縮到最細嘅城市全景：貨櫃碼頭、機場、跨海橋同市中心", caption: "縮到最細睇成個城市：貨櫃碼頭、機場跑道、跨海橋同高密度市中心一眼睇晒。" },
    { title: "玫瑰園國際機場", alt: "客機喺跑道上，旁邊係東涌雙語分區路牌", caption: "機場正式運作：客機沿彎曲航線降落、滑行入閘再起飛；「東涌」路牌係你自己改嘅雙語分區名。" },
    { title: "貨櫃碼頭夜間照常運作", alt: "夜晚嘅貨櫃碼頭：橋吊亮燈，貨船泊岸同離港", caption: "貨船由公海駛入、平行泊岸、交換貨櫃再鳴笛離開；碼頭同橋吊夜晚有燈，工業區嘅作息同住宅唔同。" },
    { title: "經營自己嘅巴士公司", alt: "運輸營運模式：車隊清單同兩個即時追蹤鏡頭", caption: "巴士 DLC：起車廠、開路線、買車，睇每架車嘅載客率同收入，仲有即時追蹤鏡頭跟住架車行。" },
    { title: "高架站喺市中心", alt: "日間嘅高架地鐵站：島式月台、兩架列車，旁邊係廟宇、遊樂場同密集樓宇", caption: "地鐵 DLC：路軌可以起喺地底、地面或者高架；高架站嘅大堂、樓梯同升降機喺地面，佔埋兩邊各一行地。五門車廂可以揀 M-Train 或者 K-Train 塗裝，一條好嘅市區綫大約三年回本。" },
    { title: "夜晚嘅高架站", alt: "夜晚嘅高架站：車廂著燈嘅列車停喺月台，四周樓宇同街燈亮起", caption: "入夜車廂亮燈、車頭燈同尾燈跟巴士一樣；車站唔見燈泡，只見月台同大堂被照亮，同成個城市一齊入夜。" },
    { title: "香城夜色，由街燈開始", alt: "傍晚七點幾嘅住宅區，街燈已亮，窗燈逐棟填滿，天上有星", caption: "日落後街燈一齊亮起，然後窗燈逐棟填滿；住宅、商業、工業各有自己嘅開燈比例，醫院警局通宵全開。" },
    { title: "夜晚嘅香城天際線", alt: "夜晚縮細睇嘅城市：密集燈火、機場同海港", caption: "133 個模型全部有預先烘焙嘅夜景貼圖，成個城市入夜都唔會拖慢；深夜逐棟熄燈，凌晨最暗。" },
    { title: "夜訪天壇大佛", alt: "深夜嘅天壇大佛亮燈，旁邊係霓虹商業街", caption: "地標入夜全開燈到凌晨一點：天壇大佛、霓虹商業街同旁邊嘅住宅區各有各嘅夜晚。" },
    { title: "凌晨嘅海洋公園同大球場", alt: "凌晨十二點半嘅海洋公園、大球場同體育館，泛光燈亮住", caption: "大型康樂設施夜晚有泛光燈；凌晨過後樓宇燈火慢慢熄，一半樓只剩街燈。" },
    { title: "落雨嘅晚上", alt: "雨夜嘅海港：霧氣、碼頭同城市燈光", caption: "天氣跟日夜循環行：雨、霧、暴雨警告同颱風訊號逐級升降，一場風打足一日到一日半。" },
    { title: "雲層飄過城市", alt: "下午嘅城市全景，雲影飄過屋頂", caption: "放大到一定倍率會見到雲影飄過屋頂；天色、霧同雨效果可以喺檢視選單開關。" },
    { title: "市政會議唔只係一個選單", alt: "市政會議視窗：邀請足球明星表演賽嘅特別議案，顯示費用同議員取態", caption: "特別議案按「幾多個月收入」定價，十位官員議員逐個表態；通過後有實際效果同後續新聞。" },
    { title: "香城討論區", alt: "香城討論區帖文：新春求籤結果報章", caption: "城中大小事都有花生友討論：新春求籤、交通、股市、旅遊熱話，仲有配圖報章同市民留言。" },
    { title: "幻彩fing香城", alt: "討論區新聞帖：無人機表演中途墜毀", caption: "議會通過嘅活動會真正發生：每三個月一場無人機表演；出咗事都會上新聞、上討論區畀人鬧。" },
    { title: "分區、overlay 同小地圖", alt: "住宅區域 overlay 小地圖，標住各個自訂分區名", caption: "住宅、商業、工業、電力、污染、地價等 overlay，加上你自己命名嘅雙語分區，一張小地圖睇晒全城。" },
    {"title": "海旁龍舟競渡", "alt": "太子海濱步道旁的六隊龍舟決賽與岸邊觀眾", "caption": "城市會自動規劃合適海旁賽道，六隊有不同速度、偏航同碰撞；浮標、龍舟隨浪起伏，觀眾靠岸睇比賽。"},
    {"title": "午夜三塔搶包山", "alt": "活動空地上的戲棚、三座包山、花牌、攀爬選手與觀眾", "caption": "海旁平坦活動空地舉行夜間搶包山，12 位選手分攀三塔；攀爬、採包、落地計分，到頒獎同收檔都有完整流程。"},
    {"title": "香城夜繽週大排檔", "alt": "夜晚活動空地上的車仔檔、排隊街坊、圓枱摺凳、排檔燈串同公園燈柱", "caption": "通過【香城夜繽週】法案，活動空地晚晚開大排檔：車仔檔沿邊排開，小販喺後面開檔，街坊排隊、坐低食宵夜，燈串同燈柱照亮成個場。"},
    {"title": "中秋舊區舞火龍", "alt": "夜晚住宅街段上，十幾個人舉住插滿香嘅火龍沿路行，路邊有燈籠柱", "caption": "中秋夜，火龍喺住宅最多、最舊嘅街段沿路行圈，轉角換方向；路邊掛滿燈籠。維園同時有花燈、賞月市民同深夜煲蠟。"},
    {"title": "喺真實香港開城", "alt": "開新城市畫面：全港總覽圖標出各區，維港兩岸被框住，下面係地區地形、難度、簡介同優勢／代價標籤", "caption": "開新城市可以喺全港總覽圖揀 23 個真實地區之一，每區有自己嘅難度、優勢同代價；亦可以由全港真實地形隨機抽一張地圖。"},
  ],
  "zh-TW": [
    { title: "玩轉18區：一區一章", alt: "《玩轉18區》章節地圖：香港地圖上標示第 01 至 18 章，北區第一章已取得三顆星", caption: "6.0.0 全新劇情模式：從北區新市鎮出發，逐區攻略香港 18 區。每章都在該區的地圖上開局，各有目標與期限，最多可得三顆星；取得一星即解鎖下一章。" },
    { title: "序幕《女皇密令》", alt: "序幕過場：唐樓書桌上一封蓋著皇家火漆的信，下方是女皇陛下的對白", caption: "一封火漆密函，委任你為香城市長。劇情以過場插畫與角色對白推進，有時還要你親自選擇如何回應。" },
    { title: "每一區都有自己的開場", alt: "第十六章灣仔《國際XX中心》開場插畫：會展、維港與幻彩燈光，秘書金毛玲說明本章任務", caption: "18 章各有一幅開場插畫與一段劇本：灣仔要你打造「國際XX中心」，舉辦盛事、發展旅遊、讓庫房保持盈餘。每區都有在地角色與港式笑點。" },
    { title: "目標清單與期限一目了然", alt: "第十六章灣仔遊戲畫面：商場、廣場與海濱高樓，右側章節面板列出一星目標與即時進度", caption: "不少章節開局就有現成市鎮，例如灣仔一開始已有五萬人口。右側面板列出所有目標與即時進度：會展營運、舉辦盛事、四種大眾運輸都有乘客、連續盈餘……一星須在期限內完成，二星、三星可以慢慢挑戰。" },
    { title: "中段事件：紫色生日電車", alt: "東區章節中段事件插畫：一輛紫色全車身生日廣告電車行駛街上，歌迷沿路拍照，新聞主播報導", caption: "達成特定里程碑會觸發中段事件：東區電車乘客夠多時，歌迷會集資為偶像包下整輛叮叮做生日廣告。事件也會成為香城討論區的新聞與街坊留言。" },
    {"title":"公屋屋邨，整邨一起規劃","alt":"市區旁的兩個公屋屋邨：Y 型與和諧式大樓圍著中庭、遊樂場、街市與社區中心，後方是海洋公園與市區","caption":"【屋邨仔】：拖出一塊公屋區或居屋區就是一個屋邨。樓與樓之間留樓距，中間有中庭、遊樂場與公園；較大的屋邨會預留街市與社區中心，入住過半即可興建。"},
    {"title":"高架道路跨越街道","alt":"市區高架道路：引道從海邊升起，橋墩之間是草地，小巴與轎車在橋面行駛，橋下街道照常通車","caption":"【天橋底下】：道路工具選「天橋」，兩端各四格引道，橋面可跨越道路、地面軌道與水面。橋上橋下分層通行，汽車與公車不會跳層。"},
    {"title":"黃昏的青馬式懸索橋","alt":"黃昏的懸索橋跨越海峽：兩座 H 形橋塔、亮燈主纜、金黃橋面燈帶與海面倒影，前景是貨櫃碼頭","caption":"跨越十格以上水面即可興建懸索橋：H 形橋塔、主纜、吊索與鋼桁架。入夜主纜亮起白燈，橋面兩側有金黃燈帶，海面映出倒影。"},
    {"title":"夜晚過橋的車流","alt":"夜晚的懸索橋：轎車、小巴與貨車在橋面行駛，頭燈與尾燈亮著，橋頭是碼頭與市區","caption":"橋上和市區道路一樣有車流：頭燈與尾燈沿橋面流動，橋塔頂有紅色航空燈。"},
    { title: "一座有香港氣息的城市", alt: "白天的香城市中心：都會大學、生產力促進局、海濱馬路與住宅商廈", caption: "從公共住宅到玻璃帷幕商廈，大學、生產力局、海濱馬路都是原創像素模型；街上小巴、計程車靠左行駛，城市會隨土地價值自行重建。" },
    { title: "康文署的一天", alt: "運動場、室內體育館、大球場、海洋公園與教堂在日光下並排", caption: "運動場、室內體育館、大球場、海洋公園、教堂：地標與康樂設施逐一解鎖，城市越大選擇越多。" },
    { title: "海濱住宅有自己的節奏", alt: "低密度海濱社區、跨海橋與廟宇", caption: "低密度海濱社區、跨海橋、廟宇與公園並排；分區密度由你決定，建築會隨需求與土地價值自行升級或重建。" },
    { title: "山邊小鎮", alt: "山坡地形上的住宅與秋色樹林", caption: "自訂地形：山丘、坡地與樹林都是地圖的一部分，社區順著山勢興建，每座城市都不一樣。" },
    { title: "黃昏的海面會閃", alt: "日落前的海面反光與海濱商廈", caption: "海面有流動反光，日落前後最美；海濱地價高，商廈與豪宅自然往水邊靠攏。" },
    { title: "從高空看一座港口城市", alt: "縮到最小的城市全景：貨櫃碼頭、機場、跨海橋與市中心", caption: "縮到最小看整座城市：貨櫃碼頭、機場跑道、跨海橋與高密度市中心一目了然。" },
    { title: "玫瑰園國際機場", alt: "客機在跑道上，旁邊是東涌雙語分區路牌", caption: "機場正式運作：客機沿曲線航路降落、滑行入閘再起飛；「東涌」路牌是你自己取的雙語分區名。" },
    { title: "貨櫃碼頭夜間照常運作", alt: "夜晚的貨櫃碼頭：橋式起重機亮燈，貨船泊岸與離港", caption: "貨船由外海駛入、平行靠泊、交換貨櫃再鳴笛離開；碼頭與起重機夜晚有燈，工業區的作息與住宅不同。" },
    { title: "經營自己的公車公司", alt: "運輸營運模式：車隊清單與兩個即時追蹤鏡頭", caption: "公車 DLC：蓋車廠、開路線、買車，看每輛車的載客率與收入，還有即時追蹤鏡頭跟著車跑。" },
    { title: "市中心的高架車站", alt: "白天的高架捷運站：島式月台、兩列列車，旁邊是廟宇、遊樂場與密集樓宇", caption: "地鐵 DLC：軌道可以建在地下、地面或高架；高架站的大廳、樓梯與電梯在地面，兩側各佔一列土地。五門車廂可選 M-Train 或 K-Train 塗裝，一條好的市區線約三年回本。" },
    { title: "夜晚的高架車站", alt: "夜晚的高架站：車廂亮燈的列車停在月台，周圍樓宇與路燈亮起", caption: "入夜後車廂亮燈，頭燈與尾燈和公車一樣；車站看不到燈泡，只見月台與大廳被照亮，與整座城市一起入夜。" },
    { title: "香城夜色，從路燈開始", alt: "傍晚七點多的住宅區，路燈已亮，窗燈逐棟填滿，天上有星", caption: "日落後路燈一起亮起，然後窗燈逐棟填滿；住宅、商業、工業各有自己的開燈比例，醫院警局整夜全開。" },
    { title: "夜晚的香城天際線", alt: "夜晚縮小看的城市：密集燈火、機場與海港", caption: "133 個模型全部有預先烘焙的夜景貼圖，整座城市入夜也不會變慢；深夜逐棟熄燈，凌晨最暗。" },
    { title: "夜訪天壇大佛", alt: "深夜的天壇大佛亮燈，旁邊是霓虹商業街", caption: "地標入夜全開燈到凌晨一點：天壇大佛、霓虹商業街與旁邊的住宅區各有各的夜晚。" },
    { title: "凌晨的海洋公園與大球場", alt: "凌晨十二點半的海洋公園、大球場與體育館，泛光燈亮著", caption: "大型康樂設施夜晚有泛光燈；凌晨過後建築燈火慢慢熄滅，一半的樓只剩路燈。" },
    { title: "下雨的晚上", alt: "雨夜的海港：霧氣、碼頭與城市燈光", caption: "天氣依日夜循環運行：雨、霧、暴雨警告與颱風訊號逐級升降，一場風持續一日到一日半。" },
    { title: "雲層飄過城市", alt: "下午的城市全景，雲影飄過屋頂", caption: "放大到一定倍率會看到雲影飄過屋頂；天色、霧與雨效果可以在檢視選單開關。" },
    { title: "市政會議不只是一個選單", alt: "市政會議視窗：邀請足球明星表演賽的特別議案，顯示費用與議員立場", caption: "特別議案按「幾個月收入」定價，十位官員議員逐一表態；通過後有實際效果與後續新聞。" },
    { title: "香城討論區", alt: "香城討論區貼文：新春求籤結果報紙", caption: "城裡大小事都有網友討論：新春求籤、交通、股市、觀光話題，還有配圖報紙與市民留言。" },
    { title: "幻彩fing香城", alt: "討論區新聞貼：無人機表演中途墜毀", caption: "議會通過的活動會真正發生：每三個月一場無人機表演；出了事也會上新聞、上討論區被罵。" },
    { title: "分區、overlay 與小地圖", alt: "住宅區域 overlay 小地圖，標示各個自訂分區名", caption: "住宅、商業、工業、電力、污染、地價等 overlay，加上你自己命名的雙語分區，一張小地圖看遍全城。" },
    {"title": "海旁龍舟競渡", "alt": "太子海濱步道旁的六隊龍舟決賽與岸邊觀眾", "caption": "城市自動規劃合適的海旁賽道，六隊有速度差異、偏航與碰撞；浮標和龍舟隨波起伏，觀眾在岸邊觀看。"},
    {"title": "午夜三塔搶包山", "alt": "活動空地上的戲棚、三座包山、花牌、攀爬選手與觀眾", "caption": "在海旁平坦活動空地舉行夜間搶包山，12 位選手分攀三塔；從攀爬、採包、返回地面計分，到頒獎與收場都有完整流程。"},
    {"title": "香城夜繽週大排檔", "alt": "夜晚活動空地上的攤車、排隊人潮、圓桌摺凳、燈串與公園燈柱", "caption": "通過【香城夜繽週】法案後，活動空地每晚開設大排檔：攤車沿邊排開，攤販在後方營業，居民排隊、坐下吃宵夜，燈串與燈柱照亮全場。"},
    {"title": "中秋舊區舞火龍", "alt": "夜晚住宅街區道路上，十幾人舉著插滿香的火龍前進，路邊有燈籠柱", "caption": "中秋夜，火龍在住宅最多、最老的街區沿路繞行，轉角時改變方向；路邊掛滿燈籠。維園同時有花燈、賞月人潮與深夜煲蠟。"},
    {"title": "在真實香港開城", "alt": "開新城市畫面：全港總覽圖標出各區，維港兩岸被框選，下方是地區地形、難度、簡介與優勢／代價標籤", "caption": "開新城市時可在全港總覽圖選擇 23 個真實地區之一，每區有自己的難度、優勢與代價；也可以從全港真實地形隨機擷取一張地圖。"},
  ],
  en: [
    { title: "The 18 Districts: one chapter each", alt: "The 18 Districts chapter map: chapters 01 to 18 pinned on a map of Hong Kong, with chapter 1 in North District at three stars", caption: "The new story campaign in 6.0.0: start in a North District new town and work your way through all 18 districts of Hong Kong. Each chapter opens on that district's own map with its own goals and deadline, worth up to three stars; one star unlocks the next chapter." },
    { title: "Prologue: The Secret Order", alt: "Prologue cut-scene: a letter with a royal wax seal on a tong lau desk, with a line from Her Majesty below", caption: "A sealed letter appoints you Mayor of Heung Shing. The story plays out in illustrated cut-scenes and character dialogue, and now and then you choose how to reply." },
    { title: "Every district has its own opening", alt: "Opening art for chapter 16, Wan Chai, \"International XX Centre\": the convention centre, the harbour and a light show, with secretary Kam Mo-ling briefing the mayor", caption: "All 18 chapters open with their own illustration and script. In Wan Chai you are asked to build an \"International XX Centre\": stage events, draw tourists and keep the treasury in surplus. Every district brings local characters and Hong Kong humour." },
    { title: "Goals and deadline at a glance", alt: "Chapter 16 in play: a Wan Chai of malls, a plaza and harbourfront towers, with the chapter panel on the right listing the one-star goals and their progress", caption: "Many chapters start with a town already built - Wan Chai opens with 50,000 people. The panel on the right lists every goal with live progress: the convention centre running, events staged, riders on all four kinds of public transport, months in surplus... Star one has a deadline; stars two and three can wait." },
    { title: "Mid-chapter event: the purple birthday tram", alt: "Event art from the Eastern chapter: a tram wrapped in a purple birthday ad rolls down the street as fans take photos, reported by the news anchor", caption: "Milestones trigger mid-chapter events: once enough people ride the trams in Eastern, fans chip in to wrap a whole tram for their idol's birthday. Each event also turns into news and comments on the Heung Shing Forum." },
    {"title":"Public housing estates, planned whole","alt":"Two public housing estates at the edge of the city: Y-shaped and Harmony-style blocks around gardens, playgrounds, a market and a community centre, with Ocean Park and the city behind","caption":"【Estate Kids】: a dragged public or HOS housing zone becomes one estate. Blocks stand apart around central gardens, playgrounds and parks; a bigger estate keeps lots for a market and a community centre, built once half its blocks are lived in."},
    {"title":"A flyover over the streets","alt":"A city flyover: the ramp rises from the waterfront, grass between the piers, minibuses and cars on the deck, traffic on the street below","caption":"【Under the Flyover】: pick Flyover in the road tool. Four ramp tiles at each end lift the deck over roads, ground-level rail and water. Traffic on the deck and below keeps to its own level."},
    {"title":"A Tsing Ma-style suspension bridge at dusk","alt":"A suspension bridge across a strait at dusk: two H-shaped towers, lit main cables, gold deck lights and reflections on the sea, a container port in front","caption":"Span ten water tiles or more with a suspension bridge: H-shaped towers, main cables, hangers and a steel truss. At night the cables light up white, gold light strips line both sides of the deck, and the sea reflects them."},
    {"title":"Night traffic across the bridge","alt":"The suspension bridge at night: cars, minibuses and lorries on the deck with headlights and tail lights on, the port and the city at the bridgehead","caption":"The bridge carries traffic like any city road: headlights and tail lights stream along the deck, with red aviation lights on top of the towers."},
    { title: "A city that feels like Hong Kong", alt: "Downtown Heung Shing by day: the Metropolitan University, the Productivity Council, a waterfront road, housing and office towers", caption: "From public housing estates to glass office towers, the university, the Productivity Council and the waterfront road are all original pixel models; minibuses and taxis drive on the left, and the city redevelops itself as land values move." },
    { title: "A day out with the LCSD", alt: "Sports grounds, an indoor coliseum, a stadium, Ocean Park and a church side by side in daylight", caption: "Sports grounds, an indoor coliseum, the stadium, Ocean Park, a church: landmarks and leisure facilities unlock one by one, and the bigger the city the more you get to choose." },
    { title: "Waterfront living has its own pace", alt: "Low-density waterfront housing, a cross-harbour bridge and a temple", caption: "Low-rise waterfront estates, a bridge over the water, a temple and parks side by side; you set the zoning density, and buildings upgrade or redevelop on their own with demand and land value." },
    { title: "A town on the hillside", alt: "Housing on sloping terrain among autumn-coloured trees", caption: "Custom terrain: hills, slopes and woods are part of the map, estates climb the hillside, and no two cities look alike." },
    { title: "The sea sparkles at dusk", alt: "Sunlight glinting on the sea before sunset, waterfront office towers beyond", caption: "The water shimmers, at its best around sunset; waterfront land is expensive, so offices and upmarket housing gravitate to the shore." },
    { title: "A port city from above", alt: "The whole city zoomed right out: container port, airport, bridge and downtown", caption: "Zoom all the way out and take in the whole city: the container port, the airport runway, the bridge and the high-density centre in one view." },
    { title: "Rose Garden International Airport", alt: "An airliner on the runway beside the bilingual Tung Chung district sign", caption: "The airport in operation: aircraft land along curved approaches, taxi to a gate and take off again. The Tung Chung sign is a bilingual district name you chose yourself." },
    { title: "The container port works through the night", alt: "The container port at night: cranes lit, ships berthing and departing", caption: "Cargo vessels sail in from open water, berth parallel to the quay, exchange containers and sound their horn as they leave; the port and its cranes are lit at night, and industry keeps different hours from housing." },
    { title: "Run your own bus company", alt: "Transport mode: the fleet list and two live tracking cameras", caption: "The bus expansion: build a depot, open routes, buy buses, watch each vehicle's load factor and takings, and follow any bus with a live tracking camera." },
    { title: "An elevated station downtown", alt: "An elevated metro station by day: an island platform and two trains, a temple, a playground and dense blocks around it", caption: "Metro DLC: lay track underground, on the ground or on viaducts. An elevated station's concourse, stairs and lift stand on the ground, taking a row of land each side. Five-door cars come in M-Train or K-Train livery, and a good line downtown pays back in about three years." },
    { title: "The elevated station at night", alt: "The elevated station at night: lit trains at the platforms, the blocks and street lamps around lit up", caption: "At night the carriages light up, with head and tail lamps like the buses. You never see the station's lamps, only the platform and concourse they light, going into the night with the rest of the city." },
    { title: "Night begins with the street lamps", alt: "A residential district just after seven in the evening: street lamps on, windows filling in one building at a time, stars overhead", caption: "After sunset the street lamps come on together, then the windows fill in building by building; homes, offices and industry each keep their own share lit, and hospitals and police stations stay lit all night." },
    { title: "The Heung Shing skyline at night", alt: "The city zoomed out at night: dense lights, the airport and the harbour", caption: "All 133 models ship pre-baked night textures, so the whole city lights up without slowing down; in the small hours buildings go dark one by one and the night is at its deepest." },
    { title: "The Big Buddha after dark", alt: "The Big Buddha lit up late at night beside a neon commercial street", caption: "Landmarks stay fully lit until one in the morning: the Buddha, the neon shopping street and the housing next door each have their own kind of night." },
    { title: "Ocean Park and the stadium after midnight", alt: "Ocean Park, the stadium and the coliseum at half past midnight under floodlights", caption: "Big leisure facilities are floodlit at night; after midnight the towers wind down until half of them show nothing but street lamps." },
    { title: "A rainy night", alt: "The harbour on a rainy night: mist, the port and the city lights", caption: "Weather runs on the day/night cycle: rain, mist, rainstorm warnings and typhoon signals climb and fall step by step, and a storm lasts a day to a day and a half." },
    { title: "Clouds over the city", alt: "The city in the afternoon with cloud shadows drifting over the rooftops", caption: "Zoom in far enough and cloud shadows drift across the rooftops; sky, mist and rain effects can all be toggled from the View menu." },
    { title: "A council, not just a menu", alt: "The council window: a special resolution to invite a football star for an exhibition match, showing its cost and each member's stance", caption: "Special resolutions are priced in months of income and ten officials take a stance one by one; a passed motion has real effects and its own follow-up news." },
    { title: "The Heung Shing Forum", alt: "A forum post with the newspaper report of the New Year fortune-drawing", caption: "Everything in town gets discussed: the New Year fortune draw, traffic, the stock market, tourism, with illustrated newspaper pages and citizens' comments." },
    { title: "The drone show that went wrong", alt: "A forum news post: a drone crashed mid-show", caption: "What the council passes really happens: a drone light show every three months, and when it goes wrong it makes the news and the forum." },
    { title: "Districts, overlays and the minimap", alt: "The residential overlay minimap with custom district names", caption: "Residential, commercial, industrial, power, pollution and land-value overlays, plus the bilingual districts you named yourself, on one minimap of the whole city." },
    {"title": "Waterfront dragon boat racing", "alt": "Six dragon boat teams racing beside the Prince Edward promenade and spectators", "caption": "The city plans a suitable waterfront course, with varied crew speeds, drifting and collisions. Boats and buoys rise with the waves as spectators watch from shore."},
    {"title": "Three bun towers at midnight", "alt": "A theatre, three bun towers, flower boards, climbing athletes and spectators on event grounds", "caption": "Twelve athletes compete on three towers on flat waterfront event grounds, with climbing, bun collection, descent, scoring, awards and closing."},
    {"title": "The Night Bloom dai pai dong", "alt": "Hawker carts, queues, round tables and stools, string lights and park lamps on event grounds at night", "caption": "Pass the Night Bloom act and event grounds become a dai pai dong every night: carts line the edges with hawkers behind them, neighbours queue and sit down to supper, and string lights and lamp posts light the lot."},
    {"title": "Mid-Autumn fire dragon", "alt": "A dozen carriers bearing an incense-studded fire dragon along a residential street at night, lantern poles at the kerb", "caption": "On Mid-Autumn night a fire dragon winds round the city's oldest block of homes, turning at each corner, with lanterns along the kerbs. Victoria Park has its lantern fair, moon-gazers and late-night candle melting."},
    {"title": "Found your city on real Hong Kong", "alt": "The New City screen: a map of the whole territory with every district marked and Victoria Harbour framed; below, the district's terrain, difficulty, introduction and advantage and cost tags", "caption": "Pick one of 23 real districts on a map of the whole territory, each with its own difficulty, advantages and costs, or draw a random map from Hong Kong's real terrain."},
  ],
  ja: [
    { title: "18区をめぐる：1区に1章", alt: "「18区をめぐる」章マップ：香港の地図に第01〜18章の印、北区の第1章は星3つ獲得済み", caption: "6.0.0の新しいストーリーモード。北区のニュータウンから始めて、香港18区を1区ずつ攻略します。各章はその区の地図で始まり、独自の目標と期限があり、星は最大3つ。星1つで次の章が解放されます。" },
    { title: "序章《女王の密令》", alt: "序章のカットシーン：唐楼の机に置かれた王室の封蝋つきの手紙と、女王陛下のセリフ", caption: "封蝋の密書があなたを香城市長に任命します。物語はイラストのカットシーンとキャラクターの会話で進み、ときには返事を自分で選びます。" },
    { title: "区ごとのオープニング", alt: "第16章 湾仔《国際XXセンター》のオープニング：コンベンションセンター、ビクトリア・ハーバー、光のショー、秘書の金毛玲が任務を説明", caption: "18章それぞれにオープニングのイラストと脚本があります。湾仔では「国際XXセンター」づくりを任され、イベント開催・観光・黒字財政を目指します。各区に地元のキャラクターと香港らしい笑いがあります。" },
    { title: "目標と期限がひと目でわかる", alt: "第16章のプレイ画面：商業施設や広場、海沿いの高層ビルが並ぶ湾仔と、右側に星1つの目標と進捗を並べた章パネル", caption: "多くの章はすでに街がある状態で始まり、湾仔は人口5万人からスタート。右側のパネルに目標と進捗がリアルタイムで並びます：コンベンションセンターの営業、イベント開催、4種類の公共交通の乗客、連続黒字……星1つには期限があり、星2つ・3つはじっくり狙えます。" },
    { title: "章の途中のイベント：紫のバースデー電車", alt: "東区の章の途中イベントのイラスト：紫のバースデー広告で全面ラッピングされた電車が通りを走り、ファンが撮影、ニュースキャスターが報道", caption: "節目を達成すると章の途中でイベントが起こります。東区の電車の乗客が増えると、ファンがお金を出し合って推しの誕生日に電車を丸ごとラッピング。イベントは香城掲示板のニュースや住民コメントにもなります。" },
    {"title":"公営団地をまるごと計画","alt":"市街地の端の公営団地2つ：Y型と和諧式の棟が中庭・遊び場・市場・コミュニティセンターを囲み、奥にオーシャンパークと市街地","caption":"【団地っ子】：公営住宅区や居屋区をドラッグすると1つの団地に。棟の間を空けて中庭・遊び場・公園を配置し、大きな団地には市場とコミュニティセンターの用地があり、入居が半分を超えると建てられます。"},
    {"title":"街路をまたぐ高架道路","alt":"市街地の高架道路：海沿いから坂道が上がり、橋脚の間は芝生、橋の上をミニバスと乗用車が走り、下の通りも通常どおり","caption":"【高架の下で】：道路ツールで「高架」を選択。両端4マスの坂道で、道路・地上の線路・水面を越えます。橋の上と下の車はそれぞれの高さを走ります。"},
    {"title":"夕暮れの青馬大橋風吊り橋","alt":"夕暮れに海峡を渡る吊り橋：H形の主塔2基、光るメインケーブル、金色の橋面ライン、海面の反射、手前にコンテナ港","caption":"水面10マス以上なら吊り橋を架けられます：H形主塔、メインケーブル、ハンガー、鋼トラス。夜はケーブルが白く光り、橋面の両側に金色のライン、海に映り込みます。"},
    {"title":"夜の橋を渡る車の流れ","alt":"夜の吊り橋：乗用車・ミニバス・トラックがヘッドライトとテールライトを灯して走り、橋のたもとに港と市街地","caption":"橋の上も市街地の道路と同じように車が流れます。ヘッドライトとテールライトが橋面を流れ、主塔の上には赤い航空障害灯。"},
    { title: "香港の空気をまとった街", alt: "昼間の香城中心部：都会大学、生産力促進局、海沿いの道路、住宅とオフィスビル", caption: "公営住宅からガラス張りのオフィスビルまで、大学も生産力促進局も海沿いの道路もオリジナルのピクセルモデル。ミニバスやタクシーは左側通行で、街は地価に合わせて自ら建て替わります。" },
    { title: "康文署の一日", alt: "運動場、室内競技場、スタジアム、オーシャンパーク、教会が昼の光の中に並ぶ", caption: "運動場、室内競技場、スタジアム、オーシャンパーク、教会。ランドマークとレジャー施設は一つずつ解放され、街が大きいほど選択肢が増えます。" },
    { title: "海辺の住宅には独自のリズム", alt: "低密度の海辺の住宅地、海を渡る橋、寺院", caption: "低層の海辺の団地、海を渡る橋、寺院と公園が並びます。区画の密度は自分で決め、建物は需要と地価に応じて自ら建て替わります。" },
    { title: "山あいの町", alt: "傾斜地に建つ住宅と秋色の木々", caption: "カスタム地形：丘や斜面や林もマップの一部。団地は山肌に沿って建ち、同じ街は二つとありません。" },
    { title: "夕暮れの海がきらめく", alt: "日没前の海面の反射と海辺のオフィスビル", caption: "海面はゆらめく反射を見せ、日没前後がいちばん美しい。海辺の地価は高く、オフィスや高級住宅は自然と水辺に集まります。" },
    { title: "上空から見る港湾都市", alt: "最大まで引いた街の全景：コンテナ港、空港、橋、中心部", caption: "最大まで引いて街全体を眺める。コンテナ港、空港の滑走路、橋、高密度の中心部が一目で分かります。" },
    { title: "ローズガーデン国際空港", alt: "滑走路上の旅客機と、その脇のバイリンガル地区標識「東涌」", caption: "空港が稼働中：旅客機は曲線の進入路で着陸し、ゲートへ滑走してまた離陸。「東涌」の標識は自分で付けたバイリンガルの地区名です。" },
    { title: "コンテナ港は夜も動く", alt: "夜のコンテナ港：クレーンが灯り、貨物船が接岸・出港", caption: "貨物船は外洋から入り、岸壁に平行に接岸してコンテナを積み替え、汽笛を鳴らして去ります。港とクレーンは夜も灯り、工業地区は住宅とは違う時間で動きます。" },
    { title: "自分のバス会社を経営", alt: "交通モード：車両一覧と2つのライブ追跡カメラ", caption: "バス拡張：車庫を建て、路線を開き、車両を買い、各車の乗車率と収入を確認。ライブ追跡カメラでどのバスでも追いかけられます。" },
    { title: "都心の高架駅", alt: "昼の高架駅：島式ホームと2本の列車、周りに寺院、遊び場、密集したビル", caption: "地下鉄 DLC：線路は地下・地上・高架に敷設できます。高架駅のコンコース・階段・エレベーターは地上にあり、両側に一列ずつ土地を使います。5扉車両は M-Train か K-Train の塗装、良い都心の路線は約3年で回収できます。" },
    { title: "夜の高架駅", alt: "夜の高架駅：車内灯のともる列車がホームに停まり、周りのビルと街灯にも明かりが灯る", caption: "夜は車内が点灯し、前照灯と尾灯はバスと同じ表現。駅の照明器具は見えず、照らされたホームとコンコースだけが街と一緒に夜を迎えます。" },
    { title: "夜は街灯から始まる", alt: "夜7時過ぎの住宅地。街灯はすでに点き、窓の灯りが一棟ずつ増え、空には星", caption: "日没後、街灯はいっせいに点き、窓の灯りは一棟ずつ増えていきます。住宅・商業・工業はそれぞれ点灯する割合が違い、病院と警察は一晩中点いたまま。" },
    { title: "夜の香城スカイライン", alt: "夜に引いて見た街：密集する灯り、空港、港", caption: "133種すべてのモデルが焼き込み済みの夜景テクスチャを持ち、街全体が灯っても重くなりません。深夜には一棟ずつ消灯し、未明がいちばん暗くなります。" },
    { title: "夜の天壇大仏", alt: "深夜にライトアップされた天壇大仏と、隣のネオン街", caption: "ランドマークは午前1時まで全点灯。大仏、ネオンの商店街、隣の住宅地にはそれぞれの夜があります。" },
    { title: "深夜のオーシャンパークとスタジアム", alt: "午前0時半のオーシャンパーク、スタジアム、競技場。投光器が灯る", caption: "大型レジャー施設は夜間に投光器で照らされます。深夜を過ぎると建物の灯りは徐々に消え、半分は街灯だけになります。" },
    { title: "雨の夜", alt: "雨の夜の港：霧、埠頭、街の灯り", caption: "天気は昼夜サイクルに合わせて動きます。雨、霧、豪雨警報、台風シグナルは段階的に上下し、嵐は1日から1日半続きます。" },
    { title: "街を流れる雲", alt: "午後の街の全景。雲の影が屋根の上を流れる", caption: "十分に拡大すると雲の影が屋根の上を流れます。空、霧、雨の効果は表示メニューで切り替えられます。" },
    { title: "議会は単なるメニューではない", alt: "議会ウィンドウ：サッカースターを招くエキシビションマッチの特別決議。費用と各議員の立場を表示", caption: "特別決議は「月収の何か月分」で価格が決まり、10人の議員が一人ずつ態度を示します。可決された動議は実際に効果を持ち、続報のニュースになります。" },
    { title: "香城フォーラム", alt: "フォーラムの投稿：新春おみくじの結果を伝える新聞", caption: "街のあらゆることが話題になります。新春のおみくじ、交通、株式市場、観光。図版付きの新聞紙面と市民のコメントも。" },
    { title: "失敗したドローンショー", alt: "フォーラムのニュース投稿：ショーの途中でドローンが墜落", caption: "議会で可決されたことは本当に起こります。3か月ごとのドローンショー、そして失敗すればニュースとフォーラムで叩かれます。" },
    { title: "地区、オーバーレイ、ミニマップ", alt: "自分で名付けた地区名が入った住宅オーバーレイのミニマップ", caption: "住宅・商業・工業・電力・汚染・地価などのオーバーレイと、自分で名付けたバイリンガルの地区。ミニマップ一枚で街全体を見渡せます。" },
    {"title": "海沿いのドラゴンボート競走", "alt": "太子の遊歩道と観客のそばで決勝を競う6チーム", "caption": "都市が適切な海沿いのコースを自動配置。速度差、コースの逸脱や衝突があり、船とブイが波に揺れる競走を沿岸の観客が見守ります。"},
    {"title": "真夜中の3基の饅頭塔", "alt": "イベント広場の劇場、3基の饅頭塔、花看板、登る選手と観客", "caption": "海沿いの平らなイベント広場で男女12人が3基の塔に挑戦。登り、饅頭集め、下降、採点、表彰、閉場まで進行します。"},
    {"title": "香城夜繽週の大排檔", "alt": "夜のイベント広場に並ぶ屋台、行列、丸テーブルと椅子、電球の列と公園灯", "caption": "香城夜繽週の条例が成立すると、イベント広場は毎晩大排檔に。屋台が縁に並び、売り子が奥で店を開き、住民が並んで夜食を囲み、電球と街灯が広場を照らします。"},
    {"title": "中秋の火龍舞", "alt": "夜の住宅街を、線香を挿した火龍を担いで進む十数人と、道端の灯籠柱", "caption": "中秋の夜、火龍が古い住宅街区を巡り、角ごとに向きを変えます。道端には灯籠。ビクトリア・パークでは灯籠祭り、月見客、深夜のろうそく遊びも。"},
    {"title": "本物の香港に街をつくる", "alt": "新しい都市の画面：香港全図に各地区の印、ヴィクトリア・ハーバーを枠で囲み、下に地区の地形、難易度、紹介、長所と短所のタグ", "caption": "香港全図から実在の23地区を選んで街をつくれます。地区ごとに難易度と長所・短所があり、香港の実際の地形からランダムにマップを選ぶこともできます。"},
  ],
};

// ── Manual table (special building unlock spec) ─────────────────────────────
const SITE_MANUAL_ROWS = {
  "zh-HK": [
    ["社區廟宇", "人口 3,000", "最多 4 座"],
    ["教堂", "人口 5,000", "最多 2 座"],
    ["立法會", "人口 10,000", "最多 1 座；達標後才出現"],
    ["大佛", "人口 12,000", "最多 1 座"],
    ["大型廟宇", "人口 12,000；吸引力 35", "最多 1 座"],
    ["太空館", "人口 15,000；「科研發展法」生效", "最多 1 座"],
    ["貨櫃碼頭", "人口 15,000；4×4 footprint 貼住連續四格水邊，或沙灘後方緊接海水", "不限數量"],
    ["文化中心", "人口 20,000", "最多 1 座"],
    ["會展中心／紅磡體育館", "人口 30,000", "各最多 1 座"],
    ["海洋公園", "立法會；人口 35,000；月收入 $6,000；月盈餘 $1,000；經濟 50；支付 $10,000 提案並獲批", "批准前隱藏；8×8；建造費 $22,000"],
    ["城超聯主場", "人口 40,000", "最多 1 座"],
    ["股票交易所", "立法會；人口 50,000；「股票交易所法案」生效", "最多 1 座；達標後才出現"],
    ["美利樓", "城市吸引力 60", "最多 1 座"],
    ["玫瑰園國際機場", "立法會；人口 80,000；月收入 $12,000；月盈餘 $2,000；經濟 65；支付 $25,000 提案並獲批", "批准前隱藏；12×12；建造費 $150,000"],
  ],
  "zh-TW": [
    ["社區廟宇", "人口 3,000", "最多 4 座"],
    ["教堂", "人口 5,000", "最多 2 座"],
    ["立法會", "人口 10,000", "最多 1 座；達標後才出現"],
    ["大佛", "人口 12,000", "最多 1 座"],
    ["大型廟宇", "人口 12,000；吸引力 35", "最多 1 座"],
    ["太空館", "人口 15,000；「科研發展法」生效", "最多 1 座"],
    ["貨櫃碼頭", "人口 15,000；4×4 footprint 緊貼連續四格水邊，或沙灘後方緊接海水", "不限數量"],
    ["文化中心", "人口 20,000", "最多 1 座"],
    ["會展中心／紅磡體育館", "人口 30,000", "各最多 1 座"],
    ["海洋公園", "立法會；人口 35,000；月收入 $6,000；月盈餘 $1,000；經濟 50；支付 $10,000 提案並獲通過", "批准前隱藏；8×8；建造費 $22,000"],
    ["城超聯主場", "人口 40,000", "最多 1 座"],
    ["證券交易所", "立法會；人口 50,000；「證券交易所法案」生效", "最多 1 座；達標後才出現"],
    ["美利樓", "城市吸引力 60", "最多 1 座"],
    ["玫瑰園國際機場", "立法會；人口 80,000；月收入 $12,000；月盈餘 $2,000；經濟 65；支付 $25,000 提案並獲通過", "批准前隱藏；12×12；建造費 $150,000"],
  ],
  en: [
    ["Community Temple", "Population 3,000", "Max 4"],
    ["Church", "Population 5,000", "Max 2"],
    ["Legislative Council", "Population 10,000", "Max 1; appears once reached"],
    ["Big Buddha", "Population 12,000", "Max 1"],
    ["Grand Temple", "Population 12,000; Attractiveness 35", "Max 1"],
    ["Space Museum", "Population 15,000; “Science Development Act” in effect", "Max 1"],
    ["Container Port", "Population 15,000; a 4×4 footprint touching four contiguous waterfront tiles, or a beach with open water directly behind it", "Unlimited"],
    ["Cultural Centre", "Population 20,000", "Max 1"],
    ["Convention Centre / Hung Hom Coliseum", "Population 30,000", "Max 1 each"],
    ["Ocean Park", "Legislative Council built; population 35,000; monthly income $6,000; monthly surplus $1,000; economy 50; pay $10,000 to submit a proposal and have it approved", "Hidden until approved; 8×8; build cost $22,000"],
    ["Football Stadium", "Population 40,000", "Max 1"],
    ["Stock Exchange", "Legislative Council built; population 50,000; “Stock Exchange Act” in effect", "Max 1; appears once reached"],
    ["Murray House", "City attractiveness 60", "Max 1"],
    ["Rose Garden International Airport", "Legislative Council built; population 80,000; monthly income $12,000; monthly surplus $2,000; economy 65; pay $25,000 to submit a proposal and have it approved", "Hidden until approved; 12×12; build cost $150,000"],
  ],
  ja: [
    ["地域寺院", "人口 3,000", "最大 4 棟"],
    ["教会", "人口 5,000", "最大 2 棟"],
    ["立法会", "人口 10,000", "最大 1 棟；条件達成後に出現"],
    ["大仏", "人口 12,000", "最大 1 棟"],
    ["大型寺院", "人口 12,000；魅力度 35", "最大 1 棟"],
    ["宇宙博物館", "人口 15,000；「科学研究発展法」施行中", "最大 1 棟"],
    ["コンテナ港", "人口 15,000；4×4 フットプリントが連続4マスの水辺に接している、またはビーチの背後がすぐ海であること", "上限なし"],
    ["文化センター", "人口 20,000", "最大 1 棟"],
    ["コンベンションセンター／紅磡コロシアム", "人口 30,000", "各最大 1 棟"],
    ["オーシャンパーク", "立法会建設済み；人口 35,000；月収 $6,000；月間黒字 $1,000；経済指数 50；$10,000 を支払い議案を提出し可決", "承認前は非表示；8×8；建設費 $22,000"],
    ["サッカースタジアム", "人口 40,000", "最大 1 棟"],
    ["証券取引所", "立法会建設済み；人口 50,000；「証券取引所法」施行中", "最大 1 棟；条件達成後に出現"],
    ["マレーハウス", "都市魅力度 60", "最大 1 棟"],
    ["ローズガーデン国際空港", "立法会建設済み；人口 80,000；月収 $12,000；月間黒字 $2,000；経済指数 65；$25,000 を支払い議案を提出し可決", "承認前は非表示；12×12；建設費 $150,000"],
  ],
};

const SITE_MANUAL_NOTES = {
  "zh-HK": [
    { label: "科學園", text: "高等教育至少 0.80，並只會使用 2×2 或以上工業 footprint；科研發展法會提高出現機率。" },
    { label: "出現比例", text: "公共／大眾房屋（L）喺中高密度區為大宗，最高質素地段都仲有五成；私樓（M）為次要，豪宅／甲級寫字樓（H）為真正少數，最高質素地段封頂約一成半。" },
    { label: "UH 富豪住宅", text: "只限低密度嘅 3×3 莊園地段，並要求高地價、景觀、環境、健康、經濟及低污染，最高質素區間基本權重 3%。" },
    { label: "UH 世界級摩天大樓", text: "只限高密度商業，城市必須同時有股票交易所及機場，代表匯豐總行、中銀大廈呢類全城獨有地標，並無數量上限。" },
    { label: "低密度規劃永久鎖定", text: "一幅地一經劃為低密度住宅，就永遠唔可以再改做中／高密度，保持村屋、別墅嘅低層風貌。" },
    { text: "H／UH 按個別地段評估，不屬於全城一次性解鎖。" },
  ],
  "zh-TW": [
    { label: "科學園", text: "高等教育指數至少 0.80，並只會使用 2×2 或以上工業 footprint；科研發展法會提高出現機率。" },
    { label: "出現比例", text: "公共／大眾住宅（L）在中高密度區佔大多數，最高品質地段仍有五成；私人住宅（M）為次要，豪宅／甲級寫字樓（H）是真正的少數，最高品質地段封頂約一成半。" },
    { label: "UH 頂級豪宅", text: "只限低密度的 3×3 莊園地段，並要求高地價、景觀、環境、健康、經濟及低污染，最高品質區間基本權重 3%。" },
    { label: "UH 世界級摩天大樓", text: "只限高密度商業區，城市必須同時擁有證券交易所及機場，代表匯豐總行、中銀大廈這類全城獨有地標，並無數量上限。" },
    { label: "低密度規劃永久鎖定", text: "一塊地一旦劃為低密度住宅，就永遠不能再改為中／高密度，保持透天厝、別墅的低層風貌。" },
    { text: "H／UH 依個別地段評估，不屬於全城一次性解鎖。" },
  ],
  en: [
    { label: "Science Park", text: "Higher-education index at least 0.80, and only spawns on a 2×2 or larger industrial footprint; the Science Development Act increases the odds." },
    { label: "Appearance ratio", text: "Public/mass housing (L) is the majority in medium/high-density areas - still fifty percent even on the highest-quality plots. Private housing (M) is the solid second tier; premium housing/Grade-A offices (H) are a genuine minority, capped at roughly fifteen percent even on the best plots." },
    { label: "UH luxury estates", text: "Only possible on a low-density 3×3 estate-lot site, requiring high land value, scenery, environment, health, economy and low pollution - base weight 3% in the top quality band." },
    { label: "UH world-class skyscrapers", text: "Only possible in high-density commercial zones; the city must have both a stock exchange and an airport. These represent one-of-a-kind city landmarks (HSBC HQ, Bank of China Tower) with no cap on count." },
    { label: "Permanent low-density lock", text: "Once a plot is zoned low-density residential, it can never be rezoned medium/high density again, preserving the low-rise character of village houses and villas." },
    { text: "H/UH are evaluated per plot rather than unlocked citywide all at once." },
  ],
  ja: [
    { label: "サイエンスパーク", text: "高等教育指数が0.80以上、かつ工業建築のフットプリントが2×2以上でのみ出現。「科学研究発展法」で出現率が上昇します。" },
    { label: "出現比率", text: "公共・大衆住宅（L）は中高密度エリアで多数派となり、最高品質の土地でも5割を維持します。民間住宅（M）はその次に多く、高級住宅／甲級オフィス（H）は真の少数派で、最高品質の土地でも約1割5分が上限です。" },
    { label: "UH 高級邸宅", text: "低密度の 3×3 邸宅区画でのみ出現可能。高い地価・景観・環境・健康・経済指数と低い汚染度が必要で、最高品質帯での基本ウェイトは3%です。" },
    { label: "UH 世界クラスの超高層ビル", text: "高密度商業地区でのみ出現可能で、都市に証券取引所と空港の両方が必要です。匯豐（HSBC）本店ビルや中銀大廈のような唯一無二のランドマークを表しており、棟数に上限はありません。" },
    { label: "低密度計画の永久ロック", text: "一度低密度住宅として区画指定された土地は、二度と中密度・高密度に変更できません。村家や別荘の低層な街並みを維持します。" },
    { text: "H／UH は区画ごとに個別評価され、都市全体で一斉に解禁される仕組みではありません。" },
  ],
};

// ── Feature list (bottom strip) ──────────────────────────────────────────────
const SITE_FEATURE_LIST = {
  "zh-HK": ["日夜循環：一個顯示日就係遊戲入面一個月","133 個模型全部有預先烘焙嘅夜景燈光","天氣、暴雨警告同颱風跟日夜時鐘行","獨立經營嘅香城巴士公司","貨櫃碼頭、貨船航線同玫瑰園國際機場","立法會特別議案按月收入定價","香城討論區、報章同選用嘅雲端 AI 新聞","本機存檔、完全免費、無內購"],
  "zh-TW": ["日夜循環：一個顯示日就是遊戲裡的一個月","133 個模型全部有預先烘焙的夜景燈光","天氣、暴雨警告與颱風依日夜時鐘運行","獨立經營的公車公司","貨櫃碼頭、貨船航線與玫瑰園國際機場","立法會特別議案按月收入定價","香城討論區、報紙與選用的雲端 AI 新聞","本機存檔、完全免費、無內購"],
  en: ["Day/night cycle: one displayed day is one game month","Pre-baked night lighting on all 133 models","Weather, rainstorm warnings and typhoons on the sky clock","A standalone, player-run bus company","Container port, cargo shipping and Rose Garden International Airport","Council resolutions priced in months of income","The Heung Shing Forum, newspapers and optional cloud AI news","Local saves, completely free, no in-app purchases"],
  ja: ["昼夜サイクル：表示上の1日がゲーム内の1か月","133種すべてのモデルに焼き込み済みの夜景照明","天気・豪雨警報・台風は昼夜の時計で進行","独立経営のバス会社","コンテナ港、貨物船の航路、ローズガーデン国際空港","月収の何か月分かで価格が決まる議会決議","香城フォーラム、新聞、任意のクラウド AI ニュース","ローカルセーブ、完全無料、アプリ内課金なし"],
};

// ── Changelog ─────────────────────────────────────────────────────────────────
const SITE_CHANGELOG = {
  "zh-HK": [
    {"version":"v6.4.3","date":"2026-12-07","dateLabel":"2026年12月7日","title":"上車","items":["修正 web 版起唔到分區：喺彈出嘅密度選單揀低／中／高密度，只改咗密度冇換工具，撳地圖仍然用返上一個工具（例如起咗電線）；而家揀密度、屋宇類型或工業類型都會即刻換成嗰個分區工具。", "用 iPad 等大平板玩電腦版介面時，撳住宅區個密度選單會彈出又即刻收返，已修正。", "密度選單同公園選單改為撳一下開、再撳一下收，撳畫面其他位置或按 Esc 都會收；滑鼠移過唔會再自動彈出、收埋或轉部門。"]},
    {"version":"v6.4.2","date":"2026-12-06","dateLabel":"2026年12月6日","title":"上車","items":["輕鐵都有得揀：路線卡撳「加輕鐵…」打開車款清單，同買巴士一樣有縮圖；揀咗嗰款放大，撳圖轉方向睇，列出年份、價錢、載客量、保養同車隊現有幾多卡。", "七款輕鐵，各有載客量、價錢同保養：第一期 Comeng 同第二期 Kawasaki（原裝橙色）、第一期 Comeng、第二期 Kawasaki 同第三期 Goninan（九鐵色）、第四期同翻新第一期（港鐵色，兩對門）；車速一樣。舊存檔嘅輕鐵變成第一期 Comeng（原裝橙色），數字同以前一樣。", "輕鐵只係一邊有門：兩卡連掛時第二卡鏡像反轉，兩卡車門同一邊；喺尾站掉頭之後，車門都向住路邊。"]},
    {"version":"v6.4.1","date":"2026-12-06","dateLabel":"2026年12月6日","title":"上車","items":["巴士比例：九巴紅白、新巴雙層、龍運機場巴士、中巴空調巴士（白）同（米藍）原本跟真車比例畫，喺路上顯得太瘦太長；而家車身長度、車頭闊度同車高跟返九巴雙層巴士，九巴紅白同新巴車頭再窄少少。新巴新款、九巴舊款同中巴舊款唔變。","改咗比例嘅巴士，車頭燈同車尾燈跟新車身重新擺位。"]},
    {"version":"v6.4.0","date":"2026-12-06","dateLabel":"2026年12月6日","title":"上車","items":["車廠「買巴士」改成 OpenTTD 式清單：每款車有縮圖，揀咗嗰款喺右邊放大，撳圖轉方向睇；列出價錢、載客量、最高速度、每月載客上限、營運成本、車身同車隊現有幾多部，可以排序。", "路線卡「＋加車…」打開同一張清單，寫住派往邊條路線；買咗即刻出車，條路線之後預設用呢款。", "十款巴士，各有載客量、速度、價錢同營運成本：九巴雙層、城巴特快、新巴雙層、九巴舊款同中巴舊款（平但細、慢）、九巴紅白、中巴空調白同米藍、龍運機場巴士（最快）、新巴新款（載客最多）；中巴舊款同中巴空調米藍各有兩款車身。", "公司巴士喺路上用返自己款式嘅樣，載客量同速度跟款式；新巴士夜晚有車頭燈同車尾燈，巴士唔再開車廂光管；巴士資料顯示車款名、載客量同最高速度。"]},
    {"version":"v6.3.3","date":"2026-12-06","dateLabel":"2026年12月6日","title":"香蕉你個芭樂","items":["地圖外圍按鄰區揀景觀：元朗、天水圍出農田、魚塘同村屋，上水出農地，西貢、大嶼山、南丫島出郊野，觀塘、油尖旺等市區喺地圖後面延續市區；貼住地圖邊跟返地圖邊有嘅嘢，越出越似鄰區。","農田有菜田、新苗、翻土同荒廢農地；魚塘有泥基圍同反光；村屋係丁屋，大啲嘅村有祠堂，沿路同路軌聚集；延續嘅市區越出越矮、融入霧中，夜晚跟原本嗰棟樓亮燈。","地鐵、輕鐵地面路軌去到地圖邊會一路伸出去；延伸出外圍嘅道路改為平鋪，唔再好似凸起嘅堤壩。","鏡頭只可以喺地圖菱形入面郁，去到邊同角就停；夜晚外圍逐格對準地圖暗度；換咗地圖大細之後夜晚唔會再成張地圖暗晒。"]},
    {"version":"v6.3.2","date":"2026-12-05","dateLabel":"2026年12月5日","title":"香蕉你個芭樂","items":["夜晚地圖外圍跟住地圖一齊變暗：冇燈嘅郊區（例如元朗）夜晚差唔多全黑，但外圍地帶、近邊嘅樹同遠景之前仲係光嘅。而家外圍貼住地圖邊用同一個暗度，再慢慢過渡到郊野嘅全暗；近邊嘅樹同遠山變成夜空前面嘅黑影，天空唔變。"]},
    {"version":"v6.3.1","date":"2026-12-05","dateLabel":"2026年12月5日","title":"香蕉你個芭樂","items":["地圖唔再浮喺半空：四邊加咗一圈 16 格嘅「區域景觀延伸」，唔可以起嘢、唔參與模擬，按地圖邊延伸海、草地同樹林；直衝出地圖嘅道路（「往元朗」嗰啲）會一直延伸出去。","地圖背面企住遠景：近景樹林、中景山同電塔、遠山，海邊係海岸小島；維港一帶嘅地區喺海對岸見到天際線，夜晚亮燈。","一切慢慢過渡：外圍由地圖邊嘅深淺同樹木密度開始，越出越多霧，最後融入地平線色；天空同雲都跟等角方向，日落、夜晚、落雨、打風跟住變。近邊凸起地形嘅岩石切面改成草坡。","慳資源：地圖填滿畫面時唔畫，樹按區塊先至建立；網頁版相容模式同香港全境模式冇呢層。"]},
    {"version":"v6.3.0","date":"2026-12-05","dateLabel":"2026年12月5日","title":"香蕉你個芭樂","items":["中文分開兩種語言：「香港中文」同「台灣中文」，喺設定或者選單「語言」揀。","台灣中文唔係逐字轉：介面、教學、《玩轉18區》劇本、香城討論區、報紙、議會、勳章、求籤同戀人故事，全部用台灣講法重寫，好似當年台灣配音港產片咁在地化（「香蕉你個芭樂」就係咁嚟）。一般詞轉台灣講法（巴士→公車、的士→計程車），香港專名照留（九巴、天星小輪、地名）。","第一次開遊戲會跟你部機嘅語言：網頁版跟瀏覽器，電腦版跟系統語言（香港／澳門／廣東話→香港中文，台灣→台灣中文，日文→日本語，其他→English）。自己揀過語言就一直用你揀嗰個。","補返英文同日文版漏咗嘅 89 句翻譯；修正手機版未揀地圖圖層就打開「地圖」面板會出錯。"]},
    {"version":"v6.2.13","date":"2026-12-05","dateLabel":"2026年12月5日","title":"天橋底下","items":["地圖外面嘅天空唔再係單一顏色：由天頂到地平線嘅漸層，加上慢慢飄動嘅雲；中午藍天白雲、日落珊瑚粉橙、黃昏紫色，天氣越差雲越多、越灰越暗。地圖填滿畫面時唔畫，幾乎唔佔資源。","手機版轉正：刪除 Beta 告示；訊息欄改為走馬燈，撳落去開香城討論區；載入城市面板改為直排卡片，唔再切走城市名同刪除掣。","《玩轉18區》喺城市撳章節地圖會先離開城市、全螢幕選關；未開城市時有新版本會直接更新，唔再彈出詢問。"]},
    {"version":"v6.2.12","date":"2026-12-05","dateLabel":"2026年12月5日","title":"天橋底下","items":["電車站、地鐵站、碼頭同輕鐵站有自己嘅站牌：電車綠底雙向站號（01E／04W）、地鐵紙皮石牆（太子紫、尖沙咀黃，17 個真站用真顏色）、舊碼頭毛筆牌匾連「往 X」航線、輕鐵深藍月台牌連路綫號碼。同巴士站牌一樣，交通模式放大到 1x 或以上先出。","車站自動用所在地名（唔再叫「地鐵站 3」），同一個地方兩三個站加（北）（南）或（西）（東）；改名留空就用返地名。","輕鐵路綫號碼按兩個總站距離分 5、6、7 字頭（505、610、705 起），唔會再撞號。"]},
    {"version":"v6.2.11","date":"2026-12-05","dateLabel":"2026年12月5日","title":"天橋底下","items":["交通模式新巴士站牌：九巴紅色圓牌或城巴黃色直牌（設定 → 巴士站牌款式），顯示途經路線，擋喺高樓後面都睇到；撳路線牌加減車站，撳站名板改名。","實景地圖（24 張預設、香港實景、香港全境）用返地政總署 212 個真實地名同屋邨：維港兩岸有中環同尖沙咀，自動車站名直接用真實地名。","網頁版手機繪圖失效時會存檔，再以相容模式（Canvas）重新開啟，唔再不停重新載入；手機開新城市唔會即刻彈出鍵盤。"]},
    {"version":"v6.2.10","date":"2026-11-29","dateLabel":"2026年11月29日","title":"天橋底下","items":["手機大城市更順：只畫畫面入面嘅嘢，模擬手機每秒畫面由 4 格升到 7 格，8x 產生嘅記憶體垃圾少咗約三分之一。","手機節日裝飾用一半解像度（年宵市場 120 → 30 MB）；龍舟扒艇聲同雪糕車音樂改為邊播邊解，行雷聲轉單聲道。","最壞情況（夜晚、節日、打風、所有聲音、最高速度）：一般手機 392 → 313 MB，舊手機 606 → 474 MB。"]},
    {"version":"v6.2.9","date":"2026-11-29","dateLabel":"2026年11月29日","title":"天橋底下","items":["地鐵同輕鐵高架可以跨海（避風塘、碼頭附近同海濱除外），亦可以跨過對方嘅地面路軌同電車路：高過對方兩層，路軌上面唔起橋墩，船同郵輪喺下面穿過。","手機版慳記憶體：網頁版音樂、街道聲、龍舟音樂同鑼鼓改為邊播邊解，地鐵輕鐵嘅圖用到先載，8x 產生嘅垃圾少咗近四成；大城市夜晚加節日由 720 MB 降到 384 MB。","修正手機上高架站要等好耐先出現；網頁版加閃退保護：收埋分頁會存檔，閃退或重新載入後自動接返城市。"]},
    {"version":"v6.2.8","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["三座或以上嘅公屋邨會喺前排近馬路起冬菇亭：瓦頂下嘅香城茶餐廳，有平台、欄杆、花槽同食緊嘢嘅街坊，入夜球形街燈會著。","的士按運輸署營運範圍跟地區：港島九龍只有紅的，新界綠的營運區綠的為主，大嶼山同機場先有藍的。","《玩轉18區》新開章節由第 1 章 1978 年開始，每章加一年，到第 18 章 1995 年；故事同目標不變。"]},
    {"version":"v6.2.7","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["手機起雙線來回路冇最短限制：以前被當成天橋要最少九格，依家撳一格都起到兩格。","手機預覽顯示埋兩條線，過海或撞到輕鐵路軌變紅；雙線來回路好似普通馬路咁上落斜坡。","修正高地上嘅中央分隔帶：花槽、欄杆同樹以前陷咗落路面下，依家企返喺路面上。"]},
    {"version":"v6.2.6","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["中央分隔帶嘅矮樹籬款改用全新花槽：石壆圍住矮樹籬同紅、黃、粉紅花，五種長度、兩頭橢圓收口，每段路長短混排；加樹款嘅樹種喺花槽入面。","棕櫚樹花槽多咗：路兩邊一成地段係中密度或以上嘅商舖、寫字樓就會用（以前要接近兩成高密度商廈）。","網頁版匯入城市存檔更穩定：揀咗存檔偶然冇反應嘅問題已經修正。"]},
    {"version":"v6.2.5","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["馬路工具新增「雙線來回」：拉一下就起好每邊兩線嘅路。","兩格闊嘅路（舊存檔都有）直路段自動加中央分隔帶，按附近揀款：棕櫚樹花槽、行人欄杆、矮樹籬加樹或者矮樹籬；路尾、路口前一格停，唔阻掉頭轉彎，有電車輕鐵路軌就冇。","分隔帶上每 30 米一支雙頭 T 型街燈，晚上照住兩邊行車線。","修正輕鐵平交道卡死：紅燈前停低嘅車被當成喺路軌上，輕鐵同車互相等，附近成片路塞死。"]},
    {"version":"v6.2.4","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["車唔再疊埋一齊：每款車按車身長度跟車、留少少空隙，路口有車打橫或轉彎就喺路口外等；同線巴士至少隔 1.25 格，唔再黐埋。","總站：巴士同電車平行停站，停完向前行少少再掉頭；兩卡輕鐵喺同一條路軌停站，成列倒返轉頭。","橋同海底隧道載住兩頭之間嘅車流，長懸索橋中間唔再冇車；修正懸索橋錨碇座穿模同橋底浮起嘅路牌。","新增高架路牌：參考運輸署《運輸策劃及設計手冊》，喺天橋、懸索橋、海底隧道同區外連線引道搭龍門架，每條線一塊中英對照牌，入夜有燈。"]},
    {"version":"v6.2.3","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["修正公屋、居屋屋邨冇交通：以前樓宇要喺左上角兩步內有路先計交通，屋邨嘅樓喺邨中間，全部計唔到；全城大約兩成人口一樣漏計。","交通改由地段最近嘅路出入，同起樓一樣 5 格內都計；屋邨嘅樓經邨內行人路出屋邨四周嘅路。太子展示城屋邨門口條路由 0.05 升到 0.51。","全城交通指數維持原本水平（0.266 → 0.268），《玩轉18區》各章開局市鎮持平或略低，交通目標唔會變難。"]},
    {"version": "v6.2.2", "date": "2026-11-28", "dateLabel": "2026年11月28日", "title": "天橋底下", "items": ["手機改用 GPU 壓縮建築圖（ASTC 6x6），記憶體得原本九分一：太子大城市連長懸索橋，手機峰值由 483 MB 降到 284 MB。", "手機要下載嘅建築圖由 136 MB 減到 43.5 MB，入城快啲、慳數據。", "冇 ASTC 嘅手機、電腦同桌面版照用原本嘅圖；壓縮圖載唔到會即刻改載原圖。發佈前記憶體檢查兩條路都要過。", "官網畫廊新增公屋屋邨、行車天橋同懸索橋黃昏、夜景截圖。"]},
    {"version":"v6.2.1","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["修正手機瀏覽器玩一陣就閃退：大城市入夜會載晒每款建築四款夜間圖而且唔釋放，加埋懸索橋每格一張主纜圖，記憶體爆咗手機上限。太子大城市連長懸索橋嘅峰值由大約 1.2 GB 降到 477 MB。","瀏覽器版只為畫面入面嘅建築載入夜間圖，超出預算就放走；手機用兩款夜間變化，以一半尺寸載入。","懸索橋主纜、吊索同纜燈改用三張共用細圖砌成，放大更清楚。","新增發佈前記憶體檢查：遊戲自己嘅 texture 同 heap 合計要喺 500 MB 以內。版本名改返【天橋底下】。"]},
    {"version":"v6.2.0","date":"2026-11-28","dateLabel":"2026年11月28日","title":"天橋底下","items":["馬路工具新增天橋同懸索橋，電腦手機都用得。兩頭各四格斜路，橋面升高四級，可以跨馬路、地面地鐵、輕鐵同海面。","立交橋面同橋底車流分層，車同巴士各行各路；拆橋面保留下面嘅馬路同路軌。","青馬式懸索橋最少跨十格海，有橋塔、纜索、夜間燈光同海面倒影。","地面馬路可以打橫跨輕鐵，形成平交路；新橋資料可存讀，舊橋存檔繼續支援。"]},
    {"version":"v6.1.3","date":"2026-11-26","dateLabel":"2026年11月26日","title":"屋邨仔","items":["修正屯門一星跨區巴士 KPI 漏計：乘客喺區外站已上車、但未返圖內落車，現時亦會計入載客路線，唔會因為巴士仍喺圖外而少計。","同步修正實時區外客量統計；空線同停駛線照舊唔計，同一條路線唔會重複計數。","已驗證 5 條載客線、其中 3 條跨區時正常月底授星，以及存檔重載後保留路線判定。"]},
    {"version":"v6.1.2","date":"2026-11-26","dateLabel":"2026年11月26日","title":"屋邨仔","items":["工業選單新增「一般工業區／科學園區」，電腦同手機都可以直接劃科學園，只起科研建築，最少 2×2 格。","一般工業需求加入居民消費、商業供應鏈同就業需要；科研需求隨教育同科研政策增加，未有第一座科學園都會計算，供應過多則回落。","保留高等教育 80% 後一般工業自然轉型；科學園升降級保留科研建築。","第二關二星巴士目標由每月 3,000 降至 1,500 人次；直接劃地起嘅科學園會計入科研樓同 300 職位目標，達標後月底正常授星。"]},
    {"version":"v6.1.1","date":"2026-11-26","dateLabel":"2026年11月26日","title":"屋邨仔","items":["修正手機玩一陣就閃退、退返主畫面：瀏覽器版以前會將每首播過嘅歌留喺記憶體（每首 65–104 MB），而家只保留播緊嗰首。","修正新城市出現 UFO 時每格畫面出錯。"]},
    {"version":"v6.1.0","date":"2026-11-24","dateLabel":"2026年11月24日","title":"屋邨仔","items":["拖一塊公屋區或居屋區就係一個屋邨：照房委會咁成個邨規劃，座與座有樓距，中間有中庭同公園，唔會再有起唔到樓嘅空位。","公屋 4 座有社區中心、6 座有街市、8 座有球場；休憩用地跟香港標準每人 1 m²；第一個 2x2 係籃球場。","同邨同款，唔同屋邨輪住用和諧式、Y型、舊長型；斜坡屋邨分層平台，斜坡種樹；8x8 公屋地盤用安泰邨成邨圖。","劃地預覽（電腦同手機）顯示規劃圖、座數同人口；第 1 章只開放私人住宅。"]},
    {"version":"v6.0.15","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["手機版加入輕鐵：交通頁有輕鐵路軌（地面／高架）、輕鐵站同輕鐵路線，同電腦版一樣。","輕鐵未開放時會講明：人口到 15,000，再喺立法會通過【輕便鐵路撥款】；第 7 章屯門任務卡都有講。"]},
    {"version":"v6.0.14","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["手機推土機拆得地鐵、電車同輕鐵路軌同車站（先拆站、再拆路軌，路面保留）；新增「地底」開關拆地鐵隧道。","造景模式開「香港全境」都有 $10 億；新城市開局鏡頭對住陸地，唔會成個畫面係海。","教育值只計住宅，冇住宅嘅區顯示「—」，全市平均顯示趨勢；第 5 章黃大仙廟新角色夏慧BB。"]},
    {"version":"v6.0.13","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["落雨夜晚唔再黑到睇唔到；「檢視」選單新增「🌙 夜晚亮度」（標準／明亮／最亮）。","新增造景模式：城市同運輸公司各有 $10 億，所有建築一開始就解鎖，唔計勳章。","Singh 哥換上包頭頭像；十七個角色改名，例如如花、達聞西、雪雪B、火雞姐、生抽王。"]},
    {"version":"v6.0.12","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["修正新城劃高密度公屋、商業同工業區後，空地已經耗電、令燃煤廠假超載同三類需求一齊變負數：而家未起樓只接電，實際建築先耗電。一般地圖同香港全境一致。","修正官網累積下載數漏計第 100 個版本以外嘅舊下載；而家讀齊所有 GitHub release，全部讀取成功先顯示總數。"]},
    {"version":"v6.0.11","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["社區中心、九龍城寨文化園區、濕地公園、啟德郵輪碼頭同沙田馬場有自己嘅夜景：窗戶逐格亮燈，燈柱、燈籠同檔口都會著。","郵輪入夜船艙亮燈，有桅燈、尾燈同舷燈（右舷綠、左舷紅），航行時船尾有浪花。"]},
    {"version":"v6.0.10","date":"2026-11-22","dateLabel":"2026年11月22日","title":"玩轉18區","items":["點唱機新增「🔀 隨機播放」：每首歌輪過一次先重複，一首播完自動切歌；網頁版、手機同 Android app 預設隨機播放。","揀咗嘅播放模式會記住；手機版會標示而家開緊邊個模式。","手機關咗避風塘面板之後，框線唔會再一直留喺地圖上。"]},
    {"version":"v6.0.9","date":"2026-11-21","dateLabel":"2026年11月21日","title":"玩轉18區","items":["繼續上次進度：章節地圖揀返玩到一半嘅一關，可以讀返最近存檔繼續，或者由頭再嚟。","第 1 章重新開始時，金毛玲會問要唔要睇序章，睇完即刻接第 1 關。","十一個新角色頭像：新聞主播、教育署代表、工廠老闆、工人代表、記者、青年義工、製片人、煲仔飯老闆娘、So師傅、大澳阿婆同新神童標。","第 16 章新增《城超聯之夜》，有足球評述員。","章節地圖喺中英日三種語言、手機直向橫向同電腦都唔再超出畫面。"]},
    {"version":"v6.0.8","date":"2026-11-21","dateLabel":"2026年11月21日","title":"玩轉18區","items":["新地標沙田馬場（6×12）：馬場圖切開兩個 6×6，地圖轉去邊個方向都自動揀圖同鏡像，永遠接得埋。第 6 章改為要起真馬場。","新地標濕地公園（4×4），淨化附近空氣；第 8 章改為要起濕地公園。","社區中心同啟德郵輪換上新圖；碼頭主任有頭像，第 14 章結尾換上郵輪碼頭開幕插圖。","市長登記新增六款市長樣貌（名字取自考評局名單），航空代表 Captain Cool，市政會議嘅行政長官顯示你嘅市長名同頭像。","官網改版「香城 1999」：大航海時代羊皮紙加港漫，版本紀錄同遊戲畫廊有自己嘅分頁。"]},
    {"version":"v6.0.7","date":"2026-11-21","dateLabel":"2026年11月21日","title":"玩轉18區","items":["統一視覺：遊戲視窗、面板、按鈕同通知改用深綠灰白；《玩轉18區》劇情用大航海時代羊皮紙風格。","章節地圖換上維港日落背景，唔再彈城市通知；手機打橫左邊揀章、右邊地圖。主線目標面板喺手機貼邊。","關於頁重新排版，遊戲圖示放入大航海時代相框；圖示黑框改為透明。","英文名統一叫 Heung Shing Simulator，日文叫香城シミュレーター。","修正第 3 章三星「污染低於 30%」顯示 2920% 而且攞唔到。"]},
    {"version":"v6.0.6","date":"2026-11-21","dateLabel":"2026年11月21日","title":"玩轉18區","items":["手機版《玩轉18區》章節地圖唔再堆埋一齊：地圖顯示小圓點，下面加咗 18 章嘅格仔（號碼同區名）。","手機「管理」同「更多」加咗「🏵 洋紫荊勳章」。","手機地圖右下角加咗 ↺ ↻ 掣，可以旋轉地圖。"]},
    {"version":"v6.0.5","date":"2026-11-21","dateLabel":"2026年11月21日","title":"玩轉18區","items":["新增香城模擬器 Android app：大約 1 MB 嘅 APK，用 Chrome 全螢幕玩網頁版（Android 7 或以上，需要 Chrome）。","存檔同手機 Chrome 共用；網頁版每次更新，app 自動用最新版本，唔使重新安裝。","官網下載區新增 Android 下載。"]},
    {"version":"v6.0.4","date":"2026-11-20","dateLabel":"2026年11月20日","title":"玩轉18區","items":["修正手機直向時，完成章節一星之後結尾對白收唔埋、玩唔落去（中段事件同限期失敗嘅對白都一樣）。","修正手機起唔到避風塘：確認範圍之後會打開避風塘面板，用「查詢」撳避風塘亦會打開，可以確定興建、擴建或者刪除規劃。","九龍城寨文化園區換新圖，地盤改為 4×4；啟德郵輪碼頭換新圖，海嗰邊同陸地嗰邊各一個角度，網頁版轉地圖角度時會跟住轉向。"]},
    {"version":"v6.0.3","date":"2026-11-20","dateLabel":"2026年11月20日","title":"玩轉18區","items":["市長登記：入《玩轉18區》之前，喺羊皮紙登記表（參考《大航海時代4》）填市長姓名同生日，再喺 36 個香城人物入面揀自己嘅樣貌。","主線入面市長講嘢會用你嘅名同頭像；章節地圖嘅市長卡隨時可以改。","市長日：每年生日嗰個月晚上 8 點，所有城市為你放金紫色煙花，惡劣天氣會取消。"]},
    {"version":"v6.0.2","date":"2026-11-20","dateLabel":"2026年11月20日","title":"玩轉18區","items":["手機玩《玩轉18區》：目標面板唔再擋住畫面中間，改為貼喺頂欄下面（打橫時喺左邊），目標清單收埋做一行，撳先展開。","手機版教學講返手機嘅位置（「撳下面「建造」→「路政署」」），要撳嘅按鈕會發光提示。","修正網頁版序幕《女皇密令》嘅背景圖（皇家火漆信）載入唔到。"]},
    {"version":"v6.0.1","date":"2026-11-20","dateLabel":"2026年11月20日","title":"玩轉18區","items":["修正網頁版重新整理時，較慢嘅裝置（例如手機）有機會卡住開唔到遊戲；而家會等所有程式載入完先啟動。","修正標題畫面背景播緊城市展示時，撳「玩轉18區 → 重看序幕」成段過場睇唔到嘅問題。","官網截圖新增 5 張《玩轉18區》畫面：章節地圖、序幕、灣仔開場同遊戲畫面、東區紫色生日電車事件。"]},
    {"version":"v6.0.0","date":"2026-11-20","dateLabel":"2026年11月20日","title":"玩轉18區","items":["全新主線《玩轉18區》：女皇密令開場，香港 18 區每區一章，喺真實地區地圖上面玩，大部分有預砌開局城市；每章三粒星（一星有限期），有中段事件、每區代表人物同轉場插圖，進度跨存檔保存。","主線帶嚟嘅新系統，自由建設都用得：貨櫃吞吐量同貨車路線、公屋區同居屋區、福利法案同舊樓維修重建、治安指數。","啟德郵輪碼頭、機場國際航線同夜間宵禁、赤鱲角新地圖、九龍城寨文化園區同拍戲、山上嘅天壇大佛。","區外交通：巴士、渡輪、地鐵可以開出地圖邊，接駁鄰近地區。","香城討論區新增一次性情侶生活相簿；36 項洋紫荊勳章全部可以判定，包括 18 區各取得一星嘅《九龍皇帝》。"]},
    {"version":"v5.11.0","date":"2026-11-17","dateLabel":"2026年11月17日","title":"香城洋紫荊勳章","items":["新增玩家專屬洋紫荊勳章櫃：36 項收藏，31 項現時可判定；勳章同部分條件跨城市存檔累積，保留取得城市同遊戲年月。","全新深藍配香檳金介面，加入系列、搜尋、已取得／未取得篩選、排序及獨立詳情；手機用收藏／詳情兩頁。","原創五瓣琺瑯洋紫荊、金屬章框及紫色綬帶，配合銅、銀、金及特殊等級；隱藏勳章解鎖前唔會洩露名稱或條件。","政府股票買賣按交易引起嘅價格變動逐段成交，修正即買即賣可以獲利嘅問題。"]},
    {"version":"v5.10.4","date":"2026-11-17","dateLabel":"2026年11月17日","title":"香城茶餐廳","items":["修正輕鐵起路軌卡死：地面路軌打直過馬路之後，再由嗰格平交路沿馬路起路面路軌，之後無論喺邊度起路軌（包括普通地面）都會被拒。而家只檢查今次拖拉經過嘅格，舊存檔亦即刻可以繼續起。"]},
    {"version":"v5.10.3","date":"2026-11-17","dateLabel":"2026年11月17日","title":"香城茶餐廳","items":["輕鐵喺香港全境模式起嘅路面路軌而家會畫出嚟（之前起咗、扣咗錢，但馬路上睇唔到）；電車路軌同樣修正。","輕鐵站可以起喺馬路上，規則同電車站一樣：窄路嘅直路，或者雙線道路中間嘅專用路。","電車同電車站喺高地（全境大部分陸地）唔會再畫低咗、偏離馬路；全境模式馬路格仔之間唔再有綠色接縫。","輕鐵上橋唔再穿模；夜晚起嘅橋日頭唔再保持夜晚色調。","全境縮小地圖調亮，睇得清楚成個香港；夜晚地面亮咗約 20%。"]},
    {"version":"v5.10.2","date":"2026-11-17","dateLabel":"2026年11月17日","title":"香城茶餐廳","items":["【香城茶餐廳】香城模式廣告加入香城討論區，配上茶餐廳新聞圖、caacaanteng.com 連結同 5 則模擬街坊留言。","開城／讀檔先刊登一次，之後每 6 個遊戲月再出帖；排程隨存檔保留，讀檔唔會重複刊登。","加入【香城聯盟】走馬燈：「香城茶餐廳 - 凍飲唔使加三蚊～ 快啲黎試下做茶記老闆啦！」，㩒廣告即開網站。"]},
    {"version":"v5.10.1","date":"2026-11-16","dateLabel":"2026年11月16日","title":"光之鐵路","items":["輕鐵地面路軌跟住地形行：翻過一級高嘅小山丘、行過山坡轉角、打橫沿住山坡都起得，唔會再喺睇落平坦嘅地起到一半話「地形唔啱」。","路軌拉斜貼住山坡，轉地圖都一樣；地形唔夾嘅位，兩格路軌升到同一高度接埋，唔會斷開或者插入地面，輕鐵行過唔會跳。","起唔到路軌嘅提示直接講原因：水、建築、橋、地鐵站、地鐵路軌、海底隧道口或者海濱長廊。"]},
    {"version":"v5.10.0","date":"2026-11-16","dateLabel":"2026年11月16日","title":"光之鐵路","items":["輕鐵成為獨立交通系統：立法會通過【輕便鐵路撥款】（人口 15,000），市庫撥款畀運輸公司專款興建。","一個工具三種路軌：路面路軌、空地專用路軌（45 度轉彎）、打直過馬路嘅平交路；高架兩層高，兩頭自動加上落橋。","8 方向輕鐵車，單卡或者兩卡屁股對屁股；路面同汽車排隊，專用路軌快啲；豐年路款車站連行人平交路。","平交路交通燈：輕鐵埋嚟轉紅，汽車同巴士停車讓輕鐵；乘客、車費、運輸公司賬目、實時監控同通車新聞。"]},
    {"version":"v5.9.0","date":"2026-11-15","dateLabel":"2026年11月15日","title":"香港全境串流","items":["香港全境融入原遊戲，沿用建設、分區、人口、財政、公共服務、運輸同存檔。","地形按附近區塊載入，道路同建築圖片按視野建立，減少全圖掃描；未發展區塊唔建立城市摘要。","小地圖加入「全境／區域」，修正點擊跳錯位置，保留鴨脷洲同啟德跑道等原有海岸線。","開新城市預設普通地圖，「香港全境」放最後；分區後更新電網，恢復住宅、商業同工業自然發展。"]},
    {"version":"v5.8.2","date":"2026-11-14","dateLabel":"2026年11月14日","title":"手機建城 Beta 全通","items":["底部選單把手由大型「建造」標籤，改為半透明細圓形 ☰／✕ 按鈕，收細佔用畫面面積。","新增常駐走馬燈，同步桌面版新聞／廣告內容，撳一下直接開香城討論區；「更多」頁加入「顯示走馬燈」開關（只限手機）。","頂部狀態列回復日期同時間顯示，省略星期幾換返空間。","交通模式按鈕：公共交通擴充未啟用或未解鎖時，一開始已經變灰色鎖定。"]},
    {"version":"v5.8.0","date":"2026-11-14","dateLabel":"2026年11月14日","title":"手機建城 Beta 全通","items":["餘下 14 個觸控工具全部接駁，手機工具總數由 46 個升到 60 個，涵蓋全部地圖工具。","鐵路：地鐵路軌（地底／地面／高架選單）、地鐵站、地面站及逐站開線；電車路軌、電車站及開線；扣地鐵撥款再由公司現金找數。","渡輪碼頭放置同逐站開線；海底隧道兩岸選點拖曳，即時睇過海預覽同造價。","避風塘用加／減切換按鈕取代 Shift 框選，出入口模式直接點防波堤；地形用筆刷選單取代長按。","海濱步道矩形草稿鋪設，再點已鋪嘅格免費加／減碼頭；浮動餐廳轉向變成放置前選項。","修正遊戲城市夜晚對比度：路燈同建築夜燈光度回復原有亮度，唔再被全螢幕夜間遮罩拖暗。"]},
    {"version":"v5.7.0","date":"2026-11-12","dateLabel":"2026年11月12日","title":"手機建城 Beta 擴展","items":["手機版 Beta 繼續自動切換，支援直向同橫向；巴士站可揀 A／B／兩側，預覽步行覆蓋，車廠可轉入口同檢查接路。","由手機建站、建車廠、開線、買車、派車到營運；交通公司同市庫分開付款，確認前顯示費用同資金來源。","加入電線、種樹、取消分區、公園及運動場款式、雙語地區牌；先預覽再確認，取消分區保留建築同永久低密度指定。","新電線即時更新供電；棕櫚苑扣款對齊標價 $500；地區牌英文名支援 48 字元，雙指唔會誤開改名。","手機仍為 Beta，部分交通同地形工具尚在開發；存檔留喺自己裝置，可下載備份。"]},
    {"version": "v5.6.0", "date": "2026-11-12", "dateLabel": "2026年11月12日", "title": "手機版 Beta 登場", "items": ["手機版 Beta：手機自動用觸控介面，電腦沿用桌面介面；直向同橫向都可以玩。", "單指平移、雙指縮放；道路、分區、建築同拆除先預覽再確認，唔會放手就誤建。", "財政、議會、股票、圖表、圖層、交通管理同設定加入手機面板；修正安全邊界、通知及頂欄排版。", "Beta 尚未包括全部交通建造及地形工具；存檔仍留喺自己嘅瀏覽器，可下載備份。"]},
    {"version": "v5.5.1", "date": "2026-11-11", "dateLabel": "2026年11月11日", "title": "香城最大模擬器 正式上線！", "items": ["走馬燈旁邊改為「💬 香城討論區」，㩒一下即開討論區；走馬燈有連結嘅廣告可以直接㩒入官網。", "新增【廣告】香城模擬器走馬燈廣告同討論區帖文，㩒廣告圖即開官方網站；討論區新聞圖片完整顯示，唔再裁走上下。", "修正網頁版建築圖片載入：公園圖正確顯示，分批並行載入，失敗會自動重試，未載入嘅地段先顯示灰色佔位。"]},
    {"version": "v5.5.0", "date": "2026-11-09", "dateLabel": "2026年11月9日", "title": "香城最大模擬器 正式上線！", "items": ["網頁版毋須安裝，喺自己瀏覽器建城、儲存同繼續。", "下載／匯入城市存檔，自行備份，亦可同桌面版互通。", "官網新增網頁遊玩人次；素材快取同按需下載減少重覆流量。", "修正電車圖層與車流遮擋，渡輪、電車同鐵路加入即時追蹤。"]},
    {"version": "v5.4.0", "date": "2026-11-08", "dateLabel": "2026年11月8日", "title": "摘去鮮花 然後種出叮叮", "items": ["喺馬路鋪電車路軌，放車站、開路線，同街坊一齊搭叮叮。", "電車停站接客、收劃一車費，會等紅燈同前車，尾站可以繞迴圈掉頭。", "新綫通車會喺香城討論區出新聞，配電車司機圖片。"]},
    {"version": "v5.3.4", "date": "2026-11-08", "dateLabel": "2026年11月8日", "title": "屯馬開通真的很興奮", "items": ["龍舟邀請賽場地放寬：海濱步道長過 5 格，對開 5 格海面內任何位置有足夠空間拉出賽道就可以舉辦。", "搵賽道位置快咗，龍舟節開始唔會頓。"]},
    {"version": "v5.3.3", "date": "2026-11-07", "dateLabel": "2026年11月7日", "title": "屯馬開通真的很興奮", "items": ["地格檢查器撳地鐵站會顯示站名、車站種類、停站嘅綫、候車人數同鐵路物業收入，仲可以「改站名」。", "城市地圖用幼線淡淡顯示每條地鐵綫同車站。", "每開一條新地鐵綫，香城討論區都會出一則通車新聞。", "修正：地圖轉方向後高架橋、列車同建築物、車輛嘅圖層錯誤；列車車卡穿模；斜向高架橋斷開；馬路中間嘅橋墩；車頂夜光。"]},
    {"version": "v5.3.2", "date": "2026-11-07", "dateLabel": "2026年11月7日", "title": "屯馬開通真的很興奮", "items": ["修正：地鐵車廂夜晚嘅窗燈畫錯位置，而家返返去車窗上面。", "高架站有返佔地：月台下面唔可以有路，兩邊各要一行空地（大堂、樓梯同升降機），巴士唔會再穿過車站。", "官網截圖新增高架站喺市中心。"]},
    {"version": "v5.3.1", "date": "2026-11-07", "dateLabel": "2026年11月7日", "title": "屯馬開通真的很興奮", "items": ["修正：地鐵列車夜晚嘅車頭燈同尾燈畫錯位置，而家返返去車頭上面。"]},
    {"version": "v5.3.0", "date": "2026-11-07", "dateLabel": "2026年11月7日", "title": "屯馬開通真的很興奮", "items": ["地鐵：人口過 3 萬，運輸公司可以起地鐵；政府一次過注資 $80,000 起第一條綫，立法會「地下鐵路撥款」可以再撥款。", "一個路軌工具揀高度（地底／地面／高架），自動起隧道、隧道口、上落橋同穿山隧道；45 度轉彎、道岔同支綫，同軌列車自動保持距離。", "三款車站：地底站、地面站（兩邊月台加天橋大堂）、高架島式月台站；地底透視睇住列車喺城市底下行。", "五門車廂，每條綫揀 M-Train 或 K-Train（黃頭）；上落斜坡車身傾斜，夜晚車廂著燈、有車頭燈同尾燈；轉車站可以換乘。", "車費按距離計，加埋鐵路加物業，一條好嘅市區綫大約三年回本；高架同上落橋可以一格一格拆。"]},
    {"version": "v5.2.0", "date": "2026-11-01", "dateLabel": "2026年11月1日", "title": "四通八達", "items": ["區外連線：地圖邊正面駛出嘅道路會連去鄰區（香港地區地圖按真實相鄰地區），出口有「往X」路牌；帶嚟跨區通勤、需求同旅客，冇對外道路又冇貨櫃碼頭嘅工業會輕微減需求。", "海底隧道：由一邊岸拖過海去對岸，兩岸各起一個雙管隧道口；車同運輸公司巴士線都可以過海，每管單程靠左，車喺海底收埋，按車流收隧道費。", "隧道口同道路無縫接駁，車輛同牆、洞口箱、拱門嘅遮擋四個方向都正確；隧道前唔准掉頭。", "運輸公司巴士放大到 1.0 倍就顯示；修正地圖邊道路變掘頭路或者繞返轉頭，同山邊地圖邊緣嘅巨型方塊。"]},
    {"version": "v5.1.0", "date": "2026-11-01", "dateLabel": "2026年11月1日", "title": "香城開天闢地", "items": ["原創地形：「隨機生成」新增「原創地形」模式，按海港、半島、離島、谷地新市鎮、山邊或平原生成全新地圖，有山脊、水沖出嚟嘅山谷同曲折海岸，高度同水域按香港真實地形校準。", "舊隨機生成器（直線河道、平頂山、泥地圓點）同沙漠、高原等地貌已移除；預設隨機地圖同地圖編輯器重新生成都改用新生成器。", "修正：細螢幕上公園選單嘅維多利亞公園唔會再跌出畫面；運動場、地形同分區密度選單同樣會自動移入畫面。"]},
    {"version": "v5.0.0", "date": "2026-11-01", "dateLabel": "2026年11月1日", "title": "我哋既香城", "items": ["全新開局畫面：揀地圖、城市名、開局年份、道路套件同交通擴充放喺同一版，大預覽有 1 公里比例尺；地圖編輯器用同一個畫面揀底圖。", "香港地區地圖：用地政總署 5 米數碼地形模型製作 23 張真實地圖（維港兩岸 CBD 同 22 個地區），一格 20 米；喺全港總覽圖撳一區，睇地形、最高點同簡介。", "地區特色：每區有唔同嘅需求、稅基、交通、旅遊、富裕住戶、人口密度、就業、地價同環境，部分地區限高；開局見到 1 至 5 星難度同優勢／代價。", "香港實景隨機地圖：由全港真實地形抽取海港、半島、離島、谷地新市鎮、山邊或平原，取代舊生成器。", "地圖邊緣可以有高山，畫出岩壁切面；右下角新增城市小地圖，旋轉掣搬入小地圖，靜音掣搬到 8x 隔籬；新城市預設用標線道路。"]},
    {"version": "v4.24.0", "date": "2026-11-01", "dateLabel": "2026年11月1日", "title": "月光光，照香城", "items": ["中秋：維園擺花燈，有玉兔明月大燈飾、蓮花燈、兔仔燈同燈籠柱；黃昏起有賞月市民同野餐，夜深有細路煲蠟，凌晨警員巡查。", "舞火龍：喺住宅最多、最舊嘅街段揀一圈路，晚上 8 點至 11 點火龍沿路行圈，路邊掛燈籠；中秋月一定係滿月。", "年初二煙花匯演：正月初二晚上 8 點至 8 點半，全城放新春紅金色煙花，最後 5 分鐘壓軸；惡劣天氣取消。", "年宵攤檔按一格 20 米重新定大小，花市有市民行；盂蘭勝會跟新籃球場美術重建；搶包山晚場地唔再被大排檔佔用。", "效能：大型城市夜晚、黃昏同拉遠拉近順暢好多，太子夜晚約由 30 升至 52 fps。"]},
    {"version": "v4.23.0", "date": "2026-10-31", "dateLabel": "2026年10月31日", "title": "日夜都繽週", "items": ["香城夜繽週：議會通過法案後，活動空地每日 15:00 至凌晨 2:00 開大排檔，有車仔檔、小販、排隊人龍、圓枱摺凳同排檔燈串；遇節慶讓路，空地面板可逐塊停用。", "街市：新 2×2 公共建築，收檔租、帶旺附近商業同住宅質素，但富豪住宅唔鍾意住喺隔籬。", "一格 20 米真實比例：核電廠、貨櫃碼頭、屋苑、學校、中銀、科學園同多個地標重訂佔地；舊城市逐步「都市更新」。", "節日：盂蘭節燒街衣、盂蘭勝會同綠光阿飄；年宵擴大為六區維園花市，加街頭舞獅。", "天星小輪夜間同八號風球停航；新增公共交通營運補貼法案，兩蚊長者優惠補貼撥歸運輸公司；修正機場議案新聞、議案翻譯同貨櫃船浪花位置。"]},
    {"version": "v4.22.0", "date": "2026-10-12", "dateLabel": "2026年10月12日", "title": "龍舟競渡，包你平安", "items": ["端午龍舟競渡：自動規劃海旁六線賽道，六隊有快慢、偏航同碰撞；龍舟、浮標會跟浪起伏，岸邊觀眾一齊打氣。", "海旁搶包山之夜：活動空地搭戲棚、三座包山同花牌，12 位男女選手攀爬、採包同落地計分；完賽後發布附圖賽果新聞。", "公園新增 1×1 活動空地，暗紅磚地可以拼接；年宵市集改用連續攤檔區塊同通道。", "龍舟鼓聲、打氣、船槳聲同新比賽音樂；音樂持續至收檔、防止疊播，原有背景音樂調低至 30%。", "測試模式集中「啟動 event」，可啟動 UFO、龍舟同搶包山；正式賽事支援存讀檔，避免重複扣款或發布賽果。"]},
    { version: "v4.21.0", date: "2026-10-11", dateLabel: "2026年10月11日", title: "你睇唔睇到呀？", items: ["節日系統：節日日曆視窗、節日狀態同農曆日期，新開城市可以揀起始年份；六四由 1990 年起安靜處理。","聖誕街頭裝飾同農曆新年市集：新增一批節日街道道具同市集美術。","發現 UFO：一隻飛碟會巡遊兩至四個地區，論壇有故事、跑馬燈有快訊；撳「去睇」鏡頭會跟住飛碟、停定觀察。"] },
    { version: "v4.20.0", date: "2026-10-10", dateLabel: "2026年10月10日", title: "有落", items: ["運輸模式重新設計：一鍵切換城市建設／運輸公司，工具分巴士同渡輪兩組，四個有字視窗取代一排冇字圖示。", "新手指引：開業清單、工具提示列、放巴士站即睇服務範圍同預計乘客、每個視窗都有「?」說明，路線出問題有按鈕即刻處理。", "財務圖表同路線乘客趨勢線；城市趨勢圖表加入運輸公司數據。渡輪可以按航線加減船。", "站頭乘客大增：職位同目的地會產生返屋企乘客；八號風球過後人潮湧返站頭，唔再蝕成個月生意。"] },
    { version: "v4.19.0", date: "2026-10-10", dateLabel: "2026年10月10日", title: "成碟青瓜過大海", items: ["渡海小輪：興建渡輪碼頭、規劃航線，天星小輪來回泊岸接載乘客；船費收入計入運輸公司帳目。", "海濱長廊：沿海陸地逐格鋪設，右鍵切換公共碼頭；更新遊艇會模型同避風塘規劃。", "海面更生動：船尾浪花、夜間岸邊燈光倒影，以及華南海域天氣報告。", "改善大城市縮放及畫面物件排序效能；修正放置失敗時改變地形、內陸沙地出現海水邊緣，以及 Electron 啟動漏檔問題。"] },
    { version: "v4.18.0", date: "2026-10-09", dateLabel: "2026年10月9日", title: "黃金海岸", items: [
      "避風塘旅遊：運作中嘅避風塘每月帶嚟遊客，海鮮酒家、遊艇、海鮮舫同酒店再加；「無處不旅遊」期間避風塘遊客多幾倍，議案費用改為按旅遊收入計，唔會再蝕本。",
      "遊艇：避風塘面板揀用途——漁業優先、漁業同遊艇、遊艇優先、遊艇專用（100%）；遊艇日頭出海傍晚返嚟，每月交泊位費；新增飛橋遊艇、快艇、豪華快艇同帆船 4 款新遊艇。",
      "新海事處建築：遊艇會（避風塘岸邊，景觀大升、較易變富豪地段、多兩成泊位畀遊艇）、珍寶海鮮舫（泊喺避風塘入面，綠／紅預覽框、右鍵轉 90 度、可以拆走）同黃金海岸酒店（4×4，要起喺遊艇會 8 格內）。",
      "住家艇嘅居民計入人口；避風塘造價同維修費按公共工程重新定價，漁業稅按工業職位嘅九成計。",
      "修正：「用途」選單撳開即刻收埋、落咗風球全部避風塘都停工、拆除工具令海變陸地、海洋公園摩天輪白底、貨櫃碼頭白色變透明。",
    ] },
    { version: "v4.17.2", date: "2026-10-08", dateLabel: "2026年10月8日", title: "漁民樂", items: [
      "漁業入帳：漁船船員、舢舨同魚市場職位計入就業；每月按上月實際漁獲收漁業稅（跟市稅率）同魚市場佣金，預算多咗兩行；船隊上限跟泊位、人手同魚市場處理量，冇魚市場只容 4 艘船。",
      "自動擴建：船多咗會自動加建卸魚平台、水上油站同水上工場（可以喺面板關掉改為批准），油站令漁獲多一成，工場令風災維修快一倍、平三成。",
      "卸貨區換成柏油停車場新圖，車道永遠對住馬路；貨車停入 6 個車位上落貨，魚貨堆喺黃色斜線上落貨區；魚市場同海鮮酒家部分鏡像圖換成招牌字正常嘅版本。",
      "浮橋同登岸浮台跟浪起伏；漁船、浮橋同浮泡嘅起伏跟風速加大，十號風球大約係平時六倍。",
      "街名牌跟路政署擺法：路口街角、掘頭路尾同長路段中間；修正部分街名牌企咗喺路口斑馬線上面嘅問題。",
    ] },
    { version: "v4.17.1", date: "2026-10-07", dateLabel: "2026年10月7日", title: "漁民樂", items: [
      "聖誕燈飾：12 月成晚，15 款商廈外牆換上聖誕燈飾（聖誕老人雪橇、雪花、聖誕樹等），每棟一至三幅，按外牆透視貼合；其他月份照舊。",
      "同 4.17.0 一樣包括避風塘、漁船、海事處建築同打風等全部內容；舊存檔兼容。",
    ] },
    { version: "v4.17.0", date: "2026-10-07", dateLabel: "2026年10月7日", title: "漁民樂", items: [
      "新增避風塘（海事處選單）：拉出一片水域做船塘，外圍自動規劃防波堤同出入口，檢查 11 項條件、估算泊位同造價；一按「確定興建」即時建成，附浮橋、登岸浮台、浮泡、燈塔頭同海濱步道，細城市都負擔得起。",
      "漁船跟香港漁民作息：傍晚出海、凌晨 3 至 5 點靠岸卸魚，5 至 8 月休漁期拖網船留港；夜晚亮起一閃一閃嘅漁火、隨海浪起伏，只沿航道行，唔會穿過其他船或者浮橋。舢舨泊喺浮台兩側，載漁民上船同幫手卸貨。",
      "海事處新建築：魚類批發市場、海鮮酒家（各兩款）同卸貨區，要起喺避風塘嘅石仔地、旁邊有馬路；04:00 開市後魚貨車排隊上貨，卸貨區堆滿一箱箱魚貨；市場同酒家正面向海，日頭收市會熄燈。",
      "打風：一號波遠處漁船唔出、三號波或黑雨全部返港、八號波全部留塘，按防護程度計損毀同維修費；外來船隻會入塘避風，泊位唔夠就要拒絕。",
      "飛機降落後沿滑行道轉入閘口、再沿滑行道出跑道，唔再斜斜咁穿過機場；舊存檔兼容。",
    ] },
    { version: "v4.16.2", date: "2026-10-03", dateLabel: "2026年10月3日", title: "東風夜放花千樹", items: [
      "整理遊戲程式結構：原本一萬二千幾行嘅主程式拆出十九個按主題分好嘅檔案（樹、橋、地形、天氣、日夜光影、音效等），之後改嘢同加新功能都容易好多；玩法同畫面完全唔變。",
      "修正：好早期存檔格式入面嘅橋樑記錄而家讀得返，唔會喺讀檔時消失。",
      "實測開機時間同大城市流暢度同上一版一樣；舊存檔兼容。",
    ] },
    { version: "v4.16.1", date: "2026-09-28", dateLabel: "2026年9月28日", title: "東風夜放花千樹", items: [
      "離開城市越遠，夜晚越暗：建築同道路附近維持而家嘅夜色，荒野同遠海慢慢暗到只剩兩成幾光，過渡平滑；可以喺「檢視」選單開關。",
      "夜晚嘅雲唔再發白：雲層跟住夜色變暗，帶少少灰藍，城市唔會被蓋到白濛濛。",
      "只係多一層貼圖，幾乎唔影響流暢度；舊存檔兼容。",
    ] },
    { version: "v4.16.0", date: "2026-09-28", dateLabel: "2026年9月28日", title: "東風夜放花千樹", items: [
      "夜景路燈改為燈頭亮點加地面光池，照亮下面嘅地磚同草地；核電廠、機場等嘅訊號燈改為好似汽車尾燈嘅細光點。",
      "夜晚地面同馬路更暗，建築窗光同路燈更突出；大雨、黑雨同颱風嘅雲霧同陰暗層調薄，城市仍然睇得清楚。",
      "每個路口為每條街豎一塊黑白雙語街名牌（雙線大路用雙柱長牌）；新增消防龍頭、電話亭、報紙檔同工業區車柱，數量參考香港真實數據。",
      "唔少建築模型按地盤角重新對位，唔再向路邊溢出；雙線行車線按方向微調。",
      "大城市更順滑：每幀只重新排序有郁動嘅物件、夜色只為畫面見到嘅物件上色、細道具合併成一張貼圖；舊存檔兼容。",
    ] },
    { version: "v4.15.0", date: "2026-09-28", dateLabel: "2026年9月28日", title: "路上觀察研討會", items: [
      "兩條並排嘅同向道路會自動變成單向雙線（靠左行車），車輛分兩條線行，巴士行近行人路嗰條。",
      "馬路劃線：巴士站路面有「巴士站 BUS STOP」字、長直路每隔 4 格有斑馬線、黃格仔路口前有停車線同箭嘴（單線同雙線各有畫法）；道路貼圖提升到 512×256，放大都睇得清。",
      "雙線路口紅綠燈重新整理：成個路口同一個燈號循環，燈柱只企喺駛入嗰邊嘅行人路，車入咗黃格仔唔會再被截停。",
      "路口前同斑馬線前後有行人路方柱欄杆；街邊按樓宇密度、住宅區同交通量出現垃圾桶、電箱、交通燈控制箱、郵筒同咪錶，比例參考香港真實數據。",
      "車輛喺行車線入面嘅位置重新校正；舊存檔兼容。",
    ] },
    { version: "v4.14.1", date: "2026-09-25", dateLabel: "2026年9月25日", title: "香城討論區", items: [
      "修正落雨後雨量卡喺 1 mm，令雪糕車放晴後仍然唔出車嘅問題。",
      "雪糕車出車冷卻時間跟返遊戲時鐘同速度，縮短天氣合適時嘅等待時間。",
      "舊存檔兼容；雨量會喺遊戲天氣更新時自動回落。",
    ] },
    { version: "v4.14.0", date: "2026-09-24", dateLabel: "2026年9月24日", title: "香城討論區", items: [
      "官網「官方新聞」頁變成真正嘅香城討論區：4 個分類 tab（城市發展／城中熱話／交通台／吹水台）同遊戲入面一致，官方新聞同街坊自己開嘅帖一齊出現（官方新聞有「官方」標籤），加咗開新帖表單——唔再淨係得留言，大家可以直接開新話題。",
      "帖同新聞而家可以俾 emoji 回應：👍Like／😂笑／😡憎／↗分享／新增🤡小丑，經版主批准之後會同步落遊戲嘅討論區顯示。呢啲反應用返鬆啲嘅獨立額度，唔會同文字留言爭嗰個嚴格嘅每分鐘限額。",
      "宣傳2-零速傳播右邊個街坊廣告牌，由清單式改做面板底部嘅走馬燈，視覺對齊返遊戲入面走馬燈嘅風格。",
      "首頁下載次數改做淨係顯示一個總數，唔再分版本、分封包類型咁細分。",
    ] },
    { version: "v4.13.1", date: "2026-09-23", dateLabel: "2026年9月23日", title: "香城大小事 有你參與", items: [
      "官方新聞而家會連相同全文一齊出現喺【香城討論區】，唔再係得每條留言各自變成一個獨立帖；留言會變成嗰篇新聞底下嘅回覆，同真正嘅新聞＋留言關係一樣。",
      "修正官方新聞留言／討論區帖同步落遊戲之後日期打錯：之前用緊現實世界嘅日期（例如 2026 年），但每個城市自己有獨立嘅模擬年曆（可以去到 3000 幾年），依家改用返城市自己嘅模擬年月，唔會再因為日期太「舊」而排到去討論區最底、見唔到。",
    ] },
    { version: "v4.13.0", date: "2026-09-23", dateLabel: "2026年9月23日", title: "香城大小事 有你參與", items: [
      "官方新聞：官網新增【香城官方新聞】，可以貼新聞相同內文，大家隨時留言。留言經版主批准之後，會變成遊戲入面【香城討論區】嘅帖。",
      "宣傳2-零速傳播（前稱香城廣告街）：大家可以喺官網申請落一句 120 字內嘅廣告，經版主批准之後，就會加入遊戲新聞走馬燈，同原有嘅宣傳語一齊輪流播放。",
      "版主審批：所有經官網入嚟嘅內容（討論區帖、回覆、新聞留言、廣告）而家都要版主喺 docs/moderate.html 登入批准，先可以入到遊戲，避免遊戲畀低俗或者攻擊性言論污染。",
      "官網所有暱稱欄加咗「隨機」掣，一撳就用返同遊戲 NPC 一樣嘅命名法幫你揀個名。",
      "以上內容全部經網絡攞取，連唔到或者攞唔到就靜默降級，遊戲照常用返原本資料，唔會卡住或者出錯。",
    ] },
    { version: "v4.12.0", date: "2026-09-20", dateLabel: "2026年9月20日", title: "各就各位", items: [
      "行車天橋護欄：每條橋面、每段斜道兩邊而家都有護欄，跟住路面斜度起伏，兩端接口對得正；深度排序保證企喺橋上嘅燈柱同駛過嘅車，一定夾喺遠、近兩條護欄之間，唔會著咗喺護欄前面或後面唔啱次序。",
      "修正樹木同雜物「企錯格」：之前每棵樹、每件雜物其實畫喺自己格斜前方嗰一格——要拆要撳返斜後方先拆得走；前後遮擋次序又跟住嗰個錯位計，於是前一格嘅樓宇反而遮住咗畫面上企喺佢前面嘅樹。而家樹同雜物企返自己格中心，同樓宇、燈柱、車一樣按地圖前後排序，四個地圖方向都驗證過。",
      "種樹掣以前用緊「野生森林」嘅規則，唔畀貼路或者已劃區嘅地種樹——建成區入面幾乎冇位種得落，又冇任何提示。而家人工種植可以喺路邊同空置嘅劃區地種（起樓會自動清走嗰棵樹），種唔到嘅位加咗綠／紅格指引，同解釋原因嘅提示。",
      "上斜路貼圖重新繪製：舊圖每上一格升高約 15px，同地形實際嘅 13px 唔夾，令爬斜嘅馬路每格拼口都有段差同錯位嘅路肩，甚至凸出嘅擋土牆尾巴。四款斜路貼圖已經對齊地形重畫。",
      "交通燈同路燈嘅柱身喺縮圖時唔再有鋸齒（改用 2 的次方畫布烘焙令 Phaser 起到 mipmap），並重新校準大小；夜晚開場畫面嘅「載入遊戲素材中」進度條唔再周期性閃爍；官網「左軚」用詞改正為「右軚」；轉地圖方向後海面唔再有雜物殘留。",
    ] },
    { version: "v4.11.0", date: "2026-09-20", dateLabel: "2026年9月20日", title: "明明綠燈 轉眼變為紅燈", items: [
      "路口交通燈：每個 T 字同十字路口自動喺前一格、司機左邊（香港右軚、靠左行車）放燈柱，面向來車。燈序跟香港：紅 → 紅黃 → 綠 → 黃 → 紅，十字兩相位各綠 8 秒、T 字直路 10 秒支路 5 秒，行人綠公仔喺對面綠燈時亮、最後 3 秒閃。車輛喺路口前約 8 米停紅燈排隊（巴士停得更後），黃燈太近就衝過；路線巴士同雪糕車一樣聽燈。夜晚著燈嘅鏡片有光暈，跟「建築燈光」開關。",
      "路燈：跟路政署街燈慣例——直路 30 米交錯排列（兩邊輪流）、彎位外側一支、橋面同斜路都有，路口交由交通燈柱。夜晚換上烘焙嘅高壓鈉燈貼圖（橙色鏡片、光錐同路面光池），日出熄燈，同「建築燈光」開關一齊關；全部由路網自動推導，唔佔存檔。",
      "Mac 幀率提升三倍：Phaser 每個 render batch 用 gl.bufferSubData 寫入同一個 vertex buffer，喺 macOS 嘅 ANGLE→Metal 上每次都要等 GPU 讀完上一次；改成重新分配上傳之後，旺角由 13 fps 去到 45 fps（zoom 2 時 56）。另外每 7.5 日一次嘅模擬 pulse 由一次過 270 毫秒改成分幾幀逐步跑、巴士公司每小時對每個站掃全城建築（每幾秒卡 0.5 秒）改用網格快取、夜景貼圖每 0.1 秒全城重算改成記住每座下次轉變嘅時間。",
      "修正：夜晚嘅樹變成古怪嘅紅色（夜間物件色調計錯，超出目標色）；release 版巴士站只有一半大、視窗改變大小後燈柱偏移；建築燈光預設永遠用烘焙貼圖，Phaser 即時光源只留喺測試模式；release pipeline 令所有半透明像素變白變亮（AA 邊緣淺色 fringe、橙色路燈光池變黃）——每個 raw buffer 聲明 straight alpha 後全部重新編碼。",
    ] },
    { version: "v4.10.1", date: "2026-09-19", dateLabel: "2026年9月19日", title: "先敬羅衣", items: [
      "修正畫面「閃下閃下」：飄過城市嘅雲比整個視窗仲大，但一出生就係最終透明度、消失時一幀冇咗，驟雨天每 0.7 秒就有一團大雲直接彈出嚟。而家每片雲喺生命期頭尾各約 18%（六至八秒）慢慢淡入淡出。",
      "安裝檔唔再夾埋官網留言板嘅後台源碼；並以 release 安裝檔實測確認開場展示城市隨 app 一齊發佈、唔會出現喺載入清單、亦無法被覆寫。",
    ] },
    { version: "v4.10.0", date: "2026-09-17", dateLabel: "2026年9月17日", title: "先敬羅衣", items: [
      "開場畫面換上一座真正嘅香城：主選單後面即時渲染太子——海港、貨櫃碼頭、路上行駛嘅車，日夜燈光跟你本地時間，天氣跟香港天文台實時觀測（離線就用遊戲自己嘅天氣），鏡頭慢慢漂移。只渲染唔模擬：日曆凍結、唔會自動存檔、唔會有新聞或通知，亦唔會碰你任何存檔。機器食力嘅話會自動先關建築燈、再固定鏡頭、最後退回靜態夜景；設定選單可以整個關掉。未載入前嘅靜態封面亦換成最新嘅夜景天際線。",
      "修正開新城市時殘留上一座城市嘅巴士站、車輛同天氣：以前只重設資料冇清 sprite，由展示城市或者返回主選單後開新城市會見到一地巴士站。載入冇連結手動存檔槽嘅 autosave 時，如果剛好有一個同名手動存檔，會自動認領佢，返回主選單唔會再多出一個重複城市。",
      "夜景燈光每幀成本減半：release 版所有建築本來都用 bake 貼圖，但每幀仍逐座重新判斷；而家記住結論直接跳過（旺角 34 萬人口夜晚 30 fps，同日間一樣）。開發模式亦預設用同 release 一樣嘅 bake 貼圖。",
      "官網：新增免登入嘅「香城連儂牆」留言板（Cloudflare 後台，每分鐘一則、每小時五則），玩家手冊併入遊戲指南並加入 17 張遊戲截圖，首頁背景換成最新夜景。",
    ] },
    { version: "v4.9.0", date: "2026-09-14", dateLabel: "2026年9月14日", title: "香城夜色", items: [
      "黃昏開燈過渡：每個模型多一套「半亮」貼圖（共 532 張夜景貼圖）。日落後換圖一刻全城只有路燈，然後每棟樓喺自己嘅時間 路燈→半亮→全亮，最遲兩個幾鐘全部到位；23:00 熄燈亦改為逐級落。深夜真正變暗：由 23:00 開始加深，00:30～04:30 最暗，05:30 前回返。",
      "時鐘唔再跟幀率走：之前用 Phaser 平滑幀時間，視窗唔喺 focus 或讀檔後幀率未回復時時鐘會慢行再「自己加速」；而家用真實幀時間，任何幀率都係準確 1×，讀檔重設速度時 topbar 按鈕亦會同步。夜晚讀檔會先預載夜景貼圖、即刻著燈；夜晚新建或重建嘅樓下一個 tick 即刻套夜景。雪糕車 23:00～06:00 收工。",
      "全新 19 張遊戲截圖同四語說明，GitHub README 同本網站嘅遊戲介紹按現時版本重寫。",
    ] },
    { version: "v4.8.0", date: "2026-09-13", dateLabel: "2026年9月13日", title: "日月如梭", items: [
      "一個顯示日就係一個日曆月：之前天空同日曆各自行，一個顯示日走 108～180 個日曆日，法案未到黃昏就到期、一架巴士日出到中午已經做完一個月。而家日曆由日夜時鐘推算，月份用真實長度（2 月 28／29 日、格里曆閏年），一年剛好 96 分鐘真實時間。議會法案改為按「幾多個月收入」定價（N 值減半、月收入下限 $2,000），巴士班次、保養、故障、乘客累積全部改用顯示時間；幻彩詠香城每三個月喺當月晚上 8 時開一場 30 分鐘，八號或以上風球取消。",
      "每棟樓有自己嘅夜晚：每個模型多 bake 一套「只有路燈」貼圖（133 個模型、399 張）。入夜住宅七成、商業五成、工業三成開高峰燈，其餘直接深夜燈，地標全開；23:00～01:00 高峰樓逐棟轉深夜燈；01:00～03:00 一半樓逐棟熄剩路燈，05:30～06:00 早起人士陸續開返燈。醫院、警局、消防局、救護站通宵全開。",
    ] },
    { version: "v4.7.0", date: "2026-09-12", dateLabel: "2026年9月12日", title: "風雨有時", items: [
      "天氣跟日夜循環行：之前一個顯示日走 108～180 個日曆日，天氣每 1～2 個日曆日就換，日出到日落之間轉 60～180 次。而家每種天氣持續 5～11 個顯示小時、四成機會延續，一日轉兩三次；暫停時天氣凍結，速度同日夜一齊快慢。",
      "颱風有頭有尾：季內每 4～6 個顯示日一個，打 18～36 個顯示小時，訊號 1→3→8→9→10→8→3→1 逐級升落，唔會喺 8 號 9 號之間抖。暴雨警告即時升級、雨明顯減弱先降級，唔會一個鐘內紅黃紅黑咁跳。",
      "全部固定建築入夜著燈：新增 58 個校正模型（政府設施、地標、發電廠、貨櫃碼頭、巴士車廠、公園、工業 3x3），已 bake 夜景模型由 70 個增加到 133 個。修正咗固定建築之前一直冇用過 bake 圖嘅問題；機場、核電廠、碼頭嘅閃燈以輕量物件保留。",
    ] },
    { version: "v4.6.3", date: "2026-09-10", dateLabel: "2026年9月10日", title: "萬家燈火", items: [
      "修正重建過嘅地皮會攞錯夜景貼圖（重要，建議 v4.6.0～v4.6.2 用家更新）：夜景貼圖同燈光校正都靠 sprite 記住嘅模型檔名去查，但呢個名只喺樓宇第一次起嗰陣寫入；地皮重建換咗模型之後冇更新，入夜就攞咗另一楝樓嘅貼圖。同一個資料夾嘅貼圖尺寸唔一定一樣，所以會畫大一倍或者細一半，地皮剩低嘅位露出草地；街燈同窗口亦會擺到第二楝樓嘅位置。現已改為以存檔記錄為準，重建時同步更新。",
      "夜燈顏色跟返建築類別：住宅暖黃、辦公室冷白、工業琥珀、服務設施淡藍，唔再一律暖黃。街燈維持暖鈉黃。",
      "新增 18 個已校正夜景模型（商業 3x3 補齊、4x4 四個、5x5、首個工業 1x1）。已 bake 嘅夜景模型由 54 個增加到 70 個，共 140 張貼圖。",
    ] },
    { version: "v4.6.2", date: "2026-09-08", dateLabel: "2026年9月8日", title: "萬家燈火", items: [
      "新增 14 個已校正夜景模型：住宅 4x4 兩款、住宅 5x5 三款、商業 1x1 五款、商業 2x2 四款。已 bake 嘅夜景模型由 40 個增加到 54 個，每個兩張（普通夜晚／深夜），共 108 張貼圖。",
      "商業模型嘅燈色跟校正時揀嘅類別行——辦公室冷白、工業暖黃、服務設施淡藍，唔係一刀切。街燈照舊只焗光暈完全落喺模型範圍內嗰啲。",
      "未校正嘅模型維持原本嘅即時光暈路徑，行為不變；現有城市存檔完全兼容。",
    ] },
    { version: "v4.6.1", date: "2026-08-30", dateLabel: "2026年8月30日", title: "萬家燈火", items: [
      "修正建築模型錯位（重要，建議所有 v4.6.0 用家更新）：夜景貼圖被誤當成建築模型列出，令每個模型重複三次。模型編號係按目錄次序編排，而存檔入面每楝建築就係靠呢個編號認返自己張圖——house2x2 由 17 個模型變成 51 個、第一格更加變咗夜景貼圖，令現有城市嘅建築靜靜咁換晒模型。現已喺伺服器同用戶端兩邊過濾走衍生嘅夜景貼圖，並加入回歸測試。更新後建築會恢復正確模型。",
    ] },
    { version: "v4.6.0", date: "2026-08-30", dateLabel: "2026年8月30日", title: "萬家燈火", items: [
      "夜景貼圖：40 個已校正嘅建築模型各焗兩張夜景貼圖（普通夜晚／深夜），入夜自動換圖。亮起嘅係原圖本身嗰啲窗——用校正格做遮罩去照亮真實窗戶，唔係喺上面畫方格，所以窗框、露台、玻璃質感全部保留，窗邊仲有柔和暖色光暈。",
      "兩層夜色：深夜嘅樓宇立面更暗、亮燈窗戶疏落好多，成個城市會隨住夜深靜落嚟。夜色本身亦由一層拆成地面層（只蓋地形同道路）同大氣層（薄薄一層蓋全部），令亮窗唔會俾夜幕壓成灰色。整體夜晚暗度 0.45。",
      "效能：同一個密集夜景 render 由 165 毫秒跌到 12 毫秒。街燈焗入貼圖，但只焗光暈完全落喺模型範圍內嗰啲。未校正嘅模型維持原本嘅即時光暈，並加入以鏡頭距離排序嘅 LOD。燈光校正資料改用檔名做 key，唔會再因為新增／刪除模型檔而錯位。",
    ] },
    { version: "v4.5.0", date: "2026-08-30", dateLabel: "2026年8月30日", title: "輕舟已過", items: [
      "建築貼圖優化：一般建築模型由 1024² 焗細到 512²，機場、大會堂、貨櫃碼頭等大型地標保留 1024²。GPU 貼圖記憶體約減 62%（約 680 MB → 260 MB），城市存檔載入由約 3.5 秒縮到約 1.7 秒，正常縮放下畫質肉眼分唔到。原始 PNG 母檔保留。",
      "夜間建築燈光開關：View 選單新增「夜間建築燈光（亮燈窗戶／街燈）」，獨立於「動態光影」。關咗即刻清走現有光暈、之後每幀零成本，適合弱機或人口幾十萬嘅巨型城市。設定會記住，繁中／英／日界面齊備。",
      "資產管線：發佈資產上限預設由 1024 改為 512，加入按資料夾嘅地標例外；發佈驗證器改為逐項記錄解析度。現有存檔完全兼容，唔需要遷移。",
    ] },
    { version: "v4.4.0", date: "2026-08-29", dateLabel: "2026年8月29日", title: "華燈初上", items: [
      "遊戲時鐘日夜循環：天空顏色同方向性太陽光影而家跟遊戲時間行（顯示 8x 速度下約一分鐘一日），並根據香港天文台 2026 年逐日日出、日落同曙暮光數據轉換；天光、黃昏、入黑、深夜各有其色。可喺 View 選單開關「動態光影」。",
      "夜幕、星空、月亮：入黑後有紫藍色夜幕；晴天先見得到星空；月亮會跟月相變化，喺天空由東行到西。",
      "時段交通：環境車流跟一日時段起伏——上下班繁忙時段最多車，深夜街上最冷清。",
      "夜間車燈：19 款車全部有兩頭燈兩尾燈，天黑或落大雨時漸漸著起，跟返每張四方向圖逐一校正嘅位置，轉彎唔會再飄。",
      "巴士車廂燈：雙層巴士上下層各有一條車廂燈管，夜晚透過車窗透出暖白光。",
      "效能：車燈只喺夜晚／暴雨先計算，白天零成本；每格光暗強度每幀只計一次。",
    ] },
    { version: "v4.3.1", date: "2026-08-25", dateLabel: "2026年8月25日", title: "漁火閃閃", items: [
      "修正巴士 DLC 完全開唔到局嘅經濟問題：巴士公司啟動資金由 $600 提高到 $6,000，而家足夠支付一座 $4,000 車廠、建立路線，再買兩部標準雙層巴士，仲有 $1,440 營運資金。",
      "舊版已成立巴士公司嘅存檔會在載入時一次過自動補發 $5,400 差額；重開遊戲、重複載入或開關 DLC 都唔會重複入帳。",
    ] },
    { version: "v4.3.0", date: "2026-08-23", dateLabel: "2026年8月23日", title: "漁火閃閃", items: [
      "海面流動效果：開放水域（大海／湖）嘅水面而家會有動態波浪紋理，跟住風速（颱風信號做保底）分五級變化——風平浪靜嗰陣輕輕晃動，8號風球以上會變到波濤洶湧、紋理明顯加大加快，可以喺 View 選單獨立開關「海面流動效果」。",
      "夕陽波光粼粼：晴天、太陽循環行到接近日落嗰段時間，水面會出返一啲白熱金邊嘅閃光點，當中幾粒特別亮嘅「主角」閃光仲帶十字光芒，好似陽光喺水面反光咁閃閃生光。",
      "落雨漣漪：落雨嗰陣開放水域會不時泛起橢圓形（跟返地圖 2:1 等角比例）嘅漣漪圈，密度同雨勢一齊遞增——小雨疏落，黑雨／8號風球會密到成片水面都係漣漪。",
      "新增香港18區自動命名系統：巴士站冇自訂名就會自動跟返所屬地區改名（仲會揀方向／碼頭等字尾），亦可以隨時手動重新命名；小地圖「住宅」總覽而家都會標返實際地區名。",
      "修正運輸車廠一直淨係第一個接駁到路嘅先算「啟用」嘅bug，同一個地形編輯bug：將水陸交界泥地嘅鄰居畫做水之後，個廢棄車／貨櫃堆會攤喺水面唔識消失，而家會跟住一齊清走。",
    ] },
    { version: "v4.2.0", date: "2026-08-23", dateLabel: "2026年8月23日", title: "霧鎖香城", items: [
      "新增動態光影：晴天會出現方向性太陽光影，跟住一個獨立於遊戲曆嘅真實時間循環，慢慢由東面金黃色移到頭頂中性光，再到西面橙紅色夕陽，可以喺 View 選單隨時開關。",
      "全天氣雲層系統：由以前淨係陰天先有雲，改成所有天氣都會飄雲，密度同顏色跟住天氣分五級——晴天最少最淡、陰天中等、落雨轉厚、黑色暴雨／8號風球以上就會變做深灰色烏雲；雲層會自己飄動，zoom 入超過1.2倍會逐漸散去，好似穿過雲層咁清晰返，zoom 出返就會再現。",
      "交通效能同顯示範圍優化：重寫傳送／交通／船隻視覺嘅每幀掃描邏輯，大幅減少計算量；環境車輛而家 zoom 1x 就開始出現（舊版要 1.4x）；修正高倍數 zoom（2x 以上）環境車輛會完全消失嘅 bug。",
      "速度掣重新編號：舊有 0.15x／0.5x／1x／2x 四檔改做 1x／2x／4x／8x 顯示，數字更加直覺；新開／載入城市預設維持返原有節奏（即係舊嘅 0.15x 檔）。",
      "清理咗約 53MB 從未被實際使用嘅美術素材（重複貼圖、舊地形殘留圖等），減低安裝檔大細。",
    ] },
    { version: "v4.1.0", date: "2026-08-23", dateLabel: "2026年8月23日", title: "青山綠水", items: [
      "新增荒地廢棄物場景：大片平坦草地會長出一嚿嚿石仔地（dirt），石仔地上有一成機會出現廢棄車輛或貨櫃堆，尺寸按遊戲入面真實車輛模型校準，隨機偏移擺位；石仔地淨係生廢棄物，唔會再長樹。",
      "廢棄物行為同樹木一樣識自我修復：地起咗建築、劃咗地帶或者鋪咗馬路，廢棄物會自動喺下個模擬循環消失；推土機掣可以即時清走廢棄物，同時保留返地下石仔地。",
      "全套地形貼圖換上新一套「自然系」風格（草地、沙灘、河道、山坡、馬路等），並修正山坡貼圖同路面高度唔啱嘅樓梯級問題。",
      "巴士站恢復入站減速/離站加速動畫、改為容許單邊擺放並支援沿途順道載客、收車資有 TTD 式浮動 \"+$\" 提示；車輛追蹤視窗重新設計做側邊圖示分頁。",
      "修正巴士同背景車流互相疊埋嘅視覺問題；優化城市污染同財政預算計算效能，大城市長期運行更流暢。",
    ] },
    { version: "v4.0.0", date: "2026-08-20", dateLabel: "2026年8月20日", title: "香城巴士公司", items: [
      "全新「運輸營運」模式：撳左上角「建設指引 CITY GUIDE」個 header，即可喺城市建設同經營巴士公司之間切換——同一個地圖、同一個時鐘，但工具同介面會換成路線、車隊、需求、車廠、財務、公司六個獨立可拖曳視窗，由頂部工具列逐個開關。",
      "巴士公司有自己一套獨立資金（開業獲發 $600 啟動資金），同市政府庫房完全分開；巴士要響車廠逐架購買（兩種車型 $210～$280），有 12 個泊位上限，行駛耐咗要定期返廠保養，連續三個月虧損會自動暫停所有路線。",
      "巴士改用真實逐架模擬：每架車按實際路線行駛、上落客、賺車資即時入帳，唔再係舊有嘅公式估算；巴士站會即時顯示候車人數，撳任何一架行緊嘅巴士就會開返一個獨立追蹤視窗，實時鏡頭跟實架車。",
      "路線經營表現會為附近地區帶嚟四樣實際效果：紓緩交通擠塞、提升商業區地價、增加工業區勞動力需求、提升 H 級或以下住宅嘅快樂指數（豪宅 UH 唔受惠）。",
      "修正城市資金列「更多資訊」展開後撳唔返收起嘅問題（個掣展開後會郁位，令第二下撳唔中）；縮放控制搬去城市畫面右上方，唔再同旋轉／靜音掣逼埋一堆；增加背景車流嘅隨機車輛數量，令大城市睇落更加繁忙。",
    ] },
    { version: "v3.14.0", date: "2026-08-15", dateLabel: "2026年8月15日", title: "時空重置", items: [
      "全新時間系統：日曆由以前「約7.5日一個模擬周期」改成一日一日咁行，速度檔位改為 暫停／0.15x／0.5x／1x／2x（原本淨係1x/2x/4x/暫停），新開/載入城市預設1x。1x保持返同以前一樣嘅節奏（一個月約20秒、一年約4分鐘），重型城市模擬（經濟、人口增長、股市等）維持每個月4次唔變，只有天氣（同颱風）改為每日更新，令風球呢類短時間事件睇落唔再一嚟就過。",
      "慢速唔再拖慢架車：以前揀0.15x/0.5x連馬路上啲車、船、飛機都會跟住慢到似定格，而家車速固定唔會跌穿正常1x（淨係2x先會加快），慢速淨係影響時間流逝快慢，唔會影響交通畫面觀感。",
      "新增巴士站路邊裝飾：直路兩邊都可以擺放巴士站牌連簷篷（$20），四個方向自動貼返正確嗰邊路肩。",
      "修正巴士站遮擋順序：其中兩個方向入站一刻會被巴士站簷篷蓋住半架車、行前少少先返正常嘅問題，而家四個方向都按路面規則穩定顯示——貼近行車線嗰邊巴士站企定喺前，另一邊就車企喺前。",
    ] },
    { version: "v3.13.0", date: "2026-08-09", dateLabel: "2026年8月9日", title: "官員專訪", items: [
      "新增十位官員議員嘅「人物專訪」金句：行政長官、財政司司長、警署署長、天文台台長、康樂及文化事務署署長，以及自由市場派、民主派、商界、宗教界、旅遊界議員，各有一句專屬性格quote，三語言（中／英／日）齊全。",
      "「Profile feature」掣改咗做即時彈出效果：撳落去個人資料卡入面「核心理念」個quote box會即刻換成呢句人物專訪金句（換色highlight），6秒後自動變返原本嗰句。",
      "修復咗「人物專訪」掣一直冇反應嘅Bug：原來撳落去淨係將句子塞入一個成個遊戲都冇讀嘅內部陣列，冇AI新聞就乜嘢都唔會顯示，難怪一直好似壞咗咁。",
    ] },
    { version: "v3.12.0", date: "2026-08-09", dateLabel: "2026年8月9日", title: "宣傳2", items: [
      "新增「住宅財富分區」制度：全地圖劃成 16×16 網格，按附近已建成住宅嘅平均地價分類做平民區／中產區／富人區／富豪區域四級，每級有固定嘅 L/M/H/UH 出現機率（富豪區域 UH 70%／H 30%，平民區 M 40%／L 60% 等），完全取代舊有嘅逐格質素分帶同UH「只限低密度」規則。",
      "富豪區域加入額外門檻：除咗地價要達標，附近仲要有大型旗艦公園（維多利亞公園級別）、海邊，或者地標建築（廟宇、教堂、博物館、體育館等）先會解鎖；反過來，附近有工業區、發電廠、貨櫃碼頭或者機場嘅地方，就算地價幾高都會封頂喺中產區，唔會出現富人區同富豪區域。",
      "新增建築「密度款式」（LD/MD/HD 低/中/高層樓身），同財富分區獨立疊加：低密度住宅區主要出現LD／MD款、高密度區主要出現MD／HD款，HD款式喺低密度區保證唔會出現。",
      "修正Electron桌面版入面「幫建築物改名」冇反應嘅Bug：`window.prompt()` 喺Electron入面根本冇實現，撳落去乜嘢都唔會彈；改用返APP自家嘅彈窗（同「另存新城市」用緊嗰個一樣），連帶修埋「生成新地形」同「儲存地形預設」入面同一個問題。",
      "新聞跑馬燈加入10款懷舊香城式廣告（時倉迷你昌、得城女傭、Why Me Me等），同城市新聞穿插出現，每3條就有1條係廣告。",
    ] },
    { version: "v3.11.0", date: "2026-08-09", dateLabel: "2026年8月9日", title: "大時代", items: [
      "新增「金融管理局」政府股票交易：股票交易所建成、庫房儲備超過1000萬後解鎖，可以動用庫房資金直接喺交易所買賣任何上市股票，交易會影響即市股價（買升賣跌），收0.25%手續費，單一股票持股上限15%，唔可以晒冷全城股市。",
      "股市牛熊循環重新平衡：熊市由之前間唔中出現嘅短暫插曲，變成同牛市、橫行市況鼎足而立嘅真實週期；上市公司基本因素會隨市況上落，長遠恒指同每隻股票嘅合理值都封咗頂同底，唔會玩耐咗變到天文數字。",
      "政府入市護盤、大手掃貨、賺大錢或者蝕大本都會上報紙頭條，新增兩張新聞插圖（股市造好／官員蝕錢）配合報導。",
      "重新盤點全城住宅同商業建築嘅出現機率：修復咗UH豪宅嘅2x2「別墅」款式喺低密度住宅區永遠唔會出現嘅漏洞（而家會同3x3「大宅」款式一齊有機會出現）、大幅提高 4x4／5x5 住宅同商業大廈嘅出現率、將幾款過高過大嘅2x2 H級洋樓調低出現機率，等佢哋唔會成為街景嘅絕對主流。",
      "新增「低密度屋苑活化」：如果一整個 3x3 街區嘅村屋通通達到UH豪宅嘅嚴格門檻（地價、景觀、環境、健康、經濟指數樣樣達標），有機會一次過重建做一座UH豪宅大宅。",
    ] },
    { version: "v3.10.0", date: "2026-08-08", dateLabel: "2026年8月8日", title: "廟街煲仔飯", items: [
      "大城市模擬效能優化：重整成熟城市嘅住宅/商業/工業模擬熱路徑，autosave 改為背景執行，減少大城市長期遊玩嘅卡頓。",
      "補完 300 個一直漏咗嘅日文翻譯：立法會系統（十位官員議員嘅人物設定、政策取態、台詞）、報紙「號外」彈窗、股票交易所視窗、颱風信號同天氣狀態列等，之前呢啲喺日文版一直靜靜雞 fallback 顯示緊英文，而家加埋自動測試防止未來再漏。",
      "修正 `?performance=1` 效能測試模式會自動彈出面板嘅問題：而家背景繼續收集數據，但面板要手動撳先會顯示。",
      "官網加入四語言支援（中文香港／中文台灣／英文／日文）同全新遊戲指南頁，詳細講解分區密度、經濟稅收、立法會、天氣颱風、特殊建築解鎖同交通系統。",
      "官網截圖全面更新：加入機場運作、街道車流、香城討論區、立法會議案審議、城市改名、以及廟街風格傳統地攤建築群夜景等新截圖。",
    ] },
    { version: "v3.9.0", date: "2026-08-08", dateLabel: "2026年8月8日", title: "好岸居", items: [
      "重新設計住宅同商業建築嘅出現機率，向香港真實嘅房屋政策睇齊：公共/大眾房屋（L）喺中高密度區成為大宗，私樓（M）為次要，豪宅／甲級寫字樓（H）變返真正嘅少數。",
      "新增「低密度規劃永久鎖定」：一幅地一經劃為低密度住宅，就永遠唔可以再改做中／高密度，就算推倒重來都好，保持低密度區嘅村屋／別墅風格。",
      "修正低密度 3x3 莊園後門，加入「大地皮優先掃描」令 5x5 住宅大廈唔會再被四周細屋搶晒地。",
      "商業區加入兩款全新街市場景模型（女人街／廟街風）同一款分層商場大廈模型，並同步重整商業機率分佈。",
    ] },
    { version: "v3.8.1", date: "2026-08-08", dateLabel: "2026年8月8日", title: "衝上雲霄 穩定性更新", items: [
      "重新校正貨櫃船四個泊位位置（ll/lr/ul/ur）：上一版飛機彎曲航線嘅改動意外一併帶入咗一次校準漂移，令泊位偏離咗 v3.7.2 已驗證嘅位置。",
      "修復「自動更換老化發電廠」設定冇套用到核電廠：發電廠更換成本同顯示名稱查詢一直得燃煤同太陽能兩種，令核電廠壽命到咗都只會荒廢，唔會自動更換。",
    ] },
    { version: "v3.8.0", date: "2026-08-02", dateLabel: "2026年8月2日", title: "衝上雲霄", items: [
      "加入完整機場客機活動：兩間航空公司四方向飛機會沿彎曲航線進場、降落、滑行泊位、離閘再起飛，並配上升降聲效。",
      "每個機場設六個校準閘口，平均同時有三至四架客機；跑道一次只容許一架飛機使用，旋轉地圖後航線仍然準確貼合機場。",
      "八號風球或以上暫停新航班同客機離閘，已泊位飛機會留喺機場；已經升降中嘅航班會安全完成目前航段。",
      "八號風球或以上巴士同小巴即時停駛並從路面消失，的士、私家車、貨車同客貨車則繼續行駛。",
      "重新校準貨櫃船泊位，並把飛機／船舶航線改為隨遊戲發佈嘅固定 metadata；下載網站亦換上新 icon。",
    ] },
    { version: "v3.7.2", date: "2026-08-02", dateLabel: "2026年8月2日", title: "貨櫃碼頭！穩定性更新", items: [
      "修復大城市長時間遊玩容易卡頓嘅問題：住宅嘅樹木同景觀分數改為每個遊戲月先重新計算一次並共用結果，唔再每個 tick 都重新掃描全地圖。",
      "加入畫面當機／無回應自動復原：桌面版一旦偵測到遊戲畫面當機或者卡住超過幾秒，會彈窗提供重新載入，唔使再強制退出。",
      "電力短缺改為透過住宅／商業／工業需求影響城市發展，唔再直接觸發地皮衰落或者扣減快樂指數。",
      "隱藏效能測試面板加入關閉掣，唔使再重複五連撳先關到。",
    ] },
    { version: "v3.7.0", date: "2026-08-01", dateLabel: "2026年8月1日", title: "貨櫃碼頭！", items: [
      "加入四方向貨櫃船活動：由畫面外沿海路進港、平行靠泊、交換貨物並鳴笛，再沿航線離港。",
      "按四款碼頭視角逐一校正船舶中心、碼頭中心、離岸距離及圖層關係，停泊位置不再因旋轉方向偏移。",
      "靠泊前最後三格及離港後最初三格保持與岸邊平行，外海航線則按真實連通水域繞行。",
      "加入 route cache、畫面範圍判斷及模型延遲載入，避免重複尋路，離開畫面嘅碼頭幾乎不增加運算負擔。",
      "加入可選顏色嘅中英文城市名牌，並擴大建築、樹木及 overlay 嘅 viewport culling，改善大型城市效能。",
    ] },
    { version: "v3.6.0", date: "2026-07-26", dateLabel: "2026年7月26日", title: "車公靈籤", items: [
      "加入18支香城原創七言籤文，上、中、下籤各六支；每年正月由官員到廟宇代表全城求籤。",
      "籤運會按經濟、股災及疫情輕微調整，並避開最近三年籤號；結果和當時城市狀況會存檔，重新載入不會重抽。",
      "每支籤均有完整籤文、政府解釋、廟祝祥叔解釋及三則灰色幽默市民回應，只刊登討論區與 ticker，不彈阻擋式號外。",
      "加入「活化工廈」政策，以工業需求、收入及減污染換取工業區附近嚴重交通壓力。",
      "加入須先通過科研發展法的「強國製造20XX」，以及搭雞棚、公帑補助與科研得獎的延遲新聞。",
      "討論區各欄改為最新新聞置頂並最多顯示15條，另加入罕見的杏壇中學實驗室爆炸事件。",
    ] },
    { version: "v3.5.0", date: "2026-07-26", dateLabel: "2026年7月26日", title: "夢幻雪糕車", items: [
      "天晴或多雲時，雪糕車會隨機探訪小學、中學、專上學院、大學，以及真正具遊客吸引力的景點。",
      "雪糕車由目前縮放畫面之外駛入，沿道路前往目標，按香港左側行車方向選擇建築物同一邊的行人路路邊。",
      "進站及離站改用向前斜切的曲線，自然靠近路邊、播放雪糕車音樂，再匯入行車線並駛出目前畫面。",
      "雪糕車音樂會與其他城市背景聲混音，並跟隨環境音量、鏡頭距離與遊戲暫停狀態。",
      "存檔會一併記錄地圖中心位置、縮放比例及旋轉方向，重新載入後不再重設視角；舊存檔仍可正常使用。",
      "取消一般人口增加的重複通知，特殊建築解鎖等重要提示不受影響。",
    ] },
    { version: "v3.4.0", date: "2026-07-26", dateLabel: "2026年7月26日", title: "可視交通車流、香港左側行車與山路橋面更新", items: [
      "加入十九款巴士、私家車、小巴、的士、貨車及客貨車，共七十六張方向貼圖；各車種按實際長短使用獨立城市比例。",
      "車流按可視範圍交通量加權生成，採用香港左側行車、分離雙向行車線、路口曲線轉彎及前後車安全距離。",
      "車輛可連續駛過高地道路、普通斜坡、山脊、橋斜坡及橋面；上坡會減速，落斜坡及旋轉視角時仍保持正確高度與方向。",
      "只有放大至指定比例先延遲載入車輛，縮小或離開畫面即清走；離屏道路不建立或渲染車流。",
      "加入地形 viewport culling、分批生成、有限路段轉移、貼圖逐批載入及 depth 批次更新，改善大型城市載入與移動畫面時的效能。",
      "交通只屬即時視覺層，不修改城市經濟、交通地圖或存檔格式，舊城市可直接載入。",
    ] },
    { version: "v3.3.0", date: "2026-07-22", dateLabel: "2026年7月22日", title: "大型項目、城市新聞與特殊建築解鎖更新", items: [
      "海洋公園改為 8×8 議會項目，按人口、收入、盈餘及經濟指數審批；機場與大型項目保留舊存檔 footprint fallback。",
      "新增機場批准、海洋公園活動及股災討論區圖片與新聞；八號或以上風球會按颱風名稱及天文台台長產生避風與水浸帖文。",
      "名人訪問、演唱會、企鵝保育、教堂及大學新聞改為要求相關建築真正存在。",
      "重新啟用科學園模型並保留兩階段安全載入；改善工業區模型分類及貼圖失敗保護。",
      "修正貨櫃碼頭沙灘海岸、重複岸邊及旋轉方向；海邊格改用索引，避免大型城市旋轉時掃描數千萬次。",
      "加入完整特殊建築解鎖手冊、遊戲內說明及議員風格首次解鎖走馬燈。",
    ] },
    { version: "v3.2.0", date: "2026-07-19", dateLabel: "2026年7月19日", title: "全新城市天際線、住宅商業分級與「我愛玫瑰園計劃」", items: [
      "住宅及商業模型加入 L／M／H／UH 分級，按地價、景觀、環境、經濟、健康及城市設施形成更有層次嘅社區與商業核心。",
      "富豪住宅只會出現喺合資格低密度住宅區；世界級摩天大樓只會出現喺具備股票交易所、機場與優質營商環境嘅高密度商業區。",
      "新機場以 12×12「我愛玫瑰園計劃」登場，必須通過人口、財政、經濟條件及議會審批先會解鎖建造。",
      "公共服務、康文設施及地標選單重新分類；大學、社區學院、警察局與消防局模型按順序循環，增加地圖多樣性。",
      "全面更新 isometric anchor、貨櫃碼頭 4×4 模型及 lossless WebP 發佈管線，改善縮放鋸齒、貼圖穩定性與桌面版容量。",
    ] },
    { version: "v3.1.8", date: "2026-07-15", dateLabel: "2026年7月15日", title: "修正語言切換後城市地形高度大面積變形", items: [
      "內建城市地形預覽而家只會回傳預覽資料，不會再將台北等預覽高度寫入正在遊玩嘅城市。",
      "進入遊戲後切換英文、繁體中文或日文，不再背景刷新已隱藏嘅 landing screen 地形預覽。",
      "加入地形預覽隔離回歸測試，確保新遊戲仍正常建立高度，而預覽永遠不會污染正式地圖。",
    ] },
    { version: "v3.1.7", date: "2026-07-14", dateLabel: "2026年7月14日", title: "修正法案結果新聞圖片並清理失效模型載入", items: [
      "法案通過三個月後嘅效果新聞，已改用封裝內實際存在嘅 <code>UI/news/*.webp</code> 圖片，彈窗顯示前亦會統一路徑，修正 DMG 與 EXE 版圖片失效。",
      "移除啟動時對 78 個已刪除 <code>Models/PNG/buildingTiles_*.png</code> 模型嘅載入要求，以及相關未再使用嘅舊放置與目錄程式，避免 console 不斷出現 404。",
      "清除已失效嘅商業建築 fallback 檔名，並檢查所有啟動與 fallback 模型路徑均有對應檔案。",
    ] },
    { version: "v3.1.3", date: "2026-07-12", dateLabel: "2026年7月12日", title: "修正討論區圖片失效並降低發帖頻率", items: [
      "颱風、暴雨、學術排名、過氣歌星、免費雪糕、幻彩 fing 香城等 15 張討論區「特別事件」圖片，之前仍然指向遷移前嘅舊 .png 路徑（實際檔案已改用 .webp），全部顯示失效。已修正返所有路徑，連建立帖文時嘅圖片驗證都改用同一套邏輯，唔會再靜靜地擋走已修正嘅路徑。",
      "討論區之前每個遊戲月份都會發一則新帖，即使冇任何特別事件都照發，日子長咗會頗為煩擾亦拖慢遊戲。而家淨係當真係有事發生（颱風、新政策、數據觸及門檻、季節性話題等）先會即月發帖；如果冇，就最多每 3 個月先補一則閒聊帖。",
    ] },
    { version: "v3.1.2", date: "2026-07-12", dateLabel: "2026年7月12日", title: "AI 新聞加入三振自動停用機制", items: [
      "當 AI 新聞服務暫時不可用（例如額度用盡）時，討論區之前會不斷重試每一篇未生成留言嘅帖文，短時間內連環發出大量請求，連累圖片同音效一齊載入唔到。",
      "而家走馬燈新聞、立法會角色新聞同討論區留言共用同一個「三振」機制：連續失敗 3 次就會自動停用成個 AI 新聞服務，並彈出提示，唔會再各自無限重試拖慢成個遊戲。",
      "去設定入面重新開啟 AI 新聞會即時進行一次測試生成，同樣受三振機制保護——再連續失敗 3 次會再次自動停用。",
    ] },
    { version: "v3.1.1", date: "2026-07-12", dateLabel: "2026年7月12日", title: "修正討論區新聞圖片失效", items: [
      "v3.1.0 入面討論區同新聞彈窗嘅圖片會 404——已補回缺少嘅圖片檔案，全部應該正常顯示返。",
    ] },
    { version: "v3.1.0", date: "2026-07-12", dateLabel: "2026年7月12日", title: "立法會議事廳重新設計與香城討論區 AI 留言", items: [
      "法案與條例由一條長清單改做可摺疊分類：財政經濟、公共安全與交通、環境與城市規劃、教育與科研、社會福利、管治改革，另加獨立嘅特別決議（一次性撥款）分類。",
      "每條法案同決議顯示動議官員或議員嘅頭像；議事廳畫面用返實景相做背景，動議進入表決會顯示進度階段。",
      "官員專業意見同議員立場由直排列表改做左右交替嘅辯論式卡片。",
      "香城討論區留言支援 AI 生成：網民 2-3 條、官員 1-2 條，並修正令留言一直生成唔到嘅 token 截斷問題，加入自動避開唔穩定 model 嘅備援機制。",
      "音樂音量同新增嘅都市背景音量會記住上次設定；天氣視覺效果開關維持預設開啟。",
      "頂欄選單重新分類，檢視同設定分流，移除同頂欄重複嘅速度掣。",
    ] },
    { version: "v3.0.0", date: "2026-07-11", dateLabel: "2026年7月11日", title: "立法會議會系統、AI 人物新聞與颱風信號天氣重製", items: [
      "加入立法會：十位有名有姓嘅官員議員，會按稅率、治安、污染、醫療等真實城市數據作出回應，人物可改名。",
      "AI 新聞新增「人物新聞」：官員議員政策回應、隨時可請嘅人物專訪，同天文台長嘅颱風信號公告，AI 版本以外一律有規則版 fallback。",
      "颱風改用西北太平洋真實命名清單（中日文對照），信號按實際模擬風速升跌，呈現 1→3→8→(9→10)→8→3→1 嘅真實進程；暴雨警告按天文台雨量門檻分黃紅黑三級。",
      "頂部新增天氣狀態列（溫度、濕度、信號徽章），加入落雨粒子同閃電雷聲效果，效果強度隨風雨同步變化；設定可關閉視覺效果，照顧配置較舊嘅電腦。",
      "立法會建成同股票交易所開市、八號或以上風球會彈出報紙式「號外」頭版。",
      "加入香港式地區環境白噪音：越 zoom 入商業商住區越聽到都市白噪音，zoom 入純住宅區就轉返寧靜住宅氛圍，天氣仲會疊加落雨或打風音效。",
    ] },
    { version: "v2.0.0", date: "2026-07-10", dateLabel: "2026年7月10日", title: "雲端 AI 分區新聞與城市生活模擬", items: [
      "加入選用 Ollama Cloud AI 新聞，以香港本地編採語氣把城市實況寫成「香城快訊」。",
      "加入天氣、暴雨、颱風階段與市民活動，並連動交通、經濟及新聞內容。",
      "新增玩家命名嘅香港式雙語分區路牌；每區交通、教育、醫療、污染、地價及人口會影響地區新聞。",
      "API key 不會放入 GitHub 或安裝檔；玩家安裝後自行輸入一次，並由系統安全儲存。",
      "路牌改名、放置、拆除與顯示設定加入安全自動存檔，存檔格式升至第 12 版。",
    ] },
    { version: "v1.1.0", date: "2026-06-08", dateLabel: "2026年6月8日", title: "交通指數系統與資訊地圖整合", items: [
      "加入交通指數模擬及交通 Overlay 地圖。",
      "高擠塞會降低住宅與商業需求，並影響城市發展評分。",
      "市政局將所有 Overlay 整合到資訊地圖視窗。",
    ] },
    { version: "v1.0.5", date: "2026-06-06", dateLabel: "2026年6月6日", title: "Windows 自動更新第一版", items: [
      "加入 Windows 桌面版自動檢查更新、背景下載與重開套用更新流程。",
      "macOS 未簽章前先提供新版提示，並可直接開啟下載頁手動更新。",
      "Release 會一併上傳 Windows updater metadata，包括 <code>latest.yml</code> 與 setup blockmap。",
      "入口網站下載統計改為只計公開下載檔，不計 updater metadata。",
    ] },
    { version: "v1.0.4", date: "2026-06-06", dateLabel: "2026年6月6日", title: "醫療系統、讀檔修正與大型建築顯示改善", items: [
      "加入醫院、健康指標、預期壽命、醫療覆蓋與健康地圖第一版。",
      "加入疫情、醫療容量與衛生政策初版，包括禁煙及學童保健計劃。",
      "修正城市讀檔等待流程，避免入口網站或遊戲場景未 ready 時載入失敗。",
      "改用深度區段 fallback 處理地貌、道路、建築與效果排序，改善大型 4x4 建築被地面蓋住的問題。",
    ] },
    { version: "v1.0.3", date: "2026-06-06", dateLabel: "2026年6月6日", title: "桌面安裝包同步", items: [
      "分開提供 macOS Apple Silicon 與 macOS Intel DMG。",
      "同步 Windows 安裝版及免安裝版下載連結。",
      "更新發佈流程文件，方便之後一包式更新遊戲、網站與 installers。",
    ] },
  ],
};

// Populate zh-TW / en / ja changelog arrays via a translation table keyed by
// version, so the (much longer) zh-HK array above stays the single source of
// truth for structure/order and each language only needs to supply its own
// title/items text.
const SITE_CHANGELOG_TRANSLATIONS = {
  "zh-TW": {
    "v6.4.3": {"title":"上車","items":["修正網頁版無法劃設分區：在彈出的密度選單選低／中／高密度，只改了密度沒有換工具，點地圖仍使用上一個工具（例如蓋了電線）；現在選密度、屋宇類型或工業類型都會立即換成該分區工具。", "用 iPad 等大尺寸平板以電腦版介面遊玩時，點住宅區後密度選單彈出又立刻收起，已修正。", "密度選單和公園選單改為點一下開、再點一下收，點畫面其他位置或按 Esc 也會收起；滑鼠移過不再自動彈出、收起或切換部門。"]},
    "v6.4.2": {"title":"上車","items":["輕鐵也能挑了：路線卡點「加輕鐵…」開啟車款清單，和買公車一樣有縮圖；選中的放大顯示，點圖片轉方向看，列出年份、價格、載客量、保養費與車隊現有節數。", "七款輕鐵，各有載客量、價格與保養費：第一期 Comeng 與第二期 Kawasaki（原廠橘色）、第一期 Comeng、第二期 Kawasaki 與第三期 Goninan（九鐵塗裝）、第四期與翻新第一期（港鐵塗裝，兩組車門）；車速相同。舊存檔的輕鐵會變成第一期 Comeng（原廠橘色），數值和以前一樣。", "輕鐵只有一側有車門：兩節連掛時第二節鏡像翻轉，兩節車門在同一側；在終點站折返後，車門也朝向路邊。"]},
    "v6.4.1": {"title":"上車","items":["公車比例：九巴紅白、新巴雙層、龍運機場巴士、中巴空調（白）與（米藍）原本照真車比例繪製，在路上顯得太瘦太長；現在車身長度、車頭寬度與車高比照九巴雙層，九巴紅白與新巴的車頭再窄一點。新巴新款、九巴舊款與中巴舊款維持原樣。","改了比例的公車，頭燈與尾燈跟著新車身重新定位。"]},
    "v6.4.0": {"title":"上車","items":["車廠的「買巴士」改為 OpenTTD 式清單：每款車都有縮圖，選中的在右邊放大，點圖片轉方向看；列出價格、載客量、最高速度、每月載客上限、營運成本、車身與車隊現有數量，可以排序。", "路線卡的「＋加車…」開啟同一份清單並註明派往哪條路線；買了立刻出車，該路線之後預設用這款。", "十款公車，各有載客量、速度、價格與營運成本：九巴雙層、城巴特快、新巴雙層、九巴舊款與中巴舊款（便宜但小、慢）、九巴紅白、中巴空調白與米藍、龍運機場巴士（最快）、新巴新款（載客最多）；中巴舊款與中巴空調米藍各有兩款車身。", "公司的公車在路上以自己的款式出現，載客量與速度也依款式；新公車晚上有頭燈與尾燈，公車不再開車廂燈管；公車資料顯示車款名稱、載客量與最高速度。"]},
    "v6.3.3": {"title":"香蕉你個芭樂","items":["地圖外圍依鄰近地區決定景觀：元朗、天水圍是農田、魚塭與村屋，上水是農地，西貢、大嶼山、南丫島是郊野，觀塘、油尖旺等市區在地圖後方延續市區；緊貼地圖邊緣的部分延續邊上的景物，越往外越像鄰區。","農田有菜田、新苗、翻土與荒廢農地；魚塭有土堤與反光；村落是丁屋，較大的村有祠堂，沿道路與鐵路聚集；延續的市區越往外越矮、融入霧中，晚上跟著原本的大樓亮燈。","地鐵、輕鐵的地面軌道到達地圖邊緣會一路延伸出去；延伸到外圍的道路改為平鋪，不再像突起的堤防。","鏡頭只能在地圖菱形範圍內移動，到邊緣與角落就停下；晚上外圍逐格對齊地圖的暗度；換成不同大小的地圖後，夜晚不再整張地圖全暗。"]},
    "v6.3.2": {"title":"香蕉你個芭樂","items":["夜晚地圖外圍跟著地圖一起變暗：沒有燈光的郊區（例如元朗）夜晚幾乎全黑，但外圍地帶、近側的樹與遠景之前仍然是亮的。現在外圍緊貼地圖邊緣使用相同的暗度，再慢慢過渡到郊野的全暗；近側的樹與遠山成為夜空前的剪影，天空不變。"]},
    "v6.3.1": {"title":"香蕉你個芭樂","items":["地圖不再懸在半空：四周加上一圈 16 格的「區域景觀延伸」，不能建造、不參與模擬，依地圖邊緣延伸海、草地與樹林；直通地圖外的道路（「往元朗」那些）會一路延伸出去。","地圖後方立著遠景：近景樹林、中景山丘與電塔、遠山，海邊是海岸小島；維港一帶的地區在對岸看得到天際線，晚上亮燈。","一切慢慢過渡：外圍從地圖邊緣的深淺與樹木密度開始，越往外霧越濃，最後融入地平線的顏色；天空與雲也順著等角方向，隨日落、夜晚、下雨、颱風變化。近側隆起地形的岩石切面改為草坡。","節省資源：地圖填滿畫面時不繪製，樹木按區塊才建立；網頁版相容模式與香港全境模式沒有這一層。"]},
    "v6.3.0": {"title":"香蕉你個芭樂","items":["中文分為兩種語言：「香港中文」與「台灣中文」，可在設定或選單「語言」切換。","台灣中文不是逐字轉換：介面、教學、《玩轉18區》劇本、香城討論區、報紙、議會、勳章、求籤與戀人故事，全部以台灣用語重新在地化，就像當年台灣配音港片那樣（「香蕉你個芭樂」就是這樣來的）。一般用語改為台灣說法（巴士→公車、的士→計程車），香港專有名詞保留（九巴、天星小輪、地名）。","第一次開啟遊戲會跟隨裝置語言：網頁版跟隨瀏覽器，電腦版跟隨系統語言（香港／澳門／粵語→香港中文、台灣→台灣中文、日文→日本語、其他→English）。選過語言後就一直使用你的選擇。","補上英文與日文版漏掉的 89 句翻譯；修正手機版還沒選地圖圖層時開啟「地圖」面板會出錯的問題。"]},
    "v6.2.13": {"title":"天橋底下","items":["地圖外的天空不再是單一顏色：由天頂到地平線的漸層，加上緩緩飄動的雲；中午藍天白雲、日落珊瑚粉橙、黃昏紫色，天氣越差雲越多、越灰越暗。地圖填滿畫面時不繪製，幾乎不耗資源。","手機版轉正：移除 Beta 告示；訊息欄改為跑馬燈，點一下開啟香城討論區；載入城市面板改為直排卡片，不再切掉城市名稱與刪除按鈕。","《玩轉18區》在城市中點章節地圖會先離開城市、全螢幕選關；尚未開啟城市時有新版本會直接更新，不再跳出詢問。"]},
    "v6.2.12": {"title":"天橋底下","items":["電車站、地鐵站、碼頭與輕鐵站有專屬站牌：電車綠底雙向站號（01E／04W）、地鐵馬賽克磁磚牆（太子紫、尖沙咀黃，17 個真實車站用真實顏色）、舊碼頭毛筆牌匾附「往 X」航線、輕鐵深藍月台牌附路線號碼。與公車站牌相同，交通模式放大到 1x 以上才顯示。","車站自動使用所在地名（不再叫「地鐵站 3」），同一地點兩三個站加（北）（南）或（西）（東）；改名留空即恢復地名。","輕鐵路線號碼依兩個總站距離分為 5、6、7 字頭（505、610、705 起），不再重複。"]},
    "v6.2.11": {"title":"天橋底下","items":["交通模式全新公車站牌：九巴紅色圓牌或城巴黃色直牌（設定 → 巴士站牌款式），顯示途經路線，被高樓遮住也看得到；點路線牌加減車站，點站名板改名。","實景地圖（24 張預設、香港實景、香港全境）改用地政總署 212 個真實地名與屋邨：維港兩岸有中環與尖沙咀，自動車站名直接使用真實地名。","網頁版手機繪圖失效時會先存檔，再以相容模式（Canvas）重新開啟，不再反覆重新載入；手機開新城市不會立即彈出鍵盤。"]},
    "v6.2.10": {"title":"天橋底下","items":["手機大城市更流暢：只繪製畫面內的物件，模擬手機每秒畫面由 4 格升至 7 格，最高速度的記憶體垃圾減少約三分之一。","手機節日裝飾改用一半解析度（年宵市場 120 → 30 MB）；龍舟划槳聲與雪糕車音樂改為串流播放，雷聲改為單聲道。","最壞情況（夜晚、節日、颱風、所有聲音、最高速度）：一般手機 392 → 313 MB，舊手機 606 → 474 MB。"]},
    "v6.2.9": {"title":"天橋底下","items":["地鐵與輕鐵高架可跨海（避風塘、碼頭附近與海濱除外），也可跨越對方的地面軌道與電車軌道：高出兩層，軌道上不設橋墩，船隻與郵輪可在下方通過。","手機版節省記憶體：網頁版音樂、街道聲、龍舟音樂與鑼鼓改為串流播放，地鐵輕鐵圖像用到才載入，最高速度的記憶體垃圾減少近四成；大城市夜晚加節日由 720 MB 降至 384 MB。","修正手機上高架車站很久才出現；網頁版新增閃退保護：切換分頁會存檔，閃退或重新載入後自動回到城市。"]},
    "v6.2.8": {"title":"天橋底下","items":["三座以上的公屋邨會在前排臨路處設冬菇亭：瓦頂下的香城茶餐廳，有平台、欄杆、花槽與用餐的街坊，入夜球形路燈會亮。","的士依運輸署營運範圍分區：港島九龍只有紅色的士，新界綠色的士營運區以綠色為主，大嶼山與機場才有藍色的士。","《玩轉18區》新開章節由第 1 章 1978 年起，每章加一年，至第 18 章 1995 年；故事與目標不變。"]},
    "v6.2.7": {"title":"天橋底下","items":["手機建造雙線來回道路沒有最短限制：過去被當成天橋最少要九格，現在點一格即建兩格。","手機預覽顯示兩條線，跨海或遇輕鐵軌道變紅；雙線來回道路可像一般道路上下斜坡。","修正高地上的中央分隔帶：花槽、欄杆與樹過去陷入路面下，現在立於路面上。"]},
    "v6.2.6": {"title":"天橋底下","items":["中央分隔帶的矮樹籬款改用全新花槽：石砌花槽內的矮樹籬與紅、黃、粉紅花，五種長度、兩端橢圓收尾，每段道路長短混排；加樹款的樹種在花槽內。","棕櫚樹花槽更常見：道路兩側一成地段為中密度以上的商店、辦公室即設置（過去需近兩成高密度商廈）。","網頁版匯入城市存檔更穩定：選取存檔後偶爾沒有反應的問題已修正。"]},
    "v6.2.5": {"title":"天橋底下","items":["道路工具新增「雙線來回」：拉一下即建成每邊兩線的道路。","兩格寬的道路（舊存檔亦然）直路段自動設中央分隔帶，依周邊選款：棕櫚樹花槽、行人欄杆、矮樹籬加樹或矮樹籬；路尾、路口前一格停止，不阻迴轉轉彎，有電車輕鐵軌道則不設。","分隔帶上每 30 米一支雙頭 T 型路燈，夜間照亮兩邊車道。","修正輕鐵平交道卡死：紅燈前停車被當成在軌道上，輕鐵與車輛互相等待，附近道路塞死。"]},
    "v6.2.4": {"title":"天橋底下","items":["車輛不再互相重疊：每款車依車身長度跟車並留空隙，路口有車橫越或轉彎即在路口外等候；同線公車至少相隔 1.25 格。","總站：公車與電車平行停站，停完前行一點再迴轉；兩節輕鐵在同一軌道停站，整列倒退折返。","橋與海底隧道承載兩端之間的車流，長懸索橋中段不再無車；修正懸索橋錨碇穿模與橋下浮起的路牌。","新增門架式方向標誌：參考運輸署《運輸策劃及設計手冊》，設於天橋、懸索橋、海底隧道與區外連線引道，每條車道一塊中英對照標誌，夜間照明。"]},
    "v6.2.3": {"title":"天橋底下","items":["修正公屋、居屋屋邨沒有交通：過去樓宇要在左上角兩步內有路才計算交通，屋邨的樓位於邨中央，全部漏算；全城約兩成人口也同樣漏算。","交通改由地段最近的道路出入，與興建規則一樣 5 格內都計；屋邨的樓經邨內步道由屋邨四周道路出入。太子展示城屋邨門前道路由 0.05 升至 0.51。","全城交通指數維持原本水準（0.266 → 0.268），《玩轉18區》各章開局市鎮持平或略低，交通目標不會變難。"]},
    "v6.2.2": {"title": "天橋底下", "items": ["手機改用 GPU 壓縮建築圖（ASTC 6x6），記憶體只需原本九分之一：太子大城市加長懸索橋，手機峰值由 483 MB 降至 284 MB。", "手機需下載的建築圖由 136 MB 減至 43.5 MB，進城更快、更省流量。", "不支援 ASTC 的手機、電腦與桌面版照用原本的圖；壓縮圖載入失敗會立即改載原圖。發佈前記憶體檢查兩種情況都須通過。", "官網畫廊新增公屋屋邨、高架道路與懸索橋黃昏、夜景截圖。"]},
    "v6.2.1": {"title":"天橋底下","items":["修正手機瀏覽器玩一陣子就閃退：大城市入夜會載入每款建築四種夜間圖且不釋放，加上懸索橋每格一張纜索圖，記憶體超出手機上限。太子大城市加長懸索橋的峰值由約 1.2 GB 降至 477 MB。","瀏覽器版只為畫面中的建築載入夜間圖，超出預算即釋放；手機改用兩種夜間變化，以一半尺寸載入。","懸索橋纜索、吊索與纜燈改用三張共用小圖組成，放大更清晰。","新增發佈前記憶體檢查：遊戲本身的材質與 heap 合計須在 500 MB 以內。版本名改為【天橋底下】。"]},
    "v6.2.0": {"title":"天橋底下","items":["電腦與手機的道路工具新增天橋和懸索橋。兩端各用四格引道，橋面升高四級，可跨越道路、地面地鐵、輕鐵及水面。","橋上與橋下的車輛及巴士分層通行；拆除橋面保留橋下道路及軌道。","青馬式懸索橋至少跨越十格水面，配橋塔、纜索、夜間燈光與海面倒影。","地面道路可橫跨輕鐵形成平交道；新橋資料可儲存及讀取，舊橋存檔仍可使用。"]},
    "v6.1.3": {"title":"屋邨仔","items":["修正屯門一星跨區巴士 KPI 漏算：乘客已在區外站上車、尚未回到圖內下車，現在也會計入載客路線，不會因為巴士仍在圖外而少算。","同步修正即時區外客量統計；空路線與停駛路線仍不計入，同一路線不會重複計數。","已驗證 5 條載客路線、其中 3 條跨區時正常於月底授星，以及存檔重載後保留路線判定。"]},
    "v6.1.2": {"title":"屋邨仔","items":["工業選單新增「一般工業區／科學園區」，電腦與手機都可直接劃設科學園，只會興建科研建築，至少 2×2 格。","一般工業需求加入居民消費、商業供應鏈與就業需求；科研需求隨教育與科研政策增加，第一座科學園出現前也會計算，供給過多則回落。","保留高等教育達 80% 後一般工業自然轉型的機制；科學園升降級保留科研建築。","第二關二星巴士目標由每月 3,000 降至 1,500 人次；直接劃地興建的科學園會計入科研建築與 300 職位目標，達標後於月底授星。"]},
    "v6.1.1": {"title":"屋邨仔","items":["修正手機玩一陣子就閃退、回到主畫面：瀏覽器版以前會把每首播過的歌留在記憶體（每首 65–104 MB），現在只保留正在播的那首。","修正新城市出現 UFO 時每格畫面出錯。"]},
    "v6.1.0": {"title":"屋邨仔","items":["拖出一塊公屋區或居屋區就是一個屋邨：比照房委會整邨規劃，樓與樓之間有樓距，中間有中庭與公園，不再有蓋不了樓的空格。","公屋 4 座有社區中心、6 座有街市、8 座有球場；休憩用地依香港標準每人 1 m²；第一個 2x2 是籃球場。","同邨同款，不同屋邨輪流用和諧式、Y型、舊長型；斜坡屋邨分層平台，斜坡種樹；8x8 公屋地盤用安泰邨整邨圖。","劃地預覽（電腦與手機）顯示規劃圖、座數與人口；第 1 章只開放私人住宅。"]},
    "v6.0.15": {"title":"玩轉18區","items":["手機版加入輕鐵：交通頁有輕鐵路軌（地面／高架）、輕鐵站與輕鐵路線，與電腦版相同。","輕鐵未開放時會說明：人口達 15,000，並在立法會通過【輕便鐵路撥款】；第 7 章屯門任務卡也有說明。"]},
    "v6.0.14": {"title":"玩轉18區","items":["手機推土機可拆除地鐵、電車與輕鐵路軌及車站（先拆站、再拆路軌，路面保留）；新增「地底」開關可拆地鐵隧道。","造景模式開「香港全境」也有 $10 億；新城市開局鏡頭對準陸地，不會整個畫面都是海。","教育值只計算住宅，沒有住宅的區顯示「—」，全市平均顯示趨勢；第 5 章黃大仙廟新角色夏慧BB。"]},
    "v6.0.13": {"title":"玩轉18區","items":["下雨的夜晚不再暗到看不見；「檢視」選單新增「🌙 夜晚亮度」（標準／明亮／最亮）。","新增造景模式：城市與運輸公司各有 $10 億，所有建築一開始即解鎖，不計勳章。","Singh 哥換上包頭頭像；十七個角色改名，例如如花、達聞西、雪雪B、火雞姐、生抽王。"]},
    "v6.0.12": {"title":"玩轉18區","items":["修正新城劃設高密度公屋、商業與工業區後，空地就消耗電力，導致燃煤電廠誤判超載、三類需求同時變負：現在空地只建立供電連接，實際建築才耗電。一般地圖與香港全境皆已修正。","修正官網累積下載數漏計第 100 個版本以外的舊下載；現在讀取所有 GitHub release，全部成功後才顯示總數。"]},
    "v6.0.11": {"title":"玩轉18區","items":["社區中心、九龍城寨文化園區、濕地公園、啟德郵輪碼頭與沙田馬場有自己的夜景：窗戶逐格亮燈，燈柱、燈籠與攤位的燈也會亮起。","郵輪入夜後船艙亮燈，有桅燈、尾燈與舷燈（右舷綠、左舷紅），航行時船尾有浪花。"]},
    "v6.0.10": {"title":"玩轉18區","items":["點唱機新增「🔀 隨機播放」：每首歌都播過一次才重複，一首播完自動切歌；網頁版、手機與 Android app 預設隨機播放。","選擇的播放模式會記住；手機版會標示目前的模式。","手機上關閉避風塘面板後，框線不會再一直留在地圖上。"]},
    "v6.0.9": {"title":"玩轉18區","items":["繼續上次進度：章節地圖點選玩到一半的一關，可讀取最近存檔繼續，或從頭再來。","第 1 章重新開始時，金毛玲會詢問是否觀看序章，看完緊接第 1 關。","十一個新角色頭像：新聞主播、教育署代表、工廠老闆、工人代表、記者、青年義工、製片人、煲仔飯老闆娘、So師傅、大澳阿婆與新的神童標。","第 16 章新增《城超聯之夜》，有足球評述員。","章節地圖在中英日三種語言、手機直向橫向與電腦上都不再超出畫面。"]},
    "v6.0.8": {"title":"玩轉18區","items":["新地標沙田馬場（6×12）：馬場圖切成兩個 6×6，地圖轉向時自動選圖與鏡像，永遠接得上。第 6 章改為要興建真正的馬場。","新地標濕地公園（4×4），淨化周邊空氣；第 8 章改為要興建濕地公園。","社區中心與啟德郵輪換上新圖；碼頭主任有了頭像，第 14 章結尾換上郵輪碼頭開幕插圖。","市長登記新增六款市長樣貌（名字取自考評局名單），航空代表 Captain Cool，市政會議的行政長官顯示你的市長名字與頭像。","官網改版「香城 1999」：大航海時代羊皮紙加港漫風格，版本紀錄與遊戲畫廊各有分頁。"]},
    "v6.0.7": {"title":"玩轉18區","items":["統一視覺：遊戲視窗、面板、按鈕與通知改用深綠灰白；《玩轉18區》劇情採用大航海時代羊皮紙風格。","章節地圖換上維港日落背景，不再顯示城市通知；手機橫向左選章、右地圖。主線目標面板在手機貼齊邊緣。","關於頁重新排版，遊戲圖示放入大航海時代相框；圖示黑框改為透明。","英文名稱統一為 Heung Shing Simulator，日文為香城シミュレーター。","修正第 3 章三星「污染低於 30%」顯示 2920% 且無法達成。"]},
    "v6.0.6": {"title":"玩轉18區","items":["手機版《玩轉18區》章節地圖不再疊在一起：地圖顯示小圓點，下方新增 18 章的格狀按鈕（號碼與區名）。","手機「管理」與「更多」新增「🏵 洋紫荊勳章」。","手機地圖右下角新增 ↺ ↻ 按鈕，可旋轉地圖。"]},
    "v6.0.5": {"title":"玩轉18區","items":["新增香城模擬器 Android app：約 1 MB 的 APK，以 Chrome 全螢幕遊玩網頁版（需要 Android 7 以上與 Chrome）。","存檔與手機 Chrome 共用；網頁版每次更新，app 會自動使用最新版本，無須重新安裝。","官網下載區新增 Android 下載。"]},
    "v6.0.4": {"title":"玩轉18區","items":["修正手機直向時，完成章節一星後結尾對白無法關閉、遊戲無法繼續（中段事件與期限失敗的對白亦同）。","修正手機無法興建避風塘：確認範圍後會開啟避風塘面板，以「查詢」點選避風塘亦可開啟，可確定興建、擴建或刪除規劃。","九龍城寨文化園區換上新圖，地盤改為 4×4；啟德郵輪碼頭換上新圖（海側與陸側兩個角度），網頁版旋轉地圖時會跟著轉向。"]},
    "v6.0.3": {"title":"玩轉18區","items":["市長登記：進入《玩轉18區》前，在羊皮紙登記表（參考《大航海時代4》）填寫市長姓名與生日，再從 36 位香城人物中選擇自己的樣貌。","主線中市長說話會使用你的名字與頭像；章節地圖的市長卡可隨時修改。","市長日：每年生日所在月份的晚上 8 點，所有城市為你施放金紫色煙火，惡劣天氣會取消。"]},
    "v6.0.2": {"title":"玩轉18區","items":["手機遊玩《玩轉18區》：目標面板不再擋住畫面中央，改為貼在頂欄下方（橫向時在左側），目標清單收合成一行，點選才展開。","手機版教學改用手機的位置說明（「點下方「建造」→「路政署」」），要點的按鈕會發光提示。","修正網頁版序幕《女皇密令》的背景圖（蓋著皇家火漆的信）無法載入。"]},
    "v6.0.1": {"title":"玩轉18區","items":["修正網頁版重新整理時，較慢的裝置（例如手機）有機會卡住、無法啟動遊戲；現在會等所有程式載入完成才啟動。","修正標題畫面背景播放城市展示時，點選「玩轉18區 → 重看序幕」整段過場看不到的問題。","官網截圖新增 5 張《玩轉18區》畫面：章節地圖、序幕、灣仔開場與遊戲畫面、東區紫色生日電車事件。"]},
    "v6.0.0": {"title":"玩轉18區","items":["全新主線《玩轉18區》：女皇密令開場，香港 18 區各一章，在真實地區地圖上遊玩，多數有預先建好的開局城市；每章三顆星（第一顆星有期限），附中段事件、各區代表人物與轉場插圖，進度跨存檔保存。","主線帶來的新系統，自由建設也能使用：貨櫃吞吐量與貨車路線、公屋與居屋區、福利法案與舊樓維修重建、治安指數。","啟德郵輪碼頭、機場國際航線與夜間宵禁、赤鱲角新地圖、九龍城寨文化園區與拍片、山上的天壇大佛。","跨區交通：公車、渡輪、地鐵可以開出地圖邊緣，連接鄰近地區。","香城討論區新增一次性的情侶生活相簿；36 項洋紫荊勳章全部可判定，包括 18 區各取得一顆星的《九龍皇帝》。"]},
    "v5.11.0": {"title":"香城洋紫荊勳章","items":["新增玩家專屬洋紫荊勳章櫃：36 項收藏，目前可判定 31 項；勳章與部分條件跨城市存檔累積，保留取得城市及遊戲年月。","全新深藍與香檳金介面，加入系列、搜尋、已取得／未取得篩選、排序及獨立詳情；手機使用收藏與詳情兩頁。","原創五瓣琺瑯洋紫荊、金屬章框與紫色綬帶，搭配銅、銀、金及特殊等級；隱藏勳章在解鎖前不會透露名稱或條件。","政府股票交易依交易引起的價格變動逐段成交，修正立即買進再賣出即可獲利的問題。"]},
    "v5.10.4": {"title":"香城茶餐廳","items":["修正輕鐵鋪軌卡死：地面軌道直線穿過馬路後，再由該平交道沿馬路鋪設路面軌道，之後無論在哪裡鋪軌（包括普通地面）都會被拒。現在只檢查本次拖曳經過的格子，舊存檔亦可立即繼續鋪設。"]},
    "v5.10.3": {"title":"香城茶餐廳","items":["輕鐵在香港全境模式鋪設的路面軌道現在會顯示（之前已鋪設並扣款，但在馬路上看不到）；電車軌道一併修正。","輕鐵站可設在馬路上，規則與電車站相同：窄路的直路段，或雙線道路中央的專用道。","電車與電車站在高地（全境大部分陸地）不再畫低、偏離馬路；全境模式馬路格之間不再出現綠色接縫。","輕鐵上橋不再穿模；夜間興建的橋樑白天不再保持夜間色調。","全境小地圖調亮，能清楚看到整個香港；夜間地面亮度提高約 20%。"]},
    "v5.10.2": {"title":"香城茶餐廳","items":["【香城茶餐廳】香城模式廣告加入香城討論區，附上茶餐廳插圖、caacaanteng.com 連結與 5 則模擬街坊回應。","開城／讀檔先刊登一次，之後每 6 個遊戲月再刊登；排程隨存檔保留，讀檔不會重複刊登。","加入【香城聯盟】跑馬燈廣告：「香城茶餐廳 - 凍飲唔使加三蚊～ 快啲黎試下做茶記老闆啦！」，點擊即可前往網站。"]},
    "v5.10.1": {"title":"光之鐵路","items":["輕鐵地面軌道順著地形鋪設：可越過一級高的小山丘、經過山坡轉角、沿山坡橫向行駛，不會再在看似平坦的地面鋪到一半顯示「地形不符」。","軌道貼合山坡傾斜，旋轉地圖亦一致；地形接縫處兩格軌道升到同一高度相接，不會斷開或陷入地面，輕鐵行經時不會跳動。","無法鋪設軌道的提示直接說明原因：水面、建築、橋、地鐵站、地鐵軌道、海底隧道口或海濱長廊。"]},
    "v5.10.0": {"title":"光之鐵路","items":["輕鐵成為獨立交通系統：立法會通過【輕便鐵路撥款】（人口 15,000），市庫撥款給運輸公司專款興建。","一個工具三種軌道：路面軌道、空地專用軌道（45 度轉彎）、直角穿越馬路的平交道；高架兩層高，兩端自動加上引道。","8 方向輕鐵列車，單節或兩節背對背連結；路面與汽車排隊，專用軌道較快；豐年路款車站附行人平交道。","平交道號誌：輕鐵接近即轉紅，汽車與公車停車禮讓；乘客、車資、運輸公司帳目、即時監控與通車新聞。"]},
    "v5.9.0": {"title":"香港全境串流","items":["香港全境整合原有遊戲，沿用建設、分區、人口、財政、公共服務、運輸與存檔。","地形依附近區塊載入，道路及建築圖片依視野建立，減少全圖掃描；未開發區塊不建立城市摘要。","小地圖新增「全境／區域」，修正點選位置偏移，保留鴨脷洲與啟德跑道等原有海岸線。","新城市預設一般地圖，「香港全境」移至最後；劃分區後更新電網，恢復住宅、商業與工業自然發展。"]},
    "v5.8.2": {"title":"手機建城 Beta 全通","items":["底部選單把手由大型「建造」標籤，改為半透明細圓形 ☰／✕ 按鈕，收細佔用畫面面積。","新增常駐走馬燈，同步桌面版新聞／廣告內容，點一下直接開香城討論區；「更多」頁加入「顯示走馬燈」開關（只限手機）。","頂部狀態列回復日期與時間顯示，省略星期幾換取空間。","交通模式按鈕：公共交通擴充未啟用或未解鎖時，一開始已經變灰色鎖定。"]},
    "v5.8.0": {"title":"手機建城 Beta 全通","items":["餘下 14 個觸控工具全部接駁，手機工具總數由 46 個升到 60 個，涵蓋全部地圖工具。","鐵路：地鐵路軌（地底／地面／高架選單）、地鐵站、地面站及逐站開線；電車路軌、電車站及開線；扣地鐵撥款再由公司現金找數。","渡輪碼頭放置同逐站開線；海底隧道兩岸選點拖曳，即時睇過海預覽同造價。","避風塘用加／減切換按鈕取代 Shift 框選，出入口模式直接點防波堤；地形用筆刷選單取代長按。","海濱步道矩形草稿鋪設，再點已鋪嘅格免費加／減碼頭；浮動餐廳轉向變成放置前選項。","修正遊戲城市夜晚對比度：路燈同建築夜燈光度回復原有亮度，唔再被全螢幕夜間遮罩拖暗。"]},
    "v5.7.0": {"title":"手機建城 Beta 擴充","items":["手機版 Beta 維持自動切換，支援直向與橫向；巴士站可選 A／B／兩側並預覽步行範圍，車庫可旋轉入口及檢查道路連接。","在手機建站、建車庫、開路線、購車、派車並營運；交通公司與市庫分開付款，確認前顯示費用與資金來源。","新增送電線、植樹、取消分區、公園與運動場款式、雙語地區標誌；先預覽再確認，取消分區會保留建築及永久低密度指定。","新送電線即時更新供電；棕櫚苑扣款對齊標價 $500；地區標誌英文名支援 48 字元，雙指操作不會誤開改名。","手機仍為 Beta，部分交通與地形工具尚在開發；存檔保存在自己的裝置，可下載備份。"]},
    "v5.6.0": {"title": "手機版 Beta 登場", "items": ["手機版 Beta：手機自動使用觸控介面，電腦沿用桌面介面；支援直向與橫向。", "單指平移、雙指縮放；道路、分區、建築與拆除先預覽再確認，避免放手時誤建。", "財政、議會、股票、圖表、圖層、交通管理與設定加入手機面板；修正安全邊界、通知與頂欄排版。", "Beta 尚未包含全部交通建造與地形工具；存檔仍保存在自己的瀏覽器，可下載備份。"]},
    "v5.5.1": {"title": "線上遊玩開通", "items": ["跑馬燈旁改為「💬 香城討論區」，點一下即開討論區；跑馬燈上附連結的廣告可直接點進官網。", "新增【廣告】香城模擬器跑馬燈廣告與討論區貼文，點廣告圖即開啟官方網站；討論區新聞圖片完整顯示，不再裁掉上下。", "修正網頁版建築圖片載入：公園圖正確顯示、分批並行載入、失敗自動重試，尚未載入的地塊先顯示灰色佔位。"]},
    "v5.5.0": {"title": "線上遊玩開通", "items": ["網頁版不必安裝，可在自己的瀏覽器建城、儲存並繼續。", "下載／匯入城市存檔，自行備份，並可與桌面版互通。", "官網新增網頁遊玩人次；素材快取與按需下載減少重複傳輸。", "修正電車圖層與車流遮擋，渡輪、電車與鐵路加入即時追蹤。"]},
    "v5.4.0": {"title": "叮叮車", "items": ["在道路上鋪設電車軌道、設置車站與路線，讓叮叮車載客。", "電車停站接客、收取固定車資，會等紅燈與前車，終點可繞行迴圈掉頭。", "新線通車時，香城討論區會發布附有電車司機圖片的新聞。"]},
    "v5.3.4": {"title": "地鐵通車", "items": ["龍舟邀請賽場地放寬：海濱步道長於 5 格，外側 5 格海面內任何位置有足夠空間設置賽道即可舉辦。", "尋找賽道位置更快，龍舟節開始時不會卡頓。"]},
    "v5.3.3": {"title": "地鐵通車", "items": ["地格檢查器點選地鐵站會顯示站名、車站種類、停靠路線、候車人數與鐵路物業收入，並可「改站名」。", "城市地圖以細線淡淡顯示每條地鐵線與車站。", "每開通一條新地鐵線，香城討論區都會發布一則通車新聞。", "修正：地圖轉向後高架橋、列車與建築物、車輛的圖層錯誤；車廂穿模；斜向高架橋斷開；馬路中間的橋墩；車頂夜光。"]},
    "v5.3.2": {"title": "地鐵通車", "items": ["修正：地鐵車廂夜間的窗燈位置錯誤，現在回到車窗上。", "高架站有了佔地：月台下方不能有道路，兩側各需一列空地（大廳、樓梯與電梯），公車不再穿過車站。", "官網截圖新增市中心的高架車站。"]},
    "v5.3.1": {"title": "地鐵通車", "items": ["修正：地鐵列車夜間的頭燈與尾燈位置錯誤，現在回到車頭上。"]},
    "v5.3.0": {"title": "地鐵通車", "items": ["地鐵：人口超過 3 萬，運輸公司可以興建地鐵；政府一次注資 $80,000 興建第一條線，立法會「地下鐵路撥款」可再撥款。", "一個軌道工具選擇高度（地下／地面／高架），自動建造隧道、隧道口、上下坡道與穿山隧道；45 度轉彎、道岔與支線，同軌列車自動保持距離。", "三種車站：地下站、地面站（兩側月台加天橋大廳）、高架島式月台站；地下透視可看到列車在城市底下行駛。", "五門車廂，每條線可選 M-Train 或 K-Train（黃頭）；上下坡時車身傾斜，夜晚車廂亮燈，有頭燈與尾燈；轉乘站可以換乘。", "車資依距離計，加上鐵路加物業，一條好的市區線約三年回本；高架與坡道可以逐格拆除。"]},
    "v5.2.0": {"title": "四通八達", "items": ["區外連線：從地圖邊緣正面駛出的道路會連往鄰區（香港地區地圖依真實相鄰地區），出口設有「往X」路牌；帶來跨區通勤、需求與遊客，沒有對外道路也沒有貨櫃碼頭的工業會略減需求。", "海底隧道：從一側海岸拖曳過海到對岸，兩岸各建一座雙管隧道口；車輛與運輸公司公車路線都能過海，每管單向靠左行駛，車輛在海底隱藏，依車流收取隧道費。", "隧道口與道路無縫銜接，車輛與牆、洞口結構、拱門的遮擋在四個方向都正確；隧道前不得迴轉。", "運輸公司公車在 1.0 倍縮放即顯示；修正地圖邊緣道路變成死路或自行繞回，以及山邊地圖邊緣的巨型方塊。"]},
    "v5.1.0": {"title": "香城開天闢地", "items": ["原創地形：「隨機生成」新增「原創地形」模式，依海港、半島、離島、谷地新市鎮、山邊或平原產生全新地圖，有山脊、水流沖刷出的山谷與曲折海岸，高度與水域依香港真實地形校準。", "舊的隨機產生器（直線河道、平頂山、泥地圓點）與沙漠、高原等地貌已移除；預設隨機地圖與地圖編輯器重新產生都改用新產生器。", "修正：小螢幕上公園選單的維多利亞公園不再超出畫面；運動場、地形與分區密度選單同樣會自動移入畫面。"]},
    "v5.0.0": {"title": "我們的香城", "items": ["全新開局畫面：選擇地圖、城市名稱、開局年份、道路套件與交通擴充都在同一頁，大預覽附 1 公里比例尺；地圖編輯器用同一個畫面選底圖。", "香港地區地圖：以地政總署 5 公尺數值地形模型製作 23 張真實地圖（維港兩岸 CBD 與 22 個地區），一格 20 公尺；在全港總覽圖點選一區，即可查看地形、最高點與簡介。", "地區特色：每區有不同的需求、稅基、交通、觀光、富裕住戶、人口密度、就業、地價與環境，部分地區限高；開局可見 1 至 5 星難度與優勢／代價。", "香港實景隨機地圖：從全港真實地形擷取海港、半島、離島、谷地新市鎮、山邊或平原，取代舊的產生器。", "地圖邊緣可以有高山，並畫出岩壁剖面；右下角新增城市小地圖，旋轉鈕移入小地圖，靜音鈕移到 8x 旁邊；新城市預設使用標線道路。"]},
    "v4.24.0": {"title": "月光光，照香城", "items": ["中秋：維園擺設花燈，有玉兔明月大燈飾、蓮花燈、兔子燈與燈籠柱；黃昏起有賞月人潮與野餐，夜深有孩子煲蠟，凌晨警員巡查。", "舞火龍：在住宅最多、最老的街區選一圈道路，晚上 8 點至 11 點火龍沿路繞行，路邊掛燈籠；中秋月一定是滿月。", "年初二煙火大會：正月初二晚上 8 點至 8 點半，全城施放新春紅金色煙火，最後 5 分鐘壓軸；天候惡劣則取消。", "年宵攤位依一格 20 公尺重新調整大小，花市有人潮；中元勝會依新籃球場美術重建；搶包山之夜的場地不再被大排檔佔用。", "效能：大型城市在夜晚、黃昏與縮放時順暢許多，太子夜晚約由 30 提升至 52 fps。"]},
    "v4.23.0": {"title": "日夜都繽紛", "items": ["香城夜繽週：議會通過法案後，活動空地每日 15:00 至凌晨 2:00 開設大排檔，有攤車、小販、排隊人潮、圓桌摺凳與燈串；遇節慶讓出場地，空地面板可逐塊停用。", "街市：新增 2×2 公共建築，收取攤位租金、帶動周邊商業與住宅品質，但豪宅不喜歡緊鄰。", "一格 20 公尺真實比例：核電廠、貨櫃碼頭、社區、學校、中銀、科學園與多個地標重新訂定佔地；舊城市逐步「都市更新」。", "節慶：中元節燒街衣、盂蘭勝會與綠光阿飄；年宵擴大為六區維園花市，加入街頭舞獅。", "天星小輪夜間與八號風球停航；新增大眾運輸營運補貼法案，長者兩元優惠補貼撥給運輸公司；修正機場議案新聞、議案翻譯與貨櫃船浪花位置。"]},
    "v4.22.0": {"title": "龍舟競渡，包你平安", "items": ["端午龍舟競渡：自動規劃海旁六線賽道，六隊有速度差異、偏航與碰撞；龍舟和浮標隨波起伏，岸邊觀眾一起加油。", "海旁搶包山之夜：活動空地設置戲棚、三座包山和花牌，12 位男女選手攀爬、採包並返回地面計分；完賽後發布附圖賽果新聞。", "公園新增 1×1 活動空地，暗紅磚地可拼接；年宵市集採連續攤位區塊與通道。", "龍舟鼓聲、加油聲、船槳聲與新比賽音樂；音樂持續至收場、不重疊播放，原有背景音樂降低至 30%。", "測試模式集中「啟動 event」，可啟動 UFO、龍舟和搶包山；正式賽事支援存讀檔，避免重複扣款或發布賽果。"]},
    "v4.21.0": { title: "瀛寰搜奇", items: ["節慶系統：節慶日曆視窗、節慶狀態與農曆日期，新城市可選擇起始年份；六四自 1990 年起低調處理。", "聖誕街頭裝飾與農曆新年市集：新增一批節慶街道道具與市集美術。", "發現 UFO：飛碟會巡遊兩至四個地區，論壇有故事、跑馬燈有快訊；按「去看」時鏡頭會跟隨飛碟並靜止觀察。"] },
    "v4.20.0": { title: "下一站", items: ["運輸模式重新設計：一鍵切換城市建設／運輸公司，工具分為公車與渡輪兩組，四個附文字的視窗取代一排無標示圖示。", "新手引導：開業清單、工具提示列、放置公車站時即可看到服務範圍與預估乘客、每個視窗都有「?」說明，路線出問題可直接按鈕處理。", "財務圖表與路線乘客趨勢線；城市趨勢圖表加入運輸公司數據。渡輪可依航線增減船隻。", "站牌乘客大增：工作地點與目的地會產生返家乘客；八號風球解除後人潮湧回站牌，不再損失整個月的營收。"] },
    "v4.19.0": { title: "皇后碼頭", items: ["渡輪運輸：興建渡輪碼頭、規劃航線，天星小輪往返靠岸載客；船費收入納入運輸公司帳目。", "海濱步道：沿海陸地逐格鋪設，右鍵切換公共碼頭；更新遊艇會模型與避風塘規劃。", "更生動的海面：船尾浪花、夜間岸邊燈光倒影，以及華南海域天氣報告。", "改善大城市縮放與畫面物件排序效能；修正放置失敗時改變地形、內陸沙地出現海水邊緣，以及 Electron 啟動漏檔問題。"] },
    "v4.18.0": { title: "黃金海岸", items: [
      "避風塘旅遊：運作中的避風塘每月帶來遊客，海鮮酒家、遊艇、海鮮舫與酒店另外加計；「無處不旅遊」期間避風塘遊客多出數倍，議案費用改為依旅遊收入計算，不會再虧本。",
      "遊艇：在避風塘面板選擇用途——漁業優先、漁業與遊艇、遊艇優先、遊艇專用（100%）；遊艇白天出海、傍晚回港，每月繳泊位費；新增飛橋遊艇、快艇、豪華快艇與帆船 4 款新遊艇。",
      "新海事處建築：遊艇會（避風塘岸邊，景觀大幅提升、較易成為富豪地段、多兩成泊位給遊艇）、珍寶海鮮舫（停泊在避風塘內，綠／紅預覽框、右鍵旋轉 90 度、可以拆除）與黃金海岸酒店（4×4，須建在遊艇會 8 格內）。",
      "住家艇的居民計入人口；避風塘造價與維修費依公共工程重新定價，漁業稅以工業職位的九成計算。",
      "修正：「用途」選單一打開就收起、解除颱風訊號後所有避風塘都停工、拆除工具使海面變陸地、海洋公園摩天輪白底、貨櫃碼頭白色變透明。",
    ] },
    "v4.17.2": { title: "漁民樂", items: [
      "漁業入帳：漁船船員、舢舨與魚市場職位計入就業；每月依上月實際漁獲收取漁業稅（依市稅率）與魚市場佣金，預算多了兩行；船隊上限依泊位、人手與魚市場處理量，沒有魚市場只容 4 艘船。",
      "自動擴建：船多了會自動加建卸魚平台、水上加油站與水上工場（可在面板關閉改為批准），加油站使漁獲多一成，工場使風災維修快一倍、省三成。",
      "卸貨區換成柏油停車場新圖，車道永遠對著道路；貨車停入 6 個車位上下貨，魚貨堆在黃色斜線上下貨區；魚市場與海鮮酒家部分鏡像圖換成招牌字正常的版本。",
      "浮橋與登岸浮台隨浪起伏；漁船、浮橋與浮筒的起伏隨風速加大，十號風球約為平時六倍。",
      "路名牌依路政署方式擺放：路口街角、死巷盡頭與長路段中間；修正部分路名牌站在路口斑馬線上的問題。",
    ] },
    "v4.17.1": { title: "漁民樂", items: [
      "聖誕燈飾：12 月整晚，15 款商業大樓外牆換上聖誕燈飾（聖誕老人雪橇、雪花、聖誕樹等），每棟一至三幅，依外牆透視貼合；其他月份不變。",
      "包含 4.17.0 的避風塘、漁船、海事處建築與颱風等全部內容；相容舊存檔。",
    ] },
    "v4.17.0": { title: "漁民樂", items: [
      "新增避風塘（海事處選單）：拉出一片水域作為船塘，外圍自動規劃防波堤與出入口，檢查 11 項條件、估算泊位與造價；按下「確定興建」即時建成，附浮橋、登岸浮台、浮筒、燈塔堤頭與海濱步道，小城市也負擔得起。",
      "漁船依香港漁民作息：傍晚出海、凌晨 3 至 5 點靠岸卸魚，5 至 8 月休漁期拖網船留港；夜晚亮起閃爍的漁火、隨海浪起伏，只沿航道行駛，不會穿過其他船隻或浮橋。舢舨停在浮台兩側，載漁民上船並協助卸貨。",
      "海事處新建築：魚類批發市場、海鮮酒家（各兩款）與卸貨區，須建在避風塘的碎石地上、旁邊有道路；04:00 開市後魚貨車排隊上貨，卸貨區堆滿一箱箱魚貨；市場與酒家正面朝海，白天休市會熄燈。",
      "颱風：一號風球時遠處漁船不出海、三號風球或黑雨全部回港、八號風球全部留在塘內，依防護程度計算損毀與維修費；外來船隻會入塘避風，泊位不足時須拒絕。",
      "飛機降落後沿滑行道轉入登機門，再沿滑行道駛出跑道，不再斜穿機場；相容舊存檔。",
    ] },
    "v4.16.2": { title: "東風夜放花千樹", items: [
      "整理遊戲程式結構：原本一萬兩千多行的主程式拆出十九個依主題分類的檔案（樹木、橋樑、地形、天氣、日夜光影、音效等），之後修改與加入新功能都更容易；玩法與畫面完全不變。",
      "修正：很早期存檔格式中的橋樑紀錄現在能正確讀取，不會在讀檔時消失。",
      "實測啟動時間與大城市流暢度和上一版相同；相容舊存檔。",
    ] },
    "v4.16.1": { title: "東風夜放花千樹", items: [
      "離城市越遠，夜晚越暗：建築與道路附近維持原本的夜色，荒野與遠海逐漸暗到只剩兩成多的光線，過渡平滑；可在「檢視」選單開關。",
      "夜晚的雲不再發白：雲層隨夜色變暗並帶些灰藍，城市不會被蓋得白茫茫。",
      "只多一層貼圖，幾乎不影響流暢度；相容舊存檔。",
    ] },
    "v4.16.0": { title: "東風夜放花千樹", items: [
      "夜景路燈改為燈頭亮點加地面光池，照亮下方的地磚與草地；核電廠、機場等的警示燈改為像汽車尾燈的小光點。",
      "夜晚地面與道路更暗，建築窗光與路燈更突出；大雨、黑雨與颱風的雲霧和陰暗層調薄，城市依然清楚可見。",
      "每個路口為每條街設置一塊黑白雙語路名牌（雙線大路使用雙柱長牌）；新增消防栓、電話亭、報攤與工業區車阻柱，數量參考香港真實數據。",
      "許多建築模型依地基角點重新對位，不再溢出到路邊；雙線車道依方向微調。",
      "大城市更流暢：每幀只重新排序有移動的物件、夜色只為畫面中可見的物件上色、小型道具合併為一張貼圖；相容舊存檔。",
    ] },
    "v4.15.0": { title: "路上觀察研討會", items: [
      "兩條並排的同向道路會自動變成單向雙線（靠左行駛），車輛分兩條線行駛，公車走靠人行道那條。",
      "道路標線：公車站路面有「巴士站 BUS STOP」字樣、長直路每隔 4 格有斑馬線、黃網格路口前有停止線與箭頭（單線與雙線各有畫法）；道路貼圖提升到 512×256，放大也看得清楚。",
      "雙線路口紅綠燈重新整理：整個路口共用同一個燈號循環，燈桿只設在駛入那側的人行道，車輛進入黃網格後不會再被攔停。",
      "路口前與斑馬線前後設有人行道方柱欄杆；街邊依建築密度、住宅區與交通量出現垃圾桶、電箱、號誌控制箱、郵筒與停車收費錶，比例參考香港真實數據。",
      "車輛在車道內的位置重新校正；相容舊存檔。",
    ] },
    "v4.14.1": { title: "香城討論區", items: [
      "修正下雨後雨量卡在 1 mm，導致冰淇淋車放晴後仍無法出現的問題。",
      "冰淇淋車的出車冷卻時間改為跟隨遊戲時鐘與速度，縮短天氣合適時的等待時間。",
      "相容舊存檔；雨量會在遊戲天氣更新時自動回落。",
    ] },
    "v4.14.0": { title: "香城討論區", items: [
      "官網「官方新聞」頁變成真正的香城討論區：4 個分類 tab（城市發展／城中熱話／交通台／吹水台）與遊戲中一致，官方新聞與街坊自己開的貼文一起出現（官方新聞有「官方」標籤），新增開新貼文表單——不再只能留言，大家可以直接開新話題。",
      "貼文與新聞現在可以獲得 emoji 回應：👍讚／😂笑／😡怒／↗分享／新增🤡小丑，經版主核准後會同步到遊戲的討論區顯示。這些反應使用較寬鬆的獨立額度，不會與文字留言搶用同一個嚴格的每分鐘限額。",
      "宣傳2-零速傳播右側的街坊廣告牌，由清單式改為面板底部的跑馬燈，視覺對齊遊戲中跑馬燈的風格。",
      "首頁下載次數改為只顯示一個總數，不再依版本、封包類型細分。",
    ] },
    "v4.13.1": { title: "香城大小事 有你參與", items: [
      "官方新聞現在會連照片與全文一起出現在【香城討論區】，不再是每則留言各自變成一則獨立貼文；留言會變成該篇新聞下方的回覆，與真正的新聞＋留言關係一致。",
      "修正官方新聞留言／討論區貼文同步進遊戲後日期打錯：先前使用現實世界的日期（例如 2026 年），但每座城市有自己獨立的模擬年曆（可能已經到 3000 多年），現在改用城市自己的模擬年月，不會再因為日期太「舊」而被排到討論區最底、看不到。",
    ] },
    "v4.13.0": { title: "香城大小事 有你參與", items: [
      "官方新聞：官網新增【香城官方新聞】，可以貼新聞相片與內文，大家隨時留言。留言經版主核准後，會變成遊戲中【香城討論區】的貼文。",
      "宣傳2-零速傳播（前稱香城廣告街）：大家可以在官網申請一則 120 字以內的廣告，經版主核准後，就會加入遊戲的新聞跑馬燈，與原有的宣傳詞一起輪流播放。",
      "版主審核：所有經官網送出的內容（討論區貼文、回覆、新聞留言、廣告）現在都要版主在 docs/moderate.html 登入核准，才能進入遊戲，避免遊戲被低俗或攻擊性言論污染。",
      "官網所有暱稱欄位新增「隨機」按鈕，按一下就用遊戲 NPC 同款的命名方式幫你選個名字。",
      "以上內容全部經網路取得，連不上或取不到就會靜默降級，遊戲照常使用原本資料，不會卡住或出錯。",
    ] },
    "v4.12.0": { title: "各就各位", items: [
      "行車天橋護欄：每條橋面、每段坡道兩側現在都有護欄，隨路面坡度起伏，兩端接口對得正；深度排序確保站在橋上的燈桿與駛過的車輛，一定夾在遠、近兩側護欄之間，不會出現前後順序錯亂。",
      "修正樹木與雜物「站錯格」：先前每棵樹、每件雜物其實畫在自己格子斜前方那一格——要拆得先點選斜後方那格；前後遮擋順序又依這個錯位計算，於是前一格的建築反而遮住了畫面上站在它前方的樹。現在樹木與雜物站回自己格子中心，與建築、燈桿、車輛一樣依地圖前後排序，四個地圖方向都已驗證。",
      "種樹按鈕先前套用「野生森林」的規則，不准在貼路或已劃區的地種樹——建成區內幾乎無處可種，也沒有任何提示。現在人工種植可以在路邊與空置的劃區地種植（蓋房子會自動清除該樹），種不了的位置加上綠／紅格指引，以及說明原因的提示。",
      "上坡道路貼圖重新繪製：舊圖每上一格升高約 15px，與地形實際的 13px 不吻合，導致爬坡道路每格接縫都有段差與錯位的路肩，甚至突出的擋土牆尾端。四款坡道貼圖已對齊地形重畫。",
      "號誌燈與路燈的燈桿在縮小檢視時不再出現鋸齒（改用 2 的冪次畫布烘焙，讓 Phaser 產生 mipmap），並重新校準大小；夜晚開場畫面的「載入遊戲素材中」進度條不再週期性閃爍；官網「左駕」用詞更正為「右駕」；旋轉地圖方向後海面不再殘留雜物。",
    ] },
    "v4.11.0": { title: "明明綠燈 轉眼變為紅燈", items: [
      "路口號誌：每個 T 字與十字路口自動在前一格、駕駛人左側（香港右駕、靠左行駛）設置燈桿，面向來車。燈序依香港：紅 → 紅黃 → 綠 → 黃 → 紅，十字兩相位各綠 8 秒、T 字幹道 10 秒支路 5 秒，行人小綠人在對向綠燈時亮起、最後 3 秒閃爍。車輛在路口前約 8 公尺停紅燈排隊（巴士停得更後），黃燈太近就直接通過；路線巴士與冰淇淋車同樣遵守號誌。夜晚亮起的燈面有光暈，隨「建築燈光」開關。",
      "路燈：依路政署街燈慣例——直路 30 公尺交錯排列（兩側輪流）、彎道外側一支、橋面與坡道都有，路口交給號誌桿。夜晚換上烘焙的高壓鈉燈貼圖（橙色燈面、光錐與路面光池），日出熄燈，隨「建築燈光」開關一起關閉；全部由路網自動推導，不佔存檔。",
      "Mac 幀率提升三倍：Phaser 每個 render batch 以 gl.bufferSubData 寫入同一個 vertex buffer，在 macOS 的 ANGLE→Metal 上每次都得等 GPU 讀完上一次；改為重新配置上傳後，旺角由 13 fps 提升到 45 fps（zoom 2 時 56）。另外每 7.5 天一次的模擬 pulse 由一次 270 毫秒改為分數幀逐步執行、巴士公司每小時對每站掃描全城建築（每幾秒卡 0.5 秒）改用網格快取、夜景貼圖每 0.1 秒全城重算改為記住每棟下次變化的時間。",
      "修正：夜晚的樹木變成詭異的紅色（夜間物件色調計算超出目標色）；release 版公車站只有一半大、視窗改變大小後燈桿偏移；建築燈光預設永遠使用烘焙貼圖，Phaser 即時光源只保留在測試模式；release pipeline 讓所有半透明像素變白變亮（AA 邊緣淺色 fringe、橙色路燈光池變黃）——每個 raw buffer 宣告 straight alpha 後全部重新編碼。",
    ] },
    "v4.10.1": { title: "先敬羅衣", items: [
      "修正畫面「一閃一閃」：飄過城市的雲比整個視窗還大，但一出生就是最終透明度、消失時一幀就不見，陣雨天每 0.7 秒就有一團大雲直接彈出來。現在每片雲在生命期頭尾各約 18%（六至八秒）慢慢淡入淡出。",
      "安裝檔不再夾帶官網留言板的後端原始碼；並以 release 安裝檔實測確認開場展示城市隨 app 一起發佈、不會出現在載入清單、也無法被覆寫。",
    ] },
    "v4.10.0": { title: "先敬羅衣", items: [
      "開場畫面換上一座真正的香城：主選單後面即時渲染太子——海港、貨櫃碼頭、路上行駛的車，日夜燈光跟隨你的本地時間，天氣跟隨香港天文台即時觀測（離線則用遊戲自己的天氣），鏡頭緩緩漂移。只渲染不模擬：日曆凍結、不會自動存檔、不會有新聞或通知，也不會碰你任何存檔。機器吃力時會自動先關建築燈、再固定鏡頭、最後退回靜態夜景；設定選單可以整個關閉。載入前的靜態封面也換成最新的夜景天際線。",
      "修正開新城市時殘留上一座城市的公車站、車輛與天氣：以前只重設資料沒有清 sprite，從展示城市或返回主選單後開新城市會看到滿地公車站。載入沒有連結手動存檔槽的 autosave 時，如果剛好有一個同名手動存檔，會自動認領它，返回主選單不會再多出一個重複城市。",
      "夜景燈光每幀成本減半：release 版所有建築本來就用烘焙貼圖，但每幀仍逐棟重新判斷；現在記住結論直接跳過（旺角 34 萬人口夜晚 30 fps，與日間相同）。開發模式也預設使用與 release 相同的烘焙貼圖。",
      "官網：新增免登入的「香城連儂牆」留言板（Cloudflare 後端，每分鐘一則、每小時五則），玩家手冊併入遊戲指南並加入 17 張遊戲截圖，首頁背景換成最新夜景。",
    ] },
    "v4.9.0": { title: "香城夜色", items: [
      "黃昏開燈過渡：每個模型多一套「半亮」貼圖（共 532 張夜景貼圖）。日落後換圖一刻全城只有路燈，然後每棟樓在自己的時間 路燈→半亮→全亮，最遲兩個多小時全部到位；23:00 熄燈也改為逐級下降。深夜真正變暗：由 23:00 開始加深，00:30～04:30 最暗，05:30 前回復。",
      "時鐘不再跟幀率走：之前用 Phaser 平滑幀時間，視窗不在 focus 或讀檔後幀率未回復時時鐘會慢行再「自行加速」；現在用真實幀時間，任何幀率都是準確 1×，讀檔重設速度時 topbar 按鈕也會同步。夜晚讀檔會先預載夜景貼圖、立即亮燈；夜晚新建或重建的樓下一個 tick 立即套用夜景。冰淇淋車 23:00～06:00 收工。",
      "全新 19 張遊戲截圖與四語說明，GitHub README 與本網站的遊戲介紹按現行版本重寫。",
    ] },
    "v4.8.0": { title: "日月如梭", items: [
      "一個顯示日就是一個日曆月：之前天空與日曆各自運行，一個顯示日經過 108～180 個日曆日，法案未到黃昏就到期、一輛公車日出到中午已經跑完一個月。現在日曆由日夜時鐘推算，月份使用真實長度（2 月 28／29 日、格里曆閏年），一年剛好 96 分鐘真實時間。議會法案改為按「幾個月收入」定價（N 值減半、月收入下限 $2,000），公車班次、保養、故障、乘客累積全部改用顯示時間；幻彩詠香城每三個月在當月晚上 8 時舉行一場 30 分鐘，八號或以上風球取消。",
      "每棟樓有自己的夜晚：每個模型多烘焙一套「只有路燈」貼圖（133 個模型、399 張）。入夜住宅七成、商業五成、工業三成開高峰燈，其餘直接深夜燈，地標全開；23:00～01:00 高峰樓逐棟轉深夜燈；01:00～03:00 一半的樓逐棟熄到只剩路燈，05:30～06:00 早起的人陸續開燈。醫院、警局、消防局、救護站整夜全開。",
    ] },
    "v4.7.0": { title: "風雨有時", items: [
      "天氣依日夜循環運行：之前一個顯示日經過 108～180 個日曆日，天氣每 1～2 個日曆日就換，日出到日落之間變化 60～180 次。現在每種天氣持續 5～11 個顯示小時、四成機率延續，一日變化兩三次；暫停時天氣凍結，速度與日夜同步。",
      "颱風有始有終：季內每 4～6 個顯示日一個，持續 18～36 個顯示小時，訊號 1→3→8→9→10→8→3→1 逐級升降，不會在 8 號 9 號之間抖動。暴雨警告即時升級、雨明顯減弱才降級，不會一小時內紅黃紅黑地跳。",
      "所有固定建築入夜亮燈：新增 58 個校正模型（政府設施、地標、發電廠、貨櫃碼頭、巴士車廠、公園、工業 3x3），已烘焙夜景模型由 70 個增加到 133 個。修正了固定建築先前從未使用烘焙貼圖的問題；機場、核電廠、碼頭的閃燈以輕量物件保留。",
    ] },
    "v4.6.3": { title: "萬家燈火", items: [
      "修正重建過的地皮會取錯夜景貼圖（重要，建議 v4.6.0～v4.6.2 使用者更新）：夜景貼圖與燈光校正都靠 sprite 記住的模型檔名查找，但這個名稱只在建築第一次興建時寫入；地皮重建換了模型之後沒有更新，入夜就取到另一棟樓的貼圖。同一個資料夾的貼圖尺寸不一定相同，因此會畫大一倍或小一半，地皮剩下的位置露出草地；路燈與窗戶也會擺到另一棟樓的位置。現已改為以存檔記錄為準，重建時同步更新。",
      "夜燈顏色依建築類別而定：住宅暖黃、辦公室冷白、工業琥珀、服務設施淡藍，不再一律暖黃。路燈維持暖鈉黃。",
      "新增 18 個已校正夜景模型（商業 3x3 補齊、4x4 四個、5x5、首個工業 1x1）。已烘焙的夜景模型由 54 個增加到 70 個，共 140 張貼圖。",
    ] },
    "v4.6.2": { title: "萬家燈火", items: [
      "新增 14 個已校正夜景模型：住宅 4x4 兩款、住宅 5x5 三款、商業 1x1 五款、商業 2x2 四款。已烘焙的夜景模型由 40 個增加到 54 個，每個兩張（普通夜晚／深夜），共 108 張貼圖。",
      "商業模型的燈色依校正時選擇的類別而定——辦公室冷白、工業暖黃、服務設施淡藍，並非一刀切。路燈同樣只烘焙光暈完全落在模型範圍內的那些。",
      "未校正的模型維持原本的即時光暈路徑，行為不變；現有城市存檔完全相容。",
    ] },
    "v4.6.1": { title: "萬家燈火", items: [
      "修正建築模型錯位（重要，建議所有 v4.6.0 使用者更新）：夜景貼圖被誤當成建築模型列出，令每個模型重複三次。模型編號是按目錄順序編排，而存檔裡每棟建築就是靠這個編號找回自己的圖——house2x2 由 17 個模型變成 51 個、第一格更變成夜景貼圖，導致現有城市的建築悄悄換掉模型。現已在伺服器與用戶端兩邊過濾掉衍生的夜景貼圖，並加入回歸測試。更新後建築會恢復正確模型。",
    ] },
    "v4.6.0": { title: "萬家燈火", items: [
      "夜景貼圖：40 個已校正的建築模型各烘焙兩張夜景貼圖（一般夜晚／深夜），入夜自動換圖。亮起的是原圖本身那些窗——用校正格當遮罩去照亮真實窗戶，而非在上面畫方格，所以窗框、陽台、玻璃質感全部保留，窗邊還有柔和暖色光暈。",
      "兩層夜色：深夜的樓宇立面更暗、亮燈窗戶疏落許多，整座城市會隨著夜深靜下來。夜色本身也由一層拆成地面層（只覆蓋地形與道路）與大氣層（薄薄一層覆蓋全部），讓亮窗不會被夜幕壓成灰色。整體夜晚暗度 0.45。",
      "效能：同一個密集夜景 render 由 165 毫秒降到 12 毫秒。路燈烘焙進貼圖，但只烘焙光暈完全落在模型範圍內的那些。未校正的模型維持原本的即時光暈，並加入以鏡頭距離排序的 LOD。燈光校正資料改用檔名當 key，不會再因為新增／刪除模型檔而錯位。",
    ] },
    "v4.5.0": { title: "輕舟已過", items: [
      "建築貼圖最佳化：一般建築模型由 1024² 縮到 512²，機場、大會堂、貨櫃碼頭等大型地標保留 1024²。GPU 貼圖記憶體約減 62%（約 680 MB → 260 MB），城市存檔載入由約 3.5 秒縮到約 1.7 秒，正常縮放下畫質看不出差異。原始 PNG 母檔保留。",
      "夜間建築燈光開關：View 選單新增「夜間建築燈光（亮燈窗戶／街燈）」，獨立於「動態光影」。關閉後立即清除現有光暈、之後每幀零成本，適合較弱的機器或人口數十萬的巨型城市。設定會記住，繁中／英／日介面齊備。",
      "資產管線：發佈資產上限預設由 1024 改為 512，加入依資料夾的地標例外；發佈驗證器改為逐項記錄解析度。現有存檔完全相容，無需遷移。",
    ] },
    "v4.4.0": { title: "華燈初上", items: [
      "遊戲時鐘日夜循環：天空顏色與方向性太陽光影現在跟隨遊戲時間（顯示 8x 速度下約一分鐘一日），並依香港天文台 2026 年逐日日出、日落與曙暮光資料變換；天亮、黃昏、入夜、深夜各有其色。可在 View 選單開關「動態光影」。",
      "夜幕、星空、月亮：入夜後出現紫藍色夜幕；晴天才看得到星空；月亮會依月相變化，在天空由東移到西。",
      "時段交通：環境車流隨一日時段起伏——上下班尖峰時段車最多，深夜街上最冷清。",
      "夜間車燈：19 款車全部有兩頭燈兩尾燈，天黑或下大雨時漸漸亮起，依每張四方向圖逐一校正的位置，轉彎不再飄移。",
      "公車車廂燈：雙層公車上下層各有一條車廂燈管，夜間透過車窗透出暖白光。",
      "效能：車燈只在夜間／暴雨時才計算，白天零成本；每格明暗強度每幀只計一次。",
    ] },
    "v4.3.1": { title: "漁火閃閃", items: [
      "修正公車 DLC 完全無法開局的經濟問題：公車公司啟動資金由 $600 提高至 $6,000，現在足以支付一座 $4,000 車廠、建立路線，再購買兩輛標準雙層公車，並留有 $1,440 營運資金。",
      "舊版已成立公車公司的存檔會在載入時一次性自動補發 $5,400 差額，重新開啟遊戲、重複載入或開關 DLC 都不會重複入帳。",
    ] },
    "v4.3.0": { title: "漁火閃閃", items: [
      "海面流動效果：開放水域（大海／湖泊）的水面現在會有動態波浪紋理，隨風速（颱風信號做為下限）分五級變化——風平浪靜時輕輕晃動，8號颱風以上會變得波濤洶湧、紋理明顯加大加快，可在 View 選單獨立開關「海面流動效果」。",
      "夕陽波光粼粼：晴天、太陽循環接近日落的那段時間，水面會浮現白熱金邊的閃光點，當中幾顆特別亮的「主角」閃光還帶十字光芒，彷彿陽光在水面反射般閃閃發光。",
      "下雨漣漪：下雨時開放水域會不時泛起橢圓形（依地圖 2:1 等角比例）的漣漪圈，密度隨雨勢一起遞增——小雨稀疏，黑雨／8號颱風會密到整片水面都是漣漪。",
      "新增香港18區自動命名系統：巴士站沒有自訂名稱就會自動依所屬地區命名（還會選方向／碼頭等字尾），也可以隨時手動重新命名；小地圖「住宅」總覽現在也會標示實際地區名。",
      "修正運輸車廠一直只有第一個接上路的才算「啟用」的 bug，以及一個地形編輯 bug：把水陸交界泥地的鄰居畫成水之後，那堆廢棄車／貨櫃堆會留在水面上不會消失，現在會一併清除。",
    ] },
    "v4.2.0": { title: "霧鎖香城", items: [
      "新增動態光影：晴天會出現方向性太陽光影，隨一個獨立於遊戲曆的真實時間循環，緩緩由東面金黃色移到頭頂中性光，再到西面橙紅色夕陽，可在 View 選單隨時開關。",
      "全天氣雲層系統：由以前只有陰天才有雲，改成所有天氣都會飄雲，密度和顏色隨天氣分五級——晴天最少最淡、陰天中等、下雨轉厚、黑色暴雨／8號颱風以上就會變成深灰色烏雲；雲層會自己飄動，zoom 入超過1.2倍會逐漸散去，彷彿穿過雲層般清晰，zoom 出後又會重現。",
      "交通效能和顯示範圍優化：重寫傳輸／交通／船隻視覺的每幀掃描邏輯，大幅減少計算量；環境車輛現在 zoom 1x 就會開始出現（舊版需要 1.4x）；修正高倍數 zoom（2x 以上）環境車輛會完全消失的 bug。",
      "速度鈕重新編號：舊有 0.15x／0.5x／1x／2x 四檔改為 1x／2x／4x／8x 顯示，數字更加直覺；新建／載入城市預設維持原有節奏（即舊的 0.15x 檔）。",
      "清理約 53MB 從未實際使用的美術素材（重複貼圖、舊地形殘留圖等），降低安裝檔大小。",
    ] },
    "v4.1.0": { title: "青山綠水", items: [
      "新增荒地廢棄物場景：大片平坦草地會長出一塊塊碎石地（dirt），碎石地上有一成機率出現廢棄車輛或貨櫃堆，尺寸依遊戲內真實車輛模型校準，隨機偏移擺放；碎石地只會出現廢棄物，不會再長樹。",
      "廢棄物行為和樹木一樣會自我修復：地上蓋了建築、劃了地帶或鋪了馬路，廢棄物會在下一次模擬循環自動消失；推土機鈕可以即時清除廢棄物，同時保留地下的碎石地。",
      "整套地形貼圖換成新一套「自然系」風格（草地、沙灘、河道、山坡、馬路等），並修正山坡貼圖和路面高度不合的階梯狀問題。",
      "公車站恢復進站減速/離站加速動畫、改為允許單邊擺放並支援沿途順道載客、收到車資會有 TTD 式浮動 \"+$\" 提示；車輛追蹤視窗重新設計成側邊圖示分頁。",
      "修正公車和背景車流互相重疊的視覺問題；優化城市污染和財政預算計算效能，大城市長期運行更流暢。",
    ] },
    "v4.0.0": { title: "香城公車公司", items: [
      "全新「運輸營運」模式：點左上角「建設指引 CITY GUIDE」的 header，即可在城市建設和經營公車公司之間切換——同一張地圖、同一個時鐘，但工具和介面會換成路線、車隊、需求、車廠、財務、公司六個獨立可拖曳視窗，由頂部工具列逐一開關。",
      "公車公司有自己一套獨立資金（開業獲發 $600 啟動資金），和市政府庫房完全分開；公車要在車廠逐輛購買（兩種車型 $210～$280），有 12 個車位上限，行駛久了要定期回廠保養，連續三個月虧損會自動暫停所有路線。",
      "公車改用真實逐輛模擬：每輛車依實際路線行駛、上下客、賺取車資即時入帳，不再是舊有的公式估算；公車站會即時顯示候車人數，點任何一輛行駛中的公車就會開啟一個獨立追蹤視窗，即時鏡頭跟著這輛車。",
      "路線經營表現會為附近地區帶來四項實際效果：紓緩交通壅塞、提升商業區地價、增加工業區勞動力需求、提升 H 級或以下住宅的快樂指數（頂級豪宅 UH 不受惠）。",
      "修正城市資金列「更多資訊」展開後點不回去的問題（該按鈕展開後位置會移動，導致第二次點擊落空）；縮放控制移到城市畫面右上方，不再和旋轉／靜音鈕擠在一起；增加背景車流的隨機車輛數量，讓大城市看起來更加繁忙。",
    ] },
    "v3.14.0": { title: "時空重置", items: [
      "全新時間系統：日曆由以前「約7.5天一個模擬週期」改成一天一天這樣走，速度檔位改為 暫停／0.15x／0.5x／1x／2x（原本只有1x/2x/4x/暫停），新開/載入城市預設1x。1x保持和以前一樣的節奏（一個月約20秒、一年約4分鐘），重型城市模擬（經濟、人口增長、股市等）維持每個月4次不變，只有天氣（和颱風）改為每天更新，讓風球這類短時間事件看起來不再一下就過。",
      "慢速不再拖慢車輛：以前選0.15x/0.5x連馬路上的車、船、飛機都會跟著慢到像定格，現在車速固定不會跌破正常1x（只有2x才會加快），慢速只影響時間流逝快慢，不影響交通畫面觀感。",
      "新增巴士站路邊裝飾：直路兩邊都可以擺放巴士站牌連遮雨棚（$20），四個方向自動貼到正確那邊路肩。",
      "修正巴士站遮擋順序：其中兩個方向進站一刻會被巴士站遮雨棚蓋住半台車、往前一點才恢復正常的問題，現在四個方向都按路面規則穩定顯示——靠近行車線那邊巴士站固定在前，另一邊就車在前。",
    ] },
    "v3.13.0": { title: "官員專訪", items: [
      "新增十位官員議員的「人物專訪」金句：行政長官、財政司司長、警署署長、天文台台長、康樂及文化事務署署長，以及自由市場派、民主派、商界、宗教界、旅遊界議員，各有一句專屬性格quote，三語言（中／英／日）齊全。",
      "「Profile feature」鈕改成即時彈出效果：按下去個人資料卡裡「核心理念」的quote box會立刻換成這句人物專訪金句（換色highlight），6秒後自動變回原本那句。",
      "修復了「人物專訪」鈕一直沒反應的Bug：原來按下去只是把句子塞進一個整個遊戲都沒讀取的內部陣列，沒開AI新聞就什麼都不會顯示，難怪一直好像壞掉了一樣。",
    ] },
    "v3.12.0": { title: "宣傳2", items: [
      "新增「住宅財富分區」制度：全地圖劃成 16×16 網格，按附近已建成住宅的平均地價分類做平民區／中產區／富人區／富豪區域四級，每級有固定的 L/M/H/UH 出現機率（富豪區域 UH 70%／H 30%，平民區 M 40%／L 60% 等），完全取代舊有的逐格質素分帶和UH「只限低密度」規則。",
      "富豪區域加入額外門檻：除了地價要達標，附近還要有大型旗艦公園（維多利亞公園級別）、海邊，或者地標建築（廟宇、教堂、博物館、體育館等）才會解鎖；反過來，附近有工業區、發電廠、貨櫃碼頭或者機場的地方，就算地價再高都會封頂在中產區，不會出現富人區和富豪區域。",
      "新增建築「密度款式」（LD/MD/HD 低/中/高層樓身），和財富分區獨立疊加：低密度住宅區主要出現LD／MD款、高密度區主要出現MD／HD款，HD款式在低密度區保證不會出現。",
      "修正Electron桌面版裡「幫建築物改名」沒反應的Bug：`window.prompt()` 在Electron裡根本沒有實作，按下去什麼都不會彈出來；改用APP自家的彈窗（和「另存新城市」用的一樣），連帶修好「生成新地形」和「儲存地形預設」裡同一個問題。",
      "新聞跑馬燈加入10款懷舊香城式廣告（時倉迷你昌、得城女傭、Why Me Me等），和城市新聞穿插出現，每3則就有1則是廣告。",
    ] },
    "v3.11.0": { title: "大時代", items: [
      "新增「金融管理局」政府股票交易：證券交易所建成、國庫儲備超過1000萬後解鎖，可直接動用國庫資金在交易所買賣任何上市股票，交易會影響即市股價（買進推升、賣出壓低），收取0.25%手續費，單一股票持股上限15%，無法囊括全城股市。",
      "股市牛熊循環重新調整：熊市由過去偶爾出現的短暫插曲，變成與牛市、橫盤市況三足鼎立的真實週期；上市公司基本面會隨市況起伏，長期而言恆指與每檔股票的合理價值都設有上下限，不會隨遊戲時間拉長變成天文數字。",
      "政府入市護盤、大量買進、獲利或虧損都會登上報紙頭條，新增兩張新聞插圖（股市大好／官員虧損）搭配報導。",
      "重新盤點全城住宅和商業建築的出現機率：修復了UH豪宅的2x2「別墅」款式在低密度住宅區永遠不會出現的漏洞（現在會和3x3「大宅」款式一起有機會出現）、大幅提高 4x4／5x5 住宅和商業大樓的出現率，並將幾款過高過大的2x2 H級洋樓調低出現機率，避免成為街景的絕對主流。",
      "新增「低密度社區活化」：若整個 3x3 街區的透天厝全部達到UH豪宅的嚴格門檻（地價、景觀、環境、健康、經濟指數皆達標），有機會一次重建成一座UH豪宅大宅。",
    ] },
    "v3.10.0": { title: "廟街煲仔飯", items: [
      "大城市模擬效能優化：重整成熟城市的住宅/商業/工業模擬熱路徑，autosave 改為背景執行，減少大城市長期遊玩的卡頓。",
      "補齊 300 個一直缺少的日文翻譯：立法會系統（十位官員議員的人物設定、政策立場、台詞）、報紙「號外」彈出視窗、證券交易所視窗、颱風信號和天氣狀態列等，之前這些在日文版一直悄悄回退顯示英文，現在加上自動測試防止未來再有遺漏。",
      "修正 `?performance=1` 效能測試模式會自動彈出面板的問題：現在背景會繼續收集數據，但面板要手動點擊才會顯示。",
      "官網加入四種語言支援（中文香港／中文台灣／英文／日文）和全新遊戲指南頁，詳細說明分區密度、經濟稅收、立法會、天氣颱風、特殊建築解鎖和交通系統。",
      "官網截圖全面更新：加入機場運作、街道車流、香城討論區、立法會議案審議、城市改名、以及廟街風格傳統攤販建築群夜景等新截圖。",
    ] },
    "v3.9.0": { title: "好岸居", items: [
      "重新設計住宅和商業建築的出現機率，向香港真實的房屋政策看齊：公共/大眾住宅（L）在中高密度區成為大多數，私人住宅（M）為次要，豪宅／甲級寫字樓（H）變回真正的少數。",
      "新增「低密度規劃永久鎖定」：一塊地一旦劃為低密度住宅，就永遠不能再改為中／高密度，就算拆除重建也一樣，保持低密度區的透天厝／別墅風格。",
      "修正低密度 3x3 莊園後門，加入「大地塊優先掃描」讓 5x5 住宅大廈不會再被周圍小屋搶光空地。",
      "商業區加入兩款全新市集場景模型（傳統市場風格）和一款複合式商場大廈模型，並同步調整商業機率分佈。",
    ] },
    "v3.8.1": { title: "衝上雲霄 穩定性更新", items: [
      "重新校正貨櫃船四個泊位位置（ll/lr/ul/ur）：上一版飛機曲線航線的改動意外一併帶入了一次校準漂移，讓泊位偏離了 v3.7.2 已驗證的位置。",
      "修復「自動更換老化發電廠」設定沒有套用到核能發電廠：發電廠更換成本和顯示名稱查詢一直只有燃煤和太陽能兩種，導致核能電廠壽命到了只會荒廢，不會自動更換。",
    ] },
    "v3.8.0": { title: "衝上雲霄", items: [
      "加入完整機場客機活動：兩間航空公司四方向飛機會沿曲線航線進場、降落、滑行至停機位、離開閘口再起飛，並配上升降音效。",
      "每座機場設六個校準閘口，平均同時有三至四架客機；跑道一次只容許一架飛機使用，旋轉地圖後航線仍然準確貼合機場。",
      "八號風球或以上時暫停新航班和客機離開閘口，已停靠飛機會留在機場；已經升降中的航班會安全完成目前航段。",
      "八號風球或以上時公車和小巴立即停駛並從路面消失，計程車、私家車、貨車和客貨車則繼續行駛。",
      "重新校準貨櫃船泊位，並把飛機／船舶航線改為隨遊戲發佈的固定 metadata；下載網站也換上新圖示。",
    ] },
    "v3.7.2": { title: "貨櫃碼頭！穩定性更新", items: [
      "修復大城市長時間遊玩容易卡頓的問題：住宅的樹木和景觀分數改為每個遊戲月才重新計算一次並共用結果，不再每個 tick 都重新掃描全地圖。",
      "加入畫面當機／無回應自動復原：桌面版一旦偵測到遊戲畫面當機或卡住超過幾秒，會彈出視窗提供重新載入，不用再強制退出。",
      "電力短缺改為透過住宅／商業／工業需求影響城市發展，不再直接觸發地皮衰落或扣減快樂指數。",
      "隱藏效能測試面板加入關閉鈕，不用再重複連按五下才關得到。",
    ] },
    "v3.7.0": { title: "貨櫃碼頭！", items: [
      "加入四方向貨櫃船活動：從畫面外沿海路進港、平行靠泊、交換貨物並鳴笛，再沿航線離港。",
      "依四款碼頭視角逐一校正船舶中心、碼頭中心、離岸距離及圖層關係，停泊位置不再因旋轉方向偏移。",
      "靠泊前最後三格及離港後最初三格保持與岸邊平行，外海航線則依真實連通水域繞行。",
      "加入 route cache、畫面範圍判斷及模型延遲載入，避免重複尋路，離開畫面的碼頭幾乎不增加運算負擔。",
      "加入可選顏色的中英文城市名牌，並擴大建築、樹木及 overlay 的 viewport culling，改善大型城市效能。",
    ] },
    "v3.6.0": { title: "車公靈籤", items: [
      "加入18支香城原創七言籤文，上、中、下籤各六支；每年正月由官員到廟宇代表全城求籤。",
      "籤運會依經濟、股災及疫情輕微調整，並避開最近三年籤號；結果和當時城市狀況會存檔，重新載入不會重抽。",
      "每支籤均有完整籤文、政府解釋、廟祝解釋及三則黑色幽默市民回應，只刊登於討論區與跑馬燈，不會跳出阻擋式號外。",
      "加入「活化工廠大廈」政策，以工業需求、收入及減污染換取工業區附近嚴重交通壓力。",
      "加入須先通過科研發展法的「強國製造20XX」，以及搭建臨時舞台、公帑補助與科研得獎的延遲新聞。",
      "討論區各欄改為最新新聞置頂並最多顯示15則，另加入罕見的中學實驗室爆炸事件。",
    ] },
    "v3.5.0": { title: "夢幻冰淇淋車", items: [
      "天晴或多雲時，冰淇淋車會隨機造訪國小、國中、專科院校、大學，以及真正具觀光吸引力的景點。",
      "冰淇淋車從目前縮放畫面之外駛入，沿道路前往目標，依香港靠左行車方向選擇建築物同一側的人行道路邊。",
      "進站及離站改用向前斜切的曲線，自然靠近路邊、播放冰淇淋車音樂，再匯入車道並駛出目前畫面。",
      "冰淇淋車音樂會與其他城市背景聲混音，並跟隨環境音量、鏡頭距離與遊戲暫停狀態。",
      "存檔會一併記錄地圖中心位置、縮放比例及旋轉方向，重新載入後不再重設視角；舊存檔仍可正常使用。",
      "取消一般人口增加的重複通知，特殊建築解鎖等重要提示不受影響。",
    ] },
    "v3.4.0": { title: "可視交通車流、香港靠左行車與山路橋面更新", items: [
      "加入十九款公車、私家車、小巴、計程車、貨車及客貨車，共七十六張方向貼圖；各車種依實際長短使用獨立城市比例。",
      "車流依可視範圍交通量加權生成，採用香港靠左行車、分離雙向車道、路口曲線轉彎及前後車安全距離。",
      "車輛可連續駛過高地道路、一般斜坡、山脊、橋梁斜坡及橋面；上坡會減速，下坡及旋轉視角時仍保持正確高度與方向。",
      "只有放大至指定比例才會延遲載入車輛，縮小或離開畫面即清除；畫面外道路不建立或渲染車流。",
      "加入地形 viewport culling、分批生成、有限路段轉移、貼圖逐批載入及 depth 批次更新，改善大型城市載入與移動畫面時的效能。",
      "交通只屬即時視覺層，不會修改城市經濟、交通地圖或存檔格式，舊城市可直接載入。",
    ] },
    "v3.3.0": { title: "大型項目、城市新聞與特殊建築解鎖更新", items: [
      "海洋公園改為 8×8 議會項目，依人口、收入、盈餘及經濟指數審批；機場與大型項目保留舊存檔 footprint fallback。",
      "新增機場批准、海洋公園活動及股災討論區圖片與新聞；八號或以上風球會依颱風名稱及天文台台長產生避風與淹水貼文。",
      "名人訪問、演唱會、企鵝保育、教堂及大學新聞改為要求相關建築真正存在。",
      "重新啟用科學園模型並保留兩階段安全載入；改善工業區模型分類及貼圖失敗保護。",
      "修正貨櫃碼頭沙灘海岸、重複岸邊及旋轉方向；海邊格改用索引，避免大型城市旋轉時掃描數千萬次。",
      "加入完整特殊建築解鎖手冊、遊戲內說明及議員風格首次解鎖跑馬燈。",
    ] },
    "v3.2.0": { title: "全新城市天際線、住宅商業分級與「玫瑰園計畫」", items: [
      "住宅及商業模型加入 L／M／H／UH 分級，依地價、景觀、環境、經濟、健康及城市設施形成更有層次的社區與商業核心。",
      "豪宅只會出現在合格的低密度住宅區；世界級摩天大樓只會出現在具備證券交易所、機場與優質營商環境的高密度商業區。",
      "新機場以 12×12「玫瑰園計畫」登場，必須通過人口、財政、經濟條件及議會審批才會解鎖建造。",
      "公共服務、康樂文化設施及地標選單重新分類；大學、社區學院、警察局與消防局模型依順序循環，增加地圖多樣性。",
      "全面更新 isometric anchor、貨櫃碼頭 4×4 模型及 lossless WebP 發佈管線，改善縮放鋸齒、貼圖穩定性與桌面版容量。",
    ] },
    "v3.1.8": { title: "修正語言切換後城市地形高度大面積變形", items: [
      "內建城市地形預覽現在只會回傳預覽資料，不會再將台北等預覽高度寫入正在遊玩的城市。",
      "進入遊戲後切換英文、繁體中文或日文，不再於背景刷新已隱藏的 landing screen 地形預覽。",
      "加入地形預覽隔離回歸測試，確保新遊戲仍正常建立高度，而預覽永遠不會污染正式地圖。",
    ] },
    "v3.1.7": { title: "修正法案結果新聞圖片並清理失效模型載入", items: [
      "法案通過三個月後的效果新聞，已改用封裝內實際存在的 <code>UI/news/*.webp</code> 圖片，彈出視窗顯示前也會統一路徑，修正 DMG 與 EXE 版圖片失效。",
      "移除啟動時對 78 個已刪除 <code>Models/PNG/buildingTiles_*.png</code> 模型的載入要求，以及相關已不再使用的舊放置與目錄程式，避免主控台不斷出現 404。",
      "清除已失效的商業建築 fallback 檔名，並檢查所有啟動與 fallback 模型路徑均有對應檔案。",
    ] },
    "v3.1.3": { title: "修正討論區圖片失效並降低發文頻率", items: [
      "颱風、暴雨、學術排名、過氣歌星、免費冰淇淋、絢麗霓虹香城等 15 張討論區「特別事件」圖片，之前仍然指向遷移前的舊 .png 路徑（實際檔案已改用 .webp），全部顯示失效。已修正所有路徑，連建立貼文時的圖片驗證都改用同一套邏輯，不會再靜靜地擋掉已修正的路徑。",
      "討論區之前每個遊戲月份都會發一則新貼文，即使沒有任何特別事件也照發，時間久了會相當煩擾也拖慢遊戲。現在只有真的發生事情（颱風、新政策、數據觸及門檻、季節性話題等）才會於當月發文；若沒有，最多每 3 個月才補一則閒聊貼文。",
    ] },
    "v3.1.2": { title: "AI 新聞加入三振自動停用機制", items: [
      "當 AI 新聞服務暫時無法使用（例如額度用盡）時，討論區之前會不斷重試每一篇未生成留言的貼文，短時間內連環發出大量請求，連累圖片和音效一起載入不了。",
      "現在跑馬燈新聞、立法會角色新聞和討論區留言共用同一個「三振」機制：連續失敗 3 次就會自動停用整個 AI 新聞服務，並彈出提示，不會再各自無限重試拖慢整個遊戲。",
      "到設定裡重新開啟 AI 新聞會立即進行一次測試生成，同樣受三振機制保護——再連續失敗 3 次會再次自動停用。",
    ] },
    "v3.1.1": { title: "修正討論區新聞圖片失效", items: [
      "v3.1.0 中討論區和新聞彈出視窗的圖片會出現 404——已補回缺少的圖片檔案，全部應能正常顯示。",
    ] },
    "v3.1.0": { title: "立法會議事廳重新設計與香城討論區 AI 留言", items: [
      "法案與條例由一長串清單改為可摺疊分類：財政經濟、公共安全與交通、環境與城市規劃、教育與科研、社會福利、治理改革，另加獨立的特別決議（一次性撥款）分類。",
      "每條法案和決議顯示提案官員或議員的頭像；議事廳畫面改用實景照片做背景，動議進入表決會顯示進度階段。",
      "官員專業意見和議員立場由直排清單改為左右交替的辯論式卡片。",
      "香城討論區留言支援 AI 生成：網友 2-3 則、官員 1-2 則，並修正導致留言一直生成不出來的 token 截斷問題，加入自動避開不穩定模型的備援機制。",
      "音樂音量和新增的都市背景音量會記住上次設定；天氣視覺效果開關維持預設開啟。",
      "頂欄選單重新分類，檢視和設定分流，移除與頂欄重複的速度按鈕。",
    ] },
    "v3.0.0": { title: "立法會議會系統、AI 人物新聞與颱風信號天氣重製", items: [
      "加入立法會：十位有名有姓的官員議員，會依稅率、治安、污染、醫療等真實城市數據做出回應，人物可改名。",
      "AI 新聞新增「人物新聞」：官員議員政策回應、隨時可邀請的人物專訪，以及天文台長的颱風信號公告，AI 版本以外一律有規則版 fallback。",
      "颱風改用西北太平洋真實命名清單（中日文對照），信號依實際模擬風速升跌，呈現 1→3→8→(9→10)→8→3→1 的真實進程；暴雨警告依天文台雨量門檻分黃紅黑三級。",
      "頂部新增天氣狀態列（溫度、濕度、信號徽章），加入落雨粒子和閃電雷聲效果，效果強度隨風雨同步變化；設定可關閉視覺效果，照顧配置較舊的電腦。",
      "立法會建成及證券交易所開市、八號或以上風球會彈出報紙式「號外」頭版。",
      "加入香港式地區環境白噪音：越縮放進商業商住區越能聽到都市白噪音，縮放進純住宅區就轉回寧靜住宅氛圍，天氣還會疊加落雨或颱風音效。",
    ] },
    "v2.0.0": { title: "雲端 AI 分區新聞與城市生活模擬", items: [
      "加入選用 Ollama Cloud AI 新聞，以香港在地編採語氣把城市實況寫成「香城快訊」。",
      "加入天氣、暴雨、颱風階段與市民活動，並連動交通、經濟及新聞內容。",
      "新增玩家命名的香港式雙語分區路牌；每區交通、教育、醫療、污染、地價及人口會影響地區新聞。",
      "API key 不會放入 GitHub 或安裝檔；玩家安裝後自行輸入一次，並由系統安全儲存。",
      "路牌改名、放置、拆除與顯示設定加入安全自動存檔，存檔格式升至第 12 版。",
    ] },
    "v1.1.0": { title: "交通指數系統與資訊地圖整合", items: [
      "加入交通指數模擬及交通 Overlay 地圖。",
      "高擁塞會降低住宅與商業需求，並影響城市發展評分。",
      "市政局將所有 Overlay 整合到資訊地圖視窗。",
    ] },
    "v1.0.5": { title: "Windows 自動更新第一版", items: [
      "加入 Windows 桌面版自動檢查更新、背景下載與重新開啟套用更新流程。",
      "macOS 未簽章前先提供新版提示，並可直接開啟下載頁手動更新。",
      "Release 會一併上傳 Windows updater metadata，包括 <code>latest.yml</code> 與 setup blockmap。",
      "入口網站下載統計改為只計公開下載檔，不計 updater metadata。",
    ] },
    "v1.0.4": { title: "醫療系統、讀檔修正與大型建築顯示改善", items: [
      "加入醫院、健康指標、預期壽命、醫療覆蓋與健康地圖第一版。",
      "加入疫情、醫療容量與衛生政策初版，包括禁菸及學童保健計畫。",
      "修正城市讀檔等待流程，避免入口網站或遊戲場景未就緒時載入失敗。",
      "改用深度區段 fallback 處理地貌、道路、建築與效果排序，改善大型 4x4 建築被地面蓋住的問題。",
    ] },
    "v1.0.3": { title: "桌面安裝包同步", items: [
      "分開提供 macOS Apple Silicon 與 macOS Intel DMG。",
      "同步 Windows 安裝版及免安裝版下載連結。",
      "更新發佈流程文件，方便之後一次性更新遊戲、網站與安裝程式。",
    ] },
  },
  en: {
    "v6.4.3": {"title":"All Aboard","items":["Fixed zoning on the web version: choosing low, medium or high density in the density menu that popped up only set the density, so clicks on the map kept using the last tool (laying power line, say). Picking a density, housing type or industry type now takes that zone tool up.", "On a large tablet such as an iPad in the desktop layout, the density menu flashed open and shut when Residential was tapped; fixed.", "The density and park menus now open on a click and close on another click, a click anywhere else or Esc; nothing opens, closes or switches department on hover any more."]},
    "v6.4.2": {"title":"All Aboard","items":["The light rail has a buying list too: \"Add car…\" on a line's card opens it, with a picture of every design as for the buses; the one you pick shows large (click it to turn it round) with its year, price, capacity, upkeep and how many you run.", "Seven designs with their own capacity, price and upkeep: the Phase I Comeng and Phase II Kawasaki in the original orange, the Phase I Comeng, Phase II Kawasaki and Phase III Goninan in KCR livery, and the Phase IV and the refurbished Phase I (two door pairs) in MTR livery; all run at one speed. A saved city's light rail cars become the Phase I Comeng in orange, with the same figures as before.", "A light rail car has doors on one side only: a pair's second car is drawn mirrored, so both cars' doors are on the same side, and after reversing at a terminus the doors face the kerb."]},
    "v6.4.1": {"title":"All Aboard","items":["Bus proportions: the KMB cream-and-red, the NWFB double-decker, the Long Win Airbus and both CMB air-cons were drawn to a real bus's proportions and looked too thin and long on the road; their length, width and height now match the KMB double-decker's, the cream-and-red and the NWFB a little narrower again. The NWFB new double-decker and the KMB and CMB classics are unchanged.","The reshaped buses' head and tail lamps are set to their new bodies."]},
    "v6.4.0": {"title":"All Aboard","items":["The depot's Buy tab is an OpenTTD-style list with a picture of every design; the one you pick shows large (click it to turn it round) with its price, capacity, top speed, riders a month, running cost, body and how many you run, sorted as you like.", "A route's \"+ Bus…\" opens the same list for that route: the bus goes straight into service, and the route takes that design from then on.", "Ten designs with their own capacity, speed, price and running cost: the KMB double-decker, the Citybus express, the NWFB double-decker, the KMB and CMB classics (cheap but small and slow), the KMB cream-and-red, the CMB air-cons in white and in cream, the Long Win Airbus (the fastest) and the NWFB new double-decker (the most riders); the CMB classic and the cream air-con come in two liveries.", "The company's buses wear their own design on the road, with its capacity and speed; the new buses have head and tail lamps at night and no bus lights interior tubes any more; the bus inspector names the design and shows capacity and top speed."]},
    "v6.3.3": {"title":"Banana Your Guava","items":["The land round the map shows what lies across each side: farmland, fish ponds and villages past Yuen Long and Tin Shui Wai, farmland past Sheung Shui, country forest past Sai Kung, Lantau and Lamma, and the town carried on behind the map in Kwun Tong, Yau Tsim Mong and the other urban districts; next to the map it carries on what the map's edge holds.","Farmland as vegetable beds, sprouts, ploughed ground and abandoned fields; fish ponds with earth bunds and a sheen; villages of village houses, an ancestral hall in the bigger ones, gathered along roads and railways; the town behind the map growing lower into the haze, lit at night like the buildings it copies.","Metro and light rail track on the ground runs on past the map's edge; roads running off the map lie flat instead of standing up like a causeway.","The view stays over the map, stopping at its edges and corners; at night the land round the map meets the map's darkness tile by tile; after a map of another size the night no longer darkens the whole map."]},
    "v6.3.2": {"title":"Banana Your Guava","items":["At night the ring round the map darkens with it: unlit countryside (Yuen Long, say) goes almost black after dark, but the ring, the trees along the near edges and the far scenery stayed light. The ring now starts as dark as the map's edge beside it and eases into full countryside dark; the near trees and far hills turn to silhouettes against the night sky, which is unchanged."]},
    "v6.3.1": {"title":"Banana Your Guava","items":["The map no longer floats in the air: a ring 16 tiles wide runs round it, not built on and not simulated, carrying on the map's sea, grass and forest; every road that runs off the map (the \"to Yuen Long\" exits) runs on across it.","Scenery stands behind the map: a near canopy, hills with pylons and a far range, a coast with islands by the sea, and in the harbour districts the skyline across the water, lit at night.","Everything grades in: the ring starts as dark and as wooded as the map beside it and thickens into fog toward the horizon's colour; the sky and its cloud follow the isometric world, through sunset, night, rain and typhoons. Raised ground at the near edges now slopes down in grass instead of a rock cut.","Light on resources: nothing is drawn while the map fills the view and trees are made a chunk at a time; the browser version's compatibility mode and the whole-territory world have none of it."]},
    "v6.3.0": {"title":"Banana Your Guava","items":["Chinese is now two languages, Hong Kong Chinese and Taiwan Chinese, chosen under Language in Settings or the menu.","Taiwan Chinese is not a word-for-word conversion: the interface, tutorial, 18-district campaign script, Heung Shing Forum, newspapers, council, medals, fortune sticks and lovers' stories are all rewritten in Taiwan's own idiom, localised the way Taiwan dubbed Hong Kong films (which is where 'banana your guava' comes from). Everyday words take their Taiwan forms (巴士 → 公車 for bus, 的士 → 計程車 for taxi); Hong Kong names stay (KMB, the Star Ferry, place names).","The game starts in your device's language: the browser version follows the browser, the desktop version the system language (Hong Kong, Macau or Cantonese → Hong Kong Chinese, Taiwan → Taiwan Chinese, Japanese → 日本語, anything else → English). Once you pick a language yourself, it stays.","89 strings missing from the English and Japanese versions are filled in; on phones, opening the Maps panel before choosing a map no longer fails."]},
    "v6.2.13": {"title":"Under the Flyover","items":["The sky around the map is no longer one flat colour: a gradient from the zenith to the horizon with slowly drifting cloud, deep blue with white cloud at noon, coral at sunset, purple at dusk, greyer, darker and cloudier as the weather worsens. Nothing is drawn while the map fills the view, so it costs next to nothing.","The phone version is out of beta: no Beta notice; the news strip scrolls as a marquee and a tap opens the Heung Shing Forum; saved cities show as cards, no longer cut off at the sides.","In the 18-district campaign, the chapter map from a city leaves the city first and opens full screen; with no city open, a new version installs without asking."]},
    "v6.2.12": {"title":"Under the Flyover","items":["Tram stops, metro stations, piers and light rail stops get their own signs: tram green with both ways' codes (01E / 04W), the metro's mosaic platform wall (17 real stations in their real colours: Prince Edward purple, Tsim Sha Tsui yellow), an old pier's brush-lettered plaque with its sailings, and the light rail's navy platform board with route numbers. As with bus stops, they show in Transport Mode at 1x zoom or nearer.","Stations are named after where they stand (no more “Metro Station 3”); two or three in one place get (North)/(South) or (West)/(East). Rename one to an empty name to give it back its place's.","Light rail route numbers follow the line's length: 5xx short, 6xx middling, 7xx long (from 505, 610, 705), never two the same."]},
    "v6.2.11": {"title":"Under the Flyover","items":["New bus stop signs in Transport Mode: a KMB red disc or a Citybus yellow upright board (Settings → Bus stop sign design), showing the routes that call, readable even behind a tower; tap the route board to add or remove the stop, the name board to rename it.","Real maps (the 24 presets, random Hong Kong windows and the whole territory) use 212 real place and estate names from the Lands Department: Central and Tsim Sha Tsui on either side of the harbour, and stops are named after the real place.","If a phone's graphics fail in the browser version, the game saves and reopens in compatibility (Canvas) mode instead of reloading again and again; a new city on a phone no longer pops up the keyboard at once."]},
    "v6.2.10": {"title":"Under the Flyover","items":["Big cities run smoother on a phone: only what is on screen is drawn; on an emulated phone the frame rate went from 4 to 7 and top speed made about a third less garbage.","Festival decorations at half resolution on a phone (the Lunar New Year fair 120 to 30 MB); the dragon boat paddles and the ice cream van stream, and the thunder is mono.","The worst evening (night, a festival, a typhoon, every sound, top speed): 392 to 313 MB on most phones, 606 to 474 MB on older ones."]},
    "v6.2.9": {"title":"Under the Flyover","items":["Metro and light rail viaducts cross the sea (not a typhoon shelter, a ferry pier or the harbour front) and each other's ground track, tram track included: two levels above it, no pier on its track, boats and cruise ships passing underneath.","Phones hold far less memory: the browser version streams its music, street sounds, dragon boat music and drums, loads metro and light rail pictures only as needed, and makes nearly 40% less garbage at top speed; a big city at night with a festival went from 720 MB to 384 MB.","Fixed 高架站 taking a long time to appear on a phone; crash protection in the browser version: it saves when the tab is hidden and goes back into your city after a crash or reload."]},
    "v6.2.8": {"title":"Under the Flyover","items":["Public housing estates of three blocks or more get a 冬菇亭 cooked food pavilion at the front by the road: a 香城茶餐廳 on its plaza with railings, planters and diners, its globe lamps lit at night.","Taxi colours follow the Transport Department's operating areas: only red on Hong Kong Island and in Kowloon, mostly green where New Territories taxis ply, blue only on Lantau and at the airport.","New 18-district campaign chapters start in their own year, 1978 for chapter 1 to 1995 for chapter 18; the story and goals are unchanged."]},
    "v6.2.7": {"title":"Under the Flyover","items":["Dual roads on a phone have no minimum length: a phone treated them as a flyover (nine tiles at least); now one tap lays two tiles.","The phone's preview shows both lines, red over water or light rail track; dual roads go up and down slopes as an ordinary road does.","Fixed the central reservation on raised ground: its beds, railings and trees sank below the road; they now stand on it."]},
    "v6.2.6": {"title":"Under the Flyover","items":["The central reservation's hedge kinds are now kerbed flower beds: new art of low hedge with red, yellow and pink flowers, in five lengths with an oval bed at each end, mixed along each road; the trees stand in the beds.","Palm planters are more common: a tenth of the lots along the road as shops or offices of medium density or more is enough (it took nearly a fifth, all high-density).","Importing a city in the browser is more reliable: picking a save could occasionally do nothing."]},
    "v6.2.5": {"title":"Under the Flyover","items":["New in the road tool: Dual road, two lanes each way in one drag.","Every road two tiles wide (old saves too) gets a central reservation where it runs straight, by what stands along it: palm planters, pavement railings, hedge and trees, or a hedge; it stops a tile short of ends and junctions so traffic can turn, and gives way to tram or light rail track.","Double-headed T lamps on it every 30 m light both carriageways at night.","Fixed a level-crossing deadlock: a car waiting at a light rail crossing's red light counted as on the track, and the train and the traffic waited on each other for good."]},
    "v6.2.4": {"title":"Under the Flyover","items":["Vehicles no longer overlap: each keeps its own length and a gap behind the one in front, and waits outside a junction while another crosses or turns in it; buses of one route keep 1.25 tiles apart.","At a terminus buses and trams stand parallel to the stop, then pull forward and turn; a two-car light rail set stands on one track and reverses as a whole.","Bridges and undersea tunnels carry the traffic between their ends, so a long suspension bridge is no longer empty; fixed an anchorage showing through the deck and signs floating under bridges.","New overhead gantry signs after the Transport Department's design manual, on the approaches to flyovers, suspension bridges, undersea tunnels and roads out of the district: a bilingual panel per lane, lit at night."]},
    "v6.2.3": {"title":"Under the Flyover","items":["Fixed public and HOS housing estates generating no traffic: a building counted only with a road within two steps of its first tile, so every estate block, set inside its estate, and about a fifth of a city's people were left out.","Traffic now leaves each lot by its nearest road, within the same five tiles a lot develops by; estate blocks use the roads around their estate. The road in front of the 太子 showcase's estates goes from 0.05 to 0.51.","A city's overall traffic stays where it was (0.266 → 0.268); no campaign chapter's starting town gets busier, so traffic goals are no harder."]},
    "v6.2.2": {"title": "Under the Flyover", "items": ["Phones keep building art GPU-compressed (ASTC 6x6), a ninth of the memory: the 太子 showcase with a long suspension bridge now peaks at 284 MB on a phone, down from 483 MB.", "Phones download 43.5 MB of building art instead of 136 MB, so cities open faster on less data.", "Phones without ASTC, computers and the desktop app keep the usual pictures; if a compressed picture fails to load, the usual one loads instead. The pre-release memory check covers both.", "The gallery adds screenshots of public housing estates, a flyover and the suspension bridge at dusk and at night."]},
    "v6.2.1": {"title":"Under the Flyover","items":["Fixed phones closing the game after a while: a big city at night loaded all four night pictures of every building model and never let them go, and a suspension bridge drew a cable picture per tile. The 太子 showcase with a long suspension bridge now peaks at 477 MB, down from about 1.2 GB.","Browsers load night art only for buildings on screen and let it go past a budget; phones use two night variants at half size.","Suspension bridge cables, hangers and lamps are built from three small shared pictures, and look sharper zoomed in.","A new pre-release check keeps the game's own textures and heap under 500 MB. The release is renamed 【Under the Flyover】."]},
    "v6.2.0": {"title":"Under the Flyover","items":["The road tool on a computer or phone now offers flyovers and suspension bridges. Four ramp tiles at each end raise the deck four levels over roads, ground-level metro and light rail, or water.","Cars and buses stay on their own level above and below a flyover. Demolishing a deck preserves the road and track below.","Tsing Ma-style suspension bridges span at least ten water tiles, with towers, cables, night lighting and sea reflections.","Ground roads can cross light rail at level crossings. New bridge data can be saved and loaded, and existing bridge saves remain readable."]},
    "v6.1.3": {"title":"Estate Kids","items":["Fixed Tuen Mun star one missing cross-district buses: passengers who have boarded at the off-map stop count as evidence of service even before they return to alight in town.","Live off-map ridership statistics are now populated. Empty and suspended routes remain excluded, and each route is counted once.","Verified month-end star awards with five carrying routes, three of them cross-district, and route recognition after save reload."]},
    "v6.1.2": {"title":"Estate Kids","items":["The industrial tool now offers General Industry and Science Park on computers and phones. Dedicated science land grows only research buildings on lots of at least 2×2 tiles.","General industry responds to residents, commercial supply chains and employment needs. Research demand rises with education and research policies, even before the first park, and eases when supply is high.","Ordinary industry still converts naturally at 80% higher education. Science parks keep their research buildings when they level up or down.","Chapter 2 star two now needs 1,500 bus riders a month, down from 3,000. Directly zoned parks count toward its research-building and 300-job goals, with stars awarded at month end."]},
    "v6.1.1": {"title":"Estate Kids","items":["Fixed phones closing the game after a while: the browser version kept every song played in memory (65-104 MB each); now only the song playing is kept.","Fixed a UFO over a new city throwing an error on every frame."]},
    "v6.1.0": {"title":"Estate Kids","items":["A dragged public or HOS area is one estate, planned whole as the Housing Authority plans one: blocks a tile apart around a central garden, and no tile left that a block can never fill.","A public estate gets a community centre at 4 blocks, a market at 6 and a ball court at 8; open space meets Hong Kong's 1 m² a person; the first 2x2 park is a basketball court.","One design to an estate, estates taking 和諧式, Y型 and 舊長型 in turn; hillside estates on terraces with planted slopes; an 8x8 public site takes the 安泰邨 estate art.","The drag shows the plan, its blocks and population on a computer and a phone; chapter 1 zones private homes only."]},
    "v6.0.15": {"title":"The 18 Districts","items":["The light rail on a phone: the transport page has light rail track (ground or elevated), stations and lines, as on a computer.","Until it opens, the game says how: 15,000 people and Light Rail Funding passed by the council; chapter 7's Tuen Mun card says so too."]},
    "v6.0.14": {"title":"The 18 Districts","items":["On a phone the bulldozer takes up metro, tram and light rail track and stations (a station first, then its track, the road left), and a new Underground switch reaches metro tunnels.","Sandbox mode gives $1 billion on the full territory map too, and a new city opens with land in view instead of the harbour.","Education counts homes only: quarters with no homes show a dash and the city average shows its trend. New in chapter 5: Ha Wai BB at the Wong Tai Sin Temple."]},
    "v6.0.13": {"title":"The 18 Districts","items":["Rainy nights are no longer near-black, and the View menu has 🌙 Night brightness (Standard / Bright / Brightest).","New sandbox mode: $1 billion for the city and the transport company, everything unlocked from the start, no medals.","Singh has a new portrait in his turban, and seventeen characters have new names."]},
    "v6.0.12": {"title":"The 18 Districts","items":["Fixed false coal-plant overload and negative R/C/I demand after zoning high-density public housing, commerce and industry in a new city. Vacant lots receive power connections; only actual buildings consume electricity, on ordinary maps and the full territory.","The website counts downloads across every GitHub release instead of only the latest 100. Totals appear only after every page has loaded successfully."]},
    "v6.0.11": {"title":"The 18 Districts","items":["Night art for the community centre, the Walled City Park, the Wetland Park, the Kai Tak cruise terminal and Sha Tin Racecourse: windows that light one by one, and their lamp posts, lanterns and stalls.","At night the cruise ship's cabins are lit, with masthead, stern and sidelights (green to starboard, red to port), and it leaves a wake while it sails."]},
    "v6.0.10": {"title":"The 18 Districts","items":["The jukebox has 🔀 Shuffle: every track once in a random order, moving on when a song ends; the browser version, phones and the Android app start on it.","The chosen music mode is remembered, and a phone shows which one is on.","On a phone, a typhoon shelter's outline no longer stays on the map after its panel is closed."]},
    "v6.0.9": {"title":"The 18 Districts","items":["Continue where you left off: on the chapter map a chapter you were part-way through loads its latest save, or starts again.","Starting chapter 1 again, Kam Mo-ling asks whether to watch the prologue, which leads straight into the chapter.","Eleven new faces: the news anchor, the education officer, the factory owner, the workers' rep, the reporter, the youth volunteer, the film producer, the claypot-rice boss, Master So, the Tai O granny and a new Wonder Boy Biu.","Chapter 16 has a City Super League night with a football commentator.","The chapter map fits in all three languages, on phones held either way and on computers."]},
    "v6.0.8": {"title":"The 18 Districts","items":["New landmark: Sha Tin Racecourse on a 6x12 lot - the painting cut in two 6x6 halves that join and mirror themselves whichever way the map is turned. Chapter 6 now asks for the real racecourse.","New landmark: the Wetland Park (4x4), which cleans the air round it; chapter 8 now asks for it.","New art for the community centre and the Kai Tak cruise ship; the port master has a face, and chapter 14 ends on the cruise terminal's opening.","Six new mayor looks (named from the HKEAA name list), Captain Cool for aviation, and the council's chief executive is your mayor, by name and face.","The official website redesigned as \"Heung Shing 1999\": parchment and Hong Kong comic lettering, with the release history and the gallery on their own pages."]},
    "v6.0.7": {"title":"The 18 Districts","items":["One look for the game (deep green and grey-white windows, panels, buttons and notices) and one for the story (The 18 Districts' parchment, maroon and gold).","The chapter map over a painting of the harbour at sunset, without the city's notices; on a phone held sideways, chapters left and map right. The objectives panel docks against the edge on a phone.","A shorter About card with the game's icon in a framed portrait; the icon without its black corners.","The game is now Heung Shing Simulator in English and 香城シミュレーター in Japanese.","Fixed chapter 3's \"Pollution under 30%\", which showed 2920% and could not be met."]},
    "v6.0.6": {"title":"The 18 Districts","items":["On a phone the chapter map no longer piles its numbers up: small dots on the map, and a grid of the 18 chapters under it.","The Bauhinia Medals open from Manage and More on a phone.","Two round buttons (↺ ↻) at the lower right turn the map on a phone."]},
    "v6.0.5": {"title":"The 18 Districts","items":["New: The City of Heung Shing for Android - a 1 MB APK that plays the browser version full screen in Chrome (Android 7 or later, with Chrome).","Saves are shared with Chrome on the phone, and the app always runs the latest release without reinstalling.","The website's downloads now include Android."]},
    "v6.0.4": {"title":"The 18 Districts","items":["Fixed a dialogue staying on screen after its last line on a phone held upright, which stopped play after a chapter's first star (and after events and the time-up lines).","Fixed typhoon shelters that could not be built from a phone: the shelter panel with Build now opens after the basin is confirmed and when the inspect tool taps a shelter.","New art for the Kowloon Walled City Park, now on a 4x4 lot, and for the Kai Tak cruise terminal, seen from the sea and from the land; in the browser it now turns with the map."]},
    "v6.0.3": {"title":"The 18 Districts","items":["Mayor registration: before The 18 Districts, a parchment form (after Uncharted Waters 4) asks for the mayor's name and birthday, then a face from 36 Heung Shing characters.","In the story the mayor speaks with your name and face; the mayor card on the chapter map changes them at any time.","Mayor's Day: every year at eight on the evening of your birthday month, gold and purple fireworks over every city, called off in bad weather."]},
    "v6.0.2": {"title":"The 18 Districts","items":["The 18 Districts on a phone: the objectives panel no longer covers the middle of the map. It docks under the top bar (on the left held sideways), with the objectives folded to one line until tapped.","On a phone the tutorial tells you where each tool is (Build → Highways) and lights the buttons to press.","Fixed the prologue's backdrop, the letter under the royal seal, failing to load in the browser version."]},
    "v6.0.1": {"title":"The 18 Districts","items":["Fixed the browser version sometimes failing to start after a page refresh on slower devices such as phones; the game now waits for all of its scripts before starting.","Fixed the prologue replayed from the title screen (The 18 Districts → Replay the prologue) playing unseen while the showcase city ran behind the menu.","The website gallery opens with five new screenshots from The 18 Districts: the chapter map, the prologue, Wan Chai's opening and play screen, and Eastern's purple birthday tram event."]},
    "v6.0.0": {"title":"The 18 Districts","items":["The 18 Districts, a new story campaign: after the Queen's secret orders, one chapter for each of Hong Kong's 18 districts on its real district map, most with a prebuilt start town. Three stars a chapter (the first against a deadline), mid-chapter events, a local character for every district and new chapter illustrations; progress is kept across saves.","New systems from the campaign, in free play too: container freight and lorry routes, public and HOS housing estates, welfare bills, old buildings to repair or redevelop, and a safety index.","The Kai Tak cruise terminal, international airport routes with a night curfew, a new Chek Lap Kok map, the Kowloon Walled City park with its film shoots, and the Big Buddha on its hill.","Region transit: bus, ferry and metro lines can run off the map to neighbouring districts.","A couple's one-time photo diary in the city news; all 36 Bauhinia Medals are now judged, including King of Kowloon for a star in all 18 districts."]},
    "v5.11.0": {"title":"Heung Shing Bauhinia Medals","items":["A player-wide Bauhinia cabinet with 36 honours, 31 currently judged. Medals and recorded objectives accumulate across cities, with the awarding city and game date preserved.","A navy-and-brass cabinet with series, search, earned/unearned filters, sorting and a separate detail panel; a compact collection and detail view on phones.","Original five-petal enamel Bauhinia medals with metal rims and purple ribbons in bronze, silver, gold and special finishes. Secret names and criteria stay concealed until earned.","Government stock trades fill along their own price movement, preventing profit from an immediate buy-and-sell."]},
    "v5.10.4": {"title":"Heung Shing Cha Chaan Teng","items":["Fixed light rail track building locking up: after ground track crossed a road and street track was laid along the road from that level crossing, every later drag - even over plain open ground - was refused. Only the dragged tiles are checked now, and saved cities can build again straight away."]},
    "v5.10.3": {"title":"Heung Shing Cha Chaan Teng","items":["Light rail street track laid in Hong Kong Territory mode is now drawn (it was laid and paid for, but never showed on the road); tram track gets the same fix.","Light rail stations can go on roads, by the tram stop rules: a straight stretch of a narrow road, or a dual carriageway's central reservation.","Trams and tram stops on raised land (most of the territory) no longer sit below their road; road tiles in Territory mode no longer show green seams between them.","Light rail cars no longer clip through viaducts where a ramp meets the deck, and viaducts built at night no longer keep their night look by day.","The Territory minimap is brighter, so the whole of Hong Kong reads clearly; the ground at night is about 20% lighter."]},
    "v5.10.2": {"title":"Heung Shing Cha Chaan Teng","items":["A Heung Shing Mode advert for Heung Shing Cha Chaan Teng joins the forum with the cafe illustration, a caacaanteng.com link and five simulated neighbours’ replies.","The advert appears when a city starts or loads, then once every six game months; its schedule survives saves and reloads without duplicate posts.","A clickable Heung Shing Alliance ticker advert invites you to run a cha chaan teng, with no extra $3 for cold drinks."]},
    "v5.10.1": {"title":"The Light Railway","items":["Light rail ground track now follows the terrain - over one-level rises, across the corners of slopes and sideways along hillsides - instead of being refused midway with a terrain message on land that looks flat.","Track tilts to fit slopes at every map rotation; where the terrain's own tiles don't line up, neighbouring track is raised to meet, never gapped or sunk into the ground, and the cars ride it smoothly.","When track can't go somewhere, the message now says what is in the way: water, a building, a bridge, a metro station or track, an undersea tunnel mouth or the promenade."]},
    "v5.10.0": {"title":"The Light Railway","items":["The light rail is a transport system of its own: the Legislative Council's Light Rail Funding (a city of 15,000) gives the transport company the money to build it.","One tool, three kinds of track: street track along roads, its own track over open ground with 45-degree turns, and level crossings straight across roads; two-level viaducts with ramps put in by themselves.","Eight-way light rail cars, single or coupled back to back; they queue with traffic on the road and run faster on their own track. 豐年路-style stations with a passengers' crossing.","Level-crossing traffic lights turn red as a car comes and road traffic stops for it; riders, fares, the company's books, live tracking and opening news."]},
    "v5.9.0": {"title":"Hong Kong Territory Streaming","items":["Hong Kong territory runs in the original game with its construction, zoning, population, finances, services, transport and saves.","Load nearby terrain chunks and mount road/building art for the viewport, reducing whole-map scans; undeveloped chunks add no city-summary records.","Switch the minimap between Territory and Region, with corrected navigation and original coastlines including Ap Lei Chau and the Kai Tak runway.","Ordinary maps remain the new-city default, with territory listed last. Zoning refreshes power connections so residential, commercial and industrial lots develop automatically."]},
    "v5.8.2": {"title":"Mobile Building Beta — Fully Connected","items":["The collapsed nav handle is now a compact translucent ☰ button instead of a large labelled bar, taking up less of the screen.","Added a slim always-on ticker that mirrors the desktop news/ad ticker and opens the forum on tap; a new mobile-only \"Show ticker\" setting in the More page turns it off.","The status bar's date and time are back, with the weekday dropped to make room.","The Transport mode button now greys out up front when the transport company isn't enabled or unlocked, instead of only after switching into it."]},
    "v5.8.0": {"title":"Mobile Building Beta — Fully Connected","items":["The remaining 14 touch tools are connected, bringing mobile from 46 to all 60 map tools.","Rail: metro track (underground/surface/elevated), metro stations, surface stations and station-by-station lines; tram track, stops and lines. Costs draw from the metro subsidy, then company cash.","Ferry piers and station-by-station routes. The undersea tunnel previews the crossing and cost as you drag between shores.","Typhoon shelters swap Shift-drag for add/remove toggle buttons, with entrance mode tapping breakwaters directly; terrain uses an explicit brush menu instead of long-press.","The waterfront promenade lays a rectangle draft, then tapping a laid tile offers a free pier add/remove; the floating restaurant's rotation is now a pre-placement choice.","Fixed low night contrast: street lamps and lit building windows keep their full brightness instead of being dimmed by the night overlay."]},
    "v5.7.0": {"title":"Mobile Building Beta Expanded","items":["Mobile Beta stays automatic in portrait and landscape. Choose bus-stop sides and preview walking coverage; rotate depot entrances and check road access.","Build stops and depots, create routes, buy and assign buses, and operate them on a phone. Construction previews identify the city or transport-company account and its cost.","Add power lines, trees, de-zoning, park and sports-ground styles, and bilingual district signs. Preview and confirm changes; de-zoning preserves buildings and permanent low-density designations.","New conductors refresh power immediately. The palm court charges its displayed $500; English sign names accept 48 characters, and pinching never opens the name editor.","Phone controls remain Beta, with some transport and terrain tools still in development. Saves stay on your device and can be exported."]},
    "v5.6.0": {"title": "Mobile Beta Is Here", "items": ["Mobile Beta: phones automatically use touch controls; computers keep the desktop interface. Play in portrait or landscape.", "Pan with one finger and pinch to zoom. Preview and confirm roads, zones, buildings and demolition before applying changes.", "Finance, council, stocks, charts, layers, transport management and settings now fit phone panels, with safe-area, notification and status-bar fixes.", "Some transport construction and terrain tools are still in development. Browser saves stay on your device and can be downloaded as backups."]},
    "v5.5.1": {"title": "Heung Shing's Biggest Simulator — Now Online!", "items": ["The ticker label is now “💬 香城討論區” (Heung Shing Forum): click it to open the forum. Linked ads in the scrolling text open the official website.", "New [Ad] Heung Shing Simulator ticker ad and forum post; click the artwork to visit the official site. Forum news images now show in full instead of being cropped.", "Browser build: park art now loads correctly, building art loads in parallel batches and retries automatically, and lots still downloading show a grey placeholder."]},
    "v5.5.0": {"title": "Heung Shing's Biggest Simulator — Now Online!", "items": ["Play in a desktop browser with local saves.", "Download and import city backups between the browser and desktop editions.", "The website shows recorded web play sessions; cached, on-demand assets reduce repeated downloads.", "Tram layering and traffic fixes, plus live ferry, tram and train trackers."]},
    "v5.4.0": {"title": "Heung Shing Tramways", "items": ["Lay tram tracks on roads, place stops and open routes for the city's double-deck trams.", "Trams pick up passengers at a flat fare, wait for traffic and signals, and use terminus loops where available.", "New lines get a Heung Shing Forum opening story with a tram driver picture."]},
    "v5.3.4": {"title": "Heung Shing, The Railway Opens", "items": ["The dragon boat invitational is easier to host: a promenade longer than five tiles, and room for the course anywhere in the sea within five tiles of it.", "Finding the course is quicker, so the festival no longer stutters as it starts."]},
    "v5.3.3": {"title": "Heung Shing, The Railway Opens", "items": ["The tile inspector on a metro station shows its name, kind, the lines calling there, who waits and its rail-and-property income - and renames it.", "The city minimap shows each metro line as a fine, quiet line in its colour, with its stations.", "Each new metro line's opening is posted to the Heung Shing Forum.", "Fixes: viaducts, trains, buildings and road traffic layered wrongly once the map was turned; cars clipping into each other; diagonal viaducts breaking up; a pier in the middle of a road; lit roofs at night."]},
    "v5.3.2": {"title": "Heung Shing, The Railway Opens", "items": ["Fix: the carriages' window lights at night were drawn off the windows; they now sit on them.", "Elevated stations take their ground: no road under the platform and a row of open land each side for the concourse, stairs and lift, so buses no longer drive through the station.", "New screenshots of an elevated station downtown."]},
    "v5.3.1": {"title": "Heung Shing, The Railway Opens", "items": ["Fix: the trains' head and tail lamps at night were drawn ahead of the train; they now sit on the cab."]},
    "v5.3.0": {"title": "Heung Shing, The Railway Opens", "items": ["Metro: past 30,000 people the transport company can build a railway, with $80,000 of government capital for its first line; the council's 地下鐵路撥款 can fund more.", "One track tool at a height (underground, ground, elevated) works out tunnels, portals, ramps and hill tunnels itself; 45-degree turns, points and branch lines, and trains keep apart on shared track.", "Three kinds of station: underground, on the ground (two platforms and a footbridge concourse) and elevated (an island platform); the underground view shows the trains under the city.", "Five-door cars in M-Train or K-Train (yellow head) livery, per line; they tilt on ramps, light up at night with head and tail lamps, and riders change at interchanges.", "Fares by distance and the rise in land value round its stations pay a good line downtown back in about three years; viaducts and ramps come down a tile at a time."]},
    "v5.2.0": {"title": "Heung Shing, Connected Every Way", "items": ["Region connections: a road meeting the map edge head-on leads on to the neighbouring district (real neighbours on the Hong Kong district maps), signposted 「往X」; it brings commuters, demand and visitors, and industry with no road out and no container port loses a little demand.", "Undersea tunnel: drag from one shore across the sea to the other for a twin-bore portal on each shore; traffic and transport-company bus routes cross under the water, one way each bore, keep-left, hidden while under the sea, and the tunnel takes tolls by its traffic.", "The portals join the road without a seam, and walls, the mouth box and the arches cover passing vehicles correctly in all four views; no U-turns in front of a portal.", "Transport-company buses show from zoom 1.0; fixes for edge roads drawn as dead ends or turning back on themselves, and a giant block on hilly map edges."]},
    "v5.1.0": {"title": "Heung Shing, A World Made Anew", "items": ["Original terrain: 隨機生成 gains an Original mode that grows a brand-new map for any landform (harbour, peninsula, islands, valley new town, hillside, plain), with ridges, eroded valleys and ragged coasts, its heights and water calibrated against Hong Kong's real terrain.", "The old random generator (straight rivers, flat-topped mountains, dirt dots) and its desert and plateau landforms are gone; default random maps and the map editor's regenerate use the new generator.", "Fix: on short screens Victoria Park no longer drops off the bottom of the park picker; the sports ground, terrain and zone density pickers also move to stay on screen."]},
    "v5.0.0": {"title": "Our Heung Shing", "items": ["A new start screen: map, city name, start year, road set and transport on one page with a large preview and a 1 km scale bar; the map editor picks its base map the same way.", "Hong Kong district maps: 23 real maps (Victoria Harbour CBD and 22 districts) built at 20 m a tile from the Lands Department's 5 m terrain model; pick one on a map of the whole territory to see its terrain, highest point and an introduction.", "District traits: each district has its own demand, tax base, traffic, tourism, wealthy residents, density, jobs, land price and environment, some with a height limit; the start screen shows a 1-5 star difficulty with advantages and costs.", "Real-terrain random maps: harbour, peninsula, islands, valley new town, hillside or plain, sampled from real Hong Kong terrain in place of the old generator.", "Hills may run to the map edge, cut away as a rock face; a city minimap in the corner, with the rotate buttons on it and mute beside 8x; new cities start on marked roads."]},
    "v4.24.0": {"title": "Moonlight Over Heung Shing", "items": ["Mid-Autumn: Victoria Park hosts a lantern fair with a jade rabbit and moon, lotus lanterns, rabbit lanterns and lantern poles; moon-gazers and picnics from dusk, children melting candle wax late at night, and police on patrol after midnight.", "Fire dragon: the city picks a loop round its oldest block of homes, and from 20:00 to 23:00 the dragon winds round it with lanterns along the kerbs. The Mid-Autumn moon is always full.", "New Year fireworks: on the second day of the Lunar New Year, from 20:00 to 20:30, red and gold fireworks light the whole city, with a finale in the last five minutes; called off in bad weather.", "Lunar New Year stalls resized to the 20 m tile, with visitors in the flower fairs; the Hungry Ghost festival grounds rebuilt for the new court art; the bun scrambling night no longer loses its ground to the dai pai dong.", "Performance: large cities run much more smoothly at night, at dusk and while zooming; Prince Edward at night goes from about 30 to 52 fps."]},
    "v4.23.0": {"title": "Bloom Day and Night", "items": ["Night Bloom Weekends: once the council passes the act, event grounds host a dai pai dong every day from 15:00 to 02:00, with hawker carts, queues, round tables and stools, and string lights. It gives way to festivals, and each ground can be switched off from its panel.", "Public market: a new 2×2 civic building that collects stall rents and lifts nearby business and housing quality, though mansions dislike being next door.", "A true 20 m tile: the nuclear plant, container port, estates, schools, the Bank of China tower, the science park and many landmarks take their real footprints; older cities renew onto the standard.", "Festivals: the Hungry Ghost festival with street offerings, the Yu Lan festival and green-glowing ghosts; a six-section Lunar New Year fair with a street lion dance.", "The Star Ferry rests overnight and under signal 8; a public transport operating subsidy act, and the $2 elderly fare subsidy now goes to the transport company; fixes to airport project news, council translations and container ship wakes."]},
    "v4.22.0": {"title": "Dragon Boats & Bun Towers", "items": ["Dragon boat racing: automatically planned six-lane waterfront courses, varied crew speeds, drifting and collisions, wave motion and cheering spectators.", "Nighttime bun scrambling: a theatre, three bun towers and flower boards on waterfront event grounds; 12 male and female athletes climb, collect buns and descend, followed by illustrated result news.", "New 1×1 event grounds in the park menu with connected red-brick paving; Lunar New Year markets use continuous stall blocks and aisles.", "Dragon boat drums, cheers, paddle sounds and a new race soundtrack that continues until closing without overlapping playback; original background music reduced to 30%.", "An event section in test mode for UFOs, dragon boats and bun scrambling; live events persist across saves without duplicate charges or result posts."]},
    "v4.21.0": { title: "Ciao UFO", items: ["Festival system: a festival calendar window, festival state and lunar dates, plus a start-year option for new cities. June 4 is observed quietly from 1990.", "Christmas street decorations and a Lunar New Year market: a new set of festive street props and market art.", "UFO sighting: a saucer tours two to four districts, with a forum story and a ticker bulletin. Press \\\"Go see\\\" and the camera holds still and follows it."] },
    "v4.20.0": { title: "Next Stop", items: ["Transport mode redesigned: one switch between city building and the transport company, bus and ferry tools in their own groups, and four named windows instead of a row of unlabelled icons.", "Getting started: a starter checklist, a hint bar for the tool in hand, a stop's walking range and expected riders before you place it, a \"?\" in every window, and route problems shown with the button that fixes them.", "Finance charts and rider trend lines on every route; transport figures in the city charts. Ferry routes can add or remove ferries.", "Much busier stops: jobs and destinations send riders home, and after a No. 8 signal the waiting crowds return instead of a whole month's fares being lost."] },
    "v4.19.0": { title: "Star Ferry", items: ["Ferry transport: build piers and routes, carry passengers between berths and earn fares through your transport company.", "Waterfront promenades: lay tiles along the coast and right-click to switch public piers; updated yacht club models and typhoon shelter planning.", "A livelier sea: boat wakes, waterfront light reflections at night and South China coastal weather reports.", "Smoother zooming and object sorting in large cities. Fixes unintended terrain painting after refused placements, water edges on inland sand and missing Electron startup files."] },
    "v4.18.0": { title: "Gold Coast", items: [
      "Shelter tourism: a working shelter brings visitors every month, with more for its seafood restaurants, yachts, floating restaurant and hotel; during the Tour Everywhere Campaign shelter visitors multiply, and the campaign is now priced on tourism income so it no longer runs at a loss.",
      "Yachts: choose a shelter's use in its panel - fishing first, fishing and yachts, yachts first or a 100% marina; yachts go out by day and come back in the evening, paying a monthly mooring fee. Four new yachts: a flybridge cruiser, a bowrider, an express cruiser and a sailing yacht.",
      "New Marine Department buildings: the yacht club (on a shelter's waterfront - a strong view, a better chance of a millionaires' district, a fifth more berths for yachts), the Jumbo floating restaurant (moored inside a shelter, with a green/red preview box, right-click to turn it 90 degrees, and the bulldozer to tow it away) and the Gold Coast Hotel (4x4, within 8 tiles of a yacht club).",
      "House-boat families count in the population; shelter works are repriced as public works and the fishery is taxed at nine tenths of an industrial job.",
      "Fixes: the use dropdown closing as soon as it opened, every shelter waiting to build after a typhoon, the bulldozer turning sea into land, the white left inside Ocean Park's Ferris wheel, and the container port's whites showing see-through.",
    ] },
    "v4.17.2": { title: "Fishermen's Joy", items: [
      "The fishery joins the economy: fishing crews, sampan boatmen and fish market hands count as jobs; each month a fishery tax (at the city's tax rate) and the fish markets' commission are taken on the last month's actual catch, in two new budget lines; fleets are held to their berths, hands and fish market throughput, and a shelter with no fish market keeps only 4 boats.",
      "Demand-driven expansion: busy shelters add landing platforms, floating fuel stations and floating workshops on their own (or as suggestions to approve, from the panel); a fuel station adds a tenth to the catch, a workshop halves storm repair time and cuts its cost by 30%.",
      "The loading bay is a new asphalt lot whose driveway always faces the road; trucks load in its six parking bays and the catch is piled on the hatched loading areas. Some fish market and restaurant mirrors now read the right way round.",
      "Floating walkways and landing stages ride the swell, and boats, walkways and buoys heave harder as the wind rises - about six times a calm day at signal 10.",
      "Street name plates are placed as the Highways Department places them - at junction corners, at the ends of roads and along long streets - and no longer stand out in the crossing at some junctions.",
    ] },
    "v4.17.1": { title: "Fishermen's Joy", items: [
      "Christmas lights: all night in December, 15 commercial towers wear Christmas displays on their curtain walls (Santa's sleigh, snowflakes, Christmas trees and more), one to three per tower, fitted to the facade's perspective; other months are unchanged.",
      "Includes everything in 4.17.0 - typhoon shelters, the fishing fleet, Marine Department buildings and typhoons. Existing saves remain compatible.",
    ] },
    "v4.17.0": { title: "Fishermen's Joy", items: [
      "Typhoon shelters (Marine Department menu): drag out a basin and its breakwater and entrances are planned round it, checked against 11 rules with berths and cost estimated; one press of 「確定興建」 builds it at once, with floating walkways, landing stages, buoys, lit entrance heads and a waterfront promenade - affordable even for a small city.",
      "The fleet keeps Hong Kong fishermen's hours: out at dusk, alongside at 03:00-05:00 to land the catch, trawlers in port for the May-August moratorium. At night their lamps twinkle and they ride the swell, keeping to the lanes - never across another boat or a walkway. Sampans tie up by the landing stages, taking crews out and helping unload.",
      "New Marine Department buildings: a wholesale fish market and a seafood restaurant (two models each) and a loading bay, built on a shelter's waterfront gravel beside a road. From 04:00 the fish trucks queue to load and the bay fills with crates of fish; markets and restaurants face the sea and turn their lights off when shut by day.",
      "Typhoons: at signal 1 the far boats stay in, at signal 3 or black rain all come home, at signal 8 all stay in the shelter and damage and repairs follow its protection; visiting boats come in to shelter, and are turned away when the berths run out.",
      "Aircraft taxi along the taxiway from the runway to the gates and back, instead of cutting across the airfield. Existing saves remain compatible.",
    ] },
    "v4.16.2": { title: "A Thousand Trees in Bloom on the East Wind", items: [
      "The game's code has been reorganized: nineteen topic files (trees, bridges, terrain, weather, day and night lighting, audio and more) have been split out of the 12,000-line main script, making future changes and new features easier. Gameplay and visuals are unchanged.",
      "Fix: bridges recorded in very early save formats now load correctly instead of disappearing.",
      "Start-up time and frame rate in large cities measure the same as the previous version. Existing saves remain compatible.",
    ] },
    "v4.16.1": { title: "A Thousand Trees in Bloom on the East Wind", items: [
      "Nights grow darker the further you are from the city: streets and buildings keep today's night light, while open country and distant sea fade smoothly down to about a quarter of daylight. Toggle it from the View menu.",
      "Night clouds no longer glow white: the cover darkens with the sky and takes a slate-blue cast, so the city is not washed out.",
      "It costs a single extra texture layer, with no noticeable effect on frame rate. Existing saves remain compatible.",
    ] },
    "v4.16.0": { title: "A Thousand Trees in Bloom on the East Wind", items: [
      "Night lamps baked into the buildings now shine as a hot lamp head over a pool of light on the ground, lighting the paving and grass beneath; the beacons on the nuclear plant, airport and port glow like small tail lamps instead of large discs.",
      "Nights are darker on the ground and roads, so lit windows and lamps stand out; the cloud deck and dark wash of heavy rain, black rain and typhoons are thinner, and the city stays readable.",
      "Every junction now names each street that meets it with a black-and-white bilingual street sign (a long two-post plate on dual carriageways); fire hydrants, phone booths, newsstands and industrial bollards join the kerbside, at rates based on real Hong Kong figures.",
      "Many building models are re-seated on their lots by their ground corners and no longer spill over the kerb; dual-carriageway lanes are fine-tuned per direction.",
      "Big cities run smoother: only objects that moved are re-sorted each frame, night tints touch only what is on screen, and small street props share one texture. Existing saves remain compatible.",
    ] },
    "v4.15.0": { title: "Street Observation Seminar", items: [
      "Two side-by-side roads running the same way now merge into a one-way dual carriageway (keep-left), with traffic in two lanes and buses in the kerb lane.",
      "Road markings: bus stops read 'BUS STOP' on the road, long straights get a zebra crossing every 4 tiles, and the tile before each yellow-box junction gets stop lines and arrows (drawn differently for single and dual carriageways). Road art is now 512×256, sharp even zoomed in.",
      "Dual-carriageway junctions run as one junction on one signal cycle, with poles only on the pavement side of the carriageway entering it, and traffic already in the yellow box is never stopped again.",
      "Pedestrian railings line the pavement before junctions and around zebra crossings; litter bins, utility and signal cabinets, posting boxes and parking meters appear by street density, residential frontage and traffic, at rates based on real Hong Kong figures.",
      "Vehicle positions within their lanes are recalibrated. Existing saves remain compatible.",
    ] },
    "v4.14.1": { title: "Heung Shing Forum", items: [
      "Fixed rainfall getting stuck at 1 mm after rain, preventing ice cream vans from returning in dry weather.",
      "Ice cream van cooldowns now follow the game clock and speed, with shorter waits during suitable weather.",
      "Existing saves remain compatible; rainfall recovers automatically as the weather updates.",
    ] },
    "v4.14.0": { title: "Heung Shing Forum", items: [
      "The site's Official News page is now a real Heung Shing Forum: the same 4 category tabs the game uses (City Development / City Buzz / Transport / Off-topic), official news and citizen posts shown together (news badged Official), and a new compose form — no longer just comments, anyone can start a new topic.",
      "Posts and news can now get emoji reactions: 👍 Like / 😂 Laugh / 😡 Angry / ↗ Share / a new 🤡 Clown, synced into the game's forum once the moderator approves them. Reactions draw from their own looser budget, so they never compete with text comments' strict per-minute limit.",
      "Promo 2 – Zero-Speed Spread's community ad board is now a scrolling marquee at the bottom of the panel instead of a list, styled to match the in-game ticker.",
      "The homepage's download count now shows a single total instead of splitting it by version and package type.",
    ] },
    "v4.13.1": { title: "The City Talks Back", items: [
      "Official News now shows up in the Heung Shing Forum as a full post — photo and body text included — instead of turning each comment into its own standalone post. Comments now attach as replies under that article's post, the way a real article and its comments relate.",
      "Fixed synced news comments and forum posts getting the wrong date: they were stamped with the real-world date (e.g. 2026), but every city runs its own simulated calendar (which can reach the year 3000s), so a real-world date sorted as ancient history and sank to the bottom of the forum, out of view. They're now stamped with the city's own simulated date instead.",
    ] },
    "v4.13.0": { title: "The City Talks Back", items: [
      "Official News: the site now has an Official News page where stories go up with a photo and body text, and anyone can comment. Approved comments turn into posts in the game's Heung Shing Forum.",
      "Promo 2 – Zero-Speed Spread (formerly Advertisement Street): anyone can submit a 120-character ad on the site; once the moderator approves it, it joins the in-game news ticker alongside the existing promo lines.",
      "Moderator approval: everything submitted through the website (forum posts, replies, news comments, ads) now needs the moderator to sign in at docs/moderate.html and approve it before it reaches the game, keeping the game free of vulgar or abusive content.",
      "Every nickname field on the site now has a Random button that fills in a name using the same pool the in-game NPCs draw from.",
      "All of the above is fetched over the network and degrades silently when it can't be reached — the game just falls back to its built-in content, with no hang and no error.",
    ] },
    "v4.12.0": { title: "Everything in Its Place", items: [
      "Bridge parapets: every deck and ramp now carries a barrier along both long edges, following the road's slope and meeting cleanly at both ends. Depth sorting bounds whatever stands on the deck - a lamp post, a passing car - between the near and far barrier, so nothing draws in front of the wrong one.",
      "Fixed trees and roadside debris standing on the wrong tile: each one was actually drawn a full tile diagonally in front of the one it belonged to, so removing it meant clicking the tile behind instead, and a house on the next tile could draw over a tree that visually stood in front of it. Both now stand on the centre of their own tile and sort with the buildings, lamps and traffic around them, checked in all four map rotations.",
      "The tree tool used the wild forest's own rule, which keeps trees off anything touching a road or a zoned lot - in a built-up city there was almost nowhere left to plant, with no explanation why. A planted tree may now stand beside a road and on an empty zoned lot (a building growing there still clears it), and the tool shows a green/red placement guide and a toast explaining a refusal.",
      "Redrew the climbing road tiles: the old art rose about 15px per tile against the terrain's actual 13px step, so an uphill road showed a jog and a stray kerb overhang at every seam. All four slope tiles now rise exactly with the terrain.",
      "Signal poles and lamp posts no longer alias when the view is zoomed out (their bakes are now power-of-two canvases Phaser can mipmap), and their on-screen size was recalibrated; the title screen's loading bar no longer flickers after dark; the site's Cantonese driving-side wording is corrected; and rotating the map no longer leaves stray debris floating over the sea.",
    ] },
    "v4.11.0": { title: "Green One Moment, Red the Next", items: [
      "Junction traffic signals: every T and cross junction gets a pole on the tile before it, on the driver's left for Hong Kong's left-hand traffic, facing the oncoming lane. The sequence is Hong Kong's - red, red+amber, green, amber, red - with two stages (8 s green each at a cross, 10 s through / 5 s side at a T) and a green man on the crossing arms that flashes for its last 3 s. Vehicles stop and queue about 8 m short of the junction (buses further back), drive through if amber catches them close, and company buses and the ice-cream van obey too. Lit lamps glow at night, tied to the building-lights toggle.",
      "Street lamps: laid out to Highways Department practice - a 30 m staggered arrangement along straights, one on the outside of every bend, on bridges and slopes too, with junctions left to the signal poles. After dark they swap to baked high-pressure-sodium textures (orange lantern, light cone and a pool on the road), off again at dawn and with the building-lights toggle; all derived from the road map, nothing saved.",
      "Three times the frame rate on Mac: Phaser uploads every render batch with gl.bufferSubData into one reused vertex buffer, and Chromium's ANGLE-over-Metal waits for the GPU to finish reading it each time; uploading into a fresh allocation instead takes Mong Kok from 13 to 45 fps (56 at zoom 2). The once-per-7.5-days simulation pulse is spread over frames instead of one 270 ms stall, the bus company's hourly per-stop walk over every building (a half-second hitch every few seconds) is a grid cache, and the night-texture sync remembers when each building next changes instead of re-resolving the city ten times a second.",
      "Fixes: trees turning a garbled red at night (the object tint overshot its target colour); bus stops drawn at half size in release builds; signal poles drifting after a window resize; building lights always wear their baked art, with Phaser's live glows kept to test mode; and the release pipeline brightening every semi-transparent pixel (pale fringes on edges, orange lamp pools rendering yellow) - every raw buffer now declares straight alpha and all art was re-encoded.",
    ] },
    "v4.10.1": { title: "Dressed to Impress", items: [
      "Fixes the picture appearing to flicker: each drifting cloud is larger than the viewport, yet it was born at its full alpha and removed in a single frame, so under showers a screen-sized pale blob popped in every 0.7 seconds. Every cloud now eases in over the first 18% of its lifespan (six to eight seconds) and out over the last.",
      "The installer no longer carries the website message board's backend source, and the release installer was verified to ship the title-screen showcase city inside the app, keep it out of the load list and leave it impossible to overwrite.",
    ] },
    "v4.10.0": { title: "Dressed to Impress", items: [
      "The title screen now shows a real Heung Shing: Prince Edward is rendered live behind the menu - harbour, container port, traffic on the roads - with day and night following your local time, the weather following the Hong Kong Observatory's current readings (the game's own weather when offline) and a slowly drifting camera. It renders but never simulates: the calendar is frozen, nothing autosaves, no news or notices appear and none of your saves are touched. On a struggling machine it drops the building lights first, then holds the camera, and only then falls back to the static artwork; the Settings menu can switch it off entirely. The static cover shown before it loads is the current night skyline.",
      "Fixes a new city inheriting the previous city's bus stops, vehicles and weather: only the data was reset, never the sprites, so a new city started after the showcase or after Return to Main Menu was littered with bus stops. Loading an autosave that has no manual slot now adopts the one manual save with the same city name, so returning to the menu no longer mints a duplicate city.",
      "The per-frame night-lighting cost is halved: every building in a release build already wears baked night art, yet each was re-examined every frame; the answer is now remembered (Mong Kok, 340k people, holds 30 fps at night, the same as by day). Development launches default to the same baked art as a release.",
      "Website: a sign-in-free message board, the Heung Shing Lennon Wall (Cloudflare backend, one note a minute and five an hour), the player manual folded into the game guide with seventeen gameplay screenshots, and the homepage hero updated to the current night skyline.",
    ] },
    "v4.9.0": { title: "Heung Shing After Dark", items: [
      "A dusk ramp: every model gains a fourth, half-lit baked texture (532 night textures in all). At the swap after sunset the whole city shows street lamps only, then each building climbs lamps to half-lit to fully lit at its own minutes, everyone lit within about two and a half hours; the 23:00 fade steps down the same way. The small hours are darker for real: the night deepens from 23:00, is darkest 00:30-04:30 and eases back before 05:30.",
      "The clock no longer follows the frame rate: it used Phaser's smoothed frame time, which is clamped while the window is unfocused or the frame rate is recovering after a load, so the clock crawled and then \"sped up\" on its own; it now uses real frame time and is an exact 1x at any frame rate, and the topbar buttons follow the speed reset on load. A city loaded after dark pre-fetches its night art and is lit at once; a building built or redeveloped after dark is dressed on the next tick. The ice cream van clocks off from 23:00 to 06:00.",
      "Nineteen new gameplay screenshots with captions in four languages, and the game descriptions on GitHub and on this site rewritten for the current version.",
    ] },
    "v4.8.0": { title: "Time Flies", items: [
      "A displayed day is now a calendar month. The sky and the calendar used to run apart, so one displayed day swept 108-180 calendar days: council bills came due before dusk and a bus completed a month of service by noon. The calendar is now derived from the day/night clock, with real month lengths (February 28 or 29, Gregorian leap years), so a year is exactly 96 real minutes. Council resolutions are priced as months of income (halved, floored at $2,000 a month); bus timetables, maintenance, breakdowns and commuter accrual all run on displayed time; the drone show is every three months at 20:00, thirty minutes each, cancelled under a Signal 8 or higher.",
      "Every building keeps its own hours after dark. Each model gains a third baked texture with the street lamps and no lit windows (133 models, 399 textures). At dusk 70% of homes, 50% of offices and 30% of industry show the evening-peak texture and the rest the deep one, landmarks stay lit; between 23:00 and 01:00 the peak buildings drop to deep one at a time; from 01:00 to 03:00 half the city goes to street lamps only, and early risers switch a few windows back on between 05:30 and 06:00. Hospitals, police, fire and ambulance stations stay fully lit all night.",
    ] },
    "v4.7.0": { title: "Weather in Its Season", items: [
      "Weather now runs on the day/night clock. The calendar advances 108-180 days per displayed day, so calendar-day weather changed 60-180 times between sunrise and sunset. A condition now holds 5-11 displayed hours and persists 40% of the time, so a day sees two or three changes; pausing freezes the weather and the speed buttons scale it with the sky.",
      "Typhoons have a beginning and an end: one every 4-6 displayed days in season, lasting 18-36 displayed hours, with the signal stepping 1-3-8-9-10-8-3-1 and never chattering between 8 and 9. Rainstorm warnings are raised at once and lowered only once the rain has clearly eased, instead of flipping red/amber/red/black within an hour.",
      "Every fixed building lights up after dark: 58 newly calibrated models - services, landmarks, power plants, the container port and bus depot in all orientations, the parks, and the last industrial 3x3s - take baked night models from 70 to 133. Fixes fixed buildings never actually using their baked art; the airport's, nuclear plant's and port's beacons keep blinking through a lightweight beacon-only object.",
    ] },
    "v4.6.3": { title: "A City of Lit Windows", items: [
      "Fixed a redeveloped lot showing the wrong night texture (important - recommended for v4.6.0 through v4.6.2). Both the night texture and the light profile are looked up by the model filename the sprite remembers, and that was written once, when the building first went up; a lot that later redeveloped into a different model kept the old name. Packaged textures in one folder are not a uniform size, so the wrong one drawn at this model's scale rendered the building at double or half size with bare lot showing around it, and street lamps and windows landed where the other model's calibration had them. The saved record is authoritative now, and the swap keeps the sprite in step.",
      "Lit windows take their colour from the building's class - warm for homes, cool white for offices, amber for industry, pale blue for services - instead of one fixed warm tone. Street lamps stay warm sodium.",
      "18 more calibrated night models: the commercial 3x3 roster completed, all four 4x4, the 5x5, and the first industrial 1x1. Baked night models go from 54 to 70, 140 textures in total.",
    ] },
    "v4.6.2": { title: "A City of Lit Windows", items: [
      "14 newly calibrated night models: two 4x4 residentials, three 5x5 residentials, five 1x1 commercials and four 2x2 commercials. Baked night models go from 40 to 54, two textures each (evening and deep night), 108 in total.",
      "Commercial models take their light colour from the class picked during calibration - cool white for offices, warm amber for industrial, pale blue for services - rather than one colour for everything. Street lamps are still baked only when the whole pool fits inside the model's silhouette.",
      "Uncalibrated models keep the live glow path unchanged, and existing city saves stay fully compatible.",
    ] },
    "v4.6.1": { title: "A City of Lit Windows", items: [
      "Fixed buildings resolving to the wrong model (important - recommended for every v4.6.0 user). Baked night textures were being listed as models, so each one appeared three times. Model keys are assigned by discovery order, and every saved building resolves its art by that key: house2x2 went from 17 models to 51 with a night texture at the first slot, so an existing city silently swapped its buildings. Night variants are now filtered out on both the server and the client, with a regression test. Updating restores the correct models.",
    ] },
    "v4.6.0": { title: "A City of Lit Windows", items: [
      "Baked night textures: each of the 40 calibrated building models now ships two night variants (evening and deep night) that swap in automatically after dark. What lights up is the artwork's own windows - the calibrated grid is used as a mask to brighten the real glass rather than to paint rectangles over it, so frames, balconies and glazing all survive, with a soft warm halo around each lit window.",
      "Two tiers of night: deep night darkens facades further and lights far fewer windows, so the city visibly settles down in the small hours. Night itself is now two passes - a ground pass over terrain and roads only, and a thin atmosphere pass over everything - so a lit window is no longer crushed to grey by the night overlay. Overall night darkness is 0.45.",
      "Performance: the same dense night view renders in 12ms instead of 165ms. Street lamps are baked in, but only those whose glow falls entirely inside the model. Uncalibrated models keep the previous live glow, now with a camera-distance LOD. Light calibration data is keyed by filename, so it can no longer drift when model files are added or removed.",
    ] },
    "v4.5.0": { title: "The Light Boat Sails Clear", items: [
      "Building texture optimisation: ordinary building models drop from 1024² to 512², while large landmarks (airport, cultural centre, container port, and the like) stay at 1024². GPU texture memory falls by about 62% (roughly 680 MB to 260 MB) and a city save now loads in about 1.7s instead of 3.5s, with no visible quality loss at normal zoom. The original PNG masters are kept.",
      "Night building-lights toggle: a new 'Night building lights (lit windows / lamps)' entry in the View menu, independent of 'Dynamic lighting'. Turning it off clears the existing glow immediately and costs nothing per frame afterwards - handy for weaker machines or a city of several hundred thousand people. The setting is remembered; available in Traditional Chinese, English and Japanese.",
      "Asset pipeline: the release-asset dimension cap defaults to 512 instead of 1024, with a per-folder landmark exception; the release verifier now records each entry's resolution. Existing saves are fully compatible - no migration needed.",
    ] },
    "v4.4.0": { title: "As the City Lights Come On", items: [
      "Game-clock day/night cycle: sky colour and directional sunlight now follow in-game time (about one minute per day at the 8x display speed), driven by the Hong Kong Observatory's per-day sunrise, sunset and twilight data for 2026. Daylight, dusk, nightfall and deep night each get their own palette. Toggle it from the View menu ('Dynamic lighting').",
      "Night sky, stars and moon: a violet-blue night overlay after dark; stars visible only on clear nights; a moon that changes phase and tracks east to west across the sky.",
      "Time-of-day traffic: ambient traffic rises and falls over the day - heaviest at the morning and evening commute, sparsest late at night.",
      "Night vehicle lamps: all 19 vehicle models now carry two headlamps and two tail lamps that fade in after dark or in heavy rain, each pinned to a position calibrated against its own four-view art so they no longer drift through turns.",
      "Bus interior lights: double-deckers get one fluorescent tube per deck, glowing warm-white through the windows at night.",
      "Performance: the lamps cost nothing in daylight - they're only computed at night or in a rainstorm - and the per-tile light strength is calculated once per frame, not once per vehicle.",
    ] },
    "v4.3.1": { title: "Glimmering Fishing Lights", items: [
      "Fixed the Bus DLC's blocked opening economy: company start-up capital rises from $600 to $6,000, enough to build the required $4,000 depot, create a route, buy two standard double-deckers, and retain $1,440 in working capital.",
      "Existing saves with an already-founded bus company automatically receive the $5,400 difference once on load. Restarting, loading repeatedly, or toggling the DLC cannot apply the correction twice.",
    ] },
    "v4.3.0": { title: "Glimmering Fishing Lights", items: [
      "Added ambient sea-surface flow: open water (ocean/lakes) now shows a moving wave texture that scales through five tiers with wind speed (typhoon signal as a floor) - a gentle ripple in calm weather, building to visibly rough, fast-moving waves at Signal 8 and above. Toggle it independently from the View menu ('Sea surface flow effect').",
      "Added sunset glitter: on clear days, as the sun's cycle nears sunset, the water surface picks up small white-hot, gold-rimmed glints - a few brighter 'hero' sparkles even carry a thin cross-shaped flare - like real sunlight catching ripples.",
      "Added rain ripples: while it's raining, open water periodically shows expanding oval ripples (matching the map's 2:1 isometric proportions), with density scaling up with rain intensity - light under a shower, dense enough to cover the water under a black rainstorm or Signal 8+.",
      "Added a Hong Kong 18-district auto-naming system: bus stops without a custom name are automatically named after their district (with a direction/pier-style suffix), and can still be renamed manually at any time; the minimap's residential overview now labels the real district names too.",
      "Fixed a bug where only the first connected transport depot was ever treated as 'active' - every connected depot now activates correctly. Also fixed a terrain-editing bug where painting a bare-land debris tile's neighbour to water left the abandoned vehicle/container pile stranded on the water instead of disappearing with it.",
    ] },
    "v4.2.0": { title: "Mist-Locked City", items: [
      "Added dynamic lighting: on clear weather, a direction-aware sun tint sweeps across the sky on a real-time cycle decoupled from the compressed in-game calendar - slowly moving from a golden east at sunrise, through neutral overhead light, to an orange sunset in the west. Toggle it anytime from the View menu.",
      "All-weather cloud cover: clouds used to only appear on cloudy days - now they drift across the sky in every weather condition, with density and tint scaling across five tiers (clear is lightest, cloudy is moderate, rain thickens it, and black rainstorm/severe typhoon signals turn it into a dark grey overcast deck). Clouds drift on their own, and fade out smoothly above 1.2x zoom - like descending through the cloud layer - reappearing as you zoom back out.",
      "Traffic performance and visibility range improvements: rewrote the per-frame scan logic behind transport/traffic/vessel visuals to cut computation significantly; ambient traffic now starts appearing at 1x zoom instead of 1.4x; fixed a bug where ambient traffic vanished entirely at high zoom (above 2x).",
      "Speed buttons relabeled: the old 0.15x/0.5x/1x/2x tiers now display as 1x/2x/4x/8x for more intuitive numbers; new and loaded cities still default to the same pacing as before (the tier now labeled 1x).",
      "Removed roughly 53MB of art assets that were never actually referenced by the app (duplicate textures, leftover terrain art, etc.), shrinking install size.",
    ] },
    "v4.1.0": { title: "Green Hills, Clear Waters", items: [
      "Added a derelict bare-land scene: large flat grass regions now grow patches of dirt, and dirt tiles have a 10% chance of spawning an abandoned vehicle or shipping-container pile, sized to match the game's real vehicle models and randomly offset within the tile. Dirt only grows debris - it never grows trees.",
      "Debris now self-heals just like trees: once its tile gets built on, rezoned, or paved over, the debris vanishes automatically on the next simulation tick; the bulldozer tool also clears debris instantly while leaving the dirt patch underneath intact.",
      "Replaced the entire terrain tileset with a new 'natural' art style (grass, beach, river, hills, roads, etc.), and fixed a hill-tile height mismatch that produced a visible staircase seam on slopes.",
      "Restored bus-stop deceleration/acceleration animation, bus stops can now be placed on a single side of the road and buses opportunistically pick up riders at any stop along their route, and fares now show a TTD-style floating \"+$\" popup; redesigned the vehicle tracker window into a collapsed side-tab layout (passengers/condition/route).",
      "Fixed buses visually overlapping ambient traffic; optimized pollution and budget calculations for smoother long-running large cities.",
    ] },
    "v4.0.0": { title: "The Heung Shing Bus Company", items: [
      "New Transport Mode: click the CITY GUIDE header in the top-left to switch between city building and running your own bus company - same map, same clock, but the toolset and interface swap to six independent, draggable windows (Routes, Fleet, Demand, Depot, Finances, Company), each toggled from the topbar.",
      "The bus company keeps its own treasury (founded with $600 in start-up capital), fully separate from city hall's budget. Buses are bought individually at a depot (two classes, $210-$280), each depot holds only 12 vehicles, buses need periodic servicing the longer they run, and three consecutive losing months auto-suspends every route.",
      "Buses now run a real per-vehicle simulation: each bus actually drives its route, picks up and drops off riders, and earns fares credited in real time - no more formula estimates. Bus stops show live waiting-passenger counts, and clicking any moving bus opens its own live tracking window with a real camera following it.",
      "A well-run route delivers four real effects to the surrounding area: eases traffic congestion, raises commercial land value, boosts industrial labour demand, and raises happiness for residents of wealth tier H and below (the wealthiest UH households don't ride the bus).",
      "Fixed the city funds strip's MORE toggle appearing to get stuck open (the button itself shifted position when expanded, so a second click missed it); moved the zoom control to the top-right of the city view instead of crowding the rotate/mute buttons; and raised the ambient traffic vehicle count so busy cities read as busier.",
    ] },
    "v3.14.0": { title: "Space-Time Reset", items: [
      "New clock system: the calendar used to advance roughly every 7.5 days per simulation tick, and now advances one day at a time. Speed presets are now Pause/0.15x/0.5x/1x/2x (was 1x/2x/4x/Pause), always defaulting to 1x on a new or loaded city. 1x keeps the same pacing as before (~20 real seconds/game month, ~4 real minutes/game year); the heavy city simulation (economy, population growth, stock market, etc.) still runs about four times a month, unchanged - only weather (and typhoons) now update daily, so short-lived events like a signal 8 no longer blow through in a single blink.",
      "Slow-motion no longer slows down traffic: picking 0.15x/0.5x used to make every car, ship, and plane on the road crawl to a near-stop along with the clock. Vehicle speed is now floored at normal (1x) regardless of clock speed - only 2x actually speeds vehicles up - so slow-motion only changes how fast time passes, not how traffic looks.",
      "Added a bus-stop roadside decoration: place a shelter with a route sign ($20) on either side of a straight road, with the artwork automatically matching the correct shoulder for each of the four orientations.",
      "Fixed bus-stop depth-sort order: two of the four orientations used to have the shelter roof cover half the bus right as it arrived, only fixing itself once the bus rolled forward. All four orientations now render consistently per the road's own left-hand-traffic rule - the shoulder nearest the driving lane always stays in front of the vehicle, the far shoulder always stays behind it.",
    ] },
    "v3.13.0": { title: "Official Interviews", items: [
      "Added a signature interview quote for all ten officials/councillors: the Chief Executive, Financial Secretary, Police Commissioner, Observatory Director, Head of Leisure and Cultural Services, and the Free-Market, Democratic, Business, Religious, and Tourism councillors - each with their own personality quote, fully translated into Chinese, English, and Japanese.",
      "The \"Profile feature\" button now gives an immediate visual payoff: clicking it swaps the \"core belief\" quote box on the official's profile card to their interview quote (with a color highlight), then reverts after 6 seconds.",
      "Fixed a long-standing bug where the \"Profile feature\" button did nothing: it turned out to only push text into an internal array nothing in the game ever read, so unless AI news happened to be configured, clicking it had zero visible effect - no wonder it always seemed broken.",
    ] },
    "v3.12.0": { title: "Promo 2", items: [
      "Added a residential wealth-district system: the whole map is divided into a 16×16 grid, with each cell classified into Working-Class / Middle-Class / Wealthy / Ultra-Rich based on the average land value of nearby built housing, each tier carrying fixed L/M/H/UH spawn odds (Ultra-Rich is 70% UH / 30% H, Working-Class is 40% M / 60% L, etc.) - replacing the old per-tile quality-band system and the \"UH only at low density\" rule entirely.",
      "Ultra-Rich districts now need more than just land value: a nearby flagship park (Victoria Park-tier), a waterfront edge, or a landmark (temple, church, museum, stadium, etc.) is required to unlock. Conversely, proximity to industry, any power plant, the container port, or the airport caps a district at Middle-Class no matter how high land value climbs - no Wealthy or Ultra-Rich there.",
      "Added building \"massing\" variants (LD/MD/HD - low/medium/high-rise silhouettes), superimposed independently on top of wealth tier: low-density zones lean toward LD/MD art, high-density zones toward MD/HD, with HD guaranteed to never appear in a low-density zone.",
      "Fixed a bug where renaming buildings did nothing in the Electron desktop build: window.prompt() isn't implemented by Electron at all, so it silently did nothing. Switched to the app's own dialog (the same one \"Save As\" already uses), and fixed the same issue in \"Generate New Terrain\" and \"Save Terrain Preset.\"",
      "The news ticker now mixes in 10 nostalgic Heung Shing-style parody ads alongside city news, with roughly 1 in 3 ticker items being an ad.",
    ] },
    "v3.11.0": { title: "The Great Times", items: [
      "Added Monetary Authority government stock trading: unlocked once a Stock Exchange is built and the treasury exceeds $10M, letting you trade any listed stock directly from city funds. Trades move the live price (buying lifts it, selling depresses it), carry a 0.25% fee, and are capped at 15% ownership per stock so no single position can corner the market.",
      "Rebalanced the bull/bear market cycle: bear markets go from a rare, brief blip to a real phase on equal footing with bull and range markets. Company fundamentals now move with the cycle too, and both the HSI and every stock's fair value are bounded long-term so extended play sessions no longer drift toward astronomical numbers.",
      "Government market rescues, large buys, and big trading profits or losses now make front-page news, with two new illustrated news images (market rally / government trading loss).",
      "Rebalanced spawn odds for residential and commercial buildings citywide: fixed a bug where the 2x2 \"villa\" UH mansion models could never appear in low-density zones (they now spawn alongside the existing 3x3 \"estate\" variant), substantially raised how often 4x4/5x5 towers appear, and toned down a handful of oversized 2x2 H-tier towers so they no longer dominate the skyline.",
      "Added low-density estate redevelopment: when every house in a full 3x3 block of low-density village houses independently clears the strict UH mansion bar, the whole block now has a chance to redevelop into a single UH mansion estate in one go.",
    ] },
    "v3.10.0": { title: "Temple Street Claypot Rice", items: [
      "Mature-city simulation performance work: reworked the residential/commercial/industrial simulation hot paths, and moved autosaves to run in the background - both cut stutter in cities that have been played for a long time.",
      "Backfilled 300 long-missing Japanese translations: the entire Legislative Council system (member profiles, policy positions, stat-driven remarks), newspaper \"extra edition\" popups, the Stock Exchange window, typhoon signal news and the weather bar, and a handful of policies/buildings/tools - these had all been silently falling back to English in the Japanese build. Added a regression test so a future gap like this fails CI instead of shipping quietly.",
      "Fixed the performance test mode (`?performance=1`) popping its panel open automatically - it now collects data silently in the background, and the panel only opens on a deliberate click.",
      "Added four-language support to the website (Hong Kong Chinese / Taiwan Chinese / English / Japanese) and a brand-new in-depth Game Guide page covering zoning density, the economy, the Legislative Council, weather/typhoons, special-building unlocks and transport.",
      "Refreshed the website's screenshot gallery with new shots of the airport in action, street traffic, the Heung Shing Forum, a Legislative Council resolution debate, city renaming, and a night-time street market scene in the Temple Street style.",
    ] },
    "v3.9.0": { title: "Good Home", items: [
      "Redesigned residential and commercial building spawn odds to match Hong Kong's real housing policy: public/mass housing (L) becomes the majority in medium/high-density areas, private housing (M) is secondary, and luxury/Grade-A office (H) becomes a genuine minority again.",
      "Added a permanent low-density planning lock: once a plot is zoned low-density residential, it can never be rezoned medium/high density again, even after demolishing and rebuilding - preserving the village-house/villa character of low-density districts.",
      "Fixed the low-density 3x3 estate-lot exception, and added a large-lot priority scan so 5x5 residential towers no longer get starved out by smaller buildings around them.",
      "Added two brand-new street-market scene models (wet-market style) and one mixed-retail tower model to the commercial zone, alongside a matching rebalance of commercial spawn odds.",
    ] },
    "v3.8.1": { title: "Skyfall - Stability Update", items: [
      "Recalibrated all four container-ship berth positions (ll/lr/ul/ur): the previous version's aircraft flight-curve rework had unintentionally bundled in a calibration drift, moving berths away from the verified v3.7.2 positions.",
      "Fixed “Auto-replace aged power plants” not applying to nuclear plants: the replacement-cost and display-name lookups only recognised coal and solar, so nuclear plants were always abandoned at end of life instead of being replaced.",
    ] },
    "v3.8.0": { title: "Skyfall", items: [
      "Added complete airport aircraft activity: two airlines' four-direction aircraft approach, land, taxi to their gate, depart and take off along curved flight paths, with landing/takeoff sound effects.",
      "Each airport has six calibrated gates, averaging three to four concurrent aircraft; the runway allows only one aircraft movement at a time, and routes still align precisely with the airport after rotating the map.",
      "Signal 8 or above suspends new flights and gate departures - parked aircraft stay at the airport, while flights already in motion safely complete their current leg.",
      "Signal 8 or above immediately halts and removes buses/minibuses from the roads, while taxis, cars, trucks and vans keep running.",
      "Recalibrated container-ship berths, and moved aircraft/vessel routes to fixed metadata shipped with the game; the download site also got a new icon.",
    ] },
    "v3.7.2": { title: "Container Port! - Stability Update", items: [
      "Fixed a stutter issue in large cities over long play sessions: residential tree/scenery scores are now recomputed once per game month and shared, instead of rescanning the whole map every tick.",
      "Added crash/hang auto-recovery: if the desktop app detects the game view has crashed or frozen for more than a few seconds, it now offers to reload instead of requiring a force-quit.",
      "Power shortages now affect city growth through residential/commercial/industrial demand instead of directly triggering land decline or cutting happiness.",
      "Added a close button to the hidden performance test panel, instead of needing the five-click gesture again to dismiss it.",
    ] },
    "v3.7.0": { title: "Container Port!", items: [
      "Added four-direction container-ship activity: ships enter port from off-screen along the coastline, berth in parallel, exchange cargo with a horn blast, then depart along their route.",
      "Calibrated ship centre, berth centre, offshore distance and layering individually for all four dock orientations - berthing position no longer drifts with map rotation.",
      "The final three tiles before berthing and first three tiles after departing stay parallel to the shore; open-sea routes follow real connected waterways.",
      "Added a route cache, on-screen visibility checks and deferred model loading to avoid repeated pathfinding, so off-screen ports add almost no computation cost.",
      "Added optional-colour bilingual city nameplates, and expanded viewport culling for buildings, trees and overlays to improve large-city performance.",
    ] },
    "v3.6.0": { title: "Che Kung Fortune Sticks", items: [
      "Added 18 original seven-character Heung Shing fortune sticks - six each of upper, middle and lower fortune; every Lunar New Year an official visits the temple to draw on the city's behalf.",
      "The draw is lightly weighted by economy, stock crashes and epidemics, and avoids the last three years' results; the outcome and city conditions at the time are saved, so reloading won't redraw.",
      "Each stick comes with full fortune text, an official government interpretation, the temple keeper's folksy take, and three deadpan-humour citizen reactions - posted to the forum and ticker only, no blocking pop-up.",
      "Added the “Industrial Building Revitalisation” policy, trading industrial demand, income and reduced pollution for heavier traffic near industrial zones.",
      "Added “National Manufacturing 20XX” (requires the Science Development Act first), plus delayed news about temporary stage rigs, public subsidies and research awards.",
      "Forum sections now pin the latest news and cap at 15 posts each; added a rare secondary-school lab explosion event.",
    ] },
    "v3.5.0": { title: "Dreamy Ice Cream Truck", items: [
      "On clear or cloudy days, ice cream trucks randomly visit primary schools, secondary schools, tertiary colleges, universities, and genuinely tourist-attracting landmarks.",
      "Trucks drive in from outside the current zoomed view, follow roads to their target, and pick the pavement on the same side as the building per Hong Kong's left-hand traffic.",
      "Arrival and departure now use a forward-leaning curve that naturally hugs the kerb, plays the truck's jingle, then merges back into traffic and exits the current view.",
      "Truck jingle audio mixes with other city ambience and follows ambient volume, camera distance and the game's pause state.",
      "Saves now record map centre, zoom level and rotation, so reloading no longer resets the camera; old saves still load fine.",
      "Removed repetitive population-growth toast notifications; important alerts like special-building unlocks are unaffected.",
    ] },
    "v3.4.0": { title: "Visible Traffic, Hong Kong Left-Hand Driving & Hill/Bridge Road Update", items: [
      "Added 19 vehicle models across buses, cars, minibuses, taxis, trucks and vans - 76 direction sprites in total, each sized to its real-world proportions.",
      "Traffic density is weighted by visible-area load, using Hong Kong left-hand driving, separated bidirectional lanes, curved intersection turns and safe following distance.",
      "Vehicles drive continuously across elevated roads, ordinary slopes, ridgelines, bridge ramps and bridge decks - slowing uphill, and keeping correct height/heading downhill or while rotating the camera.",
      "Vehicles only load once zoomed past a threshold, and clear out when zoomed out or off-screen; off-screen roads never build or render traffic.",
      "Added terrain viewport culling, batched spawning, bounded segment transfers, staggered texture loading and batched depth updates to improve performance when loading or panning large cities.",
      "Traffic is a purely visual layer - it doesn't change city economics, the traffic map or the save format, so old cities load unchanged.",
    ] },
    "v3.3.0": { title: "Major Projects, City News & Special-Building Unlock Update", items: [
      "Ocean Park is now an 8×8 council project gated by population, income, surplus and economy index; the airport and other major projects keep a footprint fallback for old saves.",
      "Added forum images/news for airport approval, Ocean Park events and stock crashes; Signal 8 or above now generates storm-shelter and flooding posts named after the typhoon and the Observatory director.",
      "Celebrity visits, concerts, penguin conservation, church and university news now require the relevant building to actually exist.",
      "Re-enabled the Science Park model with a two-stage safe-load path; improved industrial model categorisation and texture-failure protection.",
      "Fixed container-port beach coastlines, duplicate shorelines and rotation direction; shoreline tiles now use an index instead of scanning tens of millions of cells on rotation in large cities.",
      "Added a complete special-building unlock manual, in-game help and a member-styled first-unlock ticker announcement.",
    ] },
    "v3.2.0": { title: "New City Skyline, Residential/Commercial Tiers & the Rose Garden Project", items: [
      "Residential and commercial models gained L/M/H/UH tiers, forming more layered neighbourhoods and commercial cores based on land value, scenery, environment, economy, health and city amenities.",
      "Luxury housing only appears in qualifying low-density residential zones; world-class skyscrapers only appear in high-density commercial zones with a stock exchange, airport and strong business environment.",
      "The new airport arrives as a 12×12 “Rose Garden Project”, unlocked only after passing population, fiscal and economic conditions plus council approval.",
      "Reorganised public service, leisure/culture and landmark menus; university, community college, police and fire station models now cycle in sequence for map variety.",
      "Overhauled isometric anchors, the 4×4 container-port model and the lossless WebP release pipeline, improving zoom aliasing, texture stability and desktop package size.",
    ] },
    "v3.1.8": { title: "Fixed Widespread Terrain-Height Corruption After Switching Language", items: [
      "The built-in city-terrain preview now only returns preview data, instead of writing preview heights (e.g. Taipei's) into the city actually being played.",
      "Switching between English, Traditional Chinese or Japanese after entering the game no longer refreshes the hidden landing-screen terrain preview in the background.",
      "Added a terrain-preview isolation regression test to guarantee new games still build heights normally while the preview can never contaminate the live map.",
    ] },
    "v3.1.7": { title: "Fixed Bill-Outcome News Images and Cleaned Up Dead Model Loads", items: [
      "News about a bill's effect three months after passage now uses the <code>UI/news/*.webp</code> images that actually exist in the package, with a unified path before the popup shows - fixing broken images in the DMG and EXE builds.",
      "Removed the startup load request for 78 deleted <code>Models/PNG/buildingTiles_*.png</code> models and related unused legacy placement/catalogue code, stopping the console from filling with 404s.",
      "Cleaned up dead commercial-building fallback filenames and verified every startup and fallback model path has a matching file.",
    ] },
    "v3.1.3": { title: "Fixed Broken Forum Images and Reduced Post Frequency", items: [
      "15 forum “special event” images (typhoons, rainstorms, academic rankings, has-been pop stars, free ice cream, Heung Shing light shows, etc.) still pointed at the old pre-migration .png paths (files had since moved to .webp) and all showed broken. Fixed every path, and post-creation image validation now uses the same logic, so it can no longer silently block an already-fixed path.",
      "The forum used to post something new every game month even with nothing going on, which grew tedious and slowed the game over time. Now it only posts within the month when something genuinely happened (typhoon, new policy, a stat crossing a threshold, seasonal topics, etc.); otherwise it tops up with a chit-chat post at most every 3 months.",
    ] },
    "v3.1.2": { title: "AI News Gained a Three-Strikes Auto-Disable Safeguard", items: [
      "When the AI news service was temporarily unavailable (e.g. quota exhausted), the forum used to keep retrying every post with no generated comment yet, firing off a burst of requests in a short time and dragging down image/audio loading with it.",
      "Ticker news, Legislative Council character news and forum comments now share one “three strikes” mechanism: three consecutive failures auto-disables the whole AI news service and shows a notice, instead of each retrying forever and slowing down the whole game.",
      "Re-enabling AI news in Settings immediately runs a test generation, also protected by the same three-strikes rule - three more consecutive failures disables it again.",
    ] },
    "v3.1.1": { title: "Fixed Broken Forum News Images", items: [
      "Images in the forum and news popups 404'd in v3.1.0 - the missing image files have been restored and should all display correctly now.",
    ] },
    "v3.1.0": { title: "Redesigned Legislative Chamber and AI-Generated Heung Shing Forum Comments", items: [
      "Bills and ordinances moved from one long list to collapsible categories: Fiscal & Economic, Public Safety & Transport, Environment & Urban Planning, Education & Research, Social Welfare, Governance Reform, plus a separate Special Resolutions (one-off funding) category.",
      "Every bill and resolution now shows the sponsoring official or member's portrait; the chamber view uses a real-photo background, and motions show a progress stage once they reach a vote.",
      "Official expert opinions and member positions moved from a plain vertical list to alternating left/right debate-style cards.",
      "Heung Shing forum comments now support AI generation - 2-3 from netizens, 1-2 from officials - fixing a token-truncation bug that kept comments from generating, with an automatic fallback that avoids unstable models.",
      "Music volume and the new ambient city-noise volume now remember their last setting; the weather visual-effects toggle still defaults to on.",
      "Reorganised the top-bar menu, splitting view and settings, and removed the speed button that duplicated the top bar.",
    ] },
    "v3.0.0": { title: "Legislative Council System, AI Character News & Typhoon Signal Weather Rebuild", items: [
      "Added the Legislative Council: ten named officials and members who react to real city data like tax rate, public safety, pollution and healthcare, and can be renamed.",
      "AI news gained “character news”: policy reactions from officials and members, on-demand character interviews, and typhoon-signal announcements from the Observatory director - every AI feature has a rule-based fallback.",
      "Typhoons now use a real Northwest Pacific naming list (Chinese/Japanese side by side), with signals rising and falling based on simulated wind speed through a realistic 1→3→8→(9→10)→8→3→1 progression; rainstorm warnings follow the Observatory's rainfall thresholds across amber/red/black tiers.",
      "Added a weather status bar up top (temperature, humidity, signal badge), plus rain particles and thunder/lightning effects that scale with wind and rain intensity; visual effects can be disabled in Settings for older hardware.",
      "The Legislative Council opening and the Stock Exchange's first trading day, plus Signal 8 or above, now trigger a newspaper-style “extra edition” front page popup.",
      "Added Hong Kong-style ambient district soundscape: zooming into commercial/mixed-use areas brings up urban white noise, zooming into pure residential areas returns to a quiet residential mood, and weather layers in rain or storm sound effects.",
    ] },
    "v2.0.0": { title: "Cloud AI District News and City Life Simulation", items: [
      "Added optional Ollama Cloud AI news, writing city events as “Heung Shing Express” bulletins in a local Hong Kong editorial voice.",
      "Added weather, rainstorm and typhoon stages plus citizen activity, tied into traffic, the economy and news content.",
      "Added player-named Hong Kong-style bilingual district signage; each district's traffic, education, healthcare, pollution, land value and population now feed local news.",
      "The API key is never bundled with GitHub or the installer - players enter it once after installing, and it's stored securely by the system.",
      "Sign renaming, placement, removal and display settings gained safe autosave; save format bumped to version 12.",
    ] },
    "v1.1.0": { title: "Traffic Index System and Info-Map Integration", items: [
      "Added traffic index simulation and a traffic overlay map.",
      "Heavy congestion now lowers residential and commercial demand and affects the city development score.",
      "The City Hall menu now bundles every overlay into a single info-map window.",
    ] },
    "v1.0.5": { title: "First Windows Auto-Update Release", items: [
      "Added automatic update checks, background downloads and a restart-to-apply flow for the Windows desktop build.",
      "Unsigned macOS builds now show an update notice and can open the download page directly for a manual update.",
      "Releases now also upload Windows updater metadata, including <code>latest.yml</code> and the setup blockmap.",
      "The site's download stats now only count public download files, excluding updater metadata.",
    ] },
    "v1.0.4": { title: "Healthcare System, Load Fix & Better Large-Building Rendering", items: [
      "Added hospitals, a health index, life expectancy, healthcare coverage and a first version of the health overlay map.",
      "Added an initial epidemic system, healthcare capacity and public-health policies, including a smoking ban and a school health programme.",
      "Fixed the city-load wait flow to prevent load failures when the landing site or game scene wasn't ready yet.",
      "Switched to depth-band fallbacks for terrain, roads, buildings and effect ordering, fixing large 4x4 buildings getting hidden under the ground layer.",
    ] },
    "v1.0.3": { title: "Desktop Installer Sync", items: [
      "Now offers separate macOS Apple Silicon and macOS Intel DMGs.",
      "Synced Windows installer and portable download links.",
      "Updated the release process docs to support a single combined update of the game, website and installers going forward.",
    ] },
  },
  ja: {
    "v6.4.3": {"title":"ご乗車ください","items":["ウェブ版で区画を指定できない不具合を修正：表示された密度メニューで低・中・高密度を選んでも密度が変わるだけでツールが切り替わらず、地図をクリックすると前のツール（送電線など）のままでした。密度・住宅の種類・工業の種類を選ぶと、その区画ツールに切り替わるようになりました。", "iPad などの大型タブレットでパソコン版の画面のまま住宅区をタップすると、密度メニューが開いてすぐ閉じる問題を修正しました。", "密度メニューと公園メニューはクリックで開き、もう一度クリックで閉じるようになりました。ほかの場所のクリックや Esc でも閉じます。マウスを重ねるだけで開閉したり部署が切り替わったりすることはなくなりました。"]},
    "v6.4.2": {"title":"ご乗車ください","items":["軽鉄にも購入一覧：路線カードの「車両追加…」で開き、バスと同じく各車種の縮小画像付き。選んだ車種は大きく表示（クリックで向きを変更）、年式・価格・定員・保守費・保有両数を表示します。", "全7車種、定員・価格・保守費はそれぞれ異なります：第1期 Comeng と第2期 川崎（登場時の橙）、第1期 Comeng・第2期 川崎・第3期 Goninan（九広鉄道塗装）、第4期と更新第1期（港鉄塗装、ドア2組）。速度は共通。保存済みの街の軽鉄は第1期 Comeng（登場時の橙）になり、性能は以前と同じです。", "軽鉄のドアは片側だけ：2両編成では2両目を左右反転して描き、両方のドアが同じ側に揃います。終点で折り返した後もドアは歩道側を向きます。"]},
    "v6.4.1": {"title":"ご乗車ください","items":["バスの比率：九巴赤白・新巴二階建て・龍運エアポートバス・中巴冷房バス（白・クリーム）は実車の比率で描かれ、道路で細長すぎました。全長・車幅・車高を九巴二階建てに合わせ、九巴赤白と新巴は車幅をさらに少し細くしました。新巴新型・九巴旧型・中巴旧型は変更なし。","比率を変えたバスのヘッドライトとテールライトを新しい車体に合わせて配置し直しました。"]},
    "v6.4.0": {"title":"ご乗車ください","items":["車庫の「バス購入」が OpenTTD 風の一覧に。各車種に縮小画像があり、選んだ車種は右に大きく表示（クリックで向きを変更）。価格・定員・最高速度・月間乗客上限・運行費・車体・保有台数を表示し、並べ替えもできます。", "路線カードの「＋増車…」は同じ一覧をその路線向けに開きます。購入したバスはすぐ運行し、その路線の標準車種になります。", "全10車種、定員・速度・価格・運行費はそれぞれ異なります：九巴二階建て、城巴急行、新巴二階建て、九巴旧型と中巴旧型（安いが小さく遅い）、九巴赤白、中巴冷房バス白とクリーム、龍運エアポートバス（最速）、新巴新型（定員最多）。中巴旧型と中巴冷房クリームは塗装が2種類。", "会社のバスは道路でも自分の車種の姿で走り、定員と速度も車種どおり。新しいバスは夜にヘッドライトとテールライトが点き、車内蛍光灯は点かなくなりました。バス情報に車種名・定員・最高速度を表示。"]},
    "v6.3.3": {"title":"バナナ・ユア・グァバ","items":["マップの周りの景観は各辺の隣接地区で決まります：元朗・天水圍の先は田畑・養魚池・村、上水の先は農地、西貢・大嶼山・南丫島の先は郊外の森、観塘・油尖旺などの市街地ではマップの奥に街が続きます。マップのすぐ外は端にあるものを引き継ぎます。","田畑は菜園・新芽・耕した土・耕作放棄地、養魚池には土手と照り返し。村は丁屋で、大きな村には祠堂があり、道路や線路沿いに集まります。奥の街は外へ行くほど低く霞に溶け、夜は元の建物と同じく灯がともります。","地上の地下鉄・ライトレールの線路はマップの端から外へ延びます。外へ延びる道路は土手のように浮かず、平らに敷かれます。","視点はマップのひし形の中だけを動き、端や角で止まります。夜はマップの暗さと1マスずつそろい、別の大きさのマップに変えた後も夜にマップ全体が暗くなりません。"]},
    "v6.3.2": {"title":"バナナ・ユア・グァバ","items":["夜、マップの周辺景観もマップと一緒に暗くなるようになりました：明かりのない郊外（元朗など）は夜になるとほぼ真っ暗ですが、周辺の地帯・手前の木・遠景は明るいままでした。周辺はマップの端と同じ暗さから始まり、郊外の暗さへなめらかにつながります。手前の木と遠い山は夜空を背にしたシルエットに。空はそのままです。"]},
    "v6.3.1": {"title":"バナナ・ユア・グァバ","items":["マップが宙に浮かなくなりました：周囲に幅16マスの「周辺景観」を追加（建設不可・シミュレーション対象外）。マップの端に合わせて海・草地・森が続き、マップの外へ抜ける道路（「元朗方面」など）はそのまま延びていきます。","マップの奥には遠景：手前の森、鉄塔の立つ丘、遠い山並み、海側には島の浮かぶ海岸。ビクトリア・ハーバー周辺の地区では対岸に摩天楼が見え、夜は灯がともります。","すべてがなめらかにつながります：周辺はマップの端と同じ濃さ・木の多さから始まり、外へ行くほど霞んで地平線の色に溶け込みます。空と雲も等角の向きに合わせ、夕焼け・夜・雨・台風で変化。手前の端の盛り上がった地形は岩の断面から草の斜面に。","軽い負荷：マップが画面を埋めているときは描画せず、木は区画ごとに必要なときだけ作成。ブラウザー版の互換モードと香港全域モードでは表示されません。"]},
    "v6.3.0": {"title":"バナナ・ユア・グァバ","items":["中国語を「香港中国語」と「台湾中国語」の2言語に分けました。設定またはメニューの「言語」で切り替えられます。","台湾中国語は逐語変換ではありません。画面、チュートリアル、「18区をめぐる」のシナリオ、香城掲示板、新聞、議会、勲章、おみくじ、恋人たちの物語まで、すべて台湾の言い回しで書き直しました。かつて台湾で香港映画を吹き替えたときのローカライズのように（「香蕉你個芭樂」はそこから生まれた言葉です）。一般的な語は台湾の言い方に（巴士→公車、的士→計程車）、香港の固有名詞はそのまま（九巴、スターフェリー、地名）。","初回起動時は端末の言語に合わせます：ブラウザー版はブラウザーの言語、PC版はシステムの言語（香港・マカオ・広東語→香港中国語、台湾→台湾中国語、日本語→日本語、その他→English）。一度自分で選んだ言語はそのまま使われます。","英語版・日本語版で抜けていた89件の翻訳を追加。スマートフォンで地図を選ぶ前に「地図」パネルを開くとエラーになる問題を修正。"]},
    "v6.2.13": {"title":"高架の下で","items":["マップの外の空が単色ではなくなりました：天頂から地平線へのグラデーションと、ゆっくり流れる雲。昼は青空と白い雲、日没はコーラル、夕暮れは紫。天気が悪いほど雲が増え、灰色で暗く。マップが画面を埋めているときは描画しないので、負荷はほとんどありません。","スマートフォン版がベータを卒業：ベータ表示を削除。ニュース帯は流れる電光掲示板になり、タップで香城掲示板を開きます。保存した都市はカード表示になり、左右が切れなくなりました。","「18区をめぐる」で都市から章マップを開くと、都市を離れて全画面で表示。都市を開く前は新しいバージョンを確認なしで更新します。"]},
    "v6.2.12": {"title":"高架の下で","items":["電停・地下鉄駅・埠頭・軽鉄駅に専用の標識：路面電車の緑地に両方向の停留所番号（01E／04W）、地下鉄のモザイクタイルの壁（太子は紫、尖沙咀は黄、実在の17駅は本来の色）、昔の埠頭の毛筆の扁額と「往 X」航路板、軽鉄の紺色のホーム標識と路線番号。バス停標識と同じく、交通モードで1x以上に拡大すると表示されます。","駅は所在地の地名に（「地下鉄駅 3」ではなく）、同じ場所に2～3駅あれば（北）（南）または（西）（東）を付けます。名前を空欄にすると地名に戻ります。","軽鉄の路線番号は両端の距離で5・6・7番台（505・610・705から）、重複しません。"]},
    "v6.2.11": {"title":"高架の下で","items":["交通モードに新しいバス停標識：KMBの赤い丸型かCitybusの黄色い縦長（設定 → バス停標識のデザイン）。経由する路線を表示し、高層ビルの後ろでも見えます。路線標識で停留所を追加・削除、停留所名をクリックで名前を変更。","実景マップ（24のプリセット、香港実景、香港全域）は地政総署の実在の地名・団地名212か所を使用：ビクトリア・ハーバーの両岸に中環と尖沙咀、停留所の自動名も実在の地名に。","ブラウザー版でスマートフォンの描画が止まったら、保存して互換モード（Canvas）で開き直し、再読み込みを繰り返さないように。スマートフォンで新しい都市を作るときにキーボードがすぐ出なくなりました。"]},
    "v6.2.10": {"title":"高架の下で","items":["スマートフォンで大都市がなめらかに：画面内の物だけを描画、エミュレーションでフレームレート 4 → 7、最高速度時のメモリのゴミを約3分の1削減。","スマートフォンの祭りの飾りは半分の解像度（旧正月の花市 120 → 30 MB）。ドラゴンボートの櫂の音とアイスクリーム車はストリーミング、雷はモノラルに。","最悪の夜（夜・祭り・台風・すべての音・最高速度）：一般的なスマートフォン 392 → 313 MB、旧機種 606 → 474 MB。"]},
    "v6.2.9": {"title":"高架の下で","items":["地下鉄と軽鉄の高架が海を越え（避風塘・フェリー桟橋付近・海沿いを除く）、相手の地上線路や路面電車の線路もまたげるように：2階分高く、線路上に橋脚なし、船やクルーズ船は下を通過。","スマートフォンのメモリを大幅節約：ブラウザー版の音楽・街の音・ドラゴンボートの音楽・銅鑼をストリーミング再生、地下鉄・軽鉄の画像は必要な分だけ読み込み、最高速度時のガベージを約4割削減。夜の大都市＋祭りで720 MBから384 MBに。","スマートフォンで高架駅の表示が遅い不具合を修正。ブラウザー版にクラッシュ対策：タブを隠すと保存、クラッシュや再読み込み後はプレイ中の都市に自動で戻ります。"]},
    "v6.2.8": {"title":"高架の下で","items":["3棟以上の公営団地には道路側の正面に冬菇亭（屋台村）：テラスに香城茶餐廳、柵・植え込み・食事中の住民、夜は球形街灯がともります。","タクシーの色を運輸署の営業区域に合わせて：香港島と九龍は赤のみ、新界タクシーの区域は緑が中心、青はランタオ島と空港だけ。","「18区をめぐる」の新しく始める章は第1章の1978年から1章ごとに1年ずつ、第18章は1995年。ストーリーと目標は変わりません。"]},
    "v6.2.7": {"title":"高架の下で","items":["スマートフォンの往復4車線に長さの制限なし：以前は高架道路扱いで最低9マス、今は1マスで2マス分を建設。","プレビューに2本の線を表示（海や軽鉄の線路に掛かると赤）。普通の道路と同じく坂も上り下り。","高台の中央分離帯を修正：花壇・柵・木が路面の下に沈んでいたのを路面の上に。"]},
    "v6.2.6": {"title":"高架の下で","items":["中央分離帯の生け垣を新しい花壇の絵に：縁石で囲んだ生け垣と赤・黄・ピンクの花、5種類の長さと両端の楕円形の花壇を道路ごとに組み合わせ、並木は花壇の中に。","ヤシの植え込みが増えました：沿道の区画の1割が中密度以上の商店・オフィスなら設置（以前は高密度の商業ビルが約2割必要）。","ブラウザー版の都市読み込みを安定化：セーブを選んでも反応しないことがある問題を修正。"]},
    "v6.2.5": {"title":"高架の下で","items":["道路ツールに「往復4車線」を追加：1回のドラッグで片側2車線の道路に。","2マス幅の道路（旧セーブも）の直線区間に中央分離帯を自動設置。沿道に合わせてヤシの植え込み・歩道柵・生け垣と並木・生け垣を選択し、端や交差点の1マス手前で止まるのでUターンも可能。路面電車・軽鉄の線路がある所には設けません。","分離帯には30 mごとに双頭のT字街灯、夜は両側の車線を照らします。","軽鉄の踏切で赤信号待ちの車が線路上と判定され、電車と車が互いを待って止まる不具合を修正。"]},
    "v6.2.4": {"title":"高架の下で","items":["車両が重ならなくなりました。車長と車間を保ち、交差点で横切る・曲がる車がいれば手前で待機。同じ路線のバスは1.25マス以上離れます。","終点ではバスと路面電車が停留所と平行に停まり、少し前に出て折り返し。2両の軽鉄は同じ線路に停まり編成ごと折り返します。","橋と海底トンネルが両端の間の交通を運ぶようになり、長い吊り橋の中央も車が通行。アンカレイジの突き抜けと橋下に浮く標識を修正。","運輸署の設計手冊に沿った門型方向標識を追加：高架道路・吊り橋・海底トンネル・区外連絡道路の手前に、車線ごとの中英併記パネル、夜間照明付き。"]},
    "v6.2.3": {"title":"高架の下で","items":["公営・居屋団地に交通が発生しない問題を修正。建物は左上のマスから2歩以内に道路がある場合だけ計算されていたため、団地の棟はすべて、街の人口の約2割も漏れていました。","交通は区画に最も近い道路から出入り（建設と同じ5マス以内）。団地の棟は団地周囲の道路を使用。太子の団地前の道路は0.05から0.51に。","街全体の交通指数は従来どおり（0.266 → 0.268）。「18区をめぐる」各章の初期の街は同じか少し低く、交通目標は難しくなりません。"]},
    "v6.2.2": {"title": "高架の下で", "items": ["スマートフォンは建物の画像をGPU圧縮（ASTC 6x6）のまま保持し、メモリーは9分の1に。太子の大都市と長い吊り橋でのピークは483 MBから284 MBに。", "スマートフォンがダウンロードする建物画像は136 MBから43.5 MBに。街がより速く開き、通信量も節約。", "ASTC非対応のスマートフォン、パソコン、デスクトップ版は従来の画像を使用。圧縮画像の読み込みに失敗した場合はすぐ従来の画像に切り替え。リリース前のメモリーチェックは両方を確認。", "ギャラリーに公営団地、高架道路、夕暮れと夜の吊り橋のスクリーンショットを追加。"]},
    "v6.2.1": {"title":"高架の下で","items":["スマートフォンのブラウザーでしばらく遊ぶと落ちる問題を修正。夜の大都市で全建物モデルの夜景画像4種類を解放せず、吊り橋もマスごとにケーブル画像を持っていました。太子の大都市と長い吊り橋でのピークは約1.2 GBから477 MBに。","ブラウザー版は画面内の建物だけ夜景画像を読み込み、予算を超えると解放。スマートフォンは夜景2種類を半分のサイズで使用。","吊り橋のケーブル・ハンガー・灯りを共有の小さな画像3枚で描画し、拡大してもくっきり。","リリース前のメモリーチェックを追加：ゲーム自身のテクスチャとヒープは合計500 MB以内。リリース名を【高架の下で】に変更。"]},
    "v6.2.0": {"title":"高架の下で","items":["パソコンとスマートフォンの道路ツールに高架道路と吊り橋を追加。両端4マスの坂道で4段上がり、道路・地上の地下鉄・軽鉄・水面を越えます。","橋上と橋下の車やバスはそれぞれの高さを走行。橋面の撤去後も下の道路や線路は残ります。","青馬大橋風の吊り橋は水面10マス以上に架けられ、主塔・ケーブル・夜間照明・水面の反射を備えます。","地上道路は軽鉄と踏切で交差できます。新しい橋の保存・読込に対応し、従来の橋のセーブも引き続き使えます。"]},
    "v6.1.3": {"title":"団地っ子","items":["屯門の一つ目の星で区外バスを数え漏らす問題を修正。区外停留所で乗車し、まだ街へ戻って降車していない乗客も載客の実績として数えます。","リアルタイムの区外乗客数も正しく反映。空の路線と運休路線は引き続き対象外で、同一路線を重複して数えません。","載客路線5本・うち区外3本で月末に星を獲得し、セーブ再読込後も路線を認識することを確認。"]},
    "v6.1.2": {"title":"団地っ子","items":["工業ツールに「一般工業区／サイエンスパーク区」を追加。パソコン・スマートフォンから直接指定でき、2×2マス以上の敷地に研究施設だけが建ちます。","一般工業の需要に住民の消費・商業の供給網・雇用を反映。研究需要は教育と研究政策で増え、最初のパークがなくても計算し、供給過剰で下がります。","高等教育80%で一般工業が自然に転換する仕組みを維持。サイエンスパークはレベルが上下しても研究施設を保ちます。","第2章の二つ目の星に必要なバス月間乗客を3,000人から1,500人へ。直接指定して建てたパークも研究施設と雇用300人の目標に数え、月末に星を獲得できます。"]},
    "v6.1.1": {"title":"団地っ子","items":["スマートフォンで遊んでいるうちに落ちる問題を修正：ブラウザー版は再生した曲をすべてメモリに残していました（1曲65〜104 MB）。今は再生中の曲だけを残します。","新しい都市にUFOが現れると毎フレームエラーが出る問題を修正。"]},
    "v6.1.0": {"title":"団地っ子","items":["公営住宅区・居屋区をドラッグした範囲が1つの団地に。住宅委員会のように団地全体を計画し、棟の間に間隔、中央に中庭と公園。建たない空きマスは残りません。","公営団地は4棟でコミュニティセンター、6棟で街市、8棟で球技場。休憩用地は香港基準の1人1 m²。最初の2x2はバスケットコート。","1団地1デザイン、団地ごとに和諧式・Y型・旧長型を順に。斜面は段ごとに計画して斜面に植樹。8x8の公営住宅地は安泰邨の団地画像に。","ドラッグ中に計画図・棟数・人口を表示（パソコン・スマートフォン）。第1章は民間住宅のみ。"]},
    "v6.0.15": {"title":"18区をめぐる","items":["スマートフォンにライトレール：交通ページに線路（地上／高架）、駅、路線を追加。パソコン版と同じ操作。","開放前は条件を表示：人口15,000と立法会での【ライトレール建設出資】可決。第7章屯門のミッションカードにも記載。"]},
    "v6.0.14": {"title":"18区をめぐる","items":["スマートフォンのブルドーザーで地下鉄・路面電車・ライトレールの線路と駅を撤去可能に（駅、線路の順で道路は残る）。「地下」スイッチで地下鉄トンネルも撤去。","箱庭モードが香港全域マップでも $10億に。新しい都市は海ではなく陸地が見える位置から開始。","教育値は住宅のみを対象に：住宅のない区は「—」、都市平均は推移を表示。第5章の黄大仙廟に新キャラクター夏慧BB。"]},
    "v6.0.13": {"title":"18区をめぐる","items":["雨の夜が真っ暗にならなくなり、「表示」メニューに「🌙 夜の明るさ」（標準／明るめ／最も明るい）を追加。","新しい箱庭モード：都市と交通会社にそれぞれ $10億、最初からすべて解放、勲章は対象外。","シンさんがターバン姿の新しい顔に。17人の登場人物の名前を変更。"]},
    "v6.0.12": {"title":"18区をめぐる","items":["新しい都市で高密度の公営住宅・商業・工業地区を指定すると、空き地まで電力を消費し、石炭発電所が誤って過負荷となり全需要がマイナスになる問題を修正。空き地は送電接続のみで、建物ができてから電力を消費します。通常マップと香港全域の両方に適用。","公式サイトの累計ダウンロード数を最新100リリースだけでなく、すべてのGitHubリリースから集計。全ページの取得に成功してから合計を表示します。"]},
    "v6.0.11": {"title":"18区をめぐる","items":["コミュニティセンター、九龍城砦文化パーク、湿地公園、啓徳クルーズターミナル、沙田競馬場に夜景：窓が一つずつ灯り、街灯・提灯・屋台の明かりも。","クルーズ船は夜に客室が灯り、マスト灯・船尾灯・舷灯（右舷は緑、左舷は赤）が点き、航行中は航跡が立ちます。"]},
    "v6.0.10": {"title":"18区をめぐる","items":["ジュークボックスに「🔀 シャッフル」：全曲を一度ずつランダムに再生し、曲が終わると次へ。ブラウザー版・スマートフォン・Android アプリはシャッフルで開始。","選んだ再生モードを記憶し、スマートフォンでも今のモードを表示。","スマートフォンで避難港のパネルを閉じた後、枠線が地図に残らなくなりました。"]},
    "v6.0.9": {"title":"18区をめぐる","items":["前回の続きから：章マップで途中の章を選ぶと最新のセーブから続けるか、最初からやり直せます。","第1章をやり直す時は金毛玲がプロローグを見るか尋ね、見終わるとそのまま第1章へ。","新しい顔が11人：ニュースキャスター、教育局代表、工場主、労働者代表、記者、青年ボランティア、映画プロデューサー、土鍋ご飯の女将、ソー師傅、大澳のおばあちゃん、新しい神童標。","第16章に「シティ・スーパーリーグの夜」とサッカー実況を追加。","章マップは三言語とも、スマートフォンの縦・横とパソコンで画面に収まるように。"]},
    "v6.0.8": {"title":"18区をめぐる","items":["新ランドマーク：沙田競馬場（6×12）。絵を二つの6×6に分け、地図の向きに合わせて絵と鏡像を選ぶので、いつもつながります。第6章は本物の競馬場が必要に。","新ランドマーク：湿地公園（4×4）、周りの空気をきれいに。第8章は湿地公園が必要に。","コミュニティセンターと啓徳のクルーズ船に新しいアート。埠頭主任に顔がつき、第14章の結末はクルーズターミナルの開業の絵に。","市長の顔を6種類追加（名前は香港考試局の名簿から）、航空代表は Captain Cool、議会の行政長官はあなたの市長の名前と顔に。","公式サイトを「香城 1999」に一新：羊皮紙と香港漫画の文字、リリース履歴とギャラリーは別ページに。"]},
    "v6.0.7": {"title":"18区をめぐる","items":["見た目を統一：ゲームのウィンドウ・パネル・ボタン・通知は深緑とグレーホワイト、「18区をめぐる」は大航海時代風の羊皮紙。","章マップは夕暮れの港の絵を背景に、都市の通知は出さず、スマートフォン横向きでは左に章・右に地図。目標パネルはスマートフォンで画面の端に。","「香城シミュレーターについて」を短く整理し、アイコンを額縁に。アイコンの黒い角は透明に。","ゲーム名を英語 Heung Shing Simulator、日本語 香城シミュレーターに統一。","第3章の「汚染30%未満」が 2920% と表示され達成できなかった問題を修正。"]},
    "v6.0.6": {"title":"18区をめぐる","items":["スマートフォンの章マップで番号が重ならないように：地図は小さな点、その下に18章のボタン。","スマートフォンの「管理」と「その他」から洋紫荊勲章を開けるように。","スマートフォンの右下の ↺ ↻ ボタンで地図を回転。"]},
    "v6.0.5": {"title":"18区をめぐる","items":["新機能：香城シミュレーター Android アプリ。約 1 MB の APK で、ブラウザー版を Chrome の全画面で遊べます（Android 7 以上、Chrome が必要）。","セーブはスマートフォンの Chrome と共有され、更新は再インストールなしで自動的に反映されます。","公式サイトのダウンロードに Android を追加。"]},
    "v6.0.4": {"title":"18区をめぐる","items":["スマートフォン縦向きで、会話が最後の一言のあとも閉じず、章の星1つ目のあと進めなくなる問題を修正（途中イベントと期限切れの会話も）。","スマートフォンで避難港を建設できない問題を修正：水域の確定後と、調査ツールで避難港をタップしたときにパネルが開き、今すぐ建設・拡張・計画削除ができます。","九龍城砦文化パークの新しいアート（敷地は4×4）と、海側・陸側から見た啓徳クルーズターミナルの新しいアート。ブラウザー版では地図を回すと向きが変わります。"]},
    "v6.0.3": {"title":"18区をめぐる","items":["市長登録：「18区をめぐる」の前に、羊皮紙の登録用紙（『大航海時代IV』風）で市長の名前と誕生日を入力し、香城の36人から自分の顔を選びます。","ストーリーでは市長があなたの名前と顔で話します。章マップの市長カードからいつでも変更できます。","市長の日：毎年誕生月の夜8時、すべての都市で金色と紫の花火。悪天候では中止。"]},
    "v6.0.2": {"title":"18区をめぐる","items":["スマートフォンで「18区をめぐる」：目標パネルが画面中央を覆わなくなりました。上部バーの下（横向きでは左側）に表示し、目標リストはタップするまで1行に折りたたみます。","スマートフォンではチュートリアルが各ツールの場所（下の「建設」→「道路局」）を案内し、押すボタンを光らせます。","ブラウザー版でプロローグの背景画像（王室の封蝋つきの手紙）が読み込まれない問題を修正。"]},
    "v6.0.1": {"title":"18区をめぐる","items":["ブラウザー版で、スマートフォンなど処理の遅い端末でページを再読み込みするとゲームが起動しないことがある問題を修正。すべてのスクリプトの読み込みを待ってから起動します。","タイトル画面の背景でショーケース都市が動いている間、「18区をめぐる → プロローグを再生」のカットシーンが表示されない問題を修正。","公式サイトのスクリーンショットに「18区をめぐる」の画面を5枚追加：章マップ、プロローグ、湾仔のオープニングとプレイ画面、東区の紫のバースデー電車イベント。"]},
    "v6.0.0": {"title":"18区をめぐる","items":["新ストーリーモード「18区をめぐる」：女王の密命から始まり、香港18区を一区一章、実在の地区マップで遊びます（多くは街が用意された状態から）。各章に星3つ（1つ目は期限付き）、章の途中のイベント、各区の代表キャラクターと新しい挿絵。進行状況はセーブをまたいで保存されます。","ストーリーから生まれた新システムはフリープレイでも利用可能：コンテナ取扱量とトラックの経路、公営住宅・居屋の団地、福祉法案、老朽ビルの修繕・建て替え、治安指数。","啓徳クルーズターミナル、空港の国際線と夜間運航禁止、新しい赤鱲角マップ、九龍城砦文化パークと映画撮影、山上の天壇大仏。","地区外交通：バス・フェリー・地下鉄が地図の外の隣接地区まで走れるように。","掲示板に一度きりの恋人たちのフォトダイアリー。洋紫荊勲章は全36種を判定、18区すべてで星を獲得する「九龍皇帝」も。"]},
    "v5.11.0": {"title":"香城洋紫荊勲章","items":["プレイヤー共通の洋紫荊勲章コレクションを追加。全36種のうち現在31種を判定し、勲章と記録済み条件を都市間で累積。受賞都市とゲーム内年月も保存します。","紺とシャンパンゴールドの新画面に、シリーズ、検索、獲得状態の絞り込み、並べ替えと詳細を追加。スマートフォンでは一覧と詳細を切り替えます。","五弁の七宝風洋紫荊、金属の縁、紫のリボンによるオリジナル勲章。銅・銀・金と特別等級を用意し、隠し勲章の名前と条件は獲得まで非公開です。","政府の株取引を自身の価格変動に沿って約定させ、買ってすぐ売るだけで利益が出る問題を修正。"]},
    "v5.10.4": {"title":"香城茶餐廳","items":["ライトレールの線路が敷けなくなる問題を修正：地上線路で道路を横断し、その踏切から道路沿いに併用軌道を敷くと、以後どこでも（普通の空き地でも）敷設を拒否されていました。今回ドラッグしたマスだけを検査するようにし、既存のセーブもすぐに敷設を続けられます。"]},
    "v5.10.3": {"title":"香城茶餐廳","items":["香港全域モードで敷いたライトレールの併用軌道が表示されるようになりました（敷設・支払いは済んでいたのに道路上に見えませんでした）。路面電車の線路も同様に修正。","ライトレールの駅を道路上に設置できるように。路面電車の停留所と同じく、狭い道路の直線区間か、中央分離帯道路の専用レーンに設置できます。","高台（全域の大部分の陸地）で路面電車と停留所が道路より下に描かれる問題を修正。全域モードの道路タイル間の緑の継ぎ目もなくなりました。","スロープと高架の境目でライトレール車両が高架にめり込む問題を修正。夜に建てた高架が昼も夜の色のままになる問題も修正。","全域ミニマップを明るくし、香港全体がはっきり見えるように。夜の地面を約20%明るくしました。"]},
    "v5.10.2": {"title":"香城茶餐廳","items":["香城茶餐廳の香城モード広告を掲示板に追加。喫茶店のイラスト、caacaanteng.com へのリンク、住民5人の模擬コメントを掲載。","街の開始・読込時に初回掲載し、その後はゲーム内6か月ごとに再掲載。掲載間隔はセーブに保存され、読込による重複を防ぎます。","香城連盟のクリック可能なティッカー広告を追加。冷たい飲み物の追加3ドルなしで、茶餐廳の店主を体験しよう！"]},
    "v5.10.1": {"title":"光の鉄道","items":["ライトレールの地上線路が地形に沿うようになりました。1段の高まり、斜面の角、斜面を横切る区間も敷設でき、平らに見える土地で途中から「地形が合わない」と拒否されなくなりました。","線路は斜面に合わせて傾き、マップを回転しても一致します。地形の継ぎ目では隣の線路を高い側にそろえて接続し、途切れたり地面にめり込んだりせず、車両も跳ねずに走ります。","敷設できない場合の表示は、水面・建物・橋・地下鉄の駅や線路・海底トンネル入口・プロムナードと、理由を直接示すようになりました。"]},
    "v5.10.0": {"title":"光の鉄道","items":["ライトレールが独立した交通システムに：議会の「ライトレール建設出資」（人口15,000）で、交通会社に建設資金が渡ります。","一つのツールで3種類の線路：道路沿いの併用軌道、空き地の専用線路（45度カーブ）、道路を直角に横切る踏切。2段の高架とスロープも自動で設置。","8方向のライトレール車両、1両または背中合わせの2両連結。道路では車列に並び、専用線路ではより速く走行。豐年路風の駅と構内踏切。","踏切の信号は車両の接近で赤になり、自動車やバスが停止。乗客・運賃・会社の会計・ライブ表示・開業ニュース。"]},
    "v5.9.0": {"title":"香港全域ストリーミング","items":["香港全域を既存のゲームに統合し、建設、区画、人口、財政、公共サービス、交通、セーブを共通化しました。","近くの地形チャンクと視野内の道路・建物画像だけを読み込み、全マップ走査を削減。未開発チャンクには都市集計を作成しません。","ミニマップに「全域／地域」を追加し、クリック位置のずれを修正。鴨脷洲や啓徳滑走路など元の海岸線を維持します。","新都市は通常マップが初期選択で、香港全域は選択肢の最後に移動。区画変更時に電力接続を更新し、住宅・商業・工業の自動発展を修正しました。"]},
    "v5.8.2": {"title":"モバイル建設ベータ全線開通","items":["折りたたみ時のナビハンドルを、大きなラベル付きバーから半透明の小さな ☰ ボタンに変更し、画面の占有面積を縮小しました。","デスクトップ版のニュース・広告ティッカーと同期する常時表示の細いティッカーを追加。タップで討論区を開けます。「その他」ページにモバイル限定の「ティッカーを表示」設定を追加し、非表示にできます。","ステータスバーの日付・時刻表示を復活。曜日を省略してスペースを確保しました。","交通モードボタンは、交通会社が有効化・解放される前から灰色で表示されるようになりました。"]},
    "v5.8.0": {"title":"モバイル建設ベータ全線開通","items":["残り14種類のタッチツールを追加し、モバイル対応は46種類から全60種類のマップツールに拡大しました。","鉄道：地下鉄の線路（地下・地上・高架の選択）、地下鉄駅、地上駅、駅を選んでの路線作成。路面電車の線路、停留所、路線も対応。費用は地下鉄補助金、その後は会社資金から支払います。","フェリー桟橋の設置と駅を選んでの航路作成。海底トンネルは両岸をドラッグするだけで横断プレビューと費用を確認できます。","台風避難港はShiftドラッグの代わりに追加・削除の切り替えボタンに変更し、出入口モードは防波堤を直接タップ。地形は長押しの代わりに明示的なブラシメニューを使用します。","海辺のプロムナードは矩形ドラフトで敷設し、敷設済みのマスをタップすると無料で桟橋を追加・削除できます。浮き餐廳の向きは設置前の選択肢になりました。","夜間のコントラストが低い問題を修正：街灯と建物の夜間照明は夜間オーバーレイで暗くならず、本来の明るさを保ちます。"]},
    "v5.7.0": {"title":"モバイル建設ベータ拡充","items":["モバイル版ベータは引き続き自動選択。縦・横画面でバス停の設置側と徒歩圏を確認し、車庫の出入口を回転して道路接続を確認できます。","スマートフォンでバス停・車庫の建設、路線作成、購入・割り当て、運行まで対応。確定前に費用と市・交通会社の支払元を表示します。","送電線、植樹、区域解除、公園・運動場の種類選択、中国語・英語の地区標識を追加。プレビュー後に確定し、区域解除でも建物と恒久的な低密度指定は維持します。","新しい送電線は電力網を即時更新。パームコートの建設費を表示どおり $500 に修正し、標識の英語名は48文字まで入力可能。ピンチ操作で改名画面は開きません。","スマートフォン版はベータで、一部の交通・地形ツールは開発中です。セーブは端末に保存され、エクスポートできます。"]},
    "v5.6.0": {"title": "モバイル版ベータ公開", "items": ["モバイル版ベータ：スマートフォンはタッチ UI を自動選択。パソコンはデスクトップ UI を維持し、縦向き・横向きで遊べます。", "1 本指で移動、2 本指でズーム。道路・区画・建物・撤去はプレビュー後に確定するため、指を離しただけでは変更されません。", "財政・議会・株式・グラフ・レイヤー・交通管理・設定をスマートフォン向けに調整。安全領域・通知・上部バーの配置を修正しました。", "一部の交通建設・地形ツールは開発中です。都市データは端末のブラウザーに保存され、バックアップをダウンロードできます。"]},
    "v5.5.1": {"title": "香城最大のシミュレーター、オンラインで正式公開！", "items": ["ティッカー横のラベルを「💬 香城討論區」に変更。クリックでフォーラムを開きます。リンク付きの広告文をクリックすると公式サイトが開きます。", "【広告】香城シミュレーターのティッカー広告とフォーラム投稿を追加。画像をクリックすると公式サイトへ。フォーラムのニュース画像は上下が切れず全体表示されます。", "ブラウザー版：公園の画像が正しく表示され、建物画像は並列で取得・失敗時に自動再試行、取得中の区画は灰色の仮表示になります。"]},
    "v5.5.0": {"title": "香城最大のシミュレーター、オンラインで正式公開！", "items": ["インストール不要のブラウザー版。都市はブラウザーに保存できます。", "都市セーブをダウンロードしてバックアップし、デスクトップ版との間で読み込めます。", "公式サイトにブラウザープレイ回数を追加。素材のキャッシュと必要時の取得で再ダウンロードを削減します。", "トラムの描画順と車両の重なりを修正し、フェリー・トラム・列車の追跡画面を追加しました。"]},
    "v5.4.0": {"title": "ホンコントラムでGO!", "items": ["道路に路面電車の線路を敷き、電停と路線を設けて二階建てトラムを走らせます。", "均一運賃で乗客を運び、信号や前方の車を待ち、終点にループがあれば周回します。", "新路線の開業時には、運転士の画像付きニュースが香城掲示板に掲載されます。"]},
    "v5.3.4": {"title": "香城、地下鉄開業", "items": ["ドラゴンボート招待レースの会場条件を緩和：5 マスより長い海辺の遊歩道と、その沖 5 マス以内のどこかにコースを取れる広さがあれば開催できます。", "コース探索が速くなり、祭りの開始時に引っかからなくなりました。"]},
    "v5.3.3": {"title": "香城、地下鉄開業", "items": ["タイル調査で地下鉄駅を選ぶと、駅名、駅の種類、停車路線、待ち客、鉄道・不動産収入を表示し、駅名を変更できます。", "シティミニマップに各地下鉄路線と駅を細く控えめに表示します。", "新しい地下鉄路線が開業するたびに、香城掲示板に開業ニュースが載ります。", "修正：マップ回転後の高架橋・列車・建物・車両の重なり順、車両同士のめり込み、斜めの高架橋の途切れ、道路の真ん中の橋脚、夜の屋根の灯り。"]},
    "v5.3.2": {"title": "香城、地下鉄開業", "items": ["修正：夜間の車両の窓明かりが窓からずれて描かれていた問題を修正しました。", "高架駅が土地を占有するように：ホームの下に道路は不可、両側に一列ずつ空き地（コンコース・階段・エレベーター）。バスが駅を通り抜けなくなりました。", "都心の高架駅のスクリーンショットを追加。"]},
    "v5.3.1": {"title": "香城、地下鉄開業", "items": ["修正：夜間の列車の前照灯と尾灯が列車の前方に描かれていた問題を修正し、先頭車に表示されるようにしました。"]},
    "v5.3.0": {"title": "香城、地下鉄開業", "items": ["地下鉄：人口3万人を超えると交通会社が鉄道を建設可能に。最初の路線のために政府が $80,000 を出資し、議会の「地下鉄道予算」でさらに資金を出せます。", "1つの線路ツールで高さ（地下・地上・高架）を選ぶと、トンネル、坑口、勾配、山岳トンネルを自動で建設。45度の曲線、分岐器と支線、同じ線路の列車は自動で間隔を保ちます。", "3種類の駅：地下駅、地上駅（2面のホームと跨線橋のコンコース）、高架の島式ホーム駅。地下ビューで街の下を走る列車が見えます。", "5扉の車両は路線ごとに M-Train か K-Train（黄色い先頭）。勾配では車体が傾き、夜は車内が点灯し前照灯と尾灯。乗換駅で乗り換えできます。", "距離制運賃と駅周辺の地価上昇の分け前で、良い都心の路線は約3年で回収。高架と勾配は1マスずつ撤去できます。"]},
    "v5.2.0": {"title": "香城、四通八達", "items": ["区外連絡：マップの端に正面から出る道路は隣の地区へつながります（香港の地区マップでは実際の隣接地区）。出口には「往X」の標識。通勤、需要、観光客をもたらし、外へ出る道路もコンテナ港もない工業は需要が少し下がります。", "海底トンネル：一方の岸から海を越えて対岸までドラッグすると、両岸に複線の坑口を建設。車両と交通会社のバス路線が海の下を通ります。各トンネルは左側通行の一方通行、海底では車両を隠し、交通量に応じて通行料を徴収します。", "坑口は道路と継ぎ目なくつながり、壁・坑口の構造・アーチによる車両の隠れ方が4方向すべてで正しくなりました。坑口の前ではUターン不可。", "交通会社のバスはズーム1.0から表示。マップ端の道路が行き止まりや折り返しになる不具合と、山地のマップ端に巨大なブロックが出る不具合を修正。"]},
    "v5.1.0": {"title": "香城、天地開闢", "items": ["オリジナル地形：「ランダム生成」に「オリジナル地形」モードを追加。港湾、半島、離島、谷あいのニュータウン、山すそ、平野から、尾根、浸食された谷、入り組んだ海岸を持つ新しいマップを生成し、高さと水域は香港の実際の地形に合わせています。", "旧ランダムジェネレーター（まっすぐな川、平らな山頂、土の斑点）と砂漠・高原などの地形を削除。既定のランダムマップとマップエディターの再生成も新ジェネレーターに。", "修正：小さな画面でも公園メニューのビクトリア・パークが画面外に出なくなりました。運動場、地形、区画密度のメニューも画面内に収まります。"]},
    "v5.0.0": {"title": "私たちの香城", "items": ["新しい開始画面：マップ、都市名、開始年、道路セット、交通拡張を一画面に。大きなプレビューと1 kmのスケールバー付き。マップエディターも同じ画面でベースマップを選びます。", "香港の地区マップ：地政総署の5 m地形モデルから作った実在の23マップ（ヴィクトリア・ハーバーCBDと22地区）、1マス20 m。香港全図で地区を選ぶと、地形・最高地点・紹介を表示。", "地区の特色：地区ごとに需要、税収、渋滞、観光、富裕層、人口密度、雇用、地価、環境が異なり、高さ制限のある地区も。開始画面に1〜5つ星の難易度と長所・短所を表示。", "実在地形のランダムマップ：港湾、半島、離島、谷あいのニュータウン、山すそ、平野を香港の実際の地形から選び、旧ジェネレーターに代わります。", "マップの端まで山が続き、岩肌の断面で描かれます。右下に都市ミニマップ、回転ボタンはミニマップへ、ミュートは8xの隣へ。新しい都市は標示付き道路で始まります。"]},
    "v4.24.0": {"title": "月明かりの香城", "items": ["中秋：ビクトリア・パークに玉兎と満月の大灯籠、蓮の灯籠、うさぎ灯籠、灯籠柱。夕方から月見客とピクニック、夜更けには子どもたちのろうそく遊び、深夜には警官の巡回。", "火龍舞：住宅が多く古い街区の道路を一周選び、20時から23時まで火龍が巡ります。道端には灯籠。中秋の月は必ず満月です。", "旧正月二日目の花火大会：20時から20時半まで街中に紅と金の花火、最後の5分はフィナーレ。悪天候時は中止。", "旧正月の屋台を1マス20メートルの実寸に合わせて調整し、花市に人出を追加。盂蘭勝会を新しいコートのアートに合わせて再構築。饅頭登りの夜に大排檔が会場を使わないように。", "パフォーマンス：大都市の夜、夕暮れ、ズーム時が大幅に滑らかに。太子の夜は約30から52 fpsへ。"]},
    "v4.23.0": {"title": "昼も夜も繽紛週", "items": ["香城夜繽週：議会で条例が成立すると、イベント広場で毎日15:00〜翌2:00に大排檔が開かれます。屋台、売り子、行列、丸テーブルと折りたたみ椅子、電球の列。祭りの際は会場を譲り、広場ごとにパネルから停止できます。", "公設市場：新しい2×2の公共施設。出店料を集め、周辺の商業と住宅の質を高めますが、豪邸は隣接を嫌います。", "1マス20メートルの実寸：原子力発電所、コンテナ港、団地、学校、中銀、サイエンスパーク、多くのランドマークが実寸の敷地に。古い都市は段階的に再開発されます。", "祭り：盂蘭節の焼街衣・盂蘭勝会・緑に光る幽霊、6区画に広がった旧正月の花市と街頭獅子舞。", "スターフェリーは夜間と8号シグナル以上で運休。公共交通運営補助条例を追加し、高齢者2ドル運賃の補助は交通会社へ。空港計画の記事、議案の翻訳、コンテナ船の航跡位置を修正。"]},
    "v4.22.0": {"title": "ドラゴンボートと饅頭登り", "items": ["端午のドラゴンボート競走：海沿いの6レーンを自動配置。チームごとの速度差、コースの逸脱や衝突、波に揺れる船とブイ、沿岸の観客が登場。", "夜の饅頭登り：イベント広場に劇場、3基の饅頭塔と花看板を配置。男女12人が登り、饅頭を集めて降り、終了後は画像付きの結果記事を掲載。", "公園メニューに1×1のイベント広場を追加。赤いレンガ舗装が連結し、旧正月の市場も連続した屋台区画と通路に。", "太鼓、声援、オールの音と新しい競走音楽。閉場まで重複せず再生し、通常のBGMは従来の30％に。", "テストモードのイベント欄からUFO、ドラゴンボート、饅頭登りを起動。正式イベントはセーブ後も継続し、費用や結果記事の重複を防止。"]},
    "v4.21.0": { title: "世界不思議探訪", items: ["祭りシステム：祭りカレンダー、祭りの状態と旧暦の日付、新しい都市の開始年オプション。6 月 4 日は 1990 年から静かに扱われます。", "クリスマスの街角装飾と旧正月の市場：祭り用の街角プロップと市場アートを新規追加。", "UFO 目撃：円盤が 2～4 地区を巡り、掲示板の記事とティッカー速報が登場。「見に行く」を押すとカメラが円盤を追って静止します。"] },
    "v4.20.0": { title: "次、停まります", items: ["運輸モードを刷新：都市建設と運輸会社をワンタッチで切り替え、バスとフェリーのツールを分け、ラベルのないアイコン列を名前付きの 4 つのウィンドウに。", "はじめての方へ：開業チェックリスト、使用中ツールのヒント表示、停留所を置く前に徒歩圏と予想乗客を表示、各ウィンドウに「?」、路線の問題は解決ボタン付きで表示。", "財務グラフと路線ごとの乗客推移を追加し、都市グラフにも運輸会社のデータを表示。フェリー航路は船の増減が可能に。", "停留所の乗客が大幅増：職場や目的地から帰宅する乗客が生まれ、8 号シグナル解除後は待ち客が戻るため、1 か月分の運賃を失わなくなりました。"] },
    "v4.19.0": { title: "スターフェリー", items: ["フェリー輸送：埠頭と航路を整備し、両岸で乗客を乗降させます。運賃収入は運輸会社の会計に反映されます。", "海辺の遊歩道：海沿いの陸地に敷設し、右クリックで公共埠頭に切り替え。ヨットクラブのモデルと避風塘の計画も更新。", "生き生きとした海：船の航跡、夜の岸辺の照明の水面反射、華南沿岸海域の気象情報を追加。", "大都市のズームと描画順の処理を改善。設置に失敗した際の地形変更、内陸の砂地に出る水際表示、Electron の起動ファイル不足を修正。"] },
    "v4.18.0": { title: "ゴールドコースト", items: [
      "避風塘の観光：稼働中の避風塘は毎月観光客を呼び、海鮮レストラン、ヨット、海上レストラン、ホテルでさらに増えます。「どこでも観光」キャンペーン中は避風塘の観光客が数倍になり、キャンペーン費用は観光収入に応じた額になって赤字になりません。",
      "ヨット：避風塘のパネルで用途を選択――漁業優先、漁業とヨット、ヨット優先、ヨット専用（100%）。ヨットは昼に出港して夕方に戻り、毎月係留料を払います。フライブリッジ艇、ボウライダー、エクスプレスクルーザー、セーリングヨットの4種類を追加。",
      "海事処の新しい建物：ヨットクラブ（避風塘の岸辺に。景観が大きく向上し、富豪地区になりやすく、ヨットの係留枠が2割増）、ジャンボ海上レストラン（避風塘内に係留。緑／赤のプレビュー枠、右クリックで90度回転、解体も可能）、ゴールドコーストホテル（4×4、ヨットクラブから8マス以内）。",
      "住家艇の住民が人口に計上されます。避風塘の工事費と維持費は公共事業として見直し、漁業税は工業雇用の9割で計算します。",
      "修正：用途メニューが開いてすぐ閉じる、台風後にすべての避風塘が工事待ちになる、解体ツールで海が陸地になる、海洋公園の観覧車に白い背景が残る、コンテナ港の白い部分が透ける問題。",
    ] },
    "v4.17.2": { title: "漁民楽", items: [
      "漁業が経済に参加：漁船の乗組員、サンパンの船頭、魚市場の作業員が雇用に計上され、毎月、前月の実際の漁獲に対して漁業税（市の税率）と魚市場手数料が予算の新しい2行に入ります。船団の上限は係留数・人手・魚市場の処理量で決まり、魚市場がない避風塘は4隻まで。",
      "需要に応じた増設：忙しい避風塘は荷揚げ台、水上給油所、水上作業場を自動で増設（パネルで承認制に切り替え可）。給油所で漁獲が1割増え、作業場で台風後の修理期間が半分、費用が3割減ります。",
      "荷捌き場は新しいアスファルトの駐車場に。通路は常に道路側を向き、トラックは6つの駐車枠で荷積みし、魚箱は黄色の斜線の荷捌きエリアに積まれます。魚市場と海鮮レストランの一部の鏡像画像は看板の文字が正しい向きになりました。",
      "浮き桟橋と上陸用浮き台が波に揺れ、漁船・浮き桟橋・ブイの揺れは風速とともに大きくなり、シグナル10では平時の約6倍になります。",
      "道路名標識は路政署の設置方法どおり、交差点の角・道路の終点・長い道路の途中に置かれます。一部の交差点で標識が横断歩道に立っていた問題を修正しました。",
    ] },
    "v4.17.1": { title: "漁民楽", items: [
      "クリスマスイルミネーション：12 月の夜、15 種類の商業ビルの外壁にクリスマスの電飾（サンタのそり、雪の結晶、クリスマスツリーなど）が 1 棟につき 1〜3 面、外壁の遠近に合わせて灯ります。ほかの月は従来どおりです。",
      "4.17.0 の避風塘、漁船団、海事処の建物、台風などの内容をすべて含みます。既存のセーブデータに対応しています。",
    ] },
    "v4.17.0": { title: "漁民楽", items: [
      "避風塘（海事処メニュー）：水域をドラッグして船だまりを作ると、周囲に防波堤と出入口が自動で計画され、11 項目の条件チェックと係留数・費用の見積もりが行われます。「確定興建」を押せば即座に完成。浮き桟橋、上陸用浮き台、ブイ、灯台付き堤頭、海浜プロムナード付きで、小さな街でも手が届きます。",
      "漁船は香港の漁師の生活リズムに合わせて動きます。夕方に出漁し、午前 3〜5 時に帰港して水揚げ。5〜8 月の休漁期はトロール船が港に残ります。夜は漁火がまたたき、波に揺れながら航路だけを進み、他の船や桟橋を横切りません。サンパンは浮き台の脇に係留し、漁師を船へ送り、水揚げを手伝います。",
      "海事処の新しい建物：魚卸売市場と海鮮レストラン（各 2 種）、荷捌き場。避風塘の砂利敷きの岸辺で、道路に面した場所に建てられます。04:00 の開場とともに魚のトラックが列を作り、荷捌き場には魚箱が積み上がります。市場とレストランは正面を海に向け、昼の休業中は明かりを消します。",
      "台風：シグナル 1 では遠くの漁船は出漁せず、シグナル 3 または黒色暴雨では全船帰港、シグナル 8 では全船が塘内に留まり、防護の度合いに応じて損傷と修理費が発生します。よその船も避難に来ますが、係留場所が足りなければ断ることになります。",
      "飛行機は着陸後、誘導路に沿って直角に曲がりながらゲートへ向かい、誘導路を通って滑走路へ戻ります。空港を斜めに横切らなくなりました。既存のセーブデータに対応しています。",
    ] },
    "v4.16.2": { title: "東風夜放花千樹", items: [
      "ゲームのプログラム構成を整理しました。1万2千行あったメインスクリプトから、木・橋・地形・天気・昼夜の光・サウンドなどテーマ別の19ファイルを切り出し、今後の修正や新機能の追加がしやすくなりました。遊び方と見た目は変わりません。",
      "修正：ごく初期のセーブ形式に記録された橋が、読み込み時に消えずに正しく読み込まれるようになりました。",
      "起動時間と大きな都市での動作の滑らかさは前バージョンと同じです。既存のセーブデータに対応しています。",
    ] },
    "v4.16.1": { title: "東風夜放花千樹", items: [
      "街から離れるほど夜が暗く：建物や道路の近くは今までどおりの夜の明るさ、荒野や遠い海は日中の約4分の1までなめらかに暗くなります。「表示」メニューで切り替えられます。",
      "夜の雲が白く浮かなくなりました：雲は夜空とともに暗くなり、青みがかった灰色になるので、街が白くかすみません。",
      "テクスチャを1枚重ねるだけなので、動作の滑らかさにはほぼ影響しません。既存のセーブデータに対応しています。",
    ] },
    "v4.16.0": { title: "東風夜放花千樹", items: [
      "建物の夜景に描かれた街灯は、灯具の光点と地面の光だまりになり、足元の舗装や芝生を照らします。原子力発電所や空港などの航空障害灯は、大きな円ではなくテールランプのような小さな光点になりました。",
      "夜の地面と道路がより暗くなり、窓明かりや街灯が際立ちます。大雨・黒色暴雨・台風時の雲と暗い膜を薄くし、街がはっきり見えます。",
      "交差点ごとに、交わる各通りの白黒二言語の道路名標識を設置（2車線道路は2本柱の長い標識）。消火栓、電話ボックス、新聞スタンド、工業地区の車止めを追加し、数は香港の実データを参考にしています。",
      "多くの建物モデルを敷地の角に合わせて配置し直し、歩道側にはみ出さなくなりました。2車線道路の車線位置を方向ごとに微調整しました。",
      "大きな都市がより滑らかに：毎フレーム、動いたオブジェクトだけを並べ替え、夜の色付けは画面内のものだけに、小さな道路小物は1枚のテクスチャにまとめました。既存のセーブデータに対応しています。",
    ] },
    "v4.15.0": { title: "路上観察研討会", items: [
      "並んだ同じ向きの2本の道路が自動的に一方通行の2車線道路（左側通行）になり、車両は2車線に分かれて走り、バスは歩道側の車線を走ります。",
      "路面標示：バス停の路面に「巴士站 BUS STOP」の文字、長い直線道路には4マスごとに横断歩道、黄色ボックス交差点の手前には停止線と矢印（1車線と2車線で描き方が異なります）。道路テクスチャを512×256に高精細化し、拡大してもはっきり見えます。",
      "2車線道路の交差点の信号を整理：交差点全体で1つの信号サイクルになり、信号柱は交差点に入る側の歩道だけに立ち、黄色ボックスに入った車両が止められることはなくなりました。",
      "交差点の手前と横断歩道の前後に歩道の柵を設置。建物の密度・住宅地・交通量に応じてごみ箱、電気ボックス、信号制御箱、郵便ポスト、パーキングメーターが現れ、割合は香港の実データを参考にしています。",
      "車線内の車両の位置を再調整。既存のセーブデータに対応しています。",
    ] },
    "v4.14.1": { title: "香城討論区", items: [
      "雨がやんだ後も降水量が1 mmのまま下がらず、アイスクリーム販売車が出現しなくなる不具合を修正しました。",
      "出現までの待ち時間をゲーム内の時計と速度に合わせ、天候が適しているときの待ち時間を短縮しました。",
      "既存のセーブデータに対応。天候の更新に伴い、降水量は自動的に下がります。",
    ] },
    "v4.14.0": { title: "香城討論区", items: [
      "サイトの公式ニュースページが本物の香城討論区になりました：ゲームと同じ4つのカテゴリータブ（都市開発／街の話題／交通板／雑談板）、公式ニュースと市民の投稿が一緒に表示され（公式ニュースには「公式」バッジ）、新規投稿フォームを追加——コメントだけでなく、誰でも新しい話題を始められます。",
      "投稿とニュースに絵文字リアクションが付けられるようになりました：👍いいね／😂笑い／😡怒り／↗シェア／新しい🤡ピエロ。モデレーターが承認するとゲームのフォーラムに同期されます。リアクションは独自のゆるい上限を使うため、コメントの厳しい毎分制限とは競合しません。",
      "プロモ2・ゼロ速拡散の市民広告掲示板が、リスト形式からパネル下部のスクロールティッカーに変わり、ゲーム内ティッカーのスタイルに合わせました。",
      "トップページのダウンロード数はバージョンやパッケージ種別で分けず、合計1つだけ表示するようになりました。",
    ] },
    "v4.13.1": { title: "香城のニュースはみんなで作る", items: [
      "公式ニュースが写真と本文つきの投稿として【香城討論区】に表示されるようになりました。以前はコメント1件ごとに別々の投稿になっていましたが、今はその記事の投稿にコメントが返信として紐づきます。",
      "ニュースコメントやフォーラム投稿がゲームに反映されたあと日付がずれる不具合を修正：これまで現実の日付（例：2026年）を使っていましたが、各都市は独自のシミュレーション暦（3000年代まで進むことも）を持つため、現実の日付が古すぎる扱いになりフォーラムの一番下に埋もれて見えなくなっていました。今後は都市自身のシミュレーション年月を使用します。",
    ] },
    "v4.13.0": { title: "香城のニュースはみんなで作る", items: [
      "公式ニュース：サイトに【香城公式ニュース】ページを新設。写真付きの記事を掲載でき、誰でもコメントできます。承認されたコメントはゲーム内【香城討論区】の投稿になります。",
      "プロモ2・ゼロ速拡散（旧・香城広告通り）：サイトから120文字以内の広告を投稿でき、モデレーターの承認後にゲーム内のニュースティッカーへ既存の宣伝文句と一緒に加わります。",
      "モデレーター承認：サイト経由の投稿（フォーラム投稿、返信、ニュースコメント、広告）はすべて、モデレーターが docs/moderate.html でログインして承認するまでゲームに反映されなくなりました。低俗・攻撃的な投稿からゲームを守ります。",
      "サイトのニックネーム欄すべてに「ランダム」ボタンを追加。ゲーム内NPCと同じ名前プールから一つ選んでくれます。",
      "以上はすべてネットワーク経由で取得し、接続できない場合は静かに元のデータへフォールバックします。ゲームが止まったりエラーになったりすることはありません。",
    ] },
    "v4.12.0": { title: "すべてがあるべき場所へ", items: [
      "高架橋の護欄（ガードレール）：すべての橋桁とスロープの両端に、路面の傾斜に沿って護欄が付きました。両端の継ぎ目もぴったり合います。奥行きの並び替えも見直し、橋の上に立つ街灯や通行する車は必ず手前と奥の護欄の間に収まり、順序が入れ替わることはありません。",
      "木や放置ゴミが「隣のマスに立っていた」問題を修正：これまでは実際には自分のマスから斜め手前に1マスずれた位置に描かれており、撤去するには斜め奥のマスをクリックする必要がありました。奥行きの並びも同じズレで計算されていたため、手前のマスの建物が、画面上では手前に立って見える木を覆い隠すことがありました。現在は木もゴミも自分のマスの中心に立ち、建物・街灯・車と同じ基準で前後関係が決まります。4方向すべてで確認済みです。",
      "植樹ボタンは野生の森と同じ規則を使っていたため、道路や区画済みの土地に接するマスには植えられず、市街地ではほとんど植える場所がない上に理由の説明もありませんでした。植えた木は道路脇や空いている区画済みの土地にも植えられるようになり（そこに建物が建てば自動的に撤去されます）、植えられない場所には緑／赤のガイド表示と理由を伝えるトーストが出ます。",
      "坂道タイルを地形に合わせて描き直しました：従来の絵は1マスにつき約15px上昇していましたが、実際の地形は13px刻みのため、上り坂の道路は継ぎ目ごとに段差やずれた縁石が生じていました。4種類の坂道タイルすべてを地形と正確に一致するよう再構成しています。",
      "信号柱と街灯柱は縮小表示でのジャギーが解消されました（Phaserがミップマップを生成できるよう2の累乗のキャンバスで焼き直し）。画面上の大きさも再調整。タイトル画面の「ゲーム素材を読み込み中」バーが日没後に点滅しなくなり、公式サイトの香港の通行方向に関する表記も修正、地図を回転させても瓦礫が海上に取り残されなくなりました。",
    ] },
    "v4.11.0": { title: "青だった信号が、瞬く間に赤に", items: [
      "交差点の信号機：T字・十字路の手前のマスに、香港の左側通行に合わせてドライバーの左側へ自動で柱を立て、対向車に向けます。順序は香港式（赤→赤黄→青→黄→赤）で、十字路は各8秒、T字は本線10秒・支線5秒の2相。歩行者の青は対向が青の間に点き、最後の3秒は点滅。車は交差点の約8m手前で赤信号に停まって並び（バスはさらに後ろ）、黄色で近すぎれば通過。路線バスとアイスクリーム車も従います。夜は点灯レンズが光り、「建物の明かり」設定と連動。",
      "街灯：路政署の街灯設計に従い、直線は30m千鳥配置、カーブは外側に1本、橋やスロープにも設置し、交差点は信号柱に任せます。夜は焼き込んだ高圧ナトリウム灯テクスチャ（橙色のレンズ、光の円錐、路面の光溜まり）に切り替わり、夜明けに消灯、「建物の明かり」と一緒にオフ。すべて道路網から自動生成され、セーブには含まれません。",
      "Macのフレームレートが3倍に：Phaserは描画バッチごとにgl.bufferSubDataで同じ頂点バッファへ書き込み、macOSのANGLE→MetalではGPUの読み終わりを毎回待っていました。新規確保へのアップロードに変えると旺角が13fpsから45fps（ズーム2で56）に。7.5日ごとのシミュレーションパルスは一度の270msから複数フレームに分散、バス会社の毎時・全停留所×全建物走査（数秒ごとの0.5秒停止）はグリッドキャッシュに、夜景テクスチャの0.1秒ごとの全建物再計算は各建物の次の変化時刻を記憶する方式に。",
      "修正：夜に木が奇妙な赤色になる（夜間の物体ティントが目標色を超えていた）、リリース版でバス停が半分の大きさ、ウィンドウサイズ変更後に信号柱がずれる、建物の明かりは常に焼き込みテクスチャを使い、Phaserのライブ光源はテストモード限定に、リリースパイプラインが半透明ピクセルを白く明るくしていた問題（縁の淡いフリンジ、橙色の街灯光溜まりが黄色に）——全rawバッファでストレートアルファを宣言し全アートを再エンコード。",
    ] },
    "v4.10.1": { title: "まずは装いから", items: [
      "画面がちらつく問題を修正：街の上を流れる雲は画面より大きいのに、生まれた瞬間から最終的な不透明度で、消えるときも1フレームで消えていたため、にわか雨の日は0.7秒ごとに画面大の淡い塊が現れていました。各雲は寿命の最初と最後の約18%（6～8秒）でゆっくりフェードイン・アウトするようになりました。",
      "インストーラーにウェブサイト掲示板のバックエンドのソースが含まれなくなりました。またリリース版インストーラーで、タイトル画面のショーケース都市がアプリに同梱され、ロード一覧に現れず、上書きもできないことを確認しました。",
    ] },
    "v4.10.0": { title: "まずは装いから", items: [
      "タイトル画面が本物の香城になりました。メニューの背後で太子をリアルタイム描画——港、コンテナ埠頭、道路を走る車——昼夜はお使いの現地時間に、天気は香港天文台の最新観測に追従（オフライン時はゲーム内の天気）、カメラはゆっくり漂います。描画のみでシミュレーションは行いません：暦は止まり、自動保存も、ニュースや通知も、セーブデータへの影響も一切ありません。負荷が高い環境では建物の灯り→カメラ固定→静止画の順に自動で軽量化し、設定メニューで丸ごと無効化もできます。読み込み前の静止画も最新の夜景スカイラインに。",
      "新しい街に前の街のバス停・車両・天気が残る不具合を修正：データだけリセットされスプライトは残っていたため、ショーケースやメインメニュー復帰後に新しい街を始めるとバス停だらけになっていました。手動スロットに紐づかない自動保存を読み込んだ際、同名の手動保存が1つだけあればそれを引き継ぎ、メニューに戻っても重複した街が増えなくなりました。",
      "夜景ライティングの毎フレームコストを半減：リリース版の建物はすべて焼き込み済みなのに毎フレーム判定し直していたのを記憶するように（人口34万の旺角が夜も昼と同じ30fps）。開発モードもリリースと同じ焼き込みテクスチャが既定に。",
      "ウェブサイト：ログイン不要の掲示板「香城レノンウォール」（Cloudflare バックエンド、1分に1件・1時間に5件）、プレイヤーマニュアルをゲームガイドに統合しゲーム画面17枚を追加、トップページの背景を最新の夜景に更新。",
    ] },
    "v4.9.0": { title: "香城の夜", items: [
      "夕暮れの点灯が段階的に：各モデルに「半点灯」の焼き込みテクスチャを追加（夜景テクスチャ計532枚）。日没後の切り替え時は街全体が街灯だけになり、その後は建物ごとに街灯→半点灯→全点灯へと進み、遅くとも2時間半ほどで出揃います。23時の消灯も同様に段階的に。深夜は本当に暗くなります：23時から深まり、0時半～4時半が最も暗く、5時半前に戻ります。",
      "時計がフレームレートに左右されなくなりました。従来は Phaser の平滑化されたフレーム時間を使っており、ウィンドウが非アクティブの間やロード後にフレームレートが回復するまでは時計が遅れ、その後「勝手に速く」なっていました。現在は実時間を使い、どのフレームレートでも正確な1倍速。ロード時の速度リセットにツールバーのボタンも追従します。夜間にロードした街は夜景テクスチャを先読みして即座に点灯し、夜間に建った・建て替わった建物は次のティックで夜景になります。アイスクリームカーは23時～6時は休業です。",
      "新しいゲーム画面19枚と4言語のキャプション。GitHub と本サイトのゲーム紹介を現行バージョンに合わせて書き直しました。",
    ] },
    "v4.8.0": { title: "光陰矢の如し", items: [
      "表示上の1日が暦の1か月になりました。これまで空と暦は別々に進み、表示上の1日で暦は108～180日も進んでいたため、議会の法案は夕方前に期限を迎え、バスは正午までに1か月分の運行を終えていました。現在は暦を昼夜サイクルから算出し、月の長さは実際どおり（2月は28日または29日、グレゴリオ暦の閏年）で、1年はちょうど実時間96分です。議会の決議は「月収の何か月分」で価格が決まり（係数は半分、月収の下限は$2,000）、バスのダイヤ・整備・故障・乗客の蓄積はすべて表示時間で進みます。ドローンショーは3か月ごとに20時から30分間、シグナル8以上で中止です。",
      "夜の建物がそれぞれの生活リズムを持つようになりました。各モデルに街灯だけで窓の灯りがない3枚目の焼き込みテクスチャを追加（133種・399枚）。日没後は住宅の7割、商業の5割、工業の3割がピークの灯りを見せ、残りは深夜の灯りに、ランドマークは全点灯。23時～1時にピークの建物が1棟ずつ深夜の灯りへ落ち、1時～3時に街の半分が街灯だけになり、5時半～6時には早起きの窓が少しずつ灯ります。病院・警察・消防・救急は一晩中点灯したままです。",
    ] },
    "v4.7.0": { title: "風雨に時あり", items: [
      "天気が昼夜サイクルに合わせて動くようになりました。暦は表示上の1日に108～180日進むため、暦基準の天気は日の出から日没までに60～180回も変わっていました。現在は各天気が表示時間で5～11時間続き、4割の確率で継続するので、1日に2～3回の変化に。ポーズ中は天気も止まり、速度ボタンで空と一緒に早送りされます。",
      "台風に始まりと終わりができました。シーズン中は表示上4～6日に1つ、18～36時間続き、シグナルは1→3→8→9→10→8→3→1と段階的に上下し、8号と9号の間で揺れません。豪雨警報は即時に引き上げ、雨が明らかに弱まってから引き下げるため、1時間の中で赤・黄・赤・黒と揺れることはなくなりました。",
      "すべての固定建物が夜に灯ります。新たに校正した58種（公共施設、ランドマーク、発電所、コンテナ港とバス車庫の全方向、公園、残りの工業3x3）で、焼き込み済み夜景モデルは70種から133種に。固定建物が焼き込み済みの絵を一度も使っていなかった不具合を修正し、空港・原発・港の点滅灯は軽量な専用オブジェクトで維持されます。",
    ] },
    "v4.6.3": { title: "万家の灯", items: [
      "再開発された区画が誤った夜景テクスチャを表示する不具合を修正（重要。v4.6.0～v4.6.2 の方は更新を推奨）：夜景テクスチャも照明プロファイルも、スプライトが覚えているモデルのファイル名で参照します。この名前は建物が最初に建った時に一度だけ書き込まれるため、区画が別のモデルへ再開発されても更新されず、夜になると別の建物のテクスチャを掴んでいました。同じフォルダでもテクスチャの寸法は一定ではないので、建物が倍または半分の大きさで描かれ、区画の余った部分に地面が見えていました。街灯や窓も別の建物の校正位置に出ていました。現在はセーブ側の記録を正とし、再開発時にスプライト側も同期します。",
      "窓の灯りの色が建物の区分に従うようになりました。住宅は暖色、オフィスは冷たい白、工業は琥珀、サービス施設は淡い青。街灯は従来どおり暖かいナトリウム色です。",
      "校正済みの夜景モデルを18種追加（商業3x3を全て、4x4を4種、5x5、そして最初の工業1x1）。焼き込み済みは54種から70種、テクスチャは計140枚になりました。",
    ] },
    "v4.6.2": { title: "万家の灯", items: [
      "新たに校正した夜景モデルを14種追加：住宅4x4が2種、住宅5x5が3種、商業1x1が5種、商業2x2が4種。焼き込み済みの夜景モデルは40種から54種になり、各2枚（通常の夜／深夜）で計108枚のテクスチャになりました。",
      "商業モデルの灯りの色は校正時に選んだ区分に従います——オフィスは冷たい白、工業は暖かい琥珀、サービス施設は淡い青。街灯は従来どおり、光の輪がモデルの輪郭に完全に収まるものだけを焼き込みます。",
      "未校正のモデルは従来のリアルタイム光暈のまま動作は変わりません。既存の都市セーブとの互換性も保たれます。",
    ] },
    "v4.6.1": { title: "万家の灯", items: [
      "建物モデルの取り違えを修正（重要。v4.6.0 をお使いの方はすべて更新を推奨）：夜景テクスチャがモデルとして一覧に載ってしまい、各モデルが3回重複していました。モデルのキーは一覧順で割り当てられ、セーブ内の各建物はそのキーで自分の絵を参照するため、house2x2 は17個から51個に増え、先頭が夜景テクスチャになり、既存の都市の建物が知らないうちに別のモデルへ入れ替わっていました。サーバー側とクライアント側の両方で派生した夜景テクスチャを除外し、回帰テストを追加。更新すると正しいモデルに戻ります。",
    ] },
    "v4.6.0": { title: "万家の灯", items: [
      "夜景テクスチャ：校正済みの建物モデル40種それぞれに2枚の夜景テクスチャ（通常の夜／深夜）を焼き込み、日没後に自動で切り替わります。光るのは元の絵にある窓そのもの——校正グリッドをマスクとして実際のガラスを明るくする方式なので、窓枠・バルコニー・ガラスの質感がすべて残り、窓の周りには柔らかな暖色のハローが付きます。",
      "二段階の夜：深夜には外壁がさらに暗くなり、点灯した窓の数もぐっと減るため、街が夜更けとともに静まっていく様子が見えます。夜の暗さ自体も、地形と道路だけを覆う地面パスと、全体を薄く覆う大気パスの二層に分割。点灯した窓が夜のオーバーレイで灰色に潰れなくなりました。全体の夜の暗さは 0.45。",
      "パフォーマンス：同じ高密度の夜景で render が 165ms から 12ms に短縮。街灯もテクスチャに焼き込みますが、光が完全にモデル内に収まるものだけです。未校正のモデルは従来のリアルタイム光を維持し、カメラ距離順の LOD を追加。照明校正データはファイル名をキーにしたため、モデルファイルの追加・削除でずれることがなくなりました。",
    ] },
    "v4.5.0": { title: "軽舟すでに過ぐ", items: [
      "建物テクスチャの最適化：通常の建物モデルを 1024² から 512² に縮小し、空港・文化センター・コンテナターミナルなどの大型ランドマークは 1024² のまま維持。GPU テクスチャメモリが約 62%（約 680 MB → 260 MB）減り、都市セーブの読み込みが約 3.5 秒から約 1.7 秒に短縮。通常のズームでは画質の違いは分からない。元の PNG マスターは保持。",
      "夜間の建物ライトのトグル：View メニューに「夜間の建物の明かり（点灯した窓／街灯）」を追加。「動的ライティング」とは独立。オフにすると既存の光がすぐに消え、以降はフレームごとのコストがゼロ。非力なマシンや人口数十万の巨大都市に有効。設定は記憶され、繁体字中国語・英語・日本語に対応。",
      "アセットパイプライン：リリースアセットの寸法上限を既定で 1024 から 512 に変更し、フォルダ単位のランドマーク例外を追加。リリース検証ツールは各エントリの解像度を記録するように。既存のセーブは完全互換で移行は不要。",
    ] },
    "v4.4.0": { title: "街の灯がともる頃", items: [
      "ゲーム内時計による昼夜サイクル：空の色と指向性のある太陽光が、ゲーム内時間（8x 表示速度で約1分＝1日）に連動するようになった。香港天文台の 2026 年の日ごとの日の出・日の入り・薄明データに基づき、昼・夕暮れ・日没・深夜でそれぞれ色合いが変わる。View メニューから「動的ライティング」としてオン・オフ可能。",
      "夜空・星・月：日没後は青紫色の夜のオーバーレイがかかり、晴れた夜にだけ星が見える。月は月相に応じて満ち欠けし、空を東から西へ移動する。",
      "時間帯別の交通量：環境車両の交通量が一日の時間帯に応じて増減する——朝夕の通勤時間帯が最も多く、深夜は最もまばら。",
      "夜間の車両ライト：19 車種すべてに2つのヘッドライトと2つのテールライトが付き、日没後や大雨のときに徐々に点灯する。各車種の4方向スプライトに合わせて個別に位置を調整済みで、カーブでもずれなくなった。",
      "バスの車内灯：2階建てバスの上下各デッキに蛍光灯が1本ずつ入り、夜間に窓越しに暖かい白色光を放つ。",
      "パフォーマンス：ライトは夜間や雨天時のみ計算され、日中のコストはゼロ。タイルごとの光量は車両ごとではなく1フレームに1回だけ計算する。",
    ] },
    "v4.3.1": { title: "漁火きらめく", items: [
      "バス DLC で開業できなかった資金バランスを修正：創業資金を $600 から $6,000 に増額し、必須の $4,000 の車庫を建設し、路線を作成して標準型2階建てバスを2台購入しても、$1,440 の運転資金が残るようになった。",
      "既にバス会社を設立済みの旧バージョンのセーブには、読み込み時に $5,400 の差額を1度だけ自動支給。再起動、繰り返し読み込み、DLC の切り替えで重複計上されることはない。",
    ] },
    "v4.3.0": { title: "漁火きらめく", items: [
      "海面の流動エフェクトを追加：外洋・湖などの開けた水域に動く波のテクスチャが加わり、風速（台風シグナルを下限として）に応じて5段階で変化する——凪の日は穏やかに揺れ、8号シグナル以上では明らかに荒く速い波になる。View メニューから「海面流動効果」として個別にオン・オフ可能。",
      "夕焼けの波光きらめきを追加：晴天時、太陽の周期が夕暮れに近づくと、水面に白熱した金縁の輝きが浮かぶ。特に明るい「主役」級の輝きには十字のフレアも付き、本物の夕日が波間で反射しているように見える。",
      "雨の波紋を追加：雨天時、開けた水域に楕円形（地図の 2:1 アイソメトリック比率に合わせた形）の波紋が時折広がり、雨脚が強いほど密度が増す——小雨ではまばら、大雨警報（黒）／8号シグナル以上では水面いっぱいに波紋が広がる。",
      "香港18区にちなんだ自動命名システムを追加：名前を設定していないバス停には、所属する地区名に方角や「埠頭」などの接尾語を付けた名前が自動的に付き、いつでも手動で改名もできる。ミニマップの「住宅」概観にも実際の地区名が表示されるようになった。",
      "接続済みの運輸車庫が最初の1つしか「稼働」扱いにならなかったバグを修正——接続済みの車庫はすべて正しく稼働するようになった。あわせて、荒れ地の廃棄物タイルの隣接マスを水に変更した際、放置車両／コンテナの山が水面に取り残されたまま消えなかった地形編集のバグも修正。",
    ] },
    "v4.2.0": { title: "霧鎖の街", items: [
      "ダイナミックライティングを追加：晴天時に方向性のある太陽光が、圧縮されたゲーム内暦から独立したリアルタイムの周期でゆっくり移動——東からの黄金色の朝日、頭上の中立光、西への橙色の夕日へと変化する。View メニューからいつでもオン・オフ可能。",
      "全天候の雲システム：これまで曇りの日にしか出なかった雲が、すべての天候で流れるように。密度と色は5段階で天候に応じて変化——晴天が最も薄く、曇りは中程度、雨で厚くなり、大雨警報（黒）や強い台風シグナル以上ではダークグレーの分厚い雲に。雲は自ら漂い、ズーム1.2倍を超えると雲層を抜けるように徐々に消え、ズームアウトすると再び現れる。",
      "交通のパフォーマンスと表示範囲を改善：交通機関／一般車両／船舶ビジュアルの毎フレームスキャン処理を書き直し、計算量を大幅削減。一般交通は 1.4倍ではなく 1倍ズームから表示されるように。高倍率ズーム（2倍以上）で一般交通が完全に消えてしまうバグを修正。",
      "速度ボタンの表示を変更：従来の 0.15x／0.5x／1x／2x を 1x／2x／4x／8x として表示、より直感的な数値に。新規／読み込み時のデフォルト速度は従来どおり（現在「1x」と表示される速度）。",
      "実際には使用されていなかった約53MBのアートアセット（重複テクスチャ、旧地形素材の残骸など）を削除し、インストールサイズを削減。",
    ] },
    "v4.1.0": { title: "青山緑水", items: [
      "新しい荒れ地の廃棄物シーン：広い平らな草地に土のパッチ（dirt）が自然に発生し、土タイルには10%の確率で放棄車両やコンテナの山が出現。サイズはゲーム内の実際の車両モデルに合わせて調整され、タイル内でランダムにずれて配置される。土タイルは廃棄物のみで、木は生えない。",
      "廃棄物は樹木と同じく自己修復する：その土地に建物が建つ、ゾーニングされる、道路が敷かれると、次のシミュレーションで自動的に消える。ブルドーザーで即座に撤去することもでき、その際は下の土パッチはそのまま残る。",
      "地形テクスチャ一式を新しい「ナチュラル系」スタイルに刷新（草地、ビーチ、川、丘、道路など）。丘タイルの高さが道路の高さと合わずに階段状の継ぎ目が見えていた問題も修正。",
      "バス停の減速・加速アニメーションを復活、バス停を道路の片側だけに設置できるようになり、経路上の未登録バス停でも乗客を拾うように。運賃獲得時にTTD風の浮遊「+$」表示が追加。車両追跡ウィンドウは側面アイコンタブ（乗客／状態／路線）にまとめて再設計。",
      "バスと背景交通が視覚的に重なる問題を修正。汚染と財政予算の計算を最適化し、大都市を長時間プレイしてもスムーズに。",
    ] },
    "v4.0.0": { title: "香城バス会社", items: [
      "新機能「運輸経営」モード：左上の「建設ガイド CITY GUIDE」ヘッダーをクリックすると、都市建設と自分のバス会社経営を切り替えられます——同じマップ、同じ時計のまま、ツールとUIが路線・車両・需要・車庫・財務・会社の6つの独立したドラッグ可能なウィンドウに切り替わり、それぞれ上部ツールバーから開閉できます。",
      "バス会社は独自の資金（設立時に創業資金$600を獲得）を持ち、市の予算とは完全に分離。バスは車庫で1台ずつ購入し（2車種、$210～$280）、各車庫の収容台数は12台まで、走行を重ねると定期整備が必要になり、3ヶ月連続赤字になると全路線が自動的に運休します。",
      "バスは実際に1台ずつシミュレーションされるようになりました：各車両が実際の路線を走行し、乗客を乗降させ、運賃はリアルタイムで計上されます——もう数式による推定ではありません。バス停には待機乗客数がリアルタイムで表示され、運行中のバスをクリックすると実際のカメラが追跡する専用ウィンドウが開きます。",
      "路線をうまく運営すると、周辺地域に4つの実際の効果をもたらします：渋滞緩和、商業地区の地価上昇、工業地区の労働需要増加、そして最富裕層（UH）を除く H 級以下の住民の幸福度上昇。",
      "市の資金バーの「もっと見る」ボタンを展開後に閉じられないように見える問題を修正（展開時にボタン自体の位置がずれ、2回目のクリックが外れていました）。ズームコントロールを回転／ミュートボタンと重ならないよう都市画面の右上に移動。背景交通の車両数を増やし、大都市がより賑やかに見えるようにしました。",
    ] },
    "v3.14.0": { title: "時空重置", items: [
      "新しいクロックシステム：暦は従来「シミュレーション1ティックにつき約7.5日」進んでいましたが、1日ずつ進むようになりました。速度プリセットは 一時停止／0.15x／0.5x／1x／2x（従来は1x/2x/4x/一時停止）となり、新規都市・ロード時は常に1xから開始します。1xは従来と同じペース（ゲーム内1ヶ月が現実約20秒、1年が現実約4分）を維持し、重い都市シミュレーション（経済、人口増加、株式市場など）は従来通り月4回のまま変わりません。天気（台風含む）のみ毎日更新されるようになり、シグナル8のような短時間のイベントも一瞬で終わらず見えるようになりました。",
      "スロー速度でも車両は遅くならない：以前は0.15x/0.5xを選ぶと道路上の車・船・飛行機までクロックと一緒にほぼ停止するほど遅くなっていましたが、車両の速度は常に通常（1x）を下回らなくなりました（2xのときだけ実際に速くなります）。スロー速度は時間の経過速度だけに影響し、交通の見た目には影響しません。",
      "バス停の道端装飾を追加：直線道路の両側にシェルターと路線標識（$20）を設置可能。4方向それぞれ正しい路肩に自動で合わせて表示されます。",
      "バス停の重なり順を修正：4方向のうち2方向でバスが到着した瞬間に屋根がバスの前半分を覆い、少し前進してから元に戻るという不具合を修正。現在は4方向すべてで、走行車線側の路肩にあるバス停は常に手前に、反対側の路肩は常に奥に安定して表示されます。",
    ] },
    "v3.13.0": { title: "官員專訪", items: [
      "行政長官・財政司司長・警察署長・天文台長・レジャー文化サービス局長、そして自由市場派・民主派・ビジネス界・宗教界・観光業界の議員、計10名の官僚・議員に専属のインタビュー名言を追加。それぞれ個性豊かな一言を、中国語・英語・日本語の3言語で用意しました。",
      "「Profile feature」ボタンが即座に反映されるように改善：クリックすると、プロフィールカードの「信条」欄が本人のインタビュー名言に切り替わり（色付きハイライト表示）、6秒後に元の表示へ自動的に戻ります。",
      "「Profile feature」ボタンを押しても何も起きなかった長年のバグを修正：実際にはゲーム内のどこからも参照されない内部配列にテキストを追加するだけの処理で、AIニュースを設定していない限り見た目上の変化が一切なかったことが判明しました。道理でずっと壊れているように見えたわけです。",
    ] },
    "v3.12.0": { title: "宣傳2", items: [
      "「住宅富裕層エリア」制度を追加：マップ全体を16×16のグリッドに分割し、近隣の既存住宅の平均地価から庶民街／中流住宅街／富裕層住宅街／超富裕層エリアの4段階に分類。各段階に固定のL/M/H/UH出現確率を設定（超富裕層エリアはUH70%／H30%、庶民街はM40%／L60%など）、旧来のタイル単位の品質バンド制度と「UHは低密度限定」ルールを完全に置き換えました。",
      "超富裕層エリアにはさらに条件を追加：地価に加えて、近くに大型フラッグシップ公園（ビクトリアパーク級）、海岸線、またはランドマーク（寺院・教会・博物館・スタジアムなど）が必要に。逆に近くに工業施設・発電所・コンテナ港・空港があると、地価がどれだけ高くても中流住宅街止まりとなり、富裕層/超富裕層エリアにはなりません。",
      "建築の「階層タイプ」（LD/MD/HD 低層/中層/高層）を追加。富裕層エリアとは独立して重ね合わせで決定：低密度区画はLD/MD系のデザインを中心に、高密度区画はMD/HD系を中心に出現し、HDは低密度区画では絶対に出現しません。",
      "Electronデスクトップ版で建物の名前変更が反応しなかったバグを修正：window.prompt()はElectronで実装されておらず、押しても何も起きませんでした。「名前を付けて保存」と同じアプリ内蔵ダイアログに切り替え、「新しい地形を生成」と「地形プリセットを保存」でも同じ問題を修正。",
      "ニュース跑馬燈（テロップ）に懐かしい香城風パロディ広告10種類を追加。都市ニュースと交互に表示され、およそ3件に1件が広告になります。",
    ] },
    "v3.11.0": { title: "大時代", items: [
      "「金融管理局」による政府の株式取引を追加：証券取引所を建設し、国庫が1,000万ドルを超えると解禁。市の資金で上場銘柄を直接売買でき、取引は現在値を動かし（買いは上昇、売りは下落）、手数料0.25%、1銘柄あたり保有比率上限15%で一社独占はできません。",
      "強気・弱気相場サイクルを再調整：弱気相場はこれまでの稀な一時的な下落から、強気・レンジ相場と並ぶ本格的な局面へ。上場企業のファンダメンタルズも相場サイクルに連動するようになり、恒生指数と各銘柄の適正価値には長期的な上限・下限を設定、長時間プレイしても天文学的な数値まで発散しなくなりました。",
      "政府による市場介入、大口買い、大きな利益・損失はすべて号外の一面ニュースに。新しいニュース挿絵2枚（株式市場好調／政府の取引損失）も追加。",
      "住宅・商業建築の出現確率を全面的に見直し：UH高級住宅の2x2「ヴィラ」モデルが低密度住宅区で永久に出現しないバグを修正（既存の3x3「邸宅」モデルと並んで出現するように）、4x4／5x5タワーの出現率を大幅に引き上げ、一部の過大な2x2 Hランクタワーの出現率を下げてスカイラインを占有しないよう調整。",
      "「低密度住宅地の再開発」を追加：低密度村家からなる3x3区画の全建物が個別にUH高級住宅の厳しい基準（地価・景観・環境・健康・経済指数）を満たすと、その区画全体が一度にUH高級住宅の邸宅へ再開発されるチャンスが発生。",
    ] },
    "v3.10.0": { title: "廟街の土鍋ご飯", items: [
      "大都市シミュレーションのパフォーマンス改善：成熟した都市の住宅・商業・工業シミュレーションのホットパスを再構築し、オートセーブをバックグラウンド実行に変更。長時間プレイした大都市でのカクつきを軽減しました。",
      "長らく欠落していた日本語訳300件を補完：立法会システム全体（議員のプロフィール、政策スタンス、都市統計に応じたコメント）、新聞の「号外」ポップアップ、証券取引所ウィンドウ、台風シグナルのニュース、天気バー、いくつかの政策・建築・ツールなど——これらは日本語版で静かに英語表示にフォールバックしていました。今後同様の欠落があればCIで検出できるよう回帰テストも追加しました。",
      "パフォーマンステストモード（`?performance=1`）でパネルが自動的に開いてしまう問題を修正：現在はバックグラウンドで静かにデータ収集を行い、パネルは意図的にクリックした場合のみ開きます。",
      "公式サイトに4言語対応（中文香港／中文台灣／英語／日本語）と、区画密度・経済・立法会・天気/台風・特殊建築の解禁・交通システムを詳しく解説する新しい「ゲームガイド」ページを追加しました。",
      "公式サイトのスクリーンショットギャラリーを刷新：空港の稼働、街の交通、香城フォーラム、立法会の決議審議、都市の改名、廟街風の夜の市場の街並みなど新しい画像を追加しました。",
    ] },
    "v3.9.0": { title: "好岸居", items: [
      "住宅・商業建築の出現確率を香港の実際の住宅政策に合わせて再設計。公共・大衆住宅（L）は中高密度エリアで多数派となり、民間住宅（M）は次点、高級住宅／甲級オフィス（H）は本来の少数派に戻りました。",
      "「低密度計画の永久ロック」を追加：一度低密度住宅として区画指定された土地は、取り壊して建て直しても二度と中密度・高密度に変更できなくなり、低密度エリアの村家・別荘らしい街並みを維持します。",
      "低密度3x3邸宅の抜け道を修正し、「大区画優先スキャン」を追加。5x5住宅タワーが周囲の小さな建物に区画を奪われなくなりました。",
      "商業地区に新しい市場シーンモデル2種（下町の市場風）と複合商業タワーモデル1種を追加し、商業出現確率も同時に調整しました。",
    ] },
    "v3.8.1": { title: "衝上雲霄（フライハイ） 安定性アップデート", items: [
      "コンテナ船の4つの係留位置（ll/lr/ul/ur）を再校正：前バージョンの航空機曲線飛行経路の改修で意図せず係留位置の校正がずれてしまい、v3.7.2で検証済みの位置から外れていた問題を修正。",
      "「老朽発電所の自動更新」設定が原子力発電所に適用されない不具合を修正：更新コストと表示名の判定が石炭と太陽光の2種類にしか対応しておらず、原子力発電所は寿命が尽きても放棄されるだけで自動更新されませんでした。",
    ] },
    "v3.8.0": { title: "衝上雲霄（フライハイ）", items: [
      "空港の航空機アクティビティを本格実装：2社の航空会社の4方向機が曲線飛行経路で進入・着陸・タキシング・搭乗ゲート離脱・離陸まで行い、離着陸の効果音も追加。",
      "各空港に校正済みゲートを6つ設置。平均で同時に3〜4機が稼働し、滑走路は同時に1機のみ使用可能。マップを回転させても経路は空港に正確に一致します。",
      "シグナル8号以上で新規便とゲート出発を停止。駐機中の機体は空港に留まり、既に飛行中の便は現在の区間を安全に完了します。",
      "シグナル8号以上でバス・ミニバスは即座に運行停止し道路から消え、タクシー・自家用車・トラック・バンは運行を継続します。",
      "コンテナ船の係留位置を再校正し、航空機・船舶の経路をゲーム配布物に含まれる固定メタデータ方式に変更。ダウンロードサイトのアイコンも刷新しました。",
    ] },
    "v3.7.2": { title: "コンテナ港！安定性アップデート", items: [
      "大都市を長時間プレイするとカクつく問題を修正：住宅の樹木・景観スコアをゲーム月ごとに1回だけ再計算して共有する方式に変更し、毎ティック全マップを再スキャンしないようにしました。",
      "画面のクラッシュ・応答なしからの自動復旧を追加：デスクトップ版がゲーム画面のクラッシュや数秒以上のフリーズを検知すると、強制終了せずに再読み込みを提案するようになりました。",
      "電力不足は住宅／商業／工業の需要を通じて都市発展に影響するようになり、土地の衰退や幸福度の直接的な低下を引き起こさなくなりました。",
      "非表示のパフォーマンステストパネルに閉じるボタンを追加し、5回連続クリックせずに閉じられるようになりました。",
    ] },
    "v3.7.0": { title: "コンテナ港！", items: [
      "4方向のコンテナ船アクティビティを追加：画面外から海路で入港し、平行に係留、貨物を交換して汽笛を鳴らし、航路に沿って出港します。",
      "4種類の埠頭アングルごとに船体中心・埠頭中心・沖合距離・レイヤー関係を個別に校正し、マップ回転による係留位置のズレをなくしました。",
      "係留前の最後の3マスと出港後最初の3マスは岸と平行を保ち、外洋航路は実際に繋がった水域に沿って迂回します。",
      "経路キャッシュ・画面内判定・モデル遅延読み込みを追加し、重複した経路探索を回避。画面外の港はほぼ計算負荷を増やしません。",
      "色を選べる中英バイリンガル都市ネームプレートを追加し、建物・樹木・オーバーレイのビューポートカリングを拡大して大都市のパフォーマンスを改善しました。",
    ] },
    "v3.6.0": { title: "車公おみくじ", items: [
      "香城オリジナルの七言おみくじ18本を追加（大吉・中吉・凶各6本）。毎年旧正月に官僚が代表して寺院でおみくじを引きます。",
      "結果は経済・株価暴落・疫病の状況で軽く重み付けされ、直近3年の番号を避けます。結果と当時の都市状況はセーブデータに記録され、再読み込みで引き直されません。",
      "各おみくじには本文・政府の解説・寺男による解説・市民のシニカルな反応3件が付属し、フォーラムとティッカーのみに掲載され、ブロッキングな号外は表示されません。",
      "「工業ビル再活性化」政策を追加。工業需要・収入・汚染削減と引き換えに工業地区周辺の深刻な交通渋滞を招きます。",
      "科学研究発展法の可決が前提の「強国製造20XX」、および仮設ステージ設営・公的補助・研究受賞に関する遅延ニュースを追加。",
      "フォーラムの各カテゴリで最新ニュースが上部に固定され、表示は最大15件に。まれに発生する中学校実験室爆発イベントも追加しました。",
    ] },
    "v3.5.0": { title: "夢のアイスクリームカー", items: [
      "晴れまたは曇りの日、アイスクリームカーが小学校・中学校・専門学校・大学、および実際に観光客を集める観光地をランダムに巡回します。",
      "現在ズーム表示されている画面の外から進入し、道路沿いに目的地へ向かい、香港式の左側通行に従って建物と同じ側の歩道端を選びます。",
      "進入・退出時は前方に傾いたカーブで自然に路肩へ寄り、アイスクリームカーの音楽を再生してから車線に合流し、現在の画面外へ出て行きます。",
      "アイスクリームカーの音楽は他の都市環境音とミックスされ、環境音量・カメラ距離・ゲームの一時停止状態に追従します。",
      "セーブデータにマップ中心位置・ズーム倍率・回転方向が記録され、再読み込み後に視点がリセットされなくなりました。旧セーブデータも引き続き使用可能です。",
      "通常の人口増加に関する重複通知を廃止。特殊建築の解禁など重要な通知は引き続き表示されます。",
    ] },
    "v3.4.0": { title: "可視化された交通・香港式左側通行・山道と橋のアップデート", items: [
      "バス・自家用車・ミニバス・タクシー・トラック・バンなど19種類、方向別スプライト計76枚を追加。各車種は実際の全長比に応じた都市スケールで表示されます。",
      "交通量は可視範囲内の交通負荷に応じて重み付けして生成され、香港式左側通行、分離された対面通行レーン、交差点でのカーブ旋回、車間安全距離を採用しています。",
      "車両は高架道路・通常の坂・尾根・橋の坂・橋面を連続して走行可能。上り坂では減速し、下り坂やカメラ回転時も正しい高さと向きを維持します。",
      "一定のズーム倍率まで拡大した時のみ車両が遅延読み込みされ、縮小または画面外に出ると消去。画面外の道路は交通を生成・描画しません。",
      "地形のビューポートカリング、バッチ生成、区間転送の制限、段階的なテクスチャ読み込み、深度のバッチ更新を追加し、大都市の読み込みとパン操作時のパフォーマンスを改善しました。",
      "交通はあくまで視覚レイヤーであり、都市経済・交通マップ・セーブフォーマットには影響しません。旧都市データもそのまま読み込めます。",
    ] },
    "v3.3.0": { title: "大型プロジェクト、都市ニュース、特殊建築解禁のアップデート", items: [
      "オーシャンパークは人口・収入・黒字・経済指数で審査される8×8の議会プロジェクトに変更。空港などの大型プロジェクトは旧セーブデータ向けのフットプリントフォールバックを維持します。",
      "空港承認・オーシャンパークのイベント・株価暴落に関するフォーラム画像とニュースを追加。シグナル8号以上では台風名と天文台長にちなんだ避難・浸水投稿が生成されます。",
      "著名人訪問・コンサート・ペンギン保護・教会・大学に関するニュースは、該当する建物が実際に存在することを条件とするようになりました。",
      "サイエンスパークのモデルを2段階の安全な読み込みで再有効化。工業地区モデルの分類とテクスチャ読み込み失敗時の保護を改善しました。",
      "コンテナ港のビーチ海岸線・重複した岸辺・回転方向を修正。海岸マスをインデックス化し、大都市での回転時に数千万回スキャンする問題を回避しました。",
      "特殊建築解禁の完全なマニュアル、ゲーム内ヘルプ、議員スタイルの初回解禁ティッカー通知を追加しました。",
    ] },
    "v3.2.0": { title: "新しい都市スカイライン、住宅・商業のグレード分け、「ローズガーデン計画」", items: [
      "住宅・商業モデルにL／M／H／UHのグレードを追加。地価・景観・環境・経済・健康・都市施設に応じて、より階層的な住宅街と商業中心地を形成します。",
      "高級住宅は条件を満たした低密度住宅区にのみ出現。世界クラスの超高層ビルは証券取引所・空港・良好なビジネス環境を備えた高密度商業区にのみ出現します。",
      "新空港は12×12の「ローズガーデン計画」として登場。人口・財政・経済条件をクリアし議会の承認を得て初めて建設が解禁されます。",
      "公共サービス・レジャー文化施設・ランドマークのメニューを再分類。大学・コミュニティカレッジ・警察署・消防署のモデルが順番に切り替わり、マップに多様性が生まれます。",
      "アイソメトリックアンカー、コンテナ港4×4モデル、ロスレスWebPリリースパイプラインを全面刷新し、ズーム時のジャギー・テクスチャ安定性・デスクトップ版の容量を改善しました。",
    ] },
    "v3.1.8": { title: "言語切り替え後に都市の地形高度が大規模に崩れる不具合を修正", items: [
      "内蔵の都市地形プレビューはプレビュー用データのみを返すようになり、台北など他都市のプレビュー高度がプレイ中の都市に書き込まれることがなくなりました。",
      "ゲーム開始後に英語・繁体字中国語・日本語を切り替えても、非表示になったランディング画面の地形プレビューがバックグラウンドで更新されなくなりました。",
      "地形プレビューの分離を検証する回帰テストを追加し、新規ゲームは正常に高度を生成しつつ、プレビューが本番マップを汚染しないことを保証しました。",
    ] },
    "v3.1.7": { title: "法案結果ニュース画像の修正と無効なモデル読み込みの整理", items: [
      "法案可決3ヶ月後の効果ニュースは、パッケージ内に実在する <code>UI/news/*.webp</code> 画像を使用するよう変更。ポップアップ表示前にパスを統一し、DMG版・EXE版での画像切れを修正しました。",
      "起動時に読み込もうとしていた既に削除済みの <code>Models/PNG/buildingTiles_*.png</code> モデル78個の読み込み要求と、関連する未使用の旧配置・カタログコードを削除し、コンソールに404が延々と出続ける問題を解消しました。",
      "無効になっていた商業建築のフォールバックファイル名を整理し、起動時・フォールバック時のすべてのモデルパスに対応ファイルが存在することを確認しました。",
    ] },
    "v3.1.3": { title: "フォーラム画像切れの修正と投稿頻度の低減", items: [
      "台風・暴風雨・学術ランキング・過去の人気歌手・無料アイスクリーム・香城の光のショーなど、フォーラムの「特別イベント」画像15枚が、移行前の古い.pngパスを指したままになっていた（実ファイルは既に.webpへ移行済み）ため、すべて表示が壊れていました。全パスを修正し、投稿作成時の画像検証も同じロジックを使うようにしたことで、修正済みのパスを誤ってブロックしなくなりました。",
      "以前はフォーラムが毎ゲーム月、特別な出来事が無くても新規投稿していたため、長時間プレイすると煩わしく、ゲームの動作も遅くなっていました。現在は本当に何か起きた場合（台風・新政策・数値が閾値に達した・季節の話題など）のみ当月中に投稿し、何もなければ最長3ヶ月ごとに雑談投稿を1件補うだけになりました。",
    ] },
    "v3.1.2": { title: "AIニュースに3回連続失敗での自動停止機能を追加", items: [
      "AIニュースサービスが一時的に利用不可（クォータ超過など）になると、フォーラムはコメント未生成の投稿すべてに対して延々とリトライを続け、短時間に大量のリクエストが集中して画像や効果音の読み込みまで巻き込んで失敗させていました。",
      "ティッカーニュース・立法会キャラクターニュース・フォーラムコメントは同じ「3回失敗」機構を共有するようになり、3回連続で失敗するとAIニュースサービス全体を自動停止して通知を表示。それぞれが無限にリトライしてゲーム全体を遅くすることがなくなりました。",
      "設定画面でAIニュースを再度有効にすると即座にテスト生成を実行し、同様に3回失敗ルールで保護されます。再び3回連続失敗すると再度自動停止します。",
    ] },
    "v3.1.1": { title: "フォーラムニュース画像切れの修正", items: [
      "v3.1.0ではフォーラムとニュースポップアップの画像が404になっていました。不足していた画像ファイルを補い、正常に表示されるようになりました。",
    ] },
    "v3.1.0": { title: "立法会議事堂の再設計と香城フォーラムのAIコメント", items: [
      "法案・条例が長い一覧から折りたたみ式カテゴリに変更：財政経済、公共安全と交通、環境と都市計画、教育と科学研究、社会福祉、統治改革、そして単発予算の特別決議を独立カテゴリとして追加。",
      "各法案・決議に提案した官僚または議員の肖像が表示されるように。議事堂画面は実写背景を使用し、動議が採決に入ると進行状況が表示されます。",
      "官僚の専門的意見と議員の立場表示を、縦一列のリストから左右交互のディベート風カードに変更しました。",
      "香城フォーラムのコメントがAI生成に対応：市民2〜3件、官僚1〜2件。コメントが生成され続けなかったトークン切り捨ての不具合を修正し、不安定なモデルを自動回避するフォールバック機構を追加しました。",
      "音楽音量と新しく追加された都市環境音量が前回の設定を記憶するように。天候の視覚効果はデフォルトでオンのままです。",
      "トップバーのメニューを再分類し、表示設定と一般設定を分離。トップバーと重複していた速度ボタンを削除しました。",
    ] },
    "v3.0.0": { title: "立法会システム、AIキャラクターニュース、台風シグナル天候の刷新", items: [
      "立法会を追加：実名を持つ官僚・議員10名が、税率・治安・汚染・医療などの実際の都市データに応じて反応します。キャラクター名は変更可能です。",
      "AIニュースに「キャラクターニュース」を追加：官僚・議員の政策への反応、いつでも依頼できるインタビュー、天文台長による台風シグナル発表。AI以外にもすべてルールベースのフォールバックを用意しました。",
      "台風は北西太平洋の実際の命名リスト（中日対訳）を使用。シグナルは実際にシミュレートされた風速に応じて1→3→8→（9→10）→8→3→1という現実的な進行で上下します。暴風雨警報は天文台の降雨量基準に基づき黄・赤・黒の3段階に分かれます。",
      "画面上部に天候ステータスバー（気温・湿度・シグナルバッジ）を追加し、雨粒のパーティクルや雷鳴・稲光の効果を追加。効果の強さは風雨と連動します。設定で視覚効果をオフにでき、古い環境のPCにも配慮しました。",
      "立法会の完成や証券取引所の初取引日、シグナル8号以上の発生時に、新聞風の「号外」トップページがポップアップするようになりました。",
      "香港式の地域環境ホワイトノイズを追加：商業・複合エリアにズームインするほど都市の環境音が聞こえ、純粋な住宅エリアにズームインすると静かな住宅の雰囲気に戻ります。天候によって雨や台風の音も重なります。",
    ] },
    "v2.0.0": { title: "クラウドAI地区ニュースと都市生活シミュレーション", items: [
      "Ollama Cloud を使ったオプションのAIニュースを追加。香港ローカルの編集口調で都市の実況を「香城快報」として執筆します。",
      "天候・暴風雨・台風の段階と市民のアクティビティを追加し、交通・経済・ニュース内容と連動させました。",
      "プレイヤーが命名できる香港式バイリンガル地区標識を追加。各地区の交通・教育・医療・汚染・地価・人口が地域ニュースに影響します。",
      "APIキーはGitHubやインストーラーに含まれません。プレイヤーがインストール後に一度入力し、システムが安全に保存します。",
      "標識の改名・設置・撤去・表示設定に安全なオートセーブを追加。セーブフォーマットはバージョン12に更新されました。",
    ] },
    "v1.1.0": { title: "交通指数システムと情報マップの統合", items: [
      "交通指数シミュレーションと交通オーバーレイマップを追加しました。",
      "高い渋滞度は住宅・商業需要を低下させ、都市発展スコアにも影響します。",
      "市役所メニューがすべてのオーバーレイを情報マップウィンドウに統合しました。",
    ] },
    "v1.0.5": { title: "Windows自動アップデート初版", items: [
      "Windowsデスクトップ版に自動アップデートチェック、バックグラウンドダウンロード、再起動して適用するフローを追加しました。",
      "未署名のmacOS版では新バージョンの通知を表示し、ダウンロードページを直接開いて手動更新できるようにしました。",
      "リリースにはWindowsアップデーター用メタデータ（<code>latest.yml</code>とセットアップのblockmap）も同時にアップロードされます。",
      "サイトのダウンロード統計は公開ダウンロードファイルのみをカウントし、アップデーターのメタデータは除外するようになりました。",
    ] },
    "v1.0.4": { title: "医療システム、読み込み修正、大型建築の表示改善", items: [
      "病院・健康指数・平均寿命・医療カバー率・健康マップの初版を追加しました。",
      "疫病・医療キャパシティ・公衆衛生政策の初版を追加（禁煙政策や児童健康プログラムなど）。",
      "都市の読み込み待機フローを修正し、ランディングサイトやゲームシーンの準備が整う前の読み込み失敗を防止しました。",
      "地形・道路・建物・エフェクトの深度帯フォールバック方式に変更し、大型の4x4建築が地面に隠れてしまう問題を改善しました。",
    ] },
    "v1.0.3": { title: "デスクトップインストーラーの同期", items: [
      "macOS Apple Silicon版とmacOS Intel版のDMGを別々に提供するようになりました。",
      "Windowsのインストーラー版・ポータブル版のダウンロードリンクを同期しました。",
      "リリースプロセスのドキュメントを更新し、今後ゲーム・サイト・インストーラーを一括更新しやすくしました。",
    ] },
  },
};

function buildLocalizedChangelog(lang) {
  const base = SITE_CHANGELOG["zh-HK"];
  if (lang === "zh-HK") return base;
  const overrides = SITE_CHANGELOG_TRANSLATIONS[lang] || {};
  return base.map((entry) => {
    const override = overrides[entry.version];
    return override
      ? { ...entry, title: override.title, items: override.items }
      : entry;
  });
}

// ── Static UI text ───────────────────────────────────────────────────────────
const SITE_TEXT = {
  "zh-HK": {
    meta: {
      title: "香城模擬器 | Heung Shing Simulator",
      description: "免費下載《香城模擬器》：一款向 SimCity 2000 致敬、以香港城市生活為靈感嘅城市建設遊戲。免費遊玩，分享及再利用請參閱版權條款。",
      ogDescription: "由街道、天氣到議會、股市同公共交通，一齊建設屬於你嘅香城。遊戲免費下載；歡迎分享官方連結，其他用途請參閱版權條款。",
    },
    nav: { home: "首頁", trailer: "預告片", gallery: "玩法與截圖", downloads: "免費下載", requirements: "配置要求", guide: "遊戲指南", stats: "統計", changelog: "版本", github: "GitHub" },
    hero: {
      eyebrowPrefix: "香城模擬器",
      title: "香城模擬器",
      versionBadge: "v6.4.3 — 【上車】",
      versionDesc: "6.4.3【上車】：買巴士好似 OpenTTD 咁睇住縮圖揀，十款巴士（九巴、城巴、新巴、中巴、龍運機場巴士，新舊款都有）各有載客量、速度同價錢，路上用返自己款式，夜晚亮車頭車尾燈；6.4.2 輕鐵都有得揀，七款由 1988 年原裝橙色到港鐵色，兩卡車門同一邊。仲有地圖外圍按鄰區出農田魚塘、村屋或者延續落去嘅市區；中文分開香港中文同台灣中文；天橋、懸索橋、各款站牌同跟住時間天氣變色嘅天空雲彩。",
      lede: "一款向 SimCity 2000 致敬、以香港城市生活為靈感嘅城市建設遊戲。起街道、規劃社區、經營自己嘅香城巴士公司、處理議會同天氣，再睇住一座有性格嘅香城慢慢成長。",
      freeLabel: "完全免費 · 瀏覽器 + macOS + Windows · 本機存檔",
      downloadBtn: "【免費下載】",
      latestBtn: "最新版本",
      guideBtn: "睇遊戲指南",
      shareNote: "歡迎免費遊玩，同朋友分享官方連結、截圖同介紹。影片、素材同遊戲再散布嘅使用範圍，請參閱版權條款。",
    },
    sharing: {
      eyebrow: "Made to be shared",
      title: "一份想同大家分享嘅城市遊戲",
      desc: "香城模擬器係一個免費嘅個人創作，希望將香港街道、城市治理同老派城市模擬嘅樂趣放埋一齊。有興趣就下載嚟玩，唔需要付費。",
      downloadLink: "揀你嘅版本，免費開始建城 →",
      ariaLabel: "分享及出處說明",
      creditLabel: "分享時請註明",
      creditText: "《香城模擬器 / Heung Shing Simulator》",
      creditDesc: "分享官方連結、截圖同介紹時，請保留作品名稱及原始連結。影片、素材再利用同安裝包散布另依版權條款。",
    },
    trailer: {
      eyebrow: "Trailer",
      title: "先睇預告片",
      intro: "香城模擬器嘅 YouTube 預告片，由 Diablock Channel 製作：先睇畫面，再免費下載。",
      frameTitle: "香城模擬器預告片",
      watch: "在 YouTube 觀看 ↗",
    },
    film: {
      nav: "夜繽紛特輯",
      eyebrow: "90 秒遊戲旅遊特輯",
      title: "香城夜繽紛",
      intro: "聖誕大廈燈飾、端午龍舟競渡、七月十四阿飄、UFO 到訪，仲有維港煙花壓軸。香城生活，多姿多彩。",
      details: "遊戲配樂 · 廣東話字幕 · 90 秒 · 1080p",
      playerLabel: "香城夜繽紛：香城生活，多姿多彩",
      download: "下載影片（1080p MP4）",
    },
    gallery: {
      eyebrow: "Gameplay & Screenshots",
      title: "一張圖，一段香城故事",
      intro: "唔只係睇畫面：每張截圖都同相關玩法放埋一齊。撳任何圖片就可以放大，慢慢睇城市細節。",
      openImage: "放大截圖",
      closeImage: "關閉",
    },
    stats: {
      latestVersion: "最新版本",
      totalDownloads: "總下載次數",
      totalViews: "入口瀏覽",
      loading: "載入中",
      publishedSuffix: "發布",
      downloadsUnit: "次下載",
      notAvailable: "暫未提供",
      viewsNotAvailable: "瀏覽次數暫未提供",
      viewsAlt: "入口瀏覽次數",
    },
    requirements: {
      eyebrow: "System Requirements",
      title: "硬體配置要求",
      intro: "遊戲以 Electron 桌面程式運行，用 WebGL 硬體加速渲染。城市越大、夜晚越多燈，對顯示卡嘅要求越高。",
      headers: ["項目", "最低配置", "建議配置"],
      rows: [
        ["作業系統", "macOS 12 Monterey 或以上；Windows 10（64 位元）或以上", "macOS 14 Sonoma 或以上；Windows 11"],
        ["處理器", "64 位元雙核心（2018 年或之後嘅 Intel／AMD）", "四核心或以上（Intel Core i5 第 10 代／AMD Ryzen 5 或更新）；Apple Silicon M1 或以上"],
        ["記憶體", "4 GB", "8 GB 或以上"],
        ["顯示卡", "支援 WebGL 2 硬體加速嘅 GPU（Intel UHD 620／Iris Plus 或同級以上），並已安裝正常驅動程式", "Apple Silicon 內建 GPU，或獨立顯示卡（GeForce GTX 1050／Radeon RX 560 或以上）"],
        ["儲存空間", "1 GB 可用空間（安裝檔約 340–370 MB，安裝後約 600 MB）", "2 GB 可用空間（預留存檔同自動更新）"],
        ["顯示器", "1280 × 800（遊戲視窗最細 1024 × 700）", "1920 × 1080 或以上"],
        ["網絡", "唔需要——遊戲完全離線可玩", "選用：開場畫面嘅天文台實時天氣、AI 新聞（自備 Ollama）、自動檢查更新"],
        ["輸入裝置", "滑鼠（滾輪縮放）同鍵盤", "同上"],
      ],
      notes: [
        "參考數據（Intel Core i5-8279U＋Iris Plus 655 內建顯示卡，1440 × 872）：10 萬人口城市日間 58 fps、夜晚 43 fps；34 萬人口城市約 30 fps。",
        "虛擬機、遠端桌面或以 Safe Mode 開機時通常冇硬體加速，會退回軟件渲染（1–2 fps），唔建議喺呢啲環境遊玩。",
        "安裝檔尚未簽章：macOS Gatekeeper 或 Windows SmartScreen 可能會喺第一次開啟時要求確認。",
      ],
    },
    downloads: {
      eyebrow: "Downloads",
      title: "選擇你的平台",
      intro: "遊戲本體免費下載。揀返你部電腦嘅版本，就可以開始建立自己嘅香城。",
      cards: [
        { platform: "macOS", title: "Mac Apple Silicon", desc: "適合 M1、M2、M3、M4 或更新的 Mac。下載 DMG 後拖入「應用程式」即可安裝。", btn: "下載 ARM64 DMG" },
        { platform: "macOS", title: "Mac Intel", desc: "適合 Intel CPU 的 Mac。下載 DMG 後拖入「應用程式」即可安裝。", btn: "下載 Intel DMG" },
        { platform: "Windows", title: "Windows 安裝版", desc: "推薦大部分玩家使用。安裝後會加入一般應用程式捷徑。", btn: "下載安裝版 EXE" },
        { platform: "Windows", title: "Windows 免安裝版", desc: "不用安裝，下載後直接執行。適合快速試玩。", btn: "下載免安裝版 EXE" },
        { platform: "Android", title: "Android App", desc: "Android 7 或以上，需要 Chrome。全螢幕玩網頁版，存檔同 Chrome 共用，每次更新自動用最新版本。下載 APK 後安裝，手機可能要你允許安裝「未知來源」app。", btn: "下載 Android APK" },
      ],
      notice: "AI 新聞屬選用功能。安裝後請在「設定 → AI 新聞」貼上你自己嘅 Ollama API key；遊戲及安裝檔不包含任何開發者密鑰。未設定 AI 亦可照常使用模擬新聞。現時安裝檔尚未完成簽章，macOS Gatekeeper 或 Windows SmartScreen 可能會在第一次開啟時要求確認。",
    },
    manual: {
      intro: "除資金、空地及 footprint 外，以下建築需要額外城市條件。首次達標時，遊戲走馬燈及香城討論區會發出一次解鎖通知。",
      tableHeaders: ["建築", "解鎖條件", "上限／選單行為"],
      notesTitle: "分區自然生成",
      sourceLink: "閱讀完整數值規格",
    },
    changelog: { eyebrow: "Release Notes", title: "版本變更說明" },
    features: {
      title: "建設、治理、迭代",
      desc: "劃設住宅、商業與工業區，興建道路、公園、公共設施與發電廠；再起貨櫃碼頭、機場同自己嘅巴士公司，令城市真正運作起嚟。一個顯示日就係遊戲入面一個月：日出日落、天氣、颱風同議會法案全部跟同一個時鐘行，入夜之後每棟樓都有自己嘅開燈習慣。放置雙語路牌建立分區，再由討論區、報章同 AI 新聞講返你座城市嘅故事。",
    },
    footer: { tagline: "香城模擬器 · 免費遊玩，歡迎分享官方連結", releaseInfo: "版本資訊", blog: "開發blog" },
    shell: {"home": "首頁", "campaign": "玩轉18區", "features": "遊戲特色", "downloads": "免費下載", "guide": "遊戲攻略", "community": "香城街坊", "releases": "版本紀錄", "gallery": "遊戲畫廊", "menu": "航海日誌", "skip": "跳到內容", "brandTag": "官方電腦遊戲", "badgeView": "Best viewed 1024×768", "badgePresents": "香城市政規劃局 Presents", "badgeMade": "Made in Heung Shing", "langLabel": "語言", "tabs": {"home": "首頁", "campaign": "玩轉18區", "features": "遊戲特色", "downloads": "免費下載", "guide": "遊戲攻略", "community": "香城街坊"}},
    home: {"heroKicker": "官方電腦遊戲 · 全中文 · 完全免費", "heroSlogan": "由你話事！打造屬於你嘅香城。", "heroLede": "向 SimCity 2000 致敬嘅香港城市建設遊戲：起街道、劃分區、經營巴士公司、應付議會同颱風，再玩轉香港 18 區。", "heroPlatforms": "瀏覽器 · Windows · macOS · Android", "boxAlt": "香城模擬器盒裝封面：維港日落、金毛玲同玩轉18區", "newsKicker": "THE QUEEN'S ORDERS", "newsTitle": "最新密令", "newsAll": "全部版本紀錄 →", "newsSeal": "皇家火漆", "countersTitle": "香城人氣", "campaignKicker": "THE 18 DISTRICTS", "campaignTitle": "玩轉18區", "campaignIntro": "女皇一封密令，你由北區上任。香港 18 區每區一章，喺真實地區地圖上建城，三粒星過關。", "campaignPick": "撳地圖上嘅點或者下面嘅區名睇章節。", "chapter": "第 {n} 章", "mayorsTitle": "揀你嘅市長", "mayorsText": "六位香城市長任你揀，亦可以用遊戲入面 30 幾位角色做你嘅樣。", "featuresKicker": "FEATURES", "featuresTitle": "遊戲特色", "features": [{"title": "規劃建設 · 發展全城", "text": "劃住宅、商業、工業區，起道路同公共設施，睇住城市一格格長大。"}, {"title": "電車穿梭 · 城市脈動", "text": "經營自己嘅巴士公司，再加電車、地鐵、輕鐵同渡輪。"}, {"title": "市政會議 · 由你話事", "text": "官員同議員各有立場，法案要拉夠票先通過。"}, {"title": "日夜天氣 · 颱風訊號", "text": "一日一個月：日出日落、落雨打風，入夜萬家燈火。"}, {"title": "節慶盛事 · 地道風情", "text": "年宵花市、端午龍舟、中秋火龍、盂蘭、聖誕燈飾。"}, {"title": "討論區 · 報紙新聞", "text": "街坊喺討論區讚你鬧你，報紙同 AI 新聞講返你座城嘅故事。"}], "galleryLink": "睇晒 31 張截圖同影片 →", "downloadsKicker": "DOWNLOADS", "downloadsHost": "揀好機種，準備登機！", "playCardTitle": "網頁版即玩", "playCardText": "唔使安裝，開瀏覽器就玩；手機會自動用觸控版。", "requirementsToggle": "硬件配置要求", "webHelpToggle": "網頁版存檔同備份", "communityKicker": "COMMUNITY", "communityTitle": "香城街坊", "community": [{"text": "遊戲入面嘅城市新聞同街坊留言，喺官網都睇得到。"}, {"text": "有意見、有 bug、有心聲？貼張 memo 上牆。"}, {"text": "登記做街坊會員（自選），之後有更多互動。"}, {"text": "申請一句 120 字內嘅廣告，批准後喺遊戲走馬燈播。"}], "go": "去睇 →"},
    changelogPage: {"kicker": "RELEASE HISTORY", "title": "版本紀錄", "intro": "香城由第一個版本到而家嘅每一次更新。最新一組已經展開，其他撳開睇。", "group": "{major}.x 系列", "count": "{n} 個版本", "latest": "最新"},
    galleryPage: {"kicker": "GALLERY", "title": "遊戲畫廊", "intro": "撳圖放大，慢慢睇香城嘅細節。", "videos": "影片"},
  },
  "zh-TW": {
    meta: {
      title: "香城模擬器 | Heung Shing Simulator",
      description: "免費下載《香城模擬器》：一款向 SimCity 2000 致敬、以香港城市生活為靈感的城市建設遊戲。免費遊玩，分享與再利用請參閱版權條款。",
      ogDescription: "從街道、天氣到議會、股市與公共運輸，一起建設屬於你的香城。遊戲免費下載；歡迎分享官方連結，其他用途請參閱版權條款。",
    },
    nav: { home: "首頁", trailer: "預告片", gallery: "玩法與截圖", downloads: "免費下載", requirements: "配置要求", guide: "遊戲指南", stats: "統計", changelog: "版本", github: "GitHub" },
    hero: {
      eyebrowPrefix: "香城模擬器",
      title: "香城模擬器",
      versionBadge: "v6.4.3 — 【上車】",
      versionDesc: "6.4.3【上車】：買公車像 OpenTTD 一樣看著縮圖挑，十款公車（九巴、城巴、新巴、中巴、龍運機場巴士，新舊款都有）各有載客量、速度與價格，路上以自己的款式出現，晚上亮頭燈尾燈；6.4.2 輕鐵也能挑了，七款從 1988 年原廠橘色到港鐵塗裝，兩節車門在同一側。還有地圖外圍依鄰區出現農田魚塭、村落或延續的市區；中文分為香港中文與台灣中文；天橋、懸索橋、各式站牌與隨時間天氣變色的天空雲彩。",
      lede: "一款向 SimCity 2000 致敬、以香港城市生活為靈感的城市建設遊戲。興建街道、規劃社區、經營自己的香城公車公司、處理議會與天氣，看著一座有個性的香城慢慢成長。",
      freeLabel: "完全免費 · 瀏覽器 + macOS + Windows · 本機存檔",
      downloadBtn: "【免費下載】",
      latestBtn: "最新版本",
      guideBtn: "查看遊戲指南",
      shareNote: "歡迎免費遊玩，與朋友分享官方連結、截圖與介紹。影片、素材與遊戲再散布的使用範圍，請參閱版權條款。",
    },
    sharing: {
      eyebrow: "Made to be shared",
      title: "一款想和大家分享的城市遊戲",
      desc: "香城模擬器是一個免費的個人創作，希望把香港街道、城市治理與經典城市模擬的樂趣放在一起。有興趣就下載來玩，不需要付費。",
      downloadLink: "選擇你的版本，免費開始建城 →",
      ariaLabel: "分享與出處說明",
      creditLabel: "分享時請註明",
      creditText: "《香城模擬器 / Heung Shing Simulator》",
      creditDesc: "分享官方連結、截圖與介紹時，請保留作品名稱及原始連結。影片、素材再利用與安裝包散布另依版權條款。",
    },
    trailer: {
      eyebrow: "Trailer",
      title: "先看預告片",
      intro: "香城模擬器的 YouTube 預告片，由 Diablock Channel 製作：先看畫面，再免費下載。",
      frameTitle: "香城模擬器預告片",
      watch: "在 YouTube 觀看 ↗",
    },
    film: {
      nav: "節慶特輯",
      eyebrow: "90 秒遊戲旅遊特輯",
      title: "香城夜繽紛",
      intro: "聖誕大樓燈飾、端午龍舟競渡、農曆七月十四的幽靈、UFO 來訪，最後以維港煙火壓軸。香城生活，多姿多彩。",
      details: "遊戲配樂 · 廣東話字幕 · 90 秒 · 1080p",
      playerLabel: "香城夜繽紛：香城生活，多姿多彩",
      download: "下載影片（1080p MP4）",
    },
    gallery: {
      eyebrow: "Gameplay & Screenshots",
      title: "一張圖，一段香城故事",
      intro: "不只是看畫面：每張截圖都和相關玩法放在一起。點擊任何圖片即可放大，慢慢欣賞城市細節。",
      openImage: "放大截圖",
      closeImage: "關閉",
    },
    stats: {
      latestVersion: "最新版本",
      totalDownloads: "總下載次數",
      totalViews: "網站瀏覽次數",
      loading: "載入中",
      publishedSuffix: "發布",
      downloadsUnit: "次下載",
      notAvailable: "暫無資料",
      viewsNotAvailable: "瀏覽次數暫無資料",
      viewsAlt: "網站瀏覽次數",
    },
    requirements: {
      eyebrow: "System Requirements",
      title: "硬體配置需求",
      intro: "遊戲以 Electron 桌面程式運行，使用 WebGL 硬體加速渲染。城市越大、夜晚燈光越多，對顯示卡的要求越高。",
      headers: ["項目", "最低配置", "建議配置"],
      rows: [
        ["作業系統", "macOS 12 Monterey 或以上；Windows 10（64 位元）或以上", "macOS 14 Sonoma 或以上；Windows 11"],
        ["處理器", "64 位元雙核心（2018 年或之後的 Intel／AMD）", "四核心或以上（Intel Core i5 第 10 代／AMD Ryzen 5 或更新）；Apple Silicon M1 或以上"],
        ["記憶體", "4 GB", "8 GB 或以上"],
        ["顯示卡", "支援 WebGL 2 硬體加速的 GPU（Intel UHD 620／Iris Plus 或同級以上），並已安裝正常驅動程式", "Apple Silicon 內建 GPU，或獨立顯示卡（GeForce GTX 1050／Radeon RX 560 或以上）"],
        ["儲存空間", "1 GB 可用空間（安裝檔約 340–370 MB，安裝後約 600 MB）", "2 GB 可用空間（預留存檔與自動更新）"],
        ["顯示器", "1280 × 800（遊戲視窗最小 1024 × 700）", "1920 × 1080 或以上"],
        ["網路", "不需要——遊戲完全離線可玩", "選用：開場畫面的天文台即時天氣、AI 新聞（自備 Ollama）、自動檢查更新"],
        ["輸入裝置", "滑鼠（滾輪縮放）與鍵盤", "同上"],
      ],
      notes: [
        "參考數據（Intel Core i5-8279U＋Iris Plus 655 內建顯示卡，1440 × 872）：10 萬人口城市日間 58 fps、夜晚 43 fps；34 萬人口城市約 30 fps。",
        "虛擬機、遠端桌面或以安全模式開機時通常沒有硬體加速，會退回軟體渲染（1–2 fps），不建議在這些環境遊玩。",
        "安裝檔尚未簽章：macOS Gatekeeper 或 Windows SmartScreen 可能會在第一次開啟時要求確認。",
      ],
    },
    downloads: {
      eyebrow: "Downloads",
      title: "選擇你的平台",
      intro: "遊戲本體免費下載。選擇適合你電腦的版本，就可以開始建立自己的香城。",
      cards: [
        { platform: "macOS", title: "Mac Apple Silicon", desc: "適合 M1、M2、M3、M4 或更新的 Mac。下載 DMG 後拖曳到「應用程式」即可安裝。", btn: "下載 ARM64 DMG" },
        { platform: "macOS", title: "Mac Intel", desc: "適合 Intel CPU 的 Mac。下載 DMG 後拖曳到「應用程式」即可安裝。", btn: "下載 Intel DMG" },
        { platform: "Windows", title: "Windows 安裝版", desc: "推薦大多數玩家使用。安裝後會加入一般應用程式捷徑。", btn: "下載安裝版 EXE" },
        { platform: "Windows", title: "Windows 免安裝版", desc: "不用安裝，下載後直接執行。適合快速試玩。", btn: "下載免安裝版 EXE" },
        { platform: "Android", title: "Android App", desc: "Android 7 或以上，需要 Chrome。全螢幕遊玩網頁版，存檔與 Chrome 共用，每次更新自動使用最新版本。下載 APK 後安裝，手機可能會要求允許安裝「未知來源」的應用程式。", btn: "下載 Android APK" },
      ],
      notice: "AI 新聞屬選用功能。安裝後請在「設定 → AI 新聞」貼上你自己的 Ollama API key；遊戲及安裝檔不包含任何開發者金鑰。未設定 AI 也可照常使用模擬新聞。目前安裝檔尚未完成簽章，macOS Gatekeeper 或 Windows SmartScreen 可能會在第一次開啟時要求確認。",
    },
    manual: {
      intro: "除資金、空地及 footprint 外，以下建築需要額外城市條件。首次達標時，遊戲跑馬燈及香城討論區會發出一次解鎖通知。",
      tableHeaders: ["建築", "解鎖條件", "上限／選單行為"],
      notesTitle: "分區自然生成",
      sourceLink: "閱讀完整數值規格",
    },
    changelog: { eyebrow: "Release Notes", title: "版本更新說明" },
    features: {
      title: "建設、治理、迭代",
      desc: "劃設住宅、商業與工業區，興建道路、公園、公共設施與發電廠；再蓋貨櫃碼頭、機場與自己的公車公司，讓城市真正運作起來。一個顯示日就是遊戲裡的一個月：日出日落、天氣、颱風與議會法案全部依同一個時鐘運行，入夜之後每棟樓都有自己的開燈習慣。放置雙語路牌建立分區，再由討論區、報紙與 AI 新聞說出你這座城市的故事。",
    },
    footer: { tagline: "香城模擬器 · 免費遊玩，歡迎分享官方連結", releaseInfo: "版本資訊", blog: "開發部落格" },
    shell: {"home": "首頁", "campaign": "玩轉18區", "features": "遊戲特色", "downloads": "免費下載", "guide": "遊戲攻略", "community": "香城街坊", "releases": "版本紀錄", "gallery": "遊戲畫廊", "menu": "航海日誌", "skip": "跳到內容", "brandTag": "官方電腦遊戲", "badgeView": "Best viewed 1024×768", "badgePresents": "香城市政規劃局 Presents", "badgeMade": "Made in Heung Shing", "langLabel": "語言", "tabs": {"home": "首頁", "campaign": "玩轉18區", "features": "遊戲特色", "downloads": "免費下載", "guide": "遊戲攻略", "community": "香城街坊"}},
    home: {"heroKicker": "官方電腦遊戲 · 全中文 · 完全免費", "heroSlogan": "由你作主！打造屬於你的香城。", "heroLede": "向 SimCity 2000 致敬的香港城市建設遊戲：興建街道、規劃分區、經營公車公司、應付議會與颱風，再玩轉香港 18 區。", "heroPlatforms": "瀏覽器 · Windows · macOS · Android", "boxAlt": "香城模擬器盒裝封面：維港日落、金毛玲與玩轉18區", "newsKicker": "THE QUEEN'S ORDERS", "newsTitle": "最新密令", "newsAll": "全部版本紀錄 →", "newsSeal": "皇家火漆", "countersTitle": "香城人氣", "campaignKicker": "THE 18 DISTRICTS", "campaignTitle": "玩轉18區", "campaignIntro": "女皇一封密令，你從北區上任。香港 18 區每區一章，在真實地區地圖上建城，三顆星過關。", "campaignPick": "點選地圖上的點或下方的區名查看章節。", "chapter": "第 {n} 章", "mayorsTitle": "選擇你的市長", "mayorsText": "六位香城市長任你挑選，也可以用遊戲中 30 多位角色當你的樣貌。", "featuresKicker": "FEATURES", "featuresTitle": "遊戲特色", "features": [{"title": "規劃建設 · 發展全城", "text": "劃設住宅、商業、工業區，興建道路與公共設施，看著城市一格格長大。"}, {"title": "電車穿梭 · 城市脈動", "text": "經營自己的公車公司，再加上電車、地鐵、輕鐵與渡輪。"}, {"title": "市政會議 · 由你作主", "text": "官員與議員各有立場，法案要拉到足夠票數才能通過。"}, {"title": "日夜天氣 · 颱風訊號", "text": "一天就是一個月：日出日落、下雨颳颱風，入夜萬家燈火。"}, {"title": "節慶盛事 · 在地風情", "text": "年宵花市、端午龍舟、中秋火龍、盂蘭、聖誕燈飾。"}, {"title": "討論區 · 報紙新聞", "text": "街坊在討論區讚你罵你，報紙與 AI 新聞述說你這座城的故事。"}], "galleryLink": "看完 31 張截圖與影片 →", "downloadsKicker": "DOWNLOADS", "downloadsHost": "選好機種，準備登機！", "playCardTitle": "網頁版即玩", "playCardText": "不必安裝，打開瀏覽器就能玩；手機會自動使用觸控版。", "requirementsToggle": "硬體配置要求", "webHelpToggle": "網頁版存檔與備份", "communityKicker": "COMMUNITY", "communityTitle": "香城街坊", "community": [{"text": "遊戲中的城市新聞與街坊留言，在官網也看得到。"}, {"text": "有意見、有 bug、有心聲？貼張便條上牆。"}, {"text": "登記成為街坊會員（自選），之後有更多互動。"}, {"text": "申請一句 120 字內的廣告，核准後在遊戲跑馬燈播放。"}], "go": "前往 →"},
    changelogPage: {"kicker": "RELEASE HISTORY", "title": "版本紀錄", "intro": "香城從第一個版本到現在的每一次更新。最新一組已展開，其他請點開查看。", "group": "{major}.x 系列", "count": "{n} 個版本", "latest": "最新"},
    galleryPage: {"kicker": "GALLERY", "title": "遊戲畫廊", "intro": "點圖放大，慢慢欣賞香城的細節。", "videos": "影片"},
  },
  en: {
    meta: {
      title: "Heung Shing Simulator | 香城模擬器",
      description: "Download Heung Shing Simulator for free: a city-building game inspired by Hong Kong life and made in tribute to SimCity 2000. Free to play; sharing and reuse are subject to the license.",
      ogDescription: "Build your own Heung Shing through streets, weather, council politics, markets and public transport. Free to download; see the license for sharing and reuse.",
    },
    nav: { home: "Home", trailer: "Trailer", gallery: "Gameplay & Screenshots", downloads: "Free Download", requirements: "Requirements", guide: "Game Guide", stats: "Stats", changelog: "Changelog", github: "GitHub" },
    hero: {
      eyebrowPrefix: "Heung Shing Simulator",
      title: "Heung Shing Simulator",
      versionBadge: "v6.4.3 — 【All Aboard】",
      versionDesc: "6.4.3 【All Aboard】: buy buses as in OpenTTD, choosing by their pictures - ten designs (KMB, Citybus, NWFB, CMB and the Long Win Airbus, old and new) with their own capacity, speed and price, each wearing its own look on the road and lit front and back at night; 6.4.2 does the same for the light rail, seven cars from the 1988 orange to MTR livery, a pair's doors on one side. Plus the land round the map as the district across each side, Chinese as Hong Kong Chinese and Taiwan Chinese, flyovers, suspension bridges, station signs and a sky of colour and cloud.",
      lede: "A city-building game inspired by Hong Kong life and made in tribute to SimCity 2000. Build streets, shape neighbourhoods, run your own Heung Shing Bus Company, navigate council politics and weather, then watch a city with real personality grow.",
      freeLabel: "Completely free · Browser + macOS + Windows · Local saves",
      downloadBtn: "【Free Download】",
      latestBtn: "Latest release",
      guideBtn: "Read the game guide",
      shareNote: "Play for free and share official links, screenshots and city stories. See the copyright terms for videos, asset reuse and game redistribution.",
    },
    sharing: {
      eyebrow: "Made to be shared",
      title: "A city game made for everyone to enjoy",
      desc: "Heung Shing Simulator is a free personal project that brings together Hong Kong streets, civic life and the joy of classic city simulation. If it sounds interesting, download it and play—there is nothing to buy.",
      downloadLink: "Choose your build and start for free →",
      ariaLabel: "Sharing and attribution information",
      creditLabel: "Please credit",
      creditText: "Heung Shing Simulator / 香城模擬器",
      creditDesc: "Credit the game and include its official link when sharing screenshots and articles. Videos, asset reuse and installer redistribution are subject to the copyright terms.",
    },
    trailer: {
      eyebrow: "Trailer",
      title: "Watch the trailer",
      intro: "Heung Shing Simulator trailer on YouTube, made by Diablock Channel: see it in motion, then download for free.",
      frameTitle: "Heung Shing Simulator trailer",
      watch: "Watch on YouTube ↗",
    },
    film: {
      nav: "Festival Film",
      eyebrow: "A 90-second gameplay travel film",
      title: "Heung Shing: Nights & Festivals",
      intro: "Christmas lights, dragon boat racing, wandering ghosts on the fourteenth night of the seventh lunar month, a UFO visit and a Victoria Harbour fireworks finale. Heung Shing: full of colour.",
      details: "Game soundtrack · Cantonese captions · 90 seconds · 1080p",
      playerLabel: "Heung Shing: Nights & Festivals — a city full of colour",
      download: "Download the film (1080p MP4)",
    },
    gallery: {
      eyebrow: "Gameplay & Screenshots",
      title: "Every screenshot tells a city story",
      intro: "More than a gallery: every image sits beside the feature it explains. Select any screenshot to open it at full size and explore the details.",
      openImage: "Enlarge screenshot",
      closeImage: "Close",
    },
    stats: {
      latestVersion: "Latest version",
      totalDownloads: "Total downloads",
      totalViews: "Page views",
      loading: "Loading",
      publishedSuffix: "",
      publishedPrefix: "Published ",
      downloadsUnit: "downloads",
      notAvailable: "Not available yet",
      viewsNotAvailable: "View count unavailable",
      viewsAlt: "Page view count",
    },
    requirements: {
      eyebrow: "System Requirements",
      title: "System requirements",
      intro: "The game is an Electron desktop app rendered with hardware-accelerated WebGL. The bigger the city and the more lights after dark, the more it asks of the graphics chip.",
      headers: ["", "Minimum", "Recommended"],
      rows: [
        ["OS", "macOS 12 Monterey or later; Windows 10 (64-bit) or later", "macOS 14 Sonoma or later; Windows 11"],
        ["Processor", "64-bit dual-core (Intel/AMD from 2018 on)", "Quad-core or better (10th-gen Intel Core i5 / AMD Ryzen 5 or newer); Apple Silicon M1 or later"],
        ["Memory", "4 GB", "8 GB or more"],
        ["Graphics", "A GPU with hardware-accelerated WebGL 2 (Intel UHD 620 / Iris Plus or equivalent) and a working driver", "Apple Silicon integrated GPU, or a discrete card (GeForce GTX 1050 / Radeon RX 560 or better)"],
        ["Storage", "1 GB free (installer 340–370 MB, about 600 MB installed)", "2 GB free (room for saves and updates)"],
        ["Display", "1280 × 800 (the window is at least 1024 × 700)", "1920 × 1080 or larger"],
        ["Network", "Not required — the game plays fully offline", "Optional: live Observatory weather on the title screen, AI news (your own Ollama), update checks"],
        ["Input", "Mouse with scroll wheel (zoom) and keyboard", "Same"],
      ],
      notes: [
        "Reference (Intel Core i5-8279U with integrated Iris Plus 655, 1440 × 872): a 100k-population city runs at 58 fps by day and 43 fps at night; a 340k city at about 30 fps.",
        "Virtual machines, remote desktop and Safe Mode boots usually have no hardware acceleration and fall back to software rendering at 1–2 fps; playing there is not recommended.",
        "The installers are not code-signed yet: macOS Gatekeeper or Windows SmartScreen may ask you to confirm on first launch.",
      ],
    },
    downloads: {
      eyebrow: "Downloads",
      title: "Choose your platform",
      intro: "The full game is free to download. Pick the build for your computer and start creating your own Heung Shing.",
      cards: [
        { platform: "macOS", title: "Mac Apple Silicon", desc: "For M1, M2, M3, M4 or newer Macs. Download the DMG and drag it into Applications to install.", btn: "Download ARM64 DMG" },
        { platform: "macOS", title: "Mac Intel", desc: "For Intel-based Macs. Download the DMG and drag it into Applications to install.", btn: "Download Intel DMG" },
        { platform: "Windows", title: "Windows Installer", desc: "Recommended for most players. Adds a standard shortcut after installing.", btn: "Download Setup EXE" },
        { platform: "Windows", title: "Windows Portable", desc: "No installation needed - download and run directly. Great for a quick trial.", btn: "Download Portable EXE" },
        { platform: "Android", title: "Android App", desc: "Android 7 or later, with Chrome. The browser version full screen, sharing its saves with Chrome and always on the latest release. Install the downloaded APK; your phone may ask you to allow apps from unknown sources.", btn: "Download Android APK" },
      ],
      notice: "AI news is an optional feature. After installing, paste your own Ollama API key under Settings → AI News; the game and installer never bundle any developer key. The game works fine with simulated news if you skip AI setup. Installers aren't code-signed yet, so macOS Gatekeeper or Windows SmartScreen may prompt for confirmation the first time you open them.",
    },
    manual: {
      intro: "Beyond funds, empty space and footprint, the buildings below need extra city conditions. The first time a condition is met, the in-game ticker and the Heung Shing Forum post a one-time unlock notice.",
      tableHeaders: ["Building", "Unlock condition", "Cap / menu behaviour"],
      notesTitle: "Zone auto-generation",
      sourceLink: "Read the full numeric spec",
    },
    changelog: { eyebrow: "Release Notes", title: "Release Notes" },
    features: {
      title: "Build, govern, iterate",
      desc: "Zone residential, commercial and industrial land, build roads, parks, public services and power plants, then a container port, an airport and your own bus company to make the city actually run. One displayed day is one game month: sunrise and sunset, weather, typhoons and council bills all keep the same clock, and after dark every building keeps its own lighting habits. Place bilingual signs to define districts, and let the forum, the newspapers and optional AI news tell your city's story.",
    },
    footer: { tagline: "Heung Shing Simulator · Free to play · Share official links", releaseInfo: "Release info", blog: "Dev blog" },
    shell: {"home": "Home", "campaign": "The 18 Districts", "features": "Features", "downloads": "Free Download", "guide": "Game Guide", "community": "Neighbours", "releases": "Release History", "gallery": "Gallery", "menu": "Captain's Log", "skip": "Skip to content", "brandTag": "Official PC Game", "badgeView": "Best viewed 1024×768", "badgePresents": "Heung Shing Planning Dept. Presents", "badgeMade": "Made in Heung Shing", "langLabel": "Language", "tabs": {"home": "Home", "campaign": "Districts", "features": "Features", "downloads": "Download", "guide": "Guide", "community": "Community"}},
    home: {"heroKicker": "Official PC game · Free to play", "heroSlogan": "Your call! Build a Heung Shing of your own.", "heroLede": "A Hong Kong city builder in tribute to SimCity 2000: lay streets, zone districts, run a bus company, weather the council and the typhoons - then play through Hong Kong's 18 districts.", "heroPlatforms": "Browser · Windows · macOS · Android", "boxAlt": "Heung Shing Simulator box art: the harbour at sunset, Kam Mo-ling and The 18 Districts", "newsKicker": "THE QUEEN'S ORDERS", "newsTitle": "What's New", "newsAll": "Full release history →", "newsSeal": "Royal seal", "countersTitle": "By the numbers", "campaignKicker": "THE 18 DISTRICTS", "campaignTitle": "The 18 Districts", "campaignIntro": "One secret order from Her Majesty and you take office in North District. A chapter for each of Hong Kong's 18 districts, each on its real map, three stars to win.", "campaignPick": "Pick a point on the chart, or a district below.", "chapter": "Chapter {n}", "mayorsTitle": "Choose your mayor", "mayorsText": "Six mayors of Heung Shing to choose from - or take the face of any of 30-odd characters from the game.", "featuresKicker": "FEATURES", "featuresTitle": "Features", "features": [{"title": "Plan and build", "text": "Zone homes, shops and industry, lay roads and civic buildings, and watch the city grow tile by tile."}, {"title": "Trams, buses and trains", "text": "Run your own bus company, then add trams, the metro, the light rail and ferries."}, {"title": "Council meetings", "text": "Officials and councillors have their own views; a bill needs the votes to pass."}, {"title": "Day, night and typhoons", "text": "A day is a month: sunrise and sunset, rain and typhoon signals, and the city lit up at night."}, {"title": "Festivals", "text": "The Lunar New Year fair, dragon boats, the Mid-Autumn fire dragon, Yu Lan and Christmas lights."}, {"title": "Forum and news", "text": "Residents praise and grumble on the forum; the papers and AI news tell your city's story."}], "galleryLink": "All 31 screenshots and videos →", "downloadsKicker": "DOWNLOADS", "downloadsHost": "Pick your aircraft and get ready to board!", "playCardTitle": "Play in the browser", "playCardText": "Nothing to install: open your browser and play. Phones get the touch version.", "requirementsToggle": "System requirements", "webHelpToggle": "Browser saves and backups", "communityKicker": "COMMUNITY", "communityTitle": "Heung Shing Neighbours", "community": [{"text": "The city news and residents' posts from the game, on the website too."}, {"text": "Ideas, bugs, feelings? Stick a memo on the wall."}, {"text": "Sign up as a neighbour (optional) for more to come."}, {"text": "Apply for a 120-character ad; once approved it runs on the game's ticker."}], "go": "Go →"},
    changelogPage: {"kicker": "RELEASE HISTORY", "title": "Release History", "intro": "Every update to Heung Shing, from the first release to now. The latest series is open; tap the others to open them.", "group": "Version {major}.x", "count": "{n} releases", "latest": "Latest"},
    galleryPage: {"kicker": "GALLERY", "title": "Gallery", "intro": "Tap a picture to zoom in on Heung Shing's details.", "videos": "Videos"},
  },
  ja: {
    meta: {
      title: "香城シミュレーター | Heung Shing Simulator",
      description: "『香城シミュレーター』を無料ダウンロード。香港の都市生活から着想を得た、SimCity 2000へのオマージュとなる都市建設ゲームです。共有・再利用については利用条件をご確認ください。",
      ogDescription: "道路、天候、議会、株式市場、公共交通を通じて自分だけの香城を建設。無料でダウンロードでき、共有・再利用については利用条件をご確認ください。",
    },
    nav: { home: "ホーム", trailer: "予告編", gallery: "ゲーム内容と画像", downloads: "無料ダウンロード", requirements: "動作環境", guide: "ゲームガイド", stats: "統計", changelog: "更新履歴", github: "GitHub" },
    hero: {
      eyebrowPrefix: "香城シミュレーター",
      title: "香城シミュレーター",
      versionBadge: "v6.4.3 — 【ご乗車ください】",
      versionDesc: "6.4.3【ご乗車ください】：バスは OpenTTD 風に縮小画像を見て選べます。全10車種（九巴・城巴・新巴・中巴・龍運エアポートバス、新旧とも）はそれぞれ定員・速度・価格が異なり、道路でも自分の姿で走り、夜はライトが点きます。6.4.2 では軽鉄も1988年の登場時の橙から港鉄塗装まで7車種から選べ、2両編成でもドアが同じ側に揃います。マップ周りの隣接地区の景観、香港中国語と台湾中国語、高架道路・吊り橋・駅の標識・色づく空と雲も。",
      lede: "香港の都市生活から着想を得た、SimCity 2000へのオマージュとなる都市建設ゲーム。道路を築き、地区を計画し、自分だけの香城バス会社を経営し、議会や天候に向き合いながら、個性ある香城の成長を見守ります。",
      freeLabel: "完全無料 · ブラウザー + macOS + Windows · ローカルセーブ",
      downloadBtn: "【無料ダウンロード】",
      latestBtn: "最新リリース",
      guideBtn: "ゲームガイドを見る",
      shareNote: "無料プレイや公式リンク、スクリーンショット、紹介記事の共有を歓迎します。動画、素材の再利用、ゲームの再配布については著作権と利用条件をご確認ください。",
    },
    sharing: {
      eyebrow: "Made to be shared",
      title: "みなさんと共有したい都市ゲーム",
      desc: "香城シミュレーターは、香港の街路、都市運営、クラシックな都市シミュレーションの楽しさを一つにした無料の個人制作ゲームです。興味があれば、料金不要ですぐに遊べます。",
      downloadLink: "バージョンを選んで無料で都市づくりを始める →",
      ariaLabel: "共有と出典表記について",
      creditLabel: "共有時のクレジット",
      creditText: "『香城シミュレーター / Heung Shing Simulator』",
      creditDesc: "公式リンク、スクリーンショット、紹介記事には作品名と公式リンクを明記してください。動画、素材の再利用、インストーラーの配布には利用条件が適用されます。",
    },
    trailer: {
      eyebrow: "Trailer",
      title: "まずは予告編を",
      intro: "Diablock Channel 制作の香城シミュレーター YouTube 予告編：動く街を見てから、無料でダウンロード。",
      frameTitle: "香城シミュレーター 予告編",
      watch: "YouTube で見る ↗",
    },
    film: {
      nav: "祭りの特集",
      eyebrow: "90秒のゲーム観光特集",
      title: "香城の夜と祭り",
      intro: "クリスマスのビル装飾、端午節のドラゴンボート競漕、旧暦7月14日の幽霊たち、UFOの訪問。フィナーレはビクトリア・ハーバーの花火。香城の暮らしは、色とりどり。",
      details: "ゲーム音楽 · 広東語字幕 · 90秒 · 1080p",
      playerLabel: "香城の夜と祭り：色とりどりの暮らし",
      download: "動画をダウンロード（1080p MP4）",
    },
    gallery: {
      eyebrow: "Gameplay & Screenshots",
      title: "一枚の画像、一つの香城物語",
      intro: "単なるギャラリーではありません。各画像を関連するゲーム内容と並べました。画像を選択すると拡大し、都市の細部まで確認できます。",
      openImage: "画像を拡大",
      closeImage: "閉じる",
    },
    stats: {
      latestVersion: "最新バージョン",
      totalDownloads: "総ダウンロード数",
      totalViews: "サイト閲覧数",
      loading: "読み込み中",
      publishedSuffix: "公開",
      downloadsUnit: "回ダウンロード",
      notAvailable: "現在利用できません",
      viewsNotAvailable: "閲覧数は現在取得できません",
      viewsAlt: "サイト閲覧数",
    },
    requirements: {
      eyebrow: "System Requirements",
      title: "動作環境",
      intro: "ゲームは Electron 製デスクトップアプリで、WebGL のハードウェアアクセラレーションで描画します。街が大きく、夜の灯りが多いほど GPU への負荷が上がります。",
      headers: ["項目", "最低環境", "推奨環境"],
      rows: [
        ["OS", "macOS 12 Monterey 以降／Windows 10（64bit）以降", "macOS 14 Sonoma 以降／Windows 11"],
        ["CPU", "64bit デュアルコア（2018 年以降の Intel／AMD）", "クアッドコア以上（第 10 世代 Intel Core i5／AMD Ryzen 5 以降）、Apple Silicon M1 以降"],
        ["メモリ", "4 GB", "8 GB 以上"],
        ["GPU", "WebGL 2 のハードウェアアクセラレーションに対応した GPU（Intel UHD 620／Iris Plus 相当以上）と正常なドライバー", "Apple Silicon 内蔵 GPU、または外部 GPU（GeForce GTX 1050／Radeon RX 560 以上）"],
        ["ストレージ", "空き 1 GB（インストーラー約 340～370 MB、インストール後約 600 MB）", "空き 2 GB（セーブデータと自動更新の余裕）"],
        ["ディスプレイ", "1280 × 800（ウィンドウ最小 1024 × 700）", "1920 × 1080 以上"],
        ["ネットワーク", "不要——完全オフラインでプレイ可能", "任意：タイトル画面の天文台リアルタイム天気、AI ニュース（各自の Ollama）、更新チェック"],
        ["入力", "マウス（ホイールでズーム）とキーボード", "同上"],
      ],
      notes: [
        "参考値（Intel Core i5-8279U＋内蔵 Iris Plus 655、1440 × 872）：人口 10 万の街は昼 58 fps・夜 43 fps、人口 34 万の街は約 30 fps。",
        "仮想マシン、リモートデスクトップ、セーフモード起動ではハードウェアアクセラレーションが効かず、ソフトウェア描画（1～2 fps）になるため推奨しません。",
        "インストーラーは未署名です。macOS の Gatekeeper や Windows の SmartScreen が初回起動時に確認を求めることがあります。",
      ],
    },
    downloads: {
      eyebrow: "Downloads",
      title: "プラットフォームを選択",
      intro: "ゲーム本編は無料でダウンロードできます。お使いのコンピューターに合うバージョンを選び、自分だけの香城を作り始めましょう。",
      cards: [
        { platform: "macOS", title: "Mac Apple Silicon", desc: "M1、M2、M3、M4以降のMacに対応。DMGをダウンロードして「アプリケーション」にドラッグすればインストール完了です。", btn: "ARM64 DMG をダウンロード" },
        { platform: "macOS", title: "Mac Intel", desc: "Intel搭載Macに対応。DMGをダウンロードして「アプリケーション」にドラッグすればインストール完了です。", btn: "Intel DMG をダウンロード" },
        { platform: "Windows", title: "Windows インストーラー版", desc: "ほとんどのプレイヤーにおすすめ。インストール後、通常のショートカットが追加されます。", btn: "インストーラー EXE をダウンロード" },
        { platform: "Windows", title: "Windows ポータブル版", desc: "インストール不要、ダウンロード後すぐ実行できます。お試しプレイに最適です。", btn: "ポータブル EXE をダウンロード" },
        { platform: "Android", title: "Android アプリ", desc: "Android 7 以上、Chrome が必要です。ブラウザー版を全画面で遊べ、セーブは Chrome と共有、更新は常に最新版。ダウンロードした APK をインストールしてください（提供元不明のアプリの許可を求められることがあります）。", btn: "Android APK をダウンロード" },
      ],
      notice: "AIニュースはオプション機能です。インストール後、「設定 → AIニュース」でご自身のOllama APIキーを貼り付けてください。ゲームおよびインストーラーには開発者のキーは一切含まれていません。AIを設定しなくてもシミュレーテッドニュースは通常通り利用できます。現在インストーラーはコード署名が未完了のため、初回起動時にmacOS GatekeeperやWindows SmartScreenが確認を求める場合があります。",
    },
    manual: {
      intro: "資金・空き地・フットプリントに加え、以下の建築には追加の都市条件が必要です。条件を初めて満たすと、ゲーム内ティッカーと香城フォーラムに解禁通知が一度だけ表示されます。",
      tableHeaders: ["建築", "解禁条件", "上限／メニューの挙動"],
      notesTitle: "区画の自然発生",
      sourceLink: "詳細な数値仕様を読む",
    },
    changelog: { eyebrow: "Release Notes", title: "更新履歴" },
    features: {
      title: "建設・統治・改善を繰り返す",
      desc: "住宅・商業・工業地区を区画し、道路・公園・公共施設・発電所を建設。さらにコンテナ港、空港、自分のバス会社を作って街を本当に動かします。表示上の1日がゲーム内の1か月：日の出と日没、天気、台風、議会の法案はすべて同じ時計で進み、日が暮れれば建物ごとに灯りの習慣があります。バイリンガルの標識で地区を定め、フォーラムと新聞、任意の AI ニュースがあなたの街の物語を語ります。",
    },
    footer: { tagline: "香城シミュレーター · 無料プレイ・公式リンク共有歓迎", releaseInfo: "リリース情報", blog: "開発ブログ" },
    shell: {"home": "ホーム", "campaign": "18区をめぐる", "features": "ゲーム紹介", "downloads": "無料ダウンロード", "guide": "攻略ガイド", "community": "香城の街", "releases": "リリース履歴", "gallery": "ギャラリー", "menu": "航海日誌", "skip": "本文へ", "brandTag": "公式PCゲーム", "badgeView": "Best viewed 1024×768", "badgePresents": "香城市政規劃局 Presents", "badgeMade": "Made in Heung Shing", "langLabel": "言語", "tabs": {"home": "ホーム", "campaign": "18区", "features": "ゲーム紹介", "downloads": "ダウンロード", "guide": "攻略", "community": "香城の街"}},
    home: {"heroKicker": "公式PCゲーム · 完全無料", "heroSlogan": "あなたが決める！あなただけの香城を。", "heroLede": "SimCity 2000 へのオマージュとなる香港の都市建設ゲーム。道路を敷き、区画を整え、バス会社を経営し、議会と台風を乗り越え、香港18区をめぐろう。", "heroPlatforms": "ブラウザー · Windows · macOS · Android", "boxAlt": "香城シミュレーターのパッケージ：夕暮れの港、金毛玲、18区をめぐる", "newsKicker": "THE QUEEN'S ORDERS", "newsTitle": "最新の密令", "newsAll": "すべてのリリース履歴 →", "newsSeal": "王室の封蝋", "countersTitle": "香城の人気", "campaignKicker": "THE 18 DISTRICTS", "campaignTitle": "18区をめぐる", "campaignIntro": "女王の密令ひとつで、あなたは北区に着任。香港18区に一章ずつ、実際の地区の地図で街を築き、三つ星でクリア。", "campaignPick": "地図の点か、下の区名を選んで章を見よう。", "chapter": "第{n}章", "mayorsTitle": "市長を選ぶ", "mayorsText": "6人の香城市長から選べるほか、ゲームの30人以上のキャラクターの顔も使えます。", "featuresKicker": "FEATURES", "featuresTitle": "ゲーム紹介", "features": [{"title": "計画と建設", "text": "住宅・商業・工業区を区画し、道路と公共施設を建て、街が育つのを見守ろう。"}, {"title": "トラムと鉄道", "text": "自分のバス会社を経営し、トラム、地下鉄、ライトレール、フェリーも。"}, {"title": "市議会", "text": "官僚と議員にはそれぞれの立場があり、法案は票を集めてこそ可決。"}, {"title": "昼夜と台風", "text": "1日が1か月：日の出と日没、雨と台風シグナル、夜の灯り。"}, {"title": "祭りとイベント", "text": "旧正月の花市、ドラゴンボート、中秋の火龍、盂蘭、クリスマスの灯り。"}, {"title": "掲示板とニュース", "text": "住民が掲示板でほめたりぼやいたり。新聞とAIニュースが街の物語を伝えます。"}], "galleryLink": "スクリーンショット31枚と動画を見る →", "downloadsKicker": "DOWNLOADS", "downloadsHost": "機種を選んで、搭乗準備！", "playCardTitle": "ブラウザーで今すぐ", "playCardText": "インストール不要。ブラウザーを開けば遊べ、スマートフォンはタッチ版に。", "requirementsToggle": "動作環境", "webHelpToggle": "ブラウザー版のセーブとバックアップ", "communityKicker": "COMMUNITY", "communityTitle": "香城の街", "community": [{"text": "ゲームの都市ニュースと住民の書き込みを公式サイトでも。"}, {"text": "意見、バグ、ひとこと。メモを壁に貼ろう。"}, {"text": "住民会員に登録（任意）すると、今後さらに交流が。"}, {"text": "120字以内の広告を申請。承認されるとゲームのティッカーで流れます。"}], "go": "見る →"},
    changelogPage: {"kicker": "RELEASE HISTORY", "title": "リリース履歴", "intro": "最初のリリースから現在までの、香城のすべての更新。最新シリーズは開いています。他は選んで開いてください。", "group": "{major}.x シリーズ", "count": "{n} 件のリリース", "latest": "最新"},
    galleryPage: {"kicker": "GALLERY", "title": "ギャラリー", "intro": "画像を選ぶと拡大して、香城の細部をじっくり見られます。", "videos": "動画"},
  },
};

const SITE_COPYRIGHT = {
  "zh-HK": {
    "title": "版權與使用條款",
    "metaTitle": "版權與使用條款 | 香城模擬器",
    "intro": "免費遊玩，歡迎介紹香城。分享作品、影片同素材之前，請先了解各自嘅使用範圍。",
    "version": "授權條款 v1.0 · 2026-09-15",
    "owner": "由 nortonyuen-oss（香城模擬器開發者）就依法享有或有權授權嘅部分保留權利。",
    "full": "閱讀正式授權全文（繁體中文）",
    "notices": "第三方來源與限制",
    "contact": "授權及權利查詢",
    "playTitle": "免費遊玩與個人備份",
    "play": "你可以喺自己控制嘅裝置安裝、遊玩同備份合法取得嘅遊戲，亦可分享自己嘅城市存檔。免費遊玩唔等於開源，公開原始碼亦唔代表可以重製或出售。",
    "shareTitle": "截圖、攻略與實況",
    "share": "歡迎分享官方連結、截圖、攻略、評論同遊玩影片。就開發者有權授權嘅部分，容許影片或實況透過廣告、訂閱或觀眾贊助營利。請註明「香城模擬器／Heung Shing Simulator」並附官方連結。",
    "musicTitle": "錄影前請留意音樂",
    "music": "目前背景音樂由 Suno 免費方案產生，本遊戲授權唔包含呢啲音軌嘅商用或影片／直播營利權。製作營利內容時請關閉背景音樂；保留嘅音效亦要符合各自權利範圍。自行錄音唔會自動取得當中旋律、廣播或表演嘅權利。",
    "reservedTitle": "需要另外授權嘅用途",
    "reserved": "重新上傳安裝包、架設鏡像、改作或移植遊戲、重新包裝、轉售、商店上架同抽取自有素材另用，需要另外授權。法定權利、GitHub 平台內嘅既有權利，同第三方原授權容許嘅行為不受影響。",
    "thirdTitle": "第三方素材與 AI",
    "third": "套件依各自授權使用；Kenney 原始道路素材採 CC0。部分模型由 OpenAI 工具產生，唔代表全部 AI 圖像都有排他著作權。地景紀錄亦含 Unsplash 材質。天文台日月出沒資料來源須保留，年曆、警告圖示同 Google Earth 海岸線嘅具體使用範圍仍待核實；本頁唔授予呢啲內容額外商用權。",
    "softwareTitle": "軟體與資料來源",
    "software": "遊戲使用 Express、electron-updater、Electron、Phaser 等元件；electron-builder 同 sharp 用於建置。詳細版本、原授權與尚待補齊嘅通知，請參閱第三方聲明。第三方授權原文優先於呢頁摘要。",
    "versionsTitle": "適用版本與既有許可",
    "versions": "新條款適用於 2026-09-15 起發布並包含條款嘅原始碼版本及發行包，唔會追溯撤銷舊版已有效授予嘅權利。呢次更新係授權資訊發布，唔會自動更改之前嘅下載安裝包。",
    "authority": "本頁係使用摘要；繁體中文 LICENSE 全文為正式條款。第三方權利與依法不能排除嘅使用權仍然保留。"
  },
  "zh-TW": {
    "title": "版權與使用條款",
    "metaTitle": "版權與使用條款 | 香城模擬器",
    "intro": "免費遊玩，歡迎介紹香城。分享作品、影片與素材之前，請先了解各自的使用範圍。",
    "version": "授權條款 v1.0 · 2026-09-15",
    "owner": "由 nortonyuen-oss（香城模擬器開發者）就依法享有或有權授權的部分保留權利。",
    "full": "閱讀正式授權全文（繁體中文）",
    "notices": "第三方來源與限制",
    "contact": "授權及權利查詢",
    "playTitle": "免費遊玩與個人備份",
    "play": "你可以在自己控制的裝置安裝、遊玩與備份合法取得的遊戲，也可分享自己的城市存檔。免費遊玩不等於開源，公開原始碼也不代表可以重製或出售。",
    "shareTitle": "截圖、攻略與實況",
    "share": "歡迎分享官方連結、截圖、攻略、評論與遊玩影片。就開發者有權授權的部分，允許影片或實況透過廣告、訂閱或觀眾贊助營利。請註明「香城模擬器／Heung Shing Simulator」並附官方連結。",
    "musicTitle": "錄影前請留意音樂",
    "music": "目前背景音樂由 Suno 免費方案產生，本遊戲授權不包含這些音軌的商用或影片／直播營利權。製作營利內容時請關閉背景音樂；保留的音效也要符合各自權利範圍。自行錄音不會自動取得其中旋律、廣播或表演的權利。",
    "reservedTitle": "需要另外授權的用途",
    "reserved": "重新上傳安裝包、架設鏡像、改作或移植遊戲、重新包裝、轉售、商店上架與抽取自有素材另用，需要另外授權。法定權利、GitHub 平台內的既有權利，以及第三方原授權允許的行為不受影響。",
    "thirdTitle": "第三方素材與 AI",
    "third": "套件依各自授權使用；Kenney 原始道路素材採 CC0。部分模型由 OpenAI 工具產生，不代表全部 AI 圖像都有排他著作權。地景紀錄也含 Unsplash 材質。天文台日月出沒資料來源須保留，年曆、警告圖示與 Google Earth 海岸線的具體使用範圍仍待核實；本頁不授予這些內容額外商用權。",
    "softwareTitle": "軟體與資料來源",
    "software": "遊戲使用 Express、electron-updater、Electron、Phaser 等元件；electron-builder 與 sharp 用於建置。詳細版本、原授權與尚待補齊的通知，請參閱第三方聲明。第三方授權原文優先於本頁摘要。",
    "versionsTitle": "適用版本與既有許可",
    "versions": "新條款適用於 2026-09-15 起發布並包含條款的原始碼版本及發行包，不會追溯撤銷舊版已有效授予的權利。這次更新是授權資訊發布，不會自動更改之前的下載安裝包。",
    "authority": "本頁是使用摘要；繁體中文 LICENSE 全文為正式條款。第三方權利與依法不能排除的使用權仍然保留。"
  },
  "en": {
    "title": "Copyright & usage",
    "metaTitle": "Copyright & usage | Heung Shing Simulator",
    "intro": "Free to play, and welcome to share your city stories. Check the permissions for the game, videos and individual assets before reusing them.",
    "version": "License v1.0 · 15 September 2026",
    "owner": "Rights reserved by nortonyuen-oss, the game developer, only for material the developer owns or is authorized to license.",
    "full": "Read the full license (Traditional Chinese)",
    "notices": "Third-party sources & restrictions",
    "contact": "Licensing & rights enquiries",
    "playTitle": "Free play & personal backups",
    "play": "You may install, play and back up a lawfully obtained copy on devices you control, and share your own city saves. Free play and publicly visible source code do not grant an open-source license or permission to reproduce or sell the game.",
    "shareTitle": "Screenshots, guides & streams",
    "share": "Share official links, screenshots, guides, commentary and gameplay videos. For content the developer can license, videos and streams may earn advertising, subscription or viewer-support revenue. Credit Heung Shing Simulator / 香城模擬器 and include the official link.",
    "musicTitle": "Check the audio before recording",
    "music": "The current background tracks were generated with Suno’s free plan. This game license does not grant commercial or monetized video/streaming rights to those tracks. Turn off the background music for monetized content and check the rights to any remaining audio. Recording a sound yourself does not automatically clear an underlying melody, broadcast or performance.",
    "reservedTitle": "Uses requiring separate permission",
    "reserved": "Reuploading installers, hosting mirrors, derivative games, ports, repackaging, resale, store listings and extracting proprietary assets for other uses require separate permission. Statutory rights, existing rights within GitHub and permissions under the original third-party licenses remain unaffected.",
    "thirdTitle": "Third-party assets & AI",
    "third": "Software retains its own licenses; the original Kenney road assets use CC0. Some models were generated with OpenAI tools; exclusive copyright is not claimed for every AI image. Landscape records also identify an Unsplash material. HKO sun/moon data needs source attribution. The exact permissions for almanac data, warning icons and Google Earth coastline sources remain under review; this page grants no additional commercial rights to them.",
    "softwareTitle": "Software & data credits",
    "software": "The game uses Express, electron-updater, Electron and Phaser; electron-builder and sharp are build tools. See the third-party notices for versions, original licenses and outstanding notice gaps. Original third-party terms take precedence over this summary.",
    "versionsTitle": "Versions & existing permissions",
    "versions": "These terms apply to source revisions and distributions published from 15 September 2026 that include them. They do not retroactively revoke valid permissions for older versions. Publishing this information does not change previously released installers.",
    "authority": "This page is a summary. The complete Traditional Chinese LICENSE is authoritative. Third-party rights and rights that cannot legally be excluded remain intact."
  },
  "ja": {
    "title": "著作権と利用条件",
    "metaTitle": "著作権と利用条件 | 香城シミュレーター",
    "intro": "無料で遊び、街の物語を紹介できます。ゲーム、動画、個別素材を利用する前に、それぞれの許可範囲をご確認ください。",
    "version": "ライセンス v1.0 · 2026年9月15日",
    "owner": "開発者 nortonyuen-oss が保有する、または許諾する権限を持つ部分に限り、権利を留保します。",
    "full": "正式なライセンス全文（繁体字中国語）",
    "notices": "第三者の出典と利用制限",
    "contact": "ライセンス・権利に関するお問い合わせ",
    "playTitle": "無料プレイと個人用バックアップ",
    "play": "適法に入手したゲームを、自分が管理する端末でインストール、プレイ、バックアップし、自分の都市セーブデータを共有できます。無料配布やソースコードの公開は、オープンソースの許諾や複製・販売の許可を意味しません。",
    "shareTitle": "スクリーンショット・攻略・配信",
    "share": "公式リンク、スクリーンショット、攻略、レビュー、プレイ動画の共有を歓迎します。開発者が許諾できる部分については、広告、定期購読、視聴者の支援による動画・配信の収益化も可能です。「Heung Shing Simulator / 香城シミュレーター」と公式リンクを明記してください。",
    "musicTitle": "録画前に音声をご確認ください",
    "music": "現在のBGMはSunoの無料プランで生成されています。本ゲームの許諾には、これらの音源の商用利用や動画・配信の収益化権は含まれません。収益化する場合はBGMをオフにし、残る効果音などの権利も確認してください。自分で録音しても、含まれる楽曲、放送、実演の権利まで取得できるわけではありません。",
    "reservedTitle": "別途許可が必要な利用",
    "reserved": "インストーラーの再アップロード、ミラー配布、派生ゲーム、移植、再パッケージ、転売、ストアへの掲載、独自素材の抽出・転用には別途許可が必要です。法令上の権利、GitHub内の既存の権利、第三者の原ライセンスによる許可は制限しません。",
    "thirdTitle": "第三者素材とAI",
    "third": "各ソフトウェアには独自のライセンスが適用され、Kenneyの元の道路素材はCC0です。一部のモデルにはOpenAIの生成ツールを使用していますが、すべてのAI画像に排他的著作権があるとは主張しません。地形の記録にはUnsplash素材も含まれます。香港天文台の日月出没データには出典表示が必要です。年鑑、警報図示、Google Earth由来の海岸線の利用範囲は確認中で、本ページは追加の商用利用権を付与しません。",
    "softwareTitle": "ソフトウェアとデータの出典",
    "software": "ゲームはExpress、electron-updater、Electron、Phaserなどを使用し、electron-builderとsharpはビルド用です。バージョン、原ライセンス、未確認の通知については第三者声明をご覧ください。第三者の原文条件が本概要に優先します。",
    "versionsTitle": "適用バージョンと既存の許可",
    "versions": "本条件は2026年9月15日以降に公開され、本条件を含むソースコードの版および配布物に適用されます。旧版について有効に付与された許可を遡って取り消しません。この情報公開で、既存のインストーラーが変更されることはありません。",
    "authority": "本ページは概要です。繁体字中国語のLICENSE全文が正式な条項です。第三者の権利および法令上排除できない権利は留保されます。"
  }
};

for (const [language, content] of Object.entries(SITE_COPYRIGHT)) {
  SITE_TEXT[language].copyright = content;
  SITE_TEXT[language].nav.copyright = content.title;
}

const SITE_FEEDBACK = {
  "zh-HK": {
    "title": "香城連儂牆",
    "metaTitle": "香城連儂牆 | 香城模擬器",
    "intro": "下載或者遊玩時遇到問題？有新點子、感想想分享？喺呢度留言，同其他市民一齊改善香城。",
    "newPost": "寫低你嘅問題或意見",
    "publicNote": "登記做街坊先可以留言。留言同回覆會公開顯示，用返你嘅街坊名。",
    "loginRequired": "登記做街坊先可以留言。",
    "guestBadge": "訪客",
    "unauthorized": "登入已經過期，請重新登入。",
    "nickname": "暱稱（選填，毋須註冊）",
    "nicknameHint": "可以喺清單度揀個名，或者自己打都得。",
    "randomNickname": "隨機",
    "type": "留言類別",
    "bug": "問題回報",
    "question": "玩法疑問",
    "suggestion": "功能建議",
    "comment": "一般留言",
    "subject": "標題",
    "version": "遊戲版本（選填）",
    "platform": "作業系統",
    "other": "其他／不適用",
    "details": "內容",
    "detailsHelp": "回報問題時，請寫低發生咗乜事、重現步驟同預期結果。",
    "send": "貼上留言",
    "sending": "正在貼上…",
    "sent": "留言已經貼上牆，多謝你嘅聲音！",
    "sendError": "暫時貼唔到留言，請稍後重試。",
    "required": "請填寫標題同內容。",
    "invalid": "內容格式唔啱或者太長，請檢查後再試。",
    "limited": "留言太密啦：每分鐘最多一則、每小時最多五則，請等一陣再試。",
    "notConfigured": "留言後台尚未接駁，暫時未能讀取或發表留言。",
    "listTitle": "大家嘅留言",
    "filter": "處理狀態",
    "all": "全部",
    "open": "處理中",
    "closed": "已關閉",
    "refresh": "重新整理",
    "loading": "正在讀取留言…",
    "loaded": "展開每張 memo 可以讀全文同回覆，亦可以直接留低回覆。",
    "empty": "暫時未有符合篩選嘅留言。歡迎貼上第一張 memo。",
    "error": "暫時讀唔到留言，請稍後重試。",
    "page": "頁",
    "previous": "上一頁",
    "next": "下一頁",
    "readThread": "內容與回覆",
    "replies": "則回覆",
    "moreReplies": "載入更多回覆",
    "retry": "重試",
    "writeReply": "寫回覆",
    "sendReply": "貼上回覆",
    "replySent": "回覆已經貼上。",
    "anonymous": "匿名市民",
    "untitled": "未命名留言",
    "noBody": "未填寫內容。",
    "afterPost": "登記做街坊先可以留言、回覆。按「重新整理」睇最新留言。",
    "privacy": "請互相尊重，唔好貼密碼或私人資料。留言會公開儲存，管理者可以移除不適當內容。"
  },
  "zh-TW": {
    "title": "香城連儂牆",
    "metaTitle": "香城連儂牆 | 香城模擬器",
    "intro": "下載或遊玩時遇到問題？有新點子、感想想分享？在這裡留言，和其他市民一起改善香城。",
    "newPost": "寫下你的問題或意見",
    "publicNote": "登記做街坊先可以留言。留言與回覆會公開顯示，使用你的街坊名。",
    "loginRequired": "登記做街坊先可以留言。",
    "guestBadge": "訪客",
    "unauthorized": "登入已經過期，請重新登入。",
    "nickname": "暱稱（選填，不必註冊）",
    "nicknameHint": "可以在清單中選一個名字，或直接自己輸入。",
    "randomNickname": "隨機",
    "type": "留言類別",
    "bug": "問題回報",
    "question": "玩法疑問",
    "suggestion": "功能建議",
    "comment": "一般留言",
    "subject": "標題",
    "version": "遊戲版本（選填）",
    "platform": "作業系統",
    "other": "其他／不適用",
    "details": "內容",
    "detailsHelp": "回報問題時，請寫下發生的情況、重現步驟與預期結果。",
    "send": "貼上留言",
    "sending": "正在貼上…",
    "sent": "留言已經貼上牆，謝謝你的聲音！",
    "sendError": "暫時無法貼上留言，請稍後重試。",
    "required": "請填寫標題與內容。",
    "invalid": "內容格式不正確或太長，請檢查後再試。",
    "limited": "留言太頻繁了：每分鐘最多一則、每小時最多五則，請稍後再試。",
    "notConfigured": "留言後台尚未連接，暫時無法讀取或發表留言。",
    "listTitle": "大家的留言",
    "filter": "處理狀態",
    "all": "全部",
    "open": "處理中",
    "closed": "已關閉",
    "refresh": "重新整理",
    "loading": "正在讀取留言…",
    "loaded": "展開每張便利貼可以閱讀全文與回覆，也可以直接留下回覆。",
    "empty": "目前沒有符合篩選的留言。歡迎貼上第一張便利貼。",
    "error": "暫時無法讀取留言，請稍後重試。",
    "page": "頁",
    "previous": "上一頁",
    "next": "下一頁",
    "readThread": "內容與回覆",
    "replies": "則回覆",
    "moreReplies": "載入更多回覆",
    "retry": "重試",
    "writeReply": "寫回覆",
    "sendReply": "貼上回覆",
    "replySent": "回覆已經貼上。",
    "anonymous": "匿名市民",
    "untitled": "未命名留言",
    "noBody": "未填寫內容。",
    "afterPost": "登記做街坊先可以留言、回覆。按「重新整理」查看最新留言。",
    "privacy": "請互相尊重，不要貼上密碼或私人資料。留言會公開儲存，管理者可以移除不適當內容。"
  },
  "en": {
    "title": "Heung Shing Lennon Wall",
    "metaTitle": "Heung Shing Lennon Wall | Heung Shing Simulator",
    "intro": "Trouble downloading or playing? Have an idea or a city story to share? Leave a message and help improve Heung Shing.",
    "newPost": "Write a question or comment",
    "publicNote": "Register as a neighbour to post. Posts and replies are public and show your neighbour name.",
    "loginRequired": "Register as a neighbour to post.",
    "guestBadge": "Guest",
    "unauthorized": "Your session has expired — please sign in again.",
    "nickname": "Nickname (optional, no account needed)",
    "nicknameHint": "Pick a name from the list, or just type your own.",
    "randomNickname": "Random",
    "type": "Type",
    "bug": "Bug report",
    "question": "Gameplay question",
    "suggestion": "Feature suggestion",
    "comment": "General comment",
    "subject": "Title",
    "version": "Game version (optional)",
    "platform": "Operating system",
    "other": "Other / not applicable",
    "details": "Message",
    "detailsHelp": "For a bug, describe what happened, how to reproduce it and what you expected.",
    "send": "Stick it on the wall",
    "sending": "Posting…",
    "sent": "Your note is on the wall. Thank you for your voice!",
    "sendError": "Your note could not be posted right now. Please try again later.",
    "required": "Please enter a title and message.",
    "invalid": "The message is malformed or too long. Please check it and try again.",
    "limited": "Too many notes in a short time: one per minute and five per hour. Please wait and try again.",
    "notConfigured": "The message board backend is not connected yet, so notes cannot be read or posted.",
    "listTitle": "Community messages",
    "filter": "Status",
    "all": "All",
    "open": "Open",
    "closed": "Closed",
    "refresh": "Refresh",
    "loading": "Loading messages…",
    "loaded": "Expand a memo to read the full message and replies, or to leave a reply of your own.",
    "empty": "No messages match this filter yet. Be the first to leave a memo.",
    "error": "Messages could not be loaded. Please try again later.",
    "page": "Page",
    "previous": "Previous",
    "next": "Next",
    "readThread": "Message & replies",
    "replies": "replies",
    "moreReplies": "Load more replies",
    "retry": "Retry",
    "writeReply": "Write a reply",
    "sendReply": "Post reply",
    "replySent": "Your reply is on the wall.",
    "anonymous": "Anonymous citizen",
    "untitled": "Untitled message",
    "noBody": "No message body.",
    "afterPost": "Register as a neighbour to post or reply. Select Refresh to load the latest messages.",
    "privacy": "Be respectful, and do not post passwords or personal information. Messages are stored publicly; the maintainer may remove inappropriate content."
  },
  "ja": {
    "title": "香城レノンウォール",
    "metaTitle": "香城レノンウォール | 香城シミュレーター",
    "intro": "ダウンロードやプレイで困っていますか？アイデアや感想も歓迎します。街のみなさんと一緒に香城をより良くしましょう。",
    "newPost": "質問・コメントを書く",
    "publicNote": "街坊会員に登録すると投稿できます。投稿と返信は公開され、あなたの街坊名で表示されます。",
    "loginRequired": "街坊会員に登録すると投稿できます。",
    "guestBadge": "ゲスト",
    "unauthorized": "セッションの有効期限が切れました。もう一度ログインしてください。",
    "nickname": "ニックネーム（任意・登録不要）",
    "nicknameHint": "リストから名前を選ぶか、自分で入力してもOKです。",
    "randomNickname": "ランダム",
    "type": "種類",
    "bug": "不具合報告",
    "question": "遊び方の質問",
    "suggestion": "機能の提案",
    "comment": "一般のコメント",
    "subject": "タイトル",
    "version": "ゲームのバージョン（任意）",
    "platform": "OS",
    "other": "その他／該当なし",
    "details": "内容",
    "detailsHelp": "不具合の場合は、起きたこと、再現手順、期待した結果をご記入ください。",
    "send": "壁に貼る",
    "sending": "投稿中…",
    "sent": "付箋を壁に貼りました。ご意見ありがとうございます！",
    "sendError": "現在投稿できません。しばらくしてからもう一度お試しください。",
    "required": "タイトルと内容をご記入ください。",
    "invalid": "内容の形式が正しくないか、長すぎます。確認してもう一度お試しください。",
    "limited": "短時間に投稿が多すぎます。1分に1件、1時間に5件までです。少し待ってからもう一度お試しください。",
    "notConfigured": "掲示板のバックエンドが未接続のため、現在は閲覧・投稿できません。",
    "listTitle": "みなさんの投稿",
    "filter": "状態",
    "all": "すべて",
    "open": "対応中",
    "closed": "終了",
    "refresh": "更新",
    "loading": "投稿を読み込み中…",
    "loaded": "付箋を展開すると本文と返信を読めます。そのまま返信も書けます。",
    "empty": "この条件に一致する投稿はまだありません。最初の付箋を貼ってみませんか。",
    "error": "投稿を読み込めませんでした。後でもう一度お試しください。",
    "page": "ページ",
    "previous": "前へ",
    "next": "次へ",
    "readThread": "本文と返信",
    "replies": "件の返信",
    "moreReplies": "返信をさらに読み込む",
    "retry": "再試行",
    "writeReply": "返信を書く",
    "sendReply": "返信を貼る",
    "replySent": "返信を貼りました。",
    "anonymous": "匿名の市民",
    "untitled": "無題の投稿",
    "noBody": "本文はありません。",
    "afterPost": "街坊会員に登録すると投稿・返信できます。「更新」で最新の投稿を読み込めます。",
    "privacy": "互いを尊重し、パスワードや個人情報は投稿しないでください。投稿は公開で保存され、管理者が不適切な内容を削除することがあります。"
  }
};

const SITE_MEMO_WALL = {
  "zh-HK": {
    "wallTitle": "香城連儂牆",
    "wallIntro": "行過、停低，留低你嘅聲音。一張 memo，一齊寫出香城嘅日常。",
    "writeMemo": "貼一張 memo",
    "wallCaption": "每一張，都係香城嘅一把聲音。"
  },
  "zh-TW": {
    "wallTitle": "香城連儂牆",
    "wallIntro": "路過、停下，留下你的聲音。一張便利貼，一起寫下香城的日常。",
    "writeMemo": "貼一張便利貼",
    "wallCaption": "每一張，都是香城的一個聲音。"
  },
  "en": {
    "wallTitle": "Heung Shing Lennon Wall",
    "wallIntro": "Slow down. Leave a little of your day here. One note at a time, we make this city our own.",
    "writeMemo": "Leave a memo",
    "wallCaption": "A little piece of paper. A voice in our city."
  },
  "ja": {
    "wallTitle": "香城レノンウォール",
    "wallIntro": "立ち止まって、あなたの声を残そう。一枚の付箋から、香城の日常を一緒につづろう。",
    "writeMemo": "付箋を貼る",
    "wallCaption": "一枚一枚が、この街の声。"
  }
};

for (const [language, content] of Object.entries(SITE_FEEDBACK)) {
  Object.assign(content, SITE_MEMO_WALL[language]);
  SITE_TEXT[language].feedback = content;
  SITE_TEXT[language].nav.feedback = content.title;
}

// ── news.html: 官方新聞（相＋回應） ───────────────────────────────────────────
const SITE_NEWS = {
  "zh-HK": {
    "title": "香城討論區",
    "metaTitle": "香城討論區 | 香城模擬器",
    "eyebrow": "HEUNG SHING FORUM",
    "intro": "官方新聞同街坊自己開嘅帖一齊喺度出現，揀個分類睇睇，或者開個新帖同大家傾偈。",
    "forumNote": "留言、開帖同回應嘅 emoji，經版主批准之後，會喺遊戲入面嘅【香城討論區】出現。",
    "loginRequired": "登記做街坊先可以開帖、留言、俾 emoji 回應。",
    "guestBadge": "訪客",
    "official": "官方",
    "categoryAll": "全部",
    "categoryCity": "城市發展",
    "categoryBuzz": "城中熱話",
    "categoryTransport": "交通台",
    "categoryChat": "吹水台",
    "newPostTitle": "開新帖",
    "category": "分類",
    "sendPost": "開帖",
    "postSent": "帖已經開咗，多謝你嘅分享！",
    "postRequired": "請填寫標題同內容。",
    "loading": "正在讀取…",
    "loaded": "展開回應可以睇晒同留低你自己嘅睇法。",
    "empty": "呢個分類暫時未有帖，你可以開第一個。",
    "error": "暫時讀唔到，請稍後重試。",
    "notConfigured": "討論區後台尚未接駁，暫時未能讀取。",
    "limited": "太密啦：每分鐘最多一次、每小時最多五次，請等一陣再試。",
    "invalid": "內容格式唔啱或者太長，請檢查後再試。",
    "unauthorized": "暫時未能讀取，請稍後重試。",
    "page": "頁",
    "untitled": "未命名帖",
    "readComments": "回應",
    "comments": "則回應",
    "anonymous": "匿名市民",
    "retry": "重試",
    "moreComments": "載入更多回應",
    "nickname": "暱稱（選填，毋須註冊）",
    "writeComment": "寫回應",
    "sending": "正在貼上…",
    "sendComment": "貼上回應",
    "required": "請填寫回應內容。",
    "commentSent": "回應已經貼上，多謝分享你嘅睇法！",
    "sendError": "暫時貼唔到，請稍後重試。",
    "headline": "標題",
    "body": "內文",
    "reactionLike": "Like",
    "reactionLaugh": "笑",
    "reactionAngry": "憎",
    "reactionShare": "分享",
    "reactionClown": "小丑",
    "reactionError": "呢下撳唔到，請稍後再試。",
    "noscript": "請啟用 JavaScript 以讀取及使用討論區。"
  },
  "zh-TW": {
    "title": "香城討論區",
    "metaTitle": "香城討論區 | 香城模擬器",
    "eyebrow": "HEUNG SHING FORUM",
    "intro": "官方新聞與街坊自己開的貼文一起出現在這裡，選個分類看看，或是開一則新貼文和大家聊聊。",
    "forumNote": "留言、開貼與回應的表情符號，經版主核准後，會出現在遊戲中的【香城討論區】。",
    "loginRequired": "登記做街坊先可以開帖、留言、給 emoji 回應。",
    "guestBadge": "訪客",
    "official": "官方",
    "categoryAll": "全部",
    "categoryCity": "城市發展",
    "categoryBuzz": "城中熱話",
    "categoryTransport": "交通台",
    "categoryChat": "吹水台",
    "newPostTitle": "開新貼文",
    "category": "分類",
    "sendPost": "發布",
    "postSent": "貼文已發布，謝謝你的分享！",
    "postRequired": "請填寫標題與內容。",
    "loading": "正在讀取…",
    "loaded": "展開回應可以看到全部留言，也能留下你的看法。",
    "empty": "此分類目前尚無貼文，歡迎開第一則。",
    "error": "暫時無法讀取，請稍後重試。",
    "notConfigured": "討論區後台尚未連接，暫時無法讀取。",
    "limited": "太頻繁了：每分鐘最多一次、每小時最多五次，請稍後再試。",
    "invalid": "內容格式不正確或太長，請檢查後再試。",
    "unauthorized": "暫時無法讀取，請稍後重試。",
    "page": "頁",
    "untitled": "未命名貼文",
    "readComments": "回應",
    "comments": "則回應",
    "anonymous": "匿名市民",
    "retry": "重試",
    "moreComments": "載入更多回應",
    "nickname": "暱稱（選填，不必註冊）",
    "writeComment": "寫回應",
    "sending": "正在貼上…",
    "sendComment": "貼上回應",
    "required": "請填寫回應內容。",
    "commentSent": "回應已經貼上，謝謝你的分享！",
    "sendError": "暫時無法貼上，請稍後重試。",
    "headline": "標題",
    "body": "內文",
    "reactionLike": "讚",
    "reactionLaugh": "笑",
    "reactionAngry": "怒",
    "reactionShare": "分享",
    "reactionClown": "小丑",
    "reactionError": "這個動作暫時無法完成，請稍後再試。",
    "noscript": "請啟用 JavaScript 以讀取及使用討論區。"
  },
  "en": {
    "title": "Heung Shing Forum",
    "metaTitle": "Heung Shing Forum | Heung Shing Simulator",
    "eyebrow": "HEUNG SHING FORUM",
    "intro": "Official news and posts from fellow citizens show up together here. Pick a category to browse, or start a post of your own.",
    "forumNote": "Comments, new posts and emoji reactions all reach the game's Heung Shing Forum once the moderator approves them.",
    "loginRequired": "Register as a neighbour to post, comment or react.",
    "guestBadge": "Guest",
    "official": "Official",
    "categoryAll": "All",
    "categoryCity": "City Development",
    "categoryBuzz": "City Buzz",
    "categoryTransport": "Transport",
    "categoryChat": "Off-topic",
    "newPostTitle": "Start a post",
    "category": "Category",
    "sendPost": "Post",
    "postSent": "Your post is up. Thanks for sharing!",
    "postRequired": "Please write a headline and a body.",
    "loading": "Loading…",
    "loaded": "Expand a story's replies to read them all, or to leave one of your own.",
    "empty": "Nothing in this category yet. Be the first to post.",
    "error": "Could not be loaded. Please try again later.",
    "notConfigured": "The forum backend is not connected yet, so nothing can be read right now.",
    "limited": "Too many in a short time: one per minute and five per hour. Please wait and try again.",
    "invalid": "The content is malformed or too long. Please check it and try again.",
    "unauthorized": "Could not load this right now. Please try again later.",
    "page": "Page",
    "untitled": "Untitled post",
    "readComments": "Replies",
    "comments": "replies",
    "anonymous": "Anonymous citizen",
    "retry": "Retry",
    "moreComments": "Load more replies",
    "nickname": "Nickname (optional, no account needed)",
    "writeComment": "Write a reply",
    "sending": "Posting…",
    "sendComment": "Post reply",
    "required": "Please write a reply first.",
    "commentSent": "Your reply is posted. Thanks for weighing in!",
    "sendError": "Could not be posted right now. Please try again later.",
    "headline": "Headline",
    "body": "Body",
    "reactionLike": "Like",
    "reactionLaugh": "Laugh",
    "reactionAngry": "Angry",
    "reactionShare": "Share",
    "reactionClown": "Clown",
    "reactionError": "That didn't go through. Please try again later.",
    "noscript": "Enable JavaScript to read and use the forum."
  },
  "ja": {
    "title": "香城討論区",
    "metaTitle": "香城討論区 | 香城シミュレーター",
    "eyebrow": "HEUNG SHING FORUM",
    "intro": "公式ニュースと市民の投稿がここに一緒に表示されます。カテゴリーを選んで見るか、新しい投稿を始めましょう。",
    "forumNote": "コメント、新規投稿、絵文字リアクションはすべて、モデレーターの承認後にゲーム内の香城討論区に反映されます。",
    "loginRequired": "街坊会員に登録すると、投稿・コメント・リアクションができます。",
    "guestBadge": "ゲスト",
    "official": "公式",
    "categoryAll": "すべて",
    "categoryCity": "都市開発",
    "categoryBuzz": "街の話題",
    "categoryTransport": "交通板",
    "categoryChat": "雑談板",
    "newPostTitle": "新しい投稿",
    "category": "カテゴリー",
    "sendPost": "投稿する",
    "postSent": "投稿しました。シェアありがとうございます！",
    "postRequired": "見出しと本文を入力してください。",
    "loading": "読み込み中…",
    "loaded": "返信を開いて全部読んだり、自分の意見を残したりできます。",
    "empty": "このカテゴリーにはまだ投稿がありません。最初の1件を投稿してみましょう。",
    "error": "読み込めませんでした。しばらくして再度お試しください。",
    "notConfigured": "フォーラムの裏側がまだ接続されていないため、現在読み込めません。",
    "limited": "投稿の間隔が短すぎます：1分に1件、1時間に5件までです。しばらくしてから再度お試しください。",
    "invalid": "内容の形式が正しくないか長すぎます。確認してもう一度お試しください。",
    "unauthorized": "読み込めませんでした。しばらくして再度お試しください。",
    "page": "ページ",
    "untitled": "無題の投稿",
    "readComments": "返信",
    "comments": "件の返信",
    "anonymous": "匿名の市民",
    "retry": "再試行",
    "moreComments": "返信をさらに読み込む",
    "nickname": "ニックネーム（任意・登録不要）",
    "writeComment": "返信を書く",
    "sending": "投稿中…",
    "sendComment": "返信を投稿",
    "required": "返信内容を入力してください。",
    "commentSent": "返信を投稿しました。ご意見ありがとうございます！",
    "sendError": "投稿できませんでした。しばらくして再度お試しください。",
    "headline": "見出し",
    "body": "本文",
    "reactionLike": "いいね",
    "reactionLaugh": "笑い",
    "reactionAngry": "怒り",
    "reactionShare": "シェア",
    "reactionClown": "ピエロ",
    "reactionError": "反応を送れませんでした。しばらくして再度お試しください。",
    "noscript": "フォーラムを利用するには JavaScript を有効にしてください。"
  }
};
for (const [language, content] of Object.entries(SITE_NEWS)) {
  SITE_TEXT[language].news = content;
  SITE_TEXT[language].nav.news = content.title;
}

// ── ads.html: 宣傳2-零速傳播（前稱香城廣告街）────────────────────────────────
const SITE_ADS = {
  "zh-HK": {
    "title": "宣傳2-零速傳播",
    "metaTitle": "宣傳2-零速傳播 | 香城模擬器",
    "eyebrow": "PROMO 2 · ZERO-SPEED SPREAD",
    "intro": "落一則廣告，等版主批准之後，就會喺遊戲入面嘅新聞走馬燈度出現，同其他香城品牌一齊輪流播放。",
    "newAd": "落一則廣告",
    "publicNote": "登記做街坊先可以落廣告。廣告會即刻喺呢頁見到；批准後先會喺遊戲入面播放。",
    "loginRequired": "登記做街坊先可以落廣告。",
    "unauthorized": "登入已經過期，請重新登入。",
    "text": "廣告內容（一句就夠）",
    "textHelp": "走馬燈得一行位，盡量精簡；最多 120 字。",
    "send": "貼上宣傳2",
    "listTitle": "街坊廣告牌",
    "tickerAriaLabel": "街坊廣告走馬燈",
    "noscript": "請啟用 JavaScript 以讀取及提交廣告。",
    "loading": "正在讀取廣告…",
    "loaded": "以下係街坊貼咗嘅廣告，未必每則都獲批准入遊戲。",
    "empty": "暫時未有廣告，你可以貼第一則。",
    "error": "暫時讀唔到廣告，請稍後重試。",
    "notConfigured": "宣傳2後台尚未接駁，暫時未能讀取或提交。",
    "limited": "貼得太密啦：每分鐘最多一則、每小時最多五則，請等一陣再試。",
    "invalid": "內容格式唔啱或者太長，請檢查後再試。",
    "required": "請填寫廣告內容。",
    "sending": "正在貼上…",
    "sent": "廣告已經貼上，多謝支持宣傳2！",
    "sendError": "暫時貼唔到廣告，請稍後重試。"
  },
  "zh-TW": {
    "title": "宣傳2-零速傳播",
    "metaTitle": "宣傳2-零速傳播 | 香城模擬器",
    "eyebrow": "PROMO 2 · ZERO-SPEED SPREAD",
    "intro": "投一則廣告，經版主核准後，就會出現在遊戲的新聞跑馬燈，與其他香城品牌輪流播放。",
    "newAd": "投一則廣告",
    "publicNote": "登記做街坊先可以投廣告。廣告會立即在此頁顯示；核准後才會在遊戲中播放。",
    "loginRequired": "登記做街坊先可以投廣告。",
    "unauthorized": "登入已經過期，請重新登入。",
    "text": "廣告內容（一句就夠）",
    "textHelp": "跑馬燈只有一行空間，請盡量精簡；最多 120 字。",
    "send": "貼上宣傳2",
    "listTitle": "街坊廣告牌",
    "tickerAriaLabel": "街坊廣告跑馬燈",
    "noscript": "請啟用 JavaScript 以讀取及提交廣告。",
    "loading": "正在讀取廣告…",
    "loaded": "以下是街坊貼出的廣告，不一定每則都會核准進入遊戲。",
    "empty": "目前尚無廣告，歡迎貼出第一則。",
    "error": "暫時無法讀取廣告，請稍後重試。",
    "notConfigured": "宣傳2後台尚未連接，暫時無法讀取或提交。",
    "limited": "投放太頻繁了：每分鐘最多一則、每小時最多五則，請稍後再試。",
    "invalid": "內容格式不正確或太長，請檢查後再試。",
    "required": "請填寫廣告內容。",
    "sending": "正在貼上…",
    "sent": "廣告已經貼上，謝謝支持宣傳2！",
    "sendError": "暫時無法貼上廣告，請稍後重試。"
  },
  "en": {
    "title": "Promo 2 – Zero-Speed Spread",
    "metaTitle": "Promo 2 – Zero-Speed Spread | Heung Shing Simulator",
    "eyebrow": "PROMO 2 · ZERO-SPEED SPREAD",
    "intro": "Submit an ad, and once the moderator approves it, it'll rotate through the in-game news ticker alongside the other Heung Shing brands.",
    "newAd": "Submit an ad",
    "publicNote": "Register as a neighbour to submit an ad. Your ad shows on this page right away; it only reaches the game once approved.",
    "loginRequired": "Register as a neighbour to submit an ad.",
    "unauthorized": "Your session has expired — please sign in again.",
    "text": "Ad copy (one line is enough)",
    "textHelp": "The ticker only has room for one line — keep it short. 120 characters max.",
    "send": "Post to Promo 2",
    "listTitle": "Community ad board",
    "tickerAriaLabel": "Community ad ticker",
    "noscript": "Enable JavaScript to read and submit ads.",
    "loading": "Loading ads…",
    "loaded": "These are the ads the community has posted — not all of them are approved for the game yet.",
    "empty": "No ads yet. Be the first to post one.",
    "error": "Ads could not be loaded. Please try again later.",
    "notConfigured": "The Promo 2 backend is not connected yet, so ads cannot be read or posted.",
    "limited": "Too many ads in a short time: one per minute and five per hour. Please wait and try again.",
    "invalid": "The ad is malformed or too long. Please check it and try again.",
    "required": "Please write your ad copy.",
    "sending": "Posting…",
    "sent": "Your ad is posted. Thanks for supporting Promo 2!",
    "sendError": "Your ad could not be posted right now. Please try again later."
  },
  "ja": {
    "title": "プロモ2・ゼロ速拡散",
    "metaTitle": "プロモ2・ゼロ速拡散 | 香城シミュレーター",
    "eyebrow": "PROMO 2 · ZERO-SPEED SPREAD",
    "intro": "広告を投稿すると、モデレーターの承認後にゲーム内のニュースティッカーで他の香城ブランドと一緒に流れます。",
    "newAd": "広告を投稿する",
    "publicNote": "街坊会員に登録すると広告を投稿できます。広告はこのページにすぐ表示されます。ゲームに反映されるのは承認後です。",
    "loginRequired": "街坊会員に登録すると広告を投稿できます。",
    "unauthorized": "セッションの有効期限が切れました。もう一度ログインしてください。",
    "text": "広告文（一言でOK）",
    "textHelp": "ティッカーは1行分のスペースしかないので簡潔に。最大120文字。",
    "send": "プロモ2に投稿",
    "listTitle": "市民の広告掲示板",
    "tickerAriaLabel": "市民広告のティッカー",
    "noscript": "広告の閲覧・投稿には JavaScript を有効にしてください。",
    "loading": "広告を読み込み中…",
    "loaded": "以下は市民が投稿した広告です。すべてがゲームに承認されているとは限りません。",
    "empty": "まだ広告はありません。最初の1件を投稿してみましょう。",
    "error": "広告を読み込めませんでした。しばらくして再度お試しください。",
    "notConfigured": "プロモ2の裏側がまだ接続されていないため、現在読み込みや投稿ができません。",
    "limited": "投稿の間隔が短すぎます：1分に1件、1時間に5件までです。しばらくしてから再度お試しください。",
    "invalid": "内容の形式が正しくないか長すぎます。確認してもう一度お試しください。",
    "required": "広告内容を入力してください。",
    "sending": "投稿中…",
    "sent": "広告を投稿しました。プロモ2へのご協力ありがとうございます！",
    "sendError": "現在広告を投稿できません。しばらくして再度お試しください。"
  }
};
for (const [language, content] of Object.entries(SITE_ADS)) {
  SITE_TEXT[language].ads = content;
  SITE_TEXT[language].nav.ads = content.title;
}

// ── moderate.html: 版主專區（唔喺導覽列出現，冇 nav.moderate） ──────────────
const SITE_MODERATE = {
  "zh-HK": {
    "title": "版主專區",
    "eyebrow": "MODERATOR",
    "intro": "批准／隱藏討論區內容，發佈官方新聞。呢頁唔會喺導覽列出現，密碼由 Cloudflare Worker secret 管理。",
    "loginTitle": "版主登入",
    "password": "密碼",
    "login": "登入",
    "logout": "登出",
    "loggingIn": "登入緊…",
    "loggedIn": "已登入。",
    "wrongPassword": "密碼唔啱，請再試。",
    "limited": "登入嘗試太多次，請一個鐘之後再試。",
    "sessionExpired": "登入已經過期，請重新登入。",
    "publishTitle": "發佈新聞",
    "newsImage": "新聞相（選填，jpg／png／webp，5MB 內）",
    "publish": "發佈",
    "publishing": "發佈緊…",
    "published": "新聞已經發佈！",
    "publishError": "暫時發佈唔到，請檢查相片格式／大小同登入狀態，再試一次。",
    "required": "請填寫標題同內文。",
    "queuePosts": "待批准：討論區 post",
    "queueComments": "待批准：討論區回覆",
    "queueNewsComments": "待批准：新聞回應",
    "queueAds": "待批准：宣傳2",
    "loading": "載入緊…",
    "queueEmpty": "暫時冇待批准項目。",
    "queueError": "暫時讀唔到，請稍後重試。",
    "approve": "批准入遊戲",
    "hide": "隱藏",
    "noscript": "請啟用 JavaScript 以使用版主專區。"
  },
  "zh-TW": {
    "title": "版主專區",
    "eyebrow": "MODERATOR",
    "intro": "核准／隱藏討論區內容，發布官方新聞。此頁不會出現在導覽列，密碼由 Cloudflare Worker secret 管理。",
    "loginTitle": "版主登入",
    "password": "密碼",
    "login": "登入",
    "logout": "登出",
    "loggingIn": "登入中…",
    "loggedIn": "已登入。",
    "wrongPassword": "密碼不正確，請再試一次。",
    "limited": "登入嘗試次數過多，請一小時後再試。",
    "sessionExpired": "登入已過期，請重新登入。",
    "publishTitle": "發布新聞",
    "newsImage": "新聞相片（選填，jpg／png／webp，5MB 以內）",
    "publish": "發布",
    "publishing": "發布中…",
    "published": "新聞已經發布！",
    "publishError": "暫時無法發布，請檢查圖片格式／大小與登入狀態後再試一次。",
    "required": "請填寫標題與內文。",
    "queuePosts": "待核准：討論區貼文",
    "queueComments": "待核准：討論區回覆",
    "queueNewsComments": "待核准：新聞回應",
    "queueAds": "待核准：宣傳2",
    "loading": "載入中…",
    "queueEmpty": "目前沒有待核准項目。",
    "queueError": "暫時無法讀取，請稍後重試。",
    "approve": "核准進入遊戲",
    "hide": "隱藏",
    "noscript": "請啟用 JavaScript 以使用版主專區。"
  },
  "en": {
    "title": "Moderator",
    "eyebrow": "MODERATOR",
    "intro": "Approve or hide community content, and publish official news. This page is not linked from the navigation; the password is managed as a Cloudflare Worker secret.",
    "loginTitle": "Moderator sign-in",
    "password": "Password",
    "login": "Sign in",
    "logout": "Sign out",
    "loggingIn": "Signing in…",
    "loggedIn": "Signed in.",
    "wrongPassword": "That password is not correct. Please try again.",
    "limited": "Too many sign-in attempts. Please try again in an hour.",
    "sessionExpired": "Your session expired. Please sign in again.",
    "publishTitle": "Publish news",
    "newsImage": "News photo (optional, jpg/png/webp, up to 5MB)",
    "publish": "Publish",
    "publishing": "Publishing…",
    "published": "The story is live!",
    "publishError": "Could not publish right now — check the photo's format/size and that you're still signed in, then try again.",
    "required": "Please fill in a headline and a story.",
    "queuePosts": "Pending: forum posts",
    "queueComments": "Pending: forum replies",
    "queueNewsComments": "Pending: news replies",
    "queueAds": "Pending: Promo 2",
    "loading": "Loading…",
    "queueEmpty": "Nothing pending right now.",
    "queueError": "Could not load this. Please try again later.",
    "approve": "Approve for the game",
    "hide": "Hide",
    "noscript": "Enable JavaScript to use the moderator dashboard."
  },
  "ja": {
    "title": "モデレーター専用ページ",
    "eyebrow": "MODERATOR",
    "intro": "コミュニティの投稿を承認・非表示にし、公式ニュースを公開します。このページはナビゲーションに表示されません。パスワードは Cloudflare Worker のシークレットとして管理されています。",
    "loginTitle": "モデレーターログイン",
    "password": "パスワード",
    "login": "ログイン",
    "logout": "ログアウト",
    "loggingIn": "ログイン中…",
    "loggedIn": "ログイン済みです。",
    "wrongPassword": "パスワードが正しくありません。もう一度お試しください。",
    "limited": "ログイン試行回数が多すぎます。1時間後に再度お試しください。",
    "sessionExpired": "セッションの有効期限が切れました。再度ログインしてください。",
    "publishTitle": "ニュースを公開",
    "newsImage": "ニュース写真（任意・jpg／png／webp・5MBまで）",
    "publish": "公開する",
    "publishing": "公開中…",
    "published": "ニュースを公開しました！",
    "publishError": "現在公開できません。画像の形式・サイズとログイン状態を確認して、もう一度お試しください。",
    "required": "見出しと本文を入力してください。",
    "queuePosts": "承認待ち：フォーラム投稿",
    "queueComments": "承認待ち：フォーラム返信",
    "queueNewsComments": "承認待ち：ニュースへの返信",
    "queueAds": "承認待ち：プロモ2",
    "loading": "読み込み中…",
    "queueEmpty": "現在、承認待ちの項目はありません。",
    "queueError": "読み込めませんでした。しばらくして再度お試しください。",
    "approve": "ゲームに承認",
    "hide": "非表示にする",
    "noscript": "モデレーター専用ページの利用には JavaScript を有効にしてください。"
  }
};
for (const [language, content] of Object.entries(SITE_MODERATE)) {
  SITE_TEXT[language].moderate = content;
}

// ── member.html: 香城街坊福利會（additive — 唔登記一樣可以自由用討論區）───────────
const SITE_MEMBER = {
  "zh-HK": {
    "title": "香城街坊福利會",
    "metaTitle": "香城街坊福利會 | 香城模擬器",
    "eyebrow": "NEIGHBOURHOOD ASSOCIATION",
    "intro": "登記做街坊，先可以喺【香城討論區】發帖、留言、俾 emoji 回應，同喺【香城連儂牆】留言——登記俾你一個固定嘅街坊身份，日後福利會再加福利都係喺呢個身份上面加。",
    "joinTitle": "登記 / 登入",
    "registerTab": "登記",
    "loginTab": "登入",
    "username": "街坊名（2-24 字，中英文數字都得）",
    "password": "密碼（最少 8 個字）",
    "confirmPassword": "確認密碼",
    "noEmailNote": "冇用 email 註冊，忘記密碼冇得重設，記得自己記低。",
    "registerSubmit": "登記做街坊",
    "loginSubmit": "登入",
    "noscript": "請啟用 JavaScript 以登記或登入。",
    "cardTitle": "街坊帳戶",
    "cardNote": "日後福利會嘅新功能會喺呢度出現。",
    "logout": "登出",
    "memberSince": "加入日期：",
    "registering": "登記緊…",
    "loggingIn": "登入緊…",
    "passwordMismatch": "兩次密碼唔一致。",
    "wrongCredentials": "街坊名或者密碼唔啱，請再試。",
    "conflict": "呢個街坊名有人用咗（唔分大細楷）。如果係你自己嘅名，請撳上面「登入」；唔係就換一個。",
    "invalid": "格式唔啱，請檢查後再試。",
    "limited": "試得太密啦：登記同登入每個鐘最多試 5 次，請過一個鐘再試。",
    "notConfigured": "後台尚未接駁，暫時未能登記或登入。",
    "registerError": "暫時登記唔到，請稍後重試。",
    "loginError": "暫時登入唔到，請稍後重試。",
    "avatarUpload": "上傳頭像",
    "avatarUploading": "正在上傳…",
    "avatarUploaded": "頭像已經更新。",
    "avatarInvalidType": "頭像要係 jpg、png 或 webp 格式。",
    "avatarTooLarge": "頭像檔案太大，上限 2MB。",
    "avatarError": "暫時上傳唔到頭像，請稍後重試。"
  },
  "zh-TW": {
    "title": "香城街坊福利會",
    "metaTitle": "香城街坊福利會 | 香城模擬器",
    "eyebrow": "NEIGHBOURHOOD ASSOCIATION",
    "intro": "註冊做街坊，先可以在【香城討論區】發文、留言、給予 emoji 回應，以及在【香城連儂牆】留言——註冊給你一個固定的街坊身份，日後福利會再加福利都是在這個身份上面加。",
    "joinTitle": "註冊 / 登入",
    "registerTab": "註冊",
    "loginTab": "登入",
    "username": "街坊名（2-24 字，中英文數字都可以）",
    "password": "密碼（最少 8 個字）",
    "confirmPassword": "確認密碼",
    "noEmailNote": "沒有使用 email 註冊，忘記密碼無法重設，請自行記住。",
    "registerSubmit": "註冊做街坊",
    "loginSubmit": "登入",
    "noscript": "請啟用 JavaScript 以註冊或登入。",
    "cardTitle": "街坊帳戶",
    "cardNote": "日後福利會的新功能會出現在這裡。",
    "logout": "登出",
    "memberSince": "加入於",
    "registering": "註冊中…",
    "loggingIn": "登入中…",
    "passwordMismatch": "兩次密碼不一致。",
    "wrongCredentials": "街坊名或密碼不正確，請再試一次。",
    "conflict": "這個街坊名已經有人使用（不分大小寫）。如果是你自己的名字，請按上方「登入」；否則請換一個。",
    "invalid": "格式不正確，請檢查後再試。",
    "limited": "嘗試太頻繁：註冊與登入每小時最多 5 次，請一小時後再試。",
    "notConfigured": "後台尚未連接，暫時無法註冊或登入。",
    "registerError": "暫時無法註冊，請稍後重試。",
    "loginError": "暫時無法登入，請稍後重試。",
    "avatarUpload": "上傳頭像",
    "avatarUploading": "正在上傳…",
    "avatarUploaded": "頭像已經更新。",
    "avatarInvalidType": "頭像須為 jpg、png 或 webp 格式。",
    "avatarTooLarge": "頭像檔案過大，上限 2MB。",
    "avatarError": "暫時無法上傳頭像，請稍後重試。"
  },
  "en": {
    "title": "Heung Shing Neighbourhood Association",
    "metaTitle": "Neighbourhood Association | Heung Shing Simulator",
    "eyebrow": "NEIGHBOURHOOD ASSOCIATION",
    "intro": "Join the Association to post, comment or react in the Heung Shing Forum, and to post on the Heung Shing Lennon Wall — joining gives you a fixed neighbour identity that future Association perks will build on.",
    "joinTitle": "Join / Sign in",
    "registerTab": "Join",
    "loginTab": "Sign in",
    "username": "Neighbour name (2-24 characters, any script)",
    "password": "Password (8+ characters)",
    "confirmPassword": "Confirm password",
    "noEmailNote": "No email is used to register, so a forgotten password can't be reset — keep it somewhere safe.",
    "registerSubmit": "Join the Association",
    "loginSubmit": "Sign in",
    "noscript": "Enable JavaScript to join or sign in.",
    "cardTitle": "Your account",
    "cardNote": "Future Association features will appear here.",
    "logout": "Sign out",
    "memberSince": "Member since",
    "registering": "Joining…",
    "loggingIn": "Signing in…",
    "passwordMismatch": "The two passwords don't match.",
    "wrongCredentials": "That neighbour name or password isn't right. Please try again.",
    "conflict": "That neighbour name is already taken (capitals don't count). If it's yours, use Sign in above; otherwise pick another.",
    "invalid": "That's not a valid format. Please check it and try again.",
    "limited": "Too many tries: registering and signing in share five tries an hour. Please try again in an hour.",
    "notConfigured": "The backend is not connected yet, so you can't join or sign in right now.",
    "registerError": "Could not join right now. Please try again later.",
    "loginError": "Could not sign in right now. Please try again later.",
    "avatarUpload": "Upload avatar",
    "avatarUploading": "Uploading…",
    "avatarUploaded": "Avatar updated.",
    "avatarInvalidType": "The avatar must be jpg, png or webp.",
    "avatarTooLarge": "The avatar file is too large — 2MB max.",
    "avatarError": "Could not upload the avatar right now. Please try again later."
  },
  "ja": {
    "title": "香城街坊福利会",
    "metaTitle": "香城街坊福利会 | 香城シミュレーター",
    "eyebrow": "NEIGHBOURHOOD ASSOCIATION",
    "intro": "街坊会員に登録すると、【香城討論区】で投稿・コメント・絵文字リアクションができ、【香城レノンウォール】にも投稿できます——登録すると固定の街坊（隣人）アイデンティティが手に入り、今後の福利会の特典はこの上に追加されていきます。",
    "joinTitle": "登録 / ログイン",
    "registerTab": "登録",
    "loginTab": "ログイン",
    "username": "街坊名（2〜24文字、言語は問いません）",
    "password": "パスワード（8文字以上）",
    "confirmPassword": "パスワード確認",
    "noEmailNote": "メールアドレスは使用していないため、パスワードを忘れても再設定できません。大切に保管してください。",
    "registerSubmit": "街坊として登録",
    "loginSubmit": "ログイン",
    "noscript": "登録・ログインには JavaScript を有効にしてください。",
    "cardTitle": "街坊アカウント",
    "cardNote": "今後の福利会の新機能はここに表示されます。",
    "logout": "ログアウト",
    "memberSince": "登録日：",
    "registering": "登録中…",
    "loggingIn": "ログイン中…",
    "passwordMismatch": "パスワードが一致しません。",
    "wrongCredentials": "街坊名またはパスワードが正しくありません。もう一度お試しください。",
    "conflict": "その街坊名はすでに使われています（大文字・小文字は区別しません）。ご自分の名前なら上の「ログイン」を、そうでなければ別の名前をお試しください。",
    "invalid": "形式が正しくありません。確認してもう一度お試しください。",
    "limited": "試行が多すぎます：登録とログインは合わせて1時間に5回までです。1時間後に再度お試しください。",
    "notConfigured": "裏側がまだ接続されていないため、現在登録・ログインできません。",
    "registerError": "現在登録できません。しばらくして再度お試しください。",
    "loginError": "現在ログインできません。しばらくして再度お試しください。",
    "avatarUpload": "アバターをアップロード",
    "avatarUploading": "アップロード中…",
    "avatarUploaded": "アバターを更新しました。",
    "avatarInvalidType": "アバターは jpg、png、webp のいずれかである必要があります。",
    "avatarTooLarge": "アバターのファイルサイズが大きすぎます（上限2MB）。",
    "avatarError": "現在アバターをアップロードできません。しばらくして再度お試しください。"
  }
};
for (const [language, content] of Object.entries(SITE_MEMBER)) {
  SITE_TEXT[language].member = content;
  SITE_TEXT[language].nav.member = content.title;
}

// ── Full game guide page content ─────────────────────────────────────────────
// Structured as sections of typed blocks so guide.html can render it
// generically: { type: 'p' }, { type: 'ul', items }, { type: 'table', head, rows }.
const SITE_GUIDE = {
  "zh-HK": {
    metaTitle: "遊戲指南 | 香城模擬器",
    metaDescription: "香城模擬器完整遊戲規則指南：分區密度、經濟稅收、立法會、天氣颱風、特殊建築解鎖同交通系統一次睇晒。",
    pageTitle: "遊戲指南",
    pageIntro: "呢頁詳細講解香城模擬器嘅所有核心機制——由分區起樓到立法會投票，由股市炒賣到八號風球。想快速查建築解鎖數值，可以直接跳到",
    pageIntroManualLink: "特殊建築解鎖規格",
    pageIntroSuffix: "。",
    toc: "目錄",
    sections: [
      {"id":"mobile-beta","title":"手機操作","blocks":[{"type":"p","text":"手機自動使用觸控介面；直向同橫向都可以建城及管理。單指平移、雙指縮放；揀工具、點地圖睇預覽，再用確認提交，取消唔會扣錢。"},{"type":"ul","items":["巴士站：交通 › 巴士站，揀 A／B／兩側，睇步行覆蓋；每新增一側 $20。","車廠：交通 › 巴士車廠，預覽 3×3 佔地同轉入口；入口接路後先可買車及營運。再去路線開線、車隊買車及派線。交通擴展啟用並解鎖後只用公司資金，其他情況用市庫。","電線／種樹：揀起終點或矩形兩角，微調後確認；電線每新格 $5，樹木每有效格 $15。電線即時更新供電。","取消分區：框選後免費確認，保留現有建築同永久低密度指定。公園同運動場直接揀款式，佔地同費用會喺預覽顯示。","地圖 › 地區牌：先設定中英文名，再確認 $250 放置；查詢模式點牌面或地格可免費改名。中文最多 30 字元，英文最多 48 字元，全城最多 16 牌。","鐵路／渡輪：地鐵、電車路軌同車站、逐站開線，海底隧道兩岸拖曳即睇造價；渡輪碼頭放置同開線同樣睇公司／市庫邊個找數。","地形／海濱：筆刷選單升高、降低或拉平地形；海濱步道矩形草稿鋪設，再點已鋪嘅格免費加／減碼頭；避風塘用加／減按鈕取代框選。"]},{"type":"p","text":"手機已支援全部 60 個工具；鐵路及電車嘅拆除仍未開放觸控。網頁城市存在自己嘅瀏覽器，請從「更多」下載 .heungshing 備份；換裝置要自行匯入，冇跨裝置自動同步。"}]},
      {
        id: "zoning",
        title: "一、分區基礎",
        blocks: [
          { type: "p", text: "香城分三種分區：住宅（Residential）、商業（Commercial）、工業（Industrial）。喺空地上用分區工具塗色，就會將嗰格地劃為對應用途；起樓、加人口、加就業全部由遊戲自動喺已劃分區度自然生成，玩家唔使逐座手動起。" },
          { type: "h3", text: "密度：低／中／高" },
          { type: "p", text: "每種分區劃地嗰陣都要揀密度，密度會影響三樣嘢——起樓成本、發展速度，同每座樓最終容納幾多人／幾多間舖：" },
          { type: "table", head: ["密度", "劃地成本倍數", "發展速度倍數", "人口／規模倍數"], rows: [
            ["低密度", "×1.0", "×1.0（最快起）", "×1.0"],
            ["中密度", "×1.5", "×0.65", "×2.5"],
            ["高密度", "×2.5", "×0.40（最慢起）", "×6.0"],
          ] },
          { type: "p", text: "留意密度愈高，起樓速度反而愈慢——但一旦起成，一座樓可以容納嘅人口／規模會大幅拋離低密度。呢個設計令高密度區起樓有種「慢慢等,起成就係地標」嘅感覺。" },
          { type: "h3", text: "低密度規劃永久鎖定" },
          { type: "p", text: "呢個係 v3.9.0 新增嘅規則：一幅地一經玩家劃為低密度住宅，就會被永久記錄低密度身份——之後無論你點樣剷平重劃、轉做其他用途，呢幅地都唔可以再改劃做中／高密度住宅。呢個限制淨係單向生效（低密度唔可以升，但中密度同高密度之間冇呢個限制），亦唔影響商業或工業分區。" },
          { type: "p", text: "設計原因：低密度住宅刻意只用 1×1 嘅村屋、祠堂、別墅呢類建築（唔會好似中高密度咁起返成座屋邨），永久鎖定就係要保證呢啲低層社區永遠唔會被起樓起到變返屋邨。" },
          { type: "h3", text: "自然合併大 footprint" },
          { type: "p", text: "分區起樓唔一定係 1×1。當條件夾埋（密度、地皮質素、附近有冇同類建築），幾格相鄰嘅同區地皮有機會自然合併成 2×2、3×3，甚至 4×4／5×5 嘅大型建築——呢個係遊戲自動判斷，唔使玩家手動操作。" },
        ],
      },
      {
        id: "growth",
        title: "二、城市發展與建築等級",
        blocks: [
          { type: "p", text: "每個遊戲 tick，未起樓嘅已劃分區地皮都有機會按需求自動起樓；已經起咗嘅樓亦會按情況升級（1→2→3 級）或者衰落。" },
          { type: "h3", text: "需求（Demand）點計" },
          { type: "p", text: "住宅、商業、工業各自有一條 -1 至 +1 嘅需求線，數值愈高、起樓／升級機會愈大：" },
          { type: "ul", items: [
            "住宅需求：主要睇「就業拉力」（附近職位夠唔夠住嘅人做），會被失業率、疫情、醫院爆滿、交通擠塞（大於四成先計）、電力短缺同高於 9% 嘅稅率拖低；快樂指數、綠化公園同修路政策會加分。",
            "商業需求：睇「消費缺口」（住咗幾多人但舖頭夠唔夠），加埋高學歷勞動力供過於求、人口規模、教育水平、法治指數，同小商戶／外資／旅遊推廣等政策加分；股票交易所存在仲會額外加分。",
            "工業需求：分傳統工業同科學園兩條軌，分別睇低學歷、高學歷勞動力供過於求，會被污染拖低，被科研發展、活化工廈、強國製造等政策加分。",
          ] },
          { type: "h3", text: "起樓機率" },
          { type: "p", text: "每格空置已劃分區地皮，每 tick 嘅起樓機率大約係：需求 × 基礎起樓率(0.4) × 供電倍數 × 密度發展倍數 × 地皮質素倍數。冇電嘅地皮發展會慢好多；地皮質素（受地價、景觀、環境等影響）愈高，發展愈快。起樓仲需要附近有路（大約 3 格範圍內）先得。" },
          { type: "h3", text: "升級同衰落" },
          { type: "p", text: "已經起咗嘅樓可以由 1 級升到 3 級，升級機率同上面類似，但商業升級主要睇地皮質素（唔一定要商業需求好），住宅同工業就仲需要有返一定需求先會升級。" },
          { type: "p", text: "相反，冇連接道路，或者所屬分區需求跌到好低（低於 -0.5）嘅樓，就有機會衰落甚至消失。呢個評估係每個遊戲月先做一次（唔係每 tick），並且每個月最多影響有限數量嘅建築，避免一次停電就整個城市「清袋」。" },
          { type: "h3", text: "L／M／H／UH 財富等級" },
          { type: "p", text: "住宅同商業建築各自有四級「財富」外觀：L（大眾／公共）、M（一般私人）、H（高級）、UH（頂級地標）。邊格地起邊個等級，睇嗰格地嘅「綜合質素」（地價、景觀、環境、經濟、健康等加權），質素愈高，抽中 M／H 嘅機會愈大，但 L 喺任何質素區間都維持大宗——即使地皮質素滿分，都仲有一半機會出 L，向香港以公共／大眾房屋為主嘅真實房屋分佈睇齊。" },
          { type: "p", text: "UH 級極度罕見：住宅 UH 淨係喺低密度嘅特殊 3×3 莊園地皮先有機會出現（代表歐式大宅），商業 UH 就淨係高密度、同時附近有股票交易所同機場先解鎖（代表匯豐總行、中銀大廈呢類全城獨一無二嘅地標，冇數量上限，但條件極難齊集）。" },
        ],
      },
      {
        id: "economy",
        title: "三、經濟：稅收、預算、貸款、股市",
        blocks: [
          { type: "h3", text: "稅率同收入" },
          { type: "p", text: "稅率可以喺 4% 至 20% 之間調整，預設 9%。每個住宅居民、每座商業／工業建築都會按稅率貢獻月收入，稅率愈高抽得愈多，但都會拖低住宅需求同快樂指數，要自己搵平衡。" },
          { type: "h3", text: "部門撥款" },
          { type: "p", text: "道路、警察、消防、公園四個部門各自有 50% 至 150% 嘅撥款滑桿，直接影響嗰個部門嘅維修／服務開支，同埋間接影響治安、消防覆蓋等城市指標。" },
          { type: "h3", text: "貸款同信貸評級" },
          { type: "p", text: "資金唔夠可以借貸款，有三種固定方案（$5,000／36 個月／8% 年利率、$10,000／48 個月／10%、$25,000／60 個月／12%），每月自動還款，還清會自動消失。信貸評級 A／B／C／D 按總負債同月收入嘅比例計算，評級會影響玩家對城市財政狀況嘅判斷。" },
          { type: "p", text: "如果預算跌穿 $0，城市會被標記為「破產」狀態並彈出警告，但呢個淨係狀態提示，唔係遊戲直接結束——預算返回正數就會自動解除。" },
          { type: "h3", text: "股票交易所" },
          { type: "p", text: "起咗股票交易所（見下面特殊建築表）先會有運作中嘅股市：35 隻股票入面 10 隻組成「恒生指數」，任何時候得 20 隻上市，表現最差嘅非指數股會定期被非上市股頂替。股市有牛市／橫行／熊市三種週期，會隨機轉換；股價受城市表現（快樂、法治、商業需求、污染、盈餘）影響，仲有機會股災——一次過全部股票跌 3 至 5 成，之後維持一段熊市先慢慢恢復。" },
        ],
      },
      {
        id: "council",
        title: "四、立法會與政策",
        blocks: [
          { type: "p", text: "人口達 10,000 就可以起立法會，之後就會有十位有名有姓嘅官員議員：行政長官（主持，唔投票）、四位無投票權嘅部門首長（財政、警務、天文台、文化），同五位有投票權嘅議員（民主、自由、商界、旅遊、宗教派系）。" },
          { type: "h3", text: "法案同決議" },
          { type: "p", text: "法案／條例係長期生效嘅政策，每月有固定開支，部份要人口達標先解鎖；決議就係一次性項目（例如撥款、活動），要預先畀一筆錢，仲有冷卻時間唔可以連續提出。" },
          { type: "p", text: "有兩條決議特別重要：「海洋公園發展計劃」（要人口 35,000、月收入 $6,000、月盈餘 $1,000、經濟指數 50 先可以支付 $10,000 提出）同「我愛玫瑰園計劃」（人口 80,000、月收入 $12,000、月盈餘 $2,000、經濟指數 65，支付 $25,000）——分別解鎖海洋公園同機場嘅建造權，呢兩條決議一旦議會通過就實會成功（唔似其他決議仲要再抽一次成功率）。" },
          { type: "h3", text: "點樣投票" },
          { type: "p", text: "五位議員嘅立場由議題取態、城市迫切需要、財政壓力、對行政長官嘅信任，同同其他官員嘅關係綜合計算，唔係隨機。動議要拎到至少 3 票先算通過議會，之後仲要玩家以行政長官身份做最後嘅批准／否決——否決一條已經通過嘅動議，會扣減所有投贊成票議員對你嘅信任。" },
        ],
      },
      {
        id: "environment",
        title: "五、地價、污染、環境、健康、教育",
        blocks: [
          { type: "p", text: "呢幾個指標互相牽連，一齊決定地皮質素同市民生活水平：" },
          { type: "ul", items: [
            "地價：受警力／消防覆蓋、供電、公園、樹木、景觀加分，被污染同煤廠／機場／碼頭呢類滋擾設施拖低。",
            "污染：燃煤電廠、工業建築係主要來源（核電廠污染極低），成熟樹木可以減最多兩成半污染，落雨都會沖走部份污染。",
            "健康指數：睇醫院覆蓋、污染程度、公園康樂、供電、治安、教育水平綜合評估，醫院使用率過高會扣分；預期壽命同健康指數直接掛鈎。",
            "疫情：人口密度、污染、醫療容量壓力會提高爆發風險，各種醫療／衛生政策可以降低風險同加快康復。",
            "教育：分基礎（小學中學＋圖書館覆蓋）同高等（社區學院＋大學覆蓋）兩條獨立指數，會慢慢向覆蓋率決定嘅目標值靠近。",
          ] },
        ],
      },
      {
        id: "weather",
        title: "六、天氣同颱風信號",
        blocks: [
          { type: "p", text: "香城嘅天氣系統參照真實天文台做法：颱風淨係喺 4 月至 11 月形成，用真實西北太平洋命名清單（中日對照），風力由弱到強再減弱，形成自然嘅信號升跌曲線。" },
          { type: "table", head: ["信號", "大約風速門檻"], rows: [
            ["一號戒備信號", "≥30 km/h"],
            ["三號強風信號", "≥41 km/h"],
            ["八號烈風或暴風信號", "≥63 km/h"],
            ["九號烈風或暴風風力增強信號", "風力仍在增強、預計會達 10 號"],
            ["十號颶風信號", "≥118 km/h"],
          ] },
          { type: "p", text: "八號或以上信號生效嗰陣：巴士同小巴會即時停駛從路面消失（的士、私家車、貨車、客貨車照常行駛）；整體車速下降；機場停止新航班（已經喺半空嘅航班會安全完成當前航段，泊咗喺閘口嘅飛機會留喺原地）；貨櫃碼頭嘅船隻運作同樣暫停；畫面會變暗，配合落雨／打雷效果。" },
          { type: "p", text: "另外仲有獨立於颱風嘅暴雨警告（黃色 ≥30mm/小時、紅色 ≥50mm、黑色 ≥70mm），同埋跟住季節轉變嘅天氣（夏天炎熱多驟雨、冬天涼爽清朗、換季溫和）。" },
        ],
      },
      {
        id: "population",
        title: "七、人口、快樂指數、失業率",
        blocks: [
          { type: "p", text: "快樂指數由供電覆蓋、消防／警力覆蓋、公園覆蓋、樹木景觀、道路撥款、各種政策、法治、健康指數同地標嘅快樂加成組成，再減去稅率過高、污染、失業、疫情同「城市黑點」（負面話題）嘅扣分。" },
          { type: "p", text: "失業率 = 1 − 總職位容量 ÷ 勞動人口（勞動人口約為總人口六成）。職位由商業、科學園同一般工業建築提供；高學歷勞動力另外獨立計算「高學歷失業率」，睇佢哋搵唔搵到商業或科學園職位。" },
          { type: "p", text: "犯罪率主要睇警力覆蓋：有覆蓋嘅地方基本犯罪率好低，冇覆蓋就明顯偏高，仲會被失業率進一步推高；廟宇教堂呢類「社區關懷」建築可以輕微降低犯罪率。" },
        ],
      },
      {
        id: "landmarks",
        title: "八、特殊建築解鎖規格",
        blocks: [
          { type: "p", text: SITE_TEXT["zh-HK"].manual.intro },
          { type: "table", head: SITE_TEXT["zh-HK"].manual.tableHeaders, rows: SITE_MANUAL_ROWS["zh-HK"] },
          { type: "h3", text: SITE_TEXT["zh-HK"].manual.notesTitle },
          { type: "ul", items: SITE_MANUAL_NOTES["zh-HK"] },
          { type: "link", href: "user-manual.md", text: SITE_TEXT["zh-HK"].manual.sourceLink },
        ],
      },
      {
        id: "transport",
        title: "九、交通、巴士公司、機場與貨櫃碼頭",
        blocks: [
          { type: "p", text: "道路每格 $10，橋樑每格 $75，維修開支跟返道路部門撥款滑桿浮動。交通壓力會按住宅／商業／工業嘅密度同建築規模產生，沿路網擴散，塞車情況會拖低快樂指數同商業／住宅需求。" },
          { type: "p", text: "小巴、的士、私家車同貨車依然純粹係背景視覺車流，唔使玩家安排路線；巴士就已經改為玩家親自經營嘅獨立公司——詳見下面。呢類背景車流喺八號風球或以上會即時停駛。" },
          { type: "h3", text: "巴士公司：獨立經營模式" },
          { type: "p", text: "人口達 3,000 就解鎖「運輸營運」模式：撳左上角「建設指引 CITY GUIDE」個 header 就可以喺城市建設同巴士公司經營之間切換——同一個地圖、同一個時鐘，但工具同介面會完全換成巴士公司專用嘅路線、車隊、需求、車廠、財務同公司六個獨立可拖曳視窗，逐個喺頂部工具列開關。" },
          { type: "p", text: "巴士公司有自己一套獨立資金（開業獲發 $6,000 啟動資金），同市政府庫房完全分開：市政府嘅稅收、貸款、部門撥款一律唔會影響巴士公司，巴士公司蝕本都唔會拖冧市政府財政。連續三個月虧損，公司所有路線會自動暫停，等你調整車隊或者路線先再重開。" },
          { type: "p", text: "巴士要響車廠逐架購買（兩種車型 $210～$280），每個車廠得 12 個泊位；行駛耐咗要定期返廠保養，車齡同狀態會影響載客表現同故障機會。撳任何一架行緊嘅巴士，會開返一個獨立追蹤視窗，實時鏡頭跟實架車，睇到即時位置、載客量同盈虧；撳巴士站就會顯示嗰度嘅候車人數。" },
          { type: "p", text: "路線做得好（覆蓋密集、載客率高）會為附近地區帶嚟四樣實際效果：紓緩交通擠塞、提升商業區地價、增加工業區勞動力需求，同提升 H 級或以下住宅嘅快樂指數——豪宅級（UH）唔受惠，佢哋唔搭巴士。" },
          { type: "p", text: "機場（12×12，經「我愛玫瑰園計劃」解鎖）同貨櫃碼頭（4×4，人口 15,000 解鎖）依然係視覺化模擬：飛機沿固定校準航線降落、滑行去閘口、再起飛，一次大約 3 至 4 架同時運作；船隻就沿岸邊校準路線入港靠泊、交換貨物、鳴笛離港。機場、貨櫃碼頭同巴士公司三者喺八號風球或以上都會暫停運作。" },
        ],
      },
      {
        id: "ai-news",
        title: "十、AI 新聞與模擬新聞",
        blocks: [
          { type: "p", text: "香城討論區同新聞走馬燈一律由真實城市數據自動生成故事——揀邊區（玩家自訂分區優先）、邊個主題（天氣／交通／經濟／教育／醫療／環境／治安／社區，按當前最緊急嘅城市狀況自動揀）、邊個地標、邊個角色，同具體數字（例如交通擠塞百分比、失業率），呢個「故事種子」全部真實、AI 開唔開都一樣。" },
          { type: "p", text: "AI 新聞係選用功能：開咗之後，AI 負責將呢啲真實數據改寫成自然流暢嘅廣東話標題／報道／市民留言——AI 唔會創作事實或者決定結果，淨係負責「寫得靚啲」。冇開 AI 就用內建嘅範本文字，一樣每月按真實城市數據生成新聞，淨係冇 AI 潤色。設定入面貼一次你自己嘅 Ollama Cloud API key 就可以啟用，key 唔會出現喺 GitHub 或者安裝檔入面。" },
        ],
      },
      {
        id: "save",
        title: "十一、存檔系統",
        blocks: [
          { type: "p", text: "遊戲用本機 SQLite 資料庫存檔，唔使雲端。除咗手動存檔（Ctrl+S 或選單），遊戲會喺以下情況自動幫你存檔：每次踏入遊戲新年（12 月跳到 1 月）、每次立法會投票／決議結果出爐、放置或者改名分區路牌、討論區有新聞事件、調整稅率或者部門撥款之後——所以絕大部分情況你都唔使刻意記得手動存檔。" },
        ],
      },
      {
        id: "districts",
        title: "十二、雙語路牌與分區命名",
        blocks: [
          { type: "p", text: "每個路牌 $250，全城最多放 16 個，每個覆蓋周圍一大片範圍（約 36 格半徑）。路牌有中英文雙語名（中文最多 30 字，英文最多 48 字），放咗之後，範圍入面嘅新聞、討論區帖文都會用返你改嘅地區名，唔會再淨係講「東北／東南／西北／西南」。城市本身都可以改中英文名同揀名牌顏色。" },
        ],
      },
      {
        id: "ui",
        title: "十三、頂欄介面",
        blocks: [
          { type: "p", text: "頂欄由左至右大致包括：雙語城市名牌、日期同時間、預算與月度收支、人口、快樂指數星級、教育／科研佔比、住宅／商業／工業需求條、目前最緊急嘅城市快訊（有活躍警告會顯示 ⚠）、天氣狀態（氣溫濕度、信號徽章，撳落去可以睇天氣圖例）、稅率、預算／立法會／股市快速開啟掣，同小地圖。" },
        ],
      },
    ],
  },
  "zh-TW": {
    metaTitle: "遊戲指南 | 香城模擬器",
    metaDescription: "香城模擬器完整遊戲規則指南：分區密度、經濟稅收、立法會、天氣颱風、特殊建築解鎖和交通系統一次看懂。",
    pageTitle: "遊戲指南",
    pageIntro: "這頁詳細說明香城模擬器的所有核心機制——從分區蓋房到立法會投票，從股市操作到八號風球。想快速查建築解鎖數值，可以直接跳到",
    pageIntroManualLink: "特殊建築解鎖規格",
    pageIntroSuffix: "。",
    toc: "目錄",
    sections: [
      {"id":"mobile-beta","title":"手機操作","blocks":[{"type":"p","text":"手機自動使用觸控介面；支援直向與橫向建設及管理。單指平移、雙指縮放；選工具、點地圖預覽，再按確認提交，取消不會扣款。"},{"type":"ul","items":["巴士站：交通 › 巴士站，選 A／B／兩側並查看步行範圍；每新增一側 $20。","車庫：交通 › 巴士車庫，預覽 3×3 占地及旋轉入口；入口接路後才可購車及營運。接著在路線開線、車隊購車並指派。交通擴展啟用且解鎖後只用公司資金，其他情況使用市庫。","送電線／植樹：選起終點或矩形兩角，微調後確認；送電線每新格 $5，樹木每有效格 $15。送電線即時更新供電。","取消分區：框選後免費確認，保留既有建築及永久低密度指定。公園與運動場直接選款式，預覽顯示占地與費用。","地圖 › 地區標誌：先設定中英文名，再確認 $250 放置；查詢模式點標誌或地格可免費改名。中文最多 30 字元、英文最多 48 字元，全城最多 16 個標誌。","鐵路／渡輪：地鐵、電車路軌與車站、逐站開線，海底隧道兩岸拖曳即可查看造價；渡輪碼頭放置與開線同樣視公司／市庫何方找數。","地形／海濱：筆刷選單升高、降低或拉平地形；海濱步道矩形草稿鋪設，再點已鋪的格免費加／減碼頭；避風塘用加／減按鈕取代框選。"]},{"type":"p","text":"手機已支援全部 60 個工具；鐵路與電車的拆除仍未開放觸控。網頁城市儲存在自己的瀏覽器，請從「更多」下載 .heungshing 備份；換裝置須自行匯入，沒有跨裝置自動同步。"}]},
      {
        id: "zoning",
        title: "一、分區基礎",
        blocks: [
          { type: "p", text: "香城分三種分區：住宅（Residential）、商業（Commercial）、工業（Industrial）。在空地上用分區工具塗色，就會將那格地劃為對應用途；蓋房、增加人口、增加就業全部由遊戲自動在已劃分區裡自然生成，玩家不需要一棟一棟手動蓋。" },
          { type: "h3", text: "密度：低／中／高" },
          { type: "p", text: "每種分區劃地時都要選擇密度，密度會影響三件事——劃地成本、發展速度，以及每棟建築最終容納多少人口／規模：" },
          { type: "table", head: ["密度", "劃地成本倍數", "發展速度倍數", "人口／規模倍數"], rows: [
            ["低密度", "×1.0", "×1.0（最快發展）", "×1.0"],
            ["中密度", "×1.5", "×0.65", "×2.5"],
            ["高密度", "×2.5", "×0.40（最慢發展）", "×6.0"],
          ] },
          { type: "p", text: "注意密度越高，發展速度反而越慢——但一旦蓋成，一棟建築能容納的人口／規模會大幅超越低密度。這個設計讓高密度區蓋房有種「慢慢等，蓋成就是地標」的感覺。" },
          { type: "h3", text: "低密度規劃永久鎖定" },
          { type: "p", text: "這是 v3.9.0 新增的規則：一塊地一旦被玩家劃為低密度住宅，就會被永久記錄低密度身分——之後無論你怎麼剷平重劃、改為其他用途，這塊地都不能再改劃為中／高密度住宅。這個限制只單向生效（低密度不能升級，但中密度和高密度之間沒有這個限制），也不影響商業或工業分區。" },
          { type: "p", text: "設計原因：低密度住宅刻意只使用 1×1 的透天厝、宗祠、別墅這類建築（不會像中高密度那樣蓋成整棟大樓），永久鎖定就是要保證這些低層社區永遠不會被改建成大樓。" },
          { type: "h3", text: "自然合併大 footprint" },
          { type: "p", text: "分區蓋房不一定是 1×1。當條件配合（密度、地皮品質、附近有無同類建築），幾塊相鄰的同區地皮有機會自然合併成 2×2、3×3，甚至 4×4／5×5 的大型建築——這是遊戲自動判斷，玩家不需要手動操作。" },
        ],
      },
      {
        id: "growth",
        title: "二、城市發展與建築等級",
        blocks: [
          { type: "p", text: "每個遊戲 tick，尚未蓋房的已劃分區地皮都有機會依需求自動蓋房；已經蓋好的建築也會依情況升級（1→2→3 級）或衰退。" },
          { type: "h3", text: "需求（Demand）怎麼算" },
          { type: "p", text: "住宅、商業、工業各自有一條 -1 到 +1 的需求線，數值越高，蓋房／升級機會越大：" },
          { type: "ul", items: [
            "住宅需求：主要看「就業拉力」（附近職缺夠不夠住在這裡的人做），會被失業率、疫情、醫院爆滿、交通壅塞（超過四成才計入）、電力短缺和高於 9% 的稅率拉低；快樂指數、綠化公園和道路修繕政策會加分。",
            "商業需求：看「消費缺口」（住了多少人但商店夠不夠），加上高學歷勞動力供過於求、人口規模、教育水準、法治指數，以及小商戶／外資／觀光推廣等政策加分；證券交易所存在還會額外加分。",
            "工業需求：分傳統工業和科學園兩條軌道，分別看低學歷、高學歷勞動力供過於求，會被污染拉低，被科研發展、工業大樓活化、強國製造等政策加分。",
          ] },
          { type: "h3", text: "蓋房機率" },
          { type: "p", text: "每格空置的已劃分區地皮，每 tick 的蓋房機率大約是：需求 × 基礎蓋房率(0.4) × 供電倍數 × 密度發展倍數 × 地皮品質倍數。沒電的地皮發展會慢很多；地皮品質（受地價、景觀、環境等影響）越高，發展越快。蓋房還需要附近有路（大約 3 格範圍內）才行。" },
          { type: "h3", text: "升級與衰退" },
          { type: "p", text: "已經蓋好的建築可以從 1 級升到 3 級，升級機率跟上面類似，但商業升級主要看地皮品質（不一定要商業需求好），住宅和工業則還需要有一定需求才會升級。" },
          { type: "p", text: "相反，沒有連接道路，或所屬分區需求跌到很低（低於 -0.5）的建築，就有機會衰退甚至消失。這個評估是每個遊戲月才做一次（不是每 tick），並且每個月最多影響有限數量的建築，避免一次停電就把整個城市「清空」。" },
          { type: "h3", text: "L／M／H／UH 財富等級" },
          { type: "p", text: "住宅和商業建築各自有四級「財富」外觀：L（大眾／公共）、M（一般私人）、H（高級）、UH（頂級地標）。哪塊地蓋哪個等級，取決於那塊地的「綜合品質」（地價、景觀、環境、經濟、健康等加權），品質越高，抽中 M／H 的機會越大，但 L 在任何品質區間都維持多數——即使地皮品質滿分，仍有一半機會出現 L，向香港以公共／大眾住宅為主的真實住宅分佈看齊。" },
          { type: "p", text: "UH 級極度罕見：住宅 UH 只在低密度的特殊 3×3 莊園地皮才有機會出現（代表歐式大宅），商業 UH 則只有高密度、同時附近有證券交易所和機場才會解鎖（代表匯豐總行、中銀大廈這類全城獨一無二的地標，沒有數量上限，但條件極難齊全）。" },
        ],
      },
      {
        id: "economy",
        title: "三、經濟：稅收、預算、貸款、股市",
        blocks: [
          { type: "h3", text: "稅率與收入" },
          { type: "p", text: "稅率可以在 4% 到 20% 之間調整，預設 9%。每個住宅居民、每棟商業／工業建築都會依稅率貢獻月收入，稅率越高徵得越多，但也會拉低住宅需求和快樂指數，要自己拿捏平衡。" },
          { type: "h3", text: "部門撥款" },
          { type: "p", text: "道路、警察、消防、公園四個部門各自有 50% 到 150% 的撥款滑桿，直接影響該部門的維護／服務支出，也間接影響治安、消防覆蓋等城市指標。" },
          { type: "h3", text: "貸款與信用評等" },
          { type: "p", text: "資金不夠可以貸款，有三種固定方案（$5,000／36 個月／年利率 8%、$10,000／48 個月／10%、$25,000／60 個月／12%），每月自動還款，還清會自動消失。信用評等 A／B／C／D 依總負債與月收入的比例計算，評等會影響玩家對城市財政狀況的判斷。" },
          { type: "p", text: "如果預算跌破 $0，城市會被標記為「破產」狀態並跳出警告，但這只是狀態提示，不是遊戲直接結束——預算回到正數就會自動解除。" },
          { type: "h3", text: "證券交易所" },
          { type: "p", text: "蓋了證券交易所（見下方特殊建築表）才會有運作中的股市：35 檔股票中 10 檔組成「恒生指數」，任何時候只有 20 檔上市，表現最差的非指數股會定期被未上市股取代。股市有多頭／盤整／空頭三種週期，會隨機轉換；股價受城市表現（快樂度、法治、商業需求、污染、盈餘）影響，還有機會發生股災——一次性所有股票下跌 3 到 5 成，之後維持一段空頭期才慢慢恢復。" },
        ],
      },
      {
        id: "council",
        title: "四、立法會與政策",
        blocks: [
          { type: "p", text: "人口達到 10,000 就可以蓋立法會，之後就會有十位有名有姓的官員議員：行政長官（主席，不投票）、四位無投票權的部門首長（財政、警務、天文台、文化），以及五位有投票權的議員（民主、自由、商界、旅遊、宗教派系）。" },
          { type: "h3", text: "法案與決議" },
          { type: "p", text: "法案／條例是長期生效的政策，每月有固定支出，部分要人口達標才會解鎖；決議則是一次性項目（例如撥款、活動），要預先支付一筆費用，還有冷卻時間不能連續提出。" },
          { type: "p", text: "有兩項決議特別重要：「海洋公園發展計畫」（要人口 35,000、月收入 $6,000、月盈餘 $1,000、經濟指數 50 才能支付 $10,000 提出）和「玫瑰園計畫」（人口 80,000、月收入 $12,000、月盈餘 $2,000、經濟指數 65，支付 $25,000）——分別解鎖海洋公園和機場的建造權，這兩項決議一旦議會通過就一定會成功（不像其他決議還要再抽一次成功率）。" },
          { type: "h3", text: "如何投票" },
          { type: "p", text: "五位議員的立場由議題傾向、城市迫切需求、財政壓力、對行政長官的信任，和與其他官員的關係綜合計算，不是隨機。動議要拿到至少 3 票才算通過議會，之後還要玩家以行政長官身分做最後的批准／否決——否決一項已經通過的動議，會扣減所有投贊成票議員對你的信任。" },
        ],
      },
      {
        id: "environment",
        title: "五、地價、污染、環境、健康、教育",
        blocks: [
          { type: "p", text: "這幾個指標互相牽連，一起決定地皮品質和市民生活水準：" },
          { type: "ul", items: [
            "地價：受警力／消防覆蓋、供電、公園、樹木、景觀加分，被污染以及燃煤電廠／機場／港口這類干擾設施拉低。",
            "污染：燃煤電廠、工業建築是主要來源（核能電廠污染極低），成熟樹木可以減少最多兩成五污染，降雨也會沖掉部分污染。",
            "健康指數：依醫院覆蓋、污染程度、公園休閒、供電、治安、教育水準綜合評估，醫院使用率過高會扣分；平均壽命與健康指數直接掛鉤。",
            "疫情：人口密度、污染、醫療容量壓力會提高爆發風險，各種醫療／衛生政策可以降低風險和加快恢復。",
            "教育：分基礎（國小國中＋圖書館覆蓋）和高等（社區學院＋大學覆蓋）兩條獨立指數，會慢慢向覆蓋率決定的目標值靠近。",
          ] },
        ],
      },
      {
        id: "weather",
        title: "六、天氣與颱風信號",
        blocks: [
          { type: "p", text: "香城的天氣系統參照真實天文台做法：颱風只在 4 月到 11 月形成，使用真實西北太平洋命名清單（中日對照），風力由弱到強再減弱，形成自然的信號升降曲線。" },
          { type: "table", head: ["信號", "大約風速門檻"], rows: [
            ["一號戒備信號", "≥30 km/h"],
            ["三號強風信號", "≥41 km/h"],
            ["八號烈風或暴風信號", "≥63 km/h"],
            ["九號烈風或暴風風力增強信號", "風力仍在增強、預計會達 10 號"],
            ["十號颶風信號", "≥118 km/h"],
          ] },
          { type: "p", text: "八號或以上信號生效時：公車和小巴會立即停駛從路面消失（計程車、私家車、貨車、客貨車照常行駛）；整體車速下降；機場停止新航班（已經在半空的航班會安全完成當前航段，停在閘口的飛機會留在原地）；貨櫃碼頭的船隻運作同樣暫停；畫面會變暗，配合降雨／打雷效果。" },
          { type: "p", text: "另外還有獨立於颱風的暴雨警告（黃色 ≥30mm/小時、紅色 ≥50mm、黑色 ≥70mm），以及跟著季節變化的天氣（夏天炎熱多陣雨、冬天涼爽晴朗、換季溫和）。" },
        ],
      },
      {
        id: "population",
        title: "七、人口、快樂指數、失業率",
        blocks: [
          { type: "p", text: "快樂指數由供電覆蓋、消防／警力覆蓋、公園覆蓋、樹木景觀、道路撥款、各種政策、法治、健康指數和地標的快樂加成組成，再減去稅率過高、污染、失業、疫情和「城市負面話題」的扣分。" },
          { type: "p", text: "失業率 = 1 − 總職缺容量 ÷ 勞動人口（勞動人口約為總人口六成）。職缺由商業、科學園和一般工業建築提供；高學歷勞動力另外獨立計算「高學歷失業率」，看他們找不找得到商業或科學園職缺。" },
          { type: "p", text: "犯罪率主要看警力覆蓋：有覆蓋的地方基本犯罪率很低，沒覆蓋就明顯偏高，還會被失業率進一步推高；廟宇教堂這類「社區關懷」建築可以輕微降低犯罪率。" },
        ],
      },
      {
        id: "landmarks",
        title: "八、特殊建築解鎖規格",
        blocks: [
          { type: "p", text: SITE_TEXT["zh-TW"].manual.intro },
          { type: "table", head: SITE_TEXT["zh-TW"].manual.tableHeaders, rows: SITE_MANUAL_ROWS["zh-TW"] },
          { type: "h3", text: SITE_TEXT["zh-TW"].manual.notesTitle },
          { type: "ul", items: SITE_MANUAL_NOTES["zh-TW"] },
          { type: "link", href: "user-manual.md", text: SITE_TEXT["zh-TW"].manual.sourceLink },
        ],
      },
      {
        id: "transport",
        title: "九、交通、公車公司、機場與貨櫃碼頭",
        blocks: [
          { type: "p", text: "道路每格 $10，橋樑每格 $75，維修支出跟著道路部門撥款滑桿浮動。交通壓力會依住宅／商業／工業的密度和建築規模產生，沿路網擴散，塞車情況會拉低快樂指數和商業／住宅需求。" },
          { type: "p", text: "小巴、計程車、私家車和貨車依然純粹是背景視覺車流，不需要玩家安排路線；公車則已經改為玩家親自經營的獨立公司——詳見下面。這類背景車流在八號風球或以上會立即停駛。" },
          { type: "h3", text: "公車公司：獨立經營模式" },
          { type: "p", text: "人口達 3,000 就解鎖「運輸營運」模式：點左上角「建設指引 CITY GUIDE」的 header 就可以在城市建設和公車公司經營之間切換——同一張地圖、同一個時鐘，但工具和介面會完全換成公車公司專用的路線、車隊、需求、車廠、財務和公司六個獨立可拖曳視窗，逐一從頂部工具列開關。" },
          { type: "p", text: "公車公司有自己一套獨立資金（開業獲發 $6,000 啟動資金），和市政府庫房完全分開：市政府的稅收、貸款、部門撥款一律不會影響公車公司，公車公司虧損也不會拖垮市政府財政。連續三個月虧損，公司所有路線會自動暫停，需要調整車隊或路線才能重開。" },
          { type: "p", text: "公車要在車廠逐輛購買（兩種車型 $210～$280），每個車廠只有 12 個車位；行駛久了要定期回廠保養，車齡和狀態會影響載客表現和故障機率。點任何一輛行駛中的公車，會開啟一個獨立追蹤視窗，即時鏡頭跟著這輛車，看得到即時位置、載客量和盈虧；點公車站就會顯示該站的候車人數。" },
          { type: "p", text: "路線經營得好（覆蓋密集、載客率高）會為附近地區帶來四項實際效果：紓緩交通壅塞、提升商業區地價、增加工業區勞動力需求，以及提升 H 級或以下住宅的快樂指數——頂級豪宅（UH）不受惠，他們不搭公車。" },
          { type: "p", text: "機場（12×12，經「玫瑰園計畫」解鎖）和貨櫃碼頭（4×4，人口 15,000 解鎖）依然是視覺化模擬：飛機沿固定校正航線降落、滑行至閘口、再起飛，一次大約 3 到 4 架同時運作；船隻則沿岸邊校正路線入港靠泊、交換貨物、鳴笛離港。機場、貨櫃碼頭和公車公司三者在八號風球或以上都會暫停運作。" },
        ],
      },
      {
        id: "ai-news",
        title: "十、AI 新聞與模擬新聞",
        blocks: [
          { type: "p", text: "香城討論區和新聞跑馬燈一律由真實城市數據自動生成故事——選哪一區（玩家自訂分區優先）、什麼主題（天氣／交通／經濟／教育／醫療／環境／治安／社區，依當前最迫切的城市狀況自動選擇）、哪個地標、哪個角色，以及具體數字（例如交通壅塞百分比、失業率），這個「故事種子」全部真實，AI 開不開都一樣。" },
          { type: "p", text: "AI 新聞是選用功能：開啟後，AI 負責將這些真實數據改寫成自然流暢的中文標題／報導／市民留言——AI 不會創造事實或決定結果，只負責「寫得更好」。沒開 AI 就用內建的範本文字，一樣每月依真實城市數據生成新聞，只是沒有 AI 潤飾。到設定裡貼上一次你自己的 Ollama Cloud API key 就可以啟用，key 不會出現在 GitHub 或安裝檔裡。" },
        ],
      },
      {
        id: "save",
        title: "十一、存檔系統",
        blocks: [
          { type: "p", text: "遊戲使用本機 SQLite 資料庫存檔，不需要雲端。除了手動存檔（Ctrl+S 或選單），遊戲會在以下情況自動幫你存檔：每次進入遊戲新年（12 月跳到 1 月）、每次立法會投票／決議結果出爐、放置或改名分區路牌、討論區有新聞事件、調整稅率或部門撥款之後——所以絕大部分情況你都不需要刻意記得手動存檔。" },
        ],
      },
      {
        id: "districts",
        title: "十二、雙語路牌與分區命名",
        blocks: [
          { type: "p", text: "每個路牌 $250，全城最多放置 16 個，每個覆蓋周圍一大片範圍（約 36 格半徑）。路牌有中英文雙語名（中文最多 30 字，英文最多 48 字），放置後，範圍內的新聞、討論區貼文都會使用你改的地區名，不會再只講「東北／東南／西北／西南」。城市本身也可以改中英文名和選擇名牌顏色。" },
        ],
      },
      {
        id: "ui",
        title: "十三、頂欄介面",
        blocks: [
          { type: "p", text: "頂欄由左至右大致包括：雙語城市名牌、日期與時間、預算與月度收支、人口、快樂指數星級、教育／科研佔比、住宅／商業／工業需求條、目前最迫切的城市快訊（有活躍警告會顯示 ⚠）、天氣狀態（氣溫濕度、信號徽章，點下去可以看天氣圖例）、稅率、預算／立法會／股市快速開啟鈕，以及小地圖。" },
        ],
      },
    ],
  },
  en: {
    metaTitle: "Game Guide | Heung Shing Simulator",
    metaDescription: "A complete rules guide for Heung Shing Simulator: zoning density, taxes and economy, the Legislative Council, typhoon weather, special-building unlocks and the transport system, all in one place.",
    pageTitle: "Game Guide",
    pageIntro: "This page walks through every core mechanic in Heung Shing Simulator - from zoning and construction to Legislative Council votes, from the stock market to Typhoon Signal No. 8. For a quick lookup of building unlock numbers, jump straight to",
    pageIntroManualLink: "Special Building Unlock Specs",
    pageIntroSuffix: ".",
    toc: "Contents",
    sections: [
      {"id":"mobile-beta","title":"Mobile controls","blocks":[{"type":"p","text":"Phones automatically use the touch interface in portrait or landscape. Pan with one finger and pinch to zoom. Select a tool, tap the map to preview, then confirm. Cancelling never charges construction costs."},{"type":"ul","items":["Bus stops: Transport › Bus stop. Select side A, B or both and check walking coverage; each additional side costs $20.","Depots: Transport › Bus depot. Preview the 3×3 lot and rotate the entrance. Connect the entrance to a road before purchasing or operating buses, then create routes and buy/assign vehicles in the fleet panel. An enabled and unlocked transport expansion pays from company funds; otherwise construction uses the city treasury.","Power lines and trees: choose endpoints or rectangle corners, adjust and confirm. New conductors cost $5 per tile; eligible tree tiles cost $15 each. Conductors update power immediately.","De-zoning: select a rectangle and confirm for free, keeping buildings and permanent low-density designations. Park and sports-ground selectors show the chosen footprint and cost.","Maps › District sign: set Chinese and English names, then confirm the $250 placement. Inspect the sign or its tile to rename it for free. Chinese names accept 30 characters, English names 48; the city limit is 16 signs.","Rail and ferry: metro and tram track and stations, station-by-station lines, and the undersea tunnel, which previews the crossing cost as you drag between shores. Ferry piers and routes use the same company/treasury payment check.","Terrain and waterfront: an explicit brush menu raises, lowers or flattens terrain. The promenade lays a rectangle draft, then tapping a laid tile offers a free pier add/remove; typhoon shelters use add/remove toggle buttons instead of a drag selection."]},{"type":"p","text":"Mobile now covers all 60 tools; rail and tram demolition remain desktop-only for now. Browser cities stay on your device. Use More to download a .heungshing backup and import it on another device; saves do not sync automatically."}]},
      {
        id: "zoning",
        title: "1. Zoning Basics",
        blocks: [
          { type: "p", text: "Heung Shing has three zone types: Residential, Commercial and Industrial. Painting the zoning tool over empty land assigns that tile to a use; buildings, population and jobs all spawn automatically within zoned land as the game runs - you never place individual buildings by hand." },
          { type: "h3", text: "Density: Low / Medium / High" },
          { type: "p", text: "Every zone is painted at a chosen density, which affects three things: the cost to zone, how fast it develops, and how many people/how much scale each finished building eventually holds:" },
          { type: "table", head: ["Density", "Zoning cost multiplier", "Growth-speed multiplier", "Population/scale multiplier"], rows: [
            ["Low", "×1.0", "×1.0 (fastest to grow)", "×1.0"],
            ["Medium", "×1.5", "×0.65", "×2.5"],
            ["High", "×2.5", "×0.40 (slowest to grow)", "×6.0"],
          ] },
          { type: "p", text: "Note that higher density actually grows more slowly - but once a high-density building finally appears, it holds far more people/scale than a low-density one ever could. That gives high-density zones a “slow build-up, then a landmark” feel." },
          { type: "h3", text: "Permanent Low-Density Planning Lock" },
          { type: "p", text: "This is a new rule as of v3.9.0: the first time a tile is zoned low-density residential, it's permanently recorded as low-density land - no matter how you later bulldoze, re-zone or repurpose it, that tile can never be rezoned medium/high-density residential again. The restriction is one-directional (low density can never be raised, but there's no such restriction between medium and high), and it doesn't affect commercial or industrial zoning." },
          { type: "p", text: "Why: low-density residential is deliberately limited to 1×1 buildings - village houses, ancestral halls, villas - rather than the towers that fill in medium/high density. The permanent lock guarantees those low-rise neighbourhoods can never later be redeveloped into a housing estate." },
          { type: "h3", text: "Buildings Merging Into Larger Footprints" },
          { type: "p", text: "New buildings aren't always 1×1. When conditions line up (density, land quality, nearby buildings of the same type), several adjacent same-zone tiles can naturally merge into a 2×2, 3×3, or even a 4×4/5×5 building - this happens automatically; no player action is needed." },
        ],
      },
      {
        id: "growth",
        title: "2. City Growth and Building Levels",
        blocks: [
          { type: "p", text: "Every simulation tick, empty zoned tiles have a chance to spawn a new building based on demand; existing buildings likewise have a chance to upgrade (level 1→2→3) or decline depending on conditions." },
          { type: "h3", text: "How Demand Is Calculated" },
          { type: "p", text: "Residential, commercial and industrial each track a demand value from -1 to +1 - the higher it is, the better the odds of growth or upgrades:" },
          { type: "ul", items: [
            "Residential demand: driven mainly by “employment pull” (are there enough nearby jobs for residents), pulled down by unemployment, epidemics, hospital overcapacity, heavy traffic (only above ~40% congestion), power shortages and a tax rate above 9%; boosted by happiness, green-park policy and road-repair policy.",
            "Commercial demand: driven by the “consumption gap” (residents vs. shop capacity), plus a surplus of highly-educated workers, population scale, education level, rule of law, and policies like small-business support, foreign investment incentives and tourism promotion; a working stock exchange adds a further bonus.",
            "Industrial demand: split into a traditional track and a science-park track, driven by a surplus of low-/high-education workers respectively, pulled down by pollution, and boosted by science-development, industrial-building-revitalisation and manufacturing policies.",
          ] },
          { type: "h3", text: "The Growth Roll" },
          { type: "p", text: "For each empty zoned tile, the per-tick spawn chance is roughly: demand × a base growth rate (0.4) × a power-supply multiplier × the density growth multiplier × a land-quality multiplier. Unpowered land develops much more slowly; higher land quality (driven by land value, scenery, environment, etc.) grows faster. Growth also requires a road within roughly 3 tiles." },
          { type: "h3", text: "Upgrades and Decline" },
          { type: "p", text: "Existing buildings can level up from 1 to 3. The roll is similar to spawning, but commercial upgrades are driven mainly by land quality (not necessarily strong commercial demand), while residential and industrial still need reasonably positive demand to level up." },
          { type: "p", text: "Conversely, a building with no road access, or whose zone's demand has fallen very low (below -0.5), can decline and eventually disappear. This check only runs once per game month (not every tick), and is capped to a limited number of buildings per month, so a single power outage can never wipe out the whole city at once." },
          { type: "h3", text: "L/M/H/UH Wealth Tiers" },
          { type: "p", text: "Residential and commercial buildings each come in four “wealth” tiers: L (mass/public), M (ordinary private), H (premium), and UH (top-tier landmark). Which tier spawns on a given plot depends on that plot's overall “quality” score (a weighted mix of land value, scenery, environment, economy, health, etc.) - the higher the quality, the better the odds of M/H, but L stays the majority across every quality band. Even on a plot with maximum quality, there's still roughly a 50% chance of L, matching Hong Kong's real housing mix, which is dominated by public/mass housing." },
          { type: "p", text: "UH is extremely rare: residential UH can only appear on a special low-density 3×3 estate-lot site (representing a European-style mansion); commercial UH is only unlocked in high-density zones with both a stock exchange and an airport nearby (representing one-of-a-kind city landmarks like HSBC HQ or the Bank of China Tower - uncapped in count, but its conditions are extremely hard to meet all at once)." },
        ],
      },
      {
        id: "economy",
        title: "3. Economy: Taxes, Budget, Loans, Stock Market",
        blocks: [
          { type: "h3", text: "Tax Rate and Income" },
          { type: "p", text: "The tax rate can be set anywhere from 4% to 20%, defaulting to 9%. Every resident and every commercial/industrial building contributes monthly income scaled to the tax rate - a higher rate collects more, but also drags down residential demand and happiness, so it's a balancing act." },
          { type: "h3", text: "Department Funding" },
          { type: "p", text: "Roads, police, fire and parks each have their own funding slider from 50% to 150%, directly scaling that department's upkeep/service spending and indirectly affecting city stats like public safety and fire coverage." },
          { type: "h3", text: "Loans and Credit Rating" },
          { type: "p", text: "Short on cash? Take out a loan - three fixed options exist ($5,000 over 36 months at 8% APR, $10,000 over 48 months at 10%, $25,000 over 60 months at 12%), auto-repaid monthly and cleared automatically once paid off. Credit rating (A/B/C/D) is calculated from the ratio of total debt to monthly income, and shapes how sound the city's finances look." },
          { type: "p", text: "If the budget drops below $0, the city is flagged “bankrupt” and shows a warning - but this is just a status indicator, not an instant game-over; it clears automatically once the budget returns positive." },
          { type: "h3", text: "Stock Exchange" },
          { type: "p", text: "A working stock market only exists once the Stock Exchange building is built (see the special-buildings table below): 10 of 35 catalogued companies form the Hang Seng-style Index, with only 20 stocks listed at any time - the worst-performing non-index stock periodically gets swapped for one that isn't yet listed. The market cycles through bull/range/bear regimes at random; prices are driven by overall city performance (happiness, rule of law, commercial demand, pollution, treasury surplus), and crashes can occur - dropping every listed stock 30-50% at once, followed by an extended bear period before it slowly recovers." },
        ],
      },
      {
        id: "council",
        title: "4. The Legislative Council and Policies",
        blocks: [
          { type: "p", text: "Once population reaches 10,000, you can build the Legislative Council, unlocking ten named officials and members: the Chief Executive (chair, non-voting), four non-voting department heads (Treasury, Police, Observatory, Culture), and five voting councillors (representing Democracy, Liberty, Business, Tourism and Religion factions)." },
          { type: "h3", text: "Bills and Resolutions" },
          { type: "p", text: "Bills/ordinances are standing policies with an ongoing monthly cost, some gated behind a population threshold; resolutions are one-off items (funding, events) that cost an upfront payment and have a cooldown before they can be proposed again." },
          { type: "p", text: "Two resolutions matter more than most: the “Ocean Park Development Project” (requires population 35,000, monthly income $6,000, monthly surplus $1,000, economy index 50, and a $10,000 payment to submit) and the “I Love Rose Garden Project” (population 80,000, income $12,000, surplus $2,000, economy index 65, a $25,000 payment) - these unlock the right to build Ocean Park and the Airport respectively. Both are guaranteed to succeed once approved by council, unlike ordinary event-style resolutions which still roll for a success chance afterward." },
          { type: "h3", text: "How Voting Works" },
          { type: "p", text: "Each councillor's stance is computed deterministically from their ideology on the issue, how urgently the city currently needs it, fiscal pressure relative to the budget, their trust in the Chief Executive, and their relationship with the sponsoring official(s) - never random. A motion needs at least 3 “yes” votes to pass the council, after which the player, as Chief Executive, makes the final approve/veto call - vetoing a passed motion costs trust with every councillor who voted for it." },
        ],
      },
      {
        id: "environment",
        title: "5. Land Value, Pollution, Environment, Health, Education",
        blocks: [
          { type: "p", text: "These stats are deeply interlinked and together determine land quality and quality of life:" },
          { type: "ul", items: [
            "Land value: boosted by police/fire coverage, power, parks, trees and scenery; pulled down by pollution and nuisance facilities like coal plants, the airport or the container port.",
            "Pollution: coal plants and industrial buildings are the main sources (nuclear power pollutes almost nothing); mature trees cut up to about a quarter of total pollution, and rainfall washes some of it away too.",
            "Health index: a combined assessment of hospital coverage, pollution level, park/recreation access, power, public safety and education level, with a penalty once hospital utilisation runs too high; life expectancy is tied directly to the health index.",
            "Epidemics: population density, pollution and strained healthcare capacity raise outbreak risk; various healthcare/public-health policies reduce that risk and speed up recovery.",
            "Education: tracked as two independent indices - basic (primary/secondary schools plus library coverage) and higher (community colleges plus universities) - each gradually drifting toward a target set by local coverage.",
          ] },
        ],
      },
      {
        id: "weather",
        title: "6. Weather and Typhoon Signals",
        blocks: [
          { type: "p", text: "Heung Shing's weather system follows real Hong Kong Observatory practice: typhoons only form between April and November, drawing from a real Northwest Pacific naming list (with Chinese/Japanese translations), with wind strength rising to a peak and then falling away, producing a natural signal-rise-and-fall arc." },
          { type: "table", head: ["Signal", "Approximate wind threshold"], rows: [
            ["Standby Signal No. 1", "≥30 km/h"],
            ["Strong Wind Signal No. 3", "≥41 km/h"],
            ["Gale or Storm Signal No. 8", "≥63 km/h"],
            ["Increasing Gale or Storm Signal No. 9", "still strengthening, expected to reach No. 10"],
            ["Hurricane Signal No. 10", "≥118 km/h"],
          ] },
          { type: "p", text: "Once Signal 8 or above is in effect: buses and minibuses stop immediately and vanish from the roads (taxis, cars, trucks and vans keep running); overall traffic speed drops; the airport stops new flights (planes already airborne safely complete their current leg, and those parked at a gate stay put); container-port vessel operations similarly pause; the screen darkens, paired with rain/thunder effects." },
          { type: "p", text: "There's also a rainstorm warning system independent of typhoons (Amber ≥30mm/hr, Red ≥50mm, Black ≥70mm), plus seasonal weather that shifts through the year (hot and shower-heavy in summer, cool and clear in winter, mild in the shoulder seasons)." },
        ],
      },
      {
        id: "population",
        title: "7. Population, Happiness, Unemployment",
        blocks: [
          { type: "p", text: "Happiness combines power coverage, fire/police coverage, park coverage, trees/scenery, road funding, various policies, rule of law, the health index and landmark happiness bonuses - minus penalties for too-high tax, pollution, unemployment, epidemics and negative city “viral” moments." },
          { type: "p", text: "Unemployment rate = 1 − total job capacity ÷ labour force (labour force is roughly 60% of total population). Jobs come from commercial, science-park and ordinary industrial buildings; highly-educated workers track a separate “higher-education unemployment rate” based on whether they can find commercial or science-park jobs specifically." },
          { type: "p", text: "Crime rate is driven mainly by police coverage: covered areas have a low base crime rate, uncovered ones a noticeably higher one, further amplified by unemployment; “community support” buildings like temples and churches slightly reduce crime." },
        ],
      },
      {
        id: "landmarks",
        title: "8. Special Building Unlock Specs",
        blocks: [
          { type: "p", text: SITE_TEXT["en"].manual.intro },
          { type: "table", head: SITE_TEXT["en"].manual.tableHeaders, rows: SITE_MANUAL_ROWS["en"] },
          { type: "h3", text: SITE_TEXT["en"].manual.notesTitle },
          { type: "ul", items: SITE_MANUAL_NOTES["en"] },
          { type: "link", href: "user-manual.md", text: SITE_TEXT["en"].manual.sourceLink },
        ],
      },
      {
        id: "transport",
        title: "9. Transport, the Bus Company, Airport and Container Port",
        blocks: [
          { type: "p", text: "Roads cost $10/tile, bridges $75/tile, and upkeep spending scales with the road department's funding slider. Traffic load builds up based on the density and scale of residential/commercial/industrial buildings, spreads along the road network, and congestion drags down happiness and commercial/residential demand." },
          { type: "p", text: "Minibuses, taxis, private cars and trucks are still purely ambient background traffic that the player never routes. Buses, however, are now run as the player's own company - see below. This ambient traffic is grounded immediately at Typhoon Signal 8 or above." },
          { type: "h3", text: "The Bus Company: a standalone operation" },
          { type: "p", text: "Reaching population 3,000 unlocks Transport Mode: click the CITY GUIDE header in the top-left to switch between city building and running the bus company - same map, same clock, but the toolset and interface swap entirely to six independent, draggable Transport Company windows (Routes, Fleet, Demand, Depot, Finances, Company), each toggled from its own icon in the topbar." },
          { type: "p", text: "The bus company keeps its own treasury (founded with $6,000 in start-up capital), fully separate from city hall's budget - city taxes, loans and department funding never touch it, and a losing bus company never drags down the city's own finances. Three consecutive losing months auto-suspends every route until the fleet or routes are adjusted." },
          { type: "p", text: "Buses are bought individually at a depot (two classes, $210-$280), and each depot holds only 12 vehicles. A bus needs periodic servicing the longer it runs - age and condition affect ridership and breakdown risk. Clicking any moving bus opens its own live tracking window with a real camera following the vehicle, showing its position, passenger load and profit; clicking a bus stop shows how many passengers are waiting there." },
          { type: "p", text: "A well-run route (dense coverage, high ridership) delivers four real effects to the surrounding area: eases traffic congestion, raises commercial land value, boosts industrial labour demand, and raises happiness for residents of wealth tier H and below - the wealthiest (UH) households don't ride the bus." },
          { type: "p", text: "The Airport (12×12, unlocked via the “I Love Rose Garden Project”) and the Container Port (4×4, unlocked at population 15,000) remain visual simulations: aircraft follow a fixed, calibrated flight path to land, taxi to a gate and take off again, with roughly 3-4 aircraft active at once; vessels similarly follow a calibrated coastal route to berth, exchange cargo, sound their horn and depart. The airport, container port and bus company all pause operations at Signal 8 or above." },
        ],
      },
      {
        id: "ai-news",
        title: "10. AI News and Simulated News",
        blocks: [
          { type: "p", text: "The Heung Shing Forum and news ticker always generate stories from real city data first - picking a district (player-named districts take priority), a topic desk (weather/transport/economy/education/health/environment/public-safety/community, auto-chosen from whatever's currently most urgent), a landmark, a character archetype, and concrete numbers (e.g. traffic congestion percentage, unemployment rate). This “story seed” is identical whether or not AI is turned on." },
          { type: "p", text: "AI news is optional: once enabled, the AI's only job is to phrase that real data into a natural-language headline/article/citizen comment - it never invents facts or decides outcomes, it just writes it better. Without AI, the same monthly, data-driven news still generates from built-in templates, just without AI-authored prose. Paste your own Ollama Cloud API key once under Settings to enable it; the key is never bundled with GitHub or the installer." },
        ],
      },
      {
        id: "save",
        title: "11. Save System",
        blocks: [
          { type: "p", text: "The game saves to a local SQLite database - no cloud required. Beyond manual saves (Ctrl+S or the menu), the game autosaves whenever: the in-game calendar rolls into a new year (December → January), a council vote/resolution result comes in, a district sign is placed or renamed, a forum news event fires, or you adjust the tax rate or department funding - so in practice you rarely need to remember to save manually." },
        ],
      },
      {
        id: "districts",
        title: "12. Bilingual Signage and District Naming",
        blocks: [
          { type: "p", text: "Each district sign costs $250, with a citywide cap of 16, and each one covers a wide surrounding radius (roughly 36 tiles). Signs carry a bilingual name (up to 30 Chinese characters, 48 English characters) - once placed, news and forum posts within that radius use your chosen district name instead of the generic “Northeast/Southeast/Northwest/Southwest” fallback. The city itself can also be given a bilingual name and a chosen nameplate colour." },
        ],
      },
      {
        id: "ui",
        title: "13. Top Bar Overview",
        blocks: [
          { type: "p", text: "From left to right, the top bar roughly shows: the bilingual city nameplate, date and time, budget and monthly income/expenses, population, a happiness star rating, education/science-industry share, residential/commercial/industrial demand bars, the most urgent current city headline (with a ⚠ icon when there's an active warning), a weather chip (temperature, humidity, signal badge - click for the weather legend), the tax rate, quick-open buttons for budget/council/stock market, and a minimap." },
        ],
      },
    ],
  },
  ja: {
    metaTitle: "ゲームガイド | 香城シミュレーター",
    metaDescription: "香城シミュレーターの完全ルールガイド：区画の密度、経済・税制、立法会、台風天候、特殊建築の解禁、交通システムをこのページで一挙解説。",
    pageTitle: "ゲームガイド",
    pageIntro: "このページでは香城シミュレーターのすべての基本システムを解説します——区画・建設から立法会の投票、株式市場から台風シグナル8号まで。建築の解禁数値をすぐに調べたい場合は",
    pageIntroManualLink: "特殊建築の解禁条件",
    pageIntroSuffix: "をご覧ください。",
    toc: "目次",
    sections: [
      {"id":"mobile-beta","title":"モバイル操作","blocks":[{"type":"p","text":"スマートフォンは縦・横画面でタッチ操作画面を自動選択します。1本指で移動、2本指でズーム。ツールを選び、マップでプレビューしてから確定します。キャンセルでは建設費を支払いません。"},{"type":"ul","items":["バス停：交通 › バス停で A側・B側・両側と徒歩圏を確認。追加する側ごとに $20 です。","車庫：交通 › バス車庫で3×3の敷地と出入口を確認・回転。購入・運行前に入口を道路へ接続し、路線・車両パネルで路線作成、購入、割り当てを行います。交通拡張が有効かつ解放済みなら会社資金、それ以外は市の資金を使います。","送電線・植樹：始終点または矩形の2隅を選び、微調整して確定。新しい送電線は1マス $5、植樹可能なマスは1本 $15。送電網は即時更新します。","区域解除：矩形を選んで無料で確定。建物と恒久的な低密度指定を維持します。公園・運動場は種類を選び、敷地と費用を確認できます。","マップ › 地区標識：中国語・英語名を設定して $250 で設置。調査モードで標識やそのマスをタップすると無料で改名できます。中国語名30文字、英語名48文字、市内16か所まで。","鉄道・フェリー：地下鉄・路面電車の線路と駅、駅を選んでの路線作成、両岸をドラッグするだけで費用を確認できる海底トンネル。フェリー桟橋と航路も同じ会社・市の支払い確認です。","地形・海辺：明示的なブラシメニューで地形を上げ・下げ・平坦化。プロムナードは矩形ドラフトで敷設し、敷設済みのマスをタップすると無料で桟橋を追加・削除。台風避難港はドラッグ選択の代わりに追加・削除の切り替えボタンです。"]},{"type":"p","text":"モバイル版は全60種類のツールに対応しました。鉄道・路面電車の撤去は引き続きデスクトップ限定です。都市は端末のブラウザーに保存されます。「その他」で .heungshing をダウンロードし、別の端末へ手動で読み込めます。自動同期はありません。"}]},
      {
        id: "zoning",
        title: "1. 区画の基本",
        blocks: [
          { type: "p", text: "香城には3種類の区画があります：住宅（Residential）、商業（Commercial）、工業（Industrial）。空き地に区画ツールで色を塗ると、そのマスが該当する用途に指定されます。建物・人口・雇用はすべて区画指定された土地の上でゲームが自動的に生成し、プレイヤーが1棟ずつ手動で建てる必要はありません。" },
          { type: "h3", text: "密度：低・中・高" },
          { type: "p", text: "区画指定の際には密度を選びます。密度は3つの要素に影響します——区画コスト、発展速度、そして最終的に各建物が収容する人口・規模です。" },
          { type: "table", head: ["密度", "区画コスト倍率", "発展速度倍率", "人口・規模倍率"], rows: [
            ["低密度", "×1.0", "×1.0（最も速く発展）", "×1.0"],
            ["中密度", "×1.5", "×0.65", "×2.5"],
            ["高密度", "×2.5", "×0.40（最も遅く発展）", "×6.0"],
          ] },
          { type: "p", text: "密度が高いほど発展速度はかえって遅くなる点に注意してください。しかし一度建物が完成すれば、その収容人口・規模は低密度をはるかに上回ります。この設計により、高密度区画には「じっくり待って、完成すればランドマークになる」という感覚があります。" },
          { type: "h3", text: "低密度計画の永久ロック" },
          { type: "p", text: "v3.9.0で追加された新ルールです：一度低密度住宅として区画指定された土地は、永久に「低密度」として記録されます——その後どのように取り壊し・再区画・用途変更をしても、その土地を中密度・高密度住宅に変更することは二度とできません。この制限は一方向のみ有効（低密度から引き上げることはできないが、中密度と高密度の間にはこの制限はない）で、商業区画・工業区画には影響しません。" },
          { type: "p", text: "理由：低密度住宅はあえて1×1の村家・祠堂・別荘といった建物のみに限定されており（中高密度のようなタワー型の集合住宅にはなりません）、永久ロックによってこれらの低層な街並みが後からタワーマンションに建て替えられることのないよう保証しています。" },
          { type: "h3", text: "大きなフットプリントへの自然な統合" },
          { type: "p", text: "新しい建物は常に1×1とは限りません。条件（密度・土地の質・周辺の同種建物の有無）が揃うと、隣接する複数の同一区画マスが自然に2×2、3×3、さらには4×4／5×5の大型建築へと統合されることがあります——これはゲームが自動的に判定するもので、プレイヤーの操作は不要です。" },
        ],
      },
      {
        id: "growth",
        title: "2. 都市の発展と建物のレベル",
        blocks: [
          { type: "p", text: "シミュレーションの各ティックごとに、まだ建物のない区画指定済みマスは需要に応じて新規建設が発生する可能性があり、既存の建物も条件に応じてレベルアップ（1→2→3）または衰退する可能性があります。" },
          { type: "h3", text: "需要（Demand）の計算方法" },
          { type: "p", text: "住宅・商業・工業はそれぞれ -1 から +1 の需要値を持ち、値が高いほど発展・レベルアップの確率が上がります。" },
          { type: "ul", items: [
            "住宅需要：主に「雇用の吸引力」（近隣に住民向けの十分な雇用があるか）で決まり、失業率・疫病・病院の過負荷・交通渋滞（混雑率約40%超で影響）・電力不足・9%を超える税率によって押し下げられます。幸福度、緑化公園政策、道路修繕政策はプラスに働きます。",
            "商業需要：「消費のギャップ」（住民数に対して店舗が十分か）で決まり、高学歴労働力の供給過剰、人口規模、教育水準、法治指数、そして中小企業支援・海外投資誘致・観光振興などの政策がプラスに働きます。稼働中の証券取引所があればさらにボーナスが加わります。",
            "工業需要：従来型工業とサイエンスパークの2系統に分かれ、それぞれ低学歴・高学歴労働力の供給過剰で決まります。汚染によって押し下げられ、科学研究発展・工業ビル再活性化・製造業振興などの政策で押し上げられます。",
          ] },
          { type: "h3", text: "発展の判定" },
          { type: "p", text: "空いている区画指定済みマスでは、各ティックの建設確率はおおよそ「需要 × 基礎発展率（0.4）× 電力供給倍率 × 密度発展倍率 × 土地品質倍率」で決まります。電力のない土地は発展が大幅に遅くなり、土地品質（地価・景観・環境などに影響される）が高いほど早く発展します。発展には近く（おおよそ3マス以内）に道路があることも必要です。" },
          { type: "h3", text: "レベルアップと衰退" },
          { type: "p", text: "既存の建物は1から3レベルまで成長できます。判定方法は新規建設と似ていますが、商業のレベルアップは主に土地品質で決まり（商業需要自体が高い必要は必ずしもありません）、住宅と工業はレベルアップにある程度の需要が必要です。" },
          { type: "p", text: "逆に、道路に接続していない、または所属区画の需要が非常に低い（-0.5未満）建物は衰退し、最終的に消滅することがあります。この判定はティックごとではなくゲーム月に1回のみ実行され、1ヶ月あたりに影響を受ける建物数にも上限があるため、一度の停電で都市全体が壊滅することはありません。" },
          { type: "h3", text: "L／M／H／UH 富裕度グレード" },
          { type: "p", text: "住宅・商業建築にはそれぞれ4段階の「富裕度」グレードがあります：L（大衆・公共）、M（一般民間）、H（高級）、UH（最上級ランドマーク）。どの区画にどのグレードが建つかは、その土地の「総合品質」スコア（地価・景観・環境・経済・健康などの加重平均）によって決まります。品質が高いほどM／Hが出やすくなりますが、Lはどの品質帯でも多数派を維持します——土地品質が満点であっても、Lが出る確率はなお約5割あり、公共・大衆住宅が主流である香港の実際の住宅事情に合わせています。" },
          { type: "p", text: "UHグレードは極めてまれです。住宅UHは低密度の特殊な3×3邸宅区画（ヨーロッパ風の大邸宅を表現）でのみ出現可能。商業UHは高密度で、かつ証券取引所と空港の両方が近くにある場合のみ解禁されます（匯豐（HSBC）本店ビルや中銀大廈のような、都市に一つしかないランドマークを表しており、棟数に上限はありませんが、条件を同時に満たすのは極めて困難です）。" },
        ],
      },
      {
        id: "economy",
        title: "3. 経済：税制、予算、ローン、株式市場",
        blocks: [
          { type: "h3", text: "税率と収入" },
          { type: "p", text: "税率は4%から20%の範囲で調整でき、デフォルトは9%です。すべての住民、すべての商業・工業建築が税率に応じて月収に貢献します。税率が高いほど徴収額は増えますが、住宅需要と幸福度を押し下げるため、バランスを取る必要があります。" },
          { type: "h3", text: "部門予算" },
          { type: "p", text: "道路・警察・消防・公園の4部門にはそれぞれ50%から150%の予算スライダーがあり、その部門の維持・サービス支出に直接影響するほか、治安や消防カバー率などの都市指標にも間接的に影響します。" },
          { type: "h3", text: "ローンと信用格付け" },
          { type: "p", text: "資金が足りない場合はローンを組めます。固定の3プランがあります（$5,000／36ヶ月／年利8%、$10,000／48ヶ月／10%、$25,000／60ヶ月／12%）。毎月自動返済され、完済すると自動的に消滅します。信用格付け（A／B／C／D）は総負債と月収の比率で計算され、都市の財政状態を測る指標になります。" },
          { type: "p", text: "予算が$0を下回ると、都市は「財政破綻」状態としてマークされ警告が表示されますが、これは状態表示に過ぎず即座にゲームオーバーになるわけではありません。予算がプラスに戻れば自動的に解除されます。" },
          { type: "h3", text: "証券取引所" },
          { type: "p", text: "証券取引所（下記の特殊建築表を参照）を建設して初めて株式市場が稼働します：カタログ上の35社のうち10社が「ハンセン指数」を構成し、常時上場しているのは20銘柄のみです。パフォーマンスが最も悪い非指数銘柄は定期的に未上場銘柄と入れ替わります。市場は強気・レンジ・弱気の3局面をランダムに循環し、株価は都市のパフォーマンス（幸福度・法治・商業需要・汚染・財政黒字）の影響を受けます。暴落が発生することもあり、上場銘柄が一斉に3〜5割下落した後、しばらく弱気相場が続いてから徐々に回復します。" },
        ],
      },
      {
        id: "council",
        title: "4. 立法会と政策",
        blocks: [
          { type: "p", text: "人口が10,000に達すると立法会を建設でき、実名を持つ官僚・議員10人が登場します：行政長官（議長、投票権なし）、投票権のない4人の部門トップ（財政・警務・天文台・文化）、そして投票権を持つ5人の議員（民主派・自由派・商界・観光業界・宗教団体）です。" },
          { type: "h3", text: "法案と決議" },
          { type: "p", text: "法案・条例は継続的に効力を持つ政策で毎月固定の支出があり、一部は人口条件を満たさないと解禁されません。決議は一回限りの案件（補助金・イベントなど）で、事前に費用を支払う必要があり、連続して提案できないクールダウン期間があります。" },
          { type: "p", text: "特に重要な決議が2つあります：「オーシャンパーク発展計画」（人口35,000、月収$6,000、月間黒字$1,000、経済指数50を満たし、$10,000を支払って提出）と「ローズガーデン計画」（人口80,000、月収$12,000、月間黒字$2,000、経済指数65、$25,000を支払う）です。それぞれオーシャンパークと空港の建設権を解禁します。この2つの決議は議会で可決されれば必ず成功します（他の決議のように可決後に改めて成功率の判定があるわけではありません）。" },
          { type: "h3", text: "投票の仕組み" },
          { type: "p", text: "5人の議員の立場は、議題に対するイデオロギー、都市が現在どれだけ切実にそれを必要としているか、予算に対する財政的プレッシャー、行政長官への信頼度、提案した官僚との関係性から総合的に計算されます（ランダムではありません）。動議は少なくとも3票の賛成を得れば議会を通過し、その後プレイヤーが行政長官として最終的な承認・拒否権を行使します——可決された動議を拒否すると、賛成票を投じたすべての議員からの信頼を失います。" },
        ],
      },
      {
        id: "environment",
        title: "5. 地価、汚染、環境、健康、教育",
        blocks: [
          { type: "p", text: "これらの指標は互いに密接に関連し合い、土地の品質と市民の生活水準を決定します。" },
          { type: "ul", items: [
            "地価：警察・消防のカバー率、電力、公園、樹木、景観によってプラスされ、汚染や石炭発電所・空港・港湾といった迷惑施設によってマイナスされます。",
            "汚染：石炭発電所と工業建築が主な発生源です（原子力発電はほぼ汚染しません）。成熟した樹木は汚染を最大約4分の1削減でき、降雨も一部を洗い流します。",
            "健康指数：病院のカバー率、汚染度、公園・レクリエーション、電力、治安、教育水準を総合的に評価します。病院の利用率が高すぎるとマイナス評価になり、平均寿命は健康指数に直結します。",
            "疫病：人口密度、汚染、医療キャパシティの逼迫が発生リスクを高めます。各種医療・公衆衛生政策はリスクを下げ、回復を早めます。",
            "教育：基礎教育（小中学校＋図書館のカバー率）と高等教育（コミュニティカレッジ＋大学のカバー率）という2つの独立した指数があり、それぞれカバー率が決める目標値に向かって徐々に近づいていきます。",
          ] },
        ],
      },
      {
        id: "weather",
        title: "6. 天候と台風シグナル",
        blocks: [
          { type: "p", text: "香城の天候システムは実際の香港天文台の運用方式を参考にしています：台風は4月から11月にのみ発生し、実際の北西太平洋命名リスト（中日対訳）を使用します。風力は最大値に向けて上昇した後に低下し、自然なシグナルの上昇・下降カーブを描きます。" },
          { type: "table", head: ["シグナル", "おおよその風速基準"], rows: [
            ["1号（戒備信号）", "≥30 km/h"],
            ["3号（強風信号）", "≥41 km/h"],
            ["8号（烈風または暴風信号）", "≥63 km/h"],
            ["9号（烈風または暴風・風力増強信号）", "風力が引き続き増強中で10号到達が見込まれる"],
            ["10号（ハリケーン信号）", "≥118 km/h"],
          ] },
          { type: "p", text: "シグナル8号以上が発令されると：バス・ミニバスは即座に運行を停止し道路から姿を消します（タクシー・自家用車・トラック・バンは通常通り運行）。全体的な走行速度が低下します。空港は新規便を停止します（すでに上空にいる便は現在の区間を安全に完了し、ゲートに駐機中の機体はその場に留まります）。コンテナ港の船舶運航も同様に一時停止します。画面が暗くなり、雨や雷の演出が加わります。" },
          { type: "p", text: "台風とは独立した暴風雨警報もあります（黄色 ≥30mm/時、赤色 ≥50mm、黒色 ≥70mm）。また季節に応じて天候が変化します（夏は高温で驟雨が多く、冬は涼しく晴天が多く、季節の変わり目は穏やかです）。" },
        ],
      },
      {
        id: "population",
        title: "7. 人口、幸福度、失業率",
        blocks: [
          { type: "p", text: "幸福度は、電力カバー率、消防・警察カバー率、公園カバー率、樹木・景観、道路予算、各種政策、法治、健康指数、ランドマークによる幸福度ボーナスを合算し、そこから税率過多、汚染、失業、疫病、都市の「炎上」的な負の話題によるマイナス分を差し引いて算出されます。" },
          { type: "p", text: "失業率 = 1 − 総雇用キャパシティ ÷ 労働力人口（労働力人口はおおよそ総人口の6割）。雇用は商業建築、サイエンスパーク、一般工業建築から提供されます。高学歴労働者については、商業またはサイエンスパークの雇用を見つけられているかを基準に「高学歴失業率」が別途計算されます。" },
          { type: "p", text: "犯罪率は主に警察のカバー率で決まります：カバーされているエリアは基礎犯罪率が低く、カバーされていないエリアは明らかに高くなり、失業率によってさらに増幅されます。寺院や教会などの「地域支援」建築は犯罪率をわずかに下げます。" },
        ],
      },
      {
        id: "landmarks",
        title: "8. 特殊建築の解禁条件一覧",
        blocks: [
          { type: "p", text: SITE_TEXT["ja"].manual.intro },
          { type: "table", head: SITE_TEXT["ja"].manual.tableHeaders, rows: SITE_MANUAL_ROWS["ja"] },
          { type: "h3", text: SITE_TEXT["ja"].manual.notesTitle },
          { type: "ul", items: SITE_MANUAL_NOTES["ja"] },
          { type: "link", href: "user-manual.md", text: SITE_TEXT["ja"].manual.sourceLink },
        ],
      },
      {
        id: "transport",
        title: "9. 交通、バス会社、空港、コンテナ港",
        blocks: [
          { type: "p", text: "道路は1マス$10、橋は1マス$75で、維持費は道路部門の予算スライダーに応じて変動します。交通負荷は住宅・商業・工業の密度と建物規模に応じて発生し、道路網に沿って広がります。渋滞は幸福度と商業・住宅需要を押し下げます。" },
          { type: "p", text: "ミニバス・タクシー・自家用車・トラックは引き続き純粋な背景の視覚的交通で、プレイヤーが経路を指定する必要はありません。一方バスは、プレイヤー自身が経営する独立した会社に変わりました——詳細は以下参照。この背景交通は台風シグナル8号以上では即座に運行停止となります。" },
          { type: "h3", text: "バス会社：独立経営モード" },
          { type: "p", text: "人口3,000で「運輸経営」モードが解禁されます。左上の「建設ガイド CITY GUIDE」ヘッダーをクリックすると、都市建設とバス会社経営を切り替えられます——同じマップ、同じ時計のまま、ツールとUIがバス会社専用の6つの独立したドラッグ可能なウィンドウ（路線・車両・需要・車庫・財務・会社）に完全に切り替わり、それぞれ上部ツールバーのアイコンから開閉できます。" },
          { type: "p", text: "バス会社は独自の資金（設立時に創業資金$6,000を獲得）を持ち、市の予算とは完全に分離されています。市の税収・借入・部門予算はバス会社に一切影響せず、バス会社が赤字でも市の財政を圧迫することはありません。3ヶ月連続赤字になると全路線が自動的に運休し、車両や路線を調整するまで再開しません。" },
          { type: "p", text: "バスは車庫で1台ずつ購入し（2車種、$210～$280）、各車庫の収容台数は12台までです。走行を重ねると定期整備が必要になり、車齢と状態が乗車実績と故障リスクに影響します。運行中のバスをクリックすると、実際のカメラが車両を追跡する専用の追跡ウィンドウが開き、位置・乗客数・収支を確認できます。バス停をクリックするとその停留所の待機乗客数が表示されます。" },
          { type: "p", text: "路線をうまく運営する（密なカバー範囲、高い乗車率）と、周辺地域に4つの実際の効果をもたらします：渋滞緩和、商業地区の地価上昇、工業地区の労働需要増加、そして富裕層（UH）を除く H 級以下の住民の幸福度上昇です——最富裕層（UH）はバスを利用しません。" },
          { type: "p", text: "空港（12×12、「ローズガーデン計画」で解禁）とコンテナ港（4×4、人口15,000で解禁）は引き続きビジュアルシミュレーションです：航空機は固定の校正済み飛行経路に沿って着陸し、ゲートまでタキシングし、再び離陸します。同時に稼働するのはおおよそ3〜4機です。船舶も同様に、校正済みの沿岸経路に沿って入港・係留し、貨物を交換し、汽笛を鳴らして出港します。空港・コンテナ港・バス会社の3つはいずれもシグナル8号以上では運航を停止します。" },
        ],
      },
      {
        id: "ai-news",
        title: "10. AIニュースとシミュレーテッドニュース",
        blocks: [
          { type: "p", text: "香城フォーラムとニュースティッカーは、常に実際の都市データから記事の元となる情報を自動生成します——地区の選定（プレイヤーが命名した地区を優先）、トピック（天気／交通／経済／教育／医療／環境／治安／地域社会から、現在最も切実な都市状況に応じて自動選択）、ランドマーク、キャラクターの類型、そして具体的な数値（交通渋滞率、失業率など）です。この「記事のもと」はAIのオン・オフに関わらず同一です。" },
          { type: "p", text: "AIニュースはオプション機能です：有効にすると、AIの役割はこの実データを自然な文章の見出し／記事／市民コメントに書き起こすことのみで、事実を創作したり結果を決定したりすることはありません——あくまで「文章として整える」役割です。AIを無効にしていても、毎月同じ実データに基づいたニュースが内蔵テンプレートから生成され続けます。違いはAIによる文章の彩りがあるかどうかだけです。設定画面でご自身のOllama Cloud APIキーを一度貼り付ければ有効化でき、キーがGitHubやインストーラーに含まれることはありません。" },
        ],
      },
      {
        id: "save",
        title: "11. セーブシステム",
        blocks: [
          { type: "p", text: "ゲームはローカルのSQLiteデータベースにセーブされ、クラウドは不要です。手動セーブ（Ctrl+Sまたはメニュー）に加えて、以下のタイミングで自動セーブされます：ゲーム内カレンダーが新年を迎えたとき（12月→1月）、立法会の投票・決議の結果が出たとき、地区標識を設置・改名したとき、フォーラムにニュースイベントが発生したとき、税率や部門予算を調整したとき。そのため、ほとんどの場合手動セーブを意識する必要はありません。" },
        ],
      },
      {
        id: "districts",
        title: "12. バイリンガル標識と地区の命名",
        blocks: [
          { type: "p", text: "地区標識は1つ$250、都市全体で最大16個まで設置でき、それぞれ周囲の広い範囲（半径約36マス）をカバーします。標識にはバイリンガルの名前（中国語名は最大30文字、英語名は最大48文字）を付けられます。設置後は、その範囲内のニュースやフォーラム投稿があなたが付けた地区名を使用するようになり、単に「北東／南東／北西／南西」とだけ表示されることはなくなります。都市自体にもバイリンガルの名前とネームプレートの色を設定できます。" },
        ],
      },
      {
        id: "ui",
        title: "13. トップバーの見方",
        blocks: [
          { type: "p", text: "トップバーは左から順に、おおよそ以下を表示します：バイリンガルの都市ネームプレート、日付と時刻、予算と月間収支、人口、幸福度の星評価、教育／サイエンス産業の比率、住宅・商業・工業の需要バー、現在最も切実な都市速報（アクティブな警告がある場合は⚠アイコン表示）、天候チップ（気温・湿度・シグナルバッジ、クリックで天候凡例を表示）、税率、予算／立法会／株式市場へのクイックアクセスボタン、そしてミニマップです。" },
        ],
      },
    ],
  },
};

// Gameplay screenshots placed inside the guide. `at` is the block index the figure is inserted at
// ("end" appends); captions are per language so every language keeps the same block count.
const SITE_GUIDE_FIGURES = {
  zoning: [{ at: 1, src: "assets/gameplay/minimap.webp", caption: {
    "zh-HK": "分區 overlay 同小地圖：住宅、商業、工業分區喺地圖上一目了然，劃地時揀好密度就交畀城市自己發展。",
    "zh-TW": "分區 overlay 與小地圖：住宅、商業、工業分區在地圖上一目了然，劃地時選好密度就交給城市自己發展。",
    "en": "Zone overlay and minimap: residential, commercial and industrial zones at a glance — pick a density, then let the city grow into it.",
    "ja": "区画オーバーレイとミニマップ：住宅・商業・工業の区画が一目でわかる。密度を選んだら、あとは街の成長に任せよう。" } }],
  growth: [
    { at: 1, src: "assets/gameplay/hillside.webp", caption: {
      "zh-HK": "山邊嘅低密度住宅：只會起 1×1 村屋、別墅同宗祠，永遠唔會變成大樓。",
      "zh-TW": "山邊的低密度住宅：只會蓋 1×1 的透天厝、別墅與宗祠，永遠不會變成大樓。",
      "en": "Low-density housing on the hillside: only 1×1 village houses, villas and ancestral halls ever appear here.",
      "ja": "山あいの低密度住宅：1×1 の村屋・別荘・祠堂だけが建ち、高層化することはない。" } },
    { at: "end", src: "assets/gameplay/newWaterfront.webp", caption: {
      "zh-HK": "海濱住宅區慢慢升級：地價、景觀同服務覆蓋到位，建築等級就會一級級升上去。",
      "zh-TW": "海濱住宅區慢慢升級：地價、景觀與服務覆蓋到位，建築等級就會一級級提升。",
      "en": "A waterfront district levelling up: once land value, views and services are in place, buildings climb the grades one step at a time.",
      "ja": "海辺の住宅区が少しずつ成長：地価・眺望・公共サービスが揃うと、建物のグレードが段階的に上がる。" } },
  ],
  economy: [{ at: 1, src: "assets/gameplay/containerPort.webp", caption: {
    "zh-HK": "貨櫃碼頭同工業區夜晚照常運作：工業同商業稅係城市收入嘅骨幹。",
    "zh-TW": "貨櫃碼頭與工業區夜間照常運作：工業與商業稅是城市收入的骨幹。",
    "en": "The container port and industrial zones keep working through the night — industrial and commercial tax are the backbone of city income.",
    "ja": "夜も稼働するコンテナ港と工業区：工業税と商業税が都市収入の柱になる。" } }],
  council: [{ at: 1, src: "assets/gameplay/legislativeCouncil.webp", caption: {
    "zh-HK": "立法會會議：議員有自己嘅立場同派系，法案通過與否會直接改變城市規則。",
    "zh-TW": "立法會會議：議員有自己的立場與派系，法案通過與否會直接改變城市規則。",
    "en": "A Legislative Council session: councillors have their own stances and factions, and whether a bill passes changes the city's rules.",
    "ja": "立法会の審議：議員にはそれぞれ立場と派閥があり、法案の可否が都市のルールを直接変える。" } }],
  environment: [{ at: 1, src: "assets/gameplay/sparklingWaterfront.webp", caption: {
    "zh-HK": "黃昏嘅海面：臨海、公園同景觀會推高地價；工業同交通就會帶嚟污染。",
    "zh-TW": "黃昏的海面：臨海、公園與景觀會推高地價；工業與交通則會帶來污染。",
    "en": "The harbour at dusk: waterfront, parks and views push land value up, while industry and traffic bring pollution.",
    "ja": "夕暮れの海：水辺・公園・眺望は地価を押し上げ、工業と交通は汚染をもたらす。" } }],
  weather: [
    { at: 1, src: "assets/gameplay/rainyNight.webp", caption: {
      "zh-HK": "落雨嘅晚上：天氣系統會影響交通、建築同市民心情。",
      "zh-TW": "下雨的晚上：天氣系統會影響交通、建築與市民心情。",
      "en": "A rainy night: the weather system affects traffic, buildings and how citizens feel.",
      "ja": "雨の夜：天候システムは交通・建物・市民の気分に影響する。" } },
    { at: "end", src: "assets/gameplay/cloudy.webp", caption: {
      "zh-HK": "雲層飄過城市：颱風季前後，留意天文台嘅風球信號。",
      "zh-TW": "雲層飄過城市：颱風季前後，留意天文台的風球信號。",
      "en": "Clouds drifting over the city: around typhoon season, keep an eye on the Observatory's signals.",
      "ja": "街の上を流れる雲：台風シーズンには天文台のシグナルに注意。" } },
  ],
  population: [{ at: 1, src: "assets/gameplay/citySence.webp", caption: {
    "zh-HK": "一座有香港氣息嘅城市：人口、快樂指數同失業率互相牽動，決定城市會唔會繼續增長。",
    "zh-TW": "一座有香港氣息的城市：人口、快樂指數與失業率互相牽動，決定城市會不會繼續成長。",
    "en": "A city with a Hong Kong feel: population, happiness and unemployment pull on each other and decide whether the city keeps growing.",
    "ja": "香港らしい街並み：人口・幸福度・失業率が互いに影響し、都市が成長し続けるかを決める。" } }],
  landmarks: [
    { at: 1, src: "assets/gameplay/buddhaAtNight.webp", caption: {
      "zh-HK": "夜訪大佛：人口達 12,000 就可以起，係最早解鎖嘅大型地標之一。",
      "zh-TW": "夜訪大佛：人口達 12,000 即可興建，是最早解鎖的大型地標之一。",
      "en": "The Big Buddha at night: unlocked at 12,000 population, one of the earliest large landmarks.",
      "ja": "夜の大仏：人口 12,000 で解禁される、最も早い大型ランドマークのひとつ。" } },
    { at: "end", src: "assets/gameplay/sportAndAttraction.webp", caption: {
      "zh-HK": "凌晨嘅海洋公園同大球場：兩者都要立法會決議或人口門檻先可以起。",
      "zh-TW": "凌晨的海洋公園與大球場：兩者都需要立法會決議或人口門檻才能興建。",
      "en": "Ocean Park and the stadium after midnight: both need a council resolution or a population threshold before they can be built.",
      "ja": "深夜の海洋公園とスタジアム：どちらも立法会の決議か人口条件を満たさないと建てられない。" } },
  ],
  transport: [
    { at: 1, src: "assets/gameplay/busTycoon.webp", caption: {
      "zh-HK": "經營自己嘅香城巴士公司：起車廠、開路線、買巴士，睇住班次同收入。",
      "zh-TW": "經營自己的香城巴士公司：蓋車廠、開路線、買巴士，看著班次與收入。",
      "en": "Running your own Heung Shing bus company: build a depot, open routes, buy buses and watch the timetable and takings.",
      "ja": "自分の香城バス会社を経営：車庫を建て、路線を開き、バスを買って、ダイヤと収入を見守る。" } },
    { at: "end", src: "assets/gameplay/airport.webp", caption: {
      "zh-HK": "玫瑰園國際機場：城市最大型嘅建設，需要立法會決議同穩定財政先可以動工。",
      "zh-TW": "玫瑰園國際機場：城市最大型的建設，需要立法會決議與穩定財政才能動工。",
      "en": "Rose Garden International Airport: the city's largest project, needing a council resolution and healthy finances before work can start.",
      "ja": "ローズガーデン国際空港：都市最大の建設事業で、立法会の決議と健全な財政が着工の条件。" } },
  ],
  "ai-news": [
    { at: 1, src: "assets/gameplay/news.webp", caption: {
      "zh-HK": "新聞頻道：城市大事會即時變成新聞報道，接駁 AI 後文字會更貼近當下城市狀況。",
      "zh-TW": "新聞頻道：城市大事會即時變成新聞報導，接上 AI 後文字會更貼近當下城市狀況。",
      "en": "The news channel: city events become news reports on the spot; with AI connected, the writing tracks the city's current state more closely.",
      "ja": "ニュースチャンネル：都市の出来事がその場でニュースになる。AI を接続すると、文章が今の都市の状況により沿ったものになる。" } },
    { at: "end", src: "assets/gameplay/heungShingForum.webp", caption: {
      "zh-HK": "香城討論區：市民留言、解鎖通知同議會消息都會喺度出現。",
      "zh-TW": "香城討論區：市民留言、解鎖通知與議會消息都會在這裡出現。",
      "en": "The Heung Shing Forum: citizen posts, unlock notices and council news all surface here.",
      "ja": "香城フォーラム：市民の投稿、解禁通知、議会のニュースがここに集まる。" } },
  ],
  districts: [{ at: 1, src: "assets/gameplay/nightSkyline.webp", caption: {
    "zh-HK": "夜晚嘅香城天際線：地圖上嘅雙語路牌標示每個分區嘅名字，可以隨時改名。",
    "zh-TW": "夜晚的香城天際線：地圖上的雙語路牌標示每個分區的名字，可以隨時改名。",
    "en": "The Heung Shing skyline at night: bilingual signs on the map mark every district's name, and you can rename them at any time.",
    "ja": "夜の香城スカイライン：地図上のバイリンガル標識が各地区の名前を示し、いつでも改名できる。" } }],
  ui: [{ at: 1, src: "assets/gameplay/nightSence.webp", caption: {
    "zh-HK": "頂欄一眼睇晒日期、時間、天氣、資金同人口；左邊係建設指引，右下係城市指標。",
    "zh-TW": "頂欄一眼看完日期、時間、天氣、資金與人口；左邊是建設指引，右下是城市指標。",
    "en": "The top bar shows date, time, weather, funds and population at a glance; the build guide sits on the left and city indicators bottom right.",
    "ja": "上部バーで日付・時刻・天気・資金・人口が一目でわかる。左は建設ガイド、右下は都市の指標。" } }],
};

for (const [language, guide] of Object.entries(SITE_GUIDE)) {
  for (const section of guide.sections) {
    const figures = SITE_GUIDE_FIGURES[section.id] || [];
    // Insert from the end first so earlier indices stay valid.
    for (const figure of [...figures].reverse()) {
      const block = { type: "figure", src: figure.src, caption: figure.caption[language] };
      if (figure.at === "end") section.blocks.push(block); else section.blocks.splice(figure.at, 0, block);
    }
  }
}

// ── Engine: lookup, rendering, language switching ───────────────────────────
let siteCurrentLanguage = SITE_DEFAULT_LANGUAGE;

function siteT(path) {
  const parts = path.split(".");
  let node = SITE_TEXT[siteCurrentLanguage];
  for (const part of parts) {
    if (node == null) return path;
    node = node[part];
  }
  return node == null ? path : node;
}

function setSiteLanguage(lang) {
  if (!SITE_LANGUAGES.includes(lang)) return;
  siteCurrentLanguage = lang;
  try {
    window.localStorage.setItem(SITE_LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore - localStorage may be unavailable
  }
  applySiteLanguage();
}

function applyStaticText() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = siteT(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    const [attr, key] = el.dataset.i18nAttr.split(":");
    el.setAttribute(attr, siteT(key));
  });
}

const SITE_GALLERY_SOURCES = [
  "assets/gameplay/campaignChapterMap.webp",
  "assets/gameplay/campaignPrologue.webp",
  "assets/gameplay/campaignChapterIntro.webp",
  "assets/gameplay/campaignObjectives.webp",
  "assets/gameplay/campaignEvent.webp",
  "assets/gameplay/publicHousingEstate.webp",
  "assets/gameplay/flyover.webp",
  "assets/gameplay/suspensionBridgeDusk.webp",
  "assets/gameplay/suspensionBridgeNight.webp",
  "assets/gameplay/citySence.webp",
  "assets/gameplay/sportAndAttraction.webp",
  "assets/gameplay/newWaterfront.webp",
  "assets/gameplay/hillside.webp",
  "assets/gameplay/sparklingWaterfront.webp",
  "assets/gameplay/waterfront.webp",
  "assets/gameplay/airport.webp",
  "assets/gameplay/containerPort.webp",
  "assets/gameplay/busTycoon.webp",
  "assets/gameplay/elevatedStationDay.webp",
  "assets/gameplay/elevatedStationNight.webp",
  "assets/gameplay/nightSence2.webp",
  "assets/gameplay/nightSkyline.webp",
  "assets/gameplay/buddhaAtNight.webp",
  "assets/gameplay/nightSence.webp",
  "assets/gameplay/rainyNight.webp",
  "assets/gameplay/cloudy.webp",
  "assets/gameplay/legislativeCouncil.webp",
  "assets/gameplay/heungShingForum.webp",
  "assets/gameplay/news.webp",
  "assets/gameplay/minimap.webp",
  "assets/gameplay/dragonBoatRace.webp",
  "assets/gameplay/bunHillRace.webp",
  "assets/gameplay/nightBazaar.webp",
  "assets/gameplay/midAutumnFireDragon.webp",
  "assets/gameplay/newCityDistricts.webp",
];

function getLocalizedGalleryItems() {
  const items = SITE_GALLERY[siteCurrentLanguage] || SITE_GALLERY[SITE_DEFAULT_LANGUAGE];
  return items.map((item, index) => ({ ...item, src: SITE_GALLERY_SOURCES[index] }));
}

function renderGalleryItems() {
  const grid = document.querySelector("[data-render='gallery']");
  if (!grid) return;
  grid.innerHTML = "";
  const items = getLocalizedGalleryItems();
  items.forEach((item, index) => {
    const figure = document.createElement("figure");
    figure.className = "gallery-item";

    const zoomButton = document.createElement("button");
    zoomButton.type = "button";
    zoomButton.className = "gallery-zoom";
    zoomButton.dataset.galleryOpen = "";
    zoomButton.dataset.gallerySrc = item.src;
    zoomButton.dataset.galleryTitle = item.title;
    zoomButton.dataset.galleryCaption = item.caption;
    zoomButton.dataset.galleryAlt = item.alt;
    zoomButton.setAttribute("aria-label", `${siteT("gallery.openImage")}：${item.title}`);

    const img = document.createElement("img");
    img.src = item.src;
    img.alt = item.alt;
    img.loading = "lazy";
    img.decoding = "async";

    const zoomHint = document.createElement("span");
    zoomHint.className = "gallery-zoom-hint";
    zoomHint.setAttribute("aria-hidden", "true");
    zoomHint.textContent = `＋ ${siteT("gallery.openImage")}`;

    const caption = document.createElement("figcaption");
    const number = document.createElement("span");
    number.className = "gallery-number";
    number.textContent = `${String(index + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
    const title = document.createElement("h3");
    title.textContent = item.title;
    const description = document.createElement("p");
    description.textContent = item.caption;

    zoomButton.append(img, zoomHint);
    caption.append(number, title, description);
    figure.append(zoomButton, caption);
    grid.appendChild(figure);
  });
}

function renderDownloadCards() {
  const cards = document.querySelectorAll("[data-render='download-card']");
  if (!cards.length) return;
  const localized = SITE_TEXT[siteCurrentLanguage].downloads.cards;
  cards.forEach((card, index) => {
    const info = localized[index];
    if (!info) return;
    card.querySelector("[data-field='platform']").textContent = info.platform;
    card.querySelector("[data-field='title']").textContent = info.title;
    card.querySelector("[data-field='desc']").textContent = info.desc;
    card.querySelector("[data-field='btn']").textContent = info.btn;
  });
}

function renderRequirements() {
  const tbody = document.querySelector("[data-render='requirements-table']");
  const notes = document.querySelector("[data-render='requirements-notes']");
  if (!tbody && !notes) return;
  const text = SITE_TEXT[siteCurrentLanguage]?.requirements || SITE_TEXT[SITE_DEFAULT_LANGUAGE].requirements;
  if (tbody) {
    const thead = tbody.closest("table")?.querySelector("thead tr");
    if (thead) {
      thead.innerHTML = "";
      text.headers.forEach((label) => {
        const th = document.createElement("th");
        th.textContent = label;
        thead.appendChild(th);
      });
    }
    tbody.innerHTML = "";
    text.rows.forEach((row) => {
      const tr = document.createElement("tr");
      row.forEach((cell) => {
        const td = document.createElement("td");
        td.textContent = cell;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }
  if (notes) {
    notes.innerHTML = "";
    text.notes.forEach((note) => {
      const li = document.createElement("li");
      li.textContent = note;
      notes.appendChild(li);
    });
  }
}

function renderFeatureList() {
  const container = document.querySelector("[data-render='feature-list']");
  if (!container) return;
  const items = SITE_FEATURE_LIST[siteCurrentLanguage] || SITE_FEATURE_LIST[SITE_DEFAULT_LANGUAGE];
  container.innerHTML = "";
  items.forEach((text) => {
    const span = document.createElement("span");
    span.textContent = text;
    container.appendChild(span);
  });
}

function renderChangelog() {
  const list = document.querySelector("[data-render='changelog']");
  if (!list) return;
  const releases = buildLocalizedChangelog(siteCurrentLanguage);
  list.innerHTML = "";
  releases.forEach((release, index) => {
    const article = document.createElement("article");
    article.className = index === 0 ? "release-card current-release" : "release-card";

    const meta = document.createElement("div");
    meta.className = "release-meta";
    const span = document.createElement("span");
    span.textContent = release.version;
    const time = document.createElement("time");
    time.setAttribute("datetime", release.date);
    time.textContent = release.dateLabel;
    meta.append(span, time);

    const h3 = document.createElement("h3");
    h3.textContent = release.title;

    const ul = document.createElement("ul");
    release.items.forEach((itemHtml) => {
      const li = document.createElement("li");
      li.innerHTML = itemHtml;
      ul.appendChild(li);
    });

    article.append(meta, h3, ul);
    list.appendChild(article);
  });
}

function renderLanguageSwitcher() {
  document.querySelectorAll("[data-language-switcher]").forEach((container) => {
    container.innerHTML = "";
    SITE_LANGUAGES.forEach((lang) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lang-btn" + (lang === siteCurrentLanguage ? " active" : "");
      button.textContent = SITE_LANGUAGE_LABELS[lang];
      button.setAttribute("aria-pressed", String(lang === siteCurrentLanguage));
      button.addEventListener("click", () => setSiteLanguage(lang));
      container.appendChild(button);
    });
  });
}

function applyMetaTags() {
  const text = SITE_TEXT[siteCurrentLanguage];
  const pageKey = document.body?.dataset.page;
  const sitePage = ["changelog", "gallery"].includes(pageKey) ? text[`${pageKey}Page`] : null;
  const pageText = ["copyright", "feedback", "news", "ads", "member"].includes(pageKey) ? text[pageKey]
    : sitePage ? { metaTitle: `${sitePage.title} | ${text.hero.title}`, intro: sitePage.intro } : null;
  const meta = pageText
    ? { title: pageText.metaTitle, description: pageText.intro, ogDescription: pageText.intro }
    : text.meta;
  document.title = meta.title;
  document.documentElement.lang = siteCurrentLanguage === "zh-HK" ? "zh-Hant-HK"
    : siteCurrentLanguage === "zh-TW" ? "zh-Hant-TW"
    : siteCurrentLanguage;
  const descTag = document.querySelector('meta[name="description"]');
  if (descTag) descTag.setAttribute("content", meta.description);
  const ogTitleTag = document.querySelector('meta[property="og:title"]');
  if (ogTitleTag) ogTitleTag.setAttribute("content", meta.title);
  const ogDescTag = document.querySelector('meta[property="og:description"]');
  if (ogDescTag) ogDescTag.setAttribute("content", meta.ogDescription);
}

function renderGuidePage() {
  const bodyEl = document.querySelector("[data-render='guide-body']");
  if (!bodyEl) return;
  const guide = SITE_GUIDE[siteCurrentLanguage] || SITE_GUIDE[SITE_DEFAULT_LANGUAGE];
  document.title = guide.metaTitle;
  const descTag = document.querySelector('meta[name="description"]');
  if (descTag) descTag.setAttribute("content", guide.metaDescription);

  const titleEl = document.querySelector("[data-render='guide-title']");
  if (titleEl) titleEl.textContent = guide.pageTitle;

  const introEl = document.querySelector("[data-render='guide-intro']");
  if (introEl) {
    introEl.innerHTML = "";
    introEl.appendChild(document.createTextNode(guide.pageIntro + " "));
    const link = document.createElement("a");
    link.href = "#landmarks";
    link.textContent = guide.pageIntroManualLink;
    introEl.appendChild(link);
    introEl.appendChild(document.createTextNode(guide.pageIntroSuffix));
  }

  const tocEl = document.querySelector("[data-render='guide-toc']");
  if (tocEl) tocEl.innerHTML = "";
  bodyEl.innerHTML = "";

  guide.sections.forEach((section) => {
    if (tocEl) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `#${section.id}`;
      a.textContent = section.title;
      li.appendChild(a);
      tocEl.appendChild(li);
    }
    if (!bodyEl) return;
    const sectionEl = document.createElement("section");
    sectionEl.id = section.id;
    sectionEl.className = "guide-section";
    const h2 = document.createElement("h2");
    h2.textContent = section.title;
    sectionEl.appendChild(h2);
    section.blocks.forEach((block) => {
      if (block.type === "p") {
        const p = document.createElement("p");
        p.textContent = block.text;
        sectionEl.appendChild(p);
      } else if (block.type === "h3") {
        const h3 = document.createElement("h3");
        h3.textContent = block.text;
        sectionEl.appendChild(h3);
      } else if (block.type === "ul") {
        const ul = document.createElement("ul");
        block.items.forEach((item) => {
          const li = document.createElement("li");
          if (item && typeof item === "object") {
            if (item.label) {
              const strong = document.createElement("strong");
              strong.textContent = `${item.label}：`;
              li.appendChild(strong);
            }
            li.appendChild(document.createTextNode(item.text));
          } else {
            li.textContent = item;
          }
          ul.appendChild(li);
        });
        sectionEl.appendChild(ul);
      } else if (block.type === "figure") {
        const figure = document.createElement("figure");
        figure.className = "guide-figure";
        const img = document.createElement("img");
        img.src = block.src;
        img.alt = block.caption;
        img.loading = "lazy";
        img.decoding = "async";
        img.width = 1600;
        img.height = 900;
        const caption = document.createElement("figcaption");
        caption.textContent = block.caption;
        figure.append(img, caption);
        sectionEl.appendChild(figure);
      } else if (block.type === "link") {
        const p = document.createElement("p");
        p.className = "guide-link";
        const a = document.createElement("a");
        a.href = block.href;
        a.textContent = block.text;
        p.appendChild(a);
        sectionEl.appendChild(p);
      } else if (block.type === "table") {
        const wrap = document.createElement("div");
        wrap.className = "manual-table-wrap";
        const table = document.createElement("table");
        table.className = "manual-table";
        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");
        block.head.forEach((label) => {
          const th = document.createElement("th");
          th.textContent = label;
          headRow.appendChild(th);
        });
        thead.appendChild(headRow);
        const tbody = document.createElement("tbody");
        block.rows.forEach((row) => {
          const tr = document.createElement("tr");
          row.forEach((cell) => {
            const td = document.createElement("td");
            td.textContent = cell;
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        wrap.appendChild(table);
        sectionEl.appendChild(wrap);
      }
    });
    bodyEl.appendChild(sectionEl);
  });

  const tocLabel = document.querySelector("[data-render='guide-toc-label']");
  if (tocLabel) tocLabel.textContent = guide.toc;
}

function applySiteLanguage() {
  applyMetaTags();
  applyStaticText();
  renderGalleryItems();
  renderDownloadCards();
  renderRequirements();
  renderFeatureList();
  renderChangelog();
  renderGuidePage();
  renderLanguageSwitcher();
  document.dispatchEvent(new CustomEvent("sitelanguagechange", { detail: { language: siteCurrentLanguage } }));
}

document.addEventListener("DOMContentLoaded", () => {
  siteCurrentLanguage = detectSiteLanguage();
  applySiteLanguage();
});

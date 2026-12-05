// ── 台灣中文 (zhTW) ──────────────────────────────────────────────────────────────
//
// Norton 2026-12-05: Chinese is two languages, 香港中文 (zhHant: written Cantonese and Hong Kong usage,
// the original) and 台灣中文 (zhTW: Taiwan Mandarin). Everything is given in Taiwan Chinese; general
// words take Taiwan usage (巴士→公車, 的士→計程車, 軟件→軟體, 撳→點), Hong Kong proper names stay
// (港鐵/地鐵, 輕鐵, 電車, 天星小輪, 九巴, 城巴, 公屋, 屋邨, place names), as the official site's zh-TW.
//
// zhTW has no dictionary of its own. A Hong Kong string becomes Taiwan Chinese here:
//  1. its translation (ZH_TW_TEXT, from zh-tw-text.js: every fixed string of the game - the
//     interface, 《玩轉18區》, the stories, the medals, the fortunes - by its Hong Kong text);
//  2. else, for text put together as the game runs (news with a city's name in it, a forum post),
//     the phrase conversion below: Cantonese grammar and Hong Kong words to Taiwan Mandarin.
// test/zh-tw.test.js keeps every fixed Cantonese string translated and the conversion clean.

const ZH_TW_TEXT = new Map();

// zh-tw-text.js (and any module with its own) adds translations: { 'Hong Kong text': 'Taiwan text' }.
function registerTaiwanChinese(entries) {
  Object.entries(entries || {}).forEach(([hk, tw]) => { if (typeof tw === 'string') ZH_TW_TEXT.set(hk, tw); });
  zhTwMemo.clear();
}

// Longest first. An entry mapping a phrase to itself protects it (關係 is not 關是).
const ZH_TW_PHRASES = [
  // kept as they are
  ['天橋底下', '天橋底下'], ['關係', '關係'], ['係數', '係數'], ['聯係', '聯繫'], ['企業', '企業'], ['企劃', '企劃'],
  ['仲裁', '仲裁'], ['仲介', '仲介'], ['食物', '食物'], ['食品', '食品'], ['食材', '食材'], ['飲食', '飲食'], ['糧食', '糧食'],
  ['點擊', '點擊'], ['地點', '地點'], ['重點', '重點'], ['特點', '特點'], ['終點', '終點'], ['起點', '起點'], ['景點', '景點'],
  ['旁邊', '旁邊'], ['海邊', '海邊'], ['身邊', '身邊'], ['邊境', '邊境'], ['邊界', '邊界'], ['周邊', '周邊'], ['兩邊', '兩邊'],
  ['返回', '返回'], ['往返', '往返'], ['九巴', '九巴'], ['城巴', '城巴'], ['新巴', '新巴'], ['小巴', '小巴'], ['咩拿', '咩拿'], ['攞你命3000', '攞你命3000'],
  ['同樣', '同樣'], ['同時', '同時'], ['相同', '相同'], ['同意', '同意'], ['同學', '同學'], ['共同', '共同'], ['合同', '合約'],
  // Cantonese grammar → Mandarin
  ['唔該晒', '非常感謝'], ['唔該', '謝謝'], ['唔使', '不用'], ['唔係', '不是'], ['唔好', '不要'], ['唔會', '不會'],
  ['唔可以', '不可以'], ['唔得', '不行'], ['唔夠', '不夠'], ['唔到', '不到'], ['唔知', '不知道'], ['唔同', '不同'],
  ['唔再', '不再'], ['唔能夠', '不能夠'], ['唔', '不'],
  ['係咪', '是不是'], ['係唔係', '是不是'], ['就係', '就是'], ['都係', '都是'], ['仲係', '還是'], ['即係', '也就是'],
  ['係', '是'],
  ['喺度', '在這裡'], ['喺', '在'],
  ['嘅', '的'], ['咗', '了'], ['嘞', '了'], ['㗎', '的'], ['喎', '喔'], ['吖', '啊'], ['囉', '囉'],
  ['佢哋', '他們'], ['我哋', '我們'], ['你哋', '你們'], ['佢', '他'],
  ['呢度', '這裡'], ['嗰度', '那裡'], ['邊度', '哪裡'], ['呢個', '這個'], ['嗰個', '那個'], ['邊個', '誰'],
  ['呢啲', '這些'], ['嗰啲', '那些'], ['呢種', '這種'], ['嗰種', '那種'], ['呢條', '這條'], ['嗰條', '那條'],
  ['呢間', '這間'], ['嗰間', '那間'], ['呢次', '這次'], ['嗰次', '那次'], ['呢位', '這位'], ['嗰位', '那位'],
  ['呢架', '這輛'], ['嗰架', '那輛'], ['呢隻', '這隻'], ['嗰隻', '那隻'], ['呢張', '這張'], ['呢件', '這件'],
  ['呢段', '這段'], ['呢區', '這區'], ['呢年', '今年'], ['呢排', '最近'], ['呢一', '這一'], ['嗰陣', '那時'], ['嗰', '那'],
  ['多啲', '多一點'], ['少啲', '少一點'], ['快啲', '快一點'], ['慢啲', '慢一點'], ['高啲', '高一點'], ['低啲', '低一點'],
  ['好啲', '好一點'], ['平啲', '便宜一點'], ['貴啲', '貴一點'], ['大啲', '大一點'], ['細啲', '小一點'], ['近啲', '近一點'],
  ['遠啲', '遠一點'], ['早啲', '早一點'], ['遲啲', '晚一點'], ['一啲', '一些'], ['有啲', '有些'], ['啲', '些'],
  ['咁樣', '這樣'], ['咁多', '這麼多'], ['咁少', '這麼少'], ['咁大', '這麼大'], ['咁', '這麼'], ['噉樣', '這樣'], ['噉', '這樣'],
  ['點樣', '怎樣'], ['點解', '為什麼'], ['點算', '怎麼辦'], ['點知', '怎知'],
  ['乜嘢', '什麼'], ['咩嘢', '什麼'], ['咩', '什麼'], ['乜', '什麼'],
  ['做嘢', '做事'], ['食嘢', '吃東西'], ['買嘢', '買東西'], ['嘢食', '食物'], ['嘢', '東西'],
  ['睇吓', '看看'], ['睇返', '再看'], ['睇', '看'], ['搵', '找'], ['揾', '找'], ['撳', '點'], ['揀', '選'], ['攞', '拿'],
  ['畀', '給'], ['俾', '給'], ['諗', '想'], ['嗌', '叫'], ['靚', '漂亮'], ['冇', '沒有'], ['有冇', '有沒有'],
  ['返嚟', '回來'], ['返去', '回去'], ['返工', '上班'], ['放工', '下班'], ['返屋企', '回家'], ['屋企', '家'], ['嚟', '來'],
  ['而家', '現在'], ['宜家', '現在'], ['琴日', '昨天'], ['尋日', '昨天'], ['聽日', '明天'], ['今日', '今天'],
  ['幾多', '多少'], ['幾時', '什麼時候'], ['仲有', '還有'], ['仲未', '還沒'], ['仲要', '還要'], ['仲可以', '還可以'],
  ['即刻', '立刻'], ['即時', '即時'], ['用晒', '用完'], ['賣晒', '賣完'], ['冇晒', '都沒了'], ['全部晒', '全部'], ['晒', '完'], ['同埋', '和'],
  ['食飯', '吃飯'], ['飲嘢', '喝東西'], ['企喺', '站在'], ['細路', '小孩'], ['使錢', '花錢'],
  // Hong Kong words → Taiwan words
  ['巴士', '公車'], ['的士', '計程車'], ['單車', '腳踏車'], ['泊車', '停車'], ['行人路', '人行道'], ['交通燈', '紅綠燈'],
  ['旅遊巴', '遊覽車'], ['交通意外', '交通事故'], ['升降機', '電梯'], ['急症室', '急診室'], ['差館', '警察局'],
  ['軟件', '軟體'], ['硬件', '硬體'], ['網絡', '網路'], ['屏幕', '螢幕'], ['熒幕', '螢幕'], ['鼠標', '滑鼠'],
  ['用戶', '使用者'], ['默認', '預設'], ['菜單', '選單'], ['視頻', '影片'], ['質素', '品質'], ['信息', '訊息'],
  ['數據庫', '資料庫'], ['打印', '列印'], ['搜索', '搜尋'], ['人工智能', '人工智慧'], ['智能', '智慧'], ['電郵', '電子郵件'],
  ['網上', '線上'], ['上載', '上傳'], ['解像度', '解析度'], ['地盤', '工地'], ['寫字樓', '辦公大樓'], ['樓宇', '建築'],
  ['薪金', '薪資'], ['打工仔', '上班族'], ['街市', '市場'], ['雪糕', '冰淇淋'], ['士多', '雜貨店'], ['保安', '保全'],
  ['入息', '收入'], ['按揭', '房貸'], ['銀紙', '鈔票'], ['水喉', '水龍頭'],
  // Hong Kong character forms → Taiwan forms
  ['綫', '線'], ['裏', '裡'], ['着', '著'], ['衞', '衛'], ['峯', '峰'], ['衆', '眾'], ['温', '溫'], ['麪', '麵'],
  ['羣', '群'], ['啓', '啟'], ['鈎', '鉤'], ['粧', '妝'], ['銹', '鏽'], ['污', '汙'],
].sort((a, b) => b[0].length - a[0].length);

// '呢' turns 這 only before a measure word (as a sentence particle it is Mandarin too: 怎麼辦呢).
const ZH_TW_THIS = /呢(?=[個度啲條間次種位班架隻張件輪年日區段邊樣句份部篇首批套項])/g;
const ZH_TW_PHRASE_PATTERN = new RegExp(ZH_TW_PHRASES.map(([hk]) => hk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const ZH_TW_PHRASE_MAP = new Map(ZH_TW_PHRASES);

function convertHongKongToTaiwanPhrases(text) {
  return String(text).replace(ZH_TW_PHRASE_PATTERN, (hk) => ZH_TW_PHRASE_MAP.get(hk) ?? hk).replace(ZH_TW_THIS, '這');
}

const zhTwMemo = new Map();

// Hong Kong Chinese → Taiwan Chinese: its translation, else its phrase conversion (remembered; the
// game asks for the same strings every frame).
function toTaiwanChinese(text) {
  const s = String(text ?? '');
  if (!s || !/[㐀-鿿]/.test(s)) return s;
  const exact = ZH_TW_TEXT.get(s);
  if (exact !== undefined) return exact;
  let converted = zhTwMemo.get(s);
  if (converted !== undefined) return converted;
  converted = convertHongKongToTaiwanPhrases(s);
  if (zhTwMemo.size > 5000) zhTwMemo.clear();
  zhTwMemo.set(s, converted);
  return converted;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ZH_TW_TEXT, ZH_TW_PHRASES, registerTaiwanChinese, convertHongKongToTaiwanPhrases, toTaiwanChinese };
}

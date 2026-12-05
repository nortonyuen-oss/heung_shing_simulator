const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

// 台灣中文 (zh-tw.js, zh-tw-text.js; Norton 2026-12-05): every fixed Hong Kong Chinese string with
// Cantonese in it has its Taiwan translation; whatever is converted comes out without Cantonese.
const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const zhTw = require('../zh-tw.js');
global.registerTaiwanChinese = zhTw.registerTaiwanChinese;
new Function('registerTaiwanChinese', read('zh-tw-text.js'))(zhTw.registerTaiwanChinese);
const { toTaiwanChinese, ZH_TW_TEXT } = zhTw;

function loadI18n(language = 'zh-HK', saved = null, { languages, desktop } = {}) {
  const context = vm.createContext({
    localStorage: { getItem: () => saved, setItem() {} },
    document: { addEventListener() {}, querySelectorAll: () => [], documentElement: {}, title: '', dispatchEvent() {} },
    navigator: { language, languages: languages || [language] }, window: {}, console, CustomEvent: class {},
    toTaiwanChinese, ...(desktop ? { heungShingDesktop: { systemLanguages: desktop } } : {}),
  });
  vm.runInContext(`${read('i18n.js')}\n;globalThis.__api = { I18N, LANGUAGES, t, setLanguage, getCurrentLanguage, isChineseLanguage, pickLocalizedText, zhTextFor, getLanguageLocale, languageForLocale };`, context);
  return context.__api || context.globalThis?.__api;
}

// Allowed in Taiwan text: names (a band, a product, a district)
const NAMES = /咩拿|攞你命3000|香港仔/g;
const CANTONESE = /[嘅咗唔喺嗰啲冇佢哋咁嚟睇噉嘢搵乜咩㗎喎嘞撳畀俾揀攞嗌諗冚晒]/;
// Cantonese in characters Mandarin also uses (先可以 for 才能, 起 for 蓋, 同 for 和, 喇, 闊 ...): a fixed
// string with any of these needs its translation too.
const CANTONESE_GRAMMAR = /喇|啱|㩒|瞓|嬲|噃|啩|攰|先可以|先會|先有|先算|先至|先得|先開|先解鎖|起(?=[樓屋站路橋碼廠電廟園好])|(?<![不相共等如認贊協合陪連])同(?![意時樣學等事伴步類期業盟胞鄉志齡情行一級心])|闊|襯|幾(?=[好大耐])|未有|未夠|未能夠|架(?=[車巴飛輕電列])|隻船|個(?=[城市舞台站])/;

// Every fixed Hong Kong string: the dictionary, the data files' {zhHant, en, ja} builders, the fortunes.
function fixedStrings() {
  const { I18N } = loadI18n();
  const strings = new Set(Object.values(I18N.zhHant).map(String));
  const builders = /\b(?:T|L|text|airportT|walledCityT)\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`)\s*,/g;
  for (const file of fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && !['i18n.js', 'zh-tw.js', 'zh-tw-text.js'].includes(f))) {
    for (const m of read(file).matchAll(builders)) {
      const raw = m[1] ?? m[2] ?? m[3];
      let text = raw;
      try { text = m[3] !== undefined ? raw : JSON.parse(`"${raw.replace(/"/g, '\\"').replace(/\\'/g, "'")}"`); } catch { /* as written */ }
      if (/[一-鿿]/.test(text)) strings.add(text);
    }
  }
  const fortunes = new Function(`${read('annual-fortunes-data.js')}; return ANNUAL_FORTUNE_DATABASE;`)();
  for (const f of fortunes.fortunes) {
    for (const s of [f.governmentInterpretation?.textZh, f.templeKeeperInterpretation?.textZh, ...(f.forumResponses || []).map((r) => r.textZh)]) if (s) strings.add(s);
  }
  return [...strings];
}

test('台灣中文 is a language: chosen for a Taiwan system, kept when saved, Hong Kong Chinese for Hong Kong', () => {
  assert.equal(loadI18n('zh-TW').getCurrentLanguage(), 'zhTW');
  assert.equal(loadI18n('zh-Hant-TW').getCurrentLanguage(), 'zhTW');
  assert.equal(loadI18n('zh-HK').getCurrentLanguage(), 'zhHant');
  assert.equal(loadI18n('zh-MO').getCurrentLanguage(), 'zhHant');
  assert.equal(loadI18n('zh-TW', 'zhHant').getCurrentLanguage(), 'zhHant', 'a saved choice wins');
  const api = loadI18n('zh-TW');
  assert.deepEqual(Object.keys(api.LANGUAGES), ['en', 'zhHant', 'zhTW', 'ja']);
  assert.equal(api.LANGUAGES.zhHant, '香港中文');
  assert.equal(api.LANGUAGES.zhTW, '台灣中文');
  assert.equal(api.isChineseLanguage('zhTW'), true);
  assert.equal(api.isChineseLanguage('ja'), false);
  assert.equal(api.getLanguageLocale('zhTW'), 'zh-Hant-TW');
});

test('the first language follows the browser, or on the desktop the computer (its Chinese by region or time zone)', () => {
  const { languageForLocale } = loadI18n();
  assert.equal(languageForLocale('zh-TW'), 'zhTW');
  assert.equal(languageForLocale('zh-Hant-TW'), 'zhTW');
  assert.equal(languageForLocale('zh_TW'), 'zhTW');
  assert.equal(languageForLocale('zh-HK'), 'zhHant');
  assert.equal(languageForLocale('zh-Hant-HK'), 'zhHant');
  assert.equal(languageForLocale('zh-MO'), 'zhHant');
  assert.equal(languageForLocale('yue-Hant-TW'), 'zhHant', 'Cantonese is Hong Kong Chinese whatever the region');
  assert.equal(languageForLocale('yue-Hant-HK'), 'zhHant');
  assert.equal(languageForLocale('zh-Hant', 'Asia/Taipei'), 'zhTW', 'Traditional Chinese with no region, by the clock');
  assert.equal(languageForLocale('zh-Hant', 'Asia/Hong_Kong'), 'zhHant');
  assert.equal(languageForLocale('zh-Hant', 'Europe/London'), 'zhHant');
  assert.equal(languageForLocale('zh-CN'), 'zhTW', 'Simplified Chinese: Mandarin');
  assert.equal(languageForLocale('zh-Hans-SG'), 'zhTW');
  assert.equal(languageForLocale('zh', 'Asia/Hong_Kong'), 'zhHant');
  assert.equal(languageForLocale('ja-JP'), 'ja');
  assert.equal(languageForLocale('en-GB'), 'en');
  assert.equal(languageForLocale('fr-FR'), null, 'not one of ours: the next preference');
  // the browser's list, the first the game speaks
  assert.equal(loadI18n('fr-FR', null, { languages: ['fr-FR', 'zh-TW', 'en'] }).getCurrentLanguage(), 'zhTW');
  assert.equal(loadI18n('de-DE', null, { languages: ['de-DE'] }).getCurrentLanguage(), 'en');
  // the desktop: the computer's languages before Chromium's (which has one Traditional Chinese, zh-TW)
  assert.equal(loadI18n('zh-TW', null, { desktop: ['zh-Hant-HK', 'en-US'] }).getCurrentLanguage(), 'zhHant');
  assert.equal(loadI18n('en-US', null, { desktop: ['ja-JP'] }).getCurrentLanguage(), 'ja');
  assert.equal(loadI18n('zh-TW', 'en', { desktop: ['zh-Hant-HK'] }).getCurrentLanguage(), 'en', 'the player\'s own choice wins');
});

test('t() in 台灣中文 gives each Hong Kong string in Taiwan Chinese, with its {placeholders} filled', () => {
  const api = loadI18n('zh-TW');
  const { I18N } = api;
  // a key with Cantonese: its translation
  const key = Object.keys(I18N.zhHant).find((k) => I18N.zhHant[k] === '撳一個輕鐵站。');
  assert.equal(api.t(key), '點一個輕鐵站。');
  const named = Object.keys(I18N.zhHant).find((k) => I18N.zhHant[k] === '由「{name}」開出：撳下一個輕鐵站。');
  assert.equal(api.t(named, { name: '大興（北）' }), '從「大興（北）」出發：點下一個輕鐵站。');
  // the same key in 香港中文 is untouched
  api.setLanguage('zhHant');
  assert.equal(api.t(key), '撳一個輕鐵站。');
  // the data files' texts
  api.setLanguage('zhTW');
  assert.equal(api.pickLocalizedText({ zhHant: '睇賽道', en: 'See the course', ja: 'コース' }), '看賽道');
  assert.equal(api.pickLocalizedText({ zhHant: '睇賽道', zhTW: '看看賽道', en: 'See the course' }), '看看賽道', 'its own zhTW first');
});

test('every fixed string with Cantonese in it has its Taiwan translation', () => {
  const missing = fixedStrings().filter((s) => (CANTONESE.test(s.replace(NAMES, '')) || CANTONESE_GRAMMAR.test(s)) && !ZH_TW_TEXT.has(s));
  assert.deepEqual(missing.slice(0, 20), [], `${missing.length} untranslated - add them to zh-tw-text.js`);
});

test('Taiwan Chinese has no Cantonese left, keeps every placeholder, and every translation is still used', () => {
  const sources = new Set(fixedStrings());
  const holders = (s) => (s.match(/\$?\{\w+\}|\n|<[^>]+>/g) || []).sort().join('|');
  const problems = [];
  for (const [hk, tw] of ZH_TW_TEXT) {
    if (CANTONESE.test(tw.replace(NAMES, ''))) problems.push(`Cantonese: ${tw}`);
    if (holders(hk) !== holders(tw)) problems.push(`placeholders: ${hk} => ${tw}`);
    if (!sources.has(hk)) problems.push(`no longer in the game: ${hk}`);
  }
  // the phrase conversion of every other fixed string
  for (const s of sources) {
    const tw = toTaiwanChinese(s);
    if (CANTONESE.test(tw.replace(NAMES, ''))) problems.push(`converted with Cantonese left: ${s} => ${tw}`);
  }
  assert.deepEqual(problems.slice(0, 20), [], `${problems.length} problems`);
});

test('the phrase conversion: Cantonese grammar and Hong Kong words to Taiwan Mandarin, names kept', () => {
  assert.equal(toTaiwanChinese('點解巴士咁遲？而家冇的士'), '為什麼公車這麼遲？現在沒有計程車');
  assert.equal(toTaiwanChinese('撳呢度睇荃灣綫'), '點這裡看荃灣線');
  assert.equal(toTaiwanChinese('佢哋嘅關係'), '他們的關係', '關係 is not 關是');
  assert.equal(toTaiwanChinese('怎麼辦呢？'), '怎麼辦呢？', '呢 as a particle stays');
  assert.equal(toTaiwanChinese('九巴同城巴'), '九巴同城巴', 'operators keep their names');
  assert.equal(toTaiwanChinese('Signal 8'), 'Signal 8');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

test('city-state preserves current forum WebP paths and migrates legacy PNG paths', () => {
  const source = fs.readFileSync(path.join(ROOT, 'city-state.js'), 'utf8');
  const start = source.indexOf('function normalizeForumImagePath');
  const end = source.indexOf('\nfunction normalizeCityFinanceState', start);
  assert.ok(start >= 0 && end > start, 'forum image sanitizer must be defined in city-state.js');

  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end), context);
  assert.equal(
    vm.runInContext("normalizeForumImagePath('UI/news/rainstorm.webp')", context),
    'UI/news/rainstorm.webp',
  );
  assert.equal(
    vm.runInContext("normalizeForumImagePath('UI/News/rainstorm.png')", context),
    'UI/news/rainstorm.webp',
  );
  assert.equal(vm.runInContext("normalizeForumImagePath('../rainstorm.webp')", context), '');
  assert.match(source, /image: normalizeForumImagePath\(post\?\.image\)/);
});

test('resolution result news uses packaged WebP assets at generation and display boundaries', () => {
  const councilNews = fs.readFileSync(path.join(ROOT, 'council-news.js'), 'utf8');
  const newspaper = fs.readFileSync(path.join(ROOT, 'newspaper.js'), 'utf8');
  assert.doesNotMatch(councilNews, /['"`]UI\/News\/[a-zA-Z0-9_.-]+\.png['"`]/);
  assert.match(councilNews, /['"`]UI\/news\/footballStarVisit\.webp['"`]/);
  // resolveForumImageSrc validates with normalizeForumImagePath, then maps the
  // logical path to what this platform actually serves (hashed names in the browser).
  assert.match(newspaper, /const imagePath = resolveForumImageSrc\(article\.image\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'city-state.js'), 'utf8'),
    /function resolveForumImageSrc\(value\) \{\s+const path = normalizeForumImagePath\(value\);/);
  assert.doesNotMatch(newspaper, /\.src = post\.image;/);
  assert.match(newspaper, /forumImage\.src = imagePath/);
});

test('forum rows use real thumbnails while saved story paths keep their full-size illustration', () => {
  const source = fs.readFileSync(path.join(ROOT, 'city-state.js'), 'utf8');
  const start = source.indexOf('function normalizeForumImagePath');
  const end = source.indexOf('\nfunction normalizeCityFinanceState', start);
  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end), context);
  assert.equal(vm.runInContext("resolveForumImageThumbnailSrc('UI/news/loversGallery.webp')", context), 'UI/news/thumbs/loversGallery.webp');
  assert.equal(vm.runInContext("normalizeForumImagePath('UI/news/loversGallery.webp')", context), 'UI/news/loversGallery.webp');
  assert.equal(vm.runInContext("resolveForumImageThumbnailSrc('../bad.webp')", context), '');
  context.HEUNG_SHING_CONFIG = { platform: 'web' };
  context.resolveBundledAssetPath = (logical) => logical === 'UI/news/thumbs/loversGallery.webp' ? 'assets/gallery-thumb.webp' : logical;
  assert.equal(vm.runInContext("resolveForumImageThumbnailSrc('UI/news/loversGallery.webp')", context), 'assets/gallery-thumb.webp');
  assert.equal(vm.runInContext("resolveForumImageSrc('UI/news/loversGallery.webp')", context), 'UI/news/loversGallery.webp');
  assert.match(fs.readFileSync(path.join(ROOT, 'newspaper.js'), 'utf8'), /thumbnail\.src = resolveForumImageThumbnailSrc\(post\.image\)/);
});

test('startup does not request the removed legacy building tile set', () => {
  const main = require('./main-source').mainSource;
  const catalog = fs.readFileSync(path.join(ROOT, 'model-catalog.js'), 'utf8');
  assert.doesNotMatch(main, /Models\/PNG\/buildingTiles_/);
  assert.doesNotMatch(main, /BUILDING_KEYS\.forEach/);
  assert.doesNotMatch(catalog, /const BUILDING_KEYS/);
  assert.doesNotMatch(catalog, /HOUSE_MODEL_SETS_LEGACY/);
  assert.doesNotMatch(catalog, /commercialBuilding3-02\.png/);
});

// Norton 2026-12-09: 外星人既香城討論區貼圖在web版不能顯示 - the first UFO sighting's picture had no
// small copy, and the forum list asks for the small copy (a 404 in the browser).
test('every forum picture the game posts has a small copy, and a missing one falls back to the full picture', () => {
  const tracked = new Set(require('node:child_process').execSync('git ls-files', { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }).split('\n'));
  const sources = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && tracked.has(f));
  const pictures = new Map();
  for (const file of sources) {
    for (const match of fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/['"`](UI\/news\/(?!thumbs\/)[A-Za-z0-9_-]+\.webp)['"`]/g)) {
      if (!pictures.has(match[1])) pictures.set(match[1], file);
    }
  }
  assert.ok(pictures.size > 40, `found ${pictures.size}`);
  // (the prologue's letter is a backdrop, not a forum post)
  const missing = [...pictures].filter(([p]) => p !== 'UI/news/phase0.webp')
    .filter(([p]) => !tracked.has(p.replace('UI/news/', 'UI/news/thumbs/')))
    .map(([p, file]) => `${p} (${file})`);
  assert.deepEqual(missing, []);
  assert.match(fs.readFileSync(path.join(ROOT, 'newspaper.js'), 'utf8'),
    /thumbnail\.addEventListener\('error', \(\) => \{\s+const full = resolveForumImageSrc\(post\.image\);/);
});

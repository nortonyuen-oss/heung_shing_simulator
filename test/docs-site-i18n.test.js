const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');

function loadSiteI18n() {
  const context = vm.createContext({
    window: { localStorage: { getItem() { return null; }, setItem() {} } },
    navigator: { languages: ['zh-HK'], language: 'zh-HK' },
    document: { addEventListener() {}, querySelectorAll: () => [] },
    console,
  });
  vm.runInContext(fs.readFileSync(path.join(DOCS, 'i18n.js'), 'utf8'), context, { filename: 'i18n.js' });
  return context;
}

function resolvePath(obj, key) {
  return key.split('.').reduce((node, part) => (node == null ? node : node[part]), obj);
}

test('every data-i18n key used in the public site resolves to a real string in all languages', () => {
  const context = loadSiteI18n();
  const SITE_TEXT = vm.runInContext('SITE_TEXT', context);
  const SITE_LANGUAGES = vm.runInContext('SITE_LANGUAGES', context);

  const usedKeys = new Set();
  ['index.html', 'changelog.html', 'gallery.html', 'encyclopedia.html', 'guide.html', 'tutorial.html', 'copyright.html', 'feedback.html', 'news.html', 'ads.html', 'moderate.html', 'member.html'].forEach((file) => {
    const html = fs.readFileSync(path.join(DOCS, file), 'utf8');
    const regex = /data-i18n="([^"]+)"/g;
    let match;
    while ((match = regex.exec(html))) usedKeys.add(match[1]);
  });
  // the shell (site-shell.js) and the page parts (site-pages.js) build their text from keys too
  ['site-shell.js', 'site-pages.js'].forEach((file) => {
    const source = fs.readFileSync(path.join(DOCS, file), 'utf8');
    const regex = /['"`]((?:shell|nav|footer|hero|home|changelogPage|galleryPage|gallery)\.[\w.]+)['"`]/g;
    let match;
    while ((match = regex.exec(source))) if (!match[1].endsWith('.html')) usedKeys.add(match[1]); // not page links
  });
  assert.ok(usedKeys.size > 0, 'expected to find at least one data-i18n attribute');

  const broken = [];
  usedKeys.forEach((key) => {
    SITE_LANGUAGES.forEach((lang) => {
      const value = resolvePath(SITE_TEXT[lang], key);
      if (value === undefined || typeof value === 'object') broken.push(`${lang}: ${key}`);
    });
  });
  assert.deepEqual(broken, [], `unresolved data-i18n keys:\n${broken.join('\n')}`);
});

test('gallery, manual table/notes, feature list and download cards stay the same length across languages', () => {
  const context = loadSiteI18n();
  const SITE_LANGUAGES = vm.runInContext('SITE_LANGUAGES', context);
  const sourcesLength = vm.runInContext('SITE_GALLERY_SOURCES.length', context);
  const downloadCardsInPage = (require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'docs', 'index.html'), 'utf8')
    .match(/data-render="download-card"/g) || []).length;
  assert.equal(downloadCardsInPage, 5);

  SITE_LANGUAGES.forEach((lang) => {
    const galleryLength = vm.runInContext(`SITE_GALLERY['${lang}'].length`, context);
    const manualRowsLength = vm.runInContext(`SITE_MANUAL_ROWS['${lang}'].length`, context);
    const manualNotesLength = vm.runInContext(`SITE_MANUAL_NOTES['${lang}'].length`, context);
    const featureListLength = vm.runInContext(`SITE_FEATURE_LIST['${lang}'].length`, context);
    const downloadCardsLength = vm.runInContext(`SITE_TEXT['${lang}'].downloads.cards.length`, context);

    assert.equal(galleryLength, sourcesLength, `${lang}: gallery caption count must match SITE_GALLERY_SOURCES`);
    assert.equal(manualRowsLength, vm.runInContext("SITE_MANUAL_ROWS['zh-HK'].length", context), `${lang}: manual table row count`);
    assert.equal(manualNotesLength, vm.runInContext("SITE_MANUAL_NOTES['zh-HK'].length", context), `${lang}: manual notes count`);
    assert.equal(featureListLength, vm.runInContext("SITE_FEATURE_LIST['zh-HK'].length", context), `${lang}: feature list count`);
    // one text per card on the page (Mac x2, Windows x2, Android since 2026-11-21)
    assert.equal(downloadCardsLength, downloadCardsInPage, `${lang}: download cards count`);
    const requirements = vm.runInContext(`SITE_TEXT['${lang}'].requirements`, context);
    assert.equal(requirements.headers.length, 3, `${lang}: requirements table has three columns`);
    assert.equal(requirements.rows.length, vm.runInContext("SITE_TEXT['zh-HK'].requirements.rows.length", context), `${lang}: requirements row count`);
    requirements.rows.forEach((row, i) => assert.equal(row.length, 3, `${lang}: requirements row ${i + 1} has three cells`));
    assert.equal(requirements.notes.length, vm.runInContext("SITE_TEXT['zh-HK'].requirements.notes.length", context), `${lang}: requirements notes count`);
  });
});

test('every gallery story has a localized title, description and accessible image text', () => {
  const context = loadSiteI18n();
  const SITE_LANGUAGES = Array.from(vm.runInContext('SITE_LANGUAGES', context));

  SITE_LANGUAGES.forEach((lang) => {
    const items = vm.runInContext(`SITE_GALLERY['${lang}']`, context);
    items.forEach((item, index) => {
      assert.ok(String(item.title || '').trim(), `${lang}: gallery item ${index + 1} needs a title`);
      assert.ok(String(item.caption || '').trim(), `${lang}: gallery item ${index + 1} needs a description`);
      assert.ok(String(item.alt || '').trim(), `${lang}: gallery item ${index + 1} needs alt text`);
    });
  });
});

test('landing page exposes free download, sharing credit and an interactive screenshot dialog', () => {
  const html = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
  const siteJs = fs.readFileSync(path.join(DOCS, 'site.js'), 'utf8');

  assert.match(html, /href="#downloads"[^>]+data-i18n="hero\.downloadBtn"/);
  assert.match(html, /data-i18n="sharing\.creditText"/);
  assert.match(html, /<dialog[^>]+data-gallery-dialog/);
  assert.match(html, /data-gallery-dialog-image/);
  assert.match(siteJs, /setupGalleryLightbox\(\)/);
  assert.match(siteJs, /\[data-gallery-open\]/);
  assert.match(siteJs, /dialog\.showModal\(\)/);
});

test('every changelog release has a translation for zh-TW, en and ja', () => {
  const context = loadSiteI18n();
  const baseVersions = Array.from(vm.runInContext("SITE_CHANGELOG['zh-HK'].map((entry) => entry.version)", context));
  ['zh-TW', 'en', 'ja'].forEach((lang) => {
    const translatedVersions = Array.from(
      vm.runInContext(`Object.keys(SITE_CHANGELOG_TRANSLATIONS['${lang}'])`, context),
    );
    const missing = baseVersions.filter((version) => !translatedVersions.includes(version));
    assert.deepEqual(missing, [], `${lang} is missing changelog translations for: ${missing.join(', ')}`);
  });
});

test('current changelog and hero match the package release in every language', () => {
  const context = loadSiteI18n();
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const current = vm.runInContext("SITE_CHANGELOG['zh-HK'][0]", context);
  assert.equal(current.version, `v${pkg.version}`);
  assert.equal(`【${current.title}】`, pkg.releaseThemes['zh-HK']);
  for (const lang of ['zh-HK', 'zh-TW', 'en', 'ja']) {
    const hero = vm.runInContext(`SITE_TEXT['${lang}'].hero.versionBadge`, context);
    assert.equal(hero, `v${pkg.version} — ${pkg.releaseThemes[lang]}`);
    if (lang !== 'zh-HK') {
      const entry = vm.runInContext(`SITE_CHANGELOG_TRANSLATIONS['${lang}']['v${pkg.version}']`, context);
      assert.equal(`【${entry.title}】`, pkg.releaseThemes[lang]);
    }
  }
});

// 新手教學 (guide-tutorial.js) and 進階遊玩手冊 (guide-manual.js): one book per site language
function loadBook(file, name) {
  // (after i18n.js, as the pages load them: the manual reads the unlock table from it)
  const context = loadSiteI18n();
  vm.runInContext(`${fs.readFileSync(path.join(DOCS, file), 'utf8')}\nthis.book = ${name};`, context);
  return JSON.parse(JSON.stringify(context.book)); // out of the vm realm
}

for (const [file, name, label] of [['guide-tutorial.js', 'SITE_TUTORIAL', 'tutorial'], ['guide-manual.js', 'SITE_MANUAL', 'manual']]) {
  test(`the ${label} has the same sections and blocks in every language, every text filled in`, () => {
    const books = loadBook(file, name);
    const context = loadSiteI18n();
    const SITE_LANGUAGES = Array.from(vm.runInContext('SITE_LANGUAGES', context));
    assert.deepEqual(Object.keys(books).sort(), [...SITE_LANGUAGES].sort());
    const shape = (book) => book.sections.map((section) => `${section.id}:${section.blocks.map((b) => b.type).join(',')}`);
    const base = shape(books['zh-HK']);
    const empty = [];
    SITE_LANGUAGES.forEach((lang) => {
      assert.deepEqual(shape(books[lang]), base, `${lang}: ${label} sections and blocks must match 香港中文`);
      const walk = (value, at) => {
        if (typeof value === 'string') { if (!value.trim()) empty.push(`${lang} ${at}`); return; }
        if (value === undefined || value === null) { empty.push(`${lang} ${at}`); return; }
        if (typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, `${at}.${k}`));
      };
      walk(books[lang], label);
      // the manual's parts list every section once
      if (books[lang].parts) {
        const ids = books[lang].parts.flatMap((part) => part.ids);
        assert.deepEqual([...ids].sort(), books[lang].sections.map((s) => s.id).sort(), `${lang}: every section in one part`);
      }
    });
    assert.deepEqual(empty, []);
  });

  test(`every picture the ${label} shows is on disk, each language's screenshots its own`, () => {
    const books = loadBook(file, name);
    const missing = [];
    Object.entries(books).forEach(([lang, book]) => book.sections.forEach((section) => section.blocks.forEach((block) => {
      if (block.type !== 'figure') return;
      const src = block.shot ? `assets/guide/${lang}/${block.shot}.webp` : block.src;
      if (!fs.existsSync(path.join(DOCS, src))) missing.push(`${lang} ${section.id}: ${src}`);
    })));
    assert.deepEqual(missing, []);
  });
}

test('the old guide links still land: the manual keeps the old section ids', () => {
  const manual = loadBook('guide-manual.js', 'SITE_MANUAL')['zh-HK'];
  const ids = manual.sections.map((section) => section.id);
  ['zoning', 'growth', 'economy', 'council', 'environment', 'weather', 'population', 'landmarks', 'transport', 'ai-news', 'save', 'districts']
    .forEach((id) => assert.ok(ids.includes(id), `guide.html#${id}`));
  for (const file of ['tutorial.html', 'guide.html']) {
    const html = fs.readFileSync(path.join(DOCS, file), 'utf8');
    assert.ok(html.indexOf('i18n.js') < html.indexOf('guides.js'), `${file}: guides.js after i18n.js`);
    assert.ok(html.indexOf(file === 'tutorial.html' ? 'guide-tutorial.js' : 'guide-manual.js') < html.indexOf('guides.js'), `${file}: its book before guides.js`);
  }
});

test('every gallery image source referenced by the site exists on disk', () => {
  const context = loadSiteI18n();
  const sources = vm.runInContext('SITE_GALLERY_SOURCES', context);
  sources.forEach((relativePath) => {
    const fullPath = path.join(DOCS, relativePath);
    assert.ok(fs.existsSync(fullPath), `missing gallery asset: ${relativePath}`);
  });
});

test('the 1999 site: every page has the shell, and every picture it shows is on disk', () => {
  const pages = ['index.html', 'changelog.html', 'gallery.html', 'encyclopedia.html', 'guide.html', 'tutorial.html', 'copyright.html', 'feedback.html', 'news.html', 'ads.html', 'moderate.html', 'member.html'];
  const missing = [];
  pages.forEach((file) => {
    const html = fs.readFileSync(path.join(DOCS, file), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="site-1999\.css\?v=[^"]+"/, `${file} loads the 1999 stylesheet`);
    assert.ok(html.indexOf('site-shell.js') > 0 && html.indexOf('site-shell.js') < html.indexOf('i18n.js'), `${file} builds the shell before i18n.js translates it`);
    assert.doesNotMatch(html, /class="site-header"/, `${file} has no old header`);
    assert.match(html, /<main id="top">/, `${file} has the main the shell wraps`);
    for (const [, src] of html.matchAll(/(?:src|poster|data-gallery-src)="(assets\/[^"]+)"/g)) {
      if (!fs.existsSync(path.join(DOCS, src))) missing.push(`${file}: ${src}`);
    }
  });
  assert.deepEqual(missing, []);
});

test('the release history has its own page, and the home page only the latest three', () => {
  const home = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
  const history = fs.readFileSync(path.join(DOCS, 'changelog.html'), 'utf8');
  assert.match(home, /data-render="latest-orders"/);
  assert.match(home, /href="changelog\.html"/);
  assert.doesNotMatch(home, /data-render="changelog"/);
  assert.match(history, /<body data-page="changelog">/);
  assert.match(history, /data-render="release-history"/);
  assert.match(fs.readFileSync(path.join(DOCS, 'site-pages.js'), 'utf8'), /buildLocalizedChangelog\(language\(\)\)\.slice\(0, 3\)/);
});

test('the chart has every campaign chapter, generated from the game', () => {
  const context = vm.createContext({});
  vm.runInContext(`${fs.readFileSync(path.join(DOCS, 'site-campaign.js'), 'utf8')}\nthis.chapters = SITE_CAMPAIGN_CHAPTERS;`, context);
  const { CAMPAIGN_CHAPTERS } = require('../campaign-chapters.js');
  const chapters = JSON.parse(JSON.stringify(context.chapters)); // out of the vm realm
  assert.deepEqual(chapters.map((chapter) => chapter.id), CAMPAIGN_CHAPTERS.map((chapter) => chapter.id));
  chapters.forEach((chapter, index) => {
    assert.deepEqual(chapter.district, { ...CAMPAIGN_CHAPTERS[index].district }, `${chapter.id} district`);
    assert.ok(chapter.x > 0 && chapter.x < 100 && chapter.y > 0 && chapter.y < 100, `${chapter.id} sits on the chart`);
    assert.ok(fs.existsSync(path.join(DOCS, chapter.board)), `${chapter.id} board art`);
  });
});

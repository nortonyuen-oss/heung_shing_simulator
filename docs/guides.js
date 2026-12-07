// 新手教學 (tutorial.html) and 進階遊玩手冊 (guide.html): both books are sections of typed blocks in
// guide-tutorial.js (SITE_TUTORIAL) and guide-manual.js (SITE_MANUAL), one copy per site language with the
// same section ids and block counts. Load after i18n.js: it draws the page on every sitelanguagechange.
//
// Blocks: { type: 'p' | 'h3' | 'tip' | 'note', text }, { type: 'ul' | 'steps', items }, { type: 'table', head, rows },
//         { type: 'figure', shot | src, caption }, { type: 'link', href, text }.
// Text may mark **bold** words. A 'steps' list is numbered like the red rings in the picture above it; a
// 'figure' with `shot` is that language's own screenshot, docs/assets/guide/<lang>/<shot>.webp.
(function () {
  const page = document.body?.dataset.page;
  const BOOKS = { tutorial: () => (typeof SITE_TUTORIAL !== 'undefined' ? SITE_TUTORIAL : null), guide: () => (typeof SITE_MANUAL !== 'undefined' ? SITE_MANUAL : null) };
  if (!BOOKS[page]) return;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) appendRich(node, text);
    return node;
  };
  // **bold** only; everything else stays text
  function appendRich(node, text) {
    String(text).split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (!part) return;
      if (part.startsWith('**') && part.endsWith('**')) node.appendChild(el('strong', null, null)).textContent = part.slice(2, -2);
      else node.appendChild(document.createTextNode(part));
    });
  }
  const shotSrc = (lang, shot) => `assets/guide/${lang}/${shot}.webp`;

  function figure(block, lang) {
    const src = block.shot ? shotSrc(lang, block.shot) : block.src;
    const fig = el('figure', block.shot ? 'guide-figure is-shot' : 'guide-figure');
    const link = document.createElement('a');
    link.href = src;
    link.target = '_blank';
    link.rel = 'noopener';
    const img = document.createElement('img');
    img.src = src;
    img.alt = block.caption || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = block.shot ? 1280 : 1600;
    img.height = block.shot ? (String(block.shot).startsWith('phone-') ? 592 : 720) : 900;
    link.appendChild(img);
    fig.appendChild(link);
    if (block.caption) fig.appendChild(el('figcaption', null, block.caption));
    return fig;
  }

  function renderBlock(block, lang) {
    switch (block.type) {
      case 'p': return el('p', null, block.text);
      case 'h3': return el('h3', null, block.text);
      case 'tip': return el('p', 'guide-tip', block.text);
      case 'note': return el('p', 'guide-note', block.text);
      case 'ul':
      case 'steps': {
        const list = el(block.type === 'steps' ? 'ol' : 'ul', block.type === 'steps' ? 'guide-steps' : null);
        if (block.start) list.start = block.start;
        block.items.forEach((item) => {
          const li = el('li');
          if (item && typeof item === 'object') {
            if (item.label) li.appendChild(el('strong', null, `${item.label}${/^[\x00-\x7f]*$/.test(item.label) ? ': ' : '：'}`));
            appendRich(li, item.text);
          } else appendRich(li, item);
          list.appendChild(li);
        });
        return list;
      }
      case 'figure': return figure(block, lang);
      case 'link': {
        const p = el('p', 'guide-link');
        const a = el('a', null, block.text);
        a.href = block.href;
        p.appendChild(a);
        return p;
      }
      case 'table': {
        const wrap = el('div', 'manual-table-wrap');
        const table = el('table', 'manual-table');
        const head = el('tr');
        block.head.forEach((h) => head.appendChild(el('th', null, h)));
        table.appendChild(el('thead')).appendChild(head);
        const body = table.appendChild(el('tbody'));
        block.rows.forEach((row) => {
          const tr = body.appendChild(el('tr'));
          row.forEach((cell) => tr.appendChild(el('td', null, cell)));
        });
        wrap.appendChild(table);
        return wrap;
      }
      default: return null;
    }
  }

  function render() {
    const books = BOOKS[page]();
    if (!books) return;
    const lang = typeof siteCurrentLanguage !== 'undefined' && books[siteCurrentLanguage] ? siteCurrentLanguage : 'zh-HK';
    const book = books[lang];
    document.title = book.metaTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', book.metaDescription);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', book.metaTitle);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', book.metaDescription);
    const title = document.querySelector('[data-render="guide-title"]');
    if (title) title.textContent = book.pageTitle;
    const intro = document.querySelector('[data-render="guide-intro"]');
    if (intro) {
      intro.innerHTML = '';
      appendRich(intro, book.pageIntro);
      if (book.introLink) {
        intro.appendChild(document.createTextNode(' '));
        const a = el('a', null, book.introLink.text);
        a.href = book.introLink.href;
        intro.appendChild(a);
      }
    }
    const tocLabel = document.querySelector('[data-render="guide-toc-label"]');
    if (tocLabel) tocLabel.textContent = book.toc;
    const toc = document.querySelector('[data-render="guide-toc"]');
    const body = document.querySelector('[data-render="guide-body"]');
    if (!toc || !body) return;
    toc.innerHTML = '';
    body.innerHTML = '';
    const parts = book.parts || [{ title: null, ids: book.sections.map((s) => s.id) }];
    const byId = new Map(book.sections.map((s) => [s.id, s]));
    parts.forEach((part) => {
      if (part.title) {
        toc.appendChild(el('li', 'guide-toc-part', part.title));
        body.appendChild(el('h2', 'guide-part-title', part.title));
      }
      part.ids.forEach((id) => {
        const section = byId.get(id);
        if (!section) return;
        const li = el('li');
        const a = el('a', null, section.title);
        a.href = `#${section.id}`;
        li.appendChild(a);
        toc.appendChild(li);
        const sectionEl = el('section', 'guide-section');
        sectionEl.id = section.id;
        sectionEl.appendChild(el('h2', null, section.title));
        section.blocks.forEach((block) => {
          const node = renderBlock(block, lang);
          if (node) sectionEl.appendChild(node);
        });
        body.appendChild(sectionEl);
      });
    });
    if (book.footerLink) {
      const p = el('p', 'guide-next');
      const a = el('a', 'hs-btn', book.footerLink.text);
      a.href = book.footerLink.href;
      p.appendChild(a);
      body.appendChild(p);
    }
    // a link to a section: land on it once the page is drawn
    if (location.hash && !render.landed) {
      render.landed = true;
      requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
    }
  }

  document.addEventListener('sitelanguagechange', render);
})();

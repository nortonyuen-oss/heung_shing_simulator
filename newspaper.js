// Tabloid-style "newspaper extra" popup for special milestone events (council built,
// stock exchange built, ...). Content is entirely rule/i18n-driven — no AI involved.

// Public-exam Chinese writing papers traditionally provide these given names
// when a candidate needs a fictional person, with surnames freely assignable.
const HKEAA_FORUM_GIVEN_NAMES = Object.freeze([
  '英秀', '一心', '幼羚', '家寶', '念慈', '思賢', '有容', '向華', '修端', '允行',
]);
const HKEAA_FORUM_SURNAMES = Object.freeze([
  '陳', '李', '黃', '張', '梁', '林', '劉', '何', '鄭', '周', '羅', '許',
]);
const forumAiCommentAttempts = new Set();
// Tracks which forum post (if any) is rendered in #newspaper-dialog right now, so a
// slower AI comment fetch that resolves after the dialog opened can still update it —
// otherwise the popup silently stays stuck showing zero AI comments.
let openForumPostId = '';
// If the AI backend is down or rate-limited, every pending post's request fails the
// same way — hydrateRecentForumAiComments() would otherwise fire one network request
// per pending post (up to 60) every time it runs, flooding the local server's
// connection pool and starving unrelated requests (images, audio) behind the queue.
// Forum comments share the same circuit breaker as the news ticker and council news
// (recordAiNewsSuccess/recordAiNewsFailure in ai-news-service.js, gated on
// isAiNewsEnabled()): 3 consecutive failures across any of these paths disables AI
// News entirely rather than each feature retrying independently.

// generateMonthlyForumPost() runs once per in-game month. Most months have no notable
// trigger (no typhoon, no fresh policy, no stat threshold crossed), so without a
// throttle the forum would still post generic filler chatter every month, which adds
// up to a lot of DOM churn/autosave writes over a long game. Only throttle the filler
// case — an actual notable event still posts the same month it happens.
const FORUM_FILLER_INTERVAL_MONTHS = 3;
const CAACAANTENG_AD_INTERVAL_MONTHS = 6;

// Website destinations belong to these built-in adverts, never to saved/player text.
function getForumAdWebsite(article) {
  if (article?.image === 'UI/news/caacaanteng.webp') return 'https://caacaanteng.com/';
  if (article?.image === 'UI/news/heungShingSimulatorAd.webp') return 'https://nortonyuen-oss.github.io/heung_shing_simulator/';
  return '';
}

function createForumAdLink(article, image = null) {
  const url = getForumAdWebsite(article);
  if (!url) return image;
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.title = t('forum.ad.openWebsite');
  if (image) {
    image.classList.add('is-link');
    link.appendChild(image);
  } else {
    link.textContent = url.replace(/^https:\/\//, '').replace(/\/$/, '');
  }
  return link;
}

function maybeAnnounceCaacaantengAd(monthIndex = getCityMonthIndex()) {
  if (!city || !Number.isSafeInteger(monthIndex) || monthIndex < 0) return null;
  const lastMonth = Number(city.lastCaacaantengAdMonthIndex);
  if (Number.isSafeInteger(lastMonth) && lastMonth >= 0
    && monthIndex - lastMonth < CAACAANTENG_AD_INTERVAL_MONTHS) return null;
  city.lastCaacaantengAdMonthIndex = monthIndex;
  return addForumPost({
    headline: t('forum.caacaanteng.headline'),
    image: 'UI/news/caacaanteng.webp',
    body: [t('forum.caacaanteng.body1'), t('forum.caacaanteng.body2')],
    source: 'local',
    social: {
      likes: 932, laughs: 328, angry: 3, commentCount: 5, shares: 168,
      comments: [1, 2, 3, 4, 5].map((index) => ({
        author: t(`forum.caacaanteng.author${index}`),
        text: t(`forum.caacaanteng.comment${index}`),
      })),
    },
  }, {
    id: `ad-caacaanteng-${monthIndex}`,
    category: '城中熱話',
    author: t('forum.caacaanteng.sponsor'),
  });
}

function getExamForumCitizenName(seed = '') {
  const source = String(seed);
  let hash = 2166136261;
  for (const character of source) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const value = hash >>> 0;
  return `${HKEAA_FORUM_SURNAMES[value % HKEAA_FORUM_SURNAMES.length]}${HKEAA_FORUM_GIVEN_NAMES[Math.floor(value / HKEAA_FORUM_SURNAMES.length) % HKEAA_FORUM_GIVEN_NAMES.length]}`;
}

function getForumCategoryLabel(category) {
  const keys = {
    '城市發展': 'forum.cityDevelopment',
    '城中熱話': 'forum.cityBuzz',
    '交通台': 'forum.transport',
    '吹水台': 'forum.chat',
  };
  return keys[category] ? t(keys[category]) : category;
}

function getForumAiLabel() {
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en';
  return newsIsChineseLanguage(language) ? 'AI 生成' : language === 'ja' ? 'AI生成' : 'AI generated';
}

function getForumOfficialBadgeLabel() {
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en';
  return newsIsChineseLanguage(language) ? forumDisplayText('官方回應') : language === 'ja' ? '公式回答' : 'Official reply';
}

// Either Chinese (i18n.js isChineseLanguage, spelled out: the tests load this file alone).
function newsIsChineseLanguage(language) {
  return language === 'zhHant' || language === 'zhTW';
}

// A post's text as shown: in 台灣中文 its Hong Kong Chinese is given in Taiwan Chinese (zh-tw.js) - the
// posts keep the language they were written in, an old save's too.
function forumDisplayText(text) {
  if (typeof zhTextFor !== 'function' || typeof getCurrentLanguage !== 'function') return text ?? '';
  return zhTextFor(getCurrentLanguage(), text ?? '');
}

function renderForumComments(container, comments) {
  if (!container) return;
  container.replaceChildren(...(comments || []).map((comment) => {
    const row = document.createElement('div');
    row.className = 'forum-comment';
    const author = document.createElement('strong');
    author.textContent = forumDisplayText(comment.author || '香城街坊');
    row.appendChild(author);
    if (comment.official) {
      const officialBadge = document.createElement('span');
      officialBadge.className = 'forum-official-badge';
      officialBadge.textContent = getForumOfficialBadgeLabel();
      row.appendChild(officialBadge);
    }
    if (comment.ai) {
      const badge = document.createElement('span');
      badge.className = 'forum-ai-badge';
      badge.textContent = getForumAiLabel();
      row.appendChild(badge);
    }
    row.appendChild(document.createTextNode(forumDisplayText(comment.text)));
    return row;
  }));
}

function refreshOpenForumViews(post) {
  if (!post) return;
  if (document.getElementById('forum-history-dialog')?.style.display === 'flex') {
    renderForumHistory(document.querySelector('#forum-history-nav .is-active[data-forum-filter]')?.dataset.forumFilter || 'all');
  }
  if (openForumPostId && openForumPostId === post.id && document.getElementById('newspaper-dialog')?.style.display === 'flex') {
    renderForumComments(document.getElementById('forum-comments'), post.social?.comments || []);
    const reactions = document.getElementById('forum-reactions');
    if (reactions) {
      const social = post.social || {};
      reactions.textContent = `👍 ${social.likes || 0}　😂 ${social.laughs || 0}　😡 ${social.angry || 0}　💬 ${social.commentCount || 0}　↗ ${social.shares || 0}　🤡 ${social.clowns || 0}`;
    }
  }
}

const NEWSPAPER_EVENT_DEFS = {
  council_built: {
    headlineKey: 'newspaper.council.headline',
    subheadKey: 'newspaper.council.subhead',
    bodyKeys: ['newspaper.council.body1', 'newspaper.council.body2'],
    quoteKey: 'newspaper.council.quote',
    portraitCaptionKey: 'newspaper.council.portraitCaption',
    portraitOfficialId: 'chief_executive',
  },
  stock_exchange_built: {
    headlineKey: 'newspaper.stockExchange.headline',
    subheadKey: 'newspaper.stockExchange.subhead',
    bodyKeys: ['newspaper.stockExchange.body1', 'newspaper.stockExchange.body2'],
    quoteKey: 'newspaper.stockExchange.quote',
    portraitCaptionKey: 'newspaper.stockExchange.portraitCaption',
    portraitOfficialId: 'treasury_head',
  },
};

function showNewspaperExtra(eventId, params = {}) {
  const def = NEWSPAPER_EVENT_DEFS[eventId];
  const dialog = document.getElementById('newspaper-dialog');
  if (!def || !dialog) return;
  openForumPostId = '';
  dialog.setAttribute('aria-label', t('newspaper.title'));
  const box = dialog.querySelector('.newspaper-box');
  box?.classList.remove('is-forum');
  const engagement = document.getElementById('forum-engagement');
  if (engagement) engagement.hidden = true;
  const forumImage = document.getElementById('forum-post-image');
  if (forumImage) forumImage.hidden = true;

  const cityName = city.name || getDefaultCityName();
  const textParams = { city: cityName, ...params };

  setTextContent('newspaper-masthead', t('newspaper.masthead', textParams));
  setTextContent('newspaper-ribbon', t('newspaper.ribbon.extra'));
  setTextContent('newspaper-date', `${tMonth(city.month)} ${city.year}`);
  setTextContent('newspaper-headline', t(def.headlineKey, textParams));
  setTextContent('newspaper-subhead', t(def.subheadKey, textParams));

  const body = document.getElementById('newspaper-body');
  if (body) {
    body.replaceChildren(...def.bodyKeys.map((key) => {
      const p = document.createElement('p');
      p.textContent = t(key, textParams);
      return p;
    }));
  }

  const quoteBlock = document.getElementById('newspaper-quote-block');
  const official = def.portraitOfficialId ? getCouncilOfficialDefinition(def.portraitOfficialId) : null;
  if (quoteBlock) {
    quoteBlock.hidden = !def.quoteKey;
    setTextContent('newspaper-quote', def.quoteKey ? t(def.quoteKey, textParams) : '');
    setTextContent('newspaper-quote-attribution', official ? getCouncilNewsOfficialDisplayName(official.id) : '');
  }

  const portraitWrap = document.getElementById('newspaper-portrait-wrap');
  const portraitImg = document.getElementById('newspaper-portrait');
  if (portraitWrap && portraitImg) {
    portraitWrap.hidden = !official;
    if (official) {
      portraitImg.src = getCouncilOfficialPortrait(official);
      portraitImg.alt = getCouncilNewsOfficialDisplayName(official.id);
      setTextContent('newspaper-portrait-caption', t(def.portraitCaptionKey, textParams));
    }
  }

  if (typeof showDialog === 'function') showDialog('newspaper-dialog');
}

function showResolutionNewspaper(article, postId = '') {
  const dialog = document.getElementById('newspaper-dialog');
  if (!dialog || !article) return;
  openForumPostId = postId || '';
  const cityName = city.name || getDefaultCityName();
  dialog.setAttribute('aria-label', `${t('forum.title')} · ${t('forum.hot')}`);
  const box = dialog.querySelector('.newspaper-box');
  box?.classList.add('is-forum');

  setTextContent('newspaper-masthead', t('forum.title'));
  setTextContent('newspaper-ribbon', `🔥 ${t('forum.hot')}`);
  setTextContent('newspaper-date', `${t('forum.cityTrending')} · ${tMonth(city.month)} ${city.year}`);
  setTextContent('newspaper-headline', forumDisplayText(article.headline || ''));
  setTextContent('newspaper-subhead', forumDisplayText(article.subhead || ''));
  const forumImage = document.getElementById('forum-post-image');
  if (forumImage) {
    const imagePath = resolveForumImageSrc(article.image);
    forumImage.hidden = !imagePath;
    forumImage.src = imagePath;
    forumImage.alt = forumDisplayText(article.headline || '');
  }

  const body = document.getElementById('newspaper-body');
  if (body) {
    const paragraphs = Array.isArray(article.body) ? article.body : [article.body];
    body.replaceChildren(...paragraphs.filter(Boolean).map((text) => {
      const paragraph = document.createElement('p');
      paragraph.textContent = forumDisplayText(text);
      return paragraph;
    }));
    const adLink = createForumAdLink(article);
    if (adLink) body.appendChild(adLink);
  }

  const speaker = article.quoteSpeakerId ? getCouncilOfficialDefinition(article.quoteSpeakerId) : null;
  const quoteBlock = document.getElementById('newspaper-quote-block');
  if (quoteBlock) {
    quoteBlock.hidden = !article.quote;
    setTextContent('newspaper-quote', forumDisplayText(article.quote || ''));
    setTextContent('newspaper-quote-attribution', speaker ? getCouncilNewsOfficialDisplayName(speaker.id) : '');
  }

  const portraitWrap = document.getElementById('newspaper-portrait-wrap');
  const portraitImg = document.getElementById('newspaper-portrait');
  if (portraitWrap && portraitImg) {
    portraitWrap.hidden = !speaker;
    if (speaker) {
      portraitImg.src = speaker.portrait;
      portraitImg.alt = getCouncilNewsOfficialDisplayName(speaker.id);
      setTextContent('newspaper-portrait-caption', getCouncilNewsOfficialDisplayName(speaker.id));
    }
  }

  const engagement = document.getElementById('forum-engagement');
  const reactions = document.getElementById('forum-reactions');
  const comments = document.getElementById('forum-comments');
  if (engagement) engagement.hidden = false;
  if (reactions) {
    const social = article.social || {};
    reactions.textContent = `👍 ${social.likes || 0}　😂 ${social.laughs || 0}　😡 ${social.angry || 0}　💬 ${social.commentCount || 0}　↗ ${social.shares || 0}　🤡 ${social.clowns || 0}`;
  }
  renderForumComments(comments, article.social?.comments || []);

  if (typeof showDialog === 'function') showDialog('newspaper-dialog');
}

function addForumPost(article, metadata = {}) {
  if (!article?.headline) return null;
  if (!Array.isArray(city.forumPosts)) city.forumPosts = [];
  const id = String(metadata.id || `forum-${city.year}-${city.month}-${city.tick}-${city.forumPosts.length}`);
  const existing = city.forumPosts.find((post) => post.id === id);
  if (existing) return existing;
  const post = {
    id,
    category: metadata.category || (metadata.outcome && metadata.outcome !== 'success' ? '城中熱話' : '城市發展'),
    headline: article.headline,
    image: normalizeForumImagePath(article.image || metadata.image || ''),
    body: (Array.isArray(article.body) ? article.body : [article.body]).filter(Boolean),
    author: metadata.author || (article.quoteSpeakerId ? getCouncilNewsOfficialDisplayName(article.quoteSpeakerId) : '香城街坊'),
    officialId: article.quoteSpeakerId || '',
    date: metadata.date || `${tMonth(metadata.month || city.month)} ${metadata.year || city.year}`,
    year: Number(metadata.year) || city.year,
    month: Number(metadata.month) || city.month,
    outcome: metadata.outcome || '',
    resolutionId: metadata.resolutionId || '',
    resolutionMonthIndex: Number.isFinite(Number(metadata.resolutionMonthIndex)) ? Number(metadata.resolutionMonthIndex) : -1,
    source: article.source === 'ai' ? 'ai' : 'local',
    social: article.social || {},
    aiCommentsStatus: '',
  };
  city.forumPosts.push(post);
  city.forumPosts = city.forumPosts.slice(-60);
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
  if (typeof window !== 'undefined') window.setTimeout(() => requestForumAiComments(post), 0);
  return post;
}

function getForumPostsByRecency(filter = 'all', limit = 15) {
  const maximum = Math.max(1, Math.floor(Number(limit) || 15));
  return (Array.isArray(city.forumPosts) ? city.forumPosts : [])
    .map((post, index) => {
      const resolutionMonthIndex = Number(post?.resolutionMonthIndex);
      const calendarMonthIndex = Math.floor(Number(post?.year) || 0) * 12
        + Math.max(0, Math.floor(Number(post?.month) || 1) - 1);
      return {
        post,
        index,
        monthIndex: Number.isFinite(resolutionMonthIndex) && resolutionMonthIndex >= 0
          ? resolutionMonthIndex
          : calendarMonthIndex,
      };
    })
    .filter((entry) => filter === 'all' || entry.post?.category === filter)
    .sort((left, right) => right.monthIndex - left.monthIndex || right.index - left.index)
    .slice(0, maximum)
    .map((entry) => entry.post);
}

async function requestForumAiComments(post) {
  if (!post || post.aiCommentsStatus === 'complete' || forumAiCommentAttempts.has(post.id)) return false;
  if (typeof aiNewsRuntime === 'undefined' || !aiNewsRuntime.initialized
    || !isAiNewsEnabled() || !aiNewsRuntime.status?.available || !getSelectedAiModel()) return false;
  forumAiCommentAttempts.add(post.id);
  try {
    const officials = getForumNamedOfficials();
    const response = await fetch('/api/ai-news/generate', {
      method: 'POST',
      priority: 'high',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: getAiNewsProvider(), model: getSelectedAiModel(),
        language: getCurrentLanguage(), storyKind: 'forum_comments',
        facts: {
          headline: post.headline,
          body: post.body,
          officialNames: officials.map((official) => official.name).slice(0, 3),
        },
      }),
    });
    if (!response.ok) {
      // A non-OK status (502, 429, etc.) almost always means the backend or its
      // quota is down for everyone right now, not just this one post — count it
      // against the shared circuit breaker instead of letting the next pending
      // post retry immediately.
      recordAiNewsFailure();
      forumAiCommentAttempts.delete(post.id);
      return false;
    }
    recordAiNewsSuccess();
    const result = await response.json();
    const citizenComments = Array.isArray(result.citizenComments) ? result.citizenComments : [];
    const officialComments = Array.isArray(result.officialComments) ? result.officialComments : [];
    if (citizenComments.length < 1 && officialComments.length < 1) {
      forumAiCommentAttempts.delete(post.id);
      return false;
    }
    const newComments = [
      ...citizenComments.slice(0, 3).map((text, index) => ({
        author: getExamForumCitizenName(`${post.id}:ai:${index}`),
        text: String(text).slice(0, 180),
        ai: true,
      })),
      ...officialComments.slice(0, 2).map((entry) => {
        const official = officials.find((item) => item.name === entry?.officialName);
        return official ? {
          author: official.name,
          officialId: official.id,
          text: String(entry.text || '').slice(0, 180),
          ai: true,
          official: true,
        } : null;
      }).filter(Boolean),
    ];
    if (!newComments.length) {
      forumAiCommentAttempts.delete(post.id);
      return false;
    }
    if (!post.social || typeof post.social !== 'object') post.social = {};
    if (!Array.isArray(post.social.comments)) post.social.comments = [];
    post.social.comments = [...post.social.comments, ...newComments].slice(-8);
    post.aiCommentsStatus = 'complete';
    if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
    refreshOpenForumViews(post);
    return true;
  } catch (error) {
    recordAiNewsFailure();
    forumAiCommentAttempts.delete(post.id);
    console.warn('[Forum AI comments]', error.message);
    return false;
  }
}

async function hydrateRecentForumAiComments() {
  if (typeof aiNewsRuntime === 'undefined' || !aiNewsRuntime.initialized || !isAiNewsEnabled()) return;
  // Newest first: if generation is slow or a post never gets picked up, it should be
  // an old thread nobody's looking at anymore, not the one just posted.
  const pending = (city.forumPosts || []).filter((post) => post.aiCommentsStatus !== 'complete').reverse();
  for (const post of pending) await requestForumAiComments(post);
}

function getForumDateFromMonthIndex(monthIndex) {
  const numeric = Number(monthIndex);
  if (!Number.isFinite(numeric) || numeric < 0) return { year: city.year, month: city.month };
  return { year: Math.floor(numeric / 12), month: (Math.floor(numeric) % 12) + 1 };
}

function syncResolutionHistoryToForum() {
  const history = city.council?.resolutionHistory;
  if (!Array.isArray(history)) return 0;
  let added = 0;
  history.forEach((record, index) => {
    if (!record?.resolutionId || !record.outcome && !record.summary?.outcome) return;
    // A newly approved three-month resolution already knows its eventual
    // deterministic result internally, but must not leak it into the forum
    // before the scheduled report month.
    if (record.reportDueMonthIndex != null && record.reportAnnounced !== true) return;
    const resultMonthIndex = Number(record.completedMonthIndex ?? record.reportDueMonthIndex ?? record.approvedMonthIndex);
    const existing = (city.forumPosts || []).find((post) =>
      post.id === record.forumPostId
      || (post.resolutionId === record.resolutionId && Number(post.resolutionMonthIndex) === resultMonthIndex));
    if (existing) {
      record.forumPostId = existing.id;
      return;
    }
    const outcome = record.summary?.outcome || record.outcome;
    const extra = record.summary
      ? { ...record.summary }
      : { refundCost: Number(record.refundCost) || 0 };
    let article = record.newspaper;
    if (!article && typeof buildCouncilResolutionNewsEvent === 'function' && typeof buildLocalResolutionArticle === 'function') {
      const event = buildCouncilResolutionNewsEvent(record.resolutionId, outcome, extra);
      if (event) article = buildLocalResolutionArticle(event);
    }
    if (!article?.headline) return;
    const date = getForumDateFromMonthIndex(resultMonthIndex);
    const post = addForumPost(article, {
      id: `resolution-history-${record.resolutionId}-${resultMonthIndex}-${index}`,
      category: outcome === 'success' ? '城市發展' : '城中熱話',
      outcome,
      resolutionId: record.resolutionId,
      resolutionMonthIndex: resultMonthIndex,
      year: date.year,
      month: date.month,
    });
    if (post) {
      record.forumPostId = post.id;
      added++;
    }
  });
  return added;
}

// Pulls approved real-player posts from services/forum (via the local server's proxy, never the
// Worker directly — same "renderer stays same-origin" posture as requestForumAiComments) and folds
// them into city.forumPosts through the normal addForumPost() path, so they render in the existing
// forum surfaces exactly like NPC posts and get saved into this player's own save file. `origin:
// 'player'` is additive: nothing today reads it, it's there for a future NPC/player UI badge.
// Offline or unreachable is not an error — it just means no community posts land this session.
// Emoji reaction counts (unlike social.comments) are a plain tally, not a list — every sync just
// overwrites them with whatever the server currently reports, no dedupe/append needed. Shared by
// both sync functions below since posts and news articles carry the same 5 columns.
function applyReactionCounts(post, row) {
  if (!post) return;
  if (!post.social || typeof post.social !== 'object') post.social = {};
  for (const key of ['likes', 'laughs', 'angry', 'shares', 'clowns']) {
    post.social[key] = String(Number(row?.[key]) || 0);
  }
}

async function syncPlayerForumPosts() {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
  if (typeof fetch !== 'function') return false;
  const response = await fetch('/api/forum/posts?category=all&approved=1');
  if (!response.ok) return false;
  const payload = await response.json();
  if (!Array.isArray(payload?.items)) return false;
  let added = false;
  for (const row of payload.items) {
    if (!Number.isSafeInteger(row?.id) || !row.headline) continue;
    // Stamped with the city's own simulated date, not row.created_at's real-world wall-clock
    // date — the two run on unrelated timelines (a long-lived city can be centuries past 2026),
    // and a real-world date sorts as ancient history against the city's calendar, burying the
    // post under everything else in the recency-sorted forum.
    const post = addForumPost(
      { headline: row.headline, body: String(row.body || '').split('\n').filter(Boolean), source: 'local' },
      {
        id: `player-post-${row.id}`,
        category: row.category,
        author: row.nickname || '匿名市民',
        date: `${tMonth(city.month)} ${city.year}`,
        year: city.year,
        month: city.month,
        origin: 'player',
      },
    );
    applyReactionCounts(post, row);
    if (post && post.id === `player-post-${row.id}`) added = true;
  }
  return added;
}

// Same idea as syncPlayerForumPosts(), for the other approved-content channel: an official
// 官網新聞 article becomes its own post (headline, full body and photo — publishing a news
// article is itself the moderator's approval, so every article on /news is fair game), and
// each approved reader comment attaches to that same post's social.comments instead of
// spawning its own standalone post — matching how a real article and its replies relate.
async function syncPlayerNewsComments() {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
  if (typeof fetch !== 'function') return false;
  let added = false;

  const newsResponse = await fetch('/api/forum/news');
  if (newsResponse.ok) {
    const newsPayload = await newsResponse.json();
    if (Array.isArray(newsPayload?.items)) {
      for (const row of newsPayload.items) {
        if (!Number.isSafeInteger(row?.id) || !row.headline) continue;
        // Stamped with the city's own simulated date, not row.created_at's real-world date — the
        // two run on unrelated timelines, and a real-world date sorts as ancient history against
        // a long-lived city's calendar, burying the post under everything else in the forum.
        const post = addForumPost(
          {
            headline: row.headline,
            body: String(row.body || '').split('\n').filter(Boolean),
            image: row.image_key ? `/api/forum/images/${row.image_key}` : '',
            source: 'local',
          },
          {
            id: `news-${row.id}`,
            category: row.category || '城中熱話',
            author: '香城政府新聞處',
            date: `${tMonth(city.month)} ${city.year}`,
            year: city.year,
            month: city.month,
            origin: 'player',
          },
        );
        applyReactionCounts(post, row);
        if (post && post.id === `news-${row.id}`) added = true;
      }
    }
  }

  const commentsResponse = await fetch('/api/forum/news-comments');
  if (!commentsResponse.ok) return added;
  const commentsPayload = await commentsResponse.json();
  if (!Array.isArray(commentsPayload?.items)) return added;
  for (const row of commentsPayload.items) {
    if (!Number.isSafeInteger(row?.id) || !row.body || !Number.isSafeInteger(row?.news_post_id)) continue;
    const post = (Array.isArray(city.forumPosts) ? city.forumPosts : []).find((item) => item.id === `news-${row.news_post_id}`);
    if (!post) continue;
    if (!post.social || typeof post.social !== 'object') post.social = {};
    if (!Array.isArray(post.social.comments)) post.social.comments = [];
    if (post.social.comments.some((comment) => comment.newsCommentId === row.id)) continue;
    post.social.comments = [...post.social.comments, {
      author: row.nickname || '匿名市民',
      text: row.body,
      newsCommentId: row.id,
    }].slice(-8);
    const priorCount = Number(String(post.social.commentCount || 0).replace(/,/g, '')) || 0;
    post.social.commentCount = (priorCount + 1).toLocaleString();
    if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
    added = true;
  }
  return added;
}

function getForumNamedOfficials() {
  const renamed = Object.keys(city.council?.customNames || {});
  const ids = [...renamed, ...(typeof COUNCIL_OFFICIAL_IDS !== 'undefined' ? COUNCIL_OFFICIAL_IDS : [])];
  return [...new Set(ids)].map((id) => ({ id, name: getCouncilNewsOfficialDisplayName(id) })).filter((item) => item.name);
}

function buildLoversForumTopic(monthIndex, language) {
  if (typeof pickLoversStory !== 'function') return null;
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return null;
  if (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode) return null;
  city.loversStories = normalizeLoversStoryState(city.loversStories, city.forumPosts);
  const transport = typeof getTransportExpansionState === 'function' ? getTransportExpansionState() : null;
  const buildingTypes = ['ocean_park', 'cultural_center', 'park', 'park_small', 'park_large', 'park_flagship', 'murray_house', 'seafood_restaurant', 'gold_coast_hotel'];
  const def = pickLoversStory({
    buildings: buildingTypes.filter((type) => hasBuildingType(type)),
    population: city.population, commercialCount: city.commercialCount,
    month: city.month, weather: city.weather || {}, pollution: city.pollution,
    cityAttractiveness: city.cityAttractiveness,
    promenadeTiles: Object.keys(city.promenade?.tiles || {}).length,
    ferryRiders: transport?.lastModeTotals?.ferry || 0,
    metroRiders: transport?.lastModeTotals?.metro || 0,
  }, city.loversStories, monthIndex);
  if (!def) return null;
  const copy = (key) => (typeof pickLocalizedText === 'function' ? pickLocalizedText(def[key], language) : def[key][language] || def[key].en);
  return { category: def.ending ? '城中熱話' : '開心些牙', headline: copy('headline'), body: copy('body'), comment: copy('comment'), image: def.image, loversStoryId: def.id, ending: !!def.ending };
}

function localizeForumTopicJapanese(topic, context) {
  if (topic.loversStoryId) return topic; // These stories already have their own Japanese copy.
  const { chief, treasury, police, observatory, business, tourism, religion, culture, official, cityName, pollution, crime, unemployment, net, higherEdu } = context;
  const stories = {
    'UI/news/sideNewsNewYearEvent.webp': [`${business}、新春写真でセンター争い　獅子舞に議員が倒される`, `記念撮影は大混乱。掲示板では「政策より立ち位置が重要なのか」との声が相次いだ。`, '結局、一番きれいに写ったのは獅子だった。'],
    'UI/news/northPolePenguin.webp': [`${tourism}、北極ペンギン保護区を実現`, '観光の新名所として期待される一方、交通費と運営費を心配する声も出ている。', '北極まで2ドル優待は使えますか。'],
    'UI/news/nightBazaarWeekend.webp': [`【香城夜繽週】開幕　${chief}が視察し「昼も夜も繽紛週！」と豪語`, `イベント広場は毎晩、屋台と折りたたみテーブルと電球の列で満席に。商店主は売上3割増と話し、${culture}は清掃と人流管理の強化を約束した。`, '昼も夜も繽紛週なら、いつ寝ればいいの。'],
    'UI/news/cityLeagueMatch.webp': ['城超聯開幕、香城スタジアムは満員　「香城勁揪」の大合唱', `3・6・9・12月に試合を開催。サポーターは巨大な横断幕を掲げた。${culture}は歓迎し、${police}は試合後の混雑に注意を呼びかけた。`, '試合より、帰りのバスに乗れるかが本当の勝負。'],
    'UI/news/busSeatBeltAct.webp': ['バスのシートベルトが外れず消防隊出動', `着席客だけ固定され、立っている客はそのままなのかと市民が疑問視。${police}は運用を検討するとした。`, '安全すぎて消防士がいないと降りられない。'],
    'UI/news/elderyCitizenBusFareSubsidary.webp': ['高齢者、2ドル運賃でゲームジム巡り　財政当局は渋い顔', `高齢者は行動範囲が広がったと歓迎。${treasury}は利用増による公費負担を注視している。`, '2ドルで終点まで行けるなら、ゲーム課金より安い。'],
    'UI/news/chiefPoliceActingInFlim.webp': [`${police}、政策PRに警察映画の前日譚を提案`, '掲示板では、改名されたどの政府高官が潜入捜査官役に向くかで盛り上がっている。', '公費で三部作だけはやめてほしい。'],
    'UI/news/fatherWithPrisoner.webp': [`${religion}、更生支援で受刑者とゲーム`, 'ゲームを通じてストレスを減らし、信頼関係と再出発を支える取り組みとして好意的な反応が集まった。', 'ゲームに再挑戦があるなら、人生にもあっていい。'],
    'UI/news/academicUniversityRank.webp': [`${chief}「香城大学は世界トップ100を維持」`, `高等教育指数は${higherEdu}。順位が雇用増につながるか学生と市民が議論している。`, '順位が上がっても学食の値段は上げないで。'],
    'UI/news/oceanParkMemories.webp': ['オーシャンパーク×星の王子さま展　カップルが甘い思い出を写真に', '期間限定展示には写真スポットが登場し、来園者が夕暮れまで列を作った。観光業界は定期イベントによる再訪効果に期待している。', '王子さまにはバラが一輪、私のスマホには写真が百枚。'],
    'UI/news/tooHotToShutDownAitCond.webp': [`35°Cでも冷房拒否　${observatory}「扇風機で十分」`, '省エネの実演が暑さ我慢大会になっていないか、掲示板で疑問の声が上がった。', 'その扇風機を文化財に指定してほしい。'],
    'UI/news/typhoon.webp': ['台風襲来、市民がカラオケ店に避難', `娯楽施設が臨時避難所のようになり、${observatory}は危険な外出を控えるよう呼びかけた。`, '外の風より店内の歌声の方が大きい。'],
    'UI/news/rainstorm.webp': ['「大雨なのに黒色警報は退勤直前」市民が苦情', `交通が混乱し、警報のタイミングを巡って${observatory}への書き込みが殺到した。`, '出勤後に赤、退勤一秒前に黒。'],
    'UI/news/rainstorm02.webp': ['豪雨で冠水、配車アプリにゴムボート項目', '道路冠水を受け、ボートの変動料金はタクシーより強気だと話題になった。', '運転手いわく、行き先は埠頭限定。'],
    'UI/news/sideNewsFreeIceCream.webp': ['商業施設の無料アイスが品切れ　行列客が激怒', '配布開始直後に在庫が尽き、利用者は並んだ時間の損失を計算し始めた。', '一番冷たかったのは店員の視線。'],
    'UI/news/sideNewsSinger.webp': ['往年の歌手、タクシー降車場所で口論　車載映像が拡散', '映像は急速に拡散。会話を一秒ずつ分析する一方、個人情報への配慮を求める声も出た。', '新曲より多くの人に聞かれてしまった。'],
    'UI/news/nightDroneShowSucceed.webp': [`${business}「幻彩 fing 香城を365日開催すべき」`, `${observatory}は騒音、電気代、飛行経路を巡る議論に対し、毎日の飛行許可は約束しなかった。`, '毎日光る前に、隣の街へ飛ばないようにして。'],
    'UI/news/touringEverywhere.webp': [`${chief}の「どこでも観光」、団地屋上の干し物まで観光地に`, '住民の日常が撮影対象となり、近隣住民はツアーの制限を求めている。', '干している物は住民のもの。観光地指定は誰のもの？'],
  };
  const translated = stories[topic.image];
  if (translated) return { ...topic, headline: translated[0], body: translated[1], comment: translated[2] };
  if (topic.category === '交通台') return { ...topic, headline: `${cityName}の渋滞、車内で夕食を始める市民も`, body: `交通混雑が続き、利用者は${official.name}に現地視察を求めている。`, comment: '今月は車より自分の足の方が長く走った。' };
  if (topic.category === '環境台') return { ...topic, headline: `灰色の空は天気か汚染フィルターか`, body: `汚染指数は${Math.round(pollution)}。${official.name}が最もタグ付けされた高官となった。`, comment: '写真にレトロ加工が要らなくなった。' };
  if (topic.category === '治安台') return { ...topic, headline: `市民作成の犯罪マップが拡散　${official.name}に投稿殺到`, body: `犯罪リスク${Math.round(crime * 100)}%を受け、巡回計画の公開を求める声が出ている。`, comment: '公式発表より地図の更新が速い。' };
  if (topic.category === '返工台') return { ...topic, headline: `求人スレッド急増　失業率${(unemployment * 100).toFixed(1)}%`, body: `${official.name}に雇用対策を求める投稿が相次いだ。`, comment: '仕事は見つからないが求人投稿は暗記した。' };
  if (topic.category === '財經台') return { ...topic, headline: `市の赤字を受け、${official.name}向け節約攻略スレ`, body: `今月の収支は$${Math.round(net).toLocaleString()}。まずドローン購入を止めようとの声も。`, comment: '第一歩は、妙な大型イベントを増やさないこと。' };
  return { ...topic, headline: `${cityName}人口${Number(city.population || 0).toLocaleString()}、人気茶餐廳を議論`, body: `${official.name}もタグ付けされ、都市データはミルクティーの甘さより重要だと回答した。`, comment: '返信は来たが、結局どの店が一番か答えていない。' };
}

function generateMonthlyForumPost(monthIndex = getCityMonthIndex()) {
  maybeAnnounceCaacaantengAd(monthIndex);
  if (!city || Number(city.lastForumMonthIndex) >= monthIndex) return null;
  city.lastForumMonthIndex = monthIndex;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en';
  const zh = newsIsChineseLanguage(language);
  // 台灣中文: each story told for Taiwan, the way its films were dubbed (Norton 2026-12-05, 香蕉你個芭樂)
  const zw = (hk, tw) => (language === 'zhTW' ? tw : hk);
  const officials = getForumNamedOfficials();
  const renamedIds = new Set(Object.keys(city.council?.customNames || {}));
  const renamedOfficials = officials.filter((item) => renamedIds.has(item.id));
  const preferredOfficials = renamedOfficials.length ? renamedOfficials : officials;
  const official = preferredOfficials[Math.abs(monthIndex) % Math.max(1, preferredOfficials.length)] || { id: '', name: zh ? '市政府發言人' : 'City spokesperson' };
  const secondOfficial = preferredOfficials.find((item) => item.id !== official.id)
    || officials.find((item) => item.id !== official.id)
    || official;
  const cityName = city.name || getDefaultCityName();
  const traffic = Number(city.trafficIndex) || 0;
  const crime = Number(city.crimeRateIndex) || 0;
  const pollution = Number(city.pollution) || 0;
  const happiness = Number(city.happiness) || 0;
  const unemployment = Number(city.unemploymentRate) || 0;
  const net = Number(city.monthlyIncome || 0) - Number(city.monthlyExpenses || 0);
  const topics = [];
  const policyActive = (id) => typeof isPolicyActive === 'function' ? isPolicyActive(id) : city.activePolicies?.[id] === true;
  const officialName = (id, fallback) => {
    const found = officials.find((item) => item.id === id);
    return found?.name || fallback;
  };
  const chief = officialName('chief_executive', zh ? '行政長官' : 'Chief Executive');
  const treasury = officialName('treasury_head', zh ? '財政司司長' : 'Financial Secretary');
  const police = officialName('police_head', zh ? '警務署署長' : 'Police Chief');
  const observatory = officialName('observatory_head', zh ? '天文台台長' : 'Observatory Director');
  const business = officialName('councillor_business', zh ? '商界議員' : 'Business Councillor');
  const tourism = officialName('councillor_tourism', zh ? '旅遊界議員' : 'Tourism Councillor');
  const religion = officialName('councillor_religion', zh ? '宗教界議員' : 'Religious Councillor');
  const culture = officialName('culture_head', zh ? '康文署署長' : 'Culture Director');
  const forumStory = (category, headline, body, comment, image) => ({ category, headline, body, comment, image });
  let featuredTopic = null;

  // 麒麟撞議員: one of the black bauhinia's four absurd events, once the story runs (medals.js)
  let kirinStory = null;
  if ([1, 2].includes(city.month)) topics.push(kirinStory = { ...forumStory('城中熱話',
    zh ? zw(`${business}賀歲合照再爭C位　旗袍議員被舞麒麟師傅意外撞跌`, `${business}賀歲合照又搶C位　旗袍議員被舞麒麟師傅意外撞倒`) : `${business} battles for centre stage as councillor is knocked over by a dancing lion`,
    zh ? zw(`賀歲活動合照期間場面混亂，${business}被網民追問爭位是否比城市政策更重要。`, `賀歲活動合照時場面混亂，${business}被網友追問：搶位是不是比城市政策更重要？`) : `A chaotic Lunar New Year photo has users asking whether positioning mattered more than policy.`,
    zh ? zw('張相最清楚嗰個，始終係隻麒麟。', '整張照片最清楚的，還是那隻麒麟，笑死。') : 'The lion was still the clearest subject in the photo.', 'UI/news/sideNewsNewYearEvent.webp'), medalStoryId: 'kirinCouncillor' });
  if (policyActive('arcticPenguinReserve')) topics.push(forumStory('城市發展',
    zh ? zw(`${tourism}成功爭取北極企鵝保育區　網民先問企鵝點樣返工`, `${tourism}成功爭取北極企鵝保育區　網友只想知道企鵝要怎麼通勤`) : `${tourism} secures an Arctic penguin reserve`,
    zh ? zw(`保育區被形容為旅遊新亮點，預計提升城市吸引力，但交通與營運成本亦受到關注。`, `保育區被形容為旅遊新亮點，預計能提升城市吸引力，但交通和營運成本也受到關注。`) : `The reserve may boost tourism, though users are debating transport and operating costs.`,
    zh ? zw('北極有冇地鐵站？企鵝有冇兩蚊優惠？', '北極有地鐵站嗎？企鵝搭車有沒有敬老優惠？') : 'Does the Arctic have a metro station?', 'UI/news/northPolePenguin.webp'));
  // 香城夜繽週: the event grounds' nightly 大排檔 - only once there is a ground for it to fill
  if (policyActive('nightBazaarWeekend') && (typeof countNightBazaarGroundTiles !== 'function' || countNightBazaarGroundTiles() > 0)) topics.push(forumStory('城中熱話',
    zh ? zw(`【香城夜繽週】正式開鑼　${chief}親自巡視放豪言：「日夜都繽週！」`, `【香城夜繽週】正式開跑　${chief}親自巡視放話：「日夜都繽週！」`) : `Night Bloom Weekends opens as ${chief} tours the stalls: "Bloom by day and by night!"`,
    zh ? zw(`活動空地晚晚開大排檔，車仔檔、摺枱同燈串坐滿街坊；商戶話生意升逾三成，${culture}就表示會加強清潔同人流管理。`, `活動空地每晚都開大排檔，小吃攤、摺疊桌和燈串坐滿街坊；商家說生意成長三成以上，${culture}則表示會加強清潔和人流管理。`) : `Event grounds fill every night with hawker carts, folding tables and string lights; stallholders report business up more than 30%, and ${culture} promises more cleaning and crowd control.`,
    zh ? zw('日夜都繽週，咁我幾點瞓？', '日夜都繽週，那我到底幾點睡？') : 'Blooming day and night - so when do I sleep?', 'UI/news/nightBazaarWeekend.webp'));
  // 城超聯足球聯賽制度: the league's match day at the stadium (football-stadium.js)
  if (policyActive('footballLeagueSystem') && typeof hasBuildingType === 'function' && hasBuildingType('football_stadium')) topics.push(forumStory('體育台',
    zh ? zw('城超聯開季　香城大球場坐無虛席　全場大嗌「香城勁揪」', '城超聯開季　香城大球場座無虛席　全場齊喊「香城勁揪」') : 'City Super League kicks off to a full house at Heung Shing Stadium',
    zh ? zw(`逢三、六、九、十二月開波，球迷拉起巨型橫額打氣；${culture}話足球有得睇，${police}就提醒散場嗰陣唔好迫埋一齊搭車。`, `每逢三、六、九、十二月開賽，球迷拉起巨型橫幅打氣；${culture}說足球有得看了，${police}則提醒散場時別全擠著搭同一班車。`) : `With a match every March, June, September and December, fans unfurled giant banners; ${culture} hailed the league while ${police} asked the crowd not to all leave at once.`,
    zh ? zw('睇波唔緊要，最緊要係散場有車搭。', '看球不要緊，要緊的是散場有車搭。') : 'The football is fine. Getting a bus home is the real contest.', 'UI/news/cityLeagueMatch.webp'));
  if (policyActive('busSeatbeltMandate')) topics.push(forumStory('交通台',
    zh ? zw('巴士乘客被安全帶卡住　消防員到場解困', '公車乘客被安全帶卡住　消防員到場救援') : 'Bus passenger trapped by mandatory seat belt; firefighters called',
    zh ? zw(`市民質疑座位乘客被綁實，但企位乘客反而沒有保障；${police}表示會研究執行情況。`, `市民質疑坐著的乘客被綁得死死的，站著的反而沒有保障；${police}表示會研究執行情況。`) : `Users question why seated passengers are restrained while standing passengers remain unprotected; ${police} promised a review.`,
    zh ? zw('安全到要消防員先可以落車。', '安全到要消防員來才下得了車，很可以。') : 'So safe that firefighters are needed to get off.', 'UI/news/busSeatBeltAct.webp'));
  if (policyActive('elderlyTwoDollarFare')) topics.push(forumStory('交通台',
    zh ? zw('長者兩蚊搭巴士出門打口袋怪物　財政司睇住開支眉頭緊皺', '長者兩塊錢搭公車出門抓寶　財政司看著開支眉頭深鎖') : 'Elderly riders use $2 fare to tour game arenas as treasury watches costs',
    zh ? zw(`長者表示優惠令生活圈大增，${treasury}則提醒乘車量上升會增加公共開支。`, `長者表示優惠讓生活圈大增，${treasury}則提醒乘車量上升會增加公共開支。`) : `Older residents say the fare expanded their social lives, while ${treasury} warned of rising costs.`,
    zh ? zw('兩蚊由屋企打到總站，抵過買道具。', '兩塊錢從家裡一路抓到總站，比買道具還划算。') : 'Two dollars from home to the final arena.', 'UI/news/elderyCitizenBusFareSubsidary.webp'));
  if (policyActive('publicSafety') && crime < 0.28) topics.push(forumStory('城中熱話',
    zh ? `${police}建議官員開拍警匪片《無X道前傳》宣傳施政` : `${police} proposes a crime-film prequel to promote government policy`,
    zh ? zw(`構思被指將政府宣傳娛樂化，網民開始競猜哪位改名官員適合飾演臥底。`, `構想被批把政府宣傳娛樂化，網友開始猜哪位改了名的官員最適合演臥底。`) : `The proposal has users casting renamed officials as undercover officers.`,
    zh ? zw('最緊要唔好用公帑拍足三部曲。', '最重要的是，千萬別用公帑拍成三部曲。') : 'Just do not fund an entire trilogy.', 'UI/news/chiefPoliceActingInFlim.webp'));
  if (policyActive('publicSafety') && hasBuildingType('heritage_church') && Math.abs(monthIndex) % 4 === 0) topics.push(forumStory('開心些牙',
    zh ? zw(`${religion}陪伴更新人士打機　讓在囚人士輕鬆度日`, `${religion}陪更生人打電動　讓受刑人輕鬆度日`) : `${religion} plays video games with inmates in rehabilitation programme`,
    zh ? zw(`計劃以遊戲協助減壓、建立關係及重整生活，部分網民大讚有人情味。`, `計畫用遊戲協助減壓、建立關係及重整生活，部分網友大讚很有人情味。`) : `The programme uses games to reduce stress, build trust and support rehabilitation.`,
    zh ? zw('打機可以重來，人生都應該有再開一局嘅機會。', '電動可以重來，人生也應該有再開一局的機會。') : 'Games allow restarts; people deserve another round too.', 'UI/news/fatherWithPrisoner.webp'));
  if (hasBuildingType('university') && (Number(city.educationHigherIndex) || 0) >= 0.72 && city.population >= 50000) topics.push(forumStory('城市發展',
    zh ? zw(`${chief}指香城大學繼續榮登全球100大　投資教育有很好回報`, `${chief}稱香城大學繼續榮登全球百大　投資教育回報很好`) : `${chief} says university remains in global top 100`,
    zh ? zw(`高等教育指數升至 ${Math.round((Number(city.educationHigherIndex) || 0) * 100)}，學生與網民討論排名能否轉化成更多職位。`, `高等教育指數升至 ${Math.round((Number(city.educationHigherIndex) || 0) * 100)}，學生和網友討論排名能不能換成更多工作機會。`) : `Higher education reached ${Math.round((Number(city.educationHigherIndex) || 0) * 100)}, prompting debate over jobs.`,
    zh ? zw('排名有升，canteen飯價可唔可以唔升？', '排名升了，學餐的價錢可以不要跟著升嗎？') : 'Can the ranking rise without canteen prices rising?', 'UI/news/academicUniversityRank.webp'));
  if ((Number(city.weather?.temperatureC) || 0) >= 35) topics.push(forumStory('城中熱話',
    zh ? zw(`35°C仍拒開冷氣　${observatory}：風扇好夠`, `35°C仍拒開冷氣　${observatory}：電風扇就很夠了`) : `At 35°C, ${observatory} still says a fan is enough`,
    zh ? zw(`天文台辦公室錄得高溫，網民質疑節能示範是否已變成耐熱挑戰。`, `天文台辦公室錄得高溫，網友質疑節能示範是不是已經變成耐熱挑戰。`) : `Users question whether an energy-saving example has become a heat endurance test.`,
    zh ? zw('建議將個風扇列入文化遺產。', '建議把那台電風扇列為文化資產。') : 'Please list that fan as cultural heritage.', 'UI/news/tooHotToShutDownAitCond.webp'));
  if (['red', 'black'].includes(city.weather?.rainWarning)) topics.push(forumStory('城中熱話',
    zh ? zw('市民投訴落雨咁大又唔掛黑雨　放工先嚟黑雨', '雨下這麼大卻不掛黑雨　市民抱怨下班才來黑雨') : 'Residents ask why black rain warning arrived only after work',
    zh ? zw(`暴雨期間交通受阻，討論區大量留言追問警告時間，${observatory}成為最多人點名官員。`, `暴雨期間交通受阻，討論區大量留言追問警告時間，${observatory}成為最多人點名的官員。`) : `Transport was disrupted as users questioned warning timing and tagged ${observatory}.`,
    zh ? zw('返到公司先紅雨，收工前一秒先黑雨。', '到了公司才紅雨，下班前一秒才黑雨，有夠會挑時間。') : 'Red at the office, black one second before going home.', 'UI/news/rainstorm.webp'));
  if (city.weather?.rainWarning === 'black' && Number(city.weather?.rainfallMm) >= 80) topics.push(forumStory('交通台',
    zh ? zw('香城暴雨水浸　市民發現call車app多了橡皮艇選項', '香城暴雨淹水　市民發現叫車App多了橡皮艇選項') : 'Ride-hailing app adds inflatable-boat option during flooding',
    zh ? zw(`多區道路受水浸影響，網民笑稱橡皮艇動態收費比的士更進取。`, `多區道路淹水，網友笑說橡皮艇的動態加價比計程車還敢。`) : `Flooded roads prompted jokes that surge-priced boats now cost more than taxis.`,
    zh ? zw('司機話目的地只可以揀碼頭。', '司機說目的地只能選碼頭。') : 'The driver says destinations are limited to piers.', 'UI/news/rainstorm02.webp'));
  if ([6, 7, 8, 9].includes(city.month) && Math.abs(monthIndex) % 3 === 0) topics.push(forumStory('吹水台',
    zh ? zw('商場promote雪糕派曬　排隊市民怒懟工作人員', '商場推廣冰淇淋發完了　排隊民眾怒嗆工作人員') : 'Shopping-centre ice cream giveaway runs out; queue turns angry',
    zh ? zw(`免費雪糕在宣傳時段開始不久便派完，商場解釋數量有限，網民則開始計算排隊時間成本。`, `免費冰淇淋在宣傳時段開始沒多久就發完，商場解釋數量有限，網友則開始計算排隊的時間成本。`) : `The free ice cream ran out early, prompting users to calculate the cost of queueing.`,
    zh ? zw('最凍唔係雪糕，係工作人員個眼神。', '最冷的不是冰淇淋，是工作人員的眼神。') : 'The coldest thing was the staff member’s stare.', 'UI/news/sideNewsFreeIceCream.webp'));
  if (Math.abs(monthIndex) % 7 === 0) topics.push(forumStory('吹水台',
    zh ? zw('過氣知名歌星搭的士爭落車地點　粗口對話被車cam全程錄影', '過氣歌星搭計程車爭下車地點　飆罵全程被行車紀錄器拍下') : 'Former pop star’s taxi argument captured on dashcam',
    zh ? zw(`片段上載後迅速流傳，網民逐秒分析雙方語氣，亦有人提醒不要公開乘客個人資料。`, `影片上傳後迅速瘋傳，網友逐秒分析雙方語氣，也有人提醒不要公開乘客個資。`) : `The clip went viral as users analysed every second while warning against exposing personal data.`,
    zh ? zw('成首新歌都冇呢段錄音咁多人聽。', '整首新歌都沒有這段錄音紅，扎心了。') : 'More people heard this than the singer’s latest song.', 'UI/news/sideNewsSinger.webp'));
  if ((city.council?.activePrograms || []).some((program) => program.resolutionId === 'fantasyFingHeungShing')) topics.push(forumStory('城中熱話',
    zh ? zw(`${business}要求《幻彩 fing 香城》全年365日上演　稱：「成功城市就要日日閃。」`, `${business}要求《幻彩 fing 香城》全年365天上演　稱：「成功的城市就要天天閃。」`) : `${business} demands Fantasy fing Heung Shing run 365 days a year`,
    zh ? zw(`建議在討論區引發噪音、電費及無人機航道爭議，${observatory}未有承諾每日批准飛行。`, `建議在討論區引發噪音、電費及無人機航道爭議，${observatory}沒有承諾每天批准飛行。`) : `The proposal sparked debate over noise, power costs and flight paths; ${observatory} made no daily-flight commitment.`,
    zh ? zw('日日閃之前，可唔可以先確保唔好飛去隔離城？', '天天閃之前，可以先確保不要飛到隔壁城市嗎？') : 'Before flashing daily, can we keep the drones in our own city?', 'UI/news/nightDroneShowSucceed.webp'));
  if ((city.temporaryEffects || []).some((effect) => effect.sourceId === 'tourEverywhere')) topics.push(forumStory('城中熱話',
    zh ? zw(`${chief}落實「無處不旅遊」　自由行到公屋天台參觀阿婆曬果皮被指擾民`, `${chief}落實「無處不旅遊」　自由行跑到公屋頂樓參觀阿嬤曬果皮被批擾民`) : `${chief} sends tourists to public-housing rooftop under Tour Everywhere campaign`,
    zh ? zw(`旅客把居民日常生活當成景點拍攝，文化部門呼籲尊重私人空間，附近街坊要求限制旅行團。`, `旅客把居民的日常生活當成景點拍，文化部門呼籲尊重私人空間，附近街坊要求限制旅行團。`) : `Residents objected after visitors treated daily rooftop life as an attraction.`,
    zh ? zw('果皮係阿婆嘅，景點係邊個批嘅？', '果皮是阿嬤的，景點是誰批准的啦？') : 'The peels belong to grandma—who approved the attraction?', 'UI/news/touringEverywhere.webp'));
  if (traffic >= 0.62) topics.push({
    category: '交通台',
    headline: zh ? zw(`${cityName}塞車塞到市民開始在車上食晚飯`, `${cityName}塞車塞到市民開始在車上吃晚餐`) : `${cityName} commuters begin eating dinner in traffic`,
    body: zh ? zw(`繁忙時間交通指數持續高企，網民要求${official.name}親身乘車測試道路。`, `尖峰時段交通指數持續居高不下，網友要求${official.name}親自搭車試試看。`) : `Rush-hour congestion remains high, and users want ${official.name} to test the roads in person.`,
    comment: zh ? zw('我架車今個月行得仲少過我對腳。', '我的車這個月跑的路，比我的腳還少。') : 'My car travelled less than my feet this month.',
  });
  if (pollution >= 65) topics.push({
    category: '環境台',
    headline: zh ? zw(`香城天空今日係灰色，網民問係天氣定污染濾鏡`, `香城天空今天灰濛濛，網友問這是天氣還是汙染濾鏡`) : 'Residents ask whether the grey sky is weather or a pollution filter',
    body: zh ? zw(`污染指數升至 ${Math.round(pollution)}，${official.name}成為討論區最多人 tag 的官員。`, `汙染指數升到 ${Math.round(pollution)}，${official.name}成為討論區最多人標記的官員。`) : `Pollution reached ${Math.round(pollution)}, making ${official.name} the forum's most-tagged official.`,
    comment: zh ? zw('影相已經唔使再加復古濾鏡。', '拍照已經不用再加復古濾鏡了。') : 'Photos no longer need a vintage filter.',
  });
  if (crime >= 0.38) topics.push({
    category: '治安台',
    headline: zh ? zw(`街坊自製罪案地圖爆紅　${official.name}被瘋狂點名`, `街坊自製犯罪地圖爆紅　${official.name}被瘋狂點名`) : `Resident-made crime map goes viral as ${official.name} is repeatedly tagged`,
    body: zh ? `市民在香城討論區交換治安情報，要求政府公開巡邏安排。` : 'Forum users are exchanging safety reports and asking the government to publish patrol plans.',
    comment: zh ? zw('個地圖更新得快過官方公告。', '這張地圖更新得比官方公告還快。') : 'The map updates faster than official notices.',
  });
  if (unemployment >= 0.12) topics.push({
    category: '返工台',
    headline: zh ? zw(`求職帖逼爆香城討論區　網民叫${official.name}落區請人`, `求職文塞爆香城討論區　網友叫${official.name}親自下鄉徵人`) : `Job-search threads flood the forum as users call on ${official.name}`,
    body: zh ? zw(`失業率升至 ${(unemployment * 100).toFixed(1)}%，商業及工業職位成為熱門討論。`, `失業率升到 ${(unemployment * 100).toFixed(1)}%，商業及工業職缺成為熱門話題。`) : `Unemployment reached ${(unemployment * 100).toFixed(1)}%, putting commercial and industrial jobs in focus.`,
    comment: zh ? zw('份工未搵到，求職帖已經識背。', '工作還沒找到，求職文倒是都會背了。') : 'No job yet, but I know every recruitment post by heart.',
  });
  if (net < 0) topics.push({
    category: '財經台',
    headline: zh ? zw(`市府月月赤字　網民幫${official.name}開慳錢攻略帖`, `市府月月赤字　網友幫${official.name}開省錢攻略文`) : `Forum opens a money-saving guide for ${official.name} amid city deficit`,
    body: zh ? `本月收支差額為 $${Math.round(net).toLocaleString()}，有人建議先停止購買無人機。` : `The monthly balance is $${Math.round(net).toLocaleString()}, prompting calls to stop buying drones.`,
    comment: zh ? zw('第一步：唔好再批奇怪大型活動。', '第一步：不要再批准奇怪的大型活動了。') : 'Step one: stop approving strange mega-events.',
  });
  if (happiness >= 0.78) topics.push({
    category: '開心些牙',
    headline: zh ? zw(`${cityName}幸福度高企　街坊爭論係公園定低稅率功勞`, `${cityName}幸福度居高不下　街坊爭論到底是公園還是低稅率的功勞`) : `${cityName} debates whether parks or low taxes deserve credit for high happiness`,
    body: zh ? `${official.name}表示歡迎市民繼續在討論區提供「有建設性又好笑」的意見。` : `${official.name} welcomed more “constructive and funny” suggestions from residents.`,
    comment: zh ? zw('最開心係今個月冇新奇怪議案。', '最開心的是這個月沒有新的奇怪議案。') : 'Best part: no strange new resolution this month.',
  });
  const loversTopic = buildLoversForumTopic(monthIndex, language);
  if (loversTopic) topics.push(loversTopic);
  if (!topics.length) {
    const lastPost = (city.forumPosts || [])[(city.forumPosts || []).length - 1];
    const lastPostMonthIndex = lastPost ? getCityMonthIndex(lastPost.year, lastPost.month) : -Infinity;
    if (monthIndex - lastPostMonthIndex < FORUM_FILLER_INTERVAL_MONTHS) return null;
  }
  topics.push({
    category: '吹水台',
    headline: zh ? zw(`${cityName}人口突破 ${Number(city.population || 0).toLocaleString()}　網民研究邊區茶餐廳最多`, `${cityName}人口突破 ${Number(city.population || 0).toLocaleString()}　網友研究哪區茶餐廳最多`) : `${cityName} reaches ${Number(city.population || 0).toLocaleString()} residents as users rank local cafés`,
    body: zh ? zw(`${official.name}意外在帖文被 tag，回應指城市發展數據比奶茶甜度更值得關注。`, `${official.name}意外在貼文被標記，回應說城市發展數據比奶茶甜度更值得關注。`) : `${official.name} was unexpectedly tagged and said city data mattered more than drink sweetness.`,
    comment: zh ? zw('官員識回帖，但係未答邊間最好食。', '官員會回文，但還是沒說哪間最好吃。') : 'The official replied but still did not name the best café.',
  });
  // 一年撞一次 (Norton 2026-11-17): the kirin runs every Lunar New Year - January's lead story if no
  // other story leads, February's whatever leads
  const kirinRanThisYear = Number(city.council?.forumEventState?.kirinLastYear) === Number(city.year);
  if (kirinStory && !kirinRanThisYear && (city.month === 2 || !featuredTopic)) featuredTopic = kirinStory;
  if (!featuredTopic && loversTopic) featuredTopic = loversTopic;
  const recentImages = new Set((city.forumPosts || []).slice(-12).map((post) => post.image).filter(Boolean));
  const freshImageTopics = topics.filter((candidate) => candidate.image && !recentImages.has(candidate.image));
  const candidateTopics = freshImageTopics.length ? freshImageTopics : topics;
  let topic = featuredTopic ?? candidateTopics[Math.abs(monthIndex) % candidateTopics.length];
  const medalStoryId = topic.medalStoryId || '';
  const loversStoryId = topic.loversStoryId || '';
  if (language === 'ja') {
    topic = localizeForumTopicJapanese(topic, {
      chief, treasury, police, observatory, business, tourism, religion, culture,
      official, cityName, pollution, crime, unemployment, net,
      higherEdu: Math.round((Number(city.educationHigherIndex) || 0) * 100),
    });
  }
  const scale = 120 + (Math.abs(monthIndex * 97) % 1800);
  const post = addForumPost({
    headline: topic.headline,
    image: topic.image || '',
    body: loversStoryId ? [topic.body] : [
      topic.body,
      newsIsChineseLanguage(language)
        ? `${secondOfficial.name}回應指會「密切留意」，網民笑稱香城最穩定的公共服務，可能就是密切留意本身。`
        : language === 'ja'
          ? `${secondOfficial.name}は「注意深く見守る」と回答。掲示板では、香城で最も安定した公共サービスは「見守ること」そのものだと皮肉られた。`
          : `${secondOfficial.name} said the situation would be “closely monitored”; users joked that close monitoring may be the city’s most reliable public service.`,
    ],
    quoteSpeakerId: loversStoryId ? '' : official.id,
    source: 'local',
    social: {
      likes: Math.round(scale * 1.1).toLocaleString(), laughs: Math.round(scale * (loversStoryId ? topic.ending ? 0 : 0.12 : 0.8)).toLocaleString(),
      angry: loversStoryId ? '0' : Math.round(scale * 0.18).toLocaleString(), commentCount: Math.round(scale * 0.54).toLocaleString(),
      shares: Math.round(scale * 0.32).toLocaleString(),
      comments: loversStoryId ? [
        { author: getExamForumCitizenName(`${monthIndex}:resident`), text: topic.comment },
        { author: getExamForumCitizenName(`${monthIndex}:neighbour`), text: topic.ending
          ? zh ? zw('回憶係真，告別都係真。願佢哋各自安好。', '回憶是真的，告別也是真的。祝他們各自安好。') : language === 'ja' ? '思い出も、別れも本当。二人とも元気で。' : 'The memories were real, and so is goodbye. Wishing them both well.'
          : zh ? zw('記得呢對情侶，原來又多咗一頁回憶。', '記得這對情侶，原來又多了一頁回憶。') : language === 'ja' ? '見覚えのある二人。また一ページ、思い出が増えましたね。' : 'I recognise this couple. Another page for their album.' },
      ] : [
        { author: getExamForumCitizenName(`${monthIndex}:resident`), text: topic.comment },
        { author: official.name, text: zh ? zw('已收到大家意見，相關部門會認真研究。', '已收到大家的意見，相關部門會認真研究。') : language === 'ja' ? '皆さんの意見は受け取りました。担当部門で検討します。' : 'Your views have been noted for departmental review.' },
        { author: secondOfficial.name, text: zh ? zw('研究完成前會先成立小組研究點樣研究。', '研究完成前，會先成立小組研究怎麼研究。') : language === 'ja' ? '検討開始前に、検討方法を検討する会議体を設置します。' : 'Before the review is complete, a group will study how the review should be studied.' },
      ],
    },
  }, { id: loversStoryId ? `lovers-${loversStoryId}` : `monthly-forum-${monthIndex}`, category: topic.category,
    author: loversStoryId ? zh ? '香城生活誌' : language === 'ja' ? '香城暮らしの便り' : 'Heung Shing Life' : zh ? '香城熱話台' : language === 'ja' ? '香城トレンド' : 'Heung Shing Trending' });
  if (post && loversStoryId && post.id === `lovers-${loversStoryId}` && post.image === topic.image) {
    city.loversStories.seen[loversStoryId] = monthIndex;
    if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
    if (topic.ending && typeof noteMedalLoversStoryComplete === 'function') noteMedalLoversStoryComplete();
  }
  if (post && medalStoryId === 'kirinCouncillor' && city.council) {
    if (!city.council.forumEventState || typeof city.council.forumEventState !== 'object') city.council.forumEventState = { labExplosionLastMonthIndex: -1 };
    city.council.forumEventState.kirinLastYear = Math.floor(Number(city.year) || 0);
  }
  if (post && medalStoryId && typeof noteMedalForumStory === 'function') noteMedalForumStory(medalStoryId);
  return post;
}

function announceSevereTyphoonForumNews(name, stage, windKph) {
  if (!name || !['signal8', 'signal9', 'signal10'].includes(stage)) return [];
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const displayName = typeof getTyphoonDisplayName === 'function' ? getTyphoonDisplayName(name) : name;
  const official = getCouncilNewsOfficialDisplayName('observatory_head');
  const signal = ({ signal8: 8, signal9: 9, signal10: 10 })[stage];
  const wind = Math.max(0, Math.round(Number(windKph) || 0));
  const common = {
    category: language === 'en' ? 'Weather' : language === 'ja' ? '天気板' : '城中熱話',
    author: language === 'en' ? 'Heung Shing Weather Desk' : language === 'ja' ? '香城気象デスク' : '香城天氣台',
    outcome: 'severe_typhoon',
    year: city.year,
    month: city.month,
  };
  const stories = language === 'en'
    ? [
      {
        headline: `Typhoon ${displayName}: residents shelter from Signal No. ${signal} in karaoke lounges`,
        body: [`As Typhoon ${displayName} brought winds of ${wind} km/h, Observatory Director ${official} urged residents to stay indoors. Some citizens turned nearby karaoke lounges into improvised shelters.`],
        comment: 'The storm outside was loud; the singing inside was louder.',
        image: 'UI/news/typhoon.webp',
      },
      {
        headline: `Typhoon ${displayName} floods roads under Signal No. ${signal}`,
        body: [`Flooding disrupted several districts while Typhoon ${displayName} crossed the city. Observatory Director ${official} warned residents to avoid waterfronts, underpasses and fast-moving water.`],
        comment: 'The ride-hailing app should add a boat option.',
        image: 'UI/news/rainstorm02.webp',
      },
    ]
    : language === 'ja'
      ? [
        {
          headline: `台風${displayName}でシグナル${signal}　市民はカラオケ店へ避難`,
          body: [`台風${displayName}の風速は時速${wind}キロに達した。天文台長${official}は屋内待機を呼びかけ、市民の一部はカラオケ店を臨時避難所として利用した。`],
          comment: '外の風より店内の歌声の方が大きい。',
          image: 'UI/news/typhoon.webp',
        },
        {
          headline: `台風${displayName}で道路冠水　シグナル${signal}発令`,
          body: [`台風${displayName}による大雨で複数地区が冠水。天文台長${official}は海岸、地下道、急流に近づかないよう警告した。`],
          comment: '配車アプリにボート項目が必要だ。',
          image: 'UI/news/rainstorm02.webp',
        },
      ]
      : [
        {
          headline: `颱風${displayName}襲香城掛${signal}號風球　市民紛紛到KTV避風`,
          body: [`颱風${displayName}帶來每小時 ${wind} 公里烈風，天文台長${official}呼籲市民留在室內。部分市民將附近KTV當成臨時避風站，一邊等風勢減弱一邊點歌。`],
          comment: '出面風聲大，入面唱歌聲更大。',
          image: 'UI/news/typhoon.webp',
        },
        {
          headline: `颱風${displayName}帶來暴雨水浸　${signal}號風球下多區道路變河道`,
          body: [`颱風${displayName}吹襲期間多區出現水浸，天文台長${official}提醒市民遠離海旁、隧道低窪位置及急流，切勿冒險涉水。`],
          comment: 'call車app係時候加入橡皮艇選項。',
          image: 'UI/news/rainstorm02.webp',
        },
      ];

  return stories.map((story, index) => addForumPost({
    headline: story.headline,
    image: story.image,
    body: story.body,
    quoteSpeakerId: 'observatory_head',
    source: 'local',
    social: {
      likes: 1900 + index * 420,
      laughs: 1100 + index * 260,
      angry: 380 + index * 190,
      commentCount: 1500 + index * 330,
      shares: 2100 + index * 410,
      comments: [
        { author: language === 'en' ? 'Storm Watcher' : language === 'ja' ? '台風ウォッチャー' : '風更追蹤員', text: story.comment },
        { author: official, officialId: 'observatory_head', text: language === 'en' ? `Please remain indoors until Typhoon ${displayName} moves away.` : language === 'ja' ? `台風${displayName}が遠ざかるまで屋内にいてください。` : `颱風${displayName}遠離前，請大家繼續留在室內安全地方。` },
      ],
    },
  }, {
    ...common,
    id: `typhoon-forum-${city.year}-${city.month}-${name}-${index === 0 ? 'ktv' : 'flood'}`,
  })).filter(Boolean);
}

function renderForumHistory(filter = 'all') {
  const list = document.getElementById('forum-history-list');
  const empty = document.getElementById('forum-history-empty');
  if (!list || !empty) return;
  const allPosts = getForumPostsByRecency('all', Number.MAX_SAFE_INTEGER);
  const openPostIds = new Set([...list.querySelectorAll('.forum-thread[open][data-post-id]')].map((thread) => thread.dataset.postId));
  const posts = getForumPostsByRecency(filter, 15);
  const nav = document.getElementById('forum-history-nav');
  nav?.querySelectorAll('[data-forum-filter]').forEach((button) => {
    const buttonFilter = button.dataset.forumFilter;
    const availableCount = buttonFilter === 'all'
      ? allPosts.length
      : allPosts.filter((post) => post.category === buttonFilter).length;
    const count = Math.min(15, availableCount);
    button.classList.toggle('is-active', buttonFilter === filter);
    button.setAttribute('aria-pressed', String(buttonFilter === filter));
    let countNode = button.querySelector('.forum-filter-count');
    if (!countNode) {
      countNode = document.createElement('span');
      countNode.className = 'forum-filter-count';
      button.appendChild(countNode);
    }
    countNode.textContent = `(${count})`;
  });
  empty.hidden = posts.length > 0;
  empty.textContent = filter === 'all'
    ? t('forum.empty')
    : t('forum.emptyCategory', { category: getForumCategoryLabel(filter) });
  list.replaceChildren(...posts.map((post) => {
    const thread = document.createElement('details');
    thread.className = 'forum-thread';
    thread.dataset.postId = post.id;
    thread.open = openPostIds.has(post.id);
    const summary = document.createElement('summary');
    if (post.image) summary.classList.add('has-image');
    const category = document.createElement('span'); category.className = 'forum-thread-category'; category.textContent = getForumCategoryLabel(post.category);
    const title = document.createElement('span'); title.className = 'forum-thread-title'; title.textContent = forumDisplayText(post.headline);
    const stats = document.createElement('span'); stats.className = 'forum-thread-stats'; stats.textContent = `💬 ${post.social?.commentCount || 0}　👁 ${post.social?.shares || 0}`;
    const meta = document.createElement('span'); meta.className = 'forum-thread-meta'; meta.textContent = `${forumDisplayText(post.author)} · ${post.date}`;
    summary.appendChild(category);
    if (post.image) {
      const thumbnail = document.createElement('img');
      thumbnail.className = 'forum-thread-thumb';
      // (a picture with no small copy in UI/news/thumbs shows its full one, rather than a broken one -
      // Norton 2026-12-09: the UFO post's picture would not show on the web)
      thumbnail.addEventListener('error', () => {
        const full = resolveForumImageSrc(post.image);
        if (full && thumbnail.getAttribute('src') !== full) thumbnail.src = full;
      }, { once: true });
      thumbnail.src = resolveForumImageThumbnailSrc(post.image);
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      summary.appendChild(thumbnail);
    }
    summary.append(title, stats, meta);
    const content = document.createElement('div'); content.className = 'forum-thread-content';
    if (post.image) {
      const image = document.createElement('img');
      image.className = 'forum-thread-image';
      image.src = resolveForumImageSrc(post.image);
      image.alt = forumDisplayText(post.headline);
      image.loading = 'lazy';
      content.appendChild(createForumAdLink(post, image));
    }
    (post.body || []).forEach((text) => { const p = document.createElement('p'); p.textContent = forumDisplayText(text); content.appendChild(p); });
    const adLink = createForumAdLink(post);
    if (adLink) content.appendChild(adLink);
    const reaction = document.createElement('div'); reaction.className = 'forum-reactions'; reaction.textContent = `👍 ${post.social?.likes || 0}　😂 ${post.social?.laughs || 0}　😡 ${post.social?.angry || 0}　↗ ${post.social?.shares || 0}　🤡 ${post.social?.clowns || 0}`; content.appendChild(reaction);
    const commentsWrap = document.createElement('div'); commentsWrap.className = 'forum-comments';
    renderForumComments(commentsWrap, post.social?.comments || []);
    content.appendChild(commentsWrap);
    thread.append(summary, content);
    return thread;
  }));
}

function openForumHistory() {
  // Opening the window is the requested foreground action. Keep save migration
  // and optional AI hydration from turning a recoverable data/service error into
  // a menu button that appears to do nothing.
  if (typeof showDialog === 'function') showDialog('forum-history-dialog');

  try {
    syncResolutionHistoryToForum();
  } catch (error) {
    console.warn('[Forum history sync]', error);
  }
  const nav = document.getElementById('forum-history-nav');
  if (nav && nav.dataset.ready !== 'true') {
    nav.dataset.ready = 'true';
    nav.addEventListener('click', (event) => {
      const button = event.target.closest('[data-forum-filter]');
      if (!button) return;
      renderForumHistory(button.dataset.forumFilter || 'all');
    });
  }
  const activeFilter = nav?.querySelector('.is-active[data-forum-filter]')?.dataset.forumFilter || 'all';
  try {
    renderForumHistory(activeFilter);
  } catch (error) {
    console.warn('[Forum history render]', error);
  }

  try {
    const playerSync = syncPlayerForumPosts();
    if (playerSync?.then) {
      playerSync.then((changed) => {
        if (!changed) return;
        try { renderForumHistory(activeFilter); } catch (error) { console.warn('[Forum history render]', error); }
      }).catch((error) => console.warn('[Forum player post sync]', error));
    }
  } catch (error) {
    console.warn('[Forum player post sync]', error);
  }

  try {
    const newsCommentSync = syncPlayerNewsComments();
    if (newsCommentSync?.then) {
      newsCommentSync.then((changed) => {
        if (!changed) return;
        try { renderForumHistory(activeFilter); } catch (error) { console.warn('[Forum history render]', error); }
      }).catch((error) => console.warn('[Forum news comment sync]', error));
    }
  } catch (error) {
    console.warn('[Forum news comment sync]', error);
  }

  try {
    const hydration = hydrateRecentForumAiComments();
    if (hydration?.catch) hydration.catch((error) => console.warn('[Forum history AI comments]', error));
  } catch (error) {
    console.warn('[Forum history AI comments]', error);
  }
}

function announceCouncilBuiltNewspaper() {
  showNewspaperExtra('council_built', { population: (city.population || 0).toLocaleString() });
}

function announceStockExchangeBuiltNewspaper() {
  const hsi = Math.round(Number(city.stockMarket?.hsi ?? HSI_BASE_LEVEL));
  showNewspaperExtra('stock_exchange_built', { hsi: hsi.toLocaleString() });
}

function getIndustrialPolicyForumLocale() {
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  return {
    language,
    category: language === 'en' ? 'City Development' : language === 'ja' ? '都市開発' : '城市發展',
    educationCategory: language === 'en' ? 'Education' : language === 'ja' ? '教育板' : '城中熱話',
    author: language === 'en' ? 'Heung Shing City Desk' : language === 'ja' ? '香城都市デスク' : '香城熱話台',
  };
}

function announceIndustrialBuildingRevitalizationForum(monthIndex = getCityMonthIndex()) {
  const locale = getIndustrialPolicyForumLocale();
  const copy = locale.language === 'en'
    ? {
      headline: 'Industrial revitalization turns factories into party rooms and war-game arenas as commuters rename the district “Mother”',
      body: 'Relaxed operating rules have brought private kitchens, party rooms and war-game venues into industrial buildings. Business is booming, but nearby roads are gridlocked.',
      comment: 'The factory has three party rooms and the road has one permanent traffic jam.',
    }
    : locale.language === 'ja'
      ? {
        headline: '工業ビル活性化でパーティールームとサバゲー場が急増　大渋滞に市民激怒',
        body: '用途規制の緩和により私房菜、パーティールーム、サバゲー施設が相次いで開業したが、周辺道路では深刻な渋滞が発生している。',
        comment: 'ビルは活性化したが、道路は完全に停止した。',
      }
      : {
        headline: '活化工廈政策 工廈變Party Room War Game場 市民塞車塞到媽媽聲 改稱工業區為「老母」',
        body: '政府放寬工廈營運限制後，Party Room、War Game 場及私房菜紛紛進駐。工業區生意暢旺，但附近道路由朝塞到晚。',
        comment: '工廈就活化咗，條路就石化咗。',
      };
  const article = {
    headline: copy.headline,
    image: 'UI/news/revokeIndustrialBuildings.webp',
    body: [copy.body],
    source: 'local',
    social: {
      likes: 2600, laughs: 4100, angry: 2900, commentCount: 3300, shares: 1800,
      comments: [{ author: '工業區返工苦主', text: copy.comment }],
    },
  };
  if (typeof addCityNews === 'function') addCityNews(copy.headline);
  const post = addForumPost(article, {
    id: `industrial-revitalization-${monthIndex}-${city.tick}`,
    category: locale.category,
    author: locale.author,
    outcome: 'policy_enacted',
  });
  if (typeof showResolutionNewspaper === 'function') showResolutionNewspaper(article, post?.id || '');
  return post;
}

function announceStrongCountryAbuseForum(schedule) {
  const locale = getIndustrialPolicyForumLocale();
  const year = Math.floor(Number(schedule?.enactedYear) || Number(city.year) || 1900);
  const copy = locale.language === 'en'
    ? {
      headline: `Heung Shing launches Strong Nation Manufacturing ${year}; “Star Child” Chow Sing-sing wins $2 million for a solar-powered torch`,
      body: 'The Innovation Bureau says the subsidy backs local talent, while forum users question whether the public-funding scaffold has grown larger than the invention.',
      comment: 'A solar torch works best when the sun is already bright enough to see without it.',
    }
    : locale.language === 'ja'
      ? {
        headline: `香城が「強国製造${year}」を開始　太陽光懐中電灯に200万補助、ネットは公金乱用を疑問視`,
        body: '創科当局は地元人材支援だと説明したが、掲示板では発明より助成金の仕組みの方が大きいとの批判が相次いだ。',
        comment: '太陽が出ている時だけ点く懐中電灯なら、懐中電灯は必要なのか。',
      }
      : {
        headline: `香城推出強國製造${year} 星之子周星星發明太陽能電筒 獲創科局二百萬補助 網民質疑雞棚搭太大`,
        body: '創科局表示計劃旨在支持本地新創科技人才，但網民質疑太陽能電筒只在有太陽時先有電，公帑資助規模遠超發明本身。',
        comment: '有太陽嗰陣使乜開電筒？冇太陽嗰陣又充唔到電。',
      };
  const article = {
    headline: copy.headline,
    image: 'UI/news/strongCountry20XX.webp',
    body: [copy.body],
    source: 'local',
    social: {
      likes: 1900, laughs: 5200, angry: 4300, commentCount: 4600, shares: 2700,
      comments: [{ author: '公帑關注組', text: copy.comment }],
    },
  };
  if (typeof addCityNews === 'function') addCityNews(copy.headline);
  const post = addForumPost(article, {
    id: `${schedule.id}-abuse`,
    category: locale.category,
    author: locale.author,
    outcome: 'subsidy_abuse',
  });
  if (typeof showResolutionNewspaper === 'function') showResolutionNewspaper(article, post?.id || '');
  return post;
}

function announceStrongCountryResearchForum(schedule) {
  const locale = getIndustrialPolicyForumLocale();
  const copy = locale.language === 'en'
    ? {
      headline: 'Research investment pays off as Heung Shing scientist Man Sai wins Geneva gold with the “Take Your Life 3000”',
      body: 'The multi-purpose invention impressed judges with an improbable collection of tools, giving the city’s research programme a rare international success.',
      comment: 'The user manual is probably more dangerous than the weapon.',
    }
    : locale.language === 'ja'
      ? {
        headline: '研究投資が成果　香城の科学者・聞西が「命取り3000」でジュネーブ発明金賞',
        body: '多数の機能を一体化した究極発明が審査員を驚かせ、香城の研究開発計画に国際的な成果をもたらした。',
        comment: '武器より取扱説明書の方が危険そうだ。',
      }
      : {
        headline: '科研投資有回報 香城科學家聞西研發出「攞你命3000」終極武器 勇奪日奈瓦發明金獎',
        body: '聞西把多種看似毫無關係的工具合而為一，評審讚揚作品極具想像力，為香城科研界取得罕見國際殊榮。',
        comment: '最強功能應該係令評審唔敢唔畀獎。',
      };
  const article = {
    headline: copy.headline,
    image: 'UI/news/researchAndDevelopment.webp',
    body: [copy.body],
    source: 'local',
    social: {
      likes: 6100, laughs: 3500, angry: 300, commentCount: 2800, shares: 3900,
      comments: [{ author: '香城科研迷', text: copy.comment }],
    },
  };
  if (typeof addCityNews === 'function') addCityNews(copy.headline);
  const post = addForumPost(article, {
    id: `${schedule.id}-research`,
    category: locale.category,
    author: locale.author,
    outcome: 'research_success',
  });
  if (typeof showResolutionNewspaper === 'function') showResolutionNewspaper(article, post?.id || '');
  return post;
}

function maybeAnnounceSecondarySchoolLabExplosion(monthIndex = getCityMonthIndex()) {
  normalizeCityFinanceState();
  if (!hasBuildingType('secondary_school')) return null;
  if (!city.council.forumEventState || typeof city.council.forumEventState !== 'object') {
    city.council.forumEventState = { labExplosionLastMonthIndex: -1 };
  }
  const lastMonth = Number(city.council.forumEventState.labExplosionLastMonthIndex);
  if (Number.isFinite(lastMonth) && lastMonth >= 0 && monthIndex - lastMonth < 12) return null;
  const roll = typeof hashCouncilEffectSeed === 'function'
    ? hashCouncilEffectSeed(`lab-explosion:${city.name}:${monthIndex}`)
    : Math.random();
  if (roll >= 0.08) return null;
  city.council.forumEventState.labExplosionLastMonthIndex = monthIndex;
  // 曾Sir又唔記得咗: an absurd event for 國際笑話中心 (medals.js)
  if (typeof noteMedalForumStory === 'function') noteMedalForumStory('labExplosion');

  const locale = getIndustrialPolicyForumLocale();
  const copy = locale.language === 'en'
    ? {
      headline: 'Laboratory explosion at Hang Tan Secondary School',
      body: 'Teachers evacuated students after a loud blast in the school laboratory. The school says everyone is safe and the cause is under investigation.',
      comment: 'The experiment report now includes a new section called “ceiling damage”.',
    }
    : locale.language === 'ja'
      ? {
        headline: '杏壇中学校の実験室で爆発',
        body: '実験室で大きな爆発音があり、教職員が生徒を避難させた。学校は全員の安全を確認し、原因を調査している。',
        comment: '実験レポートに「天井の損傷」という新しい項目が増えた。',
      }
      : {
        headline: '杏壇中學實驗室爆炸',
        body: '校內實驗室突然傳出巨響，師生隨即疏散。校方表示所有人安全，正調查事故原因及實驗程序。',
        comment: '今次份實驗報告要唔要附埋天花維修報價？',
      };
  if (typeof addCityNews === 'function') addCityNews(copy.headline);
  return addForumPost({
    headline: copy.headline,
    image: 'UI/news/labExplosion.webp',
    body: [copy.body],
    source: 'local',
    social: {
      likes: 700, laughs: 1600, angry: 900, commentCount: 2100, shares: 1200,
      comments: [{ author: '杏壇學生家長', text: copy.comment }],
    },
  }, {
    id: `lab-explosion-${monthIndex}`,
    category: locale.educationCategory,
    author: locale.author,
    outcome: 'school_incident',
  });
}

function getAnnualFortuneWeights(snapshot = {}) {
  const clampValue = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
  const economyIndex = clampValue(snapshot.economyIndex ?? 50, 0, 100);
  const economyStress = clampValue((50 - economyIndex) / 50, -0.60, 0.80);
  const stockCrashStress = snapshot.stockCrashActive ? 0.55 : 0;
  const epidemicStress = clampValue(clampValue(snapshot.epidemicSeverity, 0, 1) * 0.65, 0, 0.65);
  const totalStress = clampValue(economyStress + stockCrashStress + epidemicStress, -0.60, 1.40);
  const upper = clampValue(0.36 - 0.07 * totalStress, 0.25, 0.42);
  const lower = clampValue(0.18 + 0.08 * totalStress, 0.10, 0.30);
  return { upper, middle: 1 - upper - lower, lower, totalStress };
}

function selectAnnualFortune(weights, gradeRoll, fortuneRoll, recentFortuneIds = []) {
  const fortunes = Array.isArray(ANNUAL_FORTUNE_DATABASE?.fortunes)
    ? ANNUAL_FORTUNE_DATABASE.fortunes
    : [];
  if (!fortunes.length) return null;
  const roll = Math.max(0, Math.min(0.999999999, Number(gradeRoll) || 0));
  const grade = roll < weights.upper
    ? 'upper'
    : roll < weights.upper + weights.middle ? 'middle' : 'lower';
  const recentIds = new Set(Array.isArray(recentFortuneIds) ? recentFortuneIds : []);
  const gradeFortunes = fortunes.filter((fortune) => fortune.grade === grade);
  const candidates = gradeFortunes.filter((fortune) => !recentIds.has(fortune.id));
  const pool = candidates.length ? candidates : gradeFortunes;
  if (!pool.length) return null;
  const candidateRoll = Math.max(0, Math.min(0.999999999, Number(fortuneRoll) || 0));
  return pool[Math.floor(candidateRoll * pool.length)];
}

function getAnnualFortuneOfficialName(officialId, fallback) {
  const definition = typeof getCouncilOfficialDefinition === 'function'
    ? getCouncilOfficialDefinition(officialId)
    : null;
  if (!definition) return fallback;
  if (typeof getCouncilOfficialDisplayName === 'function') return getCouncilOfficialDisplayName(definition);
  return city.council?.customNames?.[officialId] || getCouncilPlayerMayorName(definition) || (typeof t === 'function' ? t(definition.nameKey) : fallback);
}

function maybeAnnounceAnnualCityFortune(monthIndex = getCityMonthIndex()) {
  normalizeCityFinanceState();
  // drawn at New Year (年初二/三): the month 正月初一 falls in (festival-calendar.js), else January
  const fortuneMonth = typeof getLunarFestivalDate === 'function' ? (getLunarFestivalDate('newYear', city.year)?.month ?? 1) : 1;
  if (Number(city.month) !== fortuneMonth) return null;
  if (!hasBuildingType('heritage_temple') && !hasBuildingType('grand_temple')) return null;
  if (!city.council.annualFortuneState || typeof city.council.annualFortuneState !== 'object') {
    city.council.annualFortuneState = { lastDrawYear: -1, recentFortuneIds: [], history: [] };
  }
  const state = city.council.annualFortuneState;
  const year = Math.floor(Number(city.year) || 0);
  if (Number(state.lastDrawYear) === year) return null;

  const snapshot = {
    economyIndex: typeof getCityEconomyIndex === 'function' ? getCityEconomyIndex() : 50,
    stockCrashActive: !!city.stockMarket?.crash?.active,
    epidemicSeverity: Math.max(0, Math.min(1, Number(city.epidemicSeverity) || 0)),
  };
  const weights = getAnnualFortuneWeights(snapshot);
  const seedPrefix = `annual-fortune:${city.name || 'heung-shing'}:${year}`;
  const gradeRoll = typeof hashCouncilEffectSeed === 'function'
    ? hashCouncilEffectSeed(`${seedPrefix}:grade`)
    : Math.random();
  const fortuneRoll = typeof hashCouncilEffectSeed === 'function'
    ? hashCouncilEffectSeed(`${seedPrefix}:fortune`)
    : Math.random();
  const fortune = selectAnnualFortune(weights, gradeRoll, fortuneRoll, state.recentFortuneIds);
  if (!fortune) return null;

  const postId = `annual-fortune-${year}`;
  state.lastDrawYear = year;
  state.recentFortuneIds = [...(Array.isArray(state.recentFortuneIds) ? state.recentFortuneIds : []), fortune.id].slice(-3);
  state.history = [...(Array.isArray(state.history) ? state.history : []), {
    year,
    fortuneId: fortune.id,
    grade: fortune.grade,
    economyIndex: snapshot.economyIndex,
    stockCrashActive: snapshot.stockCrashActive,
    epidemicSeverity: snapshot.epidemicSeverity,
    postId,
  }].slice(-10);

  // 台灣中文: the lines of the fortune in Taiwan Chinese as the post is written (zh-tw.js has them)
  const fz = (text) => (typeof zhTextFor === 'function' && typeof getCurrentLanguage === 'function' ? zhTextFor(getCurrentLanguage(), text) : text);
  const cultureName = getAnnualFortuneOfficialName('culture_head', '康文署署長');
  const governmentName = getAnnualFortuneOfficialName(
    fortune.governmentInterpretation?.officialId,
    fortune.governmentInterpretation?.officialNameZh || '政府官員',
  );
  const originalGovernmentName = fortune.governmentInterpretation?.officialNameZh || '';
  const governmentText = originalGovernmentName
    ? fz(String(fortune.governmentInterpretation?.textZh || '')).split(originalGovernmentName).join(governmentName)
    : fz(String(fortune.governmentInterpretation?.textZh || ''));
  const poemText = (fortune.poem || []).join('；');
  const imageByGrade = {
    upper: 'UI/news/lunarYearGoodLuck.webp',
    middle: 'UI/news/lunarYearMediumLuck.webp',
    lower: 'UI/news/lunarYearBadLuck.webp',
  };
  const headline = `【香城新春求籤】${cultureName}為全城求得第${fortune.number}籤「${fortune.titleZh}」${fortune.gradeZh}　政府與廟祝祥叔各自解籤`;
  const article = {
    headline,
    image: imageByGrade[fortune.grade],
    body: [
      `香城新年求籤儀式今早在廟內舉行，${cultureName}代表全城市民抽出第${fortune.number}籤「${fortune.titleZh}」，屬${fortune.gradeZh}。`,
      `籤文：${poemText}`,
      `政府解籤｜${governmentText}`,
      `廟祝解籤｜${fz(fortune.templeKeeperInterpretation?.textZh || '')}`,
    ],
    source: 'local',
    social: {
      likes: fortune.grade === 'upper' ? 4600 : fortune.grade === 'middle' ? 2800 : 1900,
      laughs: fortune.grade === 'lower' ? 5200 : 3100,
      angry: fortune.grade === 'lower' ? 2300 : 500,
      commentCount: fortune.grade === 'lower' ? 4100 : 2600,
      shares: 1800,
      comments: (fortune.forumResponses || []).slice(0, 3).map((comment) => ({
        author: comment.author,
        text: fz(comment.textZh),
      })),
    },
  };

  if (fortune.grade === 'upper' && typeof addCouncilTemporaryEffect === 'function') {
    addCouncilTemporaryEffect(postId, 3, { attractiveness: 2, happiness: 0.005 }, 'upper');
  } else if (fortune.grade === 'lower' && typeof addCouncilTemporaryEffect === 'function') {
    addCouncilTemporaryEffect(postId, 3, { tourism: 3, ridicule: 2 }, 'lower');
  }
  if (typeof addCityNews === 'function') addCityNews(headline);
  city.lastForumMonthIndex = monthIndex;
  return addForumPost(article, {
    id: postId,
    category: '城中熱話',
    author: '香城新春求籤直播台',
    outcome: `annual_fortune_${fortune.grade}`,
    year,
    month: 1,
  });
}

function announceStockMarketCrash(crash = city.stockMarket?.crash) {
  if (!crash) return null;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const opening = Math.max(1, Math.round(Number(crash.openingHsi) || HSI_BASE_LEVEL)).toLocaleString();
  const closing = Math.max(1, Math.round(Number(crash.closingHsi) || HSI_BASE_LEVEL)).toLocaleString();
  const pointsLost = Math.max(0, Math.round((Number(crash.openingHsi) || 0) - (Number(crash.closingHsi) || 0))).toLocaleString();
  const percent = Math.round((Number(crash.severity) || 0) * 100);
  const duration = Math.max(1, Math.floor(Number(crash.monthsLeft) || 1));
  const variant = Math.max(0, Math.floor(Number(crash.newsVariant) || 0)) % 5;
  const triggerLabels = {
    zhHant: { epidemic: '疫情升溫', pollution: '污染惡化', unemployment: '失業壓力', fiscal: '公共財政轉差', bear: '外圍熊市', market: '市場恐慌' },
    en: { epidemic: 'an epidemic surge', pollution: 'worsening pollution', unemployment: 'unemployment pressure', fiscal: 'fiscal deterioration', bear: 'a wider bear market', market: 'market panic' },
    ja: { epidemic: '感染症の拡大', pollution: '汚染悪化', unemployment: '失業圧力', fiscal: '財政悪化', bear: '世界的な弱気相場', market: '市場パニック' },
  };
  const trigger = (triggerLabels[language] ?? triggerLabels.zhHant)[crash.trigger] || triggerLabels.zhHant.market;

  const zhHeadlines = [
    `股災！恆指一日由 ${opening} 點瀉至 ${closing} 點`,
    '投資失敗的人排隊上股票交易所天台「乘涼」',
    `香城股市蒸發 ${pointsLost} 點　丁蟹：技術性調整`,
    `金融科技股全線崩跌　恆指單日挫 ${percent}%`,
    '券商叫股民保持冷靜　網民：冷靜都想停牌',
  ];
  const zhBodies = [
    `香城恆指由開市 ${opening} 點急跌至收市 ${closing} 點，單日跌幅達 ${percent}%。市場人士認為${trigger}觸發連鎖拋售，弱勢可能持續約 ${duration} 個月。`,
    `股災令大量投資者損失慘重，有網民笑稱股票交易所天台突然成為熱門「乘涼」地點。交易所呼籲市民不要前往危險位置，並指市場仍會正常運作。`,
    `恆指一日蒸發 ${pointsLost} 點，金融、科技及地產股成為跌市重災區。股民丁蟹接受訪問時堅持表示：「只是技術性調整，不要怕。」`,
    `受${trigger}影響，市場出現恐慌性沽售，恆指收報 ${closing} 點。分析預計波動將延續約 ${duration} 個月，短期內企業融資及商業信心均會受壓。`,
    `多間券商在指數暴跌 ${percent}% 後呼籲投資者保持冷靜，但香城討論區最熱門留言是：「而家唯一冇停牌嘅資產，就係冷靜。」`,
  ];
  const enHeadlines = [
    `Market crash sends HSI from ${opening} to ${closing} in one day`,
    'Failed investors joke about queueing on the Stock Exchange rooftop',
    `HSI loses ${pointsLost} points as Ding Hai calls it “technical”`,
    `Finance and technology shares collapse; index falls ${percent}%`,
    'Brokers urge calm; forum users ask whether calm can be suspended',
  ];
  const enBodies = [
    `The HSI plunged from ${opening} at the open to ${closing} at the close, a ${percent}% one-day fall. ${trigger} helped trigger forced selling, with weakness expected for about ${duration} months.`,
    `Heavy losses prompted dark jokes about investors queueing on the Stock Exchange rooftop “for fresh air”. The Exchange urged residents to avoid dangerous areas.`,
    `The index erased ${pointsLost} points as finance, technology and property shares led the fall. Investor Ding Hai insisted: “It is only a technical correction. Do not panic.”`,
    `Panic selling linked to ${trigger} pushed the HSI down to ${closing}. Analysts expect elevated volatility for roughly ${duration} months.`,
    `Brokers appealed for calm after the ${percent}% rout. The forum’s top reply asked whether calm was the only asset not yet suspended.`,
  ];
  const jaHeadlines = [
    `株価暴落、ハンセン指数は一日で${opening}から${closing}へ`,
    '投資家が証券取引所の屋上で「涼む」と冗談',
    `指数${pointsLost}ポイント消失、丁蟹氏「テクニカル調整」`,
    `金融・ハイテク株が全面安、指数${percent}%下落`,
    '証券会社が冷静さを要請、掲示板は「冷静も取引停止？」',
  ];
  const jaBodies = [
    `ハンセン指数は始値${opening}から終値${closing}へ急落し、一日で${percent}%下落した。${trigger}が売りを加速させ、弱気局面は約${duration}か月続く見通し。`,
    `巨額損失を受け、投資家が証券取引所の屋上で「涼む」ため列を作るとの冗談が拡散。取引所は危険な場所へ行かないよう呼びかけた。`,
    `金融・ハイテク・不動産株が売られ、指数は${pointsLost}ポイント消失。投資家の丁蟹氏は「単なるテクニカル調整。恐れる必要はない」と述べた。`,
    `${trigger}によるパニック売りで指数は${closing}に下落。高い変動率は約${duration}か月続く可能性がある。`,
    `${percent}%の急落後、証券会社は冷静な対応を要請。掲示板の人気コメントは「冷静さも取引停止になるのか」だった。`,
  ];
  const headlines = language === 'en' ? enHeadlines : language === 'ja' ? jaHeadlines : zhHeadlines;
  const bodies = language === 'en' ? enBodies : language === 'ja' ? jaBodies : zhBodies;
  const comments = language === 'en'
    ? [
      { author: 'Ding Hai', text: 'It is only a technical correction. Do not panic.' },
      { author: 'Rooftop Breeze Concern Group', text: 'Please remain on the ground floor and look after one another.' },
    ]
    : language === 'ja'
      ? [
        { author: '丁蟹', text: '単なるテクニカル調整です。恐れる必要はありません。' },
        { author: '屋上涼風関注組', text: '屋上へ行かず、地上で互いに見守りましょう。' },
      ]
      : [
        { author: '股民丁蟹', text: '只是技術性調整，不要怕。最緊要坐穩扶好。' },
        { author: '天台乘涼關注組', text: '講笑還講笑，大家唔好去危險地方，輸錢都要安全返屋企。' },
      ];

  const primaryVariant = [0, 2, 3, 4][variant % 4];
  const primaryPost = addForumPost({
    headline: headlines[primaryVariant],
    image: 'UI/news/stockMarketShock.webp',
    body: [bodies[primaryVariant], bodies[(primaryVariant + 2) % bodies.length]],
    source: 'local',
    social: {
      likes: 2600 + primaryVariant * 311,
      laughs: 1800 + primaryVariant * 227,
      angry: 4200 + primaryVariant * 419,
      commentCount: 3100 + primaryVariant * 283,
      shares: 1700 + primaryVariant * 193,
      comments,
    },
  }, {
    id: `stock-crash-${crash.startedYear}-${crash.startedMonth}`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'crash',
  });
  addForumPost({
    headline: headlines[1],
    image: 'UI/news/stockMarketShock2.webp',
    body: [bodies[1], bodies[2]],
    source: 'local',
    social: {
      likes: 3100 + variant * 271,
      laughs: 4200 + variant * 337,
      angry: 2800 + variant * 229,
      commentCount: 3600 + variant * 311,
      shares: 2300 + variant * 197,
      comments,
    },
  }, {
    id: `stock-crash-${crash.startedYear}-${crash.startedMonth}-rooftop`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'crash',
  });
  return primaryPost;
}

// Fired from buyGovernmentStock() (sim-economy.js) when the government buys
// a notably large position while a crash is active - framed as a real
// market-rescue intervention, echoing Hong Kong's 1998 Exchange Fund
// blue-chip buying spree during the Asian Financial Crisis.
function announceGovernmentMarketIntervention(trade) {
  if (!trade) return null;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const symbol = String(trade.symbol || '');
  const cost = `$${Math.round(Number(trade.cost) || 0).toLocaleString()}`;
  const priceText = Number(trade.newPrice ?? 0).toFixed(2);

  const zhHeadlines = [
    `金管局出手！動用外匯基金掃入 ${symbol} 護盤`,
    `打大鱷？政府罕有入市力撐股市`,
  ];
  const zhBodies = [
    `香城金融管理局今日動用庫房資金，斥資 ${cost} 增持藍籌股 ${symbol}，市場解讀為官方出手護盤救市之舉，股價其後回升至 ${priceText} 元。`,
    `面對股市持續尋底，金管局宣布入市買入 ${symbol}，掃貨金額達 ${cost}。分析員形容做法似足1998年亞洲金融風暴期間嘅入市干預。`,
  ];
  const enHeadlines = [
    `Monetary Authority steps in: buys ${symbol} to defend the market`,
    'Fighting the bears? Government makes a rare market intervention',
  ];
  const enBodies = [
    `The Heung Shing Monetary Authority spent ${cost} of treasury funds buying blue-chip ${symbol} today, seen as a rescue intervention. The stock has since recovered to $${priceText}.`,
    `As the market kept sliding, the Authority bought ${symbol} worth ${cost}. Analysts compared it to the 1998 Exchange Fund intervention during the Asian Financial Crisis.`,
  ];
  const jaHeadlines = [
    `金融管理局が介入！外貨準備基金で${symbol}を買い支え`,
    '対ヘッジファンド？政府が異例の市場介入',
  ];
  const jaBodies = [
    `香城金融管理局は本日、財源${cost}を投じて優良株${symbol}を買い増した。市場は救済介入と受け止め、株価は${priceText}ドルまで回復した。`,
    `下落が続く相場に対し、金融管理局は${symbol}を${cost}分買い入れたと発表。1998年アジア通貨危機時の為替基金介入を彷彿とさせると分析されている。`,
  ];
  const headlines = language === 'en' ? enHeadlines : language === 'ja' ? jaHeadlines : zhHeadlines;
  const bodies = language === 'en' ? enBodies : language === 'ja' ? jaBodies : zhBodies;
  const comments = language === 'en'
    ? [
      { author: 'Ding Hai', text: 'With the government backing it, this beats us retail investors any day.' },
      { author: 'Finance Forum Regular', text: 'Rescue or just propping it up? We will know once they sell.' },
    ]
    : language === 'ja'
      ? [
        { author: '丁蟹', text: '政府が支えてくれるなら、個人投資家より安心だ。' },
        { author: '金融板の住人', text: '救済か下支えか、売却するまで分からないね。' },
      ]
      : [
        { author: '股民丁蟹', text: '有政府撐腰，梗係穩陣過我哋啲散戶啦。' },
        { author: '財經台常客', text: '究竟呢鋪係救市定係托市，睇下之後幾時沽貨先知。' },
      ];
  const variant = Math.floor(Math.random() * headlines.length);

  return addForumPost({
    headline: headlines[variant],
    image: 'UI/news/gainStockMarket.webp',
    body: [bodies[variant], bodies[(variant + 1) % bodies.length]],
    source: 'local',
    social: {
      likes: 3400 + variant * 281,
      laughs: 900 + variant * 133,
      angry: 600 + variant * 91,
      commentCount: 2200 + variant * 197,
      shares: 1500 + variant * 149,
      comments,
    },
  }, {
    id: `gov-intervention-${city.year}-${city.month}-${city.tick}-${symbol}`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'intervention',
  });
}

// Fired from buyGovernmentStock() (sim-economy.js) for a large purchase made
// outside an active crash - a routine but still notable show of confidence,
// not a "rescue", so it gets its own calmer headline instead of the crisis
// framing used by announceGovernmentMarketIntervention.
function announceGovernmentLargeBuy(trade) {
  if (!trade) return null;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const symbol = String(trade.symbol || '');
  const cost = `$${Math.round(Number(trade.cost) || 0).toLocaleString()}`;
  const priceText = Number(trade.newPrice ?? 0).toFixed(2);

  const zhHeadlines = [
    `金管局大手掃入 ${symbol}　動用 ${cost}`,
    `政府增持 ${symbol}　市場揣測背後用意`,
  ];
  const zhBodies = [
    `香城金融管理局今日大手買入 ${symbol}，涉及金額 ${cost}，股價其後報 ${priceText} 元。市場人士對官方動向意見不一，有指純屬長線投資。`,
    `金管局動用庫房資金 ${cost} 增持 ${symbol}，屬近期少見嘅大手买入。分析員指現時市況平穩，估計政府係睇好呢隻股份嘅長遠前景。`,
  ];
  const enHeadlines = [
    `Monetary Authority makes a large ${symbol} purchase worth ${cost}`,
    `Government adds to its ${symbol} stake, motives debated`,
  ];
  const enBodies = [
    `The Heung Shing Monetary Authority bought ${cost} worth of ${symbol} today, with the stock now trading at $${priceText}. Analysts are split on whether this is a long-term investment.`,
    `The Authority spent ${cost} of treasury funds adding to its ${symbol} position, a rare move outside crisis conditions. Analysts read it as a vote of confidence in the stock's outlook.`,
  ];
  const jaHeadlines = [
    `金融管理局が${symbol}を大量購入、${cost}を投じる`,
    `政府が${symbol}の保有を増やす、その意図に憶測`,
  ];
  const jaBodies = [
    `香城金融管理局は本日${symbol}を${cost}分購入し、株価は${priceText}ドルとなった。市場の見方は分かれており、長期投資との声もある。`,
    `金融管理局は財源${cost}を投じて${symbol}の保有を増やした。危機時以外での大量購入は珍しく、同銘柄の先行きへの自信の表れとみる分析もある。`,
  ];
  const headlines = language === 'en' ? enHeadlines : language === 'ja' ? jaHeadlines : zhHeadlines;
  const bodies = language === 'en' ? enBodies : language === 'ja' ? jaBodies : zhBodies;
  const comments = language === 'en'
    ? [
      { author: 'Finance Forum Regular', text: 'No crisis this time, so what is the Authority buying for?' },
      { author: 'Ding Hai', text: 'Following the government into a stock has never gone wrong for me.' },
    ]
    : language === 'ja'
      ? [
        { author: '金融板の住人', text: '今回は危機でもないのに、なぜ買うのだろう。' },
        { author: '丁蟹', text: '政府について行って損したことはない。' },
      ]
      : [
        { author: '財經台網民', text: '今次又冇股災，政府買嚟做咩？' },
        { author: '股民丁蟹', text: '跟住政府買貨，我未輸過。' },
      ];
  const variant = Math.floor(Math.random() * headlines.length);

  return addForumPost({
    headline: headlines[variant],
    image: 'UI/news/gainStockMarket.webp',
    body: [bodies[variant], bodies[(variant + 1) % bodies.length]],
    source: 'local',
    social: {
      likes: 2100 + variant * 191,
      laughs: 700 + variant * 97,
      angry: 300 + variant * 53,
      commentCount: 1400 + variant * 121,
      shares: 900 + variant * 89,
      comments,
    },
  }, {
    id: `gov-large-buy-${city.year}-${city.month}-${city.tick}-${symbol}`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'large-buy',
  });
}

// Fired from sellGovernmentStock() (sim-economy.js) when a sale realizes a
// notably large gain or loss - lets the forum react to the Monetary
// Authority's own trading record, good or bad.
function announceGovernmentTradingProfit(trade) {
  if (!trade) return null;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const symbol = String(trade.symbol || '');
  const gain = `$${Math.round(Number(trade.gain) || 0).toLocaleString()}`;

  const zhHeadlines = [
    `金管局沽貨獲利！帳面勁賺 ${gain}`,
    `政府投資有道　拋售 ${symbol} 賺 ${gain}`,
  ];
  const zhBodies = [
    `金管局今日沽出所持 ${symbol} 股份，帳面實現盈利 ${gain}，市場對官方投資眼光表示讚賞。`,
    `政府沽貨套現，${symbol} 一役帳面獲利 ${gain}。有議員建議將收益撥入公共開支儲備。`,
  ];
  const enHeadlines = [
    `Authority books a profit! ${gain} realized gain`,
    `Smart timing: government sells ${symbol} for ${gain} gain`,
  ];
  const enBodies = [
    `The Monetary Authority sold its ${symbol} position today for a realized gain of ${gain}, drawing praise for its market timing.`,
    `The government cashed out of ${symbol} with a ${gain} profit. Some councillors suggested channeling the gain into public spending reserves.`,
  ];
  const jaHeadlines = [
    `金融管理局が利益確定！実現益${gain}`,
    `絶妙のタイミング　政府が${symbol}を売却し${gain}の利益`,
  ];
  const jaBodies = [
    `金融管理局は本日${symbol}を売却し、実現益${gain}を計上した。市場からは投資眼を評価する声が上がっている。`,
    `政府は${symbol}を売却し${gain}の利益を確保。一部議員は公共支出予算への充当を提案した。`,
  ];
  const headlines = language === 'en' ? enHeadlines : language === 'ja' ? jaHeadlines : zhHeadlines;
  const bodies = language === 'en' ? enBodies : language === 'ja' ? jaBodies : zhBodies;
  const comments = language === 'en'
    ? [
      { author: 'Finance Forum Regular', text: 'Turns out the government can trade too - maybe write a book about it.' },
      { author: 'Treasury Spokesperson', text: 'The proceeds will go toward public spending.' },
    ]
    : language === 'ja'
      ? [
        { author: '金融板の住人', text: '政府も株取引が上手いとは。本でも出版してほしい。' },
        { author: '財政局スポークスパーソン', text: '得た利益は公共支出に充てられます。' },
      ]
      : [
        { author: '財經台網民', text: '原來政府都識炒股，不如出書教下我哋。' },
        { author: '財政局發言人', text: '呢筆收益會用作公共開支，回饋市民。' },
      ];
  const variant = Math.floor(Math.random() * headlines.length);

  return addForumPost({
    headline: headlines[variant],
    image: 'UI/news/gainStockMarket.webp',
    body: [bodies[variant], bodies[(variant + 1) % bodies.length]],
    source: 'local',
    social: {
      likes: 4100 + variant * 313,
      laughs: 1200 + variant * 151,
      angry: 200 + variant * 41,
      commentCount: 1800 + variant * 163,
      shares: 2100 + variant * 179,
      comments,
    },
  }, {
    id: `gov-profit-${city.year}-${city.month}-${city.tick}-${symbol}`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'profit',
  });
}

function announceGovernmentTradingLoss(trade) {
  if (!trade) return null;
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  const symbol = String(trade.symbol || '');
  const loss = `$${Math.round(Number(trade.loss) || 0).toLocaleString()}`;

  const zhHeadlines = [
    `護盤蝕錢！金管局沽貨勁蝕 ${loss}`,
    `托市未見效　政府帳面損失 ${loss}`,
  ];
  const zhBodies = [
    `金管局沽出 ${symbol} 持股，帳面錄得虧損 ${loss}，有議員質疑動用公帑入市嘅決定，要求交代風險管理機制。`,
    `政府沽售 ${symbol} 帳面蝕 ${loss}，網民質疑護盤成效，財政局回應指投資本身存在風險，會檢討相關機制。`,
  ];
  const enHeadlines = [
    `Rescue backfires! Authority books a ${loss} loss on ${symbol}`,
    `Government treasury takes a ${loss} hit propping up the market`,
  ];
  const enBodies = [
    `The Monetary Authority sold its ${symbol} position at a realized loss of ${loss}. Some councillors questioned the decision to use public funds and called for a review of risk controls.`,
    `The government's ${symbol} sale locked in a ${loss} loss. Residents questioned whether the intervention worked; the Treasury said all investments carry risk and it would review the process.`,
  ];
  const jaHeadlines = [
    `買い支え失敗！金融管理局が${symbol}で${loss}の損失`,
    `市場介入が裏目に　政府財源に${loss}の打撃`,
  ];
  const jaBodies = [
    `金融管理局は${symbol}を売却し、実現損失${loss}を計上した。一部議員は公金投入の判断を疑問視し、リスク管理体制の説明を求めた。`,
    `政府の${symbol}売却により${loss}の損失が確定。市民から介入の効果を疑う声が上がり、財政局はリスクの存在を認めつつ手続きを見直すとした。`,
  ];
  const headlines = language === 'en' ? enHeadlines : language === 'ja' ? jaHeadlines : zhHeadlines;
  const bodies = language === 'en' ? enBodies : language === 'ja' ? jaBodies : zhBodies;
  const comments = language === 'en'
    ? [
      { author: 'Opposition Councillor', text: 'How many schools could that money have built instead?' },
      { author: 'Finance Forum Regular', text: 'What goes up must come down - even for the government.' },
    ]
    : language === 'ja'
      ? [
        { author: '野党議員', text: 'その金額があれば学校が何校建てられただろうか。' },
        { author: '金融板の住人', text: '政府でも損する時は損するものだ。' },
      ]
      : [
        { author: '反對派議員', text: '呢筆錢本來可以起幾多間學校？' },
        { author: '財經台網民', text: '出嚟行預咗要還，政府都唔例外。' },
      ];
  const variant = Math.floor(Math.random() * headlines.length);

  return addForumPost({
    headline: headlines[variant],
    image: 'UI/news/governmentLostInStock.webp',
    body: [bodies[variant], bodies[(variant + 1) % bodies.length]],
    source: 'local',
    social: {
      likes: 1400 + variant * 131,
      laughs: 2100 + variant * 179,
      angry: 3600 + variant * 271,
      commentCount: 3300 + variant * 241,
      shares: 1900 + variant * 163,
      comments,
    },
  }, {
    id: `gov-loss-${city.year}-${city.month}-${city.tick}-${symbol}`,
    category: language === 'en' ? 'Finance' : language === 'ja' ? '金融板' : '財經台',
    author: language === 'en' ? 'Heung Shing Finance Desk' : language === 'ja' ? '香城金融デスク' : '香城財經台',
    outcome: 'loss',
  });
}

// Fired once by checkSpecialBuildingUnlockNotices() (city-state.js) the first
// time a special building's population/policy threshold is crossed — lets the
// ticker and forum tell the player something new just became buildable.
function getLandmarkToolRowLabelKey(buildingType) {
  if (buildingType === 'science_park') return 'building.sciencePark';
  const camelKey = buildingType === HARBOR_BUILDING_TYPE
    ? 'harbor'
    : String(buildingType).replace(/_([a-z])/g, (_, c) => c.toUpperCase());
  return `toolRow.${camelKey}`;
}

const BUILDING_UNLOCK_SPEAKER_IDS = Object.freeze({
  legislative_council: 'councillor_democracy',
  stock_exchange: 'councillor_business',
  heritage_temple: 'councillor_religion',
  grand_temple: 'councillor_religion',
  heritage_church: 'councillor_religion',
  buddha_statue: 'councillor_religion',
  cultural_center: 'councillor_tourism',
  walled_city_park: 'councillor_tourism',
  space_museum: 'councillor_liberty',
  exhibition_center: 'councillor_business',
  indoor_coliseum: 'councillor_tourism',
  murray_house: 'councillor_tourism',
  ocean_park: 'councillor_tourism',
  football_stadium: 'councillor_tourism',
  racecourse: 'councillor_tourism',
  wetland_park: 'councillor_tourism',
  airport: 'councillor_business',
  container_port: 'councillor_business',
  science_park: 'councillor_liberty',
});

function getBuildingUnlockSpeaker(buildingType) {
  const official = typeof getCouncilOfficialDefinition === 'function'
    ? getCouncilOfficialDefinition(BUILDING_UNLOCK_SPEAKER_IDS[buildingType])
    : null;
  return official ? t(official.nameKey) : t('news.unlockSpeaker.citizen');
}

function getBuildingUnlockAnnouncementReason(buildingType) {
  if (buildingType === 'science_park') return 'education';
  if (buildingType === 'legislative_council') return 'population';
  if (buildingType === 'stock_exchange') return 'policy';
  const rule = SPECIAL_BUILDING_UNLOCKS?.[buildingType];
  if (rule?.requiresResolution) return 'resolution';
  if (rule?.requiresPolicy) return 'policy';
  if (rule?.unlockAttractiveness && rule?.unlockPopulation) return 'development';
  if (rule?.unlockAttractiveness) return 'attractiveness';
  if (rule?.unlockPopulation) return 'population';
  return 'development';
}

function announceLandmarkUnlockNotice(buildingType, reason = '') {
  const name = t(getLandmarkToolRowLabelKey(buildingType));
  const cityName = city.name || getDefaultCityName();
  const speaker = getBuildingUnlockSpeaker(buildingType);
  const announcementReason = reason || getBuildingUnlockAnnouncementReason(buildingType);
  if (typeof queueLandmarkTickerNotice === 'function') {
    queueLandmarkTickerNotice(t(`news.urgent.buildingUnlocked.${announcementReason}`, {
      city: cityName,
      building: name,
      speaker,
    }));
  }
  addForumPost({
    headline: t('forum.landmarkUnlocked.headline', { building: name }),
    body: [t('forum.landmarkUnlocked.body', { city: cityName, building: name, speaker })],
    source: 'local',
  }, { category: '城市發展' });
}

function initializeHeungShingSimulatorAdForum() {
  const language = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'zhHant';
  if (language === 'en') {
    addForumPost({
      headline: '[Advertisement] Heung Shing Simulator - Build Your Dream City!',
      image: 'UI/news/heungShingSimulatorAd.webp',
      body: ['Ever dreamed of managing your own city? Heung Shing Simulator lets you build, grow, and lead a thriving metropolis. Download now and experience city planning like never before!'],
      source: 'commercial',
      social: {
        likes: 2400,
        laughs: 180,
        angry: 45,
        commentCount: 156,
        shares: 890,
        comments: [
          { author: 'City Planner', text: 'Finally someone made it. Better than the real government\'s planning.' },
          { author: 'Budget Critic', text: 'At least in the game you can actually control where money goes. Try that IRL lol' },
          { author: 'Gamer Kid', text: 'This is more fun than actual politics, no cap.' },
        ],
      },
    }, { id: 'ad-heung-shing-sim-forum', category: '城中熱話' });
  } else if (language === 'ja') {
    addForumPost({
      headline: '【広告】香城シミュレーター - あなたの街を作ろう！',
      image: 'UI/news/heungShingSimulatorAd.webp',
      body: ['あなたの理想の都市を作ってみませんか？香城シミュレーターで、街を建設し、発展させ、リードできます。今ダウンロードして、都市計画を体験しましょう！'],
      source: 'commercial',
      social: {
        likes: 2400,
        laughs: 180,
        angry: 45,
        commentCount: 156,
        shares: 890,
        comments: [
          { author: '都市計画家', text: 'やっと来たか。現実の政治よりマシだな。' },
          { author: '予算批評家', text: 'ゲーム内では金の流れがわかる。実際はどこへ消える？' },
          { author: 'ゲーマー小僧', text: 'リアル政治より面白い。ノーキャップ。' },
        ],
      },
    }, { id: 'ad-heung-shing-sim-forum-ja', category: '城中熱話' });
  } else {
    addForumPost({
      headline: '【廣告】香城模擬器 - 建設你個夢想香城！',
      image: 'UI/news/heungShingSimulatorAd.webp',
      body: ['想過做香城市長嗎？香城模擬器俾你設計、管理、發展一個繁榮都市。立即下載，體驗做市長既滋味啦！'],
      source: 'commercial',
      social: {
        likes: 2400,
        laughs: 180,
        angry: 45,
        commentCount: 156,
        shares: 890,
        comments: [
          { author: '城市規劃師', text: '終於等到。比真實嘅政策好得多。' },
          { author: '財務評論員', text: '遊戲度預算去向清楚。真實個呢？錢去咗邊度呀。' },
          { author: '打機小子', text: '比真實政治好玩一百倍。無啦啦。' },
        ],
      },
    }, { id: 'ad-heung-shing-sim-forum-zh', category: '城中熱話' });
  }
}

function openDiscussionForum() {
  if (typeof openForumHistory === 'function') {
    openForumHistory();
  }
}

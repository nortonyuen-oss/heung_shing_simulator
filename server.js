// City Builder - Express + SQLite backend
// Run: npm install && node server.js
// Then open http://localhost:3000

const express = require('express');
const path = require('path');
const fs = require('fs');
const { createCoastalWeatherService } = require('./coastal-weather-service');
const { openGameDatabase } = require('./db');
const { generateOllamaNews, generateOllamaCouncilNews, generateOllamaForumComments, getOllamaStatus } = require('./ai-news-provider');
const {
  createEncryptedFileAiNewsSettingsStore,
  normalizeAiNewsConfig,
} = require('./ai-news-settings-store');

const DEFAULT_PORT = process.env.PORT || 3000;
// Same "renderer never talks to the external host directly" posture as the Ollama proxy below:
// the citizen-forum Worker is reached only from here, so its URL never needs to ship to the
// renderer and a local `wrangler dev` forum worker can be swapped in via the env var.
const FORUM_API_URL = String(process.env.FORUM_API_URL || 'https://heung-shing-forum.nortonyuen.workers.dev').replace(/\/$/, '');
const STATIC_ASSET_CACHE_MAX_AGE = '1h';
const PACKAGE_INFO = require('./package.json');
const APP_VERSION = PACKAGE_INFO.version;
const APP_RELEASE_THEME = PACKAGE_INFO.releaseTheme || '';

function createMemoryAiNewsCredentialStore() {
  let apiKey = String(process.env.OLLAMA_API_KEY || '').trim();
  let config = null;
  return {
    persistent: false,
    get() { return apiKey; },
    set(value) { apiKey = String(value || '').trim(); },
    clear() { apiKey = ''; },
    getConfig() { return normalizeAiNewsConfig(config || {}); },
    hasConfig() { return !!config; },
    setConfig(value) { config = normalizeAiNewsConfig(value); },
  };
}

function sendStoreError(res, error, routeLabel) {
  console.error(`[${routeLabel}]`, error.message);
  const status = error?.status || (['INVALID_PAYLOAD', 'INVALID_WORLD_SAVE'].includes(error?.code) ? 400 : 500);
  res.status(status).json({ error: error.message });
}

// Night textures are derived from a model's day art by
// scripts/bake-night-textures.js; they are never models in their own right.
function isDerivedNightVariant(fileName) {
  return /__night(half|deep|lamps|christmas)?\.[^.]+$/.test(String(fileName ?? ''));
}

function createGameApp(options = {}) {
  const app = express();
  const coastalWeatherService = createCoastalWeatherService(options.coastalWeatherFetch);
  const rootDir = path.resolve(options.rootDir || __dirname);
  // Performance/dev launches can serve the application source from the repo
  // while routing models through the exact staged WebP tree used by packaged
  // Electron builds. Production keeps both roots identical.
  const modelAssetRootDir = path.resolve(options.modelAssetRootDir || rootDir);
  const modelAssetDir = path.join(modelAssetRootDir, 'Models');
  const modelManifestPath = path.join(modelAssetDir, 'model-assets.json');
  let modelAssetManifest = { formatVersion: 1, version: 'development', entries: {} };
  try {
    if (fs.existsSync(modelManifestPath)) {
      const parsed = JSON.parse(fs.readFileSync(modelManifestPath, 'utf8'));
      if (parsed?.entries && typeof parsed.entries === 'object') modelAssetManifest = parsed;
    }
  } catch (error) {
    console.error('[model asset manifest]', error.message);
  }
  const modelAssetEntriesByPackagedPath = new Map(
    Object.values(modelAssetManifest.entries ?? {})
      .filter((entry) => entry?.packagedPath)
      .flatMap((entry) => [[entry.packagedPath, entry],
        // (the other sizes of a building's picture: asset-lod.js)
        ...Object.values(entry.lod ?? {}).map((level) => [level.path, { packagedPath: level.path }])])
      .map(([packagedPath, entry]) => [String(packagedPath).replace(/^\/+/, ''), entry]),
  );
  const store = openGameDatabase(options.dbPath);
  const settingsDir = path.dirname(store.path);
  const aiNewsCredentialStore = options.aiNewsCredentialStore || createEncryptedFileAiNewsSettingsStore({
    filePath: path.join(settingsDir, 'ai-news-settings.enc'),
    keyPath: path.join(settingsDir, 'ai-news-settings.key'),
  });

  // Middleware
  app.use(express.json({ limit: '25mb' }));
  // Packaged builds contain WebP models only. Keep logical PNG URLs working as
  // a defence-in-depth fallback for old saves or a missed hard-coded path.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let logicalPath;
    try {
      logicalPath = decodeURIComponent(req.path).replace(/^\/+/, '');
    } catch {
      return next();
    }
    const entry = modelAssetManifest.entries?.[logicalPath]
      ?? modelAssetEntriesByPackagedPath.get(logicalPath);
    if (!entry?.packagedPath) return next();
    const packagedPath = path.resolve(modelAssetRootDir, entry.packagedPath);
    if (!packagedPath.startsWith(modelAssetDir + path.sep)) return next();
    return res.sendFile(packagedPath, {
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  });
  app.use(express.static(rootDir, {
    maxAge: STATIC_ASSET_CACHE_MAX_AGE,
    setHeaders(res, filePath) {
      const extension = path.extname(filePath).toLowerCase();
      const parts = filePath.split(path.sep);
      // Road tile sets are hand-edited in place under stable filenames too.
      const isModelAsset = parts.includes('Models') || parts.includes('newRoadTiles') || parts.includes('kenney_isometric-roads');
      // Source files are not fingerprinted, so always revalidate code and markup.
      // Model art is also edited in place under stable filenames; conditional
      // revalidation prevents an updated sprite being hidden by the one-hour
      // media cache while still allowing an efficient 304 for unchanged files.
      if (isModelAsset || ['.html', '.js', '.css', '.json'].includes(extension)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    },
  })); // serve index.html + JS/CSS/assets

  // Keep renderer-visible version labels tied to the same package metadata used
  // by electron-builder for DMG/EXE names and native application metadata.
  app.get('/api/app-info', (_req, res) => {
    res.json({ version: APP_VERSION, releaseTheme: APP_RELEASE_THEME });
  });

  app.get('/api/weather/coastal', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.json(await coastalWeatherService.refresh());
    } catch (_) {
      res.status(503).json({ error: 'Coastal weather temporarily unavailable' });
    }
  });

  // Development only: attract-mode.js's exportAttractCity() writes the title screen's showcase
  // city here. Packaged builds never enable this, so the bundled file is read-only in the wild.
  app.post('/api/dev/attract-city', (req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    const body = req.body;
    if (!body || body.format !== 'heung-shing-attract-city' || !body.save_data || typeof body.save_data !== 'object') {
      return res.status(400).json({ error: 'expected an attract city payload' });
    }
    const target = path.join(rootDir, 'UI', 'attract-city.json');
    const json = JSON.stringify(body);
    fs.writeFileSync(target, json);
    res.json({ path: path.relative(rootDir, target), bytes: Buffer.byteLength(json) });
  });

  // Development only: a 《玩轉18區》 chapter's start city (campaign.js exportCampaignStart).
  app.post('/api/dev/campaign-start/:chapter', (req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    const chapter = String(req.params.chapter || '');
    const body = req.body;
    if (!/^ch(0[1-9]|1[0-8])$/.test(chapter) || !body || body.format !== 'heung-shing-campaign-start'
      || body.chapterId !== chapter || !body.save_data || typeof body.save_data !== 'object') {
      return res.status(400).json({ error: 'expected a campaign start payload' });
    }
    const target = path.join(rootDir, 'UI', 'campaign', `${chapter}.json`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const json = JSON.stringify(body);
    fs.writeFileSync(target, json);
    res.json({ path: path.relative(rootDir, target), bytes: Buffer.byteLength(json) });
  });

  // Development only: the 海上燈光校正 tool (sea-light-calibrator.js) edits the sea light profiles
  // in the checked-in file scripts/bake-typhoon-shelter-textures.js bakes from, so calibrating and
  // baking need no copy-paste step. It reads the raw baked day textures through its own route: in
  // a staged dev launch the model middleware above would answer a Models/ PNG URL with the
  // trimmed, re-padded release WebP, whose layout the profile coordinates are not in.
  const seaLightProfilesPath = path.join(rootDir, 'scripts', 'source-art', 'typhoonShelter', 'sea-lights.json');
  app.get('/api/dev/sea-light-profiles', (_req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    try {
      const parsed = fs.existsSync(seaLightProfilesPath) ? JSON.parse(fs.readFileSync(seaLightProfilesPath, 'utf8')) : {};
      res.json({ entries: parsed?.entries && typeof parsed.entries === 'object' ? parsed.entries : {} });
    } catch (e) {
      sendStoreError(res, e, 'GET /api/dev/sea-light-profiles');
    }
  });
  app.put('/api/dev/sea-light-profiles', (req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    const entries = req.body?.entries;
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
      return res.status(400).json({ error: 'expected { entries: { partId: profile } }' });
    }
    if (!fs.existsSync(path.dirname(seaLightProfilesPath))) return res.status(404).json({ error: 'no source-art folder' });
    const sorted = Object.fromEntries(Object.keys(entries).sort().map((key) => [key, entries[key]]));
    fs.writeFileSync(seaLightProfilesPath, `${JSON.stringify({ schemaVersion: 1, entries: sorted }, null, 1)}\n`);
    res.json({ count: Object.keys(sorted).length });
  });
  // Development only: the 避風塘素材校準 tool saves ground corners, facings and footprint sizes to
  // the shipped data file the game reads them from.
  app.put('/api/dev/typhoon-shelter-placement', (req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    const parts = req.body?.parts;
    const objects = req.body?.objects;
    if (!parts || typeof parts !== 'object' || Array.isArray(parts) || (objects && typeof objects !== 'object')) {
      return res.status(400).json({ error: 'expected { parts, objects }' });
    }
    const sort = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
    const target = path.join(rootDir, 'data', 'typhoon-shelter-placement.json');
    fs.writeFileSync(target, `${JSON.stringify({ schemaVersion: 1, parts: sort(parts), objects: sort(objects) }, null, 1)}\n`);
    res.json({ parts: Object.keys(parts).length, objects: Object.keys(objects || {}).length });
  });
  // Development only: the 渡輪泊位校正 tool (ferry-berth-calibrator.js) saves its nudges to the
  // shipped data file ferry.js reads at start-up.
  app.put('/api/dev/ferry-berths', (req, res) => {
    if (!options.allowDevExports) return res.status(404).json({ error: 'not available' });
    const berths = req.body?.berths;
    if (!berths || typeof berths !== 'object' || Array.isArray(berths)) {
      return res.status(400).json({ error: 'expected { berths: { "<shore>|<side>": { gapM, outM } } }' });
    }
    const clean = {};
    Object.keys(berths).sort().forEach((key) => {
      if (!/^(ne|nw|se|sw)\|(left|right)$/.test(key)) return;
      const gapM = Math.round((Number(berths[key]?.gapM) || 0) * 10) / 10;
      const outM = Math.round((Number(berths[key]?.outM) || 0) * 10) / 10;
      if (gapM || outM) clean[key] = { gapM, outM };
    });
    fs.writeFileSync(path.join(rootDir, 'data', 'ferry-berths.json'), `${JSON.stringify({ schemaVersion: 1, berths: clean }, null, 1)}\n`);
    res.json({ berths: Object.keys(clean).length });
  });
  app.get('/api/dev/typhoon-shelter-texture/:file', (req, res) => {
    if (!options.allowDevExports || !/^ts_[\w]+\.png$/.test(req.params.file)) return res.status(404).end();
    const file = path.join(rootDir, 'Models', 'typhoonShelter', req.params.file);
    if (!fs.existsSync(file)) return res.status(404).end();
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return res.sendFile(file);
  });

  app.get('/api/model-assets', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.json(modelAssetManifest);
  });

  app.get('/api/astronomy', (_req, res) => {
    try {
      const metadata = store.getAstronomyMetadata();
      if (!metadata) return res.status(404).json({ error: 'Astronomy calendar unavailable' });
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.json(metadata);
    } catch (error) {
      console.error('[GET /api/astronomy]', error.message);
      return res.status(500).json({ error: 'Could not read astronomy metadata' });
    }
  });

  app.get('/api/astronomy/:month/:day', (req, res) => {
    const month = Number(req.params.month);
    const day = Number(req.params.day);
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > 31) {
      return res.status(400).json({ error: 'Invalid astronomy date' });
    }
    try {
      const astronomy = store.getAstronomyDay(month, day);
      if (!astronomy) return res.status(404).json({ error: 'Astronomy date unavailable' });
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.json(astronomy);
    } catch (error) {
      console.error('[GET /api/astronomy/:month/:day]', error.message);
      return res.status(500).json({ error: 'Could not read astronomy calendar' });
    }
  });

  // Model folder discovery
  // Returns a JSON array of image filenames for a given model folder.
  // Only whitelisted folder names are allowed (no path traversal).
  app.get('/api/models/*', (req, res) => {
  const ALLOWED = [
    // Current folder structure
    'residential/house1x1',
    'residential/house2x2',
    'residential/house3x3',
    'residential/house4x4',
    'residential/house5x5',
    'residential/house9x9',
    'commercial/1x1',
    'commercial/2x2',
    'commercial/3x3',
    'commercial/4x4',
    'commercial/5x5',
    'commercial/9x9',
    'industrial/1x1',
    'industrial/2x2',
    'industrial/3x3',
    'parks/park1x1',
    'parks/park2x2',
    'parks/park3x3',
  ];
  const folderName = req.params[0];
  if (!ALLOWED.includes(folderName)) {
    return res.status(400).json({ error: 'Unknown folder' });
  }
  const logicalPrefix = `Models/${folderName}/`;
  const packagedLogicalFiles = Object.keys(modelAssetManifest.entries ?? {})
    .filter((logicalPath) => logicalPath.startsWith(logicalPrefix))
    .map((logicalPath) => logicalPath.slice(logicalPrefix.length))
    .filter((fileName) => fileName && !fileName.includes('/'))
    // Baked night variants live in the manifest so the runtime can resolve them,
    // but they are not models. Listing them here made every model appear three
    // times AND shifted the discovery-order keys that saved buildings resolve
    // by, so an existing city would silently swap models.
    .filter((fileName) => !isDerivedNightVariant(fileName))
    .sort((a, b) => a.localeCompare(b));
  if (packagedLogicalFiles.length > 0) return res.json(packagedLogicalFiles);
  const folderPath = path.join(rootDir, 'Models', ...folderName.split('/'));
  try {
    const files = fs.readdirSync(folderPath)
      .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
      .sort((a, b) => a.localeCompare(b));
    res.json(files);
  } catch {
    res.json([]);
  }
  });

// REST API

// Local AI bridge. The renderer never connects to Ollama directly, which keeps
// the same-origin API working in browsers and packaged Electron builds.
  app.get('/api/ai-news/status', async (req, res) => {
  const provider = req.query.provider === 'local' ? 'local' : 'cloud';
  if (provider === 'local') {
    return res.status(410).json({
      available: false,
      provider: 'local',
      disabled: true,
      models: [],
      recommendedModel: '',
      error: 'Local AI generation is disabled',
    });
  }
  const apiKey = aiNewsCredentialStore.get();
  const status = await getOllamaStatus({ provider, apiKey });
  // a status, not a failure: "not set up" is reported in the body (available: false), so a game with
  // no AI key does not log a failed request on every start
  res.json({
    ...status,
    hasApiKey: !!apiKey,
    credentialStorage: aiNewsCredentialStore.persistent ? 'encrypted' : 'memory',
  });
  });

  app.get('/api/ai-news/settings', (req, res) => {
  try {
    res.json({
      config: aiNewsCredentialStore.getConfig(),
      configured: aiNewsCredentialStore.hasConfig(),
      hasApiKey: !!aiNewsCredentialStore.get(),
      credentialStorage: aiNewsCredentialStore.persistent ? 'encrypted' : 'memory',
    });
  } catch (error) {
    console.error('[GET /api/ai-news/settings]', error.message);
    res.status(500).json({ error: 'Could not read AI news settings' });
  }
  });

  app.put('/api/ai-news/settings', (req, res) => {
  try {
    const config = normalizeAiNewsConfig(req.body);
    aiNewsCredentialStore.setConfig(config);
    res.json({
      ok: true,
      config,
      credentialStorage: aiNewsCredentialStore.persistent ? 'encrypted' : 'memory',
    });
  } catch (error) {
    console.error('[PUT /api/ai-news/settings]', error.message);
    res.status(500).json({ error: 'Could not store AI news settings' });
  }
  });

  app.post('/api/ai-news/credentials', (req, res) => {
  const apiKey = String(req.body?.apiKey || '').trim();
  if (apiKey.length < 10 || apiKey.length > 512) {
    return res.status(400).json({ error: 'Invalid Ollama API key' });
  }
  try {
    aiNewsCredentialStore.set(apiKey);
    res.json({
      ok: true,
      hasApiKey: true,
      credentialStorage: aiNewsCredentialStore.persistent ? 'encrypted' : 'memory',
    });
  } catch (error) {
    console.error('[POST /api/ai-news/credentials]', error.message);
    res.status(500).json({ error: 'Could not store Ollama API key' });
  }
  });

  app.delete('/api/ai-news/credentials', (req, res) => {
  try {
    aiNewsCredentialStore.clear();
    res.json({ ok: true, hasApiKey: false });
  } catch (error) {
    console.error('[DELETE /api/ai-news/credentials]', error.message);
    res.status(500).json({ error: 'Could not remove Ollama API key' });
  }
  });

  app.post('/api/ai-news/generate', async (req, res) => {
  const requestController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) requestController.abort();
  });
  try {
    if (req.body?.provider !== 'cloud') {
      return res.status(410).json({
        error: 'Local AI generation is disabled',
        code: 'LOCAL_AI_DISABLED',
      });
    }
    const apiKey = aiNewsCredentialStore.get();
    const generate = req.body?.storyKind === 'council_character'
      ? generateOllamaCouncilNews
      : req.body?.storyKind === 'forum_comments' ? generateOllamaForumComments : generateOllamaNews;
    const result = await generate(req.body, {
      apiKey,
      signal: requestController.signal,
    });
    res.json(result);
  } catch (error) {
    if (error.code === 'REQUEST_ABORTED' || res.destroyed) return;
    const unavailable = ['OLLAMA_UNAVAILABLE', 'OLLAMA_TIMEOUT', 'CLOUD_API_KEY_REQUIRED'].includes(error.code);
    const notFound = error.code === 'MODEL_NOT_FOUND';
    const unauthorized = error.code === 'CLOUD_AUTH_ERROR';
    console.error('[POST /api/ai-news/generate]', error.message);
    res.status(unauthorized ? 401 : unavailable ? 503 : notFound ? 400 : 502).json({
      error: error.message,
      code: error.code || 'AI_NEWS_ERROR',
    });
  }
  });

  // Proxies the citizen-forum Worker (services/forum) so the game never fetches it directly — same
  // reasoning as the /api/ai-news/generate proxy above. Failure here (offline, worker down,
  // FORUM_API_URL not reachable) is never fatal: callers treat a non-2xx response the same as "no
  // community posts this session" and keep showing NPC-only forum content.
  async function proxyForumRequest(req, res, forumPath) {
    try {
      const url = new URL(FORUM_API_URL + forumPath);
      for (const [key, value] of Object.entries(req.query)) url.searchParams.set(key, String(value));
      const headers = {};
      if (req.method === 'POST') headers['Content-Type'] = 'application/json';
      // Forwarded as-is for /admin/* calls (docs/moderate.html's bearer token); harmless elsewhere,
      // since the Worker only checks it on routes that require it.
      if (req.headers.authorization) headers.Authorization = req.headers.authorization;
      const response = await fetch(url, {
        method: req.method,
        headers,
        body: req.method === 'POST' ? JSON.stringify(req.body || {}) : undefined,
      });
      const data = await response.json().catch(() => ({}));
      res.status(response.status).json(data);
    } catch (error) {
      console.error(`[forum proxy ${forumPath}]`, error.message);
      res.status(503).json({ error: 'forumUnavailable' });
    }
  }
  app.get('/api/forum/posts', (req, res) => proxyForumRequest(req, res, '/posts'));
  app.post('/api/forum/posts', (req, res) => proxyForumRequest(req, res, '/posts'));
  app.get('/api/forum/posts/:id/comments', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/posts/${req.params.id}/comments`);
  });
  app.post('/api/forum/posts/:id/comments', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/posts/${req.params.id}/comments`);
  });
  app.get('/api/forum/news', (req, res) => proxyForumRequest(req, res, '/news'));
  app.get('/api/forum/news/:id/comments', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/news/${req.params.id}/comments`);
  });
  app.post('/api/forum/news/:id/comments', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/news/${req.params.id}/comments`);
  });
  app.get('/api/forum/news-comments', (req, res) => proxyForumRequest(req, res, '/news-comments'));
  app.get('/api/forum/ads', (req, res) => proxyForumRequest(req, res, '/ads'));
  app.post('/api/forum/ads', (req, res) => proxyForumRequest(req, res, '/ads'));

  app.post('/api/forum/admin/login', (req, res) => proxyForumRequest(req, res, '/admin/login'));
  app.get('/api/forum/admin/queue/:resource', (req, res) => proxyForumRequest(req, res, `/admin/queue/${req.params.resource}`));
  app.post('/api/forum/admin/news', (req, res) => proxyForumRequest(req, res, '/admin/news'));
  app.post('/api/forum/admin/news/:id/hide', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/admin/news/${req.params.id}/hide`);
  });
  app.post('/api/forum/admin/:resource/:id/:action', (req, res) => {
    if (!/^\d+$/.test(req.params.id) || !['approve', 'hide'].includes(req.params.action)) return res.status(404).json({ error: 'notFound' });
    proxyForumRequest(req, res, `/admin/${req.params.resource}/${req.params.id}/${req.params.action}`);
  });

  // Binary upload: the global express.json() above only engages for application/json, so this
  // route gets its own raw-bytes parser and forwards the buffer straight through untouched.
  app.post('/api/forum/admin/upload', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '6mb' }), async (req, res) => {
    try {
      const headers = { 'Content-Type': req.headers['content-type'] || '' };
      if (req.headers.authorization) headers.Authorization = req.headers.authorization;
      const response = await fetch(new URL(FORUM_API_URL + '/admin/upload'), { method: 'POST', headers, body: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0) });
      const data = await response.json().catch(() => ({}));
      res.status(response.status).json(data);
    } catch (error) {
      console.error('[forum proxy /admin/upload]', error.message);
      res.status(503).json({ error: 'forumUnavailable' });
    }
  });

  // Binary image serving: streams the Worker's response bytes through with its Content-Type/cache
  // headers, rather than the JSON-shaped path proxyForumRequest() builds.
  app.get('/api/forum/images/:key', async (req, res) => {
    try {
      const response = await fetch(new URL(`${FORUM_API_URL}/images/${req.params.key}`));
      if (!response.ok) return res.status(response.status).end();
      res.set('Content-Type', response.headers.get('Content-Type') || 'application/octet-stream');
      res.set('Cache-Control', response.headers.get('Cache-Control') || 'public, max-age=31536000, immutable');
      res.send(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error('[forum proxy /images]', error.message);
      res.status(503).end();
    }
  });

  // World deltas have their own additive schema; legacy city snapshots remain untouched.
  app.get('/api/world-saves', (_req, res) => { try { res.json(store.listWorldSaves()); } catch (error) { sendStoreError(res, error, 'GET world saves'); } });
  app.get('/api/world-saves/:id', (req, res) => {
    try { const value = store.getWorldSave(req.params.id); if (!value) return res.status(404).json({ error: 'World save not found' }); res.json(value); }
    catch (error) { sendStoreError(res, error, 'GET world save'); }
  });
  app.put('/api/world-saves/:id', (req, res) => {
    try { res.json(store.commitWorldSave(req.params.id, req.body)); } catch (error) { sendStoreError(res, error, 'PUT world save'); }
  });
  app.get('/api/world-saves/:id/backup', (req, res) => {
    try { const value = store.getWorldBackup(req.params.id); if (!value) return res.status(404).json({ error: 'No world backup' }); res.json(value); }
    catch (error) { sendStoreError(res, error, 'GET world backup'); }
  });
  app.post('/api/world-saves/:id/restore', (req, res) => {
    try { res.json(store.restoreWorldBackup(req.params.id, req.body)); } catch (error) { sendStoreError(res, error, 'Restore world backup'); }
  });

// GET /api/saves - list all saves (metadata only, no full JSON blob)
  app.get('/api/saves', (req, res) => {
  try {
    res.json(store.listSaves());
  } catch (e) {
    console.error('[GET /api/saves]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

// GET /api/saves/:id - fetch full save data for loading
  app.get('/api/saves/:id/backup', (req, res) => {
    try {
      const row = store.getSaveBackup(Number(req.params.id));
      if (!row) return res.status(404).json({ error: 'No original backup' });
      return res.json(row);
    } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  app.get('/api/saves/:id', (req, res) => {
  try {
    const row = store.getSave(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Save not found' });
    res.json(row);
  } catch (e) {
    console.error('[GET /api/saves/:id]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

// POST /api/saves/autosave - create or replace the dedicated autosave slot
  app.post('/api/saves/autosave', (req, res) => {
  try {
    const row = store.upsertAutosave(req.body);
    res.json(row);
  } catch (e) {
    sendStoreError(res, e, 'POST /api/saves/autosave');
  }
  });

// POST /api/saves - create a new manual save slot
  app.post('/api/saves', (req, res) => {
  try {
    const row = store.createSave(req.body);
    res.status(201).json(row);
  } catch (e) {
    sendStoreError(res, e, 'POST /api/saves');
  }
  });

// PUT /api/saves/:id - overwrite an existing save slot
  app.put('/api/saves/:id', (req, res) => {
  try {
    const row = store.updateSave(Number(req.params.id), req.body);
    if (!row) return res.status(404).json({ error: 'Save not found' });
    res.json(row);
  } catch (e) {
    sendStoreError(res, e, 'PUT /api/saves/:id');
  }
  });

// DELETE /api/saves/:id - delete a save slot
  app.delete('/api/saves/:id', (req, res) => {
  try {
    store.deleteSave(Number(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    console.error('[DELETE /api/saves/:id]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

// GET /api/terrains - list terrain presets (metadata only)
  app.get('/api/terrains', (req, res) => {
  try {
    res.json(store.listTerrainPresets());
  } catch (e) {
    console.error('[GET /api/terrains]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

// GET /api/terrains/:id - fetch full terrain payload
  app.get('/api/terrains/:id', (req, res) => {
  try {
    const row = store.getTerrainPreset(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Terrain preset not found' });
    res.json(row);
  } catch (e) {
    console.error('[GET /api/terrains/:id]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

// POST /api/terrains - create a terrain preset
  app.post('/api/terrains', (req, res) => {
  try {
    const row = store.createTerrainPreset(req.body);
    res.status(201).json(row);
  } catch (e) {
    sendStoreError(res, e, 'POST /api/terrains');
  }
  });

// PUT /api/terrains/:id - update a terrain preset
  app.put('/api/terrains/:id', (req, res) => {
  try {
    const row = store.updateTerrainPreset(Number(req.params.id), req.body);
    if (!row) return res.status(404).json({ error: 'Terrain preset not found' });
    res.json(row);
  } catch (e) {
    sendStoreError(res, e, 'PUT /api/terrains/:id');
  }
  });

// DELETE /api/terrains/:id - delete a terrain preset
  app.delete('/api/terrains/:id', (req, res) => {
  try {
    store.deleteTerrainPreset(Number(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    console.error('[DELETE /api/terrains/:id]', e.message);
    res.status(500).json({ error: e.message });
  }
  });

  // The player's own records, shared by every city save: 洋紫荊勳章 (medals.js) and 《玩轉18區》
  // progress (campaign.js).
  const PLAYER_PROFILE_KEYS = new Set(['medals', 'campaign']);
  app.get('/api/player-profile/:key', (req, res) => {
    if (!PLAYER_PROFILE_KEYS.has(req.params.key)) return res.status(404).json({ error: 'unknown profile' });
    try {
      res.json({ data: store.getPlayerProfile(req.params.key) });
    } catch (e) {
      sendStoreError(res, e, 'GET /api/player-profile/:key');
    }
  });

  app.put('/api/player-profile/:key', (req, res) => {
    if (!PLAYER_PROFILE_KEYS.has(req.params.key)) return res.status(404).json({ error: 'unknown profile' });
    try {
      res.json(store.putPlayerProfile(req.params.key, req.body?.data));
    } catch (e) {
      sendStoreError(res, e, 'PUT /api/player-profile/:key');
    }
  });

  // Building night-lighting calibration store (dev tool; survives game resets).
  app.get('/api/building-light-profiles', (_req, res) => {
    try {
      res.json({ entries: store.getBuildingLightProfiles() });
    } catch (e) {
      console.error('[GET /api/building-light-profiles]', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/building-light-profiles', (req, res) => {
    try {
      const entries = req.body && typeof req.body === 'object' ? (req.body.entries ?? req.body) : {};
      res.json(store.replaceBuildingLightProfiles(entries));
    } catch (e) {
      sendStoreError(res, e, 'PUT /api/building-light-profiles');
    }
  });

  app.put('/api/building-light-profiles/:key', (req, res) => {
    try {
      const data = req.body && typeof req.body === 'object' ? (req.body.data ?? req.body) : null;
      res.json(store.putBuildingLightProfile(req.params.key, data));
    } catch (e) {
      sendStoreError(res, e, 'PUT /api/building-light-profiles/:key');
    }
  });

  app.delete('/api/building-light-profiles/:key', (req, res) => {
    try {
      res.json(store.deleteBuildingLightProfile(req.params.key));
    } catch (e) {
      console.error('[DELETE /api/building-light-profiles/:key]', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/road-line-profiles', (_req, res) => {
    try {
      res.json({ entries: store.getRoadLineProfiles() });
    } catch (e) {
      console.error('[GET /api/road-line-profiles]', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/road-line-profiles', (req, res) => {
    try {
      const entries = req.body && typeof req.body === 'object' ? (req.body.entries ?? req.body) : {};
      res.json(store.replaceRoadLineProfiles(entries));
    } catch (e) {
      sendStoreError(res, e, 'PUT /api/road-line-profiles');
    }
  });

  app.put('/api/road-line-profiles/:key', (req, res) => {
    try {
      const data = req.body && typeof req.body === 'object' ? (req.body.data ?? req.body) : null;
      res.json(store.putRoadLineProfile(req.params.key, data));
    } catch (e) {
      sendStoreError(res, e, 'PUT /api/road-line-profiles/:key');
    }
  });

  app.delete('/api/road-line-profiles/:key', (req, res) => {
    try {
      res.json(store.deleteRoadLineProfile(req.params.key));
    } catch (e) {
      console.error('[DELETE /api/road-line-profiles/:key]', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  // Keep body-parser failures machine-readable for the renderer and avoid
  // Express's default HTML error page (and development stack trace).
  app.use((error, _req, res, next) => {
    if (error?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large' });
    }
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      return res.status(400).json({ error: 'Request body must contain valid JSON' });
    }
    return next(error);
  });

  return { app, store };
}

function startGameServer(options = {}) {
  const port = options.port ?? DEFAULT_PORT;
  const host = options.host ?? '127.0.0.1';
  const { app, store } = createGameApp(options);

  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const address = server.address();
      const resolvedPort = typeof address === 'object' && address ? address.port : port;
      resolve({
        app,
        server,
        store,
        port: resolvedPort,
        url: `http://127.0.0.1:${resolvedPort}`,
        close() {
          return new Promise((closeResolve, closeReject) => {
            server.close((err) => {
              try {
                store.close();
              } catch (e) {
                if (!err) err = e;
              }

              if (err) closeReject(err);
              else closeResolve();
            });
          });
        },
      });
    });

    server.on('error', reject);
  });
}

if (require.main === module) {
  startGameServer({ port: DEFAULT_PORT, allowDevExports: true })
    .then(({ port, store }) => {
      console.log(`\nCity Builder running at http://localhost:${port}`);
      console.log(`SQLite saves: ${store.path}\n`);
    })
    .catch((err) => {
      console.error('[server]', err);
      process.exit(1);
    });
}

module.exports = {
  createGameApp,
  createMemoryAiNewsCredentialStore,
  startGameServer,
};

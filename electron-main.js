const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron');
const { scheduleUpdateChecks } = require('./electron-updates');

const emitWarning = process.emitWarning.bind(process);
process.emitWarning = (warning, ...args) => {
  if (String(warning).includes('SQLite is an experimental feature')) return;
  emitWarning(warning, ...args);
};

const { startGameServer } = require('./server');

let mainWindow = null;
let gameServer = null;
const performanceModeEnabled = process.env.ELECTRON_PERFORMANCE_MODE === '1';
const hasSingleInstanceLock = app.requestSingleInstanceLock();
const WINDOW_FULLSCREEN_GET_CHANNEL = 'window-fullscreen:get';
const WINDOW_FULLSCREEN_SET_CHANNEL = 'window-fullscreen:set';
const WINDOW_FULLSCREEN_CHANGED_CHANNEL = 'window-fullscreen:changed';

function getSenderWindow(event) {
  const targetWindow = BrowserWindow.fromWebContents(event.sender);
  return targetWindow && !targetWindow.isDestroyed() ? targetWindow : null;
}

// The game's first language follows the computer's (Norton 2026-12-05): the system's own preferred
// languages (zh-Hant-HK, zh-Hant-TW, ja-JP ...). Chromium's locale alone would not do - it has one
// Traditional Chinese (zh-TW), so a Hong Kong computer would read as Taiwan.
ipcMain.on('system-languages:get', (event) => {
  let languages = [];
  try { languages = typeof app.getPreferredSystemLanguages === 'function' ? app.getPreferredSystemLanguages() : []; } catch { /* older systems */ }
  // (a scripted check stands in for another computer: HEUNG_SHING_SYSTEM_LANGUAGES=zh-Hant-TW,en-US)
  if (process.env.HEUNG_SHING_SYSTEM_LANGUAGES) languages = process.env.HEUNG_SHING_SYSTEM_LANGUAGES.split(',').map((tag) => tag.trim());
  if (!languages.length) languages = [app.getLocale()];
  event.returnValue = languages.filter((tag) => typeof tag === 'string' && tag);
});

ipcMain.handle(WINDOW_FULLSCREEN_GET_CHANNEL, (event) => {
  const targetWindow = getSenderWindow(event);
  return targetWindow ? targetWindow.isFullScreen() : false;
});

ipcMain.handle(WINDOW_FULLSCREEN_SET_CHANNEL, (event, requestedState) => {
  const targetWindow = getSenderWindow(event);
  if (!targetWindow) return false;
  targetWindow.setFullScreen(requestedState === true);
  // macOS transitions asynchronously; the authoritative result is sent by the
  // enter/leave-full-screen event below.
  return requestedState === true;
});

if (performanceModeEnabled) {
  // Chromium otherwise reports bucketed heap values. This switch is scoped to
  // the explicit Phase 0 launch command and never affects a normal player run.
  app.commandLine.appendSwitch('enable-precise-memory-info');
}

function getGameWindowUrl() {
  if (!gameServer?.url) return '';
  if (!performanceModeEnabled) return gameServer.url;
  const url = new URL(gameServer.url);
  url.searchParams.set('performance', '1');
  url.searchParams.set('profile', 'electron');
  return url.toString();
}

// Packaged builds ship the staged WebP tree (with the baked night textures) as Models/. A dev
// launch uses the same staged tree whenever `npm run prepare:release-assets` has produced one,
// so what you see matches a release; without it the source PNGs are served and the night is
// rendered through live glows — a far slower path players never see. ELECTRON_SOURCE_ASSETS=1
// forces the source tree for model work (a model missing from the manifest falls back to source
// either way).
function getGameModelAssetRootDir() {
  const stagedRoot = path.join(__dirname, '.data', 'package-assets');
  const stagedManifest = path.join(stagedRoot, 'Models', 'model-assets.json');
  if (!performanceModeEnabled && process.env.ELECTRON_SOURCE_ASSETS === '1') return __dirname;
  return fs.existsSync(stagedManifest) ? stagedRoot : __dirname;
}

// The renderer hosts the whole game (Phaser + sim). If it crashes or wedges,
// there is nothing left inside the page that can recover itself — without
// this, a dead renderer just leaves the window frozen on its last frame
// forever with no way out except a force-quit. render-process-gone fires once
// the process is confirmed gone; unresponsive fires while it's still alive
// but hasn't answered an IPC ping in ~5s (e.g. a long synchronous sim tick),
// so that case gets a grace period in case it's just a slow frame, not a wedge.
const UNRESPONSIVE_RECOVERY_DELAY_MS = 8000;
let unresponsiveRecoveryTimer = null;

function clearUnresponsiveRecoveryTimer() {
  if (unresponsiveRecoveryTimer) {
    clearTimeout(unresponsiveRecoveryTimer);
    unresponsiveRecoveryTimer = null;
  }
}

const RENDERER_RECOVERY_REASON_TEXT = {
  crashed: { zh: '遊戲畫面已經停止咗', en: 'The game display has stopped' },
  unresponsive: { zh: '遊戲畫面卡住咗好一陣', en: 'The game display has been unresponsive for a while' },
};

async function offerRendererRecovery(reasonKind) {
  if (!mainWindow || mainWindow.isDestroyed() || !gameServer) return;
  const reason = RENDERER_RECOVERY_REASON_TEXT[reasonKind] ?? RENDERER_RECOVERY_REASON_TEXT.crashed;
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['重新載入 Reload', '稍後 Later'],
    defaultId: 0,
    cancelId: 1,
    title: '遊戲畫面沒有回應 The game display stopped responding',
    message: `${reason.zh}。要重新載入嗎？未存檔的進度可能會遺失，但已儲存的城市不受影響。\n\n`
      + `${reason.en}. Reload now? Unsaved progress may be lost, but saved cities are unaffected.`,
  });
  if (response !== 0 || !mainWindow || mainWindow.isDestroyed() || !gameServer) return;
  try {
    await mainWindow.loadURL(getGameWindowUrl());
  } catch (err) {
    console.error('[electron recovery reload]', err);
  }
}

function createEncryptedAiNewsCredentialStore(filePath) {
  let sessionPayload = {
    apiKey: String(process.env.OLLAMA_API_KEY || '').trim(),
    config: null,
  };

  function normalizeConfig(value = {}) {
    return {
      enabled: value.enabled === true,
      provider: 'cloud',
      models: { local: '', cloud: String(value.models?.cloud || '').trim().slice(0, 120) },
    };
  }

  function readPayload() {
    if (!safeStorage.isEncryptionAvailable() || !fs.existsSync(filePath)) return sessionPayload;
    try {
      const cleartext = safeStorage.decryptString(fs.readFileSync(filePath));
      try {
        const parsed = JSON.parse(cleartext);
        if (parsed && typeof parsed === 'object') {
          return {
            apiKey: String(parsed.apiKey || '').trim(),
            config: parsed.config && typeof parsed.config === 'object' ? normalizeConfig(parsed.config) : null,
          };
        }
      } catch {}
      return { apiKey: cleartext.trim(), config: null };
    } catch (error) {
      console.error('[AI News settings read]', error.message);
      return sessionPayload;
    }
  }

  function writePayload(payload) {
    sessionPayload = payload;
    if (!safeStorage.isEncryptionAvailable()) return;
    const encrypted = safeStorage.encryptString(JSON.stringify(payload));
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, encrypted, { mode: 0o600 });
  }

  return {
    get persistent() {
      return safeStorage.isEncryptionAvailable();
    },
    get() {
      return sessionPayload.apiKey || readPayload().apiKey;
    },
    set(value) {
      const payload = readPayload();
      payload.apiKey = String(value || '').trim();
      writePayload(payload);
    },
    clear() {
      const payload = readPayload();
      payload.apiKey = '';
      writePayload(payload);
    },
    getConfig() { return normalizeConfig(readPayload().config || {}); },
    hasConfig() { return !!readPayload().config; },
    setConfig(value) {
      const payload = readPayload();
      payload.config = normalizeConfig(value);
      writePayload(payload);
    },
  };
}

async function stopGameServer() {
  if (!gameServer) return;

  const serverToClose = gameServer;
  gameServer = null;
  try {
    await serverToClose.close();
  } catch (err) {
    console.error('[electron close server]', err);
  }
}

async function createWindow() {
  await stopGameServer();

  const dbPath = path.join(app.getPath('userData'), 'citybuilder.sqlite');
  const aiNewsCredentialStore = createEncryptedAiNewsCredentialStore(
    path.join(app.getPath('userData'), 'ollama-api-key.bin'),
  );

  gameServer = await startGameServer({
    port: 0,
    host: '127.0.0.1',
    dbPath,
    rootDir: __dirname,
    modelAssetRootDir: getGameModelAssetRootDir(),
    aiNewsCredentialStore,
    allowDevExports: !app.isPackaged,
  });

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#0b1118',
    title: 'Heung Shing Simulator',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // scripts/drive-electron.js sets ELECTRON_NO_BACKGROUND_THROTTLING so a scripted check keeps
      // running while its window is covered.
      backgroundThrottling: !performanceModeEnabled && process.env.ELECTRON_NO_BACKGROUND_THROTTLING !== '1',
      preload: path.join(__dirname, 'electron-preload.js'),
    },
  });

  // The desktop installer carries Phaser; opening either game mode must work without a CDN.
  mainWindow.webContents.session.webRequest.onBeforeRequest({ urls: ['https://cdn.jsdelivr.net/npm/phaser@3.60.0/*'] }, (_request, callback) => {
    callback({ redirectURL: new URL('node_modules/phaser/dist/phaser.min.js', gameServer.url).href });
  });

  const publishFullscreenState = (isFullscreen) => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return;
    mainWindow.webContents.send(WINDOW_FULLSCREEN_CHANGED_CHANNEL, isFullscreen);
  };
  mainWindow.on('enter-full-screen', () => publishFullscreenState(true));
  mainWindow.on('leave-full-screen', () => publishFullscreenState(false));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    clearUnresponsiveRecoveryTimer();
    mainWindow = null;
    stopGameServer();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('[electron] render-process-gone', details.reason);
    clearUnresponsiveRecoveryTimer();
    // 'clean-exit' means something deliberately ended the process (not a crash
    // players hit) — nothing to recover from.
    if (details.reason === 'clean-exit') return;
    offerRendererRecovery('crashed');
  });

  mainWindow.webContents.on('unresponsive', () => {
    console.warn('[electron] webContents unresponsive');
    clearUnresponsiveRecoveryTimer();
    unresponsiveRecoveryTimer = setTimeout(() => {
      unresponsiveRecoveryTimer = null;
      offerRendererRecovery('unresponsive');
    }, UNRESPONSIVE_RECOVERY_DELAY_MS);
  });

  mainWindow.webContents.on('responsive', () => {
    clearUnresponsiveRecoveryTimer();
  });

  await mainWindow.loadURL(getGameWindowUrl());
  if (!performanceModeEnabled) scheduleUpdateChecks(mainWindow);
}

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(createWindow).catch((err) => {
    console.error('[electron]', err);
    app.quit();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow().catch((err) => {
        console.error('[electron activate]', err);
        app.quit();
      });
    }
  });

  app.on('before-quit', () => {
    stopGameServer();
  });
}

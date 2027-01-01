// ── Top Menu Bar ──────────────────────────────────────────────────────────────

let desktopFullscreenState = null;

function setupMenuBar() {
  const topBar = document.getElementById('top-bar');
  const menuBar = document.getElementById('menu-bar');
  const moreBtn = document.getElementById('topbar-more-btn');
  if (!topBar) return;

  // Block Phaser from seeing pointer events on the bar
  topBar.addEventListener('pointerdown', (e) => e.stopPropagation());
  topBar.addEventListener('click',       (e) => e.stopPropagation());

  if (moreBtn && menuBar) {
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !menuBar.classList.contains('is-open');
      closeAllMenus();
      menuBar.classList.toggle('is-open', willOpen);
      moreBtn.classList.toggle('is-open', willOpen);
    });
  }

  // ── Dropdown open/close ────────────────────────────────────────────────────
  topBar.querySelectorAll('.menu-item').forEach((item) => {
    item.querySelector('.menu-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (menuBar) menuBar.classList.add('is-open');
      if (moreBtn) moreBtn.classList.add('is-open');
      const wasOpen = item.classList.contains('is-open');
      closeAllMenus();
      if (menuBar) menuBar.classList.add('is-open');
      if (moreBtn) moreBtn.classList.add('is-open');
      if (!wasOpen) {
        item.classList.add('is-open');
        onMenuOpen(item.dataset.menu);
      }
    });
  });

  document.addEventListener('click', closeAllMenus);
  document.getElementById('menu-bus-stop-sign-style')?.addEventListener('change', (event) => {
    setBusStopSignStyle(event.target.value);
  });
  // 建築顯示: the buildings shown, see-through, or hidden to their zone colours (building-view.js)
  document.getElementById('menu-building-view')?.addEventListener('change', (event) => {
    if (typeof setBuildingViewMode === 'function') setBuildingViewMode(event.target.value);
  });

  // ── Dropdown item actions ──────────────────────────────────────────────────
  topBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-menu-action]');
    if (!btn) return;
    e.stopPropagation();
    handleMenuAction(btn.dataset.menuAction, btn);
    // Close menus unless it's a slider or non-closing item
    if (!btn.classList.contains('menu-no-close')) closeAllMenus();
  });

  // ── Top-bar speed buttons ──────────────────────────────────────────────────
  topBar.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setSimSpeed(Number(btn.dataset.speed));
      updateSpeedButtons();
    });
  });

  // ── Volume slider (sync with jukebox) ─────────────────────────────────────
  const menuVol   = document.getElementById('menu-volume-slider');
  const jukeboxVol = document.getElementById('jukebox-volume');
  if (menuVol) {
    menuVol.addEventListener('input', () => {
      const value = Number(menuVol.value);
      if (jukeboxVol) jukeboxVol.value = value;
      if (typeof setStoredMusicVolume === 'function') setStoredMusicVolume(value);
      if (activeMusic) activeMusic.setVolume(getMusicOutputVolume(value));
      if (titleLoadingAudio) titleLoadingAudio.volume = getMusicOutputVolume(value);
    });
    menuVol.addEventListener('click', (e) => e.stopPropagation());
  }

  // ── City ambience volume slider ────────────────────────────────────────────
  const ambientVol = document.getElementById('menu-ambient-volume-slider');
  if (ambientVol) {
    if (typeof applyStoredAmbientVolume === 'function') applyStoredAmbientVolume();
    ambientVol.addEventListener('input', () => {
      if (typeof setStoredAmbientVolume === 'function') setStoredAmbientVolume(Number(ambientVol.value));
    });
    ambientVol.addEventListener('click', (e) => e.stopPropagation());
  }

  // ── Dialog close buttons ───────────────────────────────────────────────────
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeDialog(btn.dataset.closeDialog);
    });
  });

  // Close dialogs on overlay click
  document.querySelectorAll('.dialog-overlay').forEach((overlay) => {
    overlay.addEventListener('click', () => {
      const dlg = overlay.closest('.sim-dialog');
      if (dlg) dlg.style.display = 'none';
    });
  });

  if (typeof setupVisualRouteCalibrationTestModeUnlock === 'function') {
    setupVisualRouteCalibrationTestModeUnlock();
  }

  updateSettingsMenu();
  updateSoundMenu();
  setupDesktopFullscreenState();
  updateViewMenu();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function closeAllMenus() {
  document.getElementById('menu-bar')?.classList.remove('is-open');
  document.getElementById('topbar-more-btn')?.classList.remove('is-open');
  document.querySelectorAll('.menu-item.is-open').forEach((item) => {
    item.classList.remove('is-open');
  });
}

function onMenuOpen(menuId) {
  if (menuId === 'news')     populateNewsMenu();
  if (menuId === 'settings') updateSettingsMenu();
  if (menuId === 'sound')    updateSoundMenu();
  if (menuId === 'view')     updateViewMenu();
}

// ── Action dispatcher ─────────────────────────────────────────────────────────

function handleMenuAction(action) {
  switch (action) {
    case 'save':
      if (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode) saveTerrainPresetFromCurrentMap();
      else saveGame();
      break;
    case 'save-as':      saveAsGame();                      break;
    case 'export-save':  globalThis.exportCurrentCity();    break;
    case 'import-save':  globalThis.chooseCityImport();     break;
    case 'load-game':    openSaveListModal();               break;
    case 'main-menu':    returnToMainMenu();                break;
    case 'toggle-auto-replace-plants':
      city.autoReplacePowerPlants = !city.autoReplacePowerPlants;
      updateSettingsMenu();
      break;
    case 'toggle-transport-expansion':
      if (typeof toggleTransportExpansionForCity === 'function') {
        toggleTransportExpansionForCity();
      }
      break;
    case 'toggle-festivals':
      if (typeof setFestivalsEnabled === 'function') setFestivalsEnabled(!areFestivalsEnabled());
      updateSettingsMenu();
      break;
    case 'open-festival-calendar':
      if (typeof openFestivalCalendar === 'function') openFestivalCalendar();
      break;
    case 'toggle-attract-mode':
      if (typeof setAttractModeEnabled === 'function') {
        setAttractModeEnabled(!isAttractModeEnabled());
      }
      updateSettingsMenu();
      break;
    case 'toggle-district-signs':
      if (typeof setDistrictSignsVisible === 'function') {
        setDistrictSignsVisible(!areDistrictSignsVisible());
      }
      if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
      updateViewMenu();
      break;
    case 'toggle-bus-stop-signs':
      setBusStopSignsVisible(!areBusStopSignsVisible());
      if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
      updateSettingsMenu();
      break;
    case 'toggle-weather-effects':
      if (typeof setWeatherEffectsEnabled === 'function') {
        setWeatherEffectsEnabled(!isWeatherEffectsEnabled());
      }
      updateViewMenu();
      break;
    case 'toggle-dynamic-lighting':
      if (typeof setDynamicLightingEnabled === 'function') {
        setDynamicLightingEnabled(!isDynamicLightingEnabled());
      }
      updateViewMenu();
      break;
    case 'toggle-building-lights':
      if (typeof setBuildingLightsEnabled === 'function') {
        setBuildingLightsEnabled(!isBuildingLightsEnabled());
      }
      updateViewMenu();
      break;
    case 'toggle-night-brightness':
      if (typeof cycleNightBrightness === 'function') cycleNightBrightness();
      updateViewMenu();
      break;
    case 'toggle-yulan-night-tint':
      if (typeof setYulanNightTintEnabled === 'function') setYulanNightTintEnabled(!isYulanNightTintEnabled());
      updateViewMenu();
      break;
    // Mobile-only (no desktop menu checkbox to refresh here - see isMobileTickerEnabled).
    case 'toggle-mobile-ticker':
      if (typeof setMobileTickerEnabled === 'function') setMobileTickerEnabled(!isMobileTickerEnabled());
      break;
    case 'toggle-night-remote-darkness':
      if (typeof setNightRemoteDarknessEnabled === 'function') {
        setNightRemoteDarknessEnabled(!isNightRemoteDarknessEnabled());
      }
      updateViewMenu();
      break;
    case 'toggle-canvas-resolution':
      if (typeof cycleCanvasResolution === 'function') cycleCanvasResolution();
      updateViewMenu();
      break;
    case 'toggle-sea-flow':
      if (typeof setSeaWaterLevel === 'function') {
        setSeaWaterLevel(SEA_WATER_LEVELS[(SEA_WATER_LEVELS.indexOf(getSeaWaterLevel()) + 1) % SEA_WATER_LEVELS.length]);
      }
      updateViewMenu();
      break;
    case 'toggle-vessel-wakes':
      if (typeof setVesselWakesEnabled === 'function') {
        setVesselWakesEnabled(!isVesselWakesEnabled());
      }
      updateViewMenu();
      break;
    case 'toggle-shore-reflections':
      if (typeof setShoreReflectionsEnabled === 'function') {
        setShoreReflectionsEnabled(!isShoreReflectionsEnabled());
      }
      updateViewMenu();
      break;
    case 'open-ai-news-settings':
      if (typeof openAiNewsSettings === 'function') openAiNewsSettings();
      break;
    case 'open-forum-history':
      if (typeof openForumHistory === 'function') openForumHistory();
      break;
    case 'open-campaign':
      // (from a city: left first, the chapter map full screen over the title screen - campaign.js)
      if (typeof openCampaignChapterMap === 'function') openCampaignChapterMap();
      else if (typeof openCampaignSelect === 'function') openCampaignSelect();
      break;
    case 'open-medal-cabinet':
      if (typeof openMedalCabinet === 'function') openMedalCabinet();
      break;
    case 'language-en':      setLanguage('en');      break;
    case 'language-zhHant':  setLanguage('zhHant');  break;
    case 'language-zhTW':    setLanguage('zhTW');    break;
    case 'language-ja':      setLanguage('ja');      break;
    case 'open-road-tile-set':
      if (typeof openRoadTileSetWindow === 'function') openRoadTileSetWindow();
      break;
    case 'open-jukebox':  openJukebox(); break;
    case 'toggle-music': toggleMusic(); updateSoundMenu();  break;
    case 'fullscreen':   enterFullscreen(); break;
    case 'windowed':     exitFullscreen();  break;
    case 'show-help':    showDialog('help-dialog');         break;
    case 'show-about':   showDialog('about-dialog');        break;
  }
}

// ── Fullscreen ────────────────────────────────────────────────────────────────

function getDesktopWindowApi() {
  return typeof window !== 'undefined' ? window.heungShingDesktop : null;
}

function applyDesktopFullscreenState(isFullscreen) {
  desktopFullscreenState = isFullscreen === true;
  updateViewMenu();
}

function setupDesktopFullscreenState() {
  const desktopWindow = getDesktopWindowApi();
  if (!desktopWindow) return;
  desktopWindow.onFullscreenChange?.(applyDesktopFullscreenState);
  const request = desktopWindow.getFullscreen?.();
  if (request?.then) {
    request.then(applyDesktopFullscreenState)
      .catch((error) => console.warn('[Fullscreen state]', error));
  }
}

function settleFullscreenRequest(request, label) {
  if (!request?.then) {
    updateViewMenu();
    return;
  }
  request.catch((error) => console.warn(`[${label}]`, error))
    .finally(updateViewMenu);
}

function enterFullscreen() {
  const desktopWindow = getDesktopWindowApi();
  if (desktopWindow?.setFullscreen) {
    desktopFullscreenState = true;
    updateViewMenu();
    settleFullscreenRequest(desktopWindow.setFullscreen(true), 'Enter fullscreen');
    return;
  }
  const el = document.documentElement;
  const request = el.requestFullscreen
    ? el.requestFullscreen()
    : el.webkitRequestFullscreen?.();
  settleFullscreenRequest(request, 'Enter fullscreen');
}

function exitFullscreen() {
  const htmlFullscreen = document.fullscreenElement || document.webkitFullscreenElement;
  if (htmlFullscreen) {
    const request = document.exitFullscreen
      ? document.exitFullscreen()
      : document.webkitExitFullscreen?.();
    settleFullscreenRequest(request, 'Exit fullscreen');
    return;
  }

  const desktopWindow = getDesktopWindowApi();
  if (desktopWindow?.setFullscreen) {
    desktopFullscreenState = false;
    updateViewMenu();
    settleFullscreenRequest(desktopWindow.setFullscreen(false), 'Exit fullscreen');
    return;
  }
  updateViewMenu();
}

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement || desktopFullscreenState === true);
}

function updateViewMenu() {
  const fs = isFullscreen();
  document.getElementById('menu-fullscreen-btn')?.classList.toggle('menu-checked',  fs);
  document.getElementById('menu-windowed-btn')  ?.classList.toggle('menu-checked', !fs);
  document.getElementById('menu-district-signs')
    ?.classList.toggle('menu-checked', typeof areDistrictSignsVisible !== 'function' || areDistrictSignsVisible());
  document.getElementById('menu-weather-effects')
    ?.classList.toggle('menu-checked', typeof isWeatherEffectsEnabled !== 'function' || isWeatherEffectsEnabled());
  document.getElementById('menu-dynamic-lighting')
    ?.classList.toggle('menu-checked', typeof isDynamicLightingEnabled !== 'function' || isDynamicLightingEnabled());
  document.getElementById('menu-building-lights')
    ?.classList.toggle('menu-checked', typeof isBuildingLightsEnabled !== 'function' || isBuildingLightsEnabled());
  // 夜晚亮度: one item that steps through 標準 / 明亮 / 最亮, showing the one in use
  const brightness = document.getElementById('menu-night-brightness');
  if (brightness && typeof getNightBrightness === 'function') {
    const level = getNightBrightness();
    brightness.textContent = t('menu.nightBrightness', { level: t(`menu.nightBrightness.${level}`) });
    brightness.classList.toggle('menu-checked', level !== 'standard');
  }
  document.getElementById('menu-night-remote-darkness')
    ?.classList.toggle('menu-checked', typeof isNightRemoteDarknessEnabled !== 'function' || isNightRemoteDarknessEnabled());
  document.getElementById('menu-yulan-night-tint')
    ?.classList.toggle('menu-checked', typeof isYulanNightTintEnabled !== 'function' || isYulanNightTintEnabled());
  const picture = document.getElementById('menu-canvas-resolution');
  if (picture && typeof getCanvasResolution === 'function') {
    // (a screen with one pixel to the page's draws the same either way: there is nothing to pick)
    const can = canCanvasBeHigh(), level = can ? getCanvasResolution() : 'standard';
    picture.textContent = t('menu.canvasResolution', { level: t(`menu.canvasResolution.${level}`) });
    picture.classList.toggle('menu-checked', level === 'high');
    picture.style.display = can ? '' : 'none';
  }
  const sea = document.getElementById('menu-sea-flow');
  if (sea && typeof getSeaWaterLevel === 'function') {
    const level = getSeaWaterLevel();
    sea.textContent = t('menu.seaFlow', { level: t(`menu.seaFlow.${level}`) });
    sea.classList.toggle('menu-checked', level !== 'off');
  }
  document.getElementById('menu-vessel-wakes')
    ?.classList.toggle('menu-checked', typeof isVesselWakesEnabled !== 'function' || isVesselWakesEnabled());
  document.getElementById('menu-shore-reflections')
    ?.classList.toggle('menu-checked', typeof isShoreReflectionsEnabled !== 'function' || isShoreReflectionsEnabled());
}

// Keep the checkmarks live as the user presses F11 or Esc
document.addEventListener('fullscreenchange',       updateViewMenu);
document.addEventListener('webkitfullscreenchange', updateViewMenu);

// ── Speed button highlight ────────────────────────────────────────────────────

function updateSpeedButtons() {
  const paused = !!simPaused;
  document.querySelectorAll('[data-speed]').forEach((btn) => {
    const s = Number(btn.dataset.speed);
    const active = paused ? s === 0 : (s === simSpeedMul && s !== 0);
    btn.classList.toggle('is-active', active);
  });
}

// ── News menu ─────────────────────────────────────────────────────────────────

function populateNewsMenu() {
  const dropdown = document.getElementById('menu-news-list');
  if (!dropdown) return;
  if (typeof syncResolutionHistoryToForum === 'function') syncResolutionHistoryToForum();
  if (typeof syncPlayerForumPosts === 'function') syncPlayerForumPosts().catch((error) => console.warn('[Forum player post sync]', error));
  if (typeof syncPlayerNewsComments === 'function') syncPlayerNewsComments().catch((error) => console.warn('[Forum news comment sync]', error));

  if (typeof generateMonthlyForumPost === 'function' && !(city.forumPosts || []).length) {
    generateMonthlyForumPost();
  }
  const posts = typeof getForumPostsByRecency === 'function'
    ? getForumPostsByRecency('all', 4)
    : (city.forumPosts || []).slice(-4).reverse();
  if (posts.length === 0) {
    dropdown.innerHTML = `<div class="menu-drop-empty">${t('menu.noNews')}</div>`;
    return;
  }
  dropdown.replaceChildren(...posts.map((post) => {
    const entry = document.createElement('div');
    entry.className = 'menu-news-entry';
    const date = document.createElement('span');
    date.className = 'menu-news-date';
    date.textContent = `${typeof getForumCategoryLabel === 'function' ? getForumCategoryLabel(post.category) : post.category} · ${post.date}`;
    const text = document.createElement('span');
    text.className = 'menu-news-text';
    text.textContent = post.headline;
    entry.append(date, text);
    return entry;
  }));
}

// ── Settings menu ─────────────────────────────────────────────────────────────

function updateSettingsMenu() {
  const busStopStyleSelect = document.getElementById('menu-bus-stop-sign-style');
  if (busStopStyleSelect && typeof getBusStopSignStyle === 'function') busStopStyleSelect.value = getBusStopSignStyle();
  const buildingViewSelect = document.getElementById('menu-building-view');
  if (buildingViewSelect && typeof getBuildingViewMode === 'function') buildingViewSelect.value = getBuildingViewMode();
  document.getElementById('menu-bus-stop-signs')
    ?.classList.toggle('menu-checked', typeof areBusStopSignsVisible === 'function' && areBusStopSignsVisible());
  if (typeof updateRoadTileSetControls === 'function') updateRoadTileSetControls();
  document.getElementById('menu-auto-replace-plants')
    ?.classList.toggle('menu-checked', !!city.autoReplacePowerPlants);
  document.getElementById('menu-ai-news')
    ?.classList.toggle('menu-checked', typeof isAiNewsEnabled === 'function' && isAiNewsEnabled());
  document.getElementById('menu-transport-expansion')
    ?.classList.toggle('menu-checked', typeof isExpansionEnabled === 'function' && isExpansionEnabled('transport'));
  document.getElementById('menu-festivals')
    ?.classList.toggle('menu-checked', typeof areFestivalsEnabled === 'function' && areFestivalsEnabled());
  document.getElementById('menu-attract-mode')
    ?.classList.toggle('menu-checked', typeof isAttractModeEnabled !== 'function' || isAttractModeEnabled());
  ['en', 'zhHant', 'zhTW', 'ja'].forEach((language) => {
    document.getElementById(`menu-lang-${language}`)
      ?.classList.toggle('menu-checked', getCurrentLanguage() === language);
  });
}

// ── Sound menu ────────────────────────────────────────────────────────────────

function updateSoundMenu() {
  const btn = document.getElementById('menu-music-btn');
  if (btn) btn.textContent = isMusicPlaying ? t('menu.musicOn') : t('menu.musicOff');
}

// ── File actions ──────────────────────────────────────────────────────────────

async function returnToMainMenu() {
  if (isWorldGameActive() && !await globalThis.__worldGameHost.save(true)) return;
  // Auto-save current game, then go back to landing screen
  let pendingSave = Promise.resolve();
  if (!isTerrainCreatorMode) {
    pendingSave = saveGame() || Promise.resolve();   // async — fires in background; toast appears when done
  }
  isTerrainCreatorMode = false;
  if (typeof setTerrainEditorUiActive === 'function') setTerrainEditorUiActive(false);
  if (typeof setTransportModeActive === 'function') setTransportModeActive(false);
  stopSimTimer();

  // Show landing screen in main-menu state
  const screen   = document.getElementById('landing-screen');
  const menuDiv  = document.getElementById('landing-menu');
  const setup    = document.getElementById('landing-setup');
  if (screen)   screen.style.display   = 'flex';
  if (menuDiv)  menuDiv.style.display  = 'grid';
  if (setup)    setup.style.display    = 'none';
  screen?.classList.remove('is-setup');
  if (typeof setGameWorldVisible === 'function') setGameWorldVisible(false);
  if (typeof closeRoadTileSetWindow === 'function') closeRoadTileSetWindow();

  // Once the save is on its way, let the title screen's showcase city take over again.
  if (typeof restartAttractMode === 'function') {
    await pendingSave.catch(() => {});
    if (isWorldGameActive()) await leaveWorldGame();
    restartAttractMode(typeof activeScene !== 'undefined' ? activeScene : null);
  }
}

// ── Dialog helpers ────────────────────────────────────────────────────────────

function showDialog(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'flex';
}

function closeDialog(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

document.addEventListener('languagechange', () => {
  updateSettingsMenu();
  updateSoundMenu();
  if (typeof updateMapNavigationControls === 'function') updateMapNavigationControls();
  populateNewsMenu();
  if (typeof updateHUD === 'function') updateHUD();
  if (typeof prefetchSaveStatus === 'function') prefetchSaveStatus();
  if (typeof updateTerrainToolUi === 'function') updateTerrainToolUi();
  if (typeof updateZoneDensityBadges === 'function') updateZoneDensityBadges();
  if (typeof updateParkToolUi === 'function') updateParkToolUi();
  if (typeof updateOverlayWindow === 'function') updateOverlayWindow();
  if (typeof refreshInspectPanelLanguage === 'function') refreshInspectPanelLanguage();
});

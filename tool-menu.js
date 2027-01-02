// The tool menu and the pickers beside it (zone density, parks) open on a click and close on a click:
// on the same button again, anywhere else, or Esc - never on hover (Norton 2026-12-07: 滑鼠都用按開按收).
// They used to open as the pointer passed over and close 220 ms after it left; a finger's tap "enters"
// before it clicks and "leaves" as it lifts, so on a tablet in the desktop layout they flashed open and
// shut and the tool was never taken up (撳住宅區佢自己會彈回去), and with a mouse picking 低密度 from a
// menu that had opened by hover left the last tool in hand.

function setupToolMenu() {
  const menu = document.getElementById('tool-menu');
  if (!menu) return;

  const collapseBtn = document.getElementById('tool-menu-collapse');
  if (collapseBtn) {
    collapseBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      menu.classList.toggle('is-collapsed');
      collapseBtn.textContent = menu.classList.contains('is-collapsed') ? '▶' : '◀';
      closeToolCategoryFlyouts();
      closeToolPopups();
    });
  }

  // CITY GUIDE header doubles as the Transport Mode toggle (OpenTTD-style
  // separate play mode) - anywhere on the header except the collapse arrow.
  const guideHeader = document.getElementById('tool-menu-guide');
  if (guideHeader) {
    guideHeader.addEventListener('click', (event) => {
      if (event.target.closest('#tool-menu-collapse')) return;
      if (isTerrainCreatorMode) return;
      if (typeof setTransportModeActive === 'function') {
        setTransportModeActive(typeof isTransportModeActive === 'undefined' || !isTransportModeActive);
      }
      closeToolCategoryFlyouts();
      closeToolPopups();
    });
  }

  menu.addEventListener('pointerdown', (event) => event.stopPropagation());

  // Speed controls
  const speedControls = document.getElementById('speed-controls');
  if (speedControls) {
    speedControls.addEventListener('pointerdown', (e) => e.stopPropagation());
    speedControls.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      const speed = Number(btn.dataset.speed);
      setSimSpeed(speed);
      speedControls.querySelectorAll('.speed-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
    });
  }
  setupHouseToolMenu(menu);
  setupTerrainTool(menu);
  setupZoneDensityTools(menu);
  setupParkTool(menu);
  initSportsGroundToolMenu(menu);
  setupGroupedToolMenus(menu);

  // A cancelled pointer (the browser took it over, a call came in, ...) abandons the stroke:
  // previews are cleared and nothing is committed or spent.
  window.addEventListener('pointercancel', cancelPaintStroke);

  window.addEventListener('pointerup', (event) => {
    // The touch UI's map controller owns every finger; a finger lifting must neither commit
    // nor end a mouse or pen stroke that is still in progress.
    if (typeof isTouchUiProfile === 'function' && isTouchUiProfile()) return;
    const wasPainting = isPainting;
    // ── Zone rect-fill (BEFORE clearing state) ────────────────────────────────
    // Phaser defers its own pointerup event to the next update() frame, so the
    // window handler fires first.  We use this guaranteed-synchronous callback
    // to apply the rectangle fill while dragStartTile is still valid.
    if (isPainting && dragStartTile && isZoneTool() && activeScene) {
      const endTile = lastKnownTile ?? dragStartTile;
      fillZoneRect(activeScene, dragStartTile, endTile);
    }
    if (isPainting && dragStartTile && selectedTool === 'road' && activeScene) {
      const endTile = lastKnownTile ?? dragStartTile;
      commitRoadDrag(activeScene, dragStartTile, endTile);
    }
    // 地鐵路軌: dragged straight or round one corner, at the height picked in the flyout (metro-surface.js)
    if (isPainting && dragStartTile && selectedTool === 'metro-track' && activeScene && typeof commitMetroTrackDrag === 'function') {
      commitMetroTrackDrag(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 電車路軌: dragged along the roads, straight or round one corner (tram.js)
    if (isPainting && dragStartTile && selectedTool === 'tram-track' && activeScene && typeof commitTramTrackDrag === 'function') {
      commitTramTrackDrag(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 輕鐵路軌: along a road, over open ground or up on a viaduct, at the height picked (light-rail.js)
    if (isPainting && dragStartTile && selectedTool === 'light-rail-track' && activeScene && typeof commitLightRailTrackDrag === 'function') {
      commitLightRailTrackDrag(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 海底隧道: dragged from one shore across the sea to the other (undersea-tunnel.js)
    if (isPainting && dragStartTile && selectedTool === 'undersea-tunnel' && activeScene) {
      placeUnderseaTunnel(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 機場區: the rectangle dragged out marks the airport, or grows it (a click only says how: airport-estate.js)
    if (isPainting && dragStartTile && selectedTool === 'airfield-estate' && activeScene && typeof commitAirportEstateDrag === 'function') {
      commitAirportEstateDrag(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 貨櫃碼頭: the stretch of coast dragged out is the port, or lengthens one (port-estate-city.js)
    if (isPainting && dragStartTile && selectedTool === 'harbor' && activeScene && typeof commitPortEstateDrag === 'function') {
      commitPortEstateDrag(activeScene, dragStartTile, lastKnownTile ?? dragStartTile);
    }
    // 避風塘 水域: a drag adds (or with Shift cuts) a rectangle; a click without a drag does nothing.
    if (isPainting && dragStartTile && activeScene && typeof isTyphoonShelterBasinDrag === 'function' && isTyphoonShelterBasinDrag()) {
      const endTile = lastKnownTile ?? dragStartTile;
      if (endTile.row !== dragStartTile.row || endTile.col !== dragStartTile.col) {
        commitTyphoonShelterDrag(activeScene, dragStartTile, endTile, !!event?.shiftKey);
      } else {
        cancelTyphoonShelterDrag(activeScene);
      }
    }
    if (activeScene?.zonePreviewGraphic)        activeScene.zonePreviewGraphic.clear();
    if (activeScene?.bridgePreviewGraphic)      activeScene.bridgePreviewGraphic.clear();
    if (activeScene?.tunnelPreviewLabel)        activeScene.tunnelPreviewLabel.setVisible(false);
    if (activeScene?.buildingGuideGraphic)      activeScene.buildingGuideGraphic.clear();
    if (activeScene?.inspectHighlightGraphic)   activeScene.inspectHighlightGraphic.clear();

    // ── Clear paint state ─────────────────────────────────────────────────────
    isPainting     = false;
    lastEditedTile = null;
    dragStartTile  = null;
    lastPaintTile  = null;
    lastKnownTile  = null;
    clearHousePressTimer();
    clearTerrainPressTimer();
    Object.keys(zonePressTimers).forEach(clearZonePressTimer);
    if (wasPainting) closeToolPopups();
  });
  window.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('#tool-menu') && !event.target.closest('#zone-density-menu') && !event.target.closest('#park-picker')) {
      closeToolCategoryFlyouts();
    }
    if (event.target.closest('#house-size-menu') || event.target.closest('[data-tool="house"]')) return;
    closeHouseSizeMenu();
    if (!event.target.closest('#terrain-picker') && !event.target.closest('[data-tool="terrain"]')) {
      closeTerrainPicker();
    }
    if (!event.target.closest('#zone-density-menu') && !event.target.closest('[data-zone-type]')) {
      closeZoneDensityMenu();
    }
    if (!event.target.closest('#park-picker') && !event.target.closest('[data-tool="park"]')) {
      closeParkPicker();
    }
    if (!event.target.closest('#sports-ground-picker') && !event.target.closest('[data-tool="sports-ground"]')) {
      closeSportsGroundPicker();
    }
  });
  // The density menu and the park picker open on a click and close on a click anywhere outside them,
  // also where a control stops the click on its way up (the top bar's chips do): listened on the way down.
  window.addEventListener('pointerdown', (event) => {
    const target = event.target;
    if (!target?.closest) return;
    if (!target.closest('#zone-density-menu') && !target.closest('[data-zone-type]')) closeZoneDensityMenu();
    if (!target.closest('#park-picker') && !target.closest('[data-tool="park"]')) closeParkPicker();
  }, true);

  menu.addEventListener('click', (event) => {
    const groupButton = event.target.closest('[data-tool-group]');
    if (groupButton) {
      toggleToolGroup(groupButton);
      return;
    }

    const categoryButton = event.target.closest('[data-tool-category]');
    if (categoryButton) {
      if (categoryButton.dataset.toolCategory === 'inspect') {
        selectedTool = 'inspect';
        menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
          toolButton.classList.toggle('is-active', toolButton.dataset.tool === 'inspect');
        });
        updateToolCategoryState(menu, selectedTool);
        closeToolCategoryFlyouts();
        closeToolPopups();
        return;
      }
      toggleToolCategory(categoryButton);
      closeZoneDensityMenu();
      if (categoryButton.dataset.toolCategory !== 'parks') closeParkPicker();
      return;
    }

    const overlayButton = event.target.closest('[data-overlay]');
    if (overlayButton) {
      if (isTerrainCreatorMode) return;
      toggleOverlayMap(overlayButton.dataset.overlay);
      closeToolCategoryFlyouts();
      return;
    }

    const actionButton = event.target.closest('[data-action]');
    if (actionButton?.dataset.action === 'generate') {
      generateNewTerrain();
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'save-terrain') {
      saveTerrainPresetFromCurrentMap();
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'save') {
      saveGame();
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'rotate') {
      if (activeScene) rotateMap(activeScene, 1);
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'open-charts') {
      if (isTerrainCreatorMode) return;
      toggleChartWindow();
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'open-overlay-maps') {
      if (isTerrainCreatorMode) return;
      // Open the overlay window, defaulting to the last active overlay or 'pollution'
      const defaultOverlay = (typeof activeOverlay === 'string' && activeOverlay) ? activeOverlay : 'pollution';
      toggleOverlayMap(defaultOverlay);
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'new-bus-route') {
      if (isTerrainCreatorMode) return;
      if (typeof startNewTransportRoute === 'function') startNewTransportRoute();
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'open-transport-tab') {
      if (isTerrainCreatorMode) return;
      if (typeof openTransportWindowTab === 'function') {
        openTransportWindowTab(actionButton.dataset.transportTab);
      }
      closeToolCategoryFlyouts();
      return;
    }
    if (actionButton?.dataset.action === 'open-council-meeting') {
      if (isTerrainCreatorMode || (typeof isCouncilMeetingUnlocked === 'function' && !isCouncilMeetingUnlocked())) return;
      openLegislativeWindow();
      closeToolCategoryFlyouts();
      return;
    }

    const parkShortcut = event.target.closest('[data-park-shortcut]');
    if (parkShortcut) {
      selectedParkId = parkShortcut.dataset.parkShortcut;
      selectedTool = 'park';
      updateParkToolUi();
      updateToolCategoryState(menu, selectedTool);
      closeToolPopups();
      return;
    }

    // 地鐵路軌's height (metro-surface.js): picked, and the track tool taken up - the flyout left
    // open (taking a tool up closes it), to try another height
    // 輕鐵路軌's height (light-rail.js): picked, and the track tool taken up, the flyout left open
    // the road's 橋款 (road-flyovers.js): picked, and the road tool taken up, the flyout left open
    const bridgeStyleButton = event.target.closest('[data-bridge-style]');
    if (bridgeStyleButton) {
      if (typeof setRoadBridgeStyle === 'function') setRoadBridgeStyle(bridgeStyleButton.dataset.bridgeStyle);
      if (selectedTool !== 'road') {
        const panel = bridgeStyleButton.closest('.tool-flyout');
        const category = panel && menu.querySelector(`[data-tool-category="${panel.dataset.toolPanel}"]`);
        menu.querySelector('[data-tool="road"]')?.click();
        if (panel && category) {
          category.classList.add('is-open');
          panel.classList.add('is-open');
        }
      }
      return;
    }
    const lrtHeightButton = event.target.closest('[data-lrt-height]');
    if (lrtHeightButton) {
      if (typeof setLightRailHeight === 'function') setLightRailHeight(lrtHeightButton.dataset.lrtHeight);
      if (selectedTool !== 'light-rail-track') {
        const panel = lrtHeightButton.closest('.tool-flyout');
        const category = panel && menu.querySelector(`[data-tool-category="${panel.dataset.toolPanel}"]`);
        menu.querySelector('[data-tool="light-rail-track"]')?.click();
        if (panel && category) {
          category.classList.add('is-open');
          panel.classList.add('is-open');
        }
      }
      return;
    }
    const undergroundMode = event.target.closest('[data-metro-underground-mode]');
    if (undergroundMode) {
      if (typeof setMetroUndergroundMode === 'function') setMetroUndergroundMode(undergroundMode.checked);
      return;
    }
    const heightButton = event.target.closest('[data-metro-height]');
    if (heightButton) {
      if (typeof setMetroRailHeight === 'function') setMetroRailHeight(heightButton.dataset.metroHeight);
      if (selectedTool !== 'metro-track') {
        const panel = heightButton.closest('.tool-flyout');
        const category = panel && menu.querySelector(`[data-tool-category="${panel.dataset.toolPanel}"]`);
        const group = panel?.querySelector('[data-tool-group="metro-rail"]');
        menu.querySelector('[data-tool="metro-track"]')?.click();
        if (panel && category) {
          category.classList.add('is-open');
          panel.classList.add('is-open');
          positionToolFlyout(category, panel);
        }
        if (group && !group.classList.contains('is-open')) toggleToolGroup(group);
      }
      return;
    }

    const button = event.target.closest('[data-tool]');
    if (!button) return;

    if (isTerrainCreatorMode && button.dataset.tool !== 'terrain') {
      showToast(t('toast.terrainCreatorOnlyTerrainTools'), 'warning');
      closeToolCategoryFlyouts();
      return;
    }

    // ── House tool ────────────────────────────────────────────────────────
    if (button.dataset.tool === 'house' && didLongPressHouse) {
      didLongPressHouse = false;
      return;
    }
    if (button.dataset.tool === 'house') {
      selectedTool = 'house';
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === button);
      });
      updateToolCategoryState(menu, selectedTool);
      updateHouseToolUi();
      toggleHouseSizeMenu(button);
      closeToolCategoryFlyouts();
      return;
    }

    // ── Terrain tool ──────────────────────────────────────────────────────
    if (button.dataset.tool === 'terrain' && didLongPressTerrain) {
      didLongPressTerrain = false;
      return;
    }
    if (button.dataset.tool === 'terrain') {
      selectedTool = 'terrain';
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === button);
      });
      updateToolCategoryState(menu, selectedTool);
      updateTerrainToolUi();
      toggleTerrainPicker(button);
      closeToolCategoryFlyouts();
      return;
    }

    // ── Zone tools ────────────────────────────────────────────────────────
    const zoneType = button.dataset.zoneType;
    if (zoneType) {
      selectedTool = button.dataset.tool;
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === button);
      });
      updateToolCategoryState(menu, selectedTool);
      updateZoneDensityBadges();
      closeParkPicker();
      toggleZoneDensityMenu(button.dataset.tool, button);
      return;
    }

    // ── Park tool ────────────────────────────────────────────────────────
    if (button.dataset.tool === 'park') {
      selectedTool = 'park';
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === button);
      });
      updateToolCategoryState(menu, selectedTool);
      closeZoneDensityMenu();
      toggleParkPicker(button);
      return;
    }

    // ── Landmark tools (population/policy gated) ───────────────────────────
    const landmarkBuildingType = LANDMARK_TOOL_BUILDING_TYPES[button.dataset.tool];
    if (landmarkBuildingType && typeof getSpecialBuildingUnlockState === 'function') {
      const state = getSpecialBuildingUnlockState(landmarkBuildingType);
      if (!state.unlocked) {
        showToast(describeSpecialBuildingLockReason(state), 'warning');
        closeToolCategoryFlyouts();
        return;
      }
    }

    selectedTool = button.dataset.tool;
    menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
      toolButton.classList.toggle('is-active', toolButton === button);
    });
    updateToolCategoryState(menu, selectedTool);
    updateHouseToolUi();
    closeToolPopups();
    // 機場區: what the airport is to have is said first, then its land dragged (airport-estate.js 機場規劃)
    if (selectedTool === 'airfield-estate' && typeof openAirportEstatePlanDialog === 'function'
      && !(typeof airportEstateDialogQuiet !== 'undefined' && airportEstateDialogQuiet)) openAirportEstatePlanDialog();

    // When switching away from inspect: clear the highlight and hide the tooltip.
    // When switching TO inspect: nothing to do — hover will show them naturally.
    if (selectedTool !== 'inspect') {
      lastInspectTile = null;
      if (activeScene?.inspectHighlightGraphic) activeScene.inspectHighlightGraphic.clear();
      const dbgEl = document.getElementById('tile-debug');
      if (dbgEl) dbgEl.style.display = 'none';
    }
  });

  setupJukebox();
  setupRotateCluster();
  setupTerrainMiniMapControls();
  if (typeof setupCityMinimap === 'function') setupCityMinimap();
  initChartControls();
  updateLandmarkToolUi();
}

function getToolCategoryForTool(tool) {
  if (tool === 'inspect') return 'inspect';
  if (tool === 'terrain') return 'terrain';
  // 海事處: the shelters and their waterfront buildings
  if (tool === 'typhoon-shelter' || tool === 'fish-market' || tool === 'seafood-restaurant' || tool === 'fish-loading-bay') return 'marine';
  if (tool === 'road') return 'roads';
  if (tool === 'bus-stop' || tool === 'bus-depot') return 'transport';
  if (tool === 'ferry-pier' || tool === 'ferry-route') return 'transport-ferry';
  if (tool === 'metro-station' || tool === 'metro-line') return 'transport-metro';
  if (tool === 'tram-track' || tool === 'tram-stop' || tool === 'tram-line') return 'transport-tram';
  if (tool === 'light-rail-track' || tool === 'light-rail-station' || tool === 'light-rail-line') return 'transport-lightrail';
  if (tool === 'district-sign') return 'maps';
  if (tool === 'zone-res' || tool === 'zone-com' || tool === 'zone-ind' || tool === 'dezone') return 'zones';
  if (tool === 'power-line' || tool === 'power-coal' || tool === 'power-solar') return 'power';
  if (
    tool === 'fire-station'
    || tool === 'police-station'
    || tool === 'hospital'
    || tool === 'primary-school'
    || tool === 'secondary-school'
    || tool === 'community-college'
    || tool === 'university'
    || tool === 'legislative-council'
    || tool === 'stock-exchange'
    || tool === 'public-market'
    || tool === 'shun-tak-centre'
    || tool === 'macau-terminal'
    || tool === 'gateway-towers'
    || tool === 'ocean-centre'
    || tool === 'ocean-terminal'
    || tool === 'community-centre'
    || tool === 'harbor'
    || tool === 'cruise-terminal'
    || tool === 'airport'
    || tool === 'airport-terminal'
    || tool === 'airport-runway'
    || tool === 'airport-tower-small'
    || tool === 'airport-tower-large'
    || tool === 'airport-radar'
    || tool === 'airport-light-mast'
    || tool === 'airport-fire-station'
    || tool === 'airport-fuel-farm'
    || tool === 'airport-car-park'
    || tool === 'airport-terminal-small'
    || tool === 'airport-terminal-medium'
    || tool === 'airfield-estate'
    || tool === 'airfield-runway'
    || tool === 'airfield-taxiway'
    || tool === 'airfield-apron'
  ) return 'services';
  if (
    tool === 'park'
    || tool === 'sports-ground'
    || tool === 'tree'
    || tool === 'library'
    || tool === 'cultural-center'
    || tool === 'space-museum'
    || tool === 'heritage-temple'
    || tool === 'grand-temple'
    || tool === 'heritage-church'
    || tool === 'indoor-coliseum'
    || tool === 'football-stadium'
    || tool === 'racecourse'
  ) return 'parks';
  if (
    tool === 'exhibition-center'
    || tool === 'buddha-statue'
    || tool === 'walled-city-park'
    || tool === 'murray-house'
    || tool === 'waterfront-hotel'
    || tool === 'ocean-park'
    || tool === 'wetland-park'
  ) return 'landmarks';
  if (tool === 'house') return 'buildings';
  return null;
}

function updateToolCategoryState(menu = document.getElementById('tool-menu'), tool = selectedTool) {
  if (!menu) return;
  clearPlacementGuides();
  // 避風塘: shows its mode bar and planning overlay while selected, hides them otherwise.
  if (typeof syncTyphoonShelterTool === 'function') syncTyphoonShelterTool();
  const activeCategory = getToolCategoryForTool(tool);
  // the transport hint bar follows the tool in hand (transport-ui.js)
  if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
  menu.querySelectorAll('[data-tool-category]').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.toolCategory === activeCategory);
  });
  menu.querySelectorAll('.tool-flyout [data-tool]').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.tool === tool);
  });
  menu.querySelectorAll('[data-tool-group]').forEach((button) => {
    const items = menu.querySelector(`[data-tool-group-items="${button.dataset.toolGroup}"]`);
    const selectedPoolShortcut = tool === 'park' && selectedParkId === 'swimming_pool';
    const containsActiveTool = selectedPoolShortcut
      ? Boolean(items?.querySelector('[data-park-shortcut="swimming_pool"]'))
      : Boolean(items?.querySelector(`[data-tool="${tool}"]`));
    button.classList.toggle('has-active-tool', containsActiveTool);
  });
}

function clearPlacementGuides() {
  activeScene?.buildingGuideGraphic?.clear();
  activeScene?.busStopHighlightGraphic?.clear();
}

function toggleToolCategory(categoryButton) {
  const category = categoryButton?.dataset.toolCategory;
  const panel = category ? document.querySelector(`.tool-flyout[data-tool-panel="${category}"]`) : null;
  if (!panel) return;
  if (panel.classList.contains('is-open')) {
    closeToolCategoryFlyouts();
    return;
  }
  openToolCategory(categoryButton, panel);
}

function openToolCategory(categoryButton, panel) {
  closeToolCategoryFlyouts();
  positionToolFlyout(categoryButton, panel);
  categoryButton.classList.add('is-open');
  panel.classList.add('is-open');
}

// Pickers open beside their button but stay inside the window: on a short screen a long list
// (the park picker ends with Victoria Park) moves up, and scrolls if it is taller than the
// window. Call once the popup is open, so it can be measured.
function placePopupBesideTrigger(popup, bounds) {
  popup.style.maxHeight = '';
  popup.style.overflowY = '';
  popup.style.left = `${Math.round(bounds.right + 8)}px`;
  const height = popup.getBoundingClientRect().height;
  const top = Math.max(8, Math.min(bounds.top, window.innerHeight - height - 8));
  popup.style.top = `${top}px`;
  if (height > window.innerHeight - 16) {
    popup.style.maxHeight = `${window.innerHeight - 16}px`;
    popup.style.overflowY = 'auto';
  }
}

function positionToolFlyout(categoryButton, panel) {
  const bounds = categoryButton.getBoundingClientRect();
  const menu = document.getElementById('tool-menu');
  const menuBounds = menu?.getBoundingClientRect();
  panel.style.maxHeight = '';
  panel.style.left = `${Math.round((menuBounds?.right ?? bounds.right) + 8)}px`;
  panel.style.top = `${Math.max(8, Math.min(bounds.top, window.innerHeight - 48))}px`;

  requestAnimationFrame(() => {
    const panelBounds = panel.getBoundingClientRect();
    const maxTop = Math.max(8, window.innerHeight - panelBounds.height - 8);
    const top = Math.max(8, Math.min(bounds.top, maxTop));
    panel.style.top = `${top}px`;
    panel.style.maxHeight = `${Math.max(120, window.innerHeight - top - 8)}px`;
  });
}

function closeToolCategoryFlyouts() {
  const menu = document.getElementById('tool-menu');
  menu?.querySelectorAll('[data-tool-category].is-open').forEach((button) => {
    button.classList.remove('is-open');
  });
  document.querySelectorAll('.tool-flyout.is-open').forEach((panel) => {
    panel.classList.remove('is-open');
  });
  closeToolGroups();
}

function setupGroupedToolMenus(menu) {
  menu.querySelectorAll('[data-tool-group]').forEach((button) => {
    button.setAttribute('aria-expanded', 'false');
  });
}

function toggleToolGroup(button) {
  const panel = button.closest('.tool-flyout');
  const items = panel?.querySelector(`[data-tool-group-items="${button.dataset.toolGroup}"]`);
  if (!panel || !items) return;
  const shouldOpen = items.hidden;
  closeToolGroups(panel);
  if (!shouldOpen) return;
  items.hidden = false;
  button.classList.add('is-open');
  button.setAttribute('aria-expanded', 'true');
  const category = panel.dataset.toolPanel;
  const categoryButton = document.querySelector(`[data-tool-category="${category}"]`);
  if (categoryButton) positionToolFlyout(categoryButton, panel);
  requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest' }));
}

function closeToolGroups(root = document) {
  root.querySelectorAll('[data-tool-group].is-open').forEach((button) => {
    button.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
  });
  root.querySelectorAll('[data-tool-group-items]').forEach((items) => {
    items.hidden = true;
  });
}

function setupHouseToolMenu(menu) {
  const houseButton = menu.querySelector('[data-tool="house"]');
  const sizeMenu = document.getElementById('house-size-menu');
  if (!houseButton || !sizeMenu) return;

  houseButton.addEventListener('pointerdown', () => {
    didLongPressHouse = false;
    clearHousePressTimer();
    housePressTimer = window.setTimeout(() => {
      didLongPressHouse = true;
      selectedTool = 'house';
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === houseButton);
      });
      updateToolCategoryState(menu, selectedTool);
      openHouseSizeMenu(houseButton);
      closeToolCategoryFlyouts();
    }, 450);
  });

  houseButton.addEventListener('pointerleave', clearHousePressTimer);

  sizeMenu.addEventListener('pointerdown', (event) => event.stopPropagation());
  sizeMenu.addEventListener('click', (event) => {
    const modelButton = event.target.closest('[data-house-model-index]');
    if (modelButton) {
      const setKey = modelButton.dataset.houseModelSet;
      const index = Number(modelButton.dataset.houseModelIndex);
      if (!setKey || Number.isNaN(index)) return;
      selectedHouseSet = setKey;
      selectedTool = 'house';
      setSelectedHouseIndex(setKey, index);
      updateHouseToolUi();
      openHouseSizeMenu();
      return;
    }

    const button = event.target.closest('[data-house-set]');
    if (!button) return;

    selectedHouseSet = button.dataset.houseSet;
    selectedTool = 'house';
    setSelectedHouseIndex(selectedHouseSet, getSelectedHouseIndex(selectedHouseSet));
    updateHouseToolUi();
    openHouseSizeMenu();
  });
}

function cancelPaintStroke() {
  if (activeScene?.zonePreviewGraphic)        activeScene.zonePreviewGraphic.clear();
  if (activeScene?.bridgePreviewGraphic)      activeScene.bridgePreviewGraphic.clear();
  if (activeScene?.tunnelPreviewLabel)        activeScene.tunnelPreviewLabel.setVisible(false);
  if (activeScene?.buildingGuideGraphic)      activeScene.buildingGuideGraphic.clear();
  if (activeScene?.inspectHighlightGraphic)   activeScene.inspectHighlightGraphic.clear();
  if (isPainting && activeScene && typeof isTyphoonShelterBasinDrag === 'function' && isTyphoonShelterBasinDrag()) {
    cancelTyphoonShelterDrag(activeScene);
  }
  isPainting     = false;
  lastEditedTile = null;
  dragStartTile  = null;
  lastPaintTile  = null;
  lastKnownTile  = null;
  clearHousePressTimer();
  clearTerrainPressTimer();
  Object.keys(zonePressTimers).forEach(clearZonePressTimer);
}

function clearHousePressTimer() {
  if (!housePressTimer) return;
  window.clearTimeout(housePressTimer);
  housePressTimer = null;
}

// ── Terrain tool (single button + long-press popup) ───────────────────────────

function setupTerrainTool(menu) {
  const terrainButton = menu.querySelector('[data-tool="terrain"]');
  const picker = document.getElementById('terrain-picker');
  if (!terrainButton || !picker) return;

  terrainButton.addEventListener('pointerdown', () => {
    didLongPressTerrain = false;
    clearTerrainPressTimer();
    terrainPressTimer = window.setTimeout(() => {
      didLongPressTerrain = true;
      selectedTool = 'terrain';
      menu.querySelectorAll('[data-tool]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === terrainButton);
      });
      updateToolCategoryState(menu, selectedTool);
      openTerrainPicker(terrainButton);
      closeToolCategoryFlyouts();
    }, 450);
  });

  terrainButton.addEventListener('pointerleave', clearTerrainPressTimer);

  picker.addEventListener('pointerdown', (e) => e.stopPropagation());
  picker.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-terrain-key]');
    if (!btn) return;
    selectedTerrainType = btn.dataset.terrainKey;
    selectedTool = 'terrain';
    closeTerrainPicker();
    updateTerrainToolUi();
    // Activate the terrain button
    menu.querySelectorAll('[data-tool]').forEach((b) => {
      b.classList.toggle('is-active', b === terrainButton);
    });
  });
}

function clearTerrainPressTimer() {
  if (!terrainPressTimer) return;
  window.clearTimeout(terrainPressTimer);
  terrainPressTimer = null;
}

function openTerrainPicker(triggerButton = document.querySelector('[data-tool="terrain"]')) {
  const picker = document.getElementById('terrain-picker');
  if (!picker) return;

  picker.innerHTML = '';
  TERRAIN_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'popup-button';
    btn.type = 'button';
    btn.dataset.terrainKey = opt.key;
    btn.classList.toggle('is-active', opt.key === selectedTerrainType);
    const labelText = getTerrainLabel(opt);
    btn.title = labelText;

    const swatch = document.createElement('span');
    swatch.className = `swatch ${opt.swatchClass}`;
    swatch.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'popup-label';
    label.textContent = labelText;

    btn.append(swatch, label);
    picker.append(btn);
  });

  picker.classList.add('is-open');
  const triggerBounds = triggerButton?.getBoundingClientRect();
  if (triggerBounds) placePopupBesideTrigger(picker, triggerBounds);
}

function closeTerrainPicker() {
  document.getElementById('terrain-picker')?.classList.remove('is-open');
}

function toggleTerrainPicker(triggerButton) {
  const picker = document.getElementById('terrain-picker');
  if (picker?.classList.contains('is-open')) closeTerrainPicker();
  else openTerrainPicker(triggerButton);
}

function updateTerrainToolUi() {
  const swatch = document.getElementById('terrain-tool-swatch');
  const badge  = document.getElementById('terrain-tool-badge');
  const opt = TERRAIN_OPTIONS.find((o) => o.key === selectedTerrainType) ?? TERRAIN_OPTIONS[0];

  if (swatch) {
    swatch.className = `swatch ${opt.swatchClass}`;
  }
  if (badge) {
    badge.textContent = opt.emoji;
  }

  const btn = document.querySelector('[data-tool="terrain"]');
  if (btn) {
    btn.title = t('tool.terrain', { terrain: getTerrainLabel(opt) });
    btn.setAttribute('aria-label', btn.title);
  }
}

function setTerrainEditorUiActive(active) {
  document.body?.classList.toggle('terrain-editor-mode', !!active);
  if (active) {
    closeOverlayWindow();
    closeToolPopups();
    closeToolCategoryFlyouts();
    document.getElementById('budget-detail')?.classList.remove('is-open');
    document.getElementById('budget-window')?.classList.remove('is-open');
    document.getElementById('inspect-panel')?.style.setProperty('display', 'none');
    selectedTool = 'terrain';
    updateToolCategoryState();
    updateTerrainToolUi();
    scheduleTerrainMiniMapUpdate();
  } else {
    if (terrainMiniMapRaf !== null) {
      cancelAnimationFrame(terrainMiniMapRaf);
      terrainMiniMapRaf = null;
    }
  }
}

// ── Zone density tools (Windows-style cascading submenu) ─────────────────────

function setupZoneDensityTools(menu) {
  const densityMenu = document.getElementById('zone-density-menu');
  if (!densityMenu) return;

  // (opened by a click on 住宅區／商業區／工業區 - setupToolMenu's click handler - and closed by a click)
  densityMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
  // Whatever is picked here takes the zone tool up too, as the park, sports-ground, house and
  // terrain pickers do (choosing 低密度 used to leave the last tool in hand, so every click on the
  // map laid power line - web players, 2026-12-07).
  const takeUpZoneTool = (zoneType) => {
    const toolKey = zoneType ? `zone-${zoneType}` : null;
    if (!toolKey || (typeof isTerrainCreatorMode !== 'undefined' && isTerrainCreatorMode)) return;
    selectedTool = toolKey;
    menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
      toolButton.classList.toggle('is-active', toolButton.dataset.tool === toolKey);
    });
    updateToolCategoryState(menu, selectedTool);
  };
  densityMenu.addEventListener('click', (event) => {
    const industrialButton = event.target.closest('[data-industry]');
    if (industrialButton) {
      selectedIndustrialType = industrialButton.dataset.industry;
      takeUpZoneTool('ind');
      closeZoneDensityMenu();
      updateZoneDensityBadges();
      return;
    }
    // 私人／公屋／居屋 (housing-types.js): the residential tool's housing type
    const housingButton = event.target.closest('[data-housing]');
    if (housingButton) {
      if (housingButton.disabled) return;
      selectedHousingType = housingButton.dataset.housing;
      takeUpZoneTool('res');
      closeZoneDensityMenu();
      updateZoneDensityBadges();
      // 公屋／居屋屋邨: the first time, how an estate is planned (housing-estates.js)
      if (selectedHousingType !== 'private' && typeof showHousingEstateTipOnce === 'function') showHousingEstateTipOnce();
      return;
    }
    const btn = event.target.closest('[data-density]');
    if (!btn) return;
    const zoneType = densityMenu.dataset.currentZone; // 'res', 'com', or 'ind'
    const density  = Number(btn.dataset.density);
    if (zoneType) selectedZoneDensity[zoneType] = density;
    takeUpZoneTool(zoneType);
    closeZoneDensityMenu();
    updateZoneDensityBadges();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeZoneDensityMenu();
  });
}

function clearZonePressTimer(toolKey) {
  if (!zonePressTimers[toolKey]) return;
  window.clearTimeout(zonePressTimers[toolKey]);
  zonePressTimers[toolKey] = null;
}

function openZoneDensityMenu(toolKey, triggerButton) {
  const densityMenu = document.getElementById('zone-density-menu');
  if (!densityMenu) return;

  // Determine zone letter and current density
  const zoneType = toolKey.replace('zone-', '');          // 'res', 'com', 'ind'
  const housingType = zoneType === 'res' ? getSelectedHousingType() : 'private';
  const science = zoneType === 'ind' && getSelectedIndustrialType() === 'science';
  const letter   = zoneType === 'res' ? getHousingZoneLetter(housingType) : zoneType === 'com' ? 'C' : science ? 'S' : 'I';
  const colorKey = zoneType === 'res' ? getHousingZoneColorKey(housingType) : science ? 'sci' : zoneType;
  // 公屋／居屋 are not zoned by group: always 甲類 (tools.js getHousingZoneDensity)
  const unclassedHousing = housingType === 'public' || housingType === 'hos';
  const baseCost = zoneType === 'res' ? 50 : zoneType === 'com' ? 60 : 50;
  const currentDensity = zoneType === 'res' && typeof getHousingZoneDensity === 'function'
    ? getHousingZoneDensity(selectedZoneDensity.res ?? 1, housingType)
    : selectedZoneDensity[zoneType] ?? 1;
  const maxDensity = typeof getDistrictMaxZoneDensity === 'function' ? getDistrictMaxZoneDensity() : DENSITY_HIGH;
  const zoningCost = (amount) => (typeof getDistrictZoningCost === 'function' ? getDistrictZoningCost(amount) : Math.round(amount));

  densityMenu.dataset.currentZone = zoneType;
  densityMenu.innerHTML = '';

  if (unclassedHousing) {
    const note = document.createElement('div');
    note.className = 'popup-section-label';
    note.textContent = t('zone.housingMinDensityTip');
    densityMenu.append(note);
  }

  (unclassedHousing ? [] : ZONE_DENSITY_OPTIONS).forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'popup-button';
    btn.type = 'button';
    btn.dataset.density = opt.density;
    btn.classList.toggle('is-active', opt.density === currentDensity);
    // 地區特色: densities above the district's height cap cannot be picked
    if (opt.density > maxDensity) {
      btn.disabled = true;
      btn.title = t('district.heightCapTip');
    }

    const block = document.createElement('span');
    block.className = `zone-block ${colorKey}`;
    block.textContent = `${letter}${opt.density}`;

    const label = document.createElement('span');
    label.className = 'popup-label';
    label.textContent = getDensityLabel(opt.density, zoneType);

    const cost = document.createElement('span');
    cost.className = 'popup-cost';
    cost.textContent = `$${zoningCost(baseCost * [1, 1.5, 2.5][opt.density - 1])}`;

    btn.append(block, label, cost);
    densityMenu.append(btn);
  });

  if (zoneType === 'res') {
    const heading = document.createElement('div');
    heading.className = 'popup-section-label';
    heading.textContent = t('zone.housingType');
    densityMenu.append(heading);
    ['private', 'public', 'hos'].forEach((type) => {
      const btn = document.createElement('button');
      btn.className = 'popup-button';
      btn.type = 'button';
      btn.dataset.housing = type;
      btn.classList.toggle('is-active', type === housingType);
      btn.title = t(`zone.housingTip.${type}`);
      // 第 1 章: private homes only (housing-types.js)
      if (typeof isHousingTypeAvailable === 'function' && !isHousingTypeAvailable(type)) {
        btn.disabled = true;
        btn.title = t('zone.housingLockedChapter');
      }
      const block = document.createElement('span');
      block.className = `zone-block ${getHousingZoneColorKey(type)}`;
      block.textContent = getHousingZoneLetter(type);
      const label = document.createElement('span');
      label.className = 'popup-label';
      label.textContent = t(`zone.housing.${type}`);
      btn.append(block, label);
      densityMenu.append(btn);
    });
  }

  if (zoneType === 'ind') {
    const heading = document.createElement('div');
    heading.className = 'popup-section-label';
    heading.textContent = t('zone.industryType');
    densityMenu.append(heading);
    ['regular', 'science'].forEach((type) => {
      const btn = document.createElement('button');
      btn.className = 'popup-button';
      btn.type = 'button';
      btn.dataset.industry = type;
      btn.classList.toggle('is-active', type === getSelectedIndustrialType());
      btn.title = t(`zone.industryTip.${type}`);
      const block = document.createElement('span');
      block.className = `zone-block ${type === 'science' ? 'sci' : 'ind'}`;
      block.textContent = type === 'science' ? 'S' : 'I';
      const label = document.createElement('span');
      label.className = 'popup-label';
      label.textContent = t(`zone.industry.${type}`);
      const demand = document.createElement('span');
      demand.className = 'popup-cost';
      const value = (type === 'science' ? city.demandScienceI : city.demandRegularI) ?? city.demandI ?? 0;
      demand.textContent = `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
      btn.append(block, label, demand);
      densityMenu.append(btn);
    });
    const hint = document.createElement('div');
    hint.className = 'popup-section-label';
    hint.textContent = t(`zone.industryTip.${science ? 'science' : 'regular'}`);
    densityMenu.append(hint);
  }

  densityMenu.classList.add('is-open');
  placePopupBesideTrigger(densityMenu, triggerButton.getBoundingClientRect());
}

function closeZoneDensityMenu() {
  document.getElementById('zone-density-menu')?.classList.remove('is-open');
}

function toggleZoneDensityMenu(toolKey, triggerButton) {
  const densityMenu = document.getElementById('zone-density-menu');
  const zoneType = toolKey.replace('zone-', '');
  if (densityMenu?.classList.contains('is-open') && densityMenu.dataset.currentZone === zoneType) {
    closeZoneDensityMenu();
  } else {
    openZoneDensityMenu(toolKey, triggerButton);
  }
}

// 私人 R, 公屋 公/P, 居屋 居/H (housing-types.js)
function getHousingZoneLetter(housingType) {
  if (housingType === 'public') return t('zone.publicLetter');
  if (housingType === 'hos') return t('zone.hosLetter');
  return 'R';
}

function getHousingZoneColorKey(housingType) {
  return housingType === 'public' ? 'pub' : housingType === 'hos' ? 'hos' : 'res';
}

function updateZoneDensityBadges() {
  const ZONE_COSTS = { res: COST_ZONE_RES, com: COST_ZONE_COM, ind: COST_ZONE_IND };
  ['res', 'com', 'ind'].forEach((type) => {
    const el = document.getElementById(`zone-${type}-badge`);
    const housingType = type === 'res' ? getSelectedHousingType() : 'private';
    const science = type === 'ind' && getSelectedIndustrialType() === 'science';
    const density = type === 'res' && typeof getHousingZoneDensity === 'function'
      ? getHousingZoneDensity(selectedZoneDensity[type] ?? 1, housingType)
      : selectedZoneDensity[type] ?? 1;
    const letter = type === 'res' ? getHousingZoneLetter(housingType) : type === 'com' ? 'C' : science ? 'S' : 'I';
    if (el) el.textContent = `${letter}${density}`;

    // Update button tooltip to reflect current density + cost
    const btn = document.querySelector(`[data-tool="zone-${type}"]`);
    if (btn) {
      const baseCost = (ZONE_COSTS[type] ?? 50) * (DENSITY_COST_MUL[density] ?? 1);
      const cost = typeof getDistrictZoningCost === 'function' ? getDistrictZoningCost(baseCost) : Math.round(baseCost);
      const zone = type === 'res' && housingType !== 'private' ? t(`zone.housing.${housingType}`)
        : science ? t('zone.industry.science') : getZoneLabel(type);
      const densityName = getDensityLabel(density, type);
      const title = t('tool.zone', { zone, density: densityName, cost });
      btn.title = title;
      btn.setAttribute('aria-label', t('tool.zoneAria', { zone, density: densityName }));
    }
  });
}

// ── Park tool (Windows-style cascading submenu) ───────────────────────────────

function setupParkTool(menu) {
  const parkButton = menu.querySelector('[data-tool="park"]');
  const picker = document.getElementById('park-picker');
  if (!parkButton || !picker) return;

  // (opened by a click on the park row - setupToolMenu's click handler - and closed by a click)
  picker.addEventListener('pointerdown', (event) => event.stopPropagation());
  picker.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-park-id]');
    if (!btn) return;

    selectedParkId = btn.dataset.parkId;
    selectedTool = 'park';
    closeParkPicker();
    updateParkToolUi();
    menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
      toolButton.classList.toggle('is-active', toolButton === parkButton);
    });
    updateToolCategoryState(menu, selectedTool);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeParkPicker();
  });
}

function openParkPicker(triggerButton = document.querySelector('[data-tool="park"]')) {
  const picker = document.getElementById('park-picker');
  if (!picker) return;

  picker.innerHTML = '';
  PARK_OPTIONS.filter((opt) => opt.id !== 'swimming_pool' && !opt.estateOnly).forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'popup-button';
    btn.type = 'button';
    btn.dataset.parkId = opt.id;
    btn.classList.toggle('is-active', opt.id === selectedParkId);

    const icon = document.createElement('span');
    icon.className = 'park-popup-icon';
    icon.textContent = opt.icon;
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'popup-label';
    label.textContent = `${getParkLabel(opt)} ${opt.badge}`;

    const cost = document.createElement('span');
    cost.className = 'popup-cost';
    cost.textContent = `$${opt.cost}`;

    btn.append(icon, label, cost);
    picker.append(btn);
  });

  picker.classList.add('is-open');
  const bounds = triggerButton?.getBoundingClientRect();
  if (bounds) placePopupBesideTrigger(picker, bounds);
}

function closeParkPicker() {
  document.getElementById('park-picker')?.classList.remove('is-open');
}

function toggleParkPicker(triggerButton) {
  if (document.getElementById('park-picker')?.classList.contains('is-open')) closeParkPicker();
  else openParkPicker(triggerButton);
}

function getSelectedParkOption() {
  return PARK_OPTIONS.find((opt) => opt.id === selectedParkId) ?? PARK_OPTIONS[0];
}

function getParkOptionBySpriteKey(spriteKey) {
  const option = PARK_OPTIONS.find((opt) => getParkModels(opt.spriteKey).some((model) => model.spriteKey === spriteKey));
  if (option) return { ...option, spriteKey, titleKey: PARK_MODELS[spriteKey]?.titleKey ?? option.titleKey };
  return PARK_OPTIONS.find((opt) => opt.spriteKey === spriteKey)
    ?? PARK_OPTIONS.find((opt) => opt.spriteKey === 'park_small_open');
}

// ── Sports Ground picker ──────────────────────────────────────────────────────

let selectedSportsGroundId = 'sports_ground_small';
let sportsGroundPressTimer = null;

function getSelectedSportsGroundOption() {
  return SPORT_GROUND_OPTIONS.find((opt) => opt.id === selectedSportsGroundId) ?? SPORT_GROUND_OPTIONS[0];
}

function openSportsGroundPicker(triggerButton = document.querySelector('[data-tool="sports-ground"]')) {
  const picker = document.getElementById('sports-ground-picker');
  if (!picker) return;

  picker.innerHTML = '';
  SPORT_GROUND_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'popup-button';
    btn.type = 'button';
    btn.dataset.sportId = opt.id;
    btn.classList.toggle('is-active', opt.id === selectedSportsGroundId);

    const icon = document.createElement('span');
    icon.className = 'park-popup-icon';
    icon.textContent = opt.icon;
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'popup-label';
    label.textContent = `${t(opt.titleKey)} ${opt.badge}`;

    const cost = document.createElement('span');
    cost.className = 'popup-cost';
    cost.textContent = `$${opt.cost}`;

    btn.append(icon, label, cost);
    picker.append(btn);
  });

  picker.classList.add('is-open');
  const bounds = triggerButton?.getBoundingClientRect();
  if (bounds) placePopupBesideTrigger(picker, bounds);
}

function closeSportsGroundPicker() {
  document.getElementById('sports-ground-picker')?.classList.remove('is-open');
}

function toggleSportsGroundPicker(triggerButton) {
  const picker = document.getElementById('sports-ground-picker');
  if (picker?.classList.contains('is-open')) closeSportsGroundPicker();
  else openSportsGroundPicker(triggerButton);
}

function updateSportsGroundToolUi() {
  const btn = document.querySelector('[data-tool="sports-ground"]');
  const badge = document.getElementById('sports-ground-tool-badge');
  const icon = document.getElementById('sports-ground-tool-icon');
  const opt = getSelectedSportsGroundOption();
  if (!btn || !opt) return;

  if (badge) badge.textContent = opt.badge;
  if (icon) icon.textContent = opt.icon;
  btn.title = t('tool.sportsGround', { name: t(opt.titleKey), badge: opt.badge, cost: opt.cost });
  btn.setAttribute('aria-label', btn.title);
}

function initSportsGroundToolMenu(menu) {
  const sgButton = menu.querySelector('[data-tool="sports-ground"]');
  if (!sgButton) return;

  const picker = document.getElementById('sports-ground-picker');
  if (!picker) return;

  sgButton.addEventListener('pointerdown', () => {
    sportsGroundPressTimer = window.setTimeout(() => {
      sportsGroundPressTimer = null;
      toggleSportsGroundPicker(sgButton);
    }, 350);
  });

  sgButton.addEventListener('pointerup', () => {
    if (sportsGroundPressTimer) {
      clearTimeout(sportsGroundPressTimer);
      sportsGroundPressTimer = null;
      selectedTool = 'sports-ground';
      closeSportsGroundPicker();
      updateSportsGroundToolUi();
      menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
        toolButton.classList.toggle('is-active', toolButton === sgButton);
      });
    }
  });

  sgButton.addEventListener('pointerleave', () => {
    if (!sportsGroundPressTimer) return;
    clearTimeout(sportsGroundPressTimer);
    sportsGroundPressTimer = null;
  });

  picker.addEventListener('pointerdown', (event) => event.stopPropagation());
  picker.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-sport-id]');
    if (!btn) return;
    selectedSportsGroundId = btn.dataset.sportId;
    selectedTool = 'sports-ground';
    closeSportsGroundPicker();
    updateSportsGroundToolUi();
    menu.querySelectorAll('[data-tool]').forEach((toolButton) => {
      toolButton.classList.toggle('is-active', toolButton === sgButton);
    });
  });
}

function updateParkToolUi() {
  const btn = document.querySelector('[data-tool="park"]');
  const badge = document.getElementById('park-tool-badge');
  const icon = document.getElementById('park-tool-icon');
  const opt = getSelectedParkOption();
  if (!btn || !opt) return;

  if (badge) badge.textContent = opt.badge;
  if (icon) icon.textContent = opt.icon;
  btn.title = t('tool.park', { name: getParkLabel(opt), badge: opt.badge, cost: opt.cost });
  btn.setAttribute('aria-label', btn.title);
}

// ── Landmark tools (population/policy gated) ──────────────────────────────

function describeSpecialBuildingLockReason(state) {
  if (state.reason === 'population') return t('toast.landmarkLocked.population', { count: state.threshold.toLocaleString() });
  if (state.reason === 'attractiveness') return t('toast.landmarkLocked.attractiveness', { value: state.threshold });
  if (state.reason === 'building') return t('toast.landmarkLocked.building', { building: t(`toolRow.${toCamelToolKey(state.requires)}`) });
  if (state.reason === 'policy') return t('toast.landmarkLocked.policy', { policy: t(`policy.${state.requires}.title`) });
  if (state.reason === 'resolution') return t('toast.landmarkLocked.resolution', { resolution: t(`resolution.${state.requires}.title`) });
  if (state.reason === 'maxCount') return t('toast.landmarkLocked.maxCount');
  return t('toast.landmarkLocked.generic');
}

function toCamelToolKey(buildingType) {
  return String(buildingType).replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

const RETIRED_AIRPORT_TOOLS = new Set(['airport', 'airport-terminal', 'airport-runway']);
// 機場區 (Norton 2026-12-21: 「收埋，只留沙盒」): the airport lays its own paving and parts, so the airfield's tiles
// and the parts pack's buildings are tools of the sandbox only
const SANDBOX_AIRPORT_TOOLS = new Set(['airfield-runway', 'airfield-taxiway', 'airfield-apron', 'airport-tower-small', 'airport-tower-large',
  'airport-radar', 'airport-light-mast', 'airport-fire-station', 'airport-fuel-farm', 'airport-car-park', 'airport-terminal-small',
  'airport-terminal-medium']);

// Whether an airport tool is off the menus now: the old airport's always, the sandbox's outside the sandbox, the
// 機場區 until the council passes the Rose Garden (airfield.js isAirfieldUnlocked).
function isAirportToolHiddenNow(tool) {
  if (RETIRED_AIRPORT_TOOLS.has(tool)) return true;
  const sandbox = typeof city !== 'undefined' && !!city.sandbox;
  if (SANDBOX_AIRPORT_TOOLS.has(tool)) return !sandbox;
  if (tool === 'airfield-estate') return !(typeof isAirfieldUnlocked === 'function' && isAirfieldUnlocked());
  return false;
}

function updateLandmarkToolUi() {
  if (typeof getSpecialBuildingUnlockState !== 'function') return;
  Object.entries(LANDMARK_TOOL_BUILDING_TYPES).forEach(([tool, buildingType]) => {
    const row = document.querySelector(`.tool-row[data-tool="${tool}"]`);
    if (!row) return;
    const state = getSpecialBuildingUnlockState(buildingType);
    const rule = SPECIAL_BUILDING_UNLOCKS[buildingType];
    row.hidden = Boolean(rule?.hideUntilApproved && !state.unlocked);
    // the old one-building airport and its add-ons: the 機場區 has taken their place; its parts, the sandbox's
    if (isAirportToolHiddenNow(tool)) row.hidden = true;
    row.classList.toggle('is-locked', !state.unlocked);
    row.title = state.unlocked ? '' : describeSpecialBuildingLockReason(state);
  });
}

// ── Overlay map floating window ───────────────────────────────────────────────

const OVERLAY_TITLES = {
  pollution:   'overlay.pollution',
  crime:       'overlay.crime',
  fire:        'overlay.fire',
  population:  'overlay.population',
  landvalue:   'overlay.landvalue',
  neighborhood: 'overlay.neighborhood',
  education:   'overlay.education',
  health:      'overlay.health',
  electricity: 'overlay.electricity',
  power:       'overlay.power',
  traffic:     'overlay.traffic',
};
const OVERLAY_ICONS = {
  pollution: '🏭', crime: '🚔', fire: '🔥', population: '👥', landvalue: '💰', neighborhood: '🏘️', education: '🎓', health: '🏥', electricity: '🔌', power: '⚡', traffic: '🚦',
};

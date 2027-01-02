// 出海口: where a ferry route can leave the map, shown while one is being drawn (Norton 2027-01-01:
// 選區外的海邊時候有一個小小的顏色框框方便按和選擇).
//
// The 渡輪航線 tool with its first pier picked: the sea along each map edge that pier can sail to is
// framed in colour, and over each stretch stand small boxes, one a destination - green for a Star
// Ferry, red for the jetfoil to 澳門 (and, from the 港澳碼頭, the Greater Bay Area's other ports). A click on one opens that route (startFerryOffMapRoute, ferry.js);
// a click on the framed sea itself still opens one to the nearest district. A stretch off the screen
// keeps its boxes at the screen's edge on its side, so none has to be looked for.

const FERRY_SEA_EXIT = Object.freeze({
  districts: 3,           // of a side's, nearest first; the rest are in the routes window's list
  minRun: 2,              // edge tiles of water a stretch needs
  colors: Object.freeze({ star: '#1f8a5b', jetfoil: '#c8281e' }),
  gapPx: 14,
  refreshMs: 250,
});

// The stretches of edge water a ferry from `start` ([[r, c], ...], its berths' way out) can reach.
// Pure. [{ side, tiles, spot }] - spot: the tile of the stretch fewest tiles away over the water.
function findFerrySeaExits(start, passable, height, width, minRun = FERRY_SEA_EXIT.minRun) {
  const dist = new Int32Array(height * width).fill(-1);
  const queue = [];
  start.forEach(([r, c]) => {
    if (r < 0 || c < 0 || r >= height || c >= width || !passable(r, c) || dist[r * width + c] >= 0) return;
    dist[r * width + c] = 0;
    queue.push(r * width + c);
  });
  for (let i = 0; i < queue.length; i++) {
    const r = Math.floor(queue[i] / width); const c = queue[i] % width;
    for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (nr < 0 || nc < 0 || nr >= height || nc >= width || dist[nr * width + nc] >= 0 || !passable(nr, nc)) continue;
      dist[nr * width + nc] = dist[queue[i]] + 1;
      queue.push(nr * width + nc);
    }
  }
  const exits = [];
  ['n', 'e', 's', 'w'].forEach((side) => {
    let run = [];
    const close = () => {
      if (run.length >= minRun) exits.push({ side, tiles: run, spot: run.reduce((a, b) => (dist[b[0] * width + b[1]] < dist[a[0] * width + a[1]] ? b : a)) });
      run = [];
    };
    ferryEdgeTiles(side, height, width).forEach(([r, c]) => { if (dist[r * width + c] >= 0) run.push([r, c]); else close(); });
    close();
  });
  return exits;
}

// The boxes for a pier: each side's longest stretch, with where a route out that way can go.
function listFerrySeaExits(pier, state = getFerryState()) {
  const H = mapData.length; const W = mapData[0].length;
  const shelter = getFerryShelterTiles();
  const passable = (r, c) => (mapData[r][c] === WATER || (typeof isBridgeTile === 'function' && isBridgeTile(r, c)))
    && !shelter.has(`${r}:${c}`) && !getFerryPierAt(r, c);
  // (only open water at the edge itself: a click there asks for it - getFerrySeaExitNear)
  const found = findFerrySeaExits(ferryBerthEnds(pier, getFerryBerthOffset).map(({ tile }) => tile), passable, H, W);
  const bySide = new Map();
  found.forEach((exit) => {
    if (mapData[exit.spot[0]][exit.spot[1]] !== WATER) return;
    const held = bySide.get(exit.side);
    if (!held || exit.tiles.length > held.tiles.length) bySide.set(exit.side, exit);
  });
  const open = new Set(state.routes.filter((r) => r.offMap && r.pierIds[0] === pier.id).map((r) => r.offMap.destination));
  const overSea = new Set((typeof getRegionSeaDestinations === 'function' ? getRegionSeaDestinations(pier.kind === 'macau') : []).map((d) => d.id));
  return {
    tiles: found.flatMap((exit) => exit.tiles),
    sites: [...bySide.values()].map((exit) => {
      const all = getFerryDestinations(exit.side, pier);
      const shown = [...all.filter((d) => !overSea.has(d.id)).slice(0, FERRY_SEA_EXIT.districts), ...all.filter((d) => overSea.has(d.id))];
      return {
        key: `${exit.side}:${exit.spot.join(',')}`, side: exit.side, row: exit.spot[0], col: exit.spot[1],
        boxes: shown.map((destination) => {
          const vesselClass = getFerryRouteClass({ offMap: { destination: destination.id } });
          const place = getRegionDestinationName(destination.id);
          return {
            destination: destination.id, place, icon: vesselClass.icon, color: FERRY_SEA_EXIT.colors[vesselClass.id], open: open.has(destination.id),
            title: open.has(destination.id)
              ? ferryT('ferry.route.offMapExists', '「{a}」已經有航線去{place}。', { a: pier.name, place })
              : ferryT('ferry.exit.title', '撳一下：開「{a}」去{place}嘅航線，用{vessel}（${price}）', { a: pier.name, place, vessel: ferryClassName(vesselClass), price: vesselClass.vesselPrice.toLocaleString() }),
          };
        }),
      };
    }),
  };
}

// The pier a route is being drawn from with the tool in hand; null otherwise.
function getFerrySeaExitPier() {
  if (typeof ferryRouteDraft === 'undefined' || !ferryRouteDraft || !isFerryRuntime()) return null;
  if (typeof selectedTool !== 'undefined' && selectedTool !== 'ferry-route') return null;
  return getFerryState().piers.find((p) => p.id === ferryRouteDraft) || null;
}

function clearFerrySeaExits(scene) {
  const held = scene?.ferrySeaExits;
  if (!held) return;
  held.root.remove();
  held.frame?.destroy();
  scene.ferrySeaExits = null;
}

function createFerrySeaExits(scene) {
  const root = document.createElement('div');
  root.id = 'ferry-sea-exits';
  ['pointerdown', 'pointerup', 'dblclick'].forEach((type) => root.addEventListener(type, (event) => event.stopPropagation()));
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-destination]');
    if (!button) return;
    event.stopPropagation();
    const site = scene.ferrySeaExits?.sites.find((s) => s.key === button.closest('[data-site]').dataset.site);
    const pier = getFerrySeaExitPier();
    if (!site || !pier || button.getAttribute('aria-disabled') === 'true') return;
    startFerryOffMapRoute(pier, { side: site.side, row: site.row, col: site.col }, button.dataset.destination);
    clearFerrySeaExits(scene);
    if (typeof refreshTransportToolHint === 'function') refreshTransportToolHint();
    if (typeof refreshTransportUi === 'function') refreshTransportUi();
  });
  document.body.appendChild(root);
  scene.ferrySeaExits = { root, frame: null, entries: new Map(), sites: [], tiles: [], key: '', nextRefresh: -Infinity };
  return scene.ferrySeaExits;
}

// The edge water framed: a soft fill, and a bright line round the stretch.
function drawFerrySeaExitFrame(scene, held) {
  if (!held.frame) {
    held.frame = scene.add.graphics();
    held.frame.setDepth(getWorldDepth('road') - 0.5);
    if (scene.worldMask) held.frame.setMask(scene.worldMask);
  }
  const g = held.frame;
  const halfW = TILE_WIDTH / 2; const halfH = TILE_HEIGHT / 2;
  const centre = ([r, c]) => {
    const p = isoToScreen(c, r);
    return { x: p.x + scene.offsetX, y: p.y + scene.offsetY - BUILDING_SURFACE_Y_OFFSET - halfH };
  };
  const inside = new Set(held.tiles.map(([r, c]) => `${r}:${c}`));
  g.clear();
  held.tiles.forEach((tile) => {
    const { x, y } = centre(tile);
    const points = [{ x, y: y - halfH }, { x: x + halfW, y }, { x, y: y + halfH }, { x: x - halfW, y }];
    g.fillStyle(0xffd54f, 0.34);
    g.fillPoints(points, true);
    // a line on each side with no framed neighbour: found by which neighbour lies across it
    g.lineStyle(3, 0xffe082, 0.95);
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
      if (inside.has(`${tile[0] + dr}:${tile[1] + dc}`)) return;
      const n = centre([tile[0] + dr, tile[1] + dc]);
      const right = n.x > x; const down = n.y > y;
      const a = { x: right ? x + halfW : x - halfW, y }; const b = { x, y: down ? y + halfH : y - halfH };
      g.lineBetween(a.x, a.y, b.x, b.y);
    });
  });
}

// Each frame (updateFerries): shown, moved with the camera, and gone with the draft.
function updateFerrySeaExits(scene) {
  if (typeof document === 'undefined' || !scene) return;
  const pier = getFerrySeaExitPier();
  if (!pier || scene.sys?.isVisible?.() === false) { clearFerrySeaExits(scene); return; }
  const held = scene.ferrySeaExits || createFerrySeaExits(scene);
  const now = scene.time?.now || 0;
  const rotation = typeof mapRotation === 'number' ? mapRotation : 0;
  if (now >= held.nextRefresh) {
    held.nextRefresh = now + FERRY_SEA_EXIT.refreshMs;
    const key = [pier.id, ferryNetworkRevision, rotation, scene.offsetX, scene.offsetY, typeof currentLanguage !== 'undefined' ? currentLanguage : ''].join('|');
    if (key !== held.key) {
      held.key = key;
      Object.assign(held, listFerrySeaExits(pier));
      held.entries.forEach((entry) => entry.element.remove());
      held.entries.clear();
      drawFerrySeaExitFrame(scene, held);
    }
  }
  const rect = scene.game.canvas.getBoundingClientRect();
  const viewport = typeof getBusStopSignViewport === 'function' ? getBusStopSignViewport(rect) : rect;
  const placed = [];
  held.sites.forEach((site) => {
    let entry = held.entries.get(site.key);
    if (!entry) {
      const element = document.createElement('div');
      element.className = `ferry-sea-exit${site.boxes.length > 5 ? ' is-many' : ''}`;
      element.dataset.site = site.key;
      element.innerHTML = site.boxes.map((box) => `<button type="button" data-destination="${ferryUiEscape(box.destination)}" style="--exit-color:${box.color}" title="${ferryUiEscape(box.title)}" aria-label="${ferryUiEscape(box.title)}"${box.open ? ' aria-disabled="true"' : ''}><span aria-hidden="true">${box.open ? '✓' : box.icon}</span>${ferryUiEscape(box.place)}</button>`).join('');
      held.root.appendChild(element);
      entry = { element, w: element.offsetWidth || 90, h: element.offsetHeight || 60 };
      held.entries.set(site.key, entry);
    }
    const point = getBusStopSignScreenPoint(scene, site, rect);
    const away = point.x < viewport.left || point.x > viewport.right || point.y < viewport.top || point.y > viewport.bottom;
    const clampX = (x) => Math.max(viewport.left + 8, Math.min(viewport.right - entry.w - 8, x));
    const clampY = (y) => Math.max(viewport.top + 8, Math.min(viewport.bottom - entry.h - 8, y));
    const left = clampX(point.x - entry.w / 2);
    let top = clampY(point.y - entry.h - FERRY_SEA_EXIT.gapPx);
    // two sides' boxes brought to the same corner: one under the other
    for (let tries = 0; tries < placed.length; tries++) {
      const hit = placed.find((q) => left < q.left + q.w && q.left < left + entry.w && top < q.top + q.h && q.top < top + entry.h);
      if (!hit) break;
      const under = clampY(hit.top + hit.h + 6);
      top = under >= hit.top + hit.h ? under : clampY(hit.top - entry.h - 6);
    }
    placed.push({ left, top, w: entry.w, h: entry.h });
    entry.element.classList.toggle('is-away', away);
    entry.element.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { FERRY_SEA_EXIT, findFerrySeaExits };

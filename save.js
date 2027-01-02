// ── Save / Load (SQLite via REST API) ─────────────────────────────────────────
// Requires server.js to be running (npm install && node server.js)

const API_BASE = '/api/saves';
const TERRAIN_API_BASE = '/api/terrains';
const TERRAIN_LOCAL_KEY = 'citybuilder.terrainPresets';
function requestGameStorage(url, options) {
  return globalThis.HeungShingStorage
    ? globalThis.HeungShingStorage.request(url, options) : fetch(url, options);
}
const COMPACT_SAVE_VERSION = 15;
const COMPACT_RLE_ENCODING = 'rle-row-major-v1';
const COMPACT_TREE_ENCODING = 'sparse-row-major-v1';
const COMPACT_DEBRIS_ENCODING = 'sparse-row-major-v1';
const COMPACT_BUS_STOP_ENCODING = 'sparse-row-major-v1';
const COMPACT_TERRAIN_HEIGHT_MAX = 8;
const COMPACT_TREE_AGE_MAX = 6;
// (the low bridge's values, and the 天橋 / 懸索橋's with a level and maybe ':s': bridges.js)
const COMPACT_BRIDGE_VALUE_PATTERN = /^(?:deck:(?:row|col)|ramp:[nesw])(?::\d(?::s)?)?$/;
let terrainApiAvailable = null;
let currentSaveId = null;   // tracks which DB row we are editing
let saveOperationQueue = Promise.resolve();
let cityChangeAutosaveTimer = null;
let annualAutosaveSchedule = null;
let saveSerializationWorker = null;
let saveSerializationSequence = 0;
const pendingSaveSerializations = new Map();
// Loading a different city starts a new save session. Network responses from an
// older session may still arrive afterwards, but must never change the active
// manual save id of the newly loaded city.
let saveSessionGeneration = 0;
let loadRequestGeneration = 0;

function rejectPendingSaveSerializations(error) {
  pendingSaveSerializations.forEach(({ reject }) => reject(error));
  pendingSaveSerializations.clear();
}

function getSaveSerializationWorker() {
  if (saveSerializationWorker) return saveSerializationWorker;
  if (
    typeof globalThis.Worker !== 'function'
    || typeof globalThis.Blob !== 'function'
    || typeof globalThis.URL?.createObjectURL !== 'function'
  ) return null;

  try {
    const source = `
      self.onmessage = (event) => {
        const id = event.data && event.data.id;
        try {
          self.postMessage({ id, body: JSON.stringify(event.data.payload) });
        } catch (error) {
          self.postMessage({ id, error: String(error && error.message || error) });
        }
      };
    `;
    const url = globalThis.URL.createObjectURL(new globalThis.Blob(
      [source],
      { type: 'text/javascript' },
    ));
    const worker = new globalThis.Worker(url);
    globalThis.URL.revokeObjectURL?.(url);
    worker.onmessage = (event) => {
      const id = Number(event.data?.id);
      const pending = pendingSaveSerializations.get(id);
      if (!pending) return;
      pendingSaveSerializations.delete(id);
      if (event.data?.error) pending.reject(new Error(event.data.error));
      else pending.resolve(event.data?.body);
    };
    worker.onerror = (event) => {
      event?.preventDefault?.();
      const error = new Error(event?.message || 'Save serialization worker failed');
      rejectPendingSaveSerializations(error);
      worker.terminate?.();
      if (saveSerializationWorker === worker) saveSerializationWorker = null;
    };
    saveSerializationWorker = worker;
    return worker;
  } catch {
    saveSerializationWorker = null;
    return null;
  }
}

function serializeSavePayload(payload, preferWorker = false) {
  const worker = preferWorker ? getSaveSerializationWorker() : null;
  if (!worker) {
    // Keep the fallback synchronous. Besides providing broad browser/test
    // compatibility, this freezes nested building state before saveGame()
    // returns just like the historical implementation did.
    return Promise.resolve({ body: JSON.stringify(payload), offThread: false });
  }

  return new Promise((resolve, reject) => {
    const id = ++saveSerializationSequence;
    pendingSaveSerializations.set(id, {
      resolve: (body) => resolve({ body, offThread: true }),
      reject,
    });
    try {
      // Structured cloning happens when postMessage is called, so later city
      // mutations cannot leak into the immutable payload being stringified.
      worker.postMessage({ id, payload });
    } catch (error) {
      pendingSaveSerializations.delete(id);
      try {
        resolve({ body: JSON.stringify(payload), offThread: false });
      } catch (fallbackError) {
        reject(fallbackError ?? error);
      }
    }
  });
}

function recordSavePerformance(section, durationMs, details = {}) {
  if (typeof recordVisualRoutePerformanceDuration === 'function') {
    recordVisualRoutePerformanceDuration(activeScene, section, durationMs);
  }
  if (typeof recordVisualRoutePerformanceOperation === 'function') {
    recordVisualRoutePerformanceOperation(section, durationMs, details);
  }
}

function cancelScheduledAnnualAutosave() {
  if (!annualAutosaveSchedule) return false;
  const { kind, id } = annualAutosaveSchedule;
  annualAutosaveSchedule = null;
  if (kind === 'idle' && typeof globalThis.cancelIdleCallback === 'function') {
    globalThis.cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
  return true;
}

function scheduleAnnualAutosave() {
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return;
  if (annualAutosaveSchedule) return false;
  const operationGeneration = saveSessionGeneration;
  const run = () => {
    annualAutosaveSchedule = null;
    if (operationGeneration !== saveSessionGeneration) return;
    saveGame(true);
  };

  // Snapshot construction and JSON serialization can take tens of
  // milliseconds in a mature city. Run them after the simulation task has
  // yielded so the January tick can paint before autosave work begins.
  if (typeof globalThis.requestIdleCallback === 'function') {
    const id = globalThis.requestIdleCallback(run, { timeout: 1000 });
    annualAutosaveSchedule = { kind: 'idle', id };
  } else {
    const id = setTimeout(run, 50);
    annualAutosaveSchedule = { kind: 'timeout', id };
  }
  return true;
}

function beginNewCitySaveSession(manualSaveId = null) {
  if (typeof CustomEvent === 'function') globalThis.document?.dispatchEvent?.(new CustomEvent('heungshing:citywillchange'));
  saveSessionGeneration += 1;
  loadRequestGeneration += 1;
  cancelScheduledAnnualAutosave();
  if (cityChangeAutosaveTimer) {
    clearTimeout(cityChangeAutosaveTimer);
    cityChangeAutosaveTimer = null;
  }
  currentSaveId = Number(manualSaveId) || null;
}

function showTextPromptDialog(message, defaultValue = '', options = {}) {
  return new Promise((resolve) => {
    let dialog = document.getElementById('text-prompt-dialog');
    if (!dialog) {
      dialog = document.createElement('div');
      dialog.id = 'text-prompt-dialog';
      dialog.className = 'sim-dialog';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.innerHTML = `
        <div class="dialog-overlay" data-prompt-cancel></div>
        <form class="dialog-box" style="max-width:420px; width:92vw">
          <div class="dialog-title-bar">
            <span data-prompt-title></span>
            <button class="dialog-close-btn" type="button" data-prompt-cancel>✕</button>
          </div>
          <div class="dialog-body">
            <input class="dialog-text-input" type="text" maxlength="30" autocomplete="off" spellcheck="false" />
          </div>
          <div class="dialog-footer">
            <button class="dialog-cancel-btn" type="button" data-prompt-cancel></button>
            <button class="dialog-ok-btn" type="submit"></button>
          </div>
        </form>
      `;
      document.body.appendChild(dialog);
    }

    const titleEl = dialog.querySelector('[data-prompt-title]');
    const inputEl = dialog.querySelector('.dialog-text-input');
    const okBtn = dialog.querySelector('.dialog-ok-btn');
    const cancelBtn = dialog.querySelector('.dialog-cancel-btn');
    const formEl = dialog.querySelector('form');

    titleEl.textContent = message;
    inputEl.maxLength = options.maxLength ?? 30;
    inputEl.value = defaultValue || '';
    okBtn.textContent = t('dialog.ok');
    cancelBtn.textContent = t('dialog.cancel');

    let settled = false;
    const cleanup = () => {
      dialog.style.display = 'none';
      formEl.removeEventListener('submit', onSubmit);
      dialog.querySelectorAll('[data-prompt-cancel]').forEach((el) => {
        el.removeEventListener('click', onCancel);
      });
      document.removeEventListener('keydown', onKeyDown);
    };
    const finish = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onSubmit = (e) => {
      e.preventDefault();
      finish(inputEl.value);
    };
    const onCancel = () => finish(null);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') finish(null);
    };

    formEl.addEventListener('submit', onSubmit);
    dialog.querySelectorAll('[data-prompt-cancel]').forEach((el) => {
      el.addEventListener('click', onCancel);
    });
    document.addEventListener('keydown', onKeyDown);

    dialog.style.display = 'flex';
    window.setTimeout(() => {
      inputEl.focus();
      inputEl.select();
    }, 0);
  });
}

// ── Build save payload ────────────────────────────────────────────────────────

function createCompactSaveError(fieldName, detail) {
  const error = new Error(`Invalid compact save data (${fieldName}): ${detail}`);
  error.code = 'INVALID_COMPACT_SAVE';
  return error;
}

function getCompactMapDimensions() {
  const width = Number(MAP_WIDTH);
  const height = Number(MAP_HEIGHT);
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw createCompactSaveError('dimensions', 'map dimensions are unavailable');
  }
  return { width, height, total: width * height };
}

function isValidCompactMapValue(fieldName, value) {
  if (fieldName === 'bridgeMap') {
    return value === null || (typeof value === 'string' && COMPACT_BRIDGE_VALUE_PATTERN.test(value));
  }
  if (fieldName === 'roadUnderlayMap') {
    return value === null || (Number.isInteger(value) && value >= 1 && value <= 6);
  }
  if (!Number.isInteger(value)) return false;
  if (fieldName === 'mapData') return value >= 1 && value <= 6;
  if (fieldName === 'heightMap') return value >= 0 && value <= COMPACT_TERRAIN_HEIGHT_MAX;
  if (fieldName === 'zoneMap') return value >= 0 && value <= 3;
  if (fieldName === 'zoneDensityMap') return value >= 1 && value <= 3;
  return false;
}

// Rows are plain Arrays for most fields, but mapData/heightMap/zoneMap/zoneDensityMap hold
// typed-array rows (see createFilledTypedMap) - ArrayBuffer.isView catches those too, since
// Array.isArray is false for a typed array.
function assertCompactSourceMap(source, fieldName, width, height) {
  if (!Array.isArray(source) || source.length !== height) {
    throw createCompactSaveError(fieldName, `expected ${height} rows`);
  }
  source.forEach((row) => {
    if (!(Array.isArray(row) || ArrayBuffer.isView(row)) || row.length !== width) {
      throw createCompactSaveError(fieldName, `each row must contain ${width} cells`);
    }
  });
}

// bridgeMap/roadUnderlayMap live in memory as sparse Maps (tileId -> value), not a dense grid -
// RLE still encodes them as a dense run list (long null runs compress just as well), so encode
// reads through a Map.get accessor instead of row/col indexing and decode (below) skips writing
// null runs into the result Map rather than filling every cell.
const COMPACT_SPARSE_FIELDS = new Set(['bridgeMap', 'roadUnderlayMap']);

function encodeCompactRleMap(source, fieldName) {
  const { width, height } = getCompactMapDimensions();
  const sparse = COMPACT_SPARSE_FIELDS.has(fieldName);
  let getValue;
  if (sparse) {
    if (!(source instanceof Map)) {
      throw createCompactSaveError(fieldName, 'source must be a Map');
    }
    getValue = (row, col) => source.get(`${row}:${col}`) ?? null;
  } else {
    assertCompactSourceMap(source, fieldName, width, height);
    getValue = (row, col) => source[row][col];
  }
  const runs = [];
  let previousValue;
  let previousCount = 0;

  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const value = getValue(row, col);
      if (previousCount > 0 && value === previousValue) {
        previousCount += 1;
      } else {
        if (!isValidCompactMapValue(fieldName, value)) {
          throw createCompactSaveError(fieldName, `invalid value at ${row}:${col}`);
        }
        if (previousCount > 0) runs.push(previousValue, previousCount);
        previousValue = value;
        previousCount = 1;
      }
    }
  }
  if (previousCount > 0) runs.push(previousValue, previousCount);

  return { encoding: COMPACT_RLE_ENCODING, width, height, runs };
}

// mapData/heightMap/zoneMap/zoneDensityMap live in memory as Uint8Array rows (createFilledTypedMap)
// - every value isValidCompactMapValue allows for these four fields is a small non-negative
// integer, so decoding straight into a Uint8Array is lossless and keeps the loaded city's memory
// footprint in line with a freshly-generated one instead of silently reverting to plain Arrays.
const COMPACT_TYPED_FIELDS = new Set(['mapData', 'heightMap', 'zoneMap', 'zoneDensityMap']);

function decodeCompactRleMap(encoded, fieldName) {
  const { width, height, total } = getCompactMapDimensions();
  if (!encoded || typeof encoded !== 'object' || Array.isArray(encoded)) {
    throw createCompactSaveError(fieldName, 'RLE payload must be an object');
  }
  if (encoded.encoding !== COMPACT_RLE_ENCODING || encoded.width !== width || encoded.height !== height) {
    throw createCompactSaveError(fieldName, 'unsupported encoding or dimensions');
  }
  if (!Array.isArray(encoded.runs) || encoded.runs.length < 2
    || encoded.runs.length % 2 !== 0 || encoded.runs.length > total * 2) {
    throw createCompactSaveError(fieldName, 'invalid run list');
  }

  if (COMPACT_SPARSE_FIELDS.has(fieldName)) {
    const result = new Map();
    let sparseOffset = 0;
    for (let runIndex = 0; runIndex < encoded.runs.length; runIndex += 2) {
      const value = encoded.runs[runIndex];
      const count = encoded.runs[runIndex + 1];
      if (!isValidCompactMapValue(fieldName, value)) {
        throw createCompactSaveError(fieldName, `invalid value in run ${runIndex / 2}`);
      }
      if (!Number.isInteger(count) || count <= 0 || sparseOffset + count > total) {
        throw createCompactSaveError(fieldName, `invalid length in run ${runIndex / 2}`);
      }
      if (value !== null) {
        for (let i = 0; i < count; i += 1) {
          const index = sparseOffset + i;
          result.set(`${Math.floor(index / width)}:${index % width}`, value);
        }
      }
      sparseOffset += count;
    }
    if (sparseOffset !== total) {
      throw createCompactSaveError(fieldName, `decoded ${sparseOffset} of ${total} cells`);
    }
    return result;
  }

  const typed = COMPACT_TYPED_FIELDS.has(fieldName);
  const flat = typed ? new Uint8Array(total) : new Array(total);
  let offset = 0;
  for (let runIndex = 0; runIndex < encoded.runs.length; runIndex += 2) {
    const value = encoded.runs[runIndex];
    const count = encoded.runs[runIndex + 1];
    if (!isValidCompactMapValue(fieldName, value)) {
      throw createCompactSaveError(fieldName, `invalid value in run ${runIndex / 2}`);
    }
    if (!Number.isInteger(count) || count <= 0 || offset + count > total) {
      throw createCompactSaveError(fieldName, `invalid length in run ${runIndex / 2}`);
    }
    flat.fill(value, offset, offset + count);
    offset += count;
  }
  if (offset !== total) {
    throw createCompactSaveError(fieldName, `decoded ${offset} of ${total} cells`);
  }

  return Array.from({ length: height }, (_, row) => (
    typed ? flat.subarray(row * width, (row + 1) * width) : flat.slice(row * width, (row + 1) * width)
  ));
}

function normalizeCompactTreeEntry(tree, fieldName, location) {
  if (!tree || typeof tree !== 'object' || Array.isArray(tree)) {
    throw createCompactSaveError(fieldName, `invalid tree at ${location}`);
  }
  const species = tree.species;
  const age = tree.age;
  const variant = tree.variant;
  const count = tree.count ?? 1;
  if (typeof species !== 'string' || !species.trim() || species.length > 40) {
    throw createCompactSaveError(fieldName, `invalid species at ${location}`);
  }
  if (!Number.isInteger(age) || age < 0 || age > COMPACT_TREE_AGE_MAX) {
    throw createCompactSaveError(fieldName, `invalid age at ${location}`);
  }
  if (!Number.isFinite(variant) || variant < 0 || variant > 1) {
    throw createCompactSaveError(fieldName, `invalid variant at ${location}`);
  }
  if (!Number.isInteger(count) || count < 1 || count > 3) {
    throw createCompactSaveError(fieldName, `invalid count at ${location}`);
  }
  const planted = tree.planted ?? false;
  if (planted !== false && planted !== true && planted !== 0 && planted !== 1) {
    throw createCompactSaveError(fieldName, `invalid planted flag at ${location}`);
  }
  return planted ? { species, age, variant, count, planted: true } : { species, age, variant, count };
}

// treeMap lives in memory as a sparse Map (tileId -> tree), not a dense grid - see the
// equivalent note on encodeCompactBusStopMap above.
function encodeCompactTreeMap(source) {
  const fieldName = 'treeMap';
  const { width, height } = getCompactMapDimensions();
  if (!(source instanceof Map)) {
    throw createCompactSaveError(fieldName, 'source must be a Map');
  }
  const entries = [];
  source.forEach((treeValue, id) => {
    if (treeValue == null) return;
    const [row, col] = String(id).split(':').map(Number);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= height || col < 0 || col >= width) {
      throw createCompactSaveError(fieldName, `invalid tile id ${id}`);
    }
    const tree = normalizeCompactTreeEntry(treeValue, fieldName, id);
    const index = row * width + col;
    // A sixth element marks a player-planted tree; wild trees keep the five-element form.
    entries.push(tree.planted
      ? [index, tree.species, tree.age, tree.variant, tree.count, 1]
      : [index, tree.species, tree.age, tree.variant, tree.count]);
  });
  entries.sort((a, b) => a[0] - b[0]);
  return { encoding: COMPACT_TREE_ENCODING, width, height, entries };
}

function decodeCompactTreeMap(encoded) {
  const fieldName = 'treeMap';
  const { width, height, total } = getCompactMapDimensions();
  if (!encoded || typeof encoded !== 'object' || Array.isArray(encoded)) {
    throw createCompactSaveError(fieldName, 'sparse payload must be an object');
  }
  if (encoded.encoding !== COMPACT_TREE_ENCODING || encoded.width !== width || encoded.height !== height) {
    throw createCompactSaveError(fieldName, 'unsupported encoding or dimensions');
  }
  if (!Array.isArray(encoded.entries) || encoded.entries.length > total) {
    throw createCompactSaveError(fieldName, 'invalid sparse entry list');
  }

  const result = new Map();
  let previousIndex = -1;
  encoded.entries.forEach((entry, entryNumber) => {
    if (!Array.isArray(entry) || (entry.length !== 5 && entry.length !== 6)) {
      throw createCompactSaveError(fieldName, `invalid entry ${entryNumber}`);
    }
    const [index, species, age, variant, count, planted = 0] = entry;
    if (!Number.isInteger(index) || index < 0 || index >= total || index <= previousIndex) {
      throw createCompactSaveError(fieldName, `invalid or duplicate index in entry ${entryNumber}`);
    }
    const tree = normalizeCompactTreeEntry(
      { species, age, variant, count, planted },
      fieldName,
      `entry ${entryNumber}`,
    );
    result.set(`${Math.floor(index / width)}:${index % width}`, tree);
    previousIndex = index;
  });
  return result;
}

function normalizeCompactDebrisEntry(debris, fieldName, location) {
  if (!debris || typeof debris !== 'object' || Array.isArray(debris)) {
    throw createCompactSaveError(fieldName, `invalid debris at ${location}`);
  }
  const kind = debris.kind;
  const variant = debris.variant;
  if (typeof kind !== 'string' || !kind.trim() || kind.length > 40) {
    throw createCompactSaveError(fieldName, `invalid kind at ${location}`);
  }
  if (!Number.isFinite(variant) || variant < 0 || variant > 1) {
    throw createCompactSaveError(fieldName, `invalid variant at ${location}`);
  }
  return { kind, variant };
}

// debrisMap lives in memory as a sparse Map (tileId -> {kind, variant}), not a dense grid - see
// the equivalent note on encodeCompactBusStopMap above.
function encodeCompactDebrisMap(source) {
  const fieldName = 'debrisMap';
  const { width, height } = getCompactMapDimensions();
  if (!(source instanceof Map)) {
    throw createCompactSaveError(fieldName, 'source must be a Map');
  }
  const entries = [];
  source.forEach((debris, id) => {
    if (debris == null) return;
    const [row, col] = String(id).split(':').map(Number);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= height || col < 0 || col >= width) {
      throw createCompactSaveError(fieldName, `invalid tile id ${id}`);
    }
    const normalized = normalizeCompactDebrisEntry(debris, fieldName, id);
    entries.push([row * width + col, normalized.kind, normalized.variant]);
  });
  entries.sort((a, b) => a[0] - b[0]);
  return { encoding: COMPACT_DEBRIS_ENCODING, width, height, entries };
}

function decodeCompactDebrisMap(encoded) {
  const fieldName = 'debrisMap';
  const { width, height, total } = getCompactMapDimensions();
  if (!encoded || typeof encoded !== 'object' || Array.isArray(encoded)) {
    throw createCompactSaveError(fieldName, 'sparse payload must be an object');
  }
  if (encoded.encoding !== COMPACT_DEBRIS_ENCODING || encoded.width !== width || encoded.height !== height) {
    throw createCompactSaveError(fieldName, 'unsupported encoding or dimensions');
  }
  if (!Array.isArray(encoded.entries) || encoded.entries.length > total) {
    throw createCompactSaveError(fieldName, 'invalid sparse entry list');
  }

  const result = new Map();
  let previousIndex = -1;
  encoded.entries.forEach((entry, entryNumber) => {
    if (!Array.isArray(entry) || entry.length !== 3) {
      throw createCompactSaveError(fieldName, `invalid entry ${entryNumber}`);
    }
    const [index, kind, variant] = entry;
    if (!Number.isInteger(index) || index < 0 || index >= total || index <= previousIndex) {
      throw createCompactSaveError(fieldName, `invalid or duplicate index in entry ${entryNumber}`);
    }
    const debris = normalizeCompactDebrisEntry({ kind, variant }, fieldName, `entry ${entryNumber}`);
    result.set(`${Math.floor(index / width)}:${index % width}`, debris);
    previousIndex = index;
  });
  return result;
}

const COMPACT_BUS_STOP_VALID_SIDES = ['n', 'e', 's', 'w'];

function normalizeCompactBusStopSides(sides, fieldName, location) {
  const unique = Array.from(new Set(Array.isArray(sides) ? sides : []));
  if (unique.length === 0 || unique.length > 2 || unique.some((side) => !COMPACT_BUS_STOP_VALID_SIDES.includes(side))) {
    throw createCompactSaveError(fieldName, `invalid sides at ${location}`);
  }
  return unique;
}

// busStopMap lives in memory as a sparse Map (tileId -> sides), not a dense grid - the on-disk
// entry-list format is unchanged, only ordered by index here (ascending index is what decode
// below requires, which a dense row/col sweep gave for free but Map insertion order does not).
function encodeCompactBusStopMap(source) {
  const fieldName = 'busStopMap';
  const { width, height } = getCompactMapDimensions();
  if (!(source instanceof Map)) {
    throw createCompactSaveError(fieldName, 'source must be a Map');
  }
  const entries = [];
  source.forEach((sides, id) => {
    if (!Array.isArray(sides) || sides.length === 0) return;
    const [row, col] = String(id).split(':').map(Number);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= height || col < 0 || col >= width) {
      throw createCompactSaveError(fieldName, `invalid tile id ${id}`);
    }
    const normalizedSides = normalizeCompactBusStopSides(sides, fieldName, id);
    entries.push([row * width + col, normalizedSides.join('')]);
  });
  entries.sort((a, b) => a[0] - b[0]);
  return { encoding: COMPACT_BUS_STOP_ENCODING, width, height, entries };
}

// Tolerant of a missing/undefined payload: saves written before this feature
// existed simply have no bus stops, so this returns an empty map instead of
// throwing — unlike decodeCompactTreeMap, this field is not guaranteed to be
// present for every save tagged with the current COMPACT_SAVE_VERSION.
function decodeCompactBusStopMap(encoded) {
  const fieldName = 'busStopMap';
  const { width, height, total } = getCompactMapDimensions();
  if (encoded === undefined) return new Map();
  if (!encoded || typeof encoded !== 'object' || Array.isArray(encoded)) {
    throw createCompactSaveError(fieldName, 'sparse payload must be an object');
  }
  if (encoded.encoding !== COMPACT_BUS_STOP_ENCODING || encoded.width !== width || encoded.height !== height) {
    throw createCompactSaveError(fieldName, 'unsupported encoding or dimensions');
  }
  if (!Array.isArray(encoded.entries) || encoded.entries.length > total) {
    throw createCompactSaveError(fieldName, 'invalid sparse entry list');
  }

  const result = new Map();
  let previousIndex = -1;
  encoded.entries.forEach((entry, entryNumber) => {
    if (!Array.isArray(entry) || entry.length !== 2) {
      throw createCompactSaveError(fieldName, `invalid entry ${entryNumber}`);
    }
    const [index, sidesStr] = entry;
    if (!Number.isInteger(index) || index < 0 || index >= total || index <= previousIndex) {
      throw createCompactSaveError(fieldName, `invalid or duplicate index in entry ${entryNumber}`);
    }
    const sides = normalizeCompactBusStopSides(
      typeof sidesStr === 'string' ? sidesStr.split('') : null,
      fieldName,
      `entry ${entryNumber}`,
    );
    result.set(`${Math.floor(index / width)}:${index % width}`, sides);
    previousIndex = index;
  });
  return result;
}

function decodeSaveDataForLoad(rawSave) {
  if (!rawSave || typeof rawSave !== 'object' || Array.isArray(rawSave)) {
    throw createCompactSaveError('save', 'save payload must be an object');
  }
  const version = Number(rawSave.version);
  if (version < COMPACT_SAVE_VERSION || !Number.isFinite(version)) return rawSave;
  if (version !== COMPACT_SAVE_VERSION) {
    throw createCompactSaveError('version', `unsupported save version ${rawSave.version}`);
  }
  return {
    ...rawSave,
    mapData: decodeCompactRleMap(rawSave.mapData, 'mapData'),
    heightMap: decodeCompactRleMap(rawSave.heightMap, 'heightMap'),
    bridgeMap: decodeCompactRleMap(rawSave.bridgeMap, 'bridgeMap'),
    roadUnderlayMap: decodeCompactRleMap(rawSave.roadUnderlayMap, 'roadUnderlayMap'),
    zoneMap: decodeCompactRleMap(rawSave.zoneMap, 'zoneMap'),
    zoneDensityMap: decodeCompactRleMap(rawSave.zoneDensityMap, 'zoneDensityMap'),
    treeMap: decodeCompactTreeMap(rawSave.treeMap),
    // Saves from before bare-land debris existed have no debrisMap at all -
    // decodeCompactDebrisMap requires an object, so only decode when present;
    // restoreOrGenerateDebris already treats a missing debrisMap as "generate
    // fresh", same as it does for an outdated bareLandVersion.
    debrisMap: rawSave.debrisMap ? decodeCompactDebrisMap(rawSave.debrisMap) : null,
    busStopMap: decodeCompactBusStopMap(rawSave.busStopMap),
  };
}

function normalizeSavedViewpoint(rawViewpoint) {
  if (!rawViewpoint || typeof rawViewpoint !== 'object' || Array.isArray(rawViewpoint)) {
    return null;
  }
  const centerCol = Number(rawViewpoint.centerCol);
  const centerRow = Number(rawViewpoint.centerRow);
  const zoom = Number(rawViewpoint.zoom);
  const rotation = Number(rawViewpoint.rotation);
  if (!Number.isFinite(centerCol) || !Number.isFinite(centerRow) || !Number.isFinite(zoom)) {
    return null;
  }
  return {
    centerCol: Math.max(0, Math.min(MAP_WIDTH - 1, centerCol)),
    centerRow: Math.max(0, Math.min(MAP_HEIGHT - 1, centerRow)),
    zoom: Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, zoom)),
    rotation: Number.isFinite(rotation)
      ? ((Math.round(rotation) % 4) + 4) % 4
      : 0,
    // The centre is the camera's true middle. A save from before has it a zoom's worth off, and is read the same way.
    ...(rawViewpoint.trueCenter ? { trueCenter: true } : {}),
  };
}

function getDefaultSavedViewpoint() {
  return {
    centerCol: (MAP_WIDTH - 1) / 2,
    centerRow: (MAP_HEIGHT - 1) / 2,
    zoom: MAP_ZOOM_BASE,
    rotation: 0,
    trueCenter: true,
  };
}

function captureCurrentViewpoint(scene) {
  const camera = scene?.cameras?.main;
  if (!camera || typeof worldToLogicalPoint !== 'function') return null;
  const zoom = Math.max(0.0001, Number(camera.zoom) || 1);
  const worldCenter = {
    x: (Number(camera.scrollX) || 0) + (Number(camera.width) || 0) / 2,
    y: (Number(camera.scrollY) || 0) + (Number(camera.height) || 0) / 2,
  };
  const logical = worldToLogicalPoint(scene, worldCenter.x, worldCenter.y);
  return normalizeSavedViewpoint({
    centerCol: logical.x,
    centerRow: logical.y,
    zoom,
    rotation: typeof mapRotation === 'undefined' ? 0 : mapRotation,
    trueCenter: true,
  });
}

function restoreSavedViewpoint(scene, rawViewpoint) {
  const camera = scene?.cameras?.main;
  if (!camera || typeof logicalPointToWorld !== 'function') return false;
  const viewpoint = normalizeSavedViewpoint(rawViewpoint) ?? getDefaultSavedViewpoint();
  if (typeof mapRotation !== 'undefined') mapRotation = viewpoint.rotation;
  camera.setZoom(viewpoint.zoom);
  const worldCenter = logicalPointToWorld(scene, {
    x: viewpoint.centerCol,
    y: viewpoint.centerRow,
  });
  const half = viewpoint.trueCenter ? 2 : 2 * viewpoint.zoom;
  camera.scrollX = worldCenter.x - camera.width / half;
  camera.scrollY = worldCenter.y - camera.height / half;
  if (typeof updateTerrainViewportCulling === 'function') {
    updateTerrainViewportCulling(scene, true);
  }
  if (typeof invalidateTrafficVisualView === 'function') {
    invalidateTrafficVisualView(scene, true);
  }
  if (typeof invalidateVesselVisualView === 'function') {
    invalidateVesselVisualView(scene, true);
  }
  if (typeof invalidateAircraftVisualView === 'function') {
    invalidateAircraftVisualView(scene, true);
  }
  if (typeof updateAmbientSoundscape === 'function') updateAmbientSoundscape(scene);
  if (typeof syncWeatherFxToCamera === 'function') syncWeatherFxToCamera(scene);
  if (typeof updateMapNavigationControls === 'function') updateMapNavigationControls(scene);
  return true;
}

function buildSavePayload({ autosave = false, manualSaveId = currentSaveId } = {}) {
  // Never snapshot a city halfway through a spread-out simulation pulse.
  if (typeof flushCitySimulationPulses === 'function') flushCitySimulationPulses();
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) throw new Error('World cities use sparse world saves');
  const viewpoint = captureCurrentViewpoint(
    typeof activeScene === 'undefined' ? null : activeScene,
  );
  return {
    city_name:  city.name || getDefaultCityName(),
    population: city.population,
    year:       city.year,
    month:      city.month,
    budget:     city.budget,
    save_data: {
      version:       COMPACT_SAVE_VERSION,
      ...(autosave ? { autosave: { manualSaveId } } : {}),
      mapWidth:      MAP_WIDTH,
      mapHeight:     MAP_HEIGHT,
      seed:          currentSeed,
      terrainMetadata: typeof currentTerrainMetadata === 'undefined' ? null : currentTerrainMetadata,
      roadTileSetId: typeof getCurrentRoadTileSetId === 'function'
        ? getCurrentRoadTileSetId()
        : ROAD_TILE_SET_DEFAULT_ID,
      ...(viewpoint ? { viewpoint } : {}),
      city:          { ...city },
      mapData:       encodeCompactRleMap(mapData, 'mapData'),
      heightMap:     encodeCompactRleMap(heightMap, 'heightMap'),
      bridgeMap:     encodeCompactRleMap(bridgeMap, 'bridgeMap'),
      roadUnderlayMap: encodeCompactRleMap(roadUnderlayMap, 'roadUnderlayMap'),
      zoneMap:       encodeCompactRleMap(zoneMap, 'zoneMap'),
      zoneDensityMap: encodeCompactRleMap(zoneDensityMap, 'zoneDensityMap'),
      treeVersion:   TREE_SYSTEM_VERSION,
      treeMap:       encodeCompactTreeMap(treeMap),
      bareLandVersion: BARE_LAND_VERSION,
      debrisMap:     encodeCompactDebrisMap(debrisMap),
      busStopMap:    encodeCompactBusStopMap(
        typeof busStopMap === 'undefined' ? new Map() : busStopMap,
      ),
      expansions:    typeof getExpansionSaveState === 'function' ? getExpansionSaveState() : {},
      buildingData: { ...buildingData },
      powerSources:  Array.from(powerSources),
      powerLineSet:  Array.from(powerLineSet),
      lowDensityLockSet: Array.from(lowDensityLockSet),
      roadTileCount,
    },
  };
}

// ── Save ──────────────────────────────────────────────────────────────────────

function saveGame(silent = false) {
  // Ctrl+S on the title screen must never write the showcase city into a slot.
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return;
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) return globalThis.__worldGameHost.save(silent);
  if (!activeScene) {
    if (!silent) showToast(t('toast.gameNotReady'), 'warning');
    return Promise.resolve(false);
  }

  const isAutosave = silent === true;
  const targetSaveId = currentSaveId;
  const operationGeneration = saveSessionGeneration;
  // Capture the compact payload before joining the queue. Autosaves hand it to
  // a worker immediately, whose structured clone freezes nested city state at
  // postMessage time before JSON serialization continues off the main thread.
  let payload;
  const snapshotSection = isAutosave ? 'save.autosave.snapshot' : 'save.manual.snapshot';
  const snapshotStartedAt = globalThis.performance?.now?.() ?? Date.now();
  try {
    payload = buildSavePayload({
      autosave: isAutosave,
      manualSaveId: targetSaveId,
    });
  } catch (e) {
    const snapshotDuration = (globalThis.performance?.now?.() ?? Date.now()) - snapshotStartedAt;
    recordSavePerformance(snapshotSection, snapshotDuration, { success: false, stage: 'build' });
    if (!silent) showToast(t('toast.saveFailed'), 'danger');
    console.error('[Save snapshot]', e);
    return Promise.resolve(false);
  }
  const snapshotDuration = (globalThis.performance?.now?.() ?? Date.now()) - snapshotStartedAt;
  recordSavePerformance(snapshotSection, snapshotDuration, { success: true, stage: 'build' });

  const serializationSection = isAutosave ? 'save.autosave.serialize' : 'save.manual.serialize';
  const serializationStartedAt = globalThis.performance?.now?.() ?? Date.now();
  let requestBodyPromise;
  try {
    requestBodyPromise = serializeSavePayload(payload, isAutosave).then((result) => {
      const serializationDuration = (
        globalThis.performance?.now?.() ?? Date.now()
      ) - serializationStartedAt;
      recordSavePerformance(serializationSection, serializationDuration, {
        success: true,
        bytes: typeof result.body === 'string' ? result.body.length : 0,
        offThread: result.offThread,
      });
      return result.body;
    }, (error) => {
      const serializationDuration = (
        globalThis.performance?.now?.() ?? Date.now()
      ) - serializationStartedAt;
      recordSavePerformance(serializationSection, serializationDuration, {
        success: false,
        bytes: 0,
        offThread: isAutosave,
      });
      throw error;
    });
  } catch (e) {
    const serializationDuration = (
      globalThis.performance?.now?.() ?? Date.now()
    ) - serializationStartedAt;
    recordSavePerformance(serializationSection, serializationDuration, {
      success: false,
      bytes: 0,
      offThread: false,
    });
    if (!silent) showToast(t('toast.saveFailed'), 'danger');
    console.error('[Save serialization]', e);
    return Promise.resolve(false);
  }

  const operation = async () => {
    try {
      const requestBody = await requestBodyPromise;
      let res;
      if (isAutosave) {
        // Autosave has one dedicated slot and never changes the active manual slot.
        res = await requestGameStorage(`${API_BASE}/autosave`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    requestBody,
        });
      } else if (targetSaveId) {
        // Overwrite the existing slot
        res = await requestGameStorage(`${API_BASE}/${targetSaveId}`, {
          method:  'PUT',
          headers: { 'Content-Type': 'application/json' },
          body:    requestBody,
        });
      } else {
        // Create a new slot
        res = await requestGameStorage(API_BASE, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    requestBody,
        });
      }

      // An autosave may remember a manual slot that the player later deleted.
      // Treat that stale reference like a first save instead of trapping every
      // subsequent Ctrl+S in a permanent PUT -> 404 failure loop.
      if (!isAutosave && targetSaveId && res.status === 404
        && operationGeneration === saveSessionGeneration) {
        res = await requestGameStorage(API_BASE, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    requestBody,
        });
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!isAutosave && operationGeneration === saveSessionGeneration) {
        currentSaveId = data.id;
      }
      // 《玩轉18區》: a chapter's run in this save is remembered, to go on from it (繼續上次進度)
      if (typeof onCampaignSaveWritten === 'function' && payload?.save_data?.city?.campaign) {
        onCampaignSaveWritten({ id: data?.id, autosave: isAutosave, run: payload.save_data.city.campaign,
          cityName: payload.city_name, year: payload.year, month: payload.month, population: payload.population });
      }
      if (operationGeneration === saveSessionGeneration) {
        const browser = globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && typeof platformText === 'function';
        showToast(browser ? platformText(HeungShingStorage.memoryOnly ? 'memory' : 'saved')
          : silent ? t('toast.autosaved') : t('toast.citySaved'), 'info');
      }
      return true;
    } catch (e) {
      if ((!silent || globalThis.HEUNG_SHING_CONFIG?.platform === 'web') && operationGeneration === saveSessionGeneration) {
        showToast(globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && typeof platformText === 'function'
          ? platformText('failed') : t('toast.saveFailed'), 'danger');
      }
      console.error('[Save]', e);
      return false;
    }
  };

  saveOperationQueue = saveOperationQueue.then(operation, operation);
  return saveOperationQueue;
}

function queueCityChangeAutosave(delayMs = 300) {
  if (!currentSaveId || !activeScene) return false;
  const scheduledSaveId = currentSaveId;
  if (cityChangeAutosaveTimer) clearTimeout(cityChangeAutosaveTimer);
  cityChangeAutosaveTimer = setTimeout(() => {
    cityChangeAutosaveTimer = null;
    if (currentSaveId !== scheduledSaveId) return;
    saveGame(true).then((saved) => {
      if (!saved) showToast(t('toast.saveFailed'), 'danger');
    });
  }, Math.max(0, Number(delayMs) || 0));
  return true;
}

// ── Save As (forces a new slot) ───────────────────────────────────────────────

async function saveAsGame() {
  if (isWorldGameActive()) return globalThis.__worldGameHost.saveAs();
  if (!activeScene) { showToast(t('toast.gameNotReady'), 'warning'); return; }

  const name = await showTextPromptDialog(t('prompt.saveAs'), city.name || getDefaultCityName());
  if (name === null) return;        // user cancelled
  if (name.trim()) {
    city.name = name.trim().slice(0, 30);
    updateHUD();
  }

  // Temporarily clear currentSaveId so saveGame() POSTs a new row
  const prevId  = currentSaveId;
  const saveAsGeneration = saveSessionGeneration;
  if (cityChangeAutosaveTimer) {
    clearTimeout(cityChangeAutosaveTimer);
    cityChangeAutosaveTimer = null;
  }
  currentSaveId = null;
  const saved = await saveGame();
  if (!saved && saveAsGeneration === saveSessionGeneration) currentSaveId = prevId;
}

// An autosave written while the city had no manual slot yet carries no link. If exactly one
// manual save has the same city name, that is the slot the player means: saving (including the
// autosave on Return to Main Menu) then updates it instead of minting a duplicate city.
async function resolveAutosaveManualSlot(save) {
  // Browser imports never adopt a different city merely because names match.
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return null;
  const name = String(save?.city?.name || '').trim();
  if (!name) return null;
  try {
    const res = await requestGameStorage(API_BASE);
    if (!res.ok) return null;
    const rows = await res.json();
    const matches = (Array.isArray(rows) ? rows : [])
      .filter((r) => r && r.save_type !== 'autosave' && String(r.city_name || '').trim() === name);
    return matches.length === 1 ? Number(matches[0].id) || null : null;
  } catch {
    return null;
  }
}

// ── Load by ID ────────────────────────────────────────────────────────────────

function getSaveModelCatalogByKey() {
  const houses = typeof houseModelSets !== 'undefined'
    ? Object.values(houseModelSets).flat()
    : [];
  const commercial = typeof commercialBuildingModels !== 'undefined' ? commercialBuildingModels : [];
  const industrial = typeof industrialBuildingModels !== 'undefined' ? industrialBuildingModels : [];
  return new Map([...houses, ...commercial, ...industrial].map((model) => [model.key, model]));
}

// Residential artwork was renamed twice: first when the L/M/H/UH wealth
// tiers were added (e.g. "residential2-15.png" -> "residential2-15-H.png"),
// then again when LD/MD/HD massing tags were added on top of that (e.g.
// "residential2-15-H.png" -> "residential2-15-H-HD.png"). Every entry below
// resolves in a single hop straight to the current canonical filename -
// covering both the original pre-wealth-tier names AND the intermediate
// wealth-tier-only names - so cities saved at any point in that history stay
// attached to the same visual slot instead of silently replacing their
// buildings with the first available house model.
const LEGACY_RESIDENTIAL_FILE_MIGRATIONS = Object.freeze({
  'house1-01.png': 'house1-01-L-LD.png',
  'house1-02.png': 'house1-02-L-LD.png',
  'house1-03.png': 'house1-03-L-LD.png',
  'house1-05-highScore.png': 'house1-05-H-LD.png',
  'house1-06-highScore.png': 'house1-06-H-LD.png',
  'residential2-01.png': 'residential2-01-M-HD.png',
  'residential2-02.png': 'residential2-02-M-HD.png',
  'residential2-03-highScore.png': 'residential2-03-UH-LD.png',
  'residential2-04.png': 'residential2-04-L-MD.png',
  'residential2-05.png': 'residential2-05-L-MD.png',
  'residential2-06.png': 'residential2-06-M-MD.png',
  'residential2-07.png': 'residential2-07-M-MD.png',
  'residential2-09.png': 'residential2-09-UH-MD.png',
  'residential2-11-highScore.png': 'residential2-11-H-MD.png',
  'residential2-12-highScore.png': 'residential2-12-UH-LD.png',
  'residential2-13-highScore.png': 'residential2-13-UH-LD.png',
  'residential2-14-highScore.png': 'residential2-14-UH-LD.png',
  'residential2-15.png': 'residential2-15-H-HD.png',
  'residential2-16.png': 'residential2-16-H-HD.png',
  'residential2-17.png': 'residential2-17-H-HD.png',
  'residential2-18.png': 'residential2-18-H-HD.png',
  'residential2-19.png': 'residential2-10-H-MD.png',
  'residential3-01.png': 'residential3-01-L-MD.png',
  'residential3-02.png': 'residential3-02-L-MD.png',
  'residential3-03.png': 'residential3-03-H-MD.png',
  'residential3-04-highScore.png': 'residential3-04-H-MD.png',
  'residential3-05-highScore.png': 'residential3-05-UH-LD.png',
  'residential3-06.png': 'residential3-06-L-MD.png',
  'residential3-07.png': 'residential3-07-M-MD.png',
  'residential3-08.png': 'residential3-08-M-MD.png',
  'residential3-12-highScore.png': 'residential3-12-H-MD.png',
  'residential3-14.png': 'residential3-14-M-MD.png',
  'residential4-01.png': 'residential4-01-M-MD.png',
  'residential4-02.png': 'residential4-02-M-MD.png',
  'residential5-01.png': 'residential5-01-H-MD.png',
  'residential5-02.png': 'residential5-02-H-MD.png',
  'residential5-03.png': 'residential5-03-L-HD.png',
  // Intermediate wealth-tier-only names (post wealth-tier rename, pre
  // massing-tag rename).
  'house1-01-L.png': 'house1-01-L-LD.png',
  'house1-02-L.png': 'house1-02-L-LD.png',
  'house1-03-L.png': 'house1-03-L-LD.png',
  'house1-05-H.png': 'house1-05-H-LD.png',
  'house1-06-H.png': 'house1-06-H-LD.png',
  'residential2-01-M.png': 'residential2-01-M-HD.png',
  'residential2-02-M.png': 'residential2-02-M-HD.png',
  'residential2-03-UH.png': 'residential2-03-UH-LD.png',
  'residential2-04-L.png': 'residential2-04-L-MD.png',
  'residential2-05-L.png': 'residential2-05-L-MD.png',
  'residential2-06-M.png': 'residential2-06-M-MD.png',
  'residential2-07-M.png': 'residential2-07-M-MD.png',
  'residential2-09-UH.png': 'residential2-09-UH-MD.png',
  'residential2-10-H.png': 'residential2-10-H-MD.png',
  'residential2-11-H.png': 'residential2-11-H-MD.png',
  'residential2-12-UH.png': 'residential2-12-UH-LD.png',
  'residential2-13-UH.png': 'residential2-13-UH-LD.png',
  'residential2-14-UH.png': 'residential2-14-UH-LD.png',
  'residential2-15-H.png': 'residential2-15-H-HD.png',
  'residential2-16-H.png': 'residential2-16-H-HD.png',
  'residential2-17-H.png': 'residential2-17-H-HD.png',
  'residential2-18-H.png': 'residential2-18-H-HD.png',
  'residential3-01-L.png': 'residential3-01-L-MD.png',
  'residential3-02-L.png': 'residential3-02-L-MD.png',
  'residential3-03-H.png': 'residential3-03-H-MD.png',
  'residential3-04-H.png': 'residential3-04-H-MD.png',
  'residential3-05-UH.png': 'residential3-05-UH-LD.png',
  'residential3-06-L.png': 'residential3-06-L-MD.png',
  'residential3-07-M.png': 'residential3-07-M-MD.png',
  'residential3-08-M.png': 'residential3-08-M-MD.png',
  'residential3-12-H.png': 'residential3-12-H-MD.png',
  'residential3-14-M.png': 'residential3-14-M-MD.png',
  'residential4-01-M.png': 'residential4-01-M-MD.png',
  'residential4-02-M.png': 'residential4-02-M-MD.png',
  'residential5-01-H.png': 'residential5-01-H-MD.png',
  'residential5-02-H.png': 'residential5-02-H-MD.png',
  'residential5-03-L.png': 'residential5-03-L-HD.png',
});

const LEGACY_COMMERCIAL_FILE_MIGRATIONS = Object.freeze({
  'commercialBuilding1-01.png': 'commercialBuilding1-01-L.png',
  'commercialBuilding1-02.png': 'commercialBuilding1-04-M.png',
  'commercialBuilding1-02-M.png': 'commercialBuilding1-04-M.png',
  'commercialBuilding1-03.png': 'commercialBuilding1-03-L.png',
  'commercialBuilding1-04.png': 'commercialBuilding1-04-M.png',
  'commercialBuilding1-05.png': 'commercialBuilding1-05-L.png',
  'commercialBuilding2-02.png': 'commercialBuilding2-02-H.png',
  'commercialBuilding2-03.png': 'commercialBuilding2-03-M.png',
  'commercialBuilding2-04.png': 'commercialBuilding2-04-M.png',
  'commercialBuilding2-05.png': 'commercialBuilding2-05-L.png',
  'commercialBuilding2-06.png': 'commercialBuilding2-06-L.png',
  'commercialBuilding2-07.png': 'commercialBuilding2-02-H.png',
  'commercialBuilding2-07-H.png': 'commercialBuilding2-02-H.png',
  'commercialBuilding2-08.png': 'commercialBuilding2-03-M.png',
  'commercialBuilding2-08-M.png': 'commercialBuilding2-03-M.png',
  'commercialBuilding3-01-highScore.png': 'commercialBuilding3-01-H.png',
  'commercialBuilding3-03.png': 'commercialBuilding3-03-M.png',
  'commercialBuilding3-04.png': 'commercialBuilding3-04-H.png',
  'commercialBuilding3-05-highScore.png': 'commercialBuilding3-05-UH.png',
  'commercialBuilding3-07.png': 'commercialBuilding3-07-M.png',
  'commercialBuilding3-08-highScore.png': 'commercialBuilding3-08-H.png',
  'commercialBuilding3-09.png': 'commercialBuilding3-09-M.png',
  'commercialBuilding3-10.png': 'commercialBuilding3-10-M.png',
  'commercialBuilding3-11.png': 'commercialBuilding3-11-H.png',
  'commercialBuilding4-01-highScore.png': 'commercialBuilding4-01-H.png',
  'commercialBuilding4-02-highScore.png': 'commercialBuilding4-02-H.png',
  'commercialBuilding4-03.png': 'commercialBuilding4-01-H.png',
  'commercialBuilding4-03-L.png': 'commercialBuilding4-01-H.png',
  'commercialBuilding4-04.png': 'commercialBuilding4-02-H.png',
  'commercialBuilding4-04-L.png': 'commercialBuilding4-02-H.png',
  'commercialBuilding5-01_fixed.png': 'commercialBuilding5-01-UH.png',
});

function getMigratedResidentialFileName(record) {
  if (record?.type !== 'residential') return null;
  const assetFileName = String(record.assetId ?? '').split('/').pop();
  const sourceFileName = record.sourceFileName || assetFileName;
  return LEGACY_RESIDENTIAL_FILE_MIGRATIONS[sourceFileName] ?? sourceFileName ?? null;
}

function getMigratedCommercialFileName(record) {
  if (record?.type !== 'commercial') return null;
  const assetFileName = String(record.assetId ?? '').split('/').pop();
  const sourceFileName = record.sourceFileName || assetFileName;
  // 中銀's garden-cut art on a 5x5 lot (until 2027-01) is the true-scale tower now; on 9x9 it stays
  if (sourceFileName === 'commercialBuilding9-01-UH.png'
    && (record.footprintCols === 5 || String(record.assetId ?? '').includes('commercial/5x5/'))) return 'commercialBuilding5-01-UH.png';
  return LEGACY_COMMERCIAL_FILE_MIGRATIONS[sourceFileName] ?? sourceFileName ?? null;
}

// One file can stand on two lot sizes: a model moved to another set stays LEGACY in its old one
// for the buildings already built (model-catalog.js legacyFiles / borrowedFiles). The record's
// own asset id names the slot it was built from; failing that, its footprint picks the copy.
function findSaveModelByFileName(models, fileName, record) {
  const candidates = models.filter((model) => model.sourceFileName === fileName);
  if (candidates.length < 2) return candidates[0] ?? null;
  const cols = record?.footprintCols;
  const rows = record?.footprintRows;
  return candidates.find((model) => model.assetId === record?.assetId)
    ?? candidates.find((model) => model.footprintCols === cols && model.footprintRows === rows)
    ?? candidates.find((model) => !model.legacy)
    ?? candidates[0];
}

function getSaveModelForRecord(record) {
  const models = [...getSaveModelCatalogByKey().values()];
  const migratedResidentialFileName = getMigratedResidentialFileName(record);
  if (migratedResidentialFileName) {
    const migratedModel = findSaveModelByFileName(models, migratedResidentialFileName, record);
    if (migratedModel) {
      record.assetId = migratedModel.assetId;
      record.sourceFileName = migratedModel.sourceFileName;
      record.wealthTier = migratedModel.wealthTier;
      record.massingTier = migratedModel.massingTier;
      return migratedModel;
    }
  }
  const migratedCommercialFileName = getMigratedCommercialFileName(record);
  if (migratedCommercialFileName) {
    const migratedModel = findSaveModelByFileName(models, migratedCommercialFileName, record);
    if (migratedModel) {
      record.assetId = migratedModel.assetId;
      record.sourceFileName = migratedModel.sourceFileName;
      record.commercialTier = migratedModel.commercialTier;
      return migratedModel;
    }
  }
  if (record?.assetId) {
    const byAssetId = models.find((model) => model.assetId === record.assetId);
    if (byAssetId) return byAssetId;
  }
  if (record?.sourceFileName) {
    const bySource = findSaveModelByFileName(models, record.sourceFileName, record);
    if (bySource) return bySource;
  }
  return models.find((model) => model.key === record?.spriteKey) ?? null;
}

function waitForSceneLoader(scene) {
  if (!scene?.load?.isLoading?.()) return Promise.resolve();
  return new Promise((resolve) => scene.load.once('complete', resolve));
}

async function ensureSaveBuildingTextures(scene, save) {
  if (!scene?.load || !scene?.textures || !save?.buildingData) return;
  await waitForSceneLoader(scene);

  const missingModels = new Map();
  Object.values(save.buildingData).forEach((record) => {
    const model = getSaveModelForRecord(record);
    if (model && !scene.textures.exists(model.key)) missingModels.set(model.key, model);
    if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') {
      const key = record.spriteKey || deriveFallbackSpriteKey(record);
      const fixed = getFixedBuildingModelBySpriteKey(key)
        ?? getFixedBuildingModelBySpriteKey(deriveFallbackSpriteKey(record));
      if (fixed) {
        const textureKey = getFixedBuildingTextureKey(fixed);
        if (!scene.textures.exists(textureKey)) missingModels.set(textureKey, {
          key: textureKey, path: getFixedBuildingModelLoadPath(fixed),
        });
      }
    }
  });
  if (missingModels.size === 0) return;

  // Loading happens before applySaveData mutates the active city. If any
  // texture remains unavailable after bounded retries, reject the load and
  // leave the current city untouched instead of constructing blank sprites.
  for (let attempt = 0; attempt < 3; attempt++) {
    const outstanding = [...missingModels.values()]
      .filter((model) => !scene.textures.exists(model.key));
    if (outstanding.length === 0) break;
    outstanding.forEach((model) => {
      const separator = model.path.includes('?') ? '&' : '?';
      scene.load.image(model.key, `${model.path}${separator}loadAttempt=${attempt + 1}`);
    });
    await new Promise((resolve) => {
      scene.load.once('complete', resolve);
      scene.load.start();
    });
    if (attempt < 2 && outstanding.some((model) => !scene.textures.exists(model.key))) {
      await new Promise((resolve) => setTimeout(resolve, 150 * (2 ** attempt)));
    }
  }
  const failed = [...missingModels.values()].filter((model) => !scene.textures.exists(model.key));
  // The browser can stand a building in for its art and keep fetching it
  // (placeSpriteBuilding), so a slow connection must not refuse the whole city.
  if (failed.length > 0 && globalThis.HEUNG_SHING_CONFIG?.platform !== 'web') {
    throw new Error(`Could not load ${failed.length} saved building texture(s)`);
  }
  if (typeof markZoneModelTextureUsed === 'function') {
    missingModels.forEach((model) => markZoneModelTextureUsed(model.key));
  }
  if (typeof prepareHouseModelMetadata === 'function') prepareHouseModelMetadata(scene);
  if (typeof prepareCommercialBuildingModelMetadata === 'function') prepareCommercialBuildingModelMetadata(scene);
  if (typeof prepareIndustrialBuildingModelMetadata === 'function') prepareIndustrialBuildingModelMetadata(scene);
}

// A city loaded after dark should appear already lit. Resolve the night art
// each saved building will wear at the saved time - under the saved month's
// sunset, which the current city's astronomy may not share - and fetch it
// before the sprites are built. Daytime saves have nothing to fetch.
async function ensureSaveNightTextures(scene, save) {
  if (!scene?.load || !save?.buildingData) return;
  // (in a browser the night art comes for what is on screen only, as it is seen: memory-budget.js -
  // the whole city's at once was hundreds of MB on a phone)
  if (typeof getMemoryProfile === 'function' && getMemoryProfile() !== 'desktop') return;
  if (typeof collectBuildingNightTextureKeys !== 'function'
    || typeof preloadBuildingNightTextures !== 'function'
    || typeof getNightOverlayAlpha !== 'function') return;
  const minute = Number(save.city?.timeOfDayMinutes);
  if (!Number.isFinite(minute)) return;
  let astronomy = null;
  if (typeof ensureAstronomyForDate === 'function') {
    try { astronomy = await ensureAstronomyForDate(save.city?.month); } catch { astronomy = null; }
  }
  const visualDay = typeof getAstronomyVisualDay === 'function' ? getAstronomyVisualDay() : {};
  const forSave = astronomy ? { ...visualDay, ...astronomy } : visualDay;
  const swapAt = typeof BUILDING_NIGHT_SWAP_AT === 'number' ? BUILDING_NIGHT_SWAP_AT : 0.30;
  if (getNightOverlayAlpha(minute, forSave) < swapAt) return;
  const keys = collectBuildingNightTextureKeys(save.buildingData, minute, Number(forSave.sunsetMinutes));
  if (!keys.size) return;
  await waitForSceneLoader(scene);
  await preloadBuildingNightTextures(scene, keys);
}

// The attract-mode loader shares the load generation so a menu choice made while the showcase
// city is still loading wins, exactly as a second Load Save click would.
function beginLoadRequest() {
  if (typeof CustomEvent === 'function') globalThis.document?.dispatchEvent?.(new CustomEvent('heungshing:citywillchange'));
  return ++loadRequestGeneration;
}

function waitForPendingSaves() {
  return saveOperationQueue.catch(() => {});
}

function isLoadRequestCurrent(generation) {
  return generation === loadRequestGeneration;
}

async function loadSaveById(id, scene) {
  if (typeof leaveAttractMode === 'function') leaveAttractMode('load');
  if (typeof isWorldGameActive === 'function' && isWorldGameActive()) { if (!await globalThis.__worldGameHost.save(true)) return false; await leaveWorldGame(); }
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && !HeungShingStorage.writable) {
    if (typeof platformText === 'function') showToast(platformText('locked'), 'warning');
    return false;
  }
  if (typeof closeBunHillMapEvent === 'function') closeBunHillMapEvent(scene);
  const performanceStartedAt = globalThis.performance?.now?.() ?? Date.now();
  let performanceScene = scene;
  let performanceSucceeded = false;
  const loadGeneration = beginLoadRequest();
  if (cityChangeAutosaveTimer) {
    clearTimeout(cityChangeAutosaveTimer);
    cityChangeAutosaveTimer = null;
  }

  try {
    // Finish every immutable snapshot queued before the load request before
    // replacing the in-memory city. This prevents old saves and the new city
    // from being interleaved on the wire.
    await saveOperationQueue;
    if (loadGeneration !== loadRequestGeneration) return false;

    const readyScene = await waitForLoadScene(scene);
    performanceScene = readyScene || scene;
    if (!readyScene) {
      showToast(t('toast.stillLoading'), 'warning');
      return false;
    }
    if (loadGeneration !== loadRequestGeneration) return false;

    const res = await requestGameStorage(`${API_BASE}/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const row  = await res.json();
    if (loadGeneration !== loadRequestGeneration) return false;
    const save = decodeSaveDataForLoad(row.save_data);
    await ensureSaveBuildingTextures(readyScene, save);
    if (loadGeneration !== loadRequestGeneration) return false;
    await ensureSaveNightTextures(readyScene, save);
    if (loadGeneration !== loadRequestGeneration) return false;

    // Invalidate saves that may have been requested while the load fetch was in
    // flight. From this point onward, only the newly loaded city owns the active
    // save id.
    beginNewCitySaveSession();
    if (typeof isTerrainCreatorMode !== 'undefined') isTerrainCreatorMode = false;
    if (typeof activeTerrainProfileType !== 'undefined') activeTerrainProfileType = 'custom';
    if (typeof setTerrainEditorUiActive === 'function') setTerrainEditorUiActive(false);
    applySaveData(readyScene, save);
    // old convention centres, hospitals, universities, churches and Murray Houses take their true lots where there is room
    if (typeof renewOldLandmarks === 'function') renewOldLandmarks(readyScene);
    if (typeof startCoastalWeatherSession === 'function') startCoastalWeatherSession();
    // An autosave remembers which manual slot it came from. Loading it must not
    // make a later Ctrl+S overwrite the autosave slot itself.
    currentSaveId = row.save_type === 'autosave'
      ? (Number(save.autosave?.manualSaveId) || null)
      : id;
    if (row.save_type === 'autosave' && currentSaveId === null) {
      // Resolved in the background; only applied while this city is still the one loaded.
      const sessionAtLoad = saveSessionGeneration;
      resolveAutosaveManualSlot(save).then((resolved) => {
        if (resolved && sessionAtLoad === saveSessionGeneration && currentSaveId === null) currentSaveId = resolved;
      });
    }

    showToast(t('toast.welcomeBack', { city: city.name }), 'info');
    // 洋紫荊勳章: judge the city just loaded, so a save from before medals earns what it already did
    if (typeof onMedalCityLoaded === 'function') onMedalCityLoaded();
    // 《玩轉18區》: a chapter run comes back with its save
    if (typeof onCampaignCityLoaded === 'function') onCampaignCityLoaded();
    performanceSucceeded = true;
    return true;
  } catch (e) {
    showToast(t('toast.loadFailed'), 'danger');
    console.error('[Load]', e);
    return false;
  } finally {
    const performanceDuration = (globalThis.performance?.now?.() ?? Date.now()) - performanceStartedAt;
    if (typeof recordVisualRoutePerformanceDuration === 'function') {
      recordVisualRoutePerformanceDuration(performanceScene, 'load.save', performanceDuration);
    }
    if (typeof recordVisualRoutePerformanceOperation === 'function') {
      recordVisualRoutePerformanceOperation('load-save', performanceDuration, {
        saveId: Number(id) || 0,
        success: performanceSucceeded,
        population: typeof city === 'undefined' ? 0 : Number(city.population) || 0,
        buildingCount: typeof buildingData === 'undefined' ? 0 : Object.keys(buildingData).length,
      });
    }
  }
}

function waitForLoadScene(scene, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const poll = () => {
      const candidate = scene || (typeof activeScene !== 'undefined' ? activeScene : null);
      const isReady = !!candidate
        && !!candidate.scene
        && !!candidate.tileSprites
        && !!candidate.buildingSprites
        && !!candidate.zoneOverlays;
      if (isReady) {
        resolve(candidate);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        resolve(null);
        return;
      }
      window.setTimeout(poll, 100);
    };
    poll();
  });
}

function normalizeSavedBridgeMapValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return null;

  const raw = value.trim().toLowerCase();
  if (!raw) return null;

  if (raw === 'deck:row' || raw === 'deck:col') return raw;
  if (/^ramp:[nesw]$/.test(raw)) return raw;
  // a 天橋 / 懸索橋 tile (road-flyovers.js)
  if (/^(?:deck:(?:row|col)|ramp:[nesw]):\d(?::s)?$/.test(raw)) return raw;

  // Backward-compatible aliases from older save formats.
  if (raw === 'deck-row' || raw === 'deck_row' || raw === 'row') return 'deck:row';
  if (raw === 'deck-col' || raw === 'deck_col' || raw === 'col' || raw === 'column') return 'deck:col';

  const rampAlias = raw.match(/^ramp[-_]?([nesw])$/);
  if (rampAlias) return `ramp:${rampAlias[1]}`;

  const namedDir = {
    north: 'n',
    east: 'e',
    south: 's',
    west: 'w',
  }[raw];
  if (namedDir) return `ramp:${namedDir}`;

  return null;
}

const TERRAIN_ELEVATION_REPAIR_THRESHOLD = 64;

function normalizeSavedTerrainElevation(save) {
  const sourceMap = Array.isArray(save?.mapData) ? save.mapData : [];
  const sourceHeights = Array.isArray(save?.heightMap) ? save.heightMap : [];
  const normalizedMap = createFilledTypedMap(Uint8Array, GROUND);
  const normalizedHeights = createFilledTypedMap(Uint8Array, 0);
  let impossibleWaterHeight = 0;
  let zeroHeightHill = 0;
  let elevatedSurface = 0;

  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      const rawTile = Number((sourceMap[row] ?? [])[col]);
      const tile = [GROUND, ROAD, DIRT, BEACH, WATER, HILL].includes(rawTile) ? rawTile : GROUND;
      const rawHeight = Number((sourceHeights[row] ?? [])[col]);
      const fallbackHeight = tile === HILL ? 1 : 0;
      const height = Number.isFinite(rawHeight)
        ? Math.max(0, Math.min(MAX_TERRAIN_HEIGHT, Math.round(rawHeight)))
        : fallbackHeight;
      normalizedMap[row][col] = tile;
      normalizedHeights[row][col] = height;
      if ((tile === WATER || tile === BEACH) && height > 0) impossibleWaterHeight++;
      if (tile === HILL && height <= 0) zeroHeightHill++;
      if (![HILL, ROAD, WATER, BEACH].includes(tile) && height > 0) elevatedSurface++;
    }
  }

  // Elevated GROUND/DIRT is valid in older saves. Those cells carry the
  // altitude beneath developed land and mountain roads, even though their
  // surface type is no longer HILL. Only water/beach elevation and a HILL at
  // level zero are contradictory states.
  const severeMismatch = impossibleWaterHeight + zeroHeightHill >= TERRAIN_ELEVATION_REPAIR_THRESHOLD;
  let changedTiles = 0;

  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      const originalTile = normalizedMap[row][col];
      const originalHeight = normalizedHeights[row][col];
      let tile = originalTile;
      let height = originalHeight;

      if (tile === WATER || tile === BEACH) {
        height = 0;
      } else if (tile === HILL && height <= 0) {
        // A zero-height hill already renders as ordinary ground. Preserve the
        // elevation field and repair the stale surface classification instead
        // of inventing a new one-level plateau.
        tile = GROUND;
      }

      normalizedMap[row][col] = tile;
      normalizedHeights[row][col] = height;
      if (tile !== originalTile || height !== originalHeight) changedTiles++;
    }
  }

  return {
    mapData: normalizedMap,
    heightMap: normalizedHeights,
    repaired: changedTiles > 0,
    severeMismatch,
    diagnostics: {
      impossibleWaterHeight,
      zeroHeightHill,
      elevatedSurface,
      changedTiles,
      relaxedTiles: 0,
    },
  };
}

function restoreBusStopMap(save) {
  busStopMap = save?.busStopMap instanceof Map ? save.busStopMap : new Map();
}

// ── Apply save data to the running scene ──────────────────────────────────────

function applySaveData(scene, save) {
  if (isWorldGameActive()) throw new Error('Close world session before loading a legacy city');
  if (typeof closeBunHillMapEvent === 'function') closeBunHillMapEvent(scene);
  stopSimTimer();
  if (typeof clearTrafficVisuals === 'function') clearTrafficVisuals(scene);
  if (typeof clearTransportVisuals === 'function') clearTransportVisuals(scene);
  if (typeof clearVesselVisuals === 'function') clearVesselVisuals(scene);
  if (typeof clearAircraftVisuals === 'function') clearAircraftVisuals(scene);

  // Older saves predate mapWidth/mapHeight - they were always the one fixed size.
  const previousMapSize = `${MAP_WIDTH}x${MAP_HEIGHT}`;
  setMapDimensions(save.mapWidth, save.mapHeight);
  const mapSizeChanged = previousMapSize !== `${MAP_WIDTH}x${MAP_HEIGHT}`;
  const terrainElevation = normalizeSavedTerrainElevation(save);
  const savedViewpoint = normalizeSavedViewpoint(save.viewpoint) ?? getDefaultSavedViewpoint();
  if (typeof mapRotation !== 'undefined') mapRotation = savedViewpoint.rotation;

  // Restore terrain
  currentSeed = save.seed ?? currentSeed;
  // Never carry a previous city's real-world reference into a loaded fictional map.
  currentTerrainMetadata = save.terrainMetadata && typeof save.terrainMetadata === 'object'
    ? { profileType: String(save.terrainMetadata.profileType || 'custom'), seed: currentSeed,
      generatorVersion: Number(save.terrainMetadata.generatorVersion) || 3,
      features: Array.isArray(save.terrainMetadata.features) ? save.terrainMetadata.features.filter((entry) => typeof entry === 'string') : [] }
    : null;
  if (typeof setRoadTileSet === 'function') {
    // No stored set: the save predates the field, when every city used the classic tiles.
    setRoadTileSet(save.roadTileSetId ?? 'classic', { refresh: false });
  } else if (typeof setCurrentRoadTileSetId === 'function') {
    setCurrentRoadTileSetId(save.roadTileSetId ?? 'classic');
  }
  // Reassign rather than copy cell-by-cell into the old arrays: setMapDimensions above may have
  // just changed MAP_WIDTH/MAP_HEIGHT (a save from a different-size city), and terrainElevation
  // was already built at the new size - the old mapData/heightMap may be the wrong shape entirely.
  mapData = terrainElevation.mapData;
  // The border keeps whatever height was saved: Hong Kong district maps run high to the edge.
  heightMap = terrainElevation.heightMap;
  // A save of a different size than the city on screen: re-centre, re-mask and rebuild the tile
  // sprites for it (after mapData above, which the eager normal-map sprite build reads). Same-size
  // loads keep reusing the sprites already there, as they always have.
  if (mapSizeChanged && typeof applyMapSizeToScene === 'function') applyMapSizeToScene(scene);

  // Clear Phaser sprites
  clearAllOverlays(scene);
  clearBuildings(scene);

  // Reset simulation state
  resetGameState();

  // Restore city state
  const savedCityState = save.city ?? {};
  Object.assign(city, savedCityState);
  // 地區特色: older saves have no district profile
  city.districtProfileId = typeof savedCityState.districtProfileId === 'string' ? savedCityState.districtProfileId : '';
  // 區外連線: older saves have neutral neighbours on every side
  city.regionNeighbours = savedCityState.regionNeighbours && typeof savedCityState.regionNeighbours === 'object'
    ? savedCityState.regionNeighbours : null;
  // 區外交通: older saves work theirs out from the district map when first asked (region-connections.js)
  city.regionDestinations = savedCityState.regionDestinations && typeof savedCityState.regionDestinations === 'object'
    ? savedCityState.regionDestinations : null;
  city.underseaTunnels = Array.isArray(savedCityState.underseaTunnels) ? savedCityState.underseaTunnels : [];
  if (typeof applyDistrictZoneDensityCap === 'function') applyDistrictZoneDensityCap();
  if (typeof updateDistrictProfilePanel === 'function') updateDistrictProfilePanel();
  // Time-of-day traffic keeps a neutral baseline in new saves. Preserve the
  // last known congestion as that baseline when loading an older save which
  // only stored trafficIndex; updateTrafficMap will refine it on the next sim.
  if (!Object.prototype.hasOwnProperty.call(savedCityState, 'trafficBaseIndex')) {
    city.trafficBaseIndex = Number(city.trafficIndex) || 0;
  }
  normalizeCityFinanceState();
  // Older saves predate the daily calendar (day was one of 1/8/15/22) —
  // those values are already inside the valid range, but clamp defensively
  // rather than trust an arbitrary stored number.
  city.day = Math.min(
    typeof getDaysInMonth === 'function' ? getDaysInMonth(city.month, city.year) : 31,
    Math.max(1, Math.floor(Number(city.day) || 1)),
  );

  // Restore infrastructure metadata. bridgeMap/roadUnderlayMap decode into sparse Maps for a
  // v15+ save (decodeCompactRleMap), so only the tiles they actually hold need a visit; a v14
  // (uncompressed) save's data passes through decodeSaveDataForLoad's early return untouched and
  // is still a dense grid there, so that shape is read the old way instead of being dropped.
  roadTileCount = save.roadTileCount ?? 0;
  bridgeMap = new Map();
  roadUnderlayMap = new Map();
  const restoreBridgeCell = (r, c) => {
    const id = getTileId(r, c);
    const bridgeValue = save.bridgeMap instanceof Map ? save.bridgeMap.get(id) : (save.bridgeMap?.[r] ?? [])[c];
    const normalizedBridge = normalizeSavedBridgeMapValue(bridgeValue);
    if (normalizedBridge !== null) bridgeMap.set(id, normalizedBridge);
    const underlayRaw = save.roadUnderlayMap instanceof Map ? save.roadUnderlayMap.get(id) : (save.roadUnderlayMap?.[r] ?? [])[c];
    const underlay = Number(underlayRaw);
    const normalizedUnderlay = [GROUND, ROAD, DIRT, BEACH, WATER, HILL].includes(underlay) ? underlay : null;
    if (normalizedUnderlay !== null) roadUnderlayMap.set(id, normalizedUnderlay);
    if (normalizedBridge?.startsWith('deck:') && normalizedUnderlay !== null && normalizedUnderlay !== ROAD) {
      mapData[r][c] = normalizedUnderlay;
      // (a low bridge's deck is at sea level; a 天橋's ground under it keeps its own)
      if (!/:\d/.test(normalizedBridge)) heightMap[r][c] = 0;
    }
  };
  if (save.bridgeMap instanceof Map || save.roadUnderlayMap instanceof Map) {
    const bridgeTileIds = new Set([
      ...(save.bridgeMap instanceof Map ? save.bridgeMap.keys() : []),
      ...(save.roadUnderlayMap instanceof Map ? save.roadUnderlayMap.keys() : []),
    ]);
    bridgeTileIds.forEach((id) => {
      const [r, c] = id.split(':').map(Number);
      restoreBridgeCell(r, c);
    });
  } else {
    for (let r = 0; r < MAP_HEIGHT; r++) {
      for (let c = 0; c < MAP_WIDTH; c++) {
        restoreBridgeCell(r, c);
      }
    }
  }
  (save.powerSources ?? []).forEach((id) => powerSources.add(id));
  (save.powerLineSet  ?? []).forEach((id) => powerLineSet.add(id));

  // Restore zone map
  for (let r = 0; r < MAP_HEIGHT; r++)
    for (let c = 0; c < MAP_WIDTH; c++)
      zoneMap[r][c] = (save.zoneMap?.[r] ?? [])[c] ?? ZONE_NONE;

  // 公屋區／居屋區 (housing-types.js): older saves have none
  if (typeof normalizeHousingZones === 'function') city.housingZones = normalizeHousingZones(city.housingZones, MAP_WIDTH, MAP_HEIGHT);
  if (typeof normalizeIndustrialZones === 'function') city.industrialZones = normalizeIndustrialZones(city.industrialZones, MAP_WIDTH, MAP_HEIGHT);
  // 公屋／居屋屋邨 (housing-estates.js): older saves have none
  if (typeof normalizeHousingEstates === 'function') city.housingEstates = normalizeHousingEstates(city.housingEstates, MAP_WIDTH, MAP_HEIGHT);
  if (!city.housingGapMonths || typeof city.housingGapMonths !== 'object' || Array.isArray(city.housingGapMonths)) city.housingGapMonths = {};
  if (!city.commercialGapMonths || typeof city.commercialGapMonths !== 'object' || Array.isArray(city.commercialGapMonths)) city.commercialGapMonths = {};
  if (typeof invalidateHousingEstateIndex === 'function') invalidateHousingEstateIndex();

  // Restore zone density map (falls back to DENSITY_LOW for older saves)
  if (save.zoneDensityMap) {
    for (let r = 0; r < MAP_HEIGHT; r++)
      for (let c = 0; c < MAP_WIDTH; c++)
        zoneDensityMap[r][c] = (save.zoneDensityMap[r] ?? [])[c] ?? DENSITY_LOW;
  }

  // Restore the low-density planning lock, then migrate: saves from before
  // this feature existed (or any tile that fell out of sync some other way)
  // have currently-low-density residential land that was never recorded as
  // locked - back-fill it here so the guarantee ("low density can never be
  // upzoned") applies immediately on load rather than only from the next
  // time the player happens to touch that tile. This is additive and
  // idempotent, so it's safe to run on every load, not just old saves.
  (save.lowDensityLockSet ?? []).forEach((id) => lowDensityLockSet.add(id));
  for (let r = 0; r < MAP_HEIGHT; r++) {
    for (let c = 0; c < MAP_WIDTH; c++) {
      if (zoneMap[r][c] === ZONE_RES && zoneDensityMap[r][c] === DENSITY_LOW) {
        lowDensityLockSet.add(getTileId(r, c));
      }
    }
  }

  // Restore building data
  Object.assign(buildingData, save.buildingData ?? {});
  restoreOrGenerateTrees(scene, save);
  // A save from before bare-land dirt clusters existed has none baked into its
  // mapData - scatter them once now (only touching still-vacant tiles) before
  // deciding what debris the (now-current) dirt tiles should have.
  if (save?.bareLandVersion !== BARE_LAND_VERSION && typeof scatterBareLandDirtClusters === 'function') {
    scatterBareLandDirtClusters(scene);
  }
  if (typeof restoreOrGenerateDebris === 'function') restoreOrGenerateDebris(scene, save);
  restoreBusStopMap(save);
  if (typeof restoreExpansionState === 'function') restoreExpansionState(save.expansions);

  // Rebuild Phaser sprites
  rebuildSceneFromSave(scene, save);
  // a saved old airport becomes the planned airport's first level (airport-estate.js)
  if (typeof convertLegacyAirportToEstate === 'function') convertLegacyAirportToEstate(scene);
  // and a saved old container port the first of a port in modules, where there is room for one (port-estate-city.js)
  if (typeof convertLegacyPorts === 'function') convertLegacyPorts(scene);

  // Refresh tile textures
  refreshAllTiles(scene);

  // Re-run infrastructure passes
  updatePowerGrid(scene);
  updateServiceCoverage();
  updatePopulationAndPollution();
  if (typeof updateTransportSimulation === 'function') updateTransportSimulation();
  if (typeof isTransportExpansionActive === 'function' && isTransportExpansionActive()) {
    updateTrafficMap();
  }
  computeHappiness(scene);
  updateDemand();
  refreshZoneOverlayTints(scene);

  // UI
  updateHUD();
  if (terrainElevation.repaired && typeof showToast === 'function') {
    showToast(t('toast.terrainElevationRepaired'), 'info');
  }
  restoreSavedViewpoint(scene, savedViewpoint);

  // Restart sim — loaded games always resume at the default speed (not
  // persisted); GAME_SPEEDS.SLOW (0.15) is the tier the topbar now labels "1x".
  if (typeof clearFestivalSprites === 'function') clearFestivalSprites(scene);
  if (typeof resetGameClockAccumulator === 'function') resetGameClockAccumulator();
  if (typeof setGameSpeed === 'function') setGameSpeed(GAME_SPEEDS.SLOW);
  startSimTimer();
}

// ── Rebuild Phaser sprites from saved data ────────────────────────────────────

function rebuildSceneFromSave(scene, save) {
  if (typeof refreshAllBridgeSprites === 'function') refreshAllBridgeSprites(scene);

  // Zone overlays
  for (let r = 0; r < MAP_HEIGHT; r++) {
    for (let c = 0; c < MAP_WIDTH; c++) {
      const zone = zoneMap[r][c];
      if (zone === ZONE_NONE) continue;

      const density = (save.zoneDensityMap?.[r]?.[c]) ?? DENSITY_LOW;
      const zoneCode = typeof getZoneOverlayCode === 'function' ? getZoneOverlayCode(zone, r, c)
                     : zone === ZONE_RES ? 'res'
                     : zone === ZONE_COM ? 'com'
                     : 'ind';
      const textureKey = `zone_overlay_${zoneCode}_${density}`;
      const pos     = isoToScreen(c, r);
      const overlay = scene.add.image(
        pos.x + scene.offsetX,
        pos.y + scene.offsetY + getElevationVisualOffset(r, c),
        textureKey,
      );
      if (typeof addToRenderLayer === 'function') addToRenderLayer(scene, overlay, 'terrainLayer');
      overlay.setOrigin(0.5, 1);
      overlay.setDepth(getTerrainTileDepth(r, c, getTileKey(r, c), pos.y) + 0.05);
      overlay.setAlpha(0.80);
      overlay.setMask(scene.worldMask);
      scene.zoneOverlays.set(getTileId(r, c), overlay);
    }
  }
  if (typeof sortRenderLayer === 'function') sortRenderLayer(scene, 'terrainLayer');

  // Buildings (buildingData only stores anchor tiles)
  Object.entries(save.buildingData ?? {}).forEach(([id, record]) => {
    if (scene.buildingSprites.has(id)) return;

    const [r, c] = id.split(':').map(Number);
    migrateAirportBuildingRecord(record);
    migrateOceanParkBuildingRecord(record);
    if (record.type === HARBOR_BUILDING_TYPE && !record.portEstate && !record.harborWaterSide) {
      const coast = analyzeHarborCoast(
        r,
        c,
        record.footprintCols ?? HARBOR_FOOTPRINT_COLS,
        record.footprintRows ?? HARBOR_FOOTPRINT_ROWS,
      );
      if (coast) {
        record.harborWaterSide = coast.side;
        record.harborCoastMode = coast.coastMode;
      }
    }
    const key    = record.type === HARBOR_BUILDING_TYPE && !record.portEstate
      ? getHarborVisualKey(
        r,
        c,
        record.footprintCols ?? HARBOR_FOOTPRINT_COLS,
        record.footprintRows ?? HARBOR_FOOTPRINT_ROWS,
        record.harborWaterSide,
      )
      : deriveLoadedSpriteKey(record);
    const opts   = normalizeLoadedBuildingOptions(key, record);

    placeSpriteBuilding(scene, r, c, key, opts);
    Object.assign(record, opts, { spriteKey: key });
  });
  if (typeof rebuildHarborFrontageTileCache === 'function') rebuildHarborFrontageTileCache();
  if (typeof refreshAllHarborFrontages === 'function') refreshAllHarborFrontages(scene);
  grandfatherLegacyAirportProjectApproval();
  grandfatherLegacyOceanParkProjectApproval();

  // Power-line graphics (drawn whole on the next frame: power-lines.js)
  if (typeof markPowerLineVisualsDirty === 'function') markPowerLineVisualsDirty(scene);

  if (typeof rebuildTreeSprites === 'function') rebuildTreeSprites(scene);
  if (typeof rebuildDebrisSprites === 'function') rebuildDebrisSprites(scene);
  if (typeof rebuildBusStopSprites === 'function') rebuildBusStopSprites(scene);
  if (typeof rebuildDistrictSignSprites === 'function') rebuildDistrictSignSprites(scene);
  if (typeof rebuildUnderseaTunnelSprites === 'function') rebuildUnderseaTunnelSprites(scene);
  // 避風塘 works stand where the save left them (typhoon-shelter-planning.js).
  if (typeof syncTyphoonShelterFacilitySprites === 'function') syncTyphoonShelterFacilitySprites(scene);
  // and the ferry piers (ferry.js)
  if (typeof syncFerryPiers === 'function') syncFerryPiers(scene);
  // and the 地鐵站 entrances (metro.js)
  if (typeof syncMetroStations === 'function') syncMetroStations(scene);
  // and the 海濱步道 (promenade.js; its ground came with the shelters' quay terrain above)
  if (typeof syncPromenadeSprites === 'function') syncPromenadeSprites(scene);
  // and the modular airfield (airfield.js)
  if (typeof syncAirfieldSprites === 'function') syncAirfieldSprites(scene);
  if (typeof refreshEventGroundPaving === 'function') refreshEventGroundPaving(scene);
  if (typeof sortWorldRenderLayers === 'function') sortWorldRenderLayers(scene);
  // Weather advances on the environmental clock and only repaints its overlay
  // when something changes, so a freshly loaded city has to be painted once.
  if (typeof syncWeatherVisuals === 'function') syncWeatherVisuals();
  // Likewise the sky: the lighting tick runs ten times a second, which is a
  // frame or two of daytime skyline after a night load. Dress the new sprites
  // now, before anything renders; their night art was fetched before the load.
  if (typeof updateDynamicLighting === 'function') updateDynamicLighting(scene);
}

// ── Fallback sprite key for saves without spriteKey ───────────────────────────

function deriveFallbackSpriteKey(record) {
  if (typeof isPowerPlantType === 'function' && isPowerPlantType(record.type)) {
    return POWER_PLANT_MODELS[record.type].spriteKey;
  }
  if (typeof SERVICE_BUILDING_MODELS !== 'undefined' && SERVICE_BUILDING_MODELS[record.type]) {
    return SERVICE_BUILDING_MODELS[record.type].spriteKey;
  }
  // a church or Murray House from before its true-size lot (landmark-lots.js) is one square building, not a piece of one
  if (typeof isLandmarkLotType === 'function' && isLandmarkLotType(record.type) && !record.landmarkLot && LEGACY_SPECIAL_BUILDING_MODELS[record.type]) {
    return LEGACY_SPECIAL_BUILDING_MODELS[record.type][0].spriteKey;
  }
  if (typeof SPECIAL_BUILDING_MODELS !== 'undefined' && SPECIAL_BUILDING_MODELS[record.type]) {
    return SPECIAL_BUILDING_MODELS[record.type].spriteKey;
  }
  if (typeof HARBOR_BUILDING_TYPE !== 'undefined' && record.type === HARBOR_BUILDING_TYPE) {
    return 'harbor_ll';
  }

  const infraIdx = typeof INFRA_SPRITE_INDEX !== 'undefined'
    ? INFRA_SPRITE_INDEX[record.type]
    : undefined;
  if (infraIdx !== undefined) return getFallbackHouseSpriteKey();
  if (record.type === 'event_ground') return 'event_ground';
  if (record.type === 'park_small') return 'park_small_open';
  if (record.type === 'park_large') return 'park_large';
  if (record.type === 'park_flagship') return 'park_flagship_victoria';
  if (record.type === 'sports_ground_small') return 'sports_ground_2x2';
  if (record.type === 'sports_ground_large') return 'sports_ground_3x3';
  if (record.type === 'residential') return getFallbackHouseSpriteKey();
  if (record.type === 'commercial')  return getFallbackCommercialSpriteKey(record);
  if (record.type === 'industrial')  return getFallbackIndustrialSpriteKey(record);
  return getFallbackHouseSpriteKey();
}

function deriveLoadedSpriteKey(record) {
  if (typeof isPowerPlantType === 'function' && isPowerPlantType(record.type)) {
    // a plant built at a lot size since replaced keeps its key (constants.js LEGACY_POWER_PLANT_MODELS)
    const saved = typeof getPowerPlantModelBySpriteKey === 'function' ? getPowerPlantModelBySpriteKey(record.spriteKey) : null;
    if (saved?.type === record.type) return record.spriteKey;
    return POWER_PLANT_MODELS[record.type].spriteKey;
  }
  if (typeof SPECIAL_BUILDING_MODELS !== 'undefined' && SPECIAL_BUILDING_MODELS[record.type]) {
    const savedKey = record.spriteKey;
    if (savedKey && typeof isSpecialBuildingSpriteKey === 'function' && isSpecialBuildingSpriteKey(savedKey)) {
      return savedKey;
    }
    return deriveFallbackSpriteKey(record);
  }
  const savedModel = getSaveModelForRecord(record);
  if (savedModel) return savedModel.key;
  let key = record.spriteKey ?? deriveFallbackSpriteKey(record);
  key = migrateServiceSpriteKey(record, key);
  const legacy2x2Key = getLegacy2x2HouseFallbackSpriteKey(record, key);
  if (legacy2x2Key) return legacy2x2Key;
  if (record.type === 'residential' && !isLoadedTextureKey(key)) {
    return getFallbackHouseSpriteKey() ?? deriveFallbackSpriteKey(record);
  }
  const legacyCommercialKey = getLegacyCommercialFallbackSpriteKey(record, key);
  if (legacyCommercialKey) return legacyCommercialKey;
  if (record.type === 'commercial' && !isLoadedTextureKey(key)) {
    return getFallbackCommercialSpriteKey(record) ?? deriveFallbackSpriteKey(record);
  }
  if (record.type === 'industrial' && !isLoadedTextureKey(key)) {
    return getFallbackIndustrialSpriteKey(record) ?? deriveFallbackSpriteKey(record);
  }
  return key;
}

function migrateAirportBuildingRecord(record) {
  if (!record || record.type !== 'airport') return record;
  const model = typeof SPECIAL_BUILDING_MODELS !== 'undefined'
    ? SPECIAL_BUILDING_MODELS.airport
    : null;
  if (!model) return record;

  const legacyModel = typeof LEGACY_AIRPORT_MODEL !== 'undefined'
    ? LEGACY_AIRPORT_MODEL
    : null;
  const legacy8x8Model = typeof LEGACY_AIRPORT_8X8_MODEL !== 'undefined'
    ? LEGACY_AIRPORT_8X8_MODEL
    : null;
  const savedCols = Number(record.footprintCols ?? 6);
  const savedRows = Number(record.footprintRows ?? 6);
  const isLegacy6x6 = record.spriteKey === 'airport_6x6'
    || record.spriteKey === 'airport_6x6_legacy'
    || savedCols <= 6
    || savedRows <= 6;
  const isLegacy8x8 = !isLegacy6x6 && (
    record.spriteKey === 'airport_8x8'
    || record.spriteKey === 'airport_8x8_legacy'
    || savedCols <= 8
    || savedRows <= 8
  );
  const targetModel = isLegacy6x6 && legacyModel
    ? legacyModel
    : isLegacy8x8 && legacy8x8Model
      ? legacy8x8Model
      : model;

  // Preserve old 6x6/8x8 occupancy; only newly constructed airports use 12x12.
  record.spriteKey = targetModel.spriteKey;
  record.assetId = model.path;
  delete record.sourceFileName;
  record.footprintCols = targetModel.footprintCols;
  record.footprintRows = targetModel.footprintRows;
  return record;
}

function grandfatherLegacyAirportProjectApproval() {
  const hasSavedAirport = Object.values(buildingData ?? {}).some((record) => record?.type === 'airport');
  const state = city.council?.resolutionStates?.roseGardenAirportProject;
  if (!hasSavedAirport || !state || Number(state.timesApproved || 0) > 0) return false;
  state.timesApproved = 1;
  state.cooldownUntilMonthIndex = -1;
  return true;
}

function migrateOceanParkBuildingRecord(record) {
  if (!record || record.type !== 'ocean_park') return record;
  const model = typeof SPECIAL_BUILDING_MODELS !== 'undefined'
    ? SPECIAL_BUILDING_MODELS.ocean_park
    : null;
  if (!model) return record;

  const legacyModel = typeof LEGACY_OCEAN_PARK_MODEL !== 'undefined'
    ? LEGACY_OCEAN_PARK_MODEL
    : null;
  const savedCols = Number(record.footprintCols ?? 4);
  const savedRows = Number(record.footprintRows ?? 4);
  const isLegacy4x4 = record.spriteKey === 'ocean_park_4x4'
    || savedCols <= 4
    || savedRows <= 4;
  const targetModel = isLegacy4x4 && legacyModel ? legacyModel : model;

  // Preserve existing 4x4 occupancy; only newly constructed parks use 8x8.
  record.spriteKey = targetModel.spriteKey;
  record.assetId = model.path;
  delete record.sourceFileName;
  record.footprintCols = targetModel.footprintCols;
  record.footprintRows = targetModel.footprintRows;
  return record;
}

function grandfatherLegacyOceanParkProjectApproval() {
  const hasSavedOceanPark = Object.values(buildingData ?? {}).some((record) => record?.type === 'ocean_park');
  const state = city.council?.resolutionStates?.oceanParkDevelopmentProject;
  if (!hasSavedOceanPark || !state || Number(state.timesApproved || 0) > 0) return false;
  state.timesApproved = 1;
  state.cooldownUntilMonthIndex = -1;
  return true;
}

function migrateServiceSpriteKey(record, key) {
  // primary_school_3x3 is the current key again (2026-10-17): no longer folded into the 2x2
  // secondary_school_3x3 is the current key again (2026-10-17)
  if (record.type === 'stock_exchange' && key === 'stock_exchange_3x3') return 'stock_exchange_4x4';
  return key;
}

function getLegacy2x2HouseFallbackSpriteKey(record, key) {
  if (record.type !== 'residential') return null;
  if ((record.footprintCols ?? 1) !== 2 || (record.footprintRows ?? 1) !== 2) return null;
  if (key !== 'house2x2_0' && key !== 'house2x2_1') return null;

  const publicHousing2 = (typeof houseModelSets !== 'undefined' ? houseModelSets.house2x2 : [])
    ?.find((model) => model.fileName === 'publicHousing5.png');
  return publicHousing2?.key ?? null;
}

function getFallbackHouseSpriteKey() {
  const model = typeof houseModelSets !== 'undefined'
    ? houseModelSets.house?.[0]
    : null;
  return model?.key ?? null;
}

const LEGACY_COMMERCIAL_BUILDING_FILES = {
  commercial_building_0: 'commercialBuilding01.png',
  commercial_building_1: 'commercialBuilding02.png',
  commercial_building_2: 'commercialBuilding03.png',
  commercial_building_3: 'commercialBuilding04.png',
  commercial_building_4: 'commercialBuilding05.png',
  commercial_building_5: 'commercialBuilding06.png',
  commercial_building_6: 'commercialBuilding07.png',
  commercial_building_7: 'commercialBuilding08.png',
};

function getLegacyCommercialFallbackSpriteKey(record, key) {
  if (record.type !== 'commercial') return null;
  const fileName = LEGACY_COMMERCIAL_BUILDING_FILES[key];
  if (!fileName) return null;

  const model = getCommercialModelByFileName(fileName);
  return model && isLoadedTextureKey(model.key)
    ? model.key
    : getFallbackCommercialSpriteKey(record);
}

function getFallbackCommercialSpriteKey(record) {
  const footprintCols = record.footprintCols ?? 2;
  const footprintRows = record.footprintRows ?? 2;
  const models = typeof commercialBuildingModels !== 'undefined'
    ? commercialBuildingModels
    : [];
  const matching = models.find((model) => (
    model.footprintCols === footprintCols && model.footprintRows === footprintRows
    && isLoadedTextureKey(model.key)
  ));
  const loaded = matching ?? models.find((model) => isLoadedTextureKey(model.key));
  return loaded?.key ?? null;
}

function getFallbackIndustrialSpriteKey(record) {
  const footprintCols = record.footprintCols ?? 2;
  const footprintRows = record.footprintRows ?? 2;
  const models = typeof industrialBuildingModels !== 'undefined'
    ? industrialBuildingModels
    : [];
  const matching = models.find((model) => (
    model.footprintCols === footprintCols && model.footprintRows === footprintRows
    && isLoadedTextureKey(model.key)
  ));
  const loaded = matching ?? models.find((model) => isLoadedTextureKey(model.key));
  return loaded?.key ?? null;
}

function getCommercialModelByFileName(fileName) {
  const models = typeof commercialBuildingModels !== 'undefined'
    ? commercialBuildingModels
    : [];
  return models.find((model) => model.fileName === fileName || model.sourceFileName === fileName) ?? null;
}

function isLoadedTextureKey(key) {
  if (!key) return false;
  return typeof activeScene !== 'undefined' && !!activeScene?.textures?.exists(key);
}

function normalizeLoadedBuildingOptions(key, record) {
  const options = {
    footprintCols: record.footprintCols ?? 1,
    footprintRows: record.footprintRows ?? 1,
    originX: record.originX,
    originY: record.originY,
    scale: record.scale,
    scaleX: record.scaleX,
    scaleY: record.scaleY,
    offsetX: record.offsetX,
    offsetY: record.offsetY,
    anchorMode: record.anchorMode,
  };

  if (typeof isPowerPlantSpriteKey === 'function' && isPowerPlantSpriteKey(key) && typeof normalizeSpriteBuildingOptions === 'function') {
    return normalizeSpriteBuildingOptions(key, options);
  }

  if (typeof isServiceBuildingSpriteKey === 'function' && isServiceBuildingSpriteKey(key) && typeof normalizeSpriteBuildingOptions === 'function') {
    return normalizeSpriteBuildingOptions(key, options);
  }

  if (typeof isParkSpriteKey === 'function' && isParkSpriteKey(key) && typeof normalizeSpriteBuildingOptions === 'function') {
    return normalizeSpriteBuildingOptions(key, options);
  }

  if (typeof normalizeSpriteBuildingOptions === 'function') {
    return normalizeSpriteBuildingOptions(key, options);
  }

  return options;
}

// ── List / Delete ─────────────────────────────────────────────────────────────

async function listSaves() {
  const res = await requestGameStorage(API_BASE);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();   // [{id, city_name, population, year, month, budget, updated_at}, …]
}

async function deleteSaveById(id) {
  const res = await requestGameStorage(`${API_BASE}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

// ── Terrain preset API ───────────────────────────────────────────────────────

async function listTerrainPresets() {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return globalThis.HeungShingStorage.list('terrains');
  if (terrainApiAvailable !== false) {
    try {
      const res = await requestGameStorage(TERRAIN_API_BASE);
      if (res.ok) {
        terrainApiAvailable = true;
        return res.json();
      }
      if (res.status === 404) terrainApiAvailable = false;
      else throw new Error(`HTTP ${res.status}`);
    } catch {
      terrainApiAvailable = false;
    }
  }
  return readLocalTerrainPresets().map((row) => ({ ...row }));
}

async function getTerrainPresetById(id) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return globalThis.HeungShingStorage.get(Number(id), 'terrains');
  if (terrainApiAvailable !== false) {
    try {
      const res = await requestGameStorage(`${TERRAIN_API_BASE}/${id}`);
      if (res.ok) {
        terrainApiAvailable = true;
        return res.json();
      }
      if (res.status === 404) terrainApiAvailable = false;
      else throw new Error(`HTTP ${res.status}`);
    } catch {
      terrainApiAvailable = false;
    }
  }

  const row = readLocalTerrainPresets().find((preset) => String(preset.id) === String(id));
  if (!row) throw new Error('Terrain preset not found');
  return {
    ...row,
    terrain_data: row.terrain_data,
  };
}

async function createTerrainPreset(payload) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return globalThis.HeungShingStorage.write(payload, undefined, false, 'terrains');
  if (terrainApiAvailable !== false) {
    try {
      const res = await requestGameStorage(TERRAIN_API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        terrainApiAvailable = true;
        return res.json();
      }
      if (res.status === 404) terrainApiAvailable = false;
      else throw new Error(`HTTP ${res.status}`);
    } catch {
      terrainApiAvailable = false;
    }
  }

  const rows = readLocalTerrainPresets();
  const now = new Date().toISOString();
  const id = `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const row = {
    id,
    name: payload.name,
    profile_type: payload.profile_type || 'custom',
    seed: payload.seed || '',
    terrain_data: payload.terrain_data,
    created_at: now,
    updated_at: now,
  };
  rows.unshift(row);
  writeLocalTerrainPresets(rows);
  return row;
}

async function deleteTerrainPresetById(id) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return globalThis.HeungShingStorage.remove(Number(id), 'terrains');
  if (terrainApiAvailable !== false) {
    try {
      const res = await requestGameStorage(`${TERRAIN_API_BASE}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        terrainApiAvailable = true;
        return;
      }
      if (res.status === 404) terrainApiAvailable = false;
      else throw new Error(`HTTP ${res.status}`);
    } catch {
      terrainApiAvailable = false;
    }
  }

  const next = readLocalTerrainPresets().filter((preset) => String(preset.id) !== String(id));
  writeLocalTerrainPresets(next);
}

function readLocalTerrainPresets() {
  try {
    const raw = localStorage.getItem(TERRAIN_LOCAL_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeLocalTerrainPresets(rows) {
  try {
    localStorage.setItem(TERRAIN_LOCAL_KEY, JSON.stringify(rows));
  } catch {
    // Ignore storage write failures.
  }
}

// ── Save list modal ───────────────────────────────────────────────────────────

function openSaveListModal() {
  const modal = document.getElementById('save-list-modal');
  if (!modal) return;
  modal.style.display = 'flex';
  refreshSaveListModal();
}

function closeSaveListModal() {
  const modal = document.getElementById('save-list-modal');
  if (modal) modal.style.display = 'none';
}

async function refreshSaveListModal() {
  const list = document.getElementById('save-list-items');
  if (!list) return;
  list.innerHTML = `<div class="save-list-loading">${t('save.loading')}</div>`;

  try {
    const saves = await listSaves();
    const worldRows = await listWorldGameSaves();

    if (saves.length === 0 && worldRows.length === 0) {
      list.innerHTML = `
        <div class="save-list-empty">
          ${t('save.empty')}
        </div>`;
      return;
    }

    list.innerHTML = saves.map((s) => {
      const date  = s.updated_at
        ? new Date(s.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
        : '';
      const month = (typeof MONTH_NAMES !== 'undefined' && MONTH_NAMES[s.month - 1])
        ? tMonth(s.month)
        : '';
      const budgetStr = `$${Number(s.budget).toLocaleString()}`;
      const detail = t('save.detail', {
        population: Number(s.population).toLocaleString(),
        month,
        year: s.year,
        budget: budgetStr,
      });
      return `
        <div class="save-list-item">
          <div class="save-list-meta">
            <span class="save-list-name">${escapeHtml(s.city_name)}</span>
            <span class="save-list-detail">
              ${detail}
            </span>
            ${date ? `<span class="save-list-date">${t('save.lastSaved', { date })}</span>` : ''}
          </div>
          <div class="save-list-actions">
            <button class="save-list-load-btn" data-id="${s.id}">${t('save.load')}</button>
            <button class="save-list-del-btn"  data-id="${s.id}" title="${t('save.deleteTitle')}">🗑</button>
            ${s.has_backup && typeof platformText === 'function' ? `<button class="save-list-load-btn" data-original-backup="${s.id}">${escapeHtml(platformText('original'))}</button>` : ''}
          </div>
        </div>`;
    }).join('');
    appendWorldGameSaves(list, worldRows);

    // Wire Load buttons
    list.querySelectorAll('.save-list-load-btn[data-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!gameReady) { showToast(t('toast.stillLoading'), 'warning'); return; }
        closeSaveListModal();
        const id = Number(btn.dataset.id);
        const ok = await loadSaveById(id, activeScene);
        if (ok) hideLandingScreen();
      });
    });

    // Wire Delete buttons
    list.querySelectorAll('[data-original-backup]').forEach(btn => {
      btn.addEventListener('click', () => globalThis.exportSavedCity(Number(btn.dataset.originalBackup), true));
    });
    list.querySelectorAll('.save-list-del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(t('save.deleteConfirm'))) return;
        const id = Number(btn.dataset.id);
        try {
          await deleteSaveById(id);
          if (currentSaveId === id) beginNewCitySaveSession();
          refreshSaveListModal();
        } catch (e) {
          showToast(t('toast.deleteFailed'), 'danger');
        }
      });
    });

  } catch (e) {
    list.innerHTML = `
      <div class="save-list-empty">
        ${t('save.connectError')}
      </div>`;
    console.error('[SaveList]', e);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Kept for backward-compatibility — no longer used for primary flow
function hasSave() { return currentSaveId !== null; }
function getSaveInfo() { return null; }

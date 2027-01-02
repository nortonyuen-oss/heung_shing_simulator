const EFFECTIVE_PIXEL_ALPHA_THRESHOLD = 20;
// Bump whenever same-name model artwork is replaced. Alpha bounds and anchor
// metadata depend on the pixels, not only on the filename or canvas dimensions.
const MODEL_METADATA_CACHE_KEY = 'citybuilder:modelMetadata:v12';
const INITIAL_ZONE_MODELS_PER_FOOTPRINT = 1;

function buildSequentialFileAliases(sourceFileNames, canonicalFileNames) {
  const aliases = {};
  const safeSourceFileNames = (Array.isArray(sourceFileNames) ? sourceFileNames : [])
    .filter((fileName) => typeof fileName === 'string' && fileName.trim().length > 0);
  const safeCanonicalFileNames = (Array.isArray(canonicalFileNames) ? canonicalFileNames : [])
    .filter((fileName) => typeof fileName === 'string' && fileName.trim().length > 0);

  safeSourceFileNames.forEach((sourceFileName, index) => {
    aliases[sourceFileName] = safeCanonicalFileNames[index]
      ?? safeCanonicalFileNames[safeCanonicalFileNames.length - 1]
      ?? sourceFileName;
  });

  return aliases;
}

function getModelFileAlias(fileName, aliases = {}) {
  const direct = aliases[fileName];
  if (direct) return direct;
  const extension = String(fileName ?? '').match(/\.[^.]+$/)?.[0] ?? '';
  const baseName = String(fileName ?? '').replace(/\.[^.]+$/, '');
  const match = Object.entries(aliases).find(([source]) => source.replace(/\.[^.]+$/, '') === baseName);
  if (!match) return fileName;
  return match[1].replace(/\.[^.]+$/, extension);
}

function isDisabledModelFile(fileName, disabledFiles = []) {
  const baseName = String(fileName ?? '').replace(/\.[^.]+$/, '');
  return disabledFiles.some((disabled) => (
    disabled === fileName || String(disabled).replace(/\.[^.]+$/, '') === baseName
  ));
}

function isScienceParkModelFileName(fileName) {
  return /(?:sciencepark|sicencepark)/i.test(String(fileName ?? ''));
}

function isScienceParkModel(model) {
  return [model?.sourceFileName, model?.fileName, model?.logicalPath, model?.assetId]
    .some(isScienceParkModelFileName);
}

// ── Residential ──────────────────────────────────────────────────────────────
// preferredFiles = actual disk filenames used as fallback when the API
// is unreachable AND as rank-priority order for model selection.
// Residential filenames carry two independent tags: wealth tier (L/M/H/UH,
// driven by the wealth-district system - see sim-wealth-districts.js) and
// massing/silhouette (LD/MD/HD low/medium/high-rise, driven by zone density -
// see RESIDENTIAL_MASSING_PROBABILITIES in constants.js), e.g.
// "residential2-15-H-HD.png". Both parsers require the OTHER tag to also be
// present so a legacy "-H.png"-only filename (pre-massing-tag) doesn't get
// misread - see LEGACY_RESIDENTIAL_FILE_MAP in save.js for those.
const RESIDENTIAL_WEALTH_TIERS = Object.freeze(['L', 'M', 'H', 'UH']);
const RESIDENTIAL_MASSING_TIERS = Object.freeze(['LD', 'MD', 'HD']);

function getResidentialWealthTierFromFileName(fileName) {
  const match = String(fileName ?? '').match(/-(UH|H|M|L)-(?:LD|MD|HD)\.(?:png|webp|jpe?g)$/i);
  return match ? match[1].toUpperCase() : null;
}

function getResidentialMassingTierFromFileName(fileName) {
  const match = String(fileName ?? '').match(/-(?:UH|H|M|L)-(LD|MD|HD)\.(?:png|webp|jpe?g)$/i);
  return match ? match[1].toUpperCase() : null;
}

function getCommercialTierFromFileName(fileName) {
  const match = String(fileName ?? '').match(/-(UH|H|M|L)\.(?:png|webp|jpe?g)$/i);
  return match ? match[1].toUpperCase() : null;
}

// legacyFiles / borrowedFiles (docs/world-scale.md, 一格 20m): a model drawn for another lot size
// moves to the set whose footprint suits its art. It is BORROWED by the new set (its file stays in
// its folder, so its texture, night bake, ground corners and light profile are untouched) and turns
// LEGACY in the old one: still resolved for buildings already standing in saved cities - at their
// old footprint and slot key - but never chosen for a new building. Borrowed models are appended
// after the folder's own, so the existing slot keys do not move.
// keptFiles: legacy models that 都市更新 (sim-growth.js) leaves standing.
const HOUSE_MODEL_SETS = {
  house: {
    label: '1x1',
    folder: 'Models/residential/house1x1/',
    apiFolder: 'residential/house1x1',
    modelKind: 'residential',
    defaultFile: 'house1-01-L-LD.png',
    preferredFiles: [
      'house1-01-L-LD.png',
      'house1-02-L-LD.png',
      'house1-03-L-LD.png',
      'house1-05-H-LD.png',
      'house1-06-H-LD.png',
    ],
    footprintCols: 1,
    footprintRows: 1,
  },
  house2x2: {
    label: '2x2',
    folder: 'Models/residential/house2x2/',
    apiFolder: 'residential/house2x2',
    modelKind: 'residential',
    defaultFile: 'residential2-04-L-MD.png',
    preferredFiles: [
      'residential2-04-L-MD.png',
      'residential2-05-L-MD.png',
      'residential2-06-M-MD.png',
      'residential2-07-M-MD.png',
      'residential2-09-UH-MD.png',
      'residential2-03-UH-LD.png',
      'residential2-11-H-MD.png',
      'residential2-12-UH-LD.png',
      'residential2-13-UH-LD.png',
      'residential2-14-UH-LD.png',
      'residential2-01-M-HD.png',
      'residential2-02-M-HD.png',
      'residential2-15-H-HD.png',
      'residential2-16-H-HD.png',
      'residential2-17-H-HD.png',
      'residential2-18-H-HD.png',
      'residential2-10-H-MD.png',
    ],
    // 15-18 are noticeably taller/bulkier than the rest of the 2x2 H roster
    // and look out of place popping up as often as the shorter H models.
    // Dialed down (not excluded) so they still appear, just less often.
    //
    // 01/02-M-HD are the same story and now need the same treatment. They had
    // never once appeared in a city before v4.5.0: the growth picker only
    // considers models whose texture is resident (isSelectableZoneModelTexture
    // in sim-growth.js), the whole 1024-px roster cost ~413MB against a 192MB
    // budget, and a model no existing building references is the first thing
    // evicted - so a model that had never spawned could never spawn. The 512-px
    // baseline drops the roster to ~103MB, nothing is evicted any more, and
    // these two went from 0 to 29 lots in ten days at ~1.7-1.8x the height of
    // an ordinary 2x2 block, which reads as a 3x3 building on a 2x2 lot.
    fileOverrides: {
      'residential2-01-M-HD.png': { spawnWeight: 0.35 },
      'residential2-02-M-HD.png': { spawnWeight: 0.35 },
      'residential2-15-H-HD.png': { spawnWeight: 0.35 },
      'residential2-16-H-HD.png': { spawnWeight: 0.35 },
      'residential2-17-H-HD.png': { spawnWeight: 0.35 },
      'residential2-18-H-HD.png': { spawnWeight: 0.35 },
    },
    // drawn at about 26-28 m a tile: 3x3 art (2026-10-17 survey)
    legacyFiles: ['residential2-02-M-HD.png', 'residential2-10-H-MD.png'],
    footprintCols: 2,
    footprintRows: 2,
  },
  house3x3: {
    label: '3x3',
    folder: 'Models/residential/house3x3/',
    apiFolder: 'residential/house3x3',
    modelKind: 'residential',
    defaultFile: 'residential3-01-L-MD.png',
    preferredFiles: [
      'residential3-01-L-MD.png',
      'residential3-02-L-MD.png',
      'residential3-03-H-MD.png',
      'residential3-04-H-MD.png',
      'residential3-05-UH-LD.png',
      'residential3-06-L-MD.png',
      'residential3-07-M-MD.png',
      'residential3-08-M-MD.png',
      'residential3-12-H-MD.png',
      'residential3-14-M-MD.png',
    ],
    // Sprite scale pins the WIDEST row of the artwork to the lot's screen
    // width, and most of this roster draws a podium, plaza or planted deck
    // around the tower - so it is the ground plane, not the building, that
    // gets fitted to the lot. Measured across the 3x3 set, the building mass
    // lands anywhere from 42% to 100% of the lot width (1.26 to 3.00 tiles,
    // median 2.07), which is why two houses on identical 3x3 lots can read as
    // different footprints. 14-M-MD (42%) and 12-H-MD (44%) are the two that
    // read as a 2x2 sitting on a 3x3 lot; 14-M-MD in particular had never once
    // spawned before the 512px texture baseline let the whole roster stay
    // resident, and went straight to 8 lots in one city.
    fileOverrides: {
      'residential3-14-M-MD.png': { spawnWeight: 0.25 },
      'residential3-12-H-MD.png': { spawnWeight: 0.25 },
    },
    // drawn at about 25 and 32 m a tile: 4x4 art (2026-10-17 survey)
    legacyFiles: ['residential3-07-M-MD.png', 'residential3-08-M-MD.png'],
    borrowedFiles: [
      { set: 'house2x2', file: 'residential2-02-M-HD.png' },
      { set: 'house2x2', file: 'residential2-10-H-MD.png' },
      { set: 'house4x4', file: 'residential4-01-M-MD.png' },
      { set: 'house4x4', file: 'residential4-02-M-MD.png' },
    ],
    footprintCols: 3,
    footprintRows: 3,
  },
  house4x4: {
    label: '4x4',
    folder: 'Models/residential/house4x4/',
    apiFolder: 'residential/house4x4',
    modelKind: 'residential',
    anchorMode: 'effective-bottom-to-map-bottom',
    alphaThreshold: EFFECTIVE_PIXEL_ALPHA_THRESHOLD,
    defaultFile: 'residential4-01-M-MD.png',
    preferredFiles: [
      'residential4-01-M-MD.png',
      'residential4-02-M-MD.png',
    ],
    // drawn at about 12 and 16 m a tile: 3x3 art (2026-10-17 survey)
    legacyFiles: ['residential4-01-M-MD.png', 'residential4-02-M-MD.png'],
    borrowedFiles: [
      { set: 'house3x3', file: 'residential3-07-M-MD.png' },
      { set: 'house3x3', file: 'residential3-08-M-MD.png' },
    ],
    footprintCols: 4,
    footprintRows: 4,
  },
  house5x5: {
    label: '5x5',
    folder: 'Models/residential/house5x5/',
    apiFolder: 'residential/house5x5',
    modelKind: 'residential',
    anchorMode: 'effective-bottom-to-map-bottom',
    alphaThreshold: EFFECTIVE_PIXEL_ALPHA_THRESHOLD,
    defaultFile: 'residential5-01-H-MD.png',
    preferredFiles: [
      'residential5-01-H-MD.png',
      'residential5-02-H-MD.png',
      'residential5-03-L-HD.png',
    ],
    // estates drawn at about 32-42 m a tile: 8x8 art, and 9x9 once their front street is cut off
    // (2026-10-17 survey; the 9x9 copies live in house9x9)
    legacyFiles: ['residential5-01-H-MD.png', 'residential5-02-H-MD.png', 'residential5-03-L-HD.png'],
    footprintCols: 5,
    footprintRows: 5,
  },
  // Estate lots (屋苑, later 公共屋邨): no folder of their own yet - every model is borrowed.
  house8x8: {
    label: '8x8',
    folder: 'Models/residential/house8x8/',
    apiFolder: 'residential/house8x8',
    modelKind: 'residential',
    borrowedOnly: true,
    anchorMode: 'effective-bottom-to-map-bottom',
    alphaThreshold: EFFECTIVE_PIXEL_ALPHA_THRESHOLD,
    preferredFiles: [],
    borrowedFiles: [{ set: 'house5x5', file: 'residential5-03-L-HD.png' }],
    footprintCols: 8,
    footprintRows: 8,
  },
  // the two YOHO estates with their painted front street (buses, bus stops, junction) cut off:
  // 10x10 art less one tile row along each front edge (2026-10-17)
  house9x9: {
    label: '9x9',
    folder: 'Models/residential/house9x9/',
    apiFolder: 'residential/house9x9',
    modelKind: 'residential',
    anchorMode: 'effective-bottom-to-map-bottom',
    alphaThreshold: EFFECTIVE_PIXEL_ALPHA_THRESHOLD,
    defaultFile: 'residential9-01-H-MD.png',
    preferredFiles: [
      'residential9-01-H-MD.png',
      'residential9-02-H-MD.png',
    ],
    footprintCols: 9,
    footprintRows: 9,
  },
};

// ── Commercial ───────────────────────────────────────────────────────────────
// Commercial filenames carry their L/M/H/UH grade directly. preferredFiles
// preserves the historical slot order so older saves keep the same sprite key.
const COMMERCIAL_BUILDING_MODEL_SETS = [
  {
    keyPrefix: 'commercial_building_1x1',
    folder: 'Models/commercial/1x1/',
    apiFolder: 'commercial/1x1',
    modelKind: 'commercial',
    fallbackSourceFiles: [
      'commercialBuilding1-01-L.png',
      'commercialBuilding1-02-M.png',
      'commercialBuilding1-03-L.png',
      'commercialBuilding1-04-M.png',
      'commercialBuilding1-05-L.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding1-06-L.png',
      'commercialBuilding1-07-L.png',
      'commercialBuilding1-08-L.png',
      'commercialBuilding1-09-M.png',
      'commercialBuilding1-10-M.png',
      'commercialBuilding1-11-M.png',
      'commercialBuilding1-12-M.png',
      'commercialBuilding1-13-M.png',
    ],
    preferredFiles: [
      'commercialBuilding1-01-L.png',
      'commercialBuilding1-02-M.png',
      'commercialBuilding1-03-L.png',
      'commercialBuilding1-04-M.png',
      'commercialBuilding1-05-L.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding1-06-L.png',
      'commercialBuilding1-07-L.png',
      'commercialBuilding1-08-L.png',
      'commercialBuilding1-09-M.png',
      'commercialBuilding1-10-M.png',
      'commercialBuilding1-11-M.png',
      'commercialBuilding1-12-M.png',
      'commercialBuilding1-13-M.png',
    ],
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    keyPrefix: 'commercial_building_2x2',
    folder: 'Models/commercial/2x2/',
    apiFolder: 'commercial/2x2',
    modelKind: 'commercial',
    fallbackSourceFiles: [
      'commercialBuilding2-02-H.png',
      'commercialBuilding2-03-M.png',
      'commercialBuilding2-04-M.png',
      'commercialBuilding2-05-L.png',
      'commercialBuilding2-06-L.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding2-07-H.png',
      'commercialBuilding2-08-H.png',
      'commercialBuilding2-09-H.png',
      'commercialBuilding2-10-H.png',
      'commercialBuilding2-11-H.png',
      'commercialBuilding2-12-H.png',
      'commercialBuilding2-13-H.png',
      'commercialBuilding2-14-H.png',
      'commercialBuilding2-15-H.png',
      'commercialBuilding2-16-H.png',
      'commercialBuilding2-17-H.png',
      'commercialBuilding2-18-H.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding2-19-M.png',
      'commercialBuilding2-20-H.png',
      'commercialBuilding2-21-H.png',
      'commercialBuilding2-22-H.png',
      'commercialBuilding2-23-H.png',
      'commercialBuilding2-24-H.png',
    ],
    preferredFiles: [
      'commercialBuilding2-02-H.png',
      'commercialBuilding2-03-M.png',
      'commercialBuilding2-04-M.png',
      'commercialBuilding2-05-L.png',
      'commercialBuilding2-06-L.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding2-07-H.png',
      'commercialBuilding2-08-H.png',
      'commercialBuilding2-09-H.png',
      'commercialBuilding2-10-H.png',
      'commercialBuilding2-11-H.png',
      'commercialBuilding2-12-H.png',
      'commercialBuilding2-13-H.png',
      'commercialBuilding2-14-H.png',
      'commercialBuilding2-15-H.png',
      'commercialBuilding2-16-H.png',
      'commercialBuilding2-17-H.png',
      'commercialBuilding2-18-H.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding2-19-M.png',
      'commercialBuilding2-20-H.png',
      'commercialBuilding2-21-H.png',
      'commercialBuilding2-22-H.png',
      'commercialBuilding2-23-H.png',
      'commercialBuilding2-24-H.png',
    ],
    footprintCols: 2,
    footprintRows: 2,
  },
  {
    keyPrefix: 'commercial_building_3x3',
    folder: 'Models/commercial/3x3/',
    apiFolder: 'commercial/3x3',
    modelKind: 'commercial',
    fallbackSourceFiles: [
      'commercialBuilding3-03-M.png',
      'commercialBuilding3-04-H.png',
      'commercialBuilding3-07-M.png',
      'commercialBuilding3-09-M.png',
      'commercialBuilding3-10-M.png',
      'commercialBuilding3-11-H.png',
      'commercialBuilding3-01-H.png',
      'commercialBuilding3-05-UH.png',
      'commercialBuilding3-08-H.png',   // 康樂大廈款, 178.5 m, true to scale (building-models-draft/connaught)
      'commercialBuilding3-12-M.png',
      'commercialBuilding3-13-H.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding3-14-H.png',
      'commercialBuilding3-15-UH.png',
      'commercialBuilding3-16-UH.png',
      'commercialBuilding3-17-H.png',
      'commercialBuilding3-18-H.png',
      'commercialBuilding3-19-H.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding3-20-H.png',
    ],
    preferredFiles: [
      'commercialBuilding3-03-M.png',
      'commercialBuilding3-04-H.png',
      'commercialBuilding3-07-M.png',
      'commercialBuilding3-09-M.png',
      'commercialBuilding3-10-M.png',
      'commercialBuilding3-11-H.png',
      'commercialBuilding3-01-H.png',
      'commercialBuilding3-05-UH.png',
      'commercialBuilding3-08-H.png',   // 康樂大廈款, 178.5 m, true to scale (building-models-draft/connaught)
      'commercialBuilding3-12-M.png',
      'commercialBuilding3-13-H.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding3-14-H.png',
      'commercialBuilding3-15-UH.png',
      'commercialBuilding3-16-UH.png',
      'commercialBuilding3-17-H.png',
      'commercialBuilding3-18-H.png',
      'commercialBuilding3-19-H.png',
      // Nathan Road (scripts/source-art/nathanRoad)
      'commercialBuilding3-20-H.png',
    ],
    // 滙豐總行 as first drawn, a third of its height: new ones are 4x4 (commercialBuilding4-10-UH). The ones
    // already standing are kept as they are: nothing true to scale fits the lot (keptFiles)
    legacyFiles: ['commercialBuilding3-05-UH.png', 'commercialBuilding3-13-H.png'],
    keptFiles: ['commercialBuilding3-05-UH.png'],
    // the grand hotel is The Waterfront, a landmark on its own 4x5 lot (landmark-lots.js, Norton 2027-01-02): none grow
    // now. Those already standing show the same hotel, drawn to their 3x3 lot, until 都市更新 rebuilds them.
    footprintCols: 3,
    footprintRows: 3,
  },
  {
    keyPrefix: 'commercial_building_4x4',
    folder: 'Models/commercial/4x4/',
    apiFolder: 'commercial/4x4',
    modelKind: 'commercial',
    fallbackSourceFiles: [
      'commercialBuilding4-01-H.png',
      'commercialBuilding4-02-H.png',
      'commercialBuilding4-03-L.png',
      'commercialBuilding4-04-L.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding4-05-UH.png',
      'commercialBuilding4-06-H.png',
      'commercialBuilding4-07-H.png',
      'commercialBuilding4-08-H.png',
      'commercialBuilding4-09-UH.png',   // 二期國金款, 412 m, true to scale (building-models-draft/ifc)
      // 香城銀行, 滙豐總行's building true to scale (building-models-draft/hsbc)
      'commercialBuilding4-10-UH.png',
    ],
    preferredFiles: [
      'commercialBuilding4-01-H.png',
      'commercialBuilding4-02-H.png',
      'commercialBuilding4-03-L.png',
      'commercialBuilding4-04-L.png',
      // Grade A offices (scripts/source-art/gradeAOffices)
      'commercialBuilding4-05-UH.png',
      'commercialBuilding4-06-H.png',
      'commercialBuilding4-07-H.png',
      'commercialBuilding4-08-H.png',
      'commercialBuilding4-09-UH.png',   // 二期國金款, 412 m, true to scale (building-models-draft/ifc)
      // 香城銀行, 滙豐總行's building true to scale (building-models-draft/hsbc)
      'commercialBuilding4-10-UH.png',
    ],
    // the 3x4 offices on their 4x4 lots: drawn mirrored in the odd map turns (zone-mirror-art.js)
    mirroredFiles: ['commercialBuilding4-06-H.png', 'commercialBuilding4-07-H.png'],
    footprintCols: 4,
    footprintRows: 4,
  },
  {
    keyPrefix: 'commercial_building_5x5',
    folder: 'Models/commercial/5x5/',
    apiFolder: 'commercial/5x5',
    modelKind: 'commercial',
    fallbackSourceFiles: ['commercialBuilding5-01-UH.png'],
    preferredFiles: ['commercialBuilding5-01-UH.png'],
    // 中銀, true to scale (building-models-draft/bankofchina, 2027-01-01): 52 m across, 315 m to the roof,
    // 367 m with its masts. The garden-cut tower that stood on these lots becomes this one (save.js)
    footprintCols: 5,
    footprintRows: 5,
  },
  {
    // 中銀: the 5x5 art with its outer garden ring cut off (77% of the lot). Shown at 9x9 it was
    // true to 22 m a tile, but no other shop tower comes near it; 中銀 grows at 5x5 now (above) and
    // this lot size stays only for the 9x9 中銀s already standing
    keyPrefix: 'commercial_building_9x9',
    folder: 'Models/commercial/9x9/',
    apiFolder: 'commercial/9x9',
    modelKind: 'commercial',
    fallbackSourceFiles: ['commercialBuilding9-01-UH.png'],
    preferredFiles: ['commercialBuilding9-01-UH.png'],
    legacyFiles: ['commercialBuilding9-01-UH.png'],
    footprintCols: 9,
    footprintRows: 9,
  },
];

// ── Industrial ───────────────────────────────────────────────────────────────
// Note: 'sicencePark2-03.png' (typo in filename) is aliased to
// 'sciencePark03.png' so that /sciencepark/i detection still works.
// 'industrialBuilding2-.png' (malformed name) is excluded.
const INDUSTRIAL_BUILDING_MODEL_SETS = [
  {
    keyPrefix: 'industrial_building_1x1',
    folder: 'Models/industrial/1x1/',
    apiFolder: 'industrial/1x1',
    fallbackSourceFiles: [
      'industrialBuilding1-01.png',
      'industrialBuilding1-02.png',
    ],
    preferredFiles: [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
    ],
    fileAliases: buildSequentialFileAliases([
      'industrialBuilding1-01.png',
      'industrialBuilding1-02.png',
    ], [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
    ]),
    footprintCols: 1,
    footprintRows: 1,
  },
  {
    keyPrefix: 'industrial_building_2x2',
    folder: 'Models/industrial/2x2/',
    apiFolder: 'industrial/2x2',
    fallbackSourceFiles: [
      'industrialBuilding2-01.png',
      'industrialBuilding2-02.png',
      'industrialBuilding2-03.png',
      'industrialBuilding2-04.png',
      'industrialBuilding2-05.png',
      'industrialBuilding2-06.png',
      'industrialBuilding2-07.png',
      'sciencePark2-01.png',
      'sciencePark2-02.png',
      'sicencePark2-03.png',
      'sciencePark2-04.png',
    ],
    preferredFiles: [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
      'industrialBuilding03.png',
      'industrialBuilding04.png',
      'industrialBuilding05.png',
      'industrialBuilding06.png',
      'industrialBuilding07.png',
      'sciencePark01.png',
      'sciencePark02.png',
      'sciencePark03.png',
      'sciencePark04.png',
    ],
    fileAliases: buildSequentialFileAliases([
      'industrialBuilding2-01.png',
      'industrialBuilding2-02.png',
      'industrialBuilding2-03.png',
      'industrialBuilding2-04.png',
      'industrialBuilding2-05.png',
      'industrialBuilding2-06.png',
      'industrialBuilding2-07.png',
      'sciencePark2-01.png',
      'sciencePark2-02.png',
      'sicencePark2-03.png',
      'sciencePark2-04.png',
    ], [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
      'industrialBuilding03.png',
      'industrialBuilding04.png',
      'industrialBuilding05.png',
      'industrialBuilding06.png',
      'industrialBuilding07.png',
      'sciencePark01.png',
      'sciencePark02.png',
      'sciencePark03.png',
      'sciencePark04.png',
    ]),
    disabledFiles: ['industrialBuilding2-.png'],
    // 金蛋 and 5W are drawn for 3x3 (5W about 30 m a tile here, 2026-10-17)
    legacyFiles: ['sicencePark2-03.png', 'sciencePark2-04.png'],
    footprintCols: 2,
    footprintRows: 2,
  },
  {
    keyPrefix: 'industrial_building_3x3',
    folder: 'Models/industrial/3x3/',
    apiFolder: 'industrial/3x3',
    fallbackSourceFiles: [
      'industrialBuilding3-01.png',
      'industrialBuilding3-02.png',
      'sciencePark3-01.png',
      'sciencePark3-02.png',
    ],
    preferredFiles: [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
      'sciencePark01.png',
      'sciencePark02.png',
    ],
    fileAliases: buildSequentialFileAliases([
      'industrialBuilding3-01.png',
      'industrialBuilding3-02.png',
      'sciencePark3-01.png',
      'sciencePark3-02.png',
    ], [
      'industrialBuilding01.png',
      'industrialBuilding02.png',
      'sciencePark01.png',
      'sciencePark02.png',
    ]),
    // 19W is drawn at about 37 m a tile here: a 5x5 park (2026-10-17)
    legacyFiles: ['sciencePark3-02.png'],
    borrowedFiles: [
      { set: 'industrial_building_2x2', file: 'sicencePark2-03.png' },
      { set: 'industrial_building_2x2', file: 'sciencePark2-04.png' },
    ],
    footprintCols: 3,
    footprintRows: 3,
  },
  {
    // 5x5 research art: grows on dedicated science land, or merges from existing industry
    // (sim-infrastructure.js tryMergeLargeSciencePark); no folder of its own
    keyPrefix: 'industrial_building_5x5',
    folder: 'Models/industrial/5x5/',
    apiFolder: 'industrial/5x5',
    borrowedOnly: true,
    fallbackSourceFiles: [],
    preferredFiles: [],
    borrowedFiles: [{ set: 'industrial_building_3x3', file: 'sciencePark3-02.png' }],
    footprintCols: 5,
    footprintRows: 5,
  },
];

const TREE_SPECIES = [
  { id: 'banyan',     shortKey: 'tree02', tallKey: 'tree01', hillWeight: 1 },
  { id: 'broadleaf',  shortKey: 'tree05', tallKey: 'tree03', hillWeight: 2 },
  { id: 'fruitTree',  shortKey: 'tree04', tallKey: 'tree04', hillWeight: 1 },
  { id: 'whiteBark',  shortKey: 'tree08', tallKey: 'tree07', hillWeight: 4 },
  { id: 'autumn',     shortKey: 'tree09', tallKey: 'tree09', hillWeight: 3 },
  { id: 'cherry',     shortKey: 'tree10', tallKey: 'tree10', hillWeight: 1 },
  { id: 'flameTr',    shortKey: 'tree12', tallKey: 'tree11', hillWeight: 2 },
  { id: 'jacaranda',  shortKey: 'tree14', tallKey: 'tree13', hillWeight: 1 },
  { id: 'palmLeaf',   shortKey: 'tree06', tallKey: 'tree06', hillWeight: 3 },
  { id: 'hillGreen',  shortKey: 'tree15', tallKey: 'tree15', hillWeight: 4 },
];

// Derelict debris scattered on dirt/bare-land tiles (see BARE_LAND_* constants
// and scatterBareLandDirtClusters/generateInitialDebris in main.js). Weight is
// relative likelihood among debris (not spawn chance - that's the flat
// BARE_LAND_DEBRIS_SPAWN_CHANCE per dirt tile). Small single wrecks are common
// clutter; the multi-container piles are meant to read as rare, larger
// landmarks within a bare patch, so they get progressively lower weight as
// the pile gets bigger.
//
// scale is calibrated against the game's own ambient traffic sprites, not
// guessed: each debris source image's content bounding box (its real pixel
// footprint, ignoring transparent margin) is scaled so the vehicle reads at
// the same *relative* on-screen size as the matching traffic model
// (car_hrv/van_plain/truck_basic, all a 256px canvas) -
//   onscreen = category model's (scale x contentWidth); car ~17.5px,
//   van ~21.8px, truck ~26.4px.
// Containers have no in-game reference vehicle, so their target size is
// derived the same way but from a real-world length ratio instead: a 20ft
// container (~6.1m) against the reference car's real length (~4.5m) at the
// car's calibrated px-per-metre, giving a ~25.7px single-container target.
// The multi-container piles show more than one container's face in frame
// (side-by-side or with extra clutter), so their scale additionally divides
// by how many container-widths the source image actually spans, keeping
// every individual container the same real size relative to the others,
// regardless of pile art.
//
// Those raw car/van/truck-matched numbers are calibrated for a small,
// briefly-glimpsed *moving* vehicle at 1.0x camera zoom, though - stationary
// bare-land debris has to actually be noticed sitting still in a big city
// (often viewed zoomed out well below 1.0x) against dirt art that's a
// similarly muted rust/grey palette, so it needs more presence than a
// passing car gets. Went x2 (too big), then x0.4 of that on request (=x0.8,
// under the raw reference - at a 0.59x camera zoom that put the smallest
// wreck around 7-8px, unreadable). Settled on the raw calibration x1.3: the
// ratios between debris kinds (car < van < truck < container piles) stay
// exactly as measured regardless of the shared multiplier.
const BARE_LAND_DEBRIS_KINDS = [
  { id: 'sedanWreck',      key: 'bareland_car',              weight: 3,   scale: 0.0536 },
  { id: 'burntWreck',      key: 'bareland_car_wreck',        weight: 3,   scale: 0.0558 },
  { id: 'vanWreck',        key: 'bareland_van',              weight: 3,   scale: 0.0672 },
  { id: 'truckWreck',      key: 'bareland_truck',            weight: 3,   scale: 0.0793 },
  { id: 'containerSingle', key: 'bareland_container_single', weight: 3,   scale: 0.0870 },
  { id: 'containerDouble', key: 'bareland_container_double', weight: 2,   scale: 0.0832 },
  { id: 'containerFenced', key: 'bareland_container_fenced', weight: 1.2, scale: 0.1221 },
  { id: 'containerQuad',   key: 'bareland_container_quad',   weight: 0.6, scale: 0.1114 },
];

const MUSIC_TRACKS = [
  {
    key: 'music_title',
    title: 'Skyline Serenade (Sim City Theme)',
    file: 'Music/Skyline Serenade (Sim City Theme).mp3',
  },
  {
    key: 'music_0',
    title: 'Tactile City Nights',
    file: 'Music/Tactile City Nights.mp3',
  },
  {
    key: 'music_1',
    title: 'Concrete Symphony',
    file: 'Music/Concrete_Symphony.mp3',
  },
  {
    key: 'music_2',
    title: 'Concrete Symphony 2',
    file: 'Music/Concrete Symphony 2.mp3',
  },
  {
    key: 'music_3',
    title: 'Loopside Harbor',
    file: 'Music/Loopside Harbor.mp3',
  },
  {
    key: 'music_4',
    title: 'Loopside Harbor 2',
    file: 'Music/Loopside Harbor 2.mp3',
  },
  {
    key: 'music_5',
    title: 'Velvet Booth Loop',
    file: 'Music/Velvet Booth Loop.mp3',
  },
  {
    key: 'music_6',
    title: 'Velvet Booth Loop 2',
    file: 'Music/Velvet Booth Loop 2.mp3',
  },
  {
    key: 'music_7',
    title: 'City Pulse',
    file: 'Music/City Pulse.mp3',
  },
];

'use strict';

// 香城大球場 and its match days (football-stadium.js, Norton 2027-01-01): the 10x13 lot at every turn of the map,
// when a match is on, the 城超聯足球聯賽制度 act, and the 4x4 stadiums of older saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
function fnSource(file, name) {
  const s = source(file);
  const at = s.indexOf(`function ${name}(`);
  return s.slice(at, s.indexOf('\n}', at) + 2);
}

function setup({ rotation = 0, minute = 12 * 60, day = 5, month = 5, act = false, stadium = true, stage = '' } = {}) {
  const c = vm.createContext({
    console, MAP_WIDTH: 64, MAP_HEIGHT: 64, ORIGIN_X: 0, TILE_WIDTH: 100, TILE_HEIGHT: 50, mapRotation: rotation,
    city: { month, environmentMinutes: day * 1440 + minute - 360, activePolicies: { footballLeagueSystem: act }, weather: { typhoonStage: stage }, council: {} },
    effects: [], toasts: [],
  });
  vm.runInContext(`
    const GAME_DAY_START_MINUTES = 360, getEnvironmentMinutes = () => city.environmentMinutes, isPolicyActive = (id) => !!city.activePolicies[id];
    const hasBuildingType = (type) => type === 'football_stadium' && ${stadium}, getCityMonthIndex = () => 12 * 2000 + city.month;
    const addCouncilTemporaryEffect = (...args) => effects.push(args), t = (key) => key, showToast = (text) => toasts.push(text);
    ${fnSource('council-effects.js', 'isDroneShowCancelledByTyphoon')}
    ${fnSource('main.js', 'isoToScreen')}
  `, c);
  ['shun-tak.js', 'landmark-lots.js', 'landmark-facing.js', 'football-stadium.js'].forEach((file) => vm.runInContext(source(file), c));
  return c;
}
const run = (c, code) => vm.runInContext(code, c);
const at = (c, day, minute) => { c.city.environmentMinutes = day * 1440 + minute - 360; };      // (a sky-day starts at 06:00)

test('a new stadium is put up as view a shows it, and turning the map takes it round with it', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const c = setup({ rotation });
    const lot = run(c, "getLandmarkFacingPlan('football_stadium')");
    assert.equal(lot.footprintCols * lot.footprintRows, 130);
    c.record = { type: 'football_stadium', ...lot };
    const views = [0, 1, 2, 3].map((turn) => { c.mapRotation = (rotation + turn) % 4; return run(c, 'getFootballStadiumArtKey(record, false)'); });
    assert.deepEqual(views, ['a', 'd', 'c', 'b'].map((v) => `football_stadium_10x13_${v}`), `put up at turn ${rotation}`);
    // and the picture's long side runs where the lot's does on screen
    c.mapRotation = rotation;
    const p = (col, row) => c.isoToScreen(col, row);
    const end = lot.footprintCols > lot.footprintRows ? [p(0, 0), p(1, 0)] : [p(0, 0), p(0, 1)];
    assert.ok((end[1].x - end[0].x) * (end[1].y - end[0].y) < 0, 'the long side runs up-right');
  }
});

test('a passed 城超聯主場日 or 梅建國 match is played that afternoon, or the next day when it is past eight', () => {
  for (const id of ['leagueMatchday', 'muiKinKwokMatch']) {
    const c = setup({ minute: 9 * 60 });
    run(c, `scheduleFootballMatch('${id}')`);
    assert.equal(run(c, 'isFootballMatchOn()'), false, 'not yet');
    at(c, 5, 14 * 60); assert.equal(run(c, 'isFootballMatchOn()'), true);
    at(c, 5, 21 * 60 + 59); assert.equal(run(c, 'isFootballMatchOn()'), true);
    at(c, 5, 22 * 60); assert.equal(run(c, 'isFootballMatchOn()'), false);
    at(c, 6, 15 * 60); assert.equal(run(c, 'isFootballMatchOn()'), false, 'one day only');
  }
  const now = setup({ minute: 16 * 60 });
  run(now, "scheduleFootballMatch('leagueMatchday')");
  assert.equal(run(now, 'isFootballMatchOn()'), true, 'at once, in the afternoon');
  const late = setup({ minute: 21 * 60 });
  run(late, "scheduleFootballMatch('leagueMatchday')");
  assert.equal(run(late, 'isFootballMatchOn()'), false);
  at(late, 6, 15 * 60); assert.equal(run(late, 'isFootballMatchOn()'), true);
  const other = setup({ minute: 16 * 60 });
  assert.equal(run(other, "scheduleFootballMatch('menaConcert')"), null);
  assert.equal(run(other, 'isFootballMatchOn()'), false);
  assert.match(source('council-voting.js'), /scheduleFootballMatch\(session\.itemId\)/);
});

test('under the league act there is a match in March, June, September and December, and none without it', () => {
  for (let month = 1; month <= 12; month++) {
    const c = setup({ month, minute: 15 * 60, act: true });
    assert.equal(run(c, 'isFootballMatchOn()'), [3, 6, 9, 12].includes(month), `month ${month}`);
    c.city.activePolicies.footballLeagueSystem = false;
    assert.equal(run(c, 'isFootballMatchOn()'), false);
  }
  const typhoon = setup({ month: 6, minute: 15 * 60, act: true, stage: 'signal8' });
  assert.equal(run(typhoon, 'isFootballMatchOn()'), false, 'called off under a No. 8');
});

test('a league match day lifts the city once, needs the stadium, and brings nothing when called off', () => {
  const c = setup({ month: 3, minute: 14 * 60, act: true });
  run(c, 'updateFootballLeagueClock({ minutes: 839 })');
  assert.equal(c.effects.length, 0, 'before the gates open');
  for (const minute of [840, 841, 1200]) run(c, `updateFootballLeagueClock({ minutes: ${minute} })`);
  assert.deepEqual([c.effects.length, c.effects[0][0], c.effects[0][1]], [1, 'footballLeagueSystem', 1]);
  assert.deepEqual([...c.toasts], ['footballLeague.kickOff']);
  c.city.month = 6; run(c, 'updateFootballLeagueClock({ minutes: 900 })');
  assert.equal(c.effects.length, 2);
  const none = setup({ month: 3, act: true, stadium: false });
  run(none, 'updateFootballLeagueClock({ minutes: 900 })');
  assert.equal(none.effects.length + none.toasts.length, 0);
  const typhoon = setup({ month: 3, act: true, stage: 'signal9' });
  run(typhoon, 'updateFootballLeagueClock({ minutes: 900 })');
  assert.deepEqual([typhoon.effects.length, ...typhoon.toasts], [0, 'footballLeague.cancelled']);
});

test('the picture changes with the match and the turn, the old one standing until the new is in', () => {
  const c = setup({ month: 3, minute: 13 * 60, act: true });
  const set = [];
  const asked = [];
  const ready = new Set(['football_stadium_10x13_a']);
  Object.assign(c, {
    getBuildingCount: () => 2, getShunTakRecordArt: (key) => ({ model: { spriteKey: key, path: key } }), getFixedBuildingModelLoadPath: (m) => m.path,
    setShunTakPieceArt: (scene, id, record, key) => { record.spriteKey = key; set.push([id, key]); },
    requestZoneModelTexture: (scene, model, callback) => asked.push([model.key, callback]),
    buildingData: {
      '5:5': { type: 'football_stadium', spriteKey: 'football_stadium_10x13_a', footprintCols: 10, footprintRows: 13 },
      '30:30': { type: 'football_stadium', spriteKey: 'football_stadium_4x4', footprintCols: 4, footprintRows: 4 },
    },
    scene: { buildingSprites: new Map([['5:5', { active: true }], ['30:30', { active: true }]]), textures: { exists: (key) => ready.has(key) } },
  });
  run(c, 'updateFootballStadium(scene)');
  assert.equal(asked.length + set.length, 0, 'the match-day picture is not fetched before a match');
  at(c, 5, 15 * 60);
  run(c, 'updateFootballStadium(scene)'); run(c, 'updateFootballStadium(scene)');
  assert.deepEqual(asked.map(([key]) => key), ['football_stadium_10x13_a_match']);
  assert.equal(set.length, 0, 'the old picture stands while it loads');
  ready.add('football_stadium_10x13_a_match'); asked[0][1](true);
  at(c, 5, 22 * 60);
  run(c, 'updateFootballStadium(scene)');
  assert.deepEqual(set, [['5:5', 'football_stadium_10x13_a_match'], ['5:5', 'football_stadium_10x13_a']]);
  assert.equal(c.buildingData['30:30'].spriteKey, 'football_stadium_4x4', 'an old 4x4 keeps its picture');
});

test('the act is registered wherever a policy has to be, and the match day survives a save', () => {
  const c = vm.createContext({});
  vm.runInContext(source('constants.js'), c);
  const policy = run(c, "CITY_POLICY_DEFS.find((p) => p.id === 'footballLeagueSystem')");
  assert.deepEqual([...policy.requiresBuildingTypes], ['football_stadium']);
  const state = source('city-state.js');
  assert.equal(state.match(/footballLeagueSystem: false,/g)?.length, 2);
  assert.match(state, /CITY_STATE_POLICY_IDS = Object\.freeze\(\[[^\]]*'footballLeagueSystem'/);
  assert.match(source('council-policy-preview.js'), /footballLeagueSystem: \{ issues:/);
  const i18n = source('i18n.js');
  for (const key of ['policy.footballLeagueSystem.title', 'policy.footballLeagueSystem.desc', 'footballLeague.kickOff', 'footballLeague.cancelled']) {
    assert.equal(i18n.split(`'${key}':`).length - 1, 3, key);
  }
  for (const file of ['UI/news/cityLeagueMatch.webp', 'UI/news/thumbs/cityLeagueMatch.webp']) assert.ok(fs.existsSync(path.join(ROOT, file)), file);
  const s = source('council-state.js');
  assert.match(s, /stadiumMatch: Number\.isFinite/);
  assert.match(s, /footballLeagueMonthIndex: Math\.floor/);
});

test('the eight pictures, their lots and ground corners agree; the 4x4 is for old saves only', () => {
  const c = vm.createContext({});
  vm.runInContext(source('constants.js'), c);
  const models = run(c, "getAllSpecialBuildingModels('football_stadium')");
  assert.deepEqual([...models].map((m) => m.spriteKey).sort(), [...['a', 'b', 'c', 'd'].flatMap((view) => [`football_stadium_10x13_${view}`, `football_stadium_10x13_${view}_match`]), 'football_stadium_4x4']);
  assert.equal(models.find((m) => m.spriteKey === 'football_stadium_4x4').legacy, true);
  // only the plain view is loaded at the start
  assert.deepEqual([...models].filter((m) => m.onDemand).length, 7);
  assert.match(source('main.js'), /if \(model\.onDemand\) return;/);
  models.filter((m) => !m.legacy).forEach((m) => {
    c.path = m.path;
    const g = run(c, 'BUILDING_GROUND_CORNERS[path]');
    const px = 2048 / 23;
    assert.ok(g.oblong, m.path);
    assert.ok(Math.abs((g.front[0] - g.left[0]) / px - m.footprintCols) < 0.01, `${m.path}: columns`);
    assert.ok(Math.abs((g.right[0] - g.front[0]) / px - m.footprintRows) < 0.01, `${m.path}: rows`);
    assert.ok(fs.existsSync(path.join(ROOT, m.path)), m.path);
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts/source-art/footballStadium/night', path.basename(m.path))), `${m.path}: night`);
  });
});

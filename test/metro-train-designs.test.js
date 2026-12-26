const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

// 地鐵車款 (Norton 2026-12-25: 可揀車款，參考現在輕鐵的選擇方式): each train its own design, bought from a
// list as the 輕鐵's; the M-Train and the 黃頭 kept as they were.
const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function loadMetro(src = null, cash = 100000) {
  const company = { cash };
  const api = new Function('company', 'src', `
    let transport = null;
    const getTransportExpansionState = () => transport;
    const spendTransportConstruction = (n) => { if (company.cash < n) return false; company.cash -= n; return true; };
    ${read('metro.js')}
    transport = { company, metro: normalizeMetroState(src) };
    return { METRO, METRO_TRAIN_DESIGNS, getMetroTrainDesign, metroTrainDesignOf, normalizeMetroState, buyMetroTrain,
      settleMetroMonth, metroCall, state: () => transport.metro, lastDesign: () => metroLastDesignId };
  `)(company, src);
  return { ...api, company };
}

const LINE = { stations: [{ id: 'a', row: 0, col: 0 }, { id: 'b', row: 0, col: 20 }], lines: [{ id: 'line-1', stationIds: ['a', 'b'] }] };

test('the first two designs are the old M-Train and 黃頭, with the figures every train had', () => {
  const { METRO, METRO_TRAIN_DESIGNS } = loadMetro();
  assert.deepEqual(METRO_TRAIN_DESIGNS.slice(0, 2).map((d) => d.id), ['m', 'k']);
  METRO_TRAIN_DESIGNS.slice(0, 2).forEach((d) => {
    assert.equal(d.price, METRO.trainPrice);
    assert.equal(d.capacity, METRO.trainCapacity);
    assert.equal(d.upkeep, METRO.trainMonthlyUpkeep);
  });
  const ids = METRO_TRAIN_DESIGNS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, 'one of each');
  assert.ok(METRO_TRAIN_DESIGNS.every((d, i) => i === 0 || d.year >= METRO_TRAIN_DESIGNS[i - 1].year), 'listed by year');
});

test('a train from before the designs takes its line\'s livery: 黃頭 for a K line, the airport train, else the M-Train', () => {
  const { state } = loadMetro({
    ...LINE,
    lines: [{ id: 'line-1', stationIds: ['a', 'b'], livery: 'k' }, { id: 'line-2', stationIds: ['a', 'b'], livery: 'ael' }, { id: 'line-3', stationIds: ['a', 'b'] }],
    trains: [{ id: 'train-1', lineId: 'line-1' }, { id: 'train-2', lineId: 'line-2' }, { id: 'train-3', lineId: 'line-3' },
      { id: 'train-4', lineId: 'line-3', design: 'rtrain' }, { id: 'train-5', lineId: 'line-3', design: 'nonsense' }],
  });
  assert.deepEqual(state().trains.map((v) => v.design), ['k', 'ael', 'm', 'rtrain', 'm']);
  assert.ok(state().lines.every((l) => !('livery' in l)), 'the line no longer keeps one');
});

test('a train is bought in the design picked, at its price; the next one is that design too', () => {
  const metro = loadMetro(LINE, 20000);
  const ael = metro.getMetroTrainDesign('ael');
  const bought = metro.buyMetroTrain('line-1', 'ael');
  assert.ok(bought.ok);
  assert.equal(bought.train.design, 'ael');
  assert.equal(bought.train.purchasePrice, ael.price);
  assert.equal(metro.company.cash, 20000 - ael.price);
  assert.equal(metro.lastDesign(), 'ael');
  assert.equal(metro.buyMetroTrain('line-1').train.design, 'ael', 'the design last bought');
  const q = metro.getMetroTrainDesign('qtrain');
  metro.company.cash = q.price - 1;
  const short = metro.buyMetroTrain('line-1', 'qtrain');
  assert.equal(short.ok, false);
  assert.equal(short.code, 'funds');
  assert.equal(short.design.id, 'qtrain', 'says what it would have cost');
  assert.equal(metro.company.cash, q.price - 1, 'nothing spent');
});

test('each design carries and costs its own: the room on board, the month\'s upkeep', () => {
  const metro = loadMetro(LINE);
  const ael = metro.getMetroTrainDesign('ael');
  const full = metro.metroCall({ aboard: 0, waiting: 5000, rodeTiles: 0, arrivingAhead: 1, share: 1, capacity: ael.capacity });
  assert.equal(full.boarding, ael.capacity, 'no more than the airport train holds');
  metro.buyMetroTrain('line-1', 'ael');
  metro.buyMetroTrain('line-1', 'rtrain');
  metro.state().trains.forEach((v) => { v.tilesThisMonth = 0; });
  metro.settleMetroMonth({ year: 1990, month: 1 });
  const line = metro.state().lines[0];
  assert.equal(line.history.at(-1).cost, ael.upkeep + metro.getMetroTrainDesign('rtrain').upkeep);
  // (a saved train's room is its design's)
  const again = metro.normalizeMetroState({ ...metro.state(), trains: metro.state().trains.map((v) => ({ ...v, aboard: 99999 })) });
  assert.deepEqual(again.trains.map((v) => v.aboard), [ael.capacity, metro.getMetroTrainDesign('rtrain').capacity]);
});

test('every design has its pictures, names and words in each language, and the old livery button is gone', () => {
  const context = vm.createContext({});
  ['metro-train-art.js', 'metro-train-art-ael.js', 'metro-train-art-hybrid.js'].forEach((f) => vm.runInContext(read(f).replace(/^const (\w+) =/m, 'var $1 ='), context));
  const { METRO_TRAIN_DESIGNS } = loadMetro();
  const views = ['fall_cabNear', 'fall_cabFar', 'fall_mid', 'rise_cabNear', 'rise_cabFar', 'rise_mid', 'horiz_cabR', 'horiz_cabL', 'horiz_mid', 'vert_cabNear', 'vert_cabFar', 'vert_mid'];
  METRO_TRAIN_DESIGNS.forEach(({ id }) => {
    const map = id === 'm' || id === 'k' ? null : id === 'ael' ? context.METRO_AEL_TRAIN_ART : context.METRO_HYBRID_TRAIN_ART[id];
    views.forEach((view) => {
      const art = map ? map[view] : context.METRO_TRAIN_ART[id === 'k' ? `k_${view}` : view];
      assert.ok(art?.key && art.path && art.lit?.path, `${id} ${view}`);
      assert.ok(fs.existsSync(path.join(ROOT, art.path)), art.path);
      // (on a power-of-two canvas, as the buildings': mipmapped - Norton: 2既次方，避免起格仔)
      const [w, h] = art.size || [];
      assert.ok(w > 0 && h > 0 && (w & (w - 1)) === 0 && (h & (h - 1)) === 0, `${id} ${view} ${art.size}`);
      const png = fs.readFileSync(path.join(ROOT, art.path));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h], `${art.path} is ${art.size}`);
    });
  });
  // every picture and its night light, the slopes' and the turned ones' too: a power of two, its size as said
  const all = [context.METRO_TRAIN_ART, context.METRO_AEL_TRAIN_ART, ...Object.values(context.METRO_HYBRID_TRAIN_ART)].flatMap(Object.values);
  all.flatMap((art) => [[art.path, art.size], [art.lit.path, art.size]]).forEach(([file, size]) => {
    const png = fs.readFileSync(path.join(ROOT, file));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.ok((w & (w - 1)) === 0 && (h & (h - 1)) === 0 && w === size[0] && h === size[1], `${file} ${w}x${h}`);
  });
  const i18n = read('i18n.js');
  METRO_TRAIN_DESIGNS.forEach(({ id }) => {
    assert.equal(i18n.split(`'metro.design.${id}':`).length - 1, 3, `${id} named in three languages`);
    assert.equal(i18n.split(`'metro.design.${id}.desc':`).length - 1, 3, `${id} described in three languages`);
  });
  const ui = read('metro-ui.js');
  assert.match(ui, /data-transport-action="metro-buy-go"/);
  assert.doesNotMatch(ui, /metro-livery/);
});

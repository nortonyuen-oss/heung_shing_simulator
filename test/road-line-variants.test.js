const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const lines = require('../road-line-variants.js');
const { getRoadPieceVariants, hasRoadPieceVariant, getRoadPiecePath } = require('../road-pieces.js');
const { ROAD_TILE_LOGICAL_FILES } = require('../road-tile-sets.js');
const { resolveRoadLineBusStopVariant, getRoadLineVariantAt, isRoadGiveWayTee, isRoadLineCrossingIndex, getRoadParkingSides } = lines;

// A town from ASCII, its keys as the game works them out: every mark but '.' is road, joined to the road beside it; 'X' is
// a wide road's tile (bandsFor). Side by side roads that run the same way ('|' beside '|') do not join.
function keysFor(rows) {
  const at = (r, c) => (r >= 0 && c >= 0 && r < rows.length && c < rows[r].length ? rows[r][c] : '.');
  const joins = (r, c, dr, dc) => {
    const a = at(r, c), b = at(r + dr, c + dc);
    if (a === '.' || b === '.') return false;
    const across = dr ? '-' : '|';
    return !(a === across || b === across);
  };
  const shapes = { nesw: 'road_cross', new: 'road_t_n', nes: 'road_t_e', esw: 'road_t_s', nsw: 'road_t_w', ns: 'road_straight_v', ew: 'road_straight_h',
    ne: 'road_corner_ne', es: 'road_corner_se', sw: 'road_corner_sw', nw: 'road_corner_nw', n: 'road_end_s', e: 'road_end_w', s: 'road_end_n', w: 'road_end_e', '': 'road_isolated' };
  return (r, c) => {
    if (at(r, c) === '.') return null;
    const arms = (joins(r, c, -1, 0) ? 'n' : '') + (joins(r, c, 0, 1) ? 'e' : '') + (joins(r, c, 1, 0) ? 's' : '') + (joins(r, c, 0, -1) ? 'w' : '');
    if (arms.length < 2 && at(r, c) === '|') return arms ? shapes[arms] : 'road_straight_v';
    return shapes[arms];
  };
}
const column = (length) => (r, c) => (c === 0 && r >= 0 && r < length ? 'road_straight_v' : null);
const pick = (roadKeyAt, r, c, extra = {}) => getRoadLineVariantAt(r, c, { roadKeyAt, ...extra });

const TURN = ['n', 'e', 's', 'w'];
const turnKey = (key, steps) => {
  if (!key) return key;
  const arms = { ...lines.ROAD_LINE_ARMS }[key];
  const turned = TURN.filter((d) => [...arms].some((a) => TURN[(TURN.indexOf(a) + steps) % 4] === d)).join('');
  return Object.keys(lines.ROAD_LINE_ARMS).find((k) => !k.startsWith('road_hill') && lines.ROAD_LINE_ARMS[k] === turned);
};

test('a bus stop is named by the corner it stands at on screen, and has the tile whatever else is there', () => {
  assert.equal(resolveRoadLineBusStopVariant('road_straight_v', ['ur']), 'busStopNE');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_v', ['ll']), 'busStopSW');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_v', ['ur', 'll']), 'busStopBoth2');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_h', ['ul']), 'busStopNW');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_h', ['lr']), 'busStopSE');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_h', ['ul', 'lr']), 'busStopBoth1');
  assert.equal(resolveRoadLineBusStopVariant('road_straight_v', null), null);
  assert.equal(resolveRoadLineBusStopVariant('road_straight_v', ['ul']), null, 'not a corner of this road');
  const keyAt = keysFor(['.#.', '###', '.#.', '.#.']);
  assert.equal(pick(keyAt, 2, 1, { busStopVisualCornersAt: () => ['ur'] }), 'busStopNE', 'before a junction too');
});

test('before lights: a stop line at the junction\'s side, and an arrow for what it allows', () => {
  const cross = keysFor(['..#..', '..#..', '#####', '..#..', '..#..']);
  assert.equal(pick(cross, 1, 2), 'stop_s_alr');
  assert.equal(pick(cross, 3, 2), 'stop_n_alr');
  assert.equal(pick(cross, 2, 1), 'stop_e_alr');
  assert.equal(pick(cross, 2, 3), 'stop_w_alr');
  assert.equal(pick(cross, 2, 2), null, 'the crossing itself is the plain yellow box');
  // a T at a through road: its stem ends in a junction, so it is a street and has lights
  const tee = keysFor(['#########', '....#....', '....#....', '#########']);
  assert.equal(pick(tee, 1, 4), 'stop_n_lr', 'left and right only');
  assert.equal(pick(tee, 0, 3), 'stop_e_ar', 'heading east, the side street is on the right');
  assert.equal(pick(tee, 0, 5), 'stop_w_al', 'heading west, on the left');
});

test('a tile between two junctions has both, in the order of the screen', () => {
  const keyAt = keysFor(['#####', '..#..', '#####']);
  assert.equal(pick(keyAt, 1, 2), 'stopBoth_lr_lr');
  const mixed = keysFor(['..#..', '#####', '..#..', '#####', '.....']);
  assert.equal(pick(mixed, 2, 2), 'stopBoth_alr_lr', 'north first: a crossing that way, a T the other');
});

test('a corner has a stop line where it meets lights', () => {
  const beside = (key) => (r, c) => ({ '1:1': key, '1:2': 'road_corner_sw' }[`${r}:${c}`] ?? null);
  assert.equal(pick(beside('road_cross'), 1, 2), 'stop_w');
  assert.equal(pick(beside('road_straight_h'), 1, 2), null, 'not beside an ordinary road');
  assert.equal(pick(beside('road_t_s'), 1, 2, { giveWayAt: () => true }), null, 'nor a junction without them');
});

test('a T whose side street leads to a dead end or off the road gives way; any other has lights', () => {
  const deadEnd = keysFor(['#######', '...#...', '...#...', '...#...']);
  assert.equal(pick(deadEnd, 0, 3), 'giveWay');
  assert.equal(pick(deadEnd, 1, 3), 'giveWay_n');
  assert.ok(!/^stop/.test(pick(deadEnd, 0, 2) || ''), 'the main road has no stop line');
  const round = keysFor(['#######', '...#...', '...##..', '....#..', '....#..']);
  assert.equal(isRoadGiveWayTee(0, 3, round), true, 'followed round its corners');
  const through = keysFor(['#######', '...#...', '...#...', '#######']);
  assert.equal(isRoadGiveWayTee(0, 3, through), false, 'it goes on to another road');
  const gate = (r, c) => (r === 0 ? (c === 3 ? 'road_t_s' : 'road_straight_h') : null);
  assert.equal(isRoadGiveWayTee(0, 3, gate), true, 'a gate off the road');
  const edge = (r, c) => (r === 0 ? (c === 3 ? 'road_t_s' : 'road_straight_h') : r < 4 && c === 3 ? 'road_straight_v' : null);
  assert.equal(isRoadGiveWayTee(0, 3, edge), false, 'a street that leaves the map goes somewhere');
  assert.equal(isRoadGiveWayTee(0, 3, deadEnd, (r, c) => (r > 0 && c === 3 ? { width: 2 } : null)), false, 'nor is a wide road a side street');
  assert.equal(isRoadGiveWayTee(1, 1, keysFor(['.#.', '###', '.#.'])), false, 'nor a crossing');
});

test('touching junctions are one yellow box, open to each other', () => {
  const keyAt = (r, c) => (r >= 1 && r <= 2 && c >= 1 && c <= 2 ? 'road_cross' : null);
  assert.equal(pick(keyAt, 1, 1), 'open_es');
  assert.equal(pick(keyAt, 2, 2), 'open_nw');
});

// A wide road down the map, `width` tiles: Hong Kong keeps left, so its western half goes north (getRoadCarriagewayBand).
const bands = (width, length) => (r, c) => (c >= 0 && c < width && r >= 0 && r < length
  ? { orientation: 'v', width, index: c, direction: c < width / 2 ? 'north' : 'south' } : null);

test('a wide road: each way its own lanes, outer or inner, and arrows before a junction only the way in', () => {
  const plain = (r, c) => (r >= 0 && r < 7 && c >= 0 && c < 4 ? 'road_straight_v' : null);
  const at = (r, c, keyAt = plain) => pick(keyAt, r, c, { carriagewayBandAt: bands(4, 7), trackAt: () => true });
  assert.deepEqual([0, 1, 2, 3].map((c) => at(3, c)), ['dual_n_o', 'dual_n_i', 'dual_s_i', 'dual_s_o']);
  const junction = (r, c) => (r === -1 && c >= 0 && c < 4 ? 'road_cross' : plain(r, c));
  assert.deepEqual([0, 1, 2, 3].map((c) => at(0, c, junction)), ['dualStop_n_o_al', 'dualStop_n_i_ar', 'dual_s_i', 'dual_s_o'], 'the kerb lane left, the inner one right');
  const two = (r, c) => (r === -1 && c >= 0 && c < 2 ? 'road_cross' : r >= 0 && r < 7 && c >= 0 && c < 2 ? 'road_straight_v' : null);
  assert.equal(pick(two, 0, 0, { carriagewayBandAt: bands(2, 7) }), 'dualStop_n_o_alr', 'one tile each way: everything');
  const odd = { orientation: 'v', width: 3, index: 1, direction: null };
  assert.equal(pick(plain, 3, 1, { carriagewayBandAt: () => odd }), 'shared');
});

test('a bus stop on a wide road is on its own side only', () => {
  const plain = (r, c) => (r >= 0 && r < 7 && c >= 0 && c < 2 ? 'road_straight_v' : null);
  const at = (c, corner) => pick(plain, 3, c, { carriagewayBandAt: bands(2, 7), busStopVisualCornersAt: () => [corner] });
  assert.equal(at(0, 'ur'), 'dualBus_n');
  assert.equal(at(1, 'll'), 'dualBus_s');
  assert.equal(at(0, 'll'), 'dual_n_o', 'the other side\'s stop is not this tile\'s');
});

test('people cross a long wide road every 8 tiles, right across it, but not over tram or light rail track', () => {
  const length = 40, keyAt = (r, c) => (r >= 0 && r < length && c >= 0 && c < 4 ? 'road_straight_v' : null);
  const at = (c, extra) => Array.from({ length }, (_, r) => r).filter((r) => /^dualCross_/.test(pick(keyAt, r, c, { carriagewayBandAt: bands(4, length), ...extra }) || ''));
  const rows = at(0);
  assert.ok(rows.length >= 4, `${rows}`);
  rows.forEach((r, i) => { if (i) assert.equal(r - rows[i - 1], lines.ROAD_LINE_CROSSING_SPACING); assert.ok(r >= 3 && r <= length - 4); });
  for (const c of [1, 2, 3]) assert.deepEqual(at(c), rows, 'every tile across');
  assert.deepEqual(at(0, { trackAt: (r, c) => c === 2 }), [], 'track anywhere across it');
});

test('a narrow road: a zebra every 4th tile, 3 clear either side, never on a wide road or near a stop', () => {
  const zebras = (length, extra = {}) => Array.from({ length }, (_, r) => r).filter((r) => pick(column(length), r, 0, extra) === 'zebraCrossingNS');
  assert.deepEqual(zebras(6), []);
  assert.deepEqual(zebras(7), [3]);
  assert.deepEqual(zebras(10), [4], 'one zebra, centred (not two back to back)');
  assert.deepEqual(zebras(11), [3, 7]);
  assert.deepEqual(zebras(14), [4, 8], 'slack split between both ends');
  const stopAt5 = { busStopVisualCornersAt: (r) => (r === 5 ? ['ur'] : null) };
  assert.deepEqual(zebras(11, stopAt5), []);
  assert.deepEqual(zebras(16, stopAt5), [10]);
  for (let length = 1; length <= 40; length++) {
    for (const spacing of [4, 8]) {
      const on = Array.from({ length }, (_, i) => i).filter((i) => isRoadLineCrossingIndex(i, length, spacing));
      assert.equal(on.length > 0, length >= 7);
      on.forEach((i, k) => { assert.ok(i >= 3 && i <= length - 4); if (k) assert.equal(i - on[k - 1], spacing); });
    }
  }
  assert.equal(pick(column(3), 1, 0, { tramStopZebraAt: (r) => r === 1 }), 'zebraCrossingNS', 'beside a tram stop');
});

test('the centre line\'s two tiles take turns, one in six mended, and a slope or dead end has no variant', () => {
  const length = 400, keyAt = (r, c) => (c === 0 && r >= 0 && r < length ? 'road_straight_v' : null);
  const noZebra = Array.from({ length }, (_, r) => pick(keyAt, r, 0)).map((v, r) => [v, r]).filter(([v]) => v !== 'zebraCrossingNS');
  noZebra.forEach(([v, r]) => assert.ok((r & 1 ? ['b', 'b2'] : [null, 'a2']).includes(v), `${r}: ${v}`));
  const mended = noZebra.filter(([v]) => /2$/.test(v || '')).length / noZebra.length;
  assert.ok(mended > 0.1 && mended < 0.24, `${mended}`);
  for (const key of ['road_hill_n', 'road_hill2_e', 'road_end_n', 'road_isolated', 'road_bridge_v', 'ground_full', null]) assert.equal(pick(() => key, 0, 0), null, `${key}`);
});

test('parking bays: quiet homes on one side of a narrow road, two tiles in three, never on track', () => {
  const homes = (density, side = 1) => (r, c) => (c === side ? density : 0);
  const sides = Array.from({ length: 9 }, (_, r) => getRoadParkingSides(r, 0, 'road_straight_v', homes(1)));
  assert.equal(sides.filter(Boolean).length, 6);
  sides.filter(Boolean).forEach((s) => assert.deepEqual(s, ['e']));
  assert.equal(getRoadParkingSides(1, 0, 'road_straight_v', homes(3)), null, 'not by tall blocks');
  assert.equal(getRoadParkingSides(1, 0, 'road_straight_v', homes(0)), null);
  assert.deepEqual(getRoadParkingSides(1, 0, 'road_straight_v', () => 1), ['w'], 'homes both sides: bays on one');
  assert.deepEqual(getRoadParkingSides(1, 1, 'road_straight_v', () => 1), ['e'], 'and on the other in the next street');
  const at = (rotation, trackAt) => pick(column(6), 2, 0, { parkingSidesAt: () => ['e'], rotation, trackAt });
  assert.equal(at(0), 'park_e');
  assert.ok(!/^park/.test(at(0, () => true) || ''));
});

test('the map turned: the same road, its pictures turned with it', () => {
  const town = keysFor(['..#...', '..#...', '######', '..#..#', '..#..#', '.....#']);
  const turnedName = (name, steps) => name?.replace(/^(stop|giveWay|open)_([nesw]+)/, (_, kind, sides) => `${kind}_${TURN.filter((d) => [...sides].some((s) => TURN[(TURN.indexOf(s) + steps) % 4] === d)).join('')}`);
  for (let rotation = 0; rotation < 4; rotation++) {
    const roadKeyAt = (r, c) => (town(r, c)?.startsWith('road_end') ? town(r, c) : turnKey(town(r, c), rotation));
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      const straight = pick(town, r, c);
      if (!straight || /^(zebra|a2|b)/.test(straight)) continue;
      assert.equal(getRoadLineVariantAt(r, c, { roadKeyAt, baseRoadKeyAt: town, rotation }), turnedName(straight, rotation), `${r}:${c} turned ${rotation}`);
    }
  }
  const wide = (r, c) => (r >= 0 && r < 7 && c >= 0 && c < 2 ? 'road_straight_v' : null);
  const names = [0, 1, 2, 3].map((rotation) => getRoadLineVariantAt(1, 0, { roadKeyAt: (r, c) => turnKey(wide(r, c), rotation), baseRoadKeyAt: wide, rotation, carriagewayBandAt: bands(2, 7) }));
  assert.deepEqual(names, ['dual_n_o', 'dual_e_o', 'dual_s_o', 'dual_w_o']);
});

// Towns at random: whatever the game can ask for has been drawn.
test('every picture the rules can name is there', () => {
  let seed = 7;
  const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1013904223 | 0; return ((seed >>> 0) % 1000) / 1000; };
  const asked = new Set();
  for (let town = 0; town < 150; town++) {
    const n = 12, on = Array.from({ length: n }, () => Array(n).fill('.')), down = new Set(), over = new Set();
    for (let k = 0; k < 4; k++) { const c = Math.floor(random() * n); down.add(c); for (let r = Math.floor(random() * 5); r < 7 + random() * 5; r++) on[r][c] = '#'; }
    for (let k = 0; k < 4; k++) { const r = Math.floor(random() * n); over.add(r); for (let c = Math.floor(random() * 5); c < 7 + random() * 5; c++) on[r][c] = '#'; }
    const keyAt = keysFor(on.map((row) => row.join('')));
    const widths = [2, 3, 4, 6], width = widths[town % 4];
    const isBand = (r, c) => keyAt(r, c) === 'road_straight_v' && town % 2 === 0;
    const bandAt = (r, c) => (isBand(r, c) ? { orientation: 'v', width, index: c % width, direction: width % 2 && c % width === (width - 1) / 2 ? null : c % width < width / 2 ? 'north' : 'south' } : null);
    const corner = ['ur', 'll', 'ul', 'lr'][town % 4];
    for (let rotation = 0; rotation < 4; rotation++) {
      const roadKeyAt = (r, c) => { const key = keyAt(r, c); return lines.ROAD_LINE_ARMS[key] ? turnKey(key, rotation) : key; };
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (!keyAt(r, c)) continue;
        const variant = getRoadLineVariantAt(r, c, { roadKeyAt, baseRoadKeyAt: keyAt, rotation, carriagewayBandAt: bandAt,
          busStopVisualCornersAt: () => (random() < 0.1 ? [corner] : null), parkingSidesAt: () => [keyAt(r, c) === 'road_straight_v' ? 'e' : 'n'] });
        if (variant) { asked.add(`${roadKeyAt(r, c)}|${variant}`); assert.ok(hasRoadPieceVariant(roadKeyAt(r, c), variant), `${roadKeyAt(r, c)} ${variant}`); }
      }
    }
  }
  assert.ok(asked.size > 90, `${asked.size} looked at`);
  const root = path.join(__dirname, '..');
  const pieces = [...Object.keys(ROAD_TILE_LOGICAL_FILES).map((key) => [key, null]), ...Object.entries(getRoadPieceVariants()).flatMap(([key, all]) => all.map((v) => [key, v]))];
  pieces.forEach(([key, variant]) => assert.ok(fs.existsSync(path.join(root, getRoadPiecePath(key, variant))), getRoadPiecePath(key, variant)));
  const drawn = fs.readdirSync(path.join(root, 'Models/roads')).filter((name) => name.endsWith('.png'));
  assert.equal(drawn.length, pieces.length, 'and nothing else is shipped');
});

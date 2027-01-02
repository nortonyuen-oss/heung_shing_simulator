// The boats at night (scripts/relight-ship-nights.js; Norton 2027-01-02: 新模型夜晚船身太暗，跟樓宇同一個邏輯修正): every hull is at the
// city's own night level, some four fifths of the day's, with her lamps over it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { listShipNights, relightShipNight } = require('../scripts/relight-ship-nights.js');

const MODELS = path.join(__dirname, '../Models');
const readRaw = (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const luma = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;

test('no boat is darker at night than the buildings', async () => {
  const nights = ['vessels', 'typhoonShelter'].flatMap((dir) => fs.readdirSync(path.join(MODELS, dir)).filter((f) => /__litb?\.png$/.test(f)).map((f) => `${dir}/${f}`));
  assert.ok(nights.length > 120, `${nights.length}`);
  const check = async (name) => {
    const night = await readRaw(path.join(MODELS, name));
    const day = await readRaw(path.join(MODELS, name.replace(/__litb?\.png$/, '.png')));
    assert.deepEqual([night.info.width, night.info.height], [day.info.width, day.info.height], name);
    const ratios = [];
    for (let i = 0; i < day.data.length; i += 4) {
      if (day.data[i + 3] < 250) continue;
      const by = luma(day.data, i);
      if (by >= 25) ratios.push(luma(night.data, i) / by);
    }
    ratios.sort((a, b) => a - b);
    const wall = ratios[Math.floor(ratios.length * 0.3)];
    assert.ok(wall > 0.72 && wall < 0.9, `${name}: her hull at ${wall.toFixed(2)} of the day`);
  };
  for (let k = 0; k < nights.length; k += 8) await Promise.all(nights.slice(k, k + 8).map(check));
});

test("the game's picture is the one made from the render kept beside it", async () => {
  const names = listShipNights();
  assert.ok(names.length >= 98);
  for (const name of ['vessels/cargoShip01-FullLoad-SE_fixed__lit.png', 'typhoonShelter/ts_fishingBoat1_a__litb.png', 'typhoonShelter/ts_redJunk_c__lit.png']) {
    assert.ok(names.includes(name), name);
    const { raw } = await relightShipNight(name);
    const now = await readRaw(path.join(MODELS, name));
    let worst = 0;
    for (let i = 0; i < raw.length; i += 1) if (raw[i | 3]) worst = Math.max(worst, Math.abs(raw[i] - now.data[i]));
    assert.ok(worst <= 2, `${name}: ${worst} off`);
  }
});

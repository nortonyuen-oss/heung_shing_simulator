#!/usr/bin/env node
// The boats' night pictures on the city's own night level (Norton 2027-01-02: 新模型夜晚船身太暗，跟樓宇同一個邏輯修正).
//
//   node scripts/relight-ship-nights.js [--only cargoShip01,ts_redJunk] [--check]
//
// A boat made from a 3D model is rendered at night by her own lamps alone: her hull a quarter to a half as bright as by day, where
// the buildings' walls, and the boats drawn by hand (sea-lighting.js), are at some four fifths. As the buildings with a painted night
// are made (painted-night.js, AS_PAINTED): the night is the day picture dimmed as every other wall is, and the render's lamps, their
// spill and their halo on the water are laid over it. The renders themselves are kept in scripts/source-art/shipNights/, under the
// names they have in Models/: a new one goes there (vehicle-models-draft/boats/game.py, jumbo/game.py, and the container ship's),
// and this makes the game's picture from it. --check: writes nothing; fails when one is out of step.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { relitNight } = require('./painted-night.js');

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'scripts/source-art/shipNights');
const MODELS = path.join(ROOT, 'Models');

const readRaw = async (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

function listShipNights(root = SOURCE) {
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((d) => fs.readdirSync(path.join(root, d.name)).filter((f) => /__litb?\.png$/.test(f)).map((f) => `${d.name}/${f}`)).sort();
}

async function relightShipNight(name) {
  const night = await readRaw(path.join(SOURCE, name));
  const day = await readRaw(path.join(MODELS, name.replace(/__litb?\.png$/, '.png')));
  const { width, height } = day.info;
  if (night.info.width !== width || night.info.height !== height) throw new Error(`${name}: ${night.info.width}x${night.info.height}, by day ${width}x${height}`);
  return { raw: relitNight(day.data, night.data, width, height), width, height };
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
  const names = listShipNights().filter((n) => !only || only.some((o) => path.basename(n).startsWith(o)));
  const stale = [];
  for (const name of names) {
    const { raw, width, height } = await relightShipNight(name);
    const out = path.join(MODELS, name);
    if (args.includes('--check')) {
      const now = await readRaw(out);
      let off = now.info.width !== width || now.info.height !== height;
      for (let i = 0; !off && i < raw.length; i += 1) if (raw[i | 3] && Math.abs(raw[i] - now.data[i]) > 2) off = true;
      if (off) stale.push(name);
    } else await sharp(raw, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(out);
  }
  if (stale.length) { console.error(`Out of step with their renders: ${stale.join(', ')}`); process.exit(1); }
  console.log(`${names.length} boats' night pictures ${args.includes('--check') ? 'in step' : 'made'}.`);
}

module.exports = { listShipNights, relightShipNight };
if (require.main === module) main().catch((error) => { console.error(error); process.exit(1); });

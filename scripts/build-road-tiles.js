// Draws every piece of road (road-pieces.js) into Models/roads/ (docs/road-tiles.md).
//
//   node scripts/build-road-tiles.js [--only <text>] [--out <dir>]
//
// Four at a time, each in a process of its own; some five minutes for the lot.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fork } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const pieces = require('../road-pieces.js');
const { ROAD_TILE_LOGICAL_FILES } = require('../road-tile-sets.js');
const arg = (flag) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : null; };
const OUT = path.resolve(arg('--out') || path.join(ROOT, pieces.ROAD_PIECE_FOLDER));

function listRoadPieces() {
  const variants = pieces.getRoadPieceVariants();
  return Object.keys(ROAD_TILE_LOGICAL_FILES).flatMap((key) => [null, ...(variants[key] || [])].map((variant) => ({ key, variant, file: path.basename(pieces.getRoadPiecePath(key, variant)) })));
}

async function draw(list) {
  const { paint } = require('./source-art/roads/paint.js');
  const { drawPiece } = require('./source-art/roads/pieces.js');
  for (const { key, variant, file } of list) {
    const seed = 1 + [...file].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7);
    fs.writeFileSync(path.join(OUT, file), await paint(drawPiece(key, variant), seed));
  }
}

async function main() {
  const only = arg('--only'), list = listRoadPieces().filter((p) => !only || only.split(',').some((t) => p.file.includes(t)));
  if (process.env.ROAD_TILE_SHARE) {
    const [k, n] = process.env.ROAD_TILE_SHARE.split('/').map(Number);
    return draw(list.filter((_, i) => i % n === k));
  }
  fs.mkdirSync(OUT, { recursive: true });
  const n = Math.min(4, os.cpus().length, list.length);
  const codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done) => {
    fork(__filename, process.argv.slice(2), { env: { ...process.env, ROAD_TILE_SHARE: `${k}/${n}` } }).on('exit', done);
  })));
  if (codes.some((code) => code !== 0)) throw new Error('a share of the pieces failed');
  console.log(`${list.length} road pieces -> ${path.relative(ROOT, OUT)}`);
}

if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });
module.exports = { listRoadPieces };

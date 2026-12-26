const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('the later building sets take the house finish as the last step of their source scripts', () => {
  // Norton 2026-12-21 (新舊建築嘅紋理精細度同老化程度有差異 - unify the design language, no remakes): a
  // re-run of a set's source script must give the finished art, not the raw render's look again
  const style = read('scripts/source-art/houseStyle/house_style.py');
  for (const [script, set] of [['scripts/source-art/gradeAOffices/fit.py', 'gradeAOffices'], ['scripts/source-art/nathanRoad/prep.py', 'nathanRoad']]) {
    const src = read(script);
    assert.match(src, /import house_style/, script);
    assert.match(src, new RegExp(`house_style\\.finish\\([\\s\\S]*?house_style\\.STYLES\\['${set}'\\]\\)`), script);
    assert.match(style, new RegExp(`'${set}': \\{'tone'`), `${set} has its strengths`);
  }
  // the 彌敦道 night paintings keep their own look: the bake takes only their lights
  assert.match(read('scripts/source-art/nathanRoad/prep.py'), /if dst == out_day:\s*canvas = house_style\.finish/);
  // a re-run gives the same pixels: the noise is seeded by the picture's name
  assert.match(style, /np\.random\.default_rng\(zlib\.crc32\(name\.encode\(\)\)\)/);
});

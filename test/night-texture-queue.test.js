const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Night art is asked for building by building; the loader takes it in batches, never more than six at once.
test('night pictures asked for together are loaded in batches', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'day-night-lighting.js'), 'utf8');
  const code = source.slice(source.indexOf('const NIGHT_TEXTURE_BATCH'), source.indexOf('// The night art a saved city will wear'));
  const slugs = Array.from({ length: 14 }, (_, i) => `tower${i}`);
  const context = vm.createContext({
    BUILDING_NIGHT_TEXTURE_PREFIX: 'bl_night__', pendingNightTextureLoads: new Set(),
    buildBuildingNightTextureIndex: () => new Map(slugs.map((s) => [s, `${s}.png`])), resolveModelAssetPath: (p) => p,
  });
  vm.runInContext(code, context);
  const loaded = new Set();
  let busy = false; let listeners = []; let asked = [];
  const runs = [];
  const load = {
    isLoading: () => busy, image: (key) => asked.push(key), once: (_, fn) => listeners.push(fn), start: () => { busy = true; },
  };
  const finish = () => {          // as Phaser: the loader is idle again when it says complete
    runs.push(asked.length); asked.forEach((k) => loaded.add(k)); asked = []; busy = false;
    const now = listeners; listeners = []; now.forEach((fn) => fn());
  };
  const scene = { load, textures: { exists: (k) => loaded.has(k) } };
  busy = true;                    // something else is loading when the night falls
  slugs.forEach((slug) => context.requestBuildingNightTexture(scene, slug));
  slugs.forEach((slug) => context.requestBuildingNightTexture(scene, slug));   // asked for again before it came
  for (let i = 0; i < 10 && busy; i++) finish();
  assert.deepEqual(runs, [0, 6, 6, 2]);
  assert.equal(loaded.size, 14);
  assert.equal(context.pendingNightTextureLoads.size, 0);
  context.requestBuildingNightTexture(scene, 'tower3');
  assert.equal(busy, false, 'a loaded picture is not asked for again');
});

// 2026-12-07, players on the web version (a mouse, and a big tablet in the desktop layout): 起唔到分區.
// The density menu opened when the pointer only passed over 住宅區／商業區／工業區 and closed 220 ms after
// it left; picking 低密度 in it set the density but left the last tool in hand, so clicks on the map laid
// power line, and on an iPad the menu flashed open and shut (撳住宅區佢自己會彈回去). Now it opens on a
// click and closes on a click (Norton: 滑鼠都用按開按收), and picking anything in it takes its zone tool
// up, as the other pickers beside the tool menu do.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function fakeButton(dataset) {
  const classes = new Set();
  const listeners = {};
  return {
    dataset,
    disabled: false,
    listeners,
    fire: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn(event)),
    classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    closest(sel) {
      const attr = /^\[data-([a-z-]+)\]$/.exec(sel)?.[1];
      const key = attr && attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return key && key in dataset ? this : null;
    },
  };
}

function load() {
  const source = fs.readFileSync(path.join(ROOT, 'tool-menu.js'), 'utf8');
  const slice = (name) => {
    const start = source.indexOf(`function ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    return source.slice(start, source.indexOf('\nfunction ', start + 1));
  };
  let onClick = null;
  const densityMenu = {
    dataset: {},
    addEventListener: (type, fn) => { if (type === 'click') onClick = fn; },
  };
  const toolButtons = ['power-line', 'zone-res', 'zone-com', 'zone-ind'].map((tool) => fakeButton({ tool }));
  const menu = {
    querySelector: (sel) => toolButtons.find((b) => sel === `[data-tool="${b.dataset.tool}"]`) || null,
    querySelectorAll: (sel) => (sel === '[data-tool]' ? toolButtons : []),
  };
  const context = vm.createContext({
    document: { getElementById: (id) => (id === 'zone-density-menu' ? densityMenu : null) },
    window: { addEventListener() {} },
    selectedTool: 'power-line',
    selectedZoneDensity: { res: 1, com: 1, ind: 1 },
    selectedHousingType: 'private',
    selectedIndustrialType: 'general',
    isTerrainCreatorMode: false,
    categoryState: [],
    opened: 0,
    closesScheduled: 0,
    closeZoneDensityMenu() {},
    updateZoneDensityBadges() {},
    cancelZoneDensityClose() {},
    scheduleZoneDensityClose() { context.closesScheduled += 1; },
    openZoneDensityMenu() { context.opened += 1; },
    showHousingEstateTipOnce() {},
    updateToolCategoryState(_menu, tool) { context.categoryState.push(tool); },
  });
  vm.runInContext(`${slice('setupZoneDensityTools')}\nthis.setupZoneDensityTools = setupZoneDensityTools;`, context);
  context.setupZoneDensityTools(menu);
  const pickFromMenu = (zone, dataset) => {
    densityMenu.dataset.currentZone = zone;
    onClick({ target: fakeButton(dataset) });
  };
  const tool = () => vm.runInContext('selectedTool', context);
  return { context, pickFromMenu, tool, toolButtons, densityMenu };
}

test('picking a density in the menu takes that zone tool up, not just the density', () => {
  const { context, pickFromMenu, tool, toolButtons } = load();
  assert.equal(tool(), 'power-line');
  pickFromMenu('res', { density: '1' });
  assert.equal(tool(), 'zone-res');
  assert.equal(vm.runInContext('selectedZoneDensity.res', context), 1);
  assert.deepEqual(toolButtons.filter((b) => b.classList.contains('is-active')).map((b) => b.dataset.tool), ['zone-res']);
  assert.deepEqual(context.categoryState, ['zone-res']);
  pickFromMenu('com', { density: '3' });
  assert.equal(tool(), 'zone-com');
  assert.equal(vm.runInContext('selectedZoneDensity.com', context), 3);
});

test('picking a housing type takes the residential tool up; an industry type, the industrial one', () => {
  const { pickFromMenu, tool, context } = load();
  pickFromMenu('res', { housing: 'public' });
  assert.equal(tool(), 'zone-res');
  assert.equal(vm.runInContext('selectedHousingType', context), 'public');
  pickFromMenu('ind', { industry: 'science' });
  assert.equal(tool(), 'zone-ind');
  assert.equal(vm.runInContext('selectedIndustrialType', context), 'science');
});

test('the terrain creator keeps its own tool', () => {
  const { pickFromMenu, tool, context } = load();
  vm.runInContext('isTerrainCreatorMode = true', context);
  pickFromMenu('res', { density: '2' });
  assert.equal(tool(), 'power-line');
});

test('passing over 住宅區 opens nothing and leaving it closes nothing, by mouse or by finger', () => {
  const { context, toolButtons } = load();
  const row = toolButtons.find((b) => b.dataset.tool === 'zone-res');
  for (const pointerType of ['mouse', 'touch', 'pen']) {
    row.fire('pointerenter', { pointerType });
    row.fire('pointerleave', { pointerType });
  }
  assert.equal(context.opened, 0, 'opened by a click on the row, never by hover');
  assert.equal(context.closesScheduled, 0, 'closed by a click, never by leaving');
});

test('the tool menu has no hover-to-open or hover-to-close left', () => {
  const source = fs.readFileSync(path.join(ROOT, 'tool-menu.js'), 'utf8');
  assert.doesNotMatch(source, /addEventListener\('pointerenter'/);
  assert.doesNotMatch(source, /schedule(ZoneDensity|ParkPicker)Close/);
  // the rows' clicks toggle their menus
  assert.match(source, /toggleZoneDensityMenu\(button\.dataset\.tool, button\)/);
  assert.match(source, /toggleParkPicker\(button\)/);
  // and they close on a click anywhere outside, caught on the way down (the top bar stops clicks going up)
  assert.match(source, /closeZoneDensityMenu\(\);\n[^\n]*closeParkPicker\(\);\n  \}, true\);/);
});

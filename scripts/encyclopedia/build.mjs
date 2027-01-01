#!/usr/bin/env node
// 素材大典 (docs/encyclopedia.html): every bus, tram, train and other vehicle in the game with a 3D model, each turnable on the
// official site.
//
//   npm ci --prefix scripts/encyclopedia            (once: three.js and glTF Transform, kept out of the game's packages)
//   node scripts/encyclopedia/build.mjs [--ref <git ref>] [--force]
//
// Reads, from the working tree or from --ref (a branch the models are still being made on):
//   - transport-expansion.js  TRANSPORT_VEHICLE_CLASSES: each bus design's figures and liveries (skins); metro.js, tram-lines.js,
//                             light-rail-lines.js: the trains' and the trams'
//   - i18n.js                 the names and blurbs, as the game's buying lists give them (catalog.mjs for what the game does not
//                             name); 台灣中文 through zh-tw.js toTaiwanChinese, as the game does
//   - traffic-visuals.js      each bus skin's sprite baseName; Models/traffic/bus/<baseName>SW.png is its card picture
//   - bus-models-draft/, vehicle-models-draft/   the true-scale .glb of each (MODELS below, catalog.mjs), compressed for the web
//                             (meshopt + WebP: about a fifth of the size). One whose source has not changed since the last build
//                             is kept as it is (--force: made again)
// Writes docs/assets/vehicles/ (<name>.glb, <name>.webp), docs/encyclopedia-data.js, and
// docs/vendor/three-<version>-bus-viewer.js (three.js with the loader and controls the page uses).
// A bus design missing from GROUPS below still shows, under 其他; a livery with no model shows its picture only.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, getBounds, instance, join, meshopt, prune, resample, simplify, sparse, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { BOATS, LIGHT_RAIL_MODELS, METRO_MODELS, OTHERS, TRAMS, lightRailModel, lightRailPicture, metroPicture } from './catalog.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DOCS = path.join(ROOT, 'docs');
const OUT = path.join(DOCS, 'assets', 'vehicles');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const REF = flag('--ref');
const FORCE = args.includes('--force');

// the bus companies, in the page's order, and their designs oldest first
const GROUPS = [
  ['kmb', ['kmb_classic_double_decker', 'kmb_dms_double_decker', 'kmb_cream_red_double_decker', 'kmb_trident_double_decker', 'kmb_gold_e500_double_decker', 'standard_double_decker']],
  ['cmb', ['cmb_guy_arab_double_decker', 'cmb_classic_double_decker', 'cmb_dms_double_decker', 'cmb_aircon_cream', 'cmb_aircon_white', 'cmb_aircon_970']],
  ['ctb', ['ctb_olympian_double_decker', 'express_single_deck', 'ctb_e500_double_decker', 'ctb_cityflyer_double_decker']],
  ['nwfb', ['triaxle_double_decker', 'nwfb_trident_double_decker', 'nwfb_modern_double_decker']],
  ['nlb', ['nlb_classic_double_decker', 'nlb_e500_double_decker']],
  ['lwb', ['lwb_trident_double_decker', 'airport_express']],
];
// each livery's true-scale model in bus-models-draft (see its INVENTORY.md)
const MODELS = {
  bus_kmb_classic: 'leyland-victory2/out/kmb/victory_kmb.glb',
  bus_cmb_classic_a: 'leyland-victory2/out/cmb/victory_cmb.glb',
  bus_cmb_classic_b: 'leyland-victory2/out/cmb_lv18/victory_cmb_lv18.glb',
  bus_nlb_classic: 'leyland-victory2/out/nlb/victory_nlb.glb',
  bus_cmb_dms: 'dms-fleetline/out/dms_cmb.glb',
  bus_kmb_dms: 'dms-fleetline/out/kmb/dms_kmb.glb',
  bus_cmb_guy_arab: 'guy-arab-lx/out/lx_cmb.glb',
  bus_cmb_dennis_condor: 'dennis-condor-da/out/condor-cmb/condor_cmb.glb',
  bus_cmb_dennis_condor_white: 'dennis-condor-da/out/condor-white/condor_white.glb',
  bus_cmb_dennis_condor_970: 'dennis-condor-da/out/condor-w970/condor_w970.glb',
  bus_nwfb_dennis_condor: 'dennis-condor-da/out/condor-nwfb/condor_nwfb.glb',
  bus_ctb_dragon: 'dennis-dragon-ctb/out/ctb/ctbdragon_ctb.glb',
  bus_kmb_dragon: 'dennis-dragon-kmb/out/kmb/dragon_kmb.glb',
  bus_citybus: 'dennis-trident-alx500-hd/out/ctb/alx_ctb.glb',
  bus_kmb_trident: 'dennis-trident-alx500-hd/out/kmb/alx_kmb.glb',
  bus_lwb_trident: 'dennis-trident-alx500-hd/out/lwb/alx_lwb.glb',
  bus_nwfb_trident: 'dennis-trident-alx500-hd/out/nwfb/alx_nwfb.glb',
  bus_kmb: 'enviro500-mmc-hd/out/kmbred/e500_kmbred.glb',
  bus_kmb_gold_e500: 'enviro500-mmc-hd/out/kmbgold/e500_kmbgold.glb',
  bus_nwfb_modern: 'enviro500-mmc-hd/out/nwfb/e500_nwfb.glb',
  bus_ctb_e500: 'enviro500-mmc-hd/out/ctb/e500_ctb.glb',
  bus_ctb_cityflyer: 'enviro500-mmc-hd/out/cityflyer/e500_cityflyer.glb',
  bus_nlb_e500: 'enviro500-mmc-hd/out/nlb/e500_nlb.glb',
  bus_lwb_e500: 'enviro500-mmc-hd/out/lwb/e500_lwb.glb',
};
// a design drawn in two liveries: each one's fleet number, for the livery buttons
const LIVERY_NAMES = { bus_cmb_classic_a: 'LV127', bus_cmb_classic_b: 'LV18' };

function read(file, encoding = 'utf8') {
  if (!REF) return fs.readFileSync(path.join(ROOT, file), encoding);
  try {
    const bytes = execFileSync('git', ['show', `${REF}:${file}`], { cwd: ROOT, maxBuffer: 1 << 28 });
    return encoding ? bytes.toString(encoding) : bytes;
  } catch {
    throw Object.assign(new Error(`${file} is not in ${REF}`), { code: 'ENOENT' });
  }
}
const exists = (file) => { try { read(file, null); return true; } catch { return false; } };

// the figures: TRANSPORT_VEHICLE_CLASSES as the game declares it
function vehicleClasses() {
  const source = read('transport-expansion.js');
  const start = source.indexOf('const TRANSPORT_BASE_SPEED_KMH');
  const end = source.indexOf('\n});', source.indexOf('const TRANSPORT_VEHICLE_CLASSES')) + 4;
  const context = {};
  vm.runInNewContext(`${source.slice(start, end)}\nthis.classes = TRANSPORT_VEHICLE_CLASSES; this.kmh = TRANSPORT_BASE_SPEED_KMH;`, context);
  return context;
}

// the rails' figures: Object.freeze({...}) or ([...]) declarations, as the game has them
function declared(file, ...names) {
  const source = read(file);
  const context = {};
  const parts = names.map((name) => {
    const start = source.indexOf(`const ${name} = Object.freeze(`);
    return source.slice(start, source.slice(start).search(/\n[\]}]\);/) + start + 4);
  });
  vm.runInNewContext(`${parts.join('\n')}\nObject.assign(this, { ${names.join(', ')} });`, context);
  return context;
}

const declaredFerry = () => createRequire(import.meta.url)(path.join(ROOT, 'ferry.js'));

let toTaiwan = null;
function taiwanese(text) {
  if (!toTaiwan) {
    toTaiwan = {};
    vm.createContext(toTaiwan);
    vm.runInContext(`${read('zh-tw.js')}\n;${read('zh-tw-text.js')}\n;this.convert = toTaiwanChinese;`, toTaiwan);
  }
  return toTaiwan.convert(text);
}
const inAll = (text) => (text ? { ...text, zhTW: text.zhTW || taiwanese(text.zhHant) } : {});

// the names: i18n.js's keys under a prefix, in its en, zhHant and ja dictionaries
function gameText(prefix) {
  const source = read('i18n.js');
  const block = (name, next) => source.slice(source.indexOf(`\n  ${name}: {`), source.indexOf(next, source.indexOf(`\n  ${name}: {`) + 10));
  const blocks = { en: block('en', '\n  zhHant: {'), zhHant: block('zhHant', '\n  ja: {'), ja: block('ja', '\nconst ') };
  const text = {};
  for (const [lang, body] of Object.entries(blocks)) {
    for (const [, key, literal] of body.matchAll(new RegExp(`'${prefix.replace(/\./g, '\\.')}([\\w.]+)':\\s*('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")`, 'g'))) {
      text[key] ??= {};
      text[key][lang] = vm.runInNewContext(literal);
    }
  }
  for (const entry of Object.values(text)) if (entry.zhHant) entry.zhTW = taiwanese(entry.zhHant);
  return text;
}

// each skin's sprite name, from its createTrafficModel entry
function spriteNames() {
  const names = {};
  for (const [, id, base] of read('traffic-visuals.js').matchAll(/id:\s*'(bus_\w+)',\s*category:\s*'bus',\s*folder:\s*'bus',\s*baseName:\s*'(\w+)'/g)) names[id] = base;
  return names;
}

const quiet = new Logger(Logger.Verbosity.WARN);
const io = new NodeIO().setLogger(quiet).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// the last build's models by file: { source, size, front, ... }
const before = new Map();
if (fs.existsSync(path.join(DOCS, 'encyclopedia-data.js'))) {
  const context = {};
  vm.runInNewContext(`${fs.readFileSync(path.join(DOCS, 'encyclopedia-data.js'), 'utf8')}\nthis.all = typeof SITE_VEHICLES === 'undefined' ? [] : SITE_VEHICLES;`, context);
  context.all.flatMap((v) => v.liveries).forEach((l) => l.model && before.set(l.model, l));
}

// the model for the web, and what the page needs to know of it: its size in metres, and which way its front faces
// (`boat`: { size, lamps, front } of catalog.mjs BOATS - her own length and beam, not her gear's; what glows at night)
async function buildModel(source, target, boat = null) {
  const bytes = read(source, null);
  const made = crypto.createHash('sha1').update(bytes).update(boat ? JSON.stringify(boat) : '').digest('hex').slice(0, 12);
  const last = before.get(`assets/vehicles/${path.basename(target)}`);
  if (!FORCE && last?.source === made && fs.existsSync(target) && fs.statSync(target).size === last.bytes) {
    return { size: last.size, ...(last.span ? { span: last.span } : {}), front: last.front, centre: last.centre, bytes: last.bytes, source: made };
  }
  const document = (await io.readBinary(new Uint8Array(bytes))).setLogger(quiet);
  const scene = document.getRoot().getDefaultScene() || document.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  const size = max.map((v, i) => v - min[i]);
  const lengthAxis = size[0] >= size[2] ? 0 : 2;
  // the front: where the front number plate (else the destination blind) sits along the bus
  let front = 1;                              // (vehicle-models-draft's all face +X)
  for (const pattern of [/plate front/i, /blind destination|destination/i]) {
    const node = scene.listChildren().flatMap(function all(n) { return [n, ...n.listChildren().flatMap(all)]; })
      .find((n) => n.getMesh()?.listPrimitives().some((p) => pattern.test(p.getMaterial()?.getName() || '')));
    if (!node) continue;
    const prims = node.getMesh().listPrimitives().filter((p) => pattern.test(p.getMaterial()?.getName() || ''));
    const values = prims.flatMap((p) => { const a = p.getAttribute('POSITION'); const m = node.getWorldMatrix(); const out = [];
      for (let i = 0; i < a.getCount(); i++) { const v = a.getElement(i, []); out.push(m[lengthAxis] * v[0] + m[4 + lengthAxis] * v[1] + m[8 + lengthAxis] * v[2] + m[12 + lengthAxis]); }
      return out; });
    if (values.length) { const mid = (min[lengthAxis] + max[lengthAxis]) / 2; front = values.reduce((s, v) => s + v, 0) / values.length > mid ? 1 : -1; break; }
  }
  // a lamp glows by its material: the viewer turns `night` up after dark (encyclopedia.js)
  if (boat) document.getRoot().listMaterials().forEach((m) => {
    const lamp = boat.lamps[m.getName()];
    if (lamp) m.setEmissiveFactor(lamp[0]).setExtras({ night: lamp[1] });
  });
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  await document.transform(
    dedup(), instance({ min: 5 }), flatten(), join(), weld(), ...(boat?.lighten ? [simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: boat.lighten })] : []), resample(), prune(), sparse({ ratio: 0.2 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024] }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  fs.writeFileSync(target, await io.writeBinary(document));
  const round = (v) => Math.round(v * 100) / 100;
  // a boat floats at y = 0: her height is above the water; `span` is all of her, sails and gear, for the camera
  if (boat) return {
    size: { length: boat.size[0], width: boat.size[1], height: round(max[1]) },
    span: { length: round(size[lengthAxis]), width: round(size[2 - lengthAxis]), height: round(max[1]) },
    front: boat.front || [1, 0],
    centre: [round((min[0] + max[0]) / 2), round(min[1]), round((min[2] + max[2]) / 2)],
    bytes: fs.statSync(target).size,
    source: made,
  };
  return {
    size: { length: round(size[lengthAxis]), width: round(size[2 - lengthAxis]), height: round(size[1]) },
    front: lengthAxis === 0 ? [front, 0] : [0, front],
    centre: [round((min[0] + max[0]) / 2), round(min[1]), round((min[2] + max[2]) / 2)],
    bytes: fs.statSync(target).size,
    source: made,
  };
}

async function buildViewer() {
  const three = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules', 'three', 'package.json'), 'utf8')).version;
  const esbuild = createRequire(path.join(ROOT, 'package.json'))('esbuild');
  const file = `three-${three}-bus-viewer.js`;
  const vendor = path.join(DOCS, 'vendor');
  fs.mkdirSync(vendor, { recursive: true });
  for (const old of fs.readdirSync(vendor)) if (/^three-.*-bus-viewer\.js$/.test(old) && old !== file) fs.rmSync(path.join(vendor, old));
  await esbuild.build({
    entryPoints: [path.join(HERE, 'viewer-three.mjs')], bundle: true, format: 'esm', minify: true, target: 'es2020',
    outfile: path.join(vendor, file), legalComments: 'eof', logLevel: 'warning',
    banner: { js: [
      `// three.js ${three} with GLTFLoader, RoomEnvironment and the meshopt decoder, bundled by scripts/encyclopedia/build.mjs`,
      '// for docs/encyclopedia.js - do not edit. MIT licence: three.js, Copyright © 2010-2026 three.js authors',
      '// (https://threejs.org); meshoptimizer, Copyright (c) 2016-2026 Arseny Kapoulkine. Both: docs/THIRD_PARTY_NOTICES.txt.',
    ].join('\n') },
  });
  return { file: `vendor/${file}`, version: three };
}

async function main() {
  const { classes, kmh } = vehicleClasses();
  const text = gameText('transport.vehicleClass.');
  const sprites = spriteNames();
  fs.mkdirSync(OUT, { recursive: true });
  const wanted = new Set();
  // a livery's picture and model, made under `base`
  const filed = async (livery, base, sprite, model, boat) => {
    if (sprite && exists(sprite)) {
      await sharp(read(sprite, null)).trim({ threshold: 0 }).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, `${base}.webp`));
      livery.picture = `assets/vehicles/${base}.webp`;
      wanted.add(`${base}.webp`);
    }
    if (model && exists(model)) {
      Object.assign(livery, { model: `assets/vehicles/${base}.glb` }, await buildModel(model, path.join(OUT, `${base}.glb`), boat));
      wanted.add(`${base}.glb`);
      console.log(`${base}: ${(livery.bytes / 1024).toFixed(0)} KB, ${livery.size.length} x ${livery.size.width} x ${livery.size.height} m`);
    } else console.log(`${base}: picture only`);
    return livery;
  };
  const listed = new Set(GROUPS.flatMap(([, ids]) => ids));
  const unlisted = Object.keys(classes).filter((id) => !listed.has(id));
  if (unlisted.length) console.warn(`not in GROUPS, shown under 其他: ${unlisted.join(', ')}`);
  const groups = [...GROUPS, ['other', unlisted]].filter(([, ids]) => ids.length);
  const buses = [];
  for (const [operator, ids] of groups) {
    for (const id of ids) {
      const vc = classes[id];
      if (!vc) { console.warn(`${id}: not a design in transport-expansion.js, skipped`); continue; }
      const skins = Array.isArray(vc.skins) && vc.skins.length ? [...vc.skins] : [vc.skin];
      const liveries = [];
      for (const skin of skins) {
        const base = sprites[skin];
        if (!base) { console.warn(`${id}: skin ${skin} has no traffic model, skipped`); continue; }
        const livery = { skin, name: LIVERY_NAMES[skin] || null };
        liveries.push(await filed(livery, base, `Models/traffic/bus/${base}SW.png`, MODELS[skin] && `bus-models-draft/${MODELS[skin]}`));
      }
      if (!liveries.length) continue;
      const name = text[id] || {};
      const desc = text[`${id}.desc`] || {};
      buses.push({
        id, category: 'bus', group: operator, name, desc, liveries,
        capacity: vc.capacity, topSpeed: Math.round(kmh * (Number(vc.speedFactor) || 1)), price: vc.purchasePrice,
        lengthMetres: vc.lengthMetres, decks: vc.decks, axles: vc.axles,
      });
    }
  }
  // the trams, the metro's trains, the light rail's cars, the rest of the traffic
  const { TRAM_SERVICE } = declared('tram-lines.js', 'TRAM_SERVICE');
  for (const tram of TRAMS) {
    buses.push({ id: tram.id, category: 'tram', group: 'tram', name: inAll(tram.name), desc: inAll(tram.desc),
      liveries: [await filed({}, tram.id, tram.picture, tram.model)], capacity: TRAM_SERVICE.tramCapacity, price: TRAM_SERVICE.tramPrice });
  }
  const metroText = gameText('metro.design.');
  for (const d of declared('metro.js', 'METRO', 'METRO_TRAIN_DESIGNS').METRO_TRAIN_DESIGNS) {
    const liveries = [];
    for (const [i, part] of ['cab', 'mid'].entries()) liveries.push(await filed({ part }, `metro_${d.id}_${part}`, metroPicture(d.id, part), METRO_MODELS[d.id]?.[i]));
    buses.push({ id: `metro_${d.id}`, category: 'metro', group: 'metro', name: metroText[d.id], desc: metroText[`${d.id}.desc`], liveries, capacity: d.capacity, price: d.price, year: d.year });
  }
  const lightRailText = gameText('lightRail.design.');
  for (const d of declared('light-rail-lines.js', 'LIGHT_RAIL_DESIGNS').LIGHT_RAIL_DESIGNS) {
    const liveries = [];
    for (const part of ['left', 'right']) liveries.push(await filed({ part }, `lrt_${d.id}_${part}`, lightRailPicture(d.id, part), LIGHT_RAIL_MODELS[d.id] && lightRailModel(d.id, part)));
    buses.push({ id: `lrt_${d.id}`, category: 'lightrail', group: 'lightrail', name: lightRailText[d.id], desc: lightRailText[`${d.id}.desc`], liveries, capacity: d.capacity, price: d.price, year: d.year });
  }
  for (const v of OTHERS) {
    buses.push({ id: v.id, category: 'other', group: v.group, name: inAll(v.name), desc: inAll(v.desc), make: v.make, liveries: [await filed({}, v.id, v.picture, v.model)] });
  }
  const { FERRY, FERRY_JETFOIL } = declaredFerry();
  for (const b of BOATS) {
    const liveries = [];
    for (const l of b.liveries) liveries.push(await filed({ name: l.name }, l.base, l.picture, l.model, { size: b.size, lamps: b.lamps, front: b.front, lighten: b.lighten }));
    buses.push({ id: b.id, category: 'boat', group: b.group, name: inAll(b.name), desc: inAll(b.desc), liveries, ...(b.ferry ? { capacity: FERRY.capacity, price: FERRY.vesselPrice } : b.jetfoil ? { capacity: FERRY_JETFOIL.capacity, price: FERRY_JETFOIL.vesselPrice } : {}) });
  }
  for (const old of fs.readdirSync(OUT)) if (!wanted.has(old)) fs.rmSync(path.join(OUT, old));
  const viewer = await buildViewer();
  const header = '// Generated by scripts/encyclopedia/build.mjs from the game\'s vehicles and their models - do not edit.\n';
  fs.writeFileSync(path.join(DOCS, 'encyclopedia-data.js'),
    `${header}const SITE_MODEL_VIEWER = ${JSON.stringify(viewer)};\nconst SITE_VEHICLES = ${JSON.stringify(buses, null, 1)};\n`);
  const total = buses.flatMap((b) => b.liveries).reduce((sum, l) => sum + (l.bytes || 0), 0);
  console.log(`${buses.length} designs, ${buses.flatMap((b) => b.liveries).filter((l) => l.model).length} models (${(total / 1048576).toFixed(1)} MB), viewer ${viewer.file}`);
}

main().catch((error) => { console.error(error); process.exit(1); });

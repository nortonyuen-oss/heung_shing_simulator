const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The browser version streams its long recordings (Norton 2026-11-29: 夜晚，架空鐵路，節日，交通，8x
// 速度同時出現，就會跳出閃退 - a phone held 300 MB of decoded sound): an <audio> element through the
// Web Audio graph, paused while not heard; decoded effects let go once idle.
function setup({ platform = 'web' } = {}) {
  const listeners = {};
  const document = {
    hidden: false,
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
  };
  const elements = [];
  class FakeAudio {
    constructor() {
      this.paused = true; this.loop = false; this.volume = 1; this.currentTime = 0; this.src = '';
      this.plays = 0; this.loads = 0; this.refuse = false; this.handlers = {};
      elements.push(this);
    }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    addEventListener(type, fn) { (this.handlers[type] ??= []).push(fn); }
    removeEventListener(type, fn) { this.handlers[type] = (this.handlers[type] || []).filter((f) => f !== fn); }
    fire(type) { (this.handlers[type] || []).forEach((fn) => fn()); }
    play() {
      this.plays += 1;
      if (this.refuse) return Promise.reject(new Error('NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    load() { this.loads += 1; }
  }
  const gains = [];
  const destination = { name: 'masterMute' };
  const audioContext = {
    destination: { name: 'speakers' },
    createMediaElementSource(element) { return { element, connect(node) { this.to = node; } }; },
    createGain() { const g = { gain: { value: 1 }, connect(node) { this.to = node; } }; gains.push(g); return g; },
  };
  const cache = new Map();
  const decoded = [];
  const scene = {
    sound: {
      context: audioContext,
      destination,
      locked: false,
      getAll: (key) => decoded.filter((s) => s.key === key && !s.pendingRemove),
      add(key, config) { const s = { key, config, decoded: true, pendingRemove: false }; decoded.push(s); return s; },
    },
    cache: { audio: { exists: (key) => cache.has(key), remove: (key) => cache.delete(key), get: (key) => cache.get(key) } },
    load: { audio() { throw new Error('a streamed sound is not loaded'); }, isLoading: () => false },
  };
  const context = vm.createContext({
    globalThis: undefined,
    HEUNG_SHING_CONFIG: { platform },
    Audio: FakeAudio,
    document,
    localStorage: { getItem: () => null, setItem() {} },
    setTimeout: (fn) => fn(),
    MUSIC_TRACKS: [{ key: 'music_1', file: 'Music/one.mp3', title: 'one' }, { key: 'music_2', file: 'Music/two.mp3', title: 'two' }],
    resolveBundledAssetPath: (file) => `assets/${file.replace(/\W/g, '')}`,
    Date,
  });
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'audio.js'), 'utf8'), context, { filename: 'audio.js' });
  const run = (code) => vm.runInContext(code, context);
  context.scene = scene;
  return { context, run, scene, elements, gains, destination, cache, decoded, document, listeners };
}

test('the browser version streams the songs, the street and storm beds and the festival tracks; the rest stay decoded', () => {
  const { run } = setup();
  for (const key of ['music_1', 'amb_urban', 'amb_typhoon', 'db_music', 'db_opening', 'db_cheers', 'db_paddles', 'lny_lion_drums', 'event_ice_cream_truck']) {
    assert.equal(run(`isStreamedGameAudio(${JSON.stringify(key)})`), true, key);
  }
  for (const key of ['amb_rain', 'amb_residential', 'sfx_thunder', 'aircraft_landing', 'vessel_horn']) {
    assert.equal(run(`isStreamedGameAudio(${JSON.stringify(key)})`), false, key);
  }
  // nothing to load before it plays
  assert.equal(run("ensureGameEventAudio(scene, 'db_music')"), true);
  assert.equal(run("isGameAudioReady(scene, 'amb_urban')"), true);
  assert.equal(run("isGameAudioReady(scene, 'amb_rain')"), false);
  // the desktop app decodes everything, as before
  const desktop = setup({ platform: 'electron' });
  assert.equal(desktop.run("isStreamedGameAudio('music_1')"), false);
  assert.equal(desktop.run("addGameSound(scene, 'music_1', { loop: true }).decoded"), true);
});

test('a streamed sound plays through the Web Audio graph and its element plays only while heard', async () => {
  const { run, elements, gains, destination } = setup();
  run("globalThis.bed = addGameSound(scene, 'amb_urban', { loop: true, volume: 0 }); bed.play();");
  const bed = run('bed');
  assert.equal(bed.streamed, true);
  assert.equal(elements.length, 8, 'the pool is made up front, for the first tap to let each play');
  const element = bed.slot.element;
  assert.equal(element.src, 'assets/Soundsurbanm4a');
  assert.equal(element.loop, true);
  assert.equal(bed.slot.gain.to, destination, "through Phaser's master mute and volume");
  assert.equal(element.paused, true, 'silent: not decoding');
  assert.equal(bed.isPlaying, true);
  run('bed.setVolume(0.4)');
  assert.equal(element.paused, false);
  assert.equal(gains.find((g) => g === bed.slot.gain).gain.value, 0.4, 'volume by the gain (iOS: an element is always at 1)');
  run('bed.setVolume(0.0001)');
  assert.equal(element.paused, true);
  run('bed.setVolume(0.5); bed.pause()');
  assert.equal(element.paused, true);
  assert.equal(bed.isPaused, true);
  run('bed.resume()');
  assert.equal(element.paused, false);
});

test('a song ends with complete; the jukebox turns its listener off; destroy gives the element back', () => {
  const { run, scene } = setup();
  run("globalThis.done = 0; globalThis.song = addGameSound(scene, 'music_1', { loop: false, volume: 0.3 }); song.once('complete', () => { done += 1; }); song.play();");
  const song = run('song');
  const element = song.slot.element;
  element.fire('ended');
  assert.equal(run('done'), 1);
  assert.equal(song.isPlaying, false);
  element.fire('ended');
  assert.equal(run('done'), 1, 'once');
  run("song.on('complete', () => { done += 10; }); song.off('complete'); song.play();");
  element.fire('ended');
  assert.equal(run('done'), 1, 'off() with no listener named takes them all');
  assert.equal(run("getGameSounds(scene, 'music_1').length"), 1);
  const loadsBefore = element.loads;
  run('song.destroy()');
  assert.equal(element.src, '');
  assert.equal(element.loads, loadsBefore + 1, 'load() with no src lets the decoder go');
  assert.equal(run("getGameSounds(scene, 'music_1').length"), 0);
  assert.equal(scene.streamedSounds.size, 0);
  run("globalThis.next = addGameSound(scene, 'music_2', { volume: 0.3 })");
  assert.equal(run('next').slot.element, element, 'the element is used again');
});

test('a hidden tab pauses the streams; a tap starts one the browser held back', async () => {
  const { run, document, listeners } = setup();
  run("globalThis.music = addGameSound(scene, 'music_1', { volume: 0.3 }); music.play();");
  const element = run('music').slot.element;
  assert.equal(element.paused, false);
  document.hidden = true;
  listeners.visibilitychange.forEach((fn) => fn());
  assert.equal(element.paused, true);
  document.hidden = false;
  listeners.visibilitychange.forEach((fn) => fn());
  assert.equal(element.paused, false);
  // no gesture yet: the browser refuses
  element.pause();
  element.refuse = true;
  run('music.stop(); music.play();');
  await Promise.resolve();
  assert.equal(element.paused, true);
  element.refuse = false;
  const plays = element.plays;
  listeners.pointerdown.forEach((fn) => fn());
  assert.equal(element.plays, plays + 1);
  assert.equal(element.paused, false);
});

test('a decoded effect is let go a minute after its last sound, not while one plays', () => {
  const { run, cache, decoded } = setup();
  cache.set('vessel_horn', { length: 1 });
  cache.set('sfx_thunder', { length: 1 });
  cache.set('amb_rain', { length: 1 });
  run('releaseIdleGameEventAudio(scene, 1000)');
  assert.equal(cache.has('vessel_horn'), true, 'first seen now');
  decoded.push({ key: 'sfx_thunder', pendingRemove: false });
  assert.equal(run('releaseIdleGameEventAudio(scene, 30000)'), 0);
  assert.equal(run('releaseIdleGameEventAudio(scene, 62000)'), 1);
  assert.equal(cache.has('vessel_horn'), false);
  assert.equal(cache.has('sfx_thunder'), true, 'still playing');
  decoded[0].pendingRemove = true;
  run('releaseIdleGameEventAudio(scene, 70000)');
  assert.equal(run('releaseIdleGameEventAudio(scene, 125000)'), 1);
  assert.equal(cache.has('sfx_thunder'), false);
  assert.equal(cache.has('amb_rain'), true, 'the ambience is not an event effect');
  const desktop = setup({ platform: 'electron' });
  desktop.cache.set('vessel_horn', {});
  desktop.run('releaseIdleGameEventAudio(scene, 0); releaseIdleGameEventAudio(scene, 1e9)');
  assert.equal(desktop.cache.has('vessel_horn'), true, 'the desktop app keeps its sounds');
});

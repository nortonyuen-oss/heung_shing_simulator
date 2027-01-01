// Audio: the music jukebox and title track, the city ambience that follows on-screen
// density, weather and zoom, sound-effect tracks, and the persisted volume knobs.
// Split out of main.js.

let activeMusic = null;
let activeTrackIndex = 0;
let isMusicPlaying = false;
// 'all' plays the tracks in order, 'shuffle' in a random order (every track once before any repeats),
// 'one' loops the current track; the player's choice is remembered on the device. The browser version
// (phones and the Android app with it) starts on shuffle - Norton v6.0.9: 「手機版次次都單曲重播，我想隨機
// 播放，而且會切歌」. It used to loop one track so an idle city could not download the whole library
// (about 48 MB); now each track is fetched the first time it comes up, and the browser keeps it.
const MUSIC_LOOP_MODES = Object.freeze(['all', 'shuffle', 'one']);
const MUSIC_LOOP_STORAGE_KEY = 'citybuilder.musicLoopMode';
function getStoredMusicLoopMode() {
  try {
    const stored = globalThis.localStorage?.getItem(MUSIC_LOOP_STORAGE_KEY);
    if (MUSIC_LOOP_MODES.includes(stored)) return stored;
  } catch { /* private mode */ }
  return globalThis.HEUNG_SHING_CONFIG?.platform === 'web' ? 'shuffle' : 'all';
}
let musicLoopMode = getStoredMusicLoopMode();
let musicShuffleBag = [];   // the shuffle's tracks still to come
let musicHistory = [];      // tracks played before, for ⏮ in shuffle

// The track after (direction 1) or before (-1) the current one, by the loop mode. Shuffle draws from a
// bag of every gameplay track but the current one (the title theme stays the title screen's), and ⏮
// goes back through what was played.
function stepMusicTrack(direction = 1) {
  const count = MUSIC_TRACKS.length;
  if (!count) return activeTrackIndex;
  if (musicLoopMode !== 'shuffle' || count < 2) return (activeTrackIndex + direction + count) % count;
  if (direction < 0) return musicHistory.length ? musicHistory.pop() : (activeTrackIndex - 1 + count) % count;
  musicHistory.push(activeTrackIndex);
  if (musicHistory.length > 30) musicHistory.shift();
  if (!musicShuffleBag.length) {
    let pool = MUSIC_TRACKS.map((_, index) => index)
      .filter((index) => index !== activeTrackIndex && MUSIC_TRACKS[index].key !== TITLE_MUSIC_TRACK_KEY);
    if (!pool.length) pool = MUSIC_TRACKS.map((_, index) => index).filter((index) => index !== activeTrackIndex);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    musicShuffleBag = pool;
  }
  return musicShuffleBag.pop();
}
const TITLE_MUSIC_TRACK_KEY = 'music_title';
let titleLoadingAudio = null;

// ── Ambient city soundscape (density + weather driven, fades with camera zoom) ─
const AMBIENT_TRACKS = [
  { key: 'amb_urban',       file: 'Sounds/urban.m4a' },
  { key: 'amb_residential', file: 'Sounds/residential.m4a' },
  { key: 'amb_rain',        file: 'Sounds/rainyDay.m4a' },
  { key: 'amb_typhoon',     file: 'Sounds/typhoon.m4a' },
];
const SFX_TRACKS = [
  { key: 'sfx_thunder', file: 'Sounds/thunder.mp3' },
  { key: 'event_ice_cream_truck', file: 'Sounds/iceCreamTruck.m4a' },
  { key: 'db_opening', file: 'Sounds/hk_chinesedrums.mp3' },
  { key: 'db_music', file: 'Sounds/racingdragonboat.mp3' },
  { key: 'db_cheers', file: 'Sounds/dragon-boat-team-physch-up-75297.mp3' },
  { key: 'db_paddles', file: 'Sounds/18834__wim__rowing-boat.wav' },
  // Share the percussion recording, with a separate playback channel so the
  // New Year parade and Dragon Boat opening retain their own lifecycles.
  { key: 'lny_lion_drums', file: 'Sounds/hk_chinesedrums.mp3' },
  { key: 'vessel_horn', file: 'Sounds/vesselFlute.m4a' },
  { key: 'aircraft_landing', file: 'Sounds/aircraftLanding.m4a' },
  { key: 'aircraft_takeoff', file: 'Sounds/aircraftTakeoff.m4a' },
];

// ── Streamed sound (the browser version) ───────────────────────────────────────
// Web Audio decodes a recording whole before it plays, four bytes a sample a channel at the phone's
// own rate (48 kHz) whatever the file: a 4-minute song is 70-90 MB, the street bed 38 MB, the dragon
// boat music 76 MB, the drums 31. With night, a festival, viaduct trains, traffic and 8x on together a
// phone closed the game (Norton 2026-11-29). The long recordings are streamed instead: an <audio>
// element played through the Web Audio graph (Phaser's master mute and volume; and on iOS an
// element's own volume is fixed at 1), decoding a few seconds at a time, and paused while it is not
// heard. Short effects stay decoded, and are let go once idle (releaseIdleGameEventAudio).
const STREAMED_AUDIO_KEYS = new Set(['amb_urban', 'amb_typhoon', 'db_music', 'db_opening', 'db_cheers', 'db_paddles',
  'lny_lion_drums', 'event_ice_cream_truck']);
// as many elements as play at once (a song, two beds, the dragon boats' four tracks, the ice cream
// van): made up front, so the first tap lets each play (iOS asks a gesture of each element once)
const STREAMED_AUDIO_POOL_SIZE = 8;
const STREAMED_AUDIO_SILENCE = 0.0005;
const streamedAudioSlots = [];
const streamedGameSounds = new Set();
let streamedAudioBound = false;

function isStreamedGameAudio(key) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform !== 'web' || typeof Audio !== 'function') return false;
  if (STREAMED_AUDIO_KEYS.has(key)) return true;
  return typeof MUSIC_TRACKS !== 'undefined' && MUSIC_TRACKS.some((track) => track.key === key);
}

function getGameAudioFile(key) {
  const tracks = [...AMBIENT_TRACKS, ...SFX_TRACKS, ...(typeof MUSIC_TRACKS !== 'undefined' ? MUSIC_TRACKS : [])];
  return tracks.find((track) => track.key === key)?.file || null;
}

function makeStreamedAudioSlot() {
  const element = new Audio();
  element.preload = 'none';
  element.setAttribute?.('playsinline', '');
  return { element, owner: null, source: null, gain: null, unlocked: false };
}

// (a MediaElementSource is made once an element, ever)
function connectStreamedAudioSlot(slot, scene) {
  const manager = scene?.sound;
  const context = manager?.context;
  if (slot.source || typeof context?.createMediaElementSource !== 'function') return;
  try {
    slot.source = context.createMediaElementSource(slot.element);
    slot.gain = context.createGain();
    slot.source.connect(slot.gain);
    slot.gain.connect(manager.destination || context.destination);
  } catch {
    slot.source = null;
    slot.gain = null;
  }
}

// The first tap (and any after it): each idle element is let play from now on, and a sound the browser
// held back for want of a gesture starts.
function unlockStreamedAudio() {
  streamedAudioSlots.forEach((slot) => {
    if (slot.owner) {
      if (slot.owner.isAudible() && slot.element.paused) slot.owner.syncElement();
      return;
    }
    if (slot.unlocked) return;
    try { slot.element.load(); } catch { /* not yet */ }
    slot.unlocked = true;
  });
}

function bindStreamedAudio() {
  if (streamedAudioBound || typeof document === 'undefined' || typeof Audio !== 'function') return;
  streamedAudioBound = true;
  while (streamedAudioSlots.length < STREAMED_AUDIO_POOL_SIZE) streamedAudioSlots.push(makeStreamedAudioSlot());
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((type) => {
    document.addEventListener(type, unlockStreamedAudio, { capture: true, passive: true });
  });
  // a hidden tab plays nothing (Phaser only suspends its own graph on blur)
  document.addEventListener('visibilitychange', () => streamedGameSounds.forEach((sound) => sound.syncElement()));
}

function takeStreamedAudioSlot(scene, owner) {
  bindStreamedAudio();
  let slot = streamedAudioSlots.find((candidate) => !candidate.owner);
  if (!slot) {
    slot = makeStreamedAudioSlot();
    streamedAudioSlots.push(slot);
  }
  slot.owner = owner;
  connectStreamedAudioSlot(slot, scene);
  return slot;
}

function releaseStreamedAudioSlot(slot) {
  if (!slot) return;
  const { element } = slot;
  try {
    element.pause();
    element.removeAttribute('src');
    element.load();   // lets the decoder and its buffers go
  } catch { /* gone */ }
  if (slot.gain) slot.gain.gain.value = 0;
  slot.owner = null;
}

// A streamed recording with the part of Phaser's sound API the game uses: play (from the start),
// pause, resume, stop, setVolume, destroy, isPlaying / isPaused, and 'complete' when a sound that does
// not loop ends.
function createStreamedGameSound(scene, key, config = {}) {
  const listeners = new Map();
  const sound = {
    key,
    streamed: true,
    loop: !!config.loop,
    volume: Math.max(0, Number(config.volume ?? 1) || 0),
    isPlaying: false,
    isPaused: false,
    pendingRemove: false,
    slot: null,
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
      return sound;
    },
    once(event, fn) {
      const wrapped = (...args) => { sound.off(event, wrapped); fn(...args); };
      wrapped.original = fn;
      return sound.on(event, wrapped);
    },
    off(event, fn) {
      if (!fn) listeners.delete(event);
      else listeners.set(event, (listeners.get(event) || []).filter((f) => f !== fn && f.original !== fn));
      return sound;
    },
    emit(event, ...args) {
      [...(listeners.get(event) || [])].forEach((fn) => fn(...args));
    },
    isAudible() {
      return sound.isPlaying && !sound.pendingRemove && sound.volume > STREAMED_AUDIO_SILENCE
        && !(typeof document !== 'undefined' && document.hidden);
    },
    // the element decodes only while the sound is heard
    syncElement() {
      const element = sound.slot?.element;
      if (!element || sound.slot.owner !== sound) return;
      if (sound.isAudible()) {
        if (element.paused) {
          const started = element.play();
          if (started && typeof started.catch === 'function') started.catch(() => {});
        }
      } else if (!element.paused) element.pause();
    },
    applyVolume() {
      const slot = sound.slot;
      if (!slot) return;
      if (slot.gain) slot.gain.gain.value = sound.volume;
      else slot.element.volume = Math.min(1, sound.volume);
    },
    play() {
      if (sound.pendingRemove) return false;
      try { sound.slot.element.currentTime = 0; } catch { /* not loaded yet */ }
      sound.isPlaying = true;
      sound.isPaused = false;
      sound.syncElement();
      return true;
    },
    pause() {
      if (!sound.isPlaying) return false;
      sound.isPlaying = false;
      sound.isPaused = true;
      sound.syncElement();
      return true;
    },
    resume() {
      if (!sound.isPaused) return false;
      sound.isPlaying = true;
      sound.isPaused = false;
      sound.syncElement();
      return true;
    },
    stop() {
      if (sound.pendingRemove) return false;
      sound.isPlaying = false;
      sound.isPaused = false;
      sound.syncElement();
      try { sound.slot.element.currentTime = 0; } catch { /* not loaded yet */ }
      return true;
    },
    setVolume(value) {
      sound.volume = Math.max(0, Number(value) || 0);
      sound.applyVolume();
      sound.syncElement();
      return sound;
    },
    destroy() {
      if (sound.pendingRemove) return;
      sound.pendingRemove = true;
      sound.isPlaying = false;
      sound.isPaused = false;
      listeners.clear();
      const slot = sound.slot;
      if (slot) {
        slot.element.removeEventListener('ended', onEnded);
        slot.element.removeEventListener('error', onError);
      }
      releaseStreamedAudioSlot(slot);
      sound.slot = null;
      streamedGameSounds.delete(sound);
      scene?.streamedSounds?.delete(sound);
    },
  };
  const onEnded = () => {
    if (sound.loop || sound.pendingRemove) return;
    sound.isPlaying = false;
    sound.emit('complete', sound);
  };
  // (a song that will not load: the jukebox goes on to the next after a moment)
  const onError = () => {
    if (sound.loop || sound.pendingRemove || !sound.isPlaying) return;
    setTimeout(() => { if (!sound.pendingRemove && sound.isPlaying) onEnded(); }, 3000);
  };
  sound.slot = takeStreamedAudioSlot(scene, sound);
  const element = sound.slot.element;
  element.loop = sound.loop;
  element.preload = 'auto';
  element.addEventListener('ended', onEnded);
  element.addEventListener('error', onError);
  const file = getGameAudioFile(key);
  element.src = typeof resolveBundledAssetPath === 'function' ? resolveBundledAssetPath(file) : file;
  sound.applyVolume();
  streamedGameSounds.add(sound);
  if (scene) (scene.streamedSounds ??= new Set()).add(sound);
  return sound;
}

// The game's sounds by key, decoded or streamed; a new one, streamed where the browser version
// streams it.
function getGameSounds(scene, key) {
  const sounds = [...(scene?.sound?.getAll?.(key) || [])];
  scene?.streamedSounds?.forEach((sound) => { if (sound.key === key && !sound.pendingRemove) sounds.push(sound); });
  return sounds;
}

function addGameSound(scene, key, config = {}) {
  return isStreamedGameAudio(key) ? createStreamedGameSound(scene, key, config) : scene.sound.add(key, config);
}

function isGameAudioReady(scene, key) {
  return isStreamedGameAudio(key) || !!scene?.cache?.audio?.exists?.(key);
}

// The browser version lets a decoded effect go a minute after its last sound is gone (fetched again
// from the browser's cache when it next plays): thunder, the ships' horns, the aircraft.
const GAME_EVENT_AUDIO_IDLE_MS = 60000;
function releaseIdleGameEventAudio(scene, now = Date.now()) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform !== 'web' || !scene?.cache?.audio) return 0;
  const lastHeard = (scene.webAudioLastHeard ??= new Map());
  let released = 0;
  SFX_TRACKS.forEach(({ key }) => {
    if (isStreamedGameAudio(key) || !scene.cache.audio.exists(key)) return;
    if ((scene.sound?.getAll?.(key) || []).some((sound) => !sound.pendingRemove) || !lastHeard.has(key)) {
      lastHeard.set(key, now);
      return;
    }
    if (now - lastHeard.get(key) < GAME_EVENT_AUDIO_IDLE_MS) return;
    scene.cache.audio.remove(key);
    lastHeard.delete(key);
    released += 1;
  });
  return released;
}

function ensureGameEventAudio(scene, key, callback = null) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform !== 'web' || isStreamedGameAudio(key) || scene?.cache?.audio?.exists(key)) return true;
  if (!scene?.load) return false;
  const track = SFX_TRACKS.find(track => track.key === key);
  if (!track) return false;
  scene.webAudioLoads ??= new Map();
  scene.webAudioFailures ??= new Map();
  if ((scene.webAudioFailures.get(key) || 0) >= 2) return false;
  const generation = typeof saveSessionGeneration === 'number' ? saveSessionGeneration : 0;
  const listener = callback ? () => {
    if (typeof saveSessionGeneration !== 'number' || generation === saveSessionGeneration) callback();
  } : null;
  const pending = scene.webAudioLoads.get(key);
  if (pending) { if (listener) pending.push(listener); return false; }
  const listeners = listener ? [listener] : [];
  scene.webAudioLoads.set(key, listeners);
  const load = () => {
    scene.load.audio(key, track.file);
    scene.load.once('complete', () => {
      scene.webAudioLoads.delete(key);
      if (scene.cache.audio.exists(key)) listeners.forEach(listener => listener());
      else scene.webAudioFailures.set(key, (scene.webAudioFailures.get(key) || 0) + 1);
    });
    scene.load.start();
  };
  if (scene.load.isLoading()) scene.load.once('complete', load);
  else load();
  return false;
}

// Music volume — persisted so the level a player left it at carries into their next
// session instead of resetting to the slider's hardcoded HTML default every launch.
const MUSIC_VOLUME_SETTING_KEY = 'citybuilder.musicVolume.v1';
const MUSIC_OUTPUT_GAIN = 0.3;
function getMusicOutputVolume(value) {
  return Math.max(0, Math.min(1, Number(value) || 0)) * MUSIC_OUTPUT_GAIN;
}
let musicVolumeCache = null;

function getStoredMusicVolume() {
  if (musicVolumeCache !== null) return musicVolumeCache;
  try {
    const raw = localStorage.getItem(MUSIC_VOLUME_SETTING_KEY);
    const value = raw === null ? 0.55 : Number(JSON.parse(raw));
    musicVolumeCache = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.55;
  } catch {
    musicVolumeCache = 0.55;
  }
  return musicVolumeCache;
}

function setStoredMusicVolume(value) {
  const clamped = Math.max(0, Math.min(1, Number(value)));
  musicVolumeCache = Number.isFinite(clamped) ? clamped : 0.55;
  try {
    localStorage.setItem(MUSIC_VOLUME_SETTING_KEY, JSON.stringify(musicVolumeCache));
  } catch {}
}

// Applies the stored volume to both volume sliders (Sound menu + Jukebox window, kept
// in sync) and the currently playing track, if any. Safe to call before either slider
// exists in the DOM.
function applyStoredMusicVolume() {
  const volume = getStoredMusicVolume();
  const jukeboxVol = document.getElementById('jukebox-volume');
  const menuVol = document.getElementById('menu-volume-slider');
  if (jukeboxVol) jukeboxVol.value = volume;
  if (menuVol) menuVol.value = volume;
  if (activeMusic) activeMusic.setVolume(getMusicOutputVolume(volume));
  if (titleLoadingAudio) titleLoadingAudio.volume = getMusicOutputVolume(volume);
}

// City ambience (background soundscape) volume — a separate mix knob from music, so
// players can turn down traffic/rain/typhoon noise without touching the music level.
// Read fresh every updateAmbientSoundscape() tick, so no imperative push is needed when
// it changes — the existing fade-toward-target loop picks it up within one tick.
const AMBIENT_VOLUME_SETTING_KEY = 'citybuilder.ambientVolume.v1';
let ambientVolumeCache = null;

function getStoredAmbientVolume() {
  if (ambientVolumeCache !== null) return ambientVolumeCache;
  try {
    const raw = localStorage.getItem(AMBIENT_VOLUME_SETTING_KEY);
    const value = raw === null ? 1 : Number(JSON.parse(raw));
    ambientVolumeCache = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
  } catch {
    ambientVolumeCache = 1;
  }
  return ambientVolumeCache;
}

function setStoredAmbientVolume(value) {
  const clamped = Math.max(0, Math.min(1, Number(value)));
  ambientVolumeCache = Number.isFinite(clamped) ? clamped : 1;
  try {
    localStorage.setItem(AMBIENT_VOLUME_SETTING_KEY, JSON.stringify(ambientVolumeCache));
  } catch {}
}

function applyStoredAmbientVolume() {
  const slider = document.getElementById('menu-ambient-volume-slider');
  if (slider) slider.value = getStoredAmbientVolume();
}
const AMBIENT_ZOOM_MIN = 0.2;   // camera.zoom at/below this → ambience is silent
const AMBIENT_ZOOM_MAX = 0.9;   // camera.zoom at/above this → ambience is at full volume
const AMBIENT_SAMPLE_GRID = 6;  // NxN screen-space sample grid used to gauge on-screen building density
const AMBIENT_FADE_RATE = 0.12; // per-update volume smoothing (lower = smoother/slower fades)
const AMBIENT_UPDATE_MS = 500;
const AMBIENT_BASE_VOLUME = {
  urban: 0.55,
  residential: 0.4,
  rain: 0.5,
  typhoon: 0.7,
};

function getTitleMusicTrack() {
  return MUSIC_TRACKS.find((track) => track.key === TITLE_MUSIC_TRACK_KEY) ?? MUSIC_TRACKS[0] ?? null;
}

function getCurrentMusicVolume() {
  return Number(document.getElementById('jukebox-volume')?.value ?? 0.55);
}

function ensureTitleLoadingAudio() {
  const titleTrack = getTitleMusicTrack();
  if (!titleTrack) return null;

  activeTrackIndex = getTitleMusicTrackIndex();

  if (!titleLoadingAudio) {
    titleLoadingAudio = new Audio(titleTrack.file);
    titleLoadingAudio.preload = 'auto';
    titleLoadingAudio.loop = true;
  }

  titleLoadingAudio.volume = getMusicOutputVolume(getCurrentMusicVolume());
  return titleLoadingAudio;
}

function playTitleLoadingAudio() {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
  const audio = ensureTitleLoadingAudio();
  if (!audio) return;

  const maybePromise = audio.play();
  if (maybePromise && typeof maybePromise.catch === 'function') {
    maybePromise.catch(() => {});
  }
}

function stopTitleLoadingAudio() {
  if (!titleLoadingAudio) return;
  titleLoadingAudio.pause();
  titleLoadingAudio.currentTime = 0;
}

function isTitleLoadingAudioPlaying() {
  return !!titleLoadingAudio && !titleLoadingAudio.paused;
}

// ── Jukebox floating window ───────────────────────────────────────────────────

function setupJukebox() {
  const win    = document.getElementById('jukebox-window');
  const volume = document.getElementById('jukebox-volume');
  const minBtn = document.getElementById('jukebox-min-btn');
  if (!win || !volume) return;

  // Stop game input from firing through the window
  win.addEventListener('pointerdown', (e) => e.stopPropagation());

  // Drag via title bar
  const titlebar = document.getElementById('jukebox-titlebar');
  if (titlebar) {
    let dragging = false, ox = 0, oy = 0;
    titlebar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#jukebox-close-btn') || e.target.closest('#jukebox-min-btn')) return;
      dragging = true;
      const r = win.getBoundingClientRect();
      // Switch from bottom/right anchoring to explicit top/left
      win.style.bottom = 'auto';
      win.style.right  = 'auto';
      win.style.left   = r.left + 'px';
      win.style.top    = r.top  + 'px';
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      titlebar.setPointerCapture(e.pointerId);
    });
    titlebar.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      win.style.left = (e.clientX - ox) + 'px';
      win.style.top  = (e.clientY - oy) + 'px';
    });
    titlebar.addEventListener('pointerup', () => { dragging = false; });
  }

  // Close button
  document.getElementById('jukebox-close-btn')?.addEventListener('click', closeJukebox);
  minBtn?.addEventListener('click', () => {
    win.classList.toggle('is-collapsed');
    minBtn.textContent = win.classList.contains('is-collapsed') ? '+' : '−';
  });

  // Playback controls
  win.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-music-action]');
    if (!btn) return;
    if (btn.dataset.musicAction === 'toggle')   toggleMusic();
    if (btn.dataset.musicAction === 'previous') changeTrack(-1);
    if (btn.dataset.musicAction === 'next')     changeTrack(1);
  });

  // Loop mode buttons
  win.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-loop]');
    if (!btn) return;
    setMusicLoopMode(btn.dataset.loop);
  });

  // Volume
  volume.addEventListener('input', () => {
    const value = Number(volume.value);
    setStoredMusicVolume(value);
    const menuVol = document.getElementById('menu-volume-slider');
    if (menuVol) menuVol.value = value;
    if (activeMusic) activeMusic.setVolume(getMusicOutputVolume(value));
    if (titleLoadingAudio) titleLoadingAudio.volume = getMusicOutputVolume(value);
  });

  updateJukeboxUi();
}

function openJukebox() {
  document.getElementById('jukebox-window')?.classList.add('is-open');
  updateJukeboxUi();
  if (typeof mobileHostNative === 'function') mobileHostNative('jukebox');
}

function closeJukebox() {
  document.getElementById('jukebox-window')?.classList.remove('is-open');
  if (typeof mobileNativeClosed === 'function') mobileNativeClosed('jukebox');
}

function toggleJukebox() {
  const win = document.getElementById('jukebox-window');
  if (!win) return;
  win.classList.toggle('is-open');
  updateJukeboxUi();
}

function getTitleMusicTrackIndex() {
  const index = MUSIC_TRACKS.findIndex((track) => track.key === TITLE_MUSIC_TRACK_KEY);
  return index >= 0 ? index : 0;
}

function getFirstGameplayMusicTrackIndex() {
  const index = MUSIC_TRACKS.findIndex((track) => track.key !== TITLE_MUSIC_TRACK_KEY);
  return index >= 0 ? index : getTitleMusicTrackIndex();
}

function ensureTitleMusic(options = {}) {
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') return;
  const { useLoadingAudio = false } = options;
  if (MUSIC_TRACKS.length === 0) return;

  if (useLoadingAudio) {
    playTitleLoadingAudio();
    updateJukeboxUi();
    return;
  }

  if (!activeScene) return;

  const titleTrackIndex = getTitleMusicTrackIndex();
  const currentTrackKey = MUSIC_TRACKS[activeTrackIndex]?.key;
  activeTrackIndex = titleTrackIndex;

  stopTitleLoadingAudio();

  if (!isMusicPlaying) {
    playTrack(activeTrackIndex);
    return;
  }

  if (currentTrackKey !== TITLE_MUSIC_TRACK_KEY) {
    playTrack(activeTrackIndex);
    return;
  }

  updateJukeboxUi();
}

function enterGameplayAudioMode() {
  stopTitleLoadingAudio();

  if (!activeScene || MUSIC_TRACKS.length === 0) {
    updateJukeboxUi();
    return;
  }

  if (MUSIC_TRACKS[activeTrackIndex]?.key === TITLE_MUSIC_TRACK_KEY) {
    // shuffle starts a city on a random track too
    activeTrackIndex = musicLoopMode === 'shuffle' ? stepMusicTrack(1) : getFirstGameplayMusicTrackIndex();
    musicHistory = [];
  }

  playTrack(activeTrackIndex);
}

function setMusicLoopMode(mode) {
  if (!MUSIC_LOOP_MODES.includes(mode)) return;
  musicLoopMode = mode;
  musicShuffleBag = [];
  try { globalThis.localStorage?.setItem(MUSIC_LOOP_STORAGE_KEY, mode); } catch { /* private mode */ }
  // Re-apply to the currently-playing track so it takes effect immediately
  if (activeMusic && isMusicPlaying) {
    playTrack(activeTrackIndex);
  }
  updateJukeboxUi();
}

function toggleMusic() {
  if (!activeScene) return;

  if (!activeMusic) {
    playTrack(activeTrackIndex);
    return;
  }

  if (isMusicPlaying) {
    activeMusic.pause();
    isMusicPlaying = false;
  } else {
    activeMusic.resume();
    isMusicPlaying = true;
  }

  updateJukeboxUi();
}

function changeTrack(direction) {
  activeTrackIndex = stepMusicTrack(direction);
  if (isMusicPlaying || activeMusic) playTrack(activeTrackIndex);
  updateJukeboxUi();
}

// The browser version keeps one song in memory. A song is decoded whole into memory (65-104 MB a
// song), and every song the jukebox shuffled through stayed there: half an hour in, a phone held some
// 500 MB of music and closed the game (v6.1.0, Norton: 手機版成日閃退，退回主畫面). The others are let
// go when a song starts - fetched again (from the browser's cache) if they come round again. (Since
// v6.2.9 the browser version streams its songs, createStreamedGameSound: none is decoded; this stays
// for a song decoded all the same.)
function releaseWebMusicExcept(scene, keepKey) {
  if (!scene?.cache?.audio) return 0;
  let released = 0;
  MUSIC_TRACKS.forEach(({ key }) => {
    if (key === keepKey || !scene.cache.audio.exists(key)) return;
    // (never a song a sound still plays)
    if ((scene.sound?.sounds || []).some((sound) => sound.key === key && !sound.pendingRemove)) return;
    scene.cache.audio.remove(key);
    released += 1;
  });
  return released;
}

function playTrack(trackIndex) {
  if (!activeScene) return;
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web' && !isGameAudioReady(activeScene, MUSIC_TRACKS[trackIndex].key)) {
    const key = MUSIC_TRACKS[trackIndex].key;
    if (activeScene.pendingWebMusic === key) return;
    activeScene.pendingWebMusic = key;
    const load = () => {
      activeScene.load.audio(key, MUSIC_TRACKS[trackIndex].file);
      activeScene.load.once('complete', () => {
        if (activeScene.pendingWebMusic !== key) return;
        activeScene.pendingWebMusic = null;
        if (activeScene.cache.audio.exists(key) && activeTrackIndex === trackIndex) playTrack(trackIndex);
      });
      activeScene.load.start();
    };
    if (activeScene.load.isLoading()) activeScene.load.once('complete', load);
    else load();
    return;
  }

  if (activeMusic) {
    activeMusic.off('complete');   // remove old auto-advance listener
    activeMusic.stop();
    activeMusic.destroy();
  }
  if (globalThis.HEUNG_SHING_CONFIG?.platform === 'web') releaseWebMusicExcept(activeScene, MUSIC_TRACKS[trackIndex].key);

  const volume = getMusicOutputVolume(getCurrentMusicVolume());

  // 'Loop One': Phaser loops the track natively.
  // 'Loop All' / 'Shuffle': play once, then advance on 'complete'.
  const loopNatively = (musicLoopMode === 'one');
  // (the browser version streams it: createStreamedGameSound)
  activeMusic = addGameSound(activeScene, MUSIC_TRACKS[trackIndex].key, {
    loop: loopNatively,
    volume,
  });

  if (!loopNatively) {
    // Auto-advance to the next track when the current one finishes
    activeMusic.once('complete', () => {
      activeTrackIndex = stepMusicTrack(1);
      playTrack(activeTrackIndex);
    });
  }

  activeMusic.play();
  isMusicPlaying = true;
  updateJukeboxUi();
}

function updateJukeboxUi() {
  // Track name
  const nameEl = document.getElementById('jukebox-track-name');
  if (nameEl) nameEl.textContent = MUSIC_TRACKS[activeTrackIndex]?.title ?? '—';

  // Play / pause icon
  const icon = document.getElementById('jukebox-play-icon');
  if (icon) {
    icon.innerHTML = isMusicPlaying
      ? '<path d="M10 7v18" /><path d="M22 7v18" />'
      : '<path d="M10 7v18l15-9z" />';
  }

  // Loop mode buttons
  document.querySelectorAll('[data-loop]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.loop === musicLoopMode);
    btn.setAttribute('aria-pressed', String(btn.dataset.loop === musicLoopMode));
  });
  if (typeof updateSoundMenu === 'function') updateSoundMenu();
  updateMapNavigationControls();
}

// ── Ambient city soundscape ────────────────────────────────────────────────────
// Four looping beds (urban / residential / rain / typhoon) are always playing at
// volume 0 and are continuously faded toward a target mix so transitions are
// smooth instead of hard cuts. The mix is driven by:
//  - how densely built the on-screen area is (sampled buildingData), which
//    crossfades between the "urban" and "residential" beds
//  - the current weather/typhoon state, which layers rain/typhoon on top
//  - the camera zoom level, which scales everything toward silence when zoomed out
function startAmbientSoundscape(scene) {
  if (!scene || scene.ambientSounds) return;
  if (scene.sound.locked) {
    scene.sound.once('unlocked', () => startAmbientSoundscape(scene));
    return;
  }

  scene.ambientSounds = {};
  scene.ambientVolumes = {};
  AMBIENT_TRACKS.forEach((track) => {
    const channel = track.key.replace(/^amb_/, '');
    // (the street and the storm are streamed in the browser version, paused while silent)
    if (!isGameAudioReady(scene, track.key)) return;
    const sound = addGameSound(scene, track.key, { loop: true, volume: 0 });
    sound.play();
    scene.ambientSounds[channel] = sound;
    scene.ambientVolumes[channel] = 0;
  });

  updateAmbientSoundscape(scene);
  if (!scene.ambientIntervalId) {
    scene.ambientIntervalId = setInterval(() => {
      if (scene.scene?.isVisible && !scene.scene.isVisible()) return;
      updateAmbientSoundscape(scene);
      updateWeatherEffectsTier(scene);
      releaseIdleGameEventAudio(scene);
    }, AMBIENT_UPDATE_MS);
  }
}

// Samples a grid of on-screen points and looks up the actual building at each
// one, so "urban" reflects what's visually packed into view right now rather
// than the zoning intent of off-screen tiles.
function sampleOnScreenBuildingDensity(scene) {
  const camera = scene.cameras.main;
  let sampleCount = 0;
  let weightedDensity = 0;

  for (let i = 0; i < AMBIENT_SAMPLE_GRID; i++) {
    for (let j = 0; j < AMBIENT_SAMPLE_GRID; j++) {
      const screenX = camera.width * (i + 0.5) / AMBIENT_SAMPLE_GRID;
      const screenY = camera.height * (j + 0.5) / AMBIENT_SAMPLE_GRID;
      const worldX = camera.scrollX + screenX / camera.zoom;
      const worldY = camera.scrollY + screenY / camera.zoom;
      const logical = worldToLogicalPoint(scene, worldX, worldY);
      const row = Math.floor(logical.y);
      const col = Math.floor(logical.x);
      if (!isInsideMap(row, col)) continue;

      sampleCount++;
      const record = buildingData[getTileId(row, col)];
      if (!record) continue;

      const density = record.density ?? zoneDensityMap[row]?.[col] ?? DENSITY_LOW;
      let weight = density === DENSITY_HIGH ? 1 : density === DENSITY_MED ? 0.6 : 0.3;
      if (record.type === 'commercial' || record.type === 'industrial') weight = Math.min(1, weight + 0.15);
      weightedDensity += weight;
    }
  }

  if (sampleCount === 0) return 0;
  return Phaser.Math.Clamp(weightedDensity / sampleCount, 0, 1);
}

function updateAmbientSoundscape(scene) {
  // Title music owns the speakers while the showcase city plays behind the menu.
  if (typeof isAttractModeActive === 'function' && isAttractModeActive()) return;
  if (!scene?.ambientSounds || !scene.cameras?.main) return;
  const camera = scene.cameras.main;

  const zoomFade = Phaser.Math.Clamp(
    (camera.zoom - AMBIENT_ZOOM_MIN) / (AMBIENT_ZOOM_MAX - AMBIENT_ZOOM_MIN),
    0, 1,
  );
  const urbanScore = zoomFade > 0 ? sampleOnScreenBuildingDensity(scene) : 0;

  const weather = city?.weather ?? {};
  const isTyphoon = ['signal3', 'signal8', 'signal9', 'signal10'].includes(weather.typhoonStage);
  const isApproachingTyphoon = weather.typhoonStage === 'signal1';
  const isRaining = !isTyphoon && (weather.condition === 'showers' || weather.condition === 'heavyRain');
  const ambientMix = getStoredAmbientVolume();

  const targets = {
    urban: zoomFade * urbanScore * AMBIENT_BASE_VOLUME.urban * ambientMix,
    residential: zoomFade * (1 - urbanScore * 0.85) * AMBIENT_BASE_VOLUME.residential * ambientMix,
    rain: zoomFade * (isRaining ? 1 : 0) * AMBIENT_BASE_VOLUME.rain * ambientMix,
    typhoon: zoomFade * (isTyphoon ? 1 : isApproachingTyphoon ? 0.45 : 0) * AMBIENT_BASE_VOLUME.typhoon * ambientMix,
  };

  Object.keys(targets).forEach((channel) => {
    const sound = scene.ambientSounds[channel];
    if (!sound) return;
    const current = scene.ambientVolumes[channel] ?? 0;
    const next = current + (targets[channel] - current) * AMBIENT_FADE_RATE;
    scene.ambientVolumes[channel] = next;
    sound.setVolume(Math.max(0, next));
  });
}

// Festival audio uses the same local, ambient-volume mix as the ice cream van.
// One shared paddle bed represents six crews; it must not multiply the volume by six.
function dragonBoatAudioPlan(run, minute) {
  if (!run?.course || !['running','held'].includes(run.status) || minute < 480 || minute >= 1080) return [];
  const phase = dragonBoatPhase(minute, run.delayed);
  if (minute < 540) return ['opening'];
  const plan = minute >= (run.delayed ? 675 : 555) ? ['music'] : [];
  if (phase.kind === 'race') {
    if (phase.minute < 15) plan.push('cheers');
    else if (phase.minute < 45) plan.push('paddles');
  }
  return plan;
}

function stopDragonBoatAudio(scene) {
  const sounds=new Set(Object.values(scene?.dragonBoatAudio?.sounds || {}));
  getGameSounds(scene, 'db_music').forEach(sound=>sounds.add(sound));
  sounds.forEach(sound => {
    sound.stop();sound.destroy();
  });
  if (scene) scene.dragonBoatAudio = null;
}

function getDragonBoatAudioVolume(scene, run, minute, channel) {
  const camera = scene.cameras.main, rect = getTrafficCameraRect(scene);
  if (!rect) return 0;
  const centre = {x:rect.x + rect.width / 2, y:rect.y + rect.height / 2};
  const places = channel === 'paddles'
    ? run.teams.map(team => dragonBoatPose(run, team, minute))
    : [dbPoint(run.course, run.course.distanceM / 40, -0.075)];
  const distance = Math.min(...places.map(p => {
    const at = getFestivalPlacementPoint(scene, {mode:'tile', row:p.row, col:p.col});
    return Math.hypot(at.x - centre.x, at.y - centre.y);
  }));
  const proximity = Math.max(0, 1 - distance / Math.max(1, Math.max(rect.width, rect.height) * .8));
  const zoomFade = Math.max(0, Math.min(1, (camera.zoom - TRAFFIC_VISUAL_CONFIG.zoomSilent) / (TRAFFIC_VISUAL_CONFIG.zoomMin - TRAFFIC_VISUAL_CONFIG.zoomSilent)));
  const base = {opening:.55, cheers:.5, music:.42, paddles:.45}[channel];
  return base * proximity * zoomFade * getStoredAmbientVolume();
}

function updateDragonBoatAudio(scene) {
  const run = typeof city !== 'undefined' ? city.festivals?.dragonBoat : null;
  const live = scene?.cameras?.main && isFestivalGameplayLive() && isFestivalEnabled('dragonBoat')
    && getFestivalTier('dragonBoat') !== 'skip' && run?.year === city.year && run?.month === city.month
    && !dragonBoatWeatherBad(city.weather) && (!scene.scene?.isVisible || scene.scene.isVisible());
  const minute = live ? getGameTimeOfDayMinutes() : 0;
  const plan = live ? dragonBoatAudioPlan(run, minute) : [];
  if (!plan.length) {stopDragonBoatAudio(scene);return;}
  const id = `${run.year}:${run.month}:${run.seed}:${run.course.id}`;
  if (scene.dragonBoatAudio?.id !== id) {
    stopDragonBoatAudio(scene);
    scene.dragonBoatAudio = {id, sounds:{}};
  }
  const sounds = scene.dragonBoatAudio.sounds;
  Object.keys(sounds).forEach(channel => {
    if (!plan.includes(channel)) {sounds[channel].stop();sounds[channel].destroy();delete sounds[channel];}
  });
  if (!scene.sound || scene.sound.locked) return;
  plan.forEach(channel => {
    const key = 'db_' + channel;
    if (!ensureGameEventAudio(scene, key)) return;
    if(channel==='music') {
      const matches=getGameSounds(scene, key).filter(s=>!s.pendingRemove);
      const existing=matches.find(s=>s.isPlaying||s.isPaused)||sounds[channel];
      if(existing)sounds[channel]=existing;
      matches.forEach(s=>{if(s!==existing){s.stop();s.destroy();}});
    }
    if (!sounds[channel] && !simPaused && isGameAudioReady(scene, key)) {
      sounds[channel] = addGameSound(scene, key, {loop:true, volume:0});
      sounds[channel].play();
    }
    const sound = sounds[channel];
    if (!sound) return;
    if(channel==='music'&&!simPaused&&!sound.isPlaying&&!sound.isPaused)sound.play();
    sound.setVolume(getDragonBoatAudioVolume(scene, run, minute, channel));
    if (simPaused && sound.isPlaying) sound.pause();
    else if (!simPaused && sound.isPaused) sound.resume();
  });
}

const LION_DANCE_AUDIO_KEY = 'lny_lion_drums';
const LION_DANCE_AUDIO_BASE_VOLUME = .55;

function stopLionDanceAudio(scene) {
  const sounds = new Set(scene?.lionDanceAudio?.sound ? [scene.lionDanceAudio.sound] : []);
  getGameSounds(scene, LION_DANCE_AUDIO_KEY).forEach(sound => sounds.add(sound));
  sounds.forEach(sound => { sound.stop(); sound.destroy(); });
  if (scene) scene.lionDanceAudio = null;
}

// Sources are the moving troupes' rendered world centres, including the road's
// height and current map rotation. The closest troupe controls one shared bed;
// additional troupes do not stack identical recordings or increase the volume.
function getLionDanceAudioVolume(scene, sources) {
  const camera = scene?.cameras?.main;
  const rect = camera && getTrafficCameraRect(scene);
  if (!rect || !sources.length) return 0;
  const centre = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const distance = Math.min(...sources.map(source => Math.hypot(source.x - centre.x, source.y - centre.y)));
  const proximity = Math.max(0, 1 - distance / Math.max(1, Math.max(rect.width, rect.height) * .8));
  const zoomFade = Math.max(0, Math.min(1, (camera.zoom - TRAFFIC_VISUAL_CONFIG.zoomSilent) / (TRAFFIC_VISUAL_CONFIG.zoomMin - TRAFFIC_VISUAL_CONFIG.zoomSilent)));
  return LION_DANCE_AUDIO_BASE_VOLUME * proximity * zoomFade * getStoredAmbientVolume();
}

function updateLionDanceAudio(scene, sources = []) {
  const live = scene?.cameras?.main && isFestivalGameplayLive() && isFestivalEnabled('lunarNewYear')
    && getFestivalTier('lunarNewYear') !== 'skip'
    && (!scene.scene?.isVisible || scene.scene.isVisible());
  const audibleSources = live ? sources.filter(source => Number.isFinite(source?.x) && Number.isFinite(source?.y)) : [];
  if (!audibleSources.length) { stopLionDanceAudio(scene); return; }
  if (!scene.sound || scene.sound.locked) return;

  if (!ensureGameEventAudio(scene, LION_DANCE_AUDIO_KEY)) return;
  const matches = getGameSounds(scene, LION_DANCE_AUDIO_KEY).filter(sound => !sound.pendingRemove);
  const existing = matches.find(sound => sound.isPlaying || sound.isPaused) || scene.lionDanceAudio?.sound;
  matches.forEach(sound => { if (sound !== existing) { sound.stop(); sound.destroy(); } });
  let sound = existing;
  if (!sound && !simPaused && isGameAudioReady(scene, LION_DANCE_AUDIO_KEY)) {
    sound = addGameSound(scene, LION_DANCE_AUDIO_KEY, { loop: true, volume: 0 });
    sound.play();
  }
  if (!sound) return;
  scene.lionDanceAudio = { sound };
  sound.setVolume(getLionDanceAudioVolume(scene, audibleSources));
  if (simPaused && sound.isPlaying) sound.pause();
  else if (!simPaused && sound.isPaused) sound.resume();
  else if (!simPaused && !sound.isPlaying) sound.play();
}

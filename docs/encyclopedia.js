// 素材大典 (encyclopedia.html): the game's buses, trams, metro trains, light rail cars, boats and other vehicles, a tab each, every one
// turnable in 3D. The list and the figures come from encyclopedia-data.js (scripts/encyclopedia/build.mjs); three.js loads only
// when the browser has WebGL, and the vehicle's picture from the game stands in until its model is in - and for good if it never is.
// Like the homepage's box: a desktop drag turns it any way, on a phone a drag turns it sideways only (an up/down swipe still
// scrolls the page). Every vehicle of a tab is drawn at one scale, so a 9 m bus looks shorter than a 12 m one -
// but for the boats, 14 to 334 m long: each fills the stage, afloat on a patch of sea.
(() => {
  'use strict';
  const show = document.querySelector('[data-busdex]');
  const list = document.querySelector('[data-busdex-list]');
  if (!show || !list || typeof SITE_VEHICLES === 'undefined' || !SITE_VEHICLES.length) return;
  const stage = show.querySelector('[data-busdex-stage]');
  const poster = show.querySelector('[data-busdex-poster]');
  const status = show.querySelector('[data-busdex-status]');
  const controls = show.querySelector('[data-busdex-controls]');
  const hint = show.querySelector('[data-busdex-hint]');
  const info = show.querySelector('[data-busdex-info]');
  const tabs = document.querySelector('[data-busdex-tabs]');
  const nightButton = show.querySelector('[data-busdex-night]');
  const touch = !!(window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches);
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // the views, the camera's bearing round the bus (0 = facing its front, -90 = its kerb side, with the doors)
  // and its height above the road (degrees)
  const VIEWS = { front: [0, 6], side: [-90, 4], rear: [180, 6], reset: [-36, 14] };
  const PITCH = [1, 62];
  const CATEGORIES = ['bus', 'tram', 'metro', 'lightrail', 'boat', 'other'].filter((id) => SITE_VEHICLES.some((v) => v.category === id));
  // one scale for every vehicle of a tab: the camera's distance fits the longest of them side on, whichever is shown
  const FIT = Object.fromEntries(CATEGORIES.map((id) => {
    const sizes = SITE_VEHICLES.filter((v) => v.category === id).flatMap((v) => v.liveries).map((l) => l.size).filter(Boolean);
    const most = (key, least) => Math.max(least, ...sizes.map((size) => size[key]));
    return [id, { length: most('length', 4) + 0.2, width: most('width', 1.8), height: most('height', 1.5) }];
  }));
  // the saloon lights at night: how high they hang (m), a row a deck; the small traffic has none
  const DECKS = { bus: [1.75, 3.6], tram: [1.6, 3.3], metro: [2.6], lightrail: [2.5], boat: [], other: [] };
  const SEA = { day: 0x2f6f78, night: 0x0c2230 };
  const CACHE = 5;

  const lang = () => (typeof siteCurrentLanguage === 'string' ? siteCurrentLanguage : 'zh-HK');
  const tr = (key, values) => {
    const text = typeof siteT === 'function' ? siteT(`encyclopediaPage.${key}`) : key;
    return String(text).replace(/\{(\w+)\}/g, (_, name) => values?.[name] ?? '');
  };
  const pick = (text) => {
    const l = lang();
    return (l === 'en' ? text?.en : l === 'ja' ? text?.ja : l === 'zh-TW' ? text?.zhTW || text?.zhHant : text?.zhHant) || text?.zhHant || '';
  };
  const element = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
  };

  let chosen = { bus: SITE_VEHICLES[0], livery: 0 };
  let night = false;

  const liveryName = (livery, index) => (livery.part ? tr(`parts.${livery.part}`) : livery.name || String(index + 1));
  const cardStats = (v) => (v.category === 'bus' ? tr('cardStats', { capacity: v.capacity, speed: v.topSpeed })
    : v.year ? tr('cardYear', { capacity: v.capacity, year: v.year }) : v.category === 'boat' ? tr('cardLength', { l: v.liveries[0].size.length }) : v.capacity ? tr('capacityValue', { n: v.capacity }) : v.make || '');

  // ── the tabs ──────────────────────────────────────────────────────────────────
  function renderTabs() {
    tabs.innerHTML = '';
    CATEGORIES.forEach((id) => {
      const on = id === chosen.bus.category;
      const button = element('button', null, tr(`tabs.${id}`));
      button.type = 'button';
      button.id = `busdex-tab-${id}`;
      button.dataset.busdexTab = id;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(on));
      button.setAttribute('aria-controls', 'busdex-panel');
      button.tabIndex = on ? 0 : -1;
      button.append(element('small', null, String(SITE_VEHICLES.filter((v) => v.category === id).length)));
      button.addEventListener('click', () => { if (id !== chosen.bus.category) choose(SITE_VEHICLES.find((v) => v.category === id), 0); });
      tabs.append(button);
    });
  }
  tabs.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = CATEGORIES.indexOf(chosen.bus.category);
    const next = CATEGORIES[(at + step + CATEGORIES.length) % CATEGORIES.length];
    choose(SITE_VEHICLES.find((v) => v.category === next), 0);
    tabs.querySelector('[aria-selected="true"]').focus();
  });

  // ── the tab's list: the bus companies and their buses oldest first; the other traffic by kind ───────
  function renderList() {
    list.innerHTML = '';
    list.setAttribute('aria-labelledby', `busdex-tab-${chosen.bus.category}`);
    const groups = [];
    SITE_VEHICLES.filter((v) => v.category === chosen.bus.category).forEach((bus) => {
      let group = groups.find((entry) => entry.id === bus.group);
      if (!group) groups.push(group = { id: bus.group, buses: [] });
      group.buses.push(bus);
    });
    groups.forEach((group) => {
      const section = element('section', 'busdex-group');
      const title = element('h2', 'busdex-group-title', tr(`groups.${group.id}`));
      title.append(element('small', null, tr('count', { n: group.buses.length })));
      const cards = element('div', 'busdex-cards');
      group.buses.forEach((bus) => {
        const card = element('button', 'busdex-card');
        card.type = 'button';
        card.dataset.bus = bus.id;
        const picture = bus.liveries[0].picture;
        if (picture) {
          const image = element('img');
          image.src = picture;
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          card.append(image);
        }
        card.append(element('b', null, pick(bus.name)), element('span', null, cardStats(bus)));
        if (!bus.liveries.some((livery) => livery.model)) card.append(element('i', 'busdex-badge', tr('handDrawn')));
        card.addEventListener('click', () => {
          choose(bus, 0);
          if (stage.getBoundingClientRect().top < 0) show.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
        cards.append(card);
      });
      section.append(title, cards);
      list.append(section);
    });
    markChosen();
  }

  function markChosen() {
    list.querySelectorAll('.busdex-card').forEach((card) => {
      const on = card.dataset.bus === chosen.bus.id;
      card.classList.toggle('is-on', on);
      card.setAttribute('aria-pressed', String(on));
    });
  }

  // ── the chosen bus: its name, blurb and figures ───────────────────────────────
  function renderInfo() {
    const { bus } = chosen;
    const livery = bus.liveries[chosen.livery];
    info.innerHTML = '';
    info.append(element('span', 'busdex-operator', tr(`groups.${bus.group}`)), element('h2', null, pick(bus.name)));
    if (bus.liveries.length > 1) {
      const row = element('div', 'busdex-liveries');
      row.setAttribute('role', 'group');
      const label = tr(bus.liveries[0].part ? `partsOf.${bus.category}` : 'livery');
      row.setAttribute('aria-label', label);
      row.append(element('span', null, label));
      bus.liveries.forEach((entry, index) => {
        const button = element('button', null, liveryName(entry, index));
        button.type = 'button';
        button.setAttribute('aria-pressed', String(index === chosen.livery));
        button.addEventListener('click', () => choose(bus, index));
        row.append(button);
      });
      info.append(row);
    }
    info.append(element('p', 'busdex-desc', pick(bus.desc)));
    const specs = element('dl', 'busdex-specs');
    const row = (label, value) => specs.append(element('dt', null, label), element('dd', null, value));
    if (bus.make) row(tr('make'), bus.make);
    if (bus.capacity) row(tr('capacity'), tr(bus.category === 'metro' ? 'capacityTrain' : 'capacityValue', { n: bus.capacity.toLocaleString() }));
    if (bus.topSpeed) row(tr('topSpeed'), tr('topSpeedValue', { n: bus.topSpeed }));
    if (bus.price) row(tr('price'), `$${Number(bus.price).toLocaleString()}`);
    if (bus.year) row(tr('year'), tr('yearValue', { n: bus.year }));
    if (bus.axles) row(tr('body'), tr('bodyValue', { length: bus.lengthMetres, axles: bus.axles, decks: bus.decks }));
    if (livery.size) row(tr('size'), tr(bus.category === 'boat' ? 'sizeValueBoat' : ['bus', 'other'].includes(bus.category) ? 'sizeValue' : 'sizeValueRail', { l: livery.size.length.toFixed(2), w: livery.size.width.toFixed(2), h: livery.size.height.toFixed(2) }));
    info.append(specs);
    stage.setAttribute('aria-label', tr('stageLabel', { name: pick(bus.name) }));
    hint.textContent = tr(touch ? 'hintTouch' : 'hint');
    // a boat has a bow and a stern, and no scale to share
    const afloat = bus.category === 'boat';
    const word = (node, key) => { node.dataset.i18n = `encyclopediaPage.${key}`; node.textContent = tr(key); };
    word(controls.querySelector('[data-busdex-view="front"]'), afloat ? 'bow' : 'front');
    word(controls.querySelector('[data-busdex-view="rear"]'), afloat ? 'stern' : 'rear');
    word(document.querySelector('.busdex-scale'), afloat ? 'scaleNoteBoat' : 'scaleNote');
  }

  function choose(bus, liveryIndex) {
    const turned = bus.category !== chosen.bus.category;
    chosen = { bus, livery: Math.max(0, Math.min(bus.liveries.length - 1, liveryIndex)) };
    const hash = `#${bus.id}${chosen.livery ? `:${chosen.livery}` : ''}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
    if (turned) {
      renderTabs();
      renderList();
    } else markChosen();
    renderInfo();
    showLivery();
  }

  function fromHash() {
    const [id, index] = decodeURIComponent(location.hash.slice(1)).split(':');
    // (#tram, #metro...: a tab; anything else a vehicle)
    const bus = SITE_VEHICLES.find((entry) => entry.id === id) || SITE_VEHICLES.find((entry) => entry.category === id);
    return bus ? [bus, Number(index) || 0] : [SITE_VEHICLES[0], 0];
  }

  // ── the stage: the game's picture until the model is in ───────────────────────
  let three = null;
  let threeLoading = null;
  let viewer = null;
  let wanted = null;
  const say = (message) => {
    status.textContent = message || '';
    status.hidden = !message;
  };

  function showLivery() {
    const livery = chosen.bus.liveries[chosen.livery];
    wanted = livery;
    poster.src = livery.picture || '';
    poster.hidden = !livery.picture;
    if (!livery.model) {
      stage.classList.remove('is-live');
      controls.hidden = true;
      hint.hidden = true;
      if (viewer) viewer.clear();
      say(tr('noModel'));
      return;
    }
    if (!webgl()) {
      say(tr('noWebgl'));
      return;
    }
    say(tr('loadingPlain'));
    loadThree().then(() => {
      if (wanted !== livery) return;
      viewer = viewer || createViewer();
      viewer.show(livery, chosen.bus.category);
    }, () => say(tr('failed')));
  }

  let webglState = null;
  function webgl() {
    if (webglState === null) {
      try {
        const canvas = document.createElement('canvas');
        webglState = !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
      } catch {
        webglState = false;
      }
    }
    return webglState;
  }

  function loadThree() {
    if (three) return Promise.resolve(three);
    if (!threeLoading) threeLoading = import(new URL(SITE_MODEL_VIEWER.file, document.baseURI).href).then((module) => (three = module));
    return threeLoading;
  }

  // ── the 3D viewer ─────────────────────────────────────────────────────────────
  function createViewer() {
    const T = three;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    const canvas = renderer.domElement;
    canvas.className = 'busdex-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    stage.append(canvas);

    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
    const sun = new T.DirectionalLight(0xfff4e0, 1.6);
    sun.position.set(6, 12, 8);
    const sky = new T.AmbientLight(0xbfd3ff, 0.15);
    scene.add(sun, sky);
    // the saloon lights at night: warm lamps along each deck, seen through the windows
    const saloon = [-1, 0, 1].flatMap((along) => [0, 1].map((deck) => {
      const lamp = new T.PointLight(0xffe2b0, 0, 4.2, 1.2);
      lamp.userData = { along, deck };
      scene.add(lamp);
      return lamp;
    }));
    let category = CATEGORIES[0];
    let fitted = FIT[category];
    const camera = new T.PerspectiveCamera(26, 1.6, 0.5, 200);
    const target = new T.Vector3();

    // a soft shadow under the bus
    const blobCanvas = document.createElement('canvas');
    blobCanvas.width = blobCanvas.height = 128;
    const g = blobCanvas.getContext('2d');
    const gradient = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(0,0,0,0.62)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.38)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
    const blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(blobCanvas), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.01;
    blob.visible = false;
    scene.add(blob);

    // and the patch of sea a boat floats on, fading out round her; what is under the water shows faintly through it
    const seaCanvas = document.createElement('canvas');
    seaCanvas.width = seaCanvas.height = 128;
    const seaContext = seaCanvas.getContext('2d');
    const patch = seaContext.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 0.94], [0.6, 0.9], [0.8, 0.5], [1, 0]].forEach(([at, a]) => patch.addColorStop(at, `rgba(255,255,255,${a})`));
    seaContext.fillStyle = patch;
    seaContext.fillRect(0, 0, 128, 128);
    const sea = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(seaCanvas), color: SEA.day, transparent: true, depthWrite: false, toneMapped: false }));
    sea.rotation.x = -Math.PI / 2;
    sea.visible = false;
    scene.add(sea);

    const loader = new T.GLTFLoader();
    loader.setMeshoptDecoder(T.MeshoptDecoder);
    const cache = new Map();
    let current = null;
    let shown = null;

    // the camera: bearing and height in degrees, eased towards a target, with a little glide after a drag
    let yaw = VIEWS.reset[0] - 48, pitch = VIEWS.reset[1] + 6;
    let goal = { yaw: VIEWS.reset[0], pitch: VIEWS.reset[1] };
    let spin = 0, dragging = null, lastX = 0, lastY = 0, lastT = 0, frame = 0, previous = 0;
    let distance = 30;

    function fit() {
      const width = stage.clientWidth || 1, height = stage.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const size = fitted;
      target.set(0, size.height * 0.42, 0);
      const vertical = (camera.fov * Math.PI) / 360;
      const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
      distance = Math.max((size.length / 2) / Math.tan(horizontal), (size.height * 0.62) / Math.tan(vertical)) * 1.06 + size.width / 2;
      camera.far = Math.max(200, distance * 2 + size.length);
      camera.updateProjectionMatrix();
      request();
    }

    function place() {
      const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
      camera.position.set(Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y)).multiplyScalar(distance).add(target);
      camera.lookAt(target);
    }

    function step(now) {
      frame = 0;
      const dt = Math.min(0.05, previous ? (now - previous) / 1000 : 0.016);
      previous = now;
      let moving = false;
      if (dragging === null) {
        if (Math.abs(spin) > 0.5) {
          goal.yaw += spin * dt;
          spin *= Math.exp(-dt * 5);
          moving = true;
        } else spin = 0;
        const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
        const dy = goal.yaw - yaw, dp = goal.pitch - pitch;
        if (Math.abs(dy) > 0.05 || Math.abs(dp) > 0.05) {
          yaw += dy * k;
          pitch += dp * k;
          moving = true;
        } else {
          yaw = goal.yaw;
          pitch = goal.pitch;
        }
      }
      place();
      renderer.render(scene, camera);
      if (moving) request();
      else previous = 0;
    }
    function request() {
      if (!frame) frame = requestAnimationFrame(step);
    }

    function turnTo(name) {
      const [y, p] = VIEWS[name];
      spin = 0;
      goal = { yaw: y + Math.round((yaw - y) / 360) * 360, pitch: p };
      request();
    }

    canvas.style.touchAction = 'pan-y';
    stage.addEventListener('pointerdown', (event) => {
      if (!current || dragging !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
      dragging = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      lastT = performance.now();
      spin = 0;
      goal = { yaw, pitch };
      stage.classList.add('is-dragging');
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', (event) => {
      if (event.pointerId !== dragging) return;
      const now = performance.now();
      const turn = (event.clientX - lastX) * 0.45;
      yaw += turn;
      spin = (turn / Math.max(1, now - lastT)) * 1000 * 0.35;
      if (event.pointerType !== 'touch') pitch = Math.max(PITCH[0], Math.min(PITCH[1], pitch + (event.clientY - lastY) * 0.35));
      goal = { yaw, pitch };
      lastX = event.clientX;
      lastY = event.clientY;
      lastT = now;
      request();
    });
    const release = (event) => {
      if (event.pointerId !== dragging) return;
      dragging = null;
      if (performance.now() - lastT > 80 || reduced) spin = 0;
      stage.classList.remove('is-dragging');
      request();
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => stage.addEventListener(name, release));
    stage.addEventListener('keydown', (event) => {
      if (!current) return;
      const keys = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
      if (event.key === 'Home') turnTo('reset');
      else if (keys[event.key]) {
        spin = 0;
        goal = { yaw: goal.yaw + keys[event.key][0], pitch: Math.max(PITCH[0], Math.min(PITCH[1], goal.pitch + keys[event.key][1])) };
        request();
      } else return;
      event.preventDefault();
    });
    controls.querySelectorAll('[data-busdex-view]').forEach((button) => button.addEventListener('click', () => turnTo(button.dataset.busdexView)));

    // night: the room's light down, the bus's own lamps and saloon lights up
    function light() {
      scene.environmentIntensity = night ? 0.12 : 1;
      sun.intensity = night ? 0.12 : 1.6;
      sky.intensity = night ? 0.35 : 0.15;
      sky.color.set(night ? 0x6f86c8 : 0xbfd3ff);
      const length = current?.userData.length || 12;
      saloon.forEach((lamp) => {
        const { span } = shown || {};
        if (category === 'boat' && span) {                 // her own lights on her sides, from just off them
          lamp.intensity = night ? Math.sqrt(span.length) * 3 : 0;
          lamp.distance = span.length * 0.6;
          lamp.position.set(lamp.userData.along * span.length * 0.3, span.height * 0.3, (lamp.userData.deck ? 1 : -1) * span.width);
          return;
        }
        const height = DECKS[category][lamp.userData.deck];
        lamp.intensity = night && height ? 3.2 : 0;
        lamp.distance = 4.2;
        lamp.position.set(lamp.userData.along * length * 0.27, height || 0, 0);
      });
      if (current) current.traverse((node) => {
        (Array.isArray(node.material) ? node.material : node.material ? [node.material] : []).forEach((material) => {
          if (!material.emissive || material.emissive.getHex() === 0) return;
          if (material.userData.night != null) {            // a boat's lamps: out by day
            material.emissiveIntensity = night ? material.userData.night : 0;
            return;
          }
          material.userData.dayGlow ??= material.emissiveIntensity;
          material.emissiveIntensity = material.userData.dayGlow * (night ? 4 : 1);
        });
      });
      sea.material.color.set(night ? SEA.night : SEA.day);
      stage.classList.toggle('is-night', night);
      request();
    }
    nightButton.addEventListener('click', () => {
      night = !night;
      nightButton.setAttribute('aria-pressed', String(night));
      light();
    });

    function dispose(model) {
      model.traverse((node) => {
        node.geometry?.dispose();
        (Array.isArray(node.material) ? node.material : node.material ? [node.material] : []).forEach((material) => {
          Object.values(material).forEach((value) => value?.isTexture && value.dispose());
          material.dispose();
        });
      });
    }

    function load(livery) {
      if (cache.has(livery.model)) {
        const entry = cache.get(livery.model);
        cache.delete(livery.model);
        cache.set(livery.model, entry);
        return entry;
      }
      const entry = new Promise((resolve, reject) => {
        loader.load(new URL(livery.model, document.baseURI).href, (gltf) => {
          const model = gltf.scene;
          const box = new T.Box3().setFromObject(model);
          const centre = box.getCenter(new T.Vector3());
          model.position.set(-centre.x, livery.span ? 0 : -box.min.y, -centre.z);     // (a boat's y = 0 is the waterline)
          const pivot = new T.Group();
          pivot.add(model);
          const [fx, fz] = livery.front || [1, 0];
          pivot.rotation.y = Math.atan2(fz, fx);
          pivot.userData.length = livery.size?.length || 12;
          resolve(pivot);
        }, (event) => {
          const total = event.total || livery.bytes;
          if (wanted === livery && total) say(tr('loading', { p: Math.min(99, Math.round((event.loaded / total) * 100)) }));
        }, reject);
      });
      cache.set(livery.model, entry);
      while (cache.size > CACHE) {
        const [key, old] = cache.entries().next().value;
        cache.delete(key);
        old.then((model) => { if (model !== current) dispose(model); }, () => {});
      }
      entry.catch(() => cache.delete(livery.model));
      return entry;
    }

    const resize = () => fit();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);
    fit();

    return {
      show(livery, kind) {
        shown = livery;
        const size = livery.span || FIT[kind];
        if (kind !== category || size !== fitted) {              // another tab, another scale; another boat, hers
          category = kind;
          fitted = size;
          if (current) scene.remove(current);
          current = null;
          blob.visible = sea.visible = false;
          stage.classList.remove('is-live');
          fit();
        }
        load(livery).then((model) => {
          if (shown !== livery) return;
          if (current) scene.remove(current);
          current = model;
          scene.add(model);
          const size = livery.size || { length: 12, width: 2.5 };
          blob.scale.set(size.length * 1.18, Math.min(size.width, 3.2) * 2.1, 1);
          blob.visible = !livery.span;
          sea.visible = !!livery.span;
          if (livery.span) sea.scale.setScalar(Math.hypot(livery.span.length, livery.span.width) * 1.5);
          light();
          stage.classList.add('is-live');
          controls.hidden = false;
          hint.hidden = false;
          say('');
          request();
        }, () => { if (shown === livery) say(tr('failed')); });
      },
      clear() {
        shown = null;
        if (current) scene.remove(current);
        current = null;
        blob.visible = sea.visible = false;
        request();
      },
    };
  }

  function renderAll() {
    renderTabs();
    renderList();
    renderInfo();
    if (!status.hidden) {
      const livery = chosen.bus.liveries[chosen.livery];
      if (!livery.model) say(tr('noModel'));
      else if (!webgl()) say(tr('noWebgl'));
    }
  }

  const [bus, index] = fromHash();
  chosen = { bus, livery: Math.max(0, Math.min(bus.liveries.length - 1, index)) };
  const start = () => {
    renderAll();
    showLivery();
  };
  document.addEventListener('sitelanguagechange', renderAll);
  window.addEventListener('hashchange', () => {
    const [next, nextIndex] = fromHash();
    if (next !== chosen.bus || nextIndex !== chosen.livery) choose(next, nextIndex);
  });
  // after i18n.js's own DOMContentLoaded handler, which picks the language
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start);
})();

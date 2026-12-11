// The homepage's game box, turnable in 3D (CSS 3D transforms, no WebGL). The flat box.webp stays until
// all six faces have loaded, and stays for good if any fails or the browser has no preserve-3d.
// Box 21 x 28 x 5.5 cm. Desktop drags turn it any way; on a phone a drag turns it sideways only, so an
// up/down swipe still scrolls the page.
(() => {
  'use strict';
  const host = document.querySelector('.hs-hero .hs-box');
  if (!host || !host.querySelector('img') || !window.CSS || !CSS.supports('transform-style', 'preserve-3d')) return;
  const FACES = ['front', 'back', 'left', 'right', 'top', 'bottom'];
  const BOX = { w: 21, h: 28, d: 5.5 };
  const REST = { x: -9, y: -22 };
  const base = new URL('assets/site/box-3d/', document.currentScript.src);
  const urls = FACES.map(name => new URL(`${name}.webp`, base).href);
  const siteText = (key, fallback) => {
    const text = typeof siteT === 'function' ? siteT(key) : key;
    return text === key ? fallback : text;
  };

  Promise.all(urls.map(src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = reject;
    img.src = src;
  }))).then(init, () => {});

  function init() {
    const stage = document.createElement('div');
    stage.className = 'hs-box-3d-stage';
    stage.tabIndex = 0;
    stage.setAttribute('role', 'img');
    stage.dataset.i18nAttr = 'aria-label:home.box3dLabel';
    stage.setAttribute('aria-label', siteText('home.box3dLabel', '香城模擬器遊戲盒'));
    const model = document.createElement('div');
    model.className = 'hs-box-3d-model';
    FACES.forEach((name, i) => {
      const face = document.createElement('div');
      face.className = `hs-box-3d-face is-${name}`;
      face.style.backgroundImage = `url("${urls[i]}")`;
      model.append(face);
    });
    stage.append(model);

    let x = REST.x, y = REST.y, dragging = null, lastX = 0, lastY = 0;
    const draw = () => { model.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`; };
    const tilt = value => Math.max(-85, Math.min(85, value));
    const turnTo = (nx, ny) => {
      model.classList.add('is-easing');
      x = nx;
      y = ny + Math.round((y - ny) / 360) * 360; // the shorter way round
      draw();
    };
    model.addEventListener('transitionend', () => model.classList.remove('is-easing'));

    const controls = document.createElement('div');
    controls.className = 'hs-box-3d-controls';
    [['front', 0, 0], ['back', 0, 180], ['reset', REST.x, REST.y]].forEach(([name, nx, ny]) => {
      const button = document.createElement('button');
      button.type = 'button';
      const key = `home.box3d${name[0].toUpperCase()}${name.slice(1)}`;
      button.dataset.i18n = key;
      button.textContent = siteText(key, name);
      button.addEventListener('click', () => turnTo(nx, ny));
      controls.append(button);
    });
    const hint = document.createElement('p');
    hint.className = 'hs-box-3d-hint';
    const touch = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
    hint.dataset.i18n = touch ? 'home.box3dHintTouch' : 'home.box3dHint';
    hint.textContent = siteText(hint.dataset.i18n, '');

    stage.addEventListener('pointerdown', event => {
      if (dragging !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
      dragging = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      model.classList.remove('is-easing');
      stage.classList.add('is-dragging');
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', event => {
      if (event.pointerId !== dragging) return;
      y += (event.clientX - lastX) * 0.65;
      if (event.pointerType !== 'touch') x = tilt(x - (event.clientY - lastY) * 0.65);
      lastX = event.clientX;
      lastY = event.clientY;
      draw();
    });
    const release = event => {
      if (event.pointerId !== dragging) return;
      dragging = null;
      stage.classList.remove('is-dragging');
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => stage.addEventListener(name, release));
    stage.addEventListener('keydown', event => {
      const step = 15;
      if (event.key === 'ArrowLeft') y -= step;
      else if (event.key === 'ArrowRight') y += step;
      else if (event.key === 'ArrowUp') x = tilt(x + step);
      else if (event.key === 'ArrowDown') x = tilt(x - step);
      else if (event.key === 'Home') { turnTo(REST.x, REST.y); event.preventDefault(); return; }
      else return;
      event.preventDefault();
      draw();
    });

    const size = () => {
      const w = stage.clientWidth * 0.73;
      model.style.setProperty('--b-w', `${w}px`);
      model.style.setProperty('--b-h', `${w * BOX.h / BOX.w}px`);
      model.style.setProperty('--b-d', `${w * BOX.d / BOX.w}px`);
    };
    host.append(stage, controls, hint);
    host.classList.add('hs-box-3d-ready');
    size();
    draw();
    if (window.ResizeObserver) new ResizeObserver(size).observe(stage);
    else window.addEventListener('resize', size);
  }
})();

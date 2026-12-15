// Движок мини-игры: меню -> сцены -> диалог -> финальная карточка.

(function () {
  const W = 320, H = 180;
  const GROUND_Y = 116;          // линия пола в сценах (над окном диалога)
  const MENU_GROUND = 150;       // линия пола в меню и на карточке
  const YARD_DOORS = [58, 246];  // x левого и правого подъезда во дворе
  const FONT = '"Press Start 2P", monospace';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- масштабирование под окно ----------
  // Логика и координаты — в сцене 320x180. Холст же имеет размер экрана (в физических
  // пикселях), кратный 320x180: фон и UI рисуются блоками S x S, а персонажи из PNG
  // берутся из полноразмерного оригинала и уменьшаются под экран без ступенчатого размытия.
  let S = 1;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    S = Math.max(1, Math.floor(Math.min(window.innerWidth * dpr / W, window.innerHeight * dpr / H)));
    canvas.width = W * S;
    canvas.height = H * S;
    canvas.style.width = (W * S / dpr) + 'px';
    canvas.style.height = (H * S / dpr) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- картинки (фоны и спрайты из PNG) ----------
  const IMAGES = {};   // path -> HTMLImageElement
  function loadImages(paths) {
    return Promise.all(paths.filter(Boolean).map(p => new Promise(res => {
      const img = new Image();
      img.onload = () => { IMAGES[p] = img; res(); };
      img.onerror = () => { console.warn('не загрузилась картинка', p); res(); };
      img.src = p;
    })));
  }
  function bgConf(name) { return (typeof BACKGROUNDS !== 'undefined' && BACKGROUNDS[name]) || {}; }
  function groundY() { return state.mode === 'play' ? (bgConf(state.bg).ground || GROUND_Y) : MENU_GROUND; }
  // масштаб персонажа по его y: у дальней линии farScale, у ближней 1
  function depthScale(y) {
    const p = bgConf(state.bg).perspective;
    if (!p || state.mode !== 'play') return 1;
    const t = Math.max(0, Math.min(1, (y - p.far) / (p.near - p.far)));
    const nearScale = p.nearScale || 1;
    return p.farScale + (nearScale - p.farScale) * t;
  }

  // ---------- состояние ----------
  const state = {
    mode: 'menu',          // 'menu' | 'play' | 'card'
    t: 0,                  // время, сек
    step: -1,              // индекс в SCRIPT
    bg: 'park',
    fade: 0,               // 0..1 затемнение
    fadeDir: 0,            // -1 проявление, 1 затемнение
    actors: {},            // who -> { x, targetX, dir, walking, animT }
    dialog: null,          // { who, text, shown, done }
    choice: null,          // { who, text, options, idx }
    waiting: null,         // колбэк после завершения анимации
    walk: null,            // { t, duration, scroll, speed } — прогулка с прокруткой фона
    hover: null,
  };

  // ---------- вспомогательные ----------
  function rnd(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function text(str, x, y, size, color, align) {
    ctx.font = size + 'px ' + FONT;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function wrap(str, size, maxW) {
    ctx.font = size + 'px ' + FONT;
    const words = str.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawSprite(frame, palette, x, y, flip) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) { ctx.scale(-1, 1); ctx.translate(-frame[0].length, 0); }
    for (let r = 0; r < frame.length; r++) {
      const row = frame[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        ctx.fillStyle = palette[ch] || '#f0f';
        ctx.fillRect(c, r, 1, 1);
      }
    }
    ctx.restore();
  }

  // ---------- фоны ----------
  const BG = {
    park(t) {
      // небо
      ctx.fillStyle = '#6fc1ff'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#9ad8ff'; ctx.fillRect(0, 50, W, 36);
      // солнце
      ctx.fillStyle = '#ffe66d'; ctx.fillRect(260, 20, 16, 16);
      ctx.fillRect(264, 16, 8, 24); ctx.fillRect(256, 24, 24, 8);
      // облака (плывут)
      const r = rnd(7);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {
        const cx = ((r() * 400 + t * (6 + i * 2)) % (W + 60)) - 40;
        const cy = 15 + r() * 40;
        ctx.fillRect(cx, cy, 24, 6); ctx.fillRect(cx + 6, cy - 4, 14, 4); ctx.fillRect(cx - 4, cy + 2, 32, 4);
      }
      // холмы
      ctx.fillStyle = '#4caf50';
      for (let x = 0; x < W; x += 2) {
        const h = 18 + Math.sin(x / 28) * 8 + Math.sin(x / 9) * 2;
        ctx.fillRect(x, 84 - h, 2, h + 10);
      }
      ctx.fillStyle = '#3d8f41'; ctx.fillRect(0, 86, W, 40);
      // деревья
      const tr = rnd(3);
      for (let i = 0; i < 6; i++) {
        const x = 10 + i * 55 + tr() * 20;
        ctx.fillStyle = '#6d4c2f'; ctx.fillRect(x + 6, 66, 4, 22);
        ctx.fillStyle = '#2e7d32'; ctx.fillRect(x, 54, 16, 16); ctx.fillRect(x + 3, 46, 10, 10);
        ctx.fillStyle = '#43a047'; ctx.fillRect(x + 2, 52, 6, 6);
      }
      // земля
      ctx.fillStyle = '#8d6e3c'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#a3804a';
      for (let x = 0; x < W; x += 16) ctx.fillRect(x + ((x / 16) % 2) * 8, GROUND_Y + 6, 6, 2);
    },

    // Двор жилого дома (по фото): П-образный дом, два подъезда, ёлки, плитка
    yard(t, doorsOpen) {
      const TOP = 4, GF = 96, FH = 10;         // крыша, верх цоколя, высота этажа
      const open = doorsOpen || [];
      ctx.fillStyle = '#a9ddff'; ctx.fillRect(0, 0, W, H);

      // --- боковые крылья (слева 0..100, справа 220..320) ---
      const wing = (x0, w, mirror) => {
        for (let i = 0; i < 9; i++) {
          const y = TOP + i * FH;
          const lower = i >= 6;
          // стена
          ctx.fillStyle = lower ? '#7a3e22' : '#ece8dc';
          ctx.fillRect(x0, y, w, FH);
          // балконная полоса (оранжевая/кирпичная) с перилами
          ctx.fillStyle = lower ? '#a0522d' : '#d08a3c';
          ctx.fillRect(x0, y + 5, w, 5);
          ctx.fillStyle = lower ? '#d9b48a' : '#fff1d0';
          for (let rx = x0 + 1; rx < x0 + w; rx += 3) ctx.fillRect(rx, y + 5, 1, 4);
          ctx.fillRect(x0, y + 4, w, 1);
          // окна
          ctx.fillStyle = '#2c4a6e';
          for (let wx = x0 + 6; wx < x0 + w - 6; wx += 14) ctx.fillRect(wx, y + 1, 5, 3);
          // тень внутреннего угла
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(mirror ? x0 : x0 + w - 10, y, 10, FH);
        }
      };
      wing(0, 100, false);
      wing(220, 100, true);

      // --- центральное крыло 100..220 ---
      for (let i = 0; i < 9; i++) {
        const y = TOP + i * FH;
        const lower = i >= 6;
        ctx.fillStyle = lower ? '#8a4a2a' : '#f3f0e6';
        ctx.fillRect(100, y, 120, FH);
        // колонки окон
        ctx.fillStyle = '#2c4a6e';
        [108, 124, 186, 202].forEach(wx => ctx.fillRect(wx, y + 2, 6, 6));
        // центральные балконы
        ctx.fillStyle = lower ? '#a0522d' : '#d08a3c';
        ctx.fillRect(144, y + 4, 32, 6);
        ctx.fillStyle = '#2c4a6e'; ctx.fillRect(152, y + 1, 5, 4); ctx.fillRect(163, y + 1, 5, 4);
        ctx.fillStyle = lower ? '#d9b48a' : '#fff1d0';
        for (let rx = 145; rx < 176; rx += 3) ctx.fillRect(rx, y + 5, 1, 4);
        ctx.fillRect(144, y + 4, 32, 1);
        // белые пилоны по краям центра
        ctx.fillStyle = '#ffffff'; ctx.fillRect(100, y, 3, FH); ctx.fillRect(217, y, 3, FH);
      }
      // козырёк над цоколем
      ctx.fillStyle = '#3c424e'; ctx.fillRect(0, GF - 2, W, 2);

      // --- цоколь: тёмный первый этаж ---
      ctx.fillStyle = '#2a2f3a'; ctx.fillRect(0, GF, W, GROUND_Y - GF);
      ctx.fillStyle = '#3a404d';
      for (let x = 0; x < W; x += 28) ctx.fillRect(x + 6, GF + 4, 10, 8);  // окна цоколя
      // подъезды
      YARD_DOORS.forEach((dx, i) => {
        ctx.fillStyle = '#1c1f27'; ctx.fillRect(dx - 2, GF + 1, 20, GROUND_Y - GF - 1);
        if (open[i]) {
          ctx.fillStyle = '#b9b6ac'; ctx.fillRect(dx, GF + 3, 16, GROUND_Y - GF - 3); // свет в подъезде
          ctx.fillStyle = '#5a6170'; ctx.fillRect(dx + 14, GF + 3, 3, GROUND_Y - GF - 3); // створка
        } else {
          ctx.fillStyle = '#5a6170'; ctx.fillRect(dx, GF + 3, 16, GROUND_Y - GF - 3);
          ctx.fillStyle = '#8fb2d6'; ctx.fillRect(dx + 3, GF + 5, 4, 7); ctx.fillRect(dx + 9, GF + 5, 4, 7);
          ctx.fillStyle = '#c9ccd2'; ctx.fillRect(dx + 11, GF + 12, 2, 1);
        }
        ctx.fillStyle = '#ffe9a8'; ctx.fillRect(dx + 6, GF - 1, 4, 1); // лампочка над дверью
      });

      // --- ёлки у фасада ---
      const spruce = (x, base, h, c1, c2) => {
        ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 1, base - 4, 2, 4);
        for (let r = 0; r < h; r++) {
          const w = 2 + Math.floor((r % 12) * 0.9);
          ctx.fillStyle = (r % 12) < 6 ? c1 : c2;
          ctx.fillRect(x - Math.floor(w / 2), base - h + r, w, 1);
        }
      };
      spruce(18, GROUND_Y + 10, 46, '#7fb0a0', '#4f8a78');
      spruce(32, GROUND_Y + 8, 34, '#7fb0a0', '#4f8a78');
      spruce(300, GROUND_Y + 10, 44, '#7fb0a0', '#4f8a78');
      spruce(286, GROUND_Y + 8, 30, '#7fb0a0', '#4f8a78');

      // --- фонари ---
      [46, 274].forEach(lx => {
        ctx.fillStyle = '#9aa0a8'; ctx.fillRect(lx, GROUND_Y - 36, 1, 38);
        ctx.fillRect(lx, GROUND_Y - 36, 5, 1);
        ctx.fillStyle = '#fff3b0'; ctx.fillRect(lx + 3, GROUND_Y - 35, 3, 2);
      });

      // --- двор: плитка ---
      ctx.fillStyle = '#8d9199'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#7a7e86';
      for (let y = GROUND_Y; y < H; y += 8) {
        ctx.fillRect(0, y, W, 1);
        const off = ((y - GROUND_Y) / 8) % 2 ? 8 : 0;
        for (let x = off; x < W; x += 16) ctx.fillRect(x, y, 1, 8);
      }
      // проезд в центре со стрелками
      ctx.fillStyle = '#a3a7ad'; ctx.fillRect(118, GROUND_Y + 6, 84, H);
      ctx.fillStyle = '#e8e8e8';
      for (let y = GROUND_Y + 10; y < H; y += 10) ctx.fillRect(159, y, 2, 5);
      ctx.fillRect(136, GROUND_Y + 22, 1, 1); ctx.fillRect(135, GROUND_Y + 23, 3, 1); ctx.fillRect(134, GROUND_Y + 24, 5, 1);
      ctx.fillRect(184, GROUND_Y + 22, 1, 1); ctx.fillRect(183, GROUND_Y + 23, 3, 1); ctx.fillRect(182, GROUND_Y + 24, 5, 1);
      // газоны по краям
      ctx.fillStyle = '#4b4b4b'; ctx.fillRect(0, GROUND_Y + 18, 50, 14); ctx.fillRect(270, GROUND_Y + 18, 50, 14);
      ctx.fillStyle = '#5aa04a'; ctx.fillRect(0, GROUND_Y + 19, 48, 12); ctx.fillRect(272, GROUND_Y + 19, 48, 12);
    },

    // Улица днём, прокручивается: scroll — смещение в px (персонажи идут вправо)
    street(t, scroll) {
      const sc = scroll || 0;
      const G = GROUND_Y;
      // небо и солнце
      ctx.fillStyle = '#a9ddff'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c9ecff'; ctx.fillRect(0, 40, W, 30);
      ctx.fillStyle = '#ffe66d'; ctx.fillRect(270, 14, 14, 14); ctx.fillRect(273, 11, 8, 20); ctx.fillRect(267, 17, 20, 8);
      // облака (медленный параллакс)
      const r1 = rnd(5);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) {
        const cx = ((r1() * 500 - sc * 0.15 - i * 90) % 520 + 520) % 520 - 60;
        const cy = 12 + r1() * 36;
        ctx.fillRect(cx, cy, 26, 6); ctx.fillRect(cx + 6, cy - 4, 14, 4); ctx.fillRect(cx - 4, cy + 2, 34, 4);
      }
      // дальние дома (параллакс 0.4)
      const far = rnd(21);
      const period = 480;
      for (let k = -1; k <= 1; k++) {
        let x = 0;
        const rr = rnd(21);
        while (x < period) {
          const w = 24 + Math.floor(rr() * 30), h = 30 + Math.floor(rr() * 40);
          const sx = x + k * period - ((sc * 0.4) % period);
          ctx.fillStyle = rr() > 0.5 ? '#c9b8a8' : '#b8c2cc';
          ctx.fillRect(sx, G - 30 - h, w, h + 30);
          ctx.fillStyle = '#6d7f94';
          for (let wy = G - 26 - h; wy < G - 34; wy += 9)
            for (let wx = sx + 4; wx < sx + w - 4; wx += 8) ctx.fillRect(wx, wy, 3, 4);
          x += w + 4;
        }
      }
      // ближние фасады с витринами (параллакс 1)
      const nearP = 400;
      for (let k = -1; k <= 1; k++) {
        const rr = rnd(33);
        let x = 0;
        while (x < nearP) {
          const w = 40 + Math.floor(rr() * 40);
          const sx = x + k * nearP - (sc % nearP);
          const col = ['#e8d5b5', '#d9a66a', '#c96f4a', '#efe6d6'][Math.floor(rr() * 4)];
          ctx.fillStyle = col; ctx.fillRect(sx, G - 70, w, 46);
          // окна второго этажа
          ctx.fillStyle = '#2c4a6e';
          for (let wx = sx + 6; wx < sx + w - 8; wx += 14) ctx.fillRect(wx, G - 64, 7, 9);
          // витрина и дверь
          ctx.fillStyle = '#3d2b1f'; ctx.fillRect(sx, G - 46, w, 22);
          ctx.fillStyle = '#8fc5e8'; ctx.fillRect(sx + 4, G - 42, w - 22, 16);
          ctx.fillStyle = '#5a4030'; ctx.fillRect(sx + w - 14, G - 42, 9, 18);
          // маркиза
          ctx.fillStyle = rr() > 0.5 ? '#d8365a' : '#2f8f6b';
          ctx.fillRect(sx + 2, G - 48, w - 4, 4);
          x += w + 2;
        }
      }
      // тротуар
      ctx.fillStyle = '#b9b5ad'; ctx.fillRect(0, G - 24, W, 24 + 4);
      ctx.fillStyle = '#a39f97';
      for (let x = -((sc) % 16); x < W; x += 16) ctx.fillRect(x, G - 24, 1, 28);
      ctx.fillRect(0, G - 12, W, 1);
      // деревья и фонари на тротуаре
      for (let k = -1; k <= 1; k++) {
        for (let i = 0; i < 2; i++) {
          const tx = i * 200 + 60 + k * nearP - (sc % nearP);
          ctx.fillStyle = '#6d4c2f'; ctx.fillRect(tx, G - 46, 4, 26);
          ctx.fillStyle = '#3f9142'; ctx.fillRect(tx - 8, G - 62, 20, 18); ctx.fillRect(tx - 4, G - 70, 12, 10);
          ctx.fillStyle = '#5fb55f'; ctx.fillRect(tx - 5, G - 60, 7, 6);
          const lx = tx + 100;
          ctx.fillStyle = '#9aa0a8'; ctx.fillRect(lx, G - 58, 2, 38); ctx.fillRect(lx, G - 58, 7, 2);
          ctx.fillStyle = '#fff3b0'; ctx.fillRect(lx + 5, G - 57, 4, 3);
        }
      }
      // бордюр и дорога
      ctx.fillStyle = '#7d7a72'; ctx.fillRect(0, G + 2, W, 3);
      ctx.fillStyle = '#4a4a52'; ctx.fillRect(0, G + 5, W, H - G - 5);
      ctx.fillStyle = '#e8e8e8';
      for (let x = -((sc * 1.3) % 32); x < W; x += 32) ctx.fillRect(x, G + 18, 16, 2);
    },

    sunset(t) {
      const bands = ['#2d1b4e', '#6a2c70', '#b83b5e', '#f08a5d', '#f9c74f'];
      bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 22, W, 22); });
      ctx.fillStyle = '#f9c74f'; ctx.fillRect(0, 110, W, 10);
      // солнце садится
      ctx.fillStyle = '#ffd166'; ctx.fillRect(140, 70, 40, 24);
      ctx.fillRect(148, 64, 24, 6);
      // силуэт города
      const r = rnd(11);
      ctx.fillStyle = '#1b1430';
      let x = 0;
      while (x < W) {
        const w = 12 + Math.floor(r() * 24);
        const h = 20 + Math.floor(r() * 60);
        ctx.fillRect(x, 100 - h, w, h + 40);
        // окна
        ctx.fillStyle = '#ffe66d';
        for (let wy = 104 - h; wy < 96; wy += 8)
          for (let wx = x + 3; wx < x + w - 3; wx += 6)
            if (r() > 0.4) ctx.fillRect(wx, wy, 2, 3);
        ctx.fillStyle = '#1b1430';
        x += w + 2 + Math.floor(r() * 6);
      }
      // набережная
      ctx.fillStyle = '#2a2140'; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#3b2f5c';
      for (let i = 0; i < W; i += 20) ctx.fillRect(i, GROUND_Y, 10, 2);
    },

    night(t, ground) {
      const G = ground || GROUND_Y;
      ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#131a3d'; ctx.fillRect(0, 90, W, 50);
      // звёзды мерцают
      const r = rnd(42);
      for (let i = 0; i < 70; i++) {
        const sx = Math.floor(r() * W), sy = Math.floor(r() * 110);
        const tw = (Math.sin(t * 3 + i) + 1) / 2;
        ctx.fillStyle = tw > 0.5 ? '#ffffff' : '#8fa3ff';
        ctx.fillRect(sx, sy, 1, 1);
      }
      // луна
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(250, 22, 20, 20); ctx.fillRect(254, 18, 12, 28); ctx.fillRect(246, 26, 28, 12);
      ctx.fillStyle = '#0b1026'; ctx.fillRect(258, 22, 16, 16); ctx.fillRect(262, 18, 10, 24);
      // гирлянда
      for (let x = 0; x < W; x += 8) {
        const y = 60 + Math.sin(x / 30) * 6;
        ctx.fillStyle = '#333a5c'; ctx.fillRect(x, y, 8, 1);
        const colors = ['#ff5c8a', '#ffd166', '#06d6a0', '#5aa9ff'];
        const on = Math.floor(t * 2 + x / 8) % 2 === 0;
        ctx.fillStyle = on ? colors[(x / 8) % 4] : '#444';
        ctx.fillRect(x + 3, y + 1, 2, 3);
      }
      // земля
      ctx.fillStyle = '#1c2340'; ctx.fillRect(0, G, W, H - G);
      ctx.fillStyle = '#28315a';
      for (let i = 0; i < W; i += 24) ctx.fillRect(i + 4, G + 8, 12, 2);
    },
  };

  // ---------- UI-рамки ----------
  function panel(x, y, w, h, fill, border) {
    ctx.fillStyle = border || '#ffffff';
    ctx.fillRect(x + 2, y, w - 4, h); ctx.fillRect(x, y + 2, w, h - 4);
    ctx.fillStyle = fill || '#1a1a2e';
    ctx.fillRect(x + 4, y + 2, w - 8, h - 4); ctx.fillRect(x + 2, y + 4, w - 4, h - 8);
  }

  // ---------- сценарий ----------
  function findLabel(name) {
    return SCRIPT.findIndex(s => s.type === 'label' && s.name === name);
  }

  function next() {
    state.dialog = null;
    state.choice = null;
    state.walk = null;
    state.step++;
    runStep();
  }

  function runStep() {
    const s = SCRIPT[state.step];
    if (!s) { state.mode = 'card'; return; }
    switch (s.type) {
      case 'label': next(); break;
      case 'scene': startScene(s); break;
      case 'walk': startWalk(s); break;
      case 'move': startMove(s); break;
      case 'cut':  startWalk(Object.assign({ actors: [] }, s)); break;
      case 'say':
        state.dialog = { who: s.who, text: s.text, shown: 0, done: false };
        break;
      case 'choice':
        state.choice = { who: s.who, text: s.text, options: s.options, idx: 0 };
        break;
      case 'end':
        state.fadeDir = 1;
        state.waiting = () => { state.mode = 'card'; state.fadeDir = -1; };
        break;
    }
  }

  // Прогулка: персонажи шагают на месте, фон прокручивается, через duration секунд — дальше
  function startWalk(s) {
    const setup = () => {
      state.bg = s.bg;
      state.actors = {};
      const g = bgConf(s.bg).ground || GROUND_Y;
      for (const e of (s.actors || [])) {
        state.actors[e.who] = { x: e.x, y: e.y != null ? e.y : g, targetX: e.x, targetY: e.y != null ? e.y : g,
          dir: s.dir || 1, walking: true, inPlace: true, animT: 0 };
      }
      state.walk = { t: 0, duration: s.duration || 4, scroll: 0, speed: s.speed || 40 };
      state.fadeDir = -1;
    };
    state.fadeDir = 1;
    state.waiting = setup;
  }

  function endWalk() {
    state.walk = null;
    for (const who in state.actors) { state.actors[who].walking = false; state.actors[who].inPlace = false; }
    next();
  }

  // Маршрут по точкам, который актёры проходят синхронно за заданное время:
  // доля пути у всех одинаковая в каждый момент, поэтому пара идёт вровень.
  function setRoute(a, pts) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      seg.push(L); total += L;
    }
    a.route = { pts, seg, total };
    a.path = [];
    a.targetX = pts[pts.length - 1].x; a.targetY = pts[pts.length - 1].y;
  }
  function routePos(a, p) {
    const r = a.route;
    let d = p * r.total;
    for (let i = 0; i < r.seg.length; i++) {
      const P = r.pts[i], Q = r.pts[i + 1];
      if (d <= r.seg[i] || i === r.seg.length - 1) {
        const k = r.seg[i] ? Math.min(1, d / r.seg[i]) : 1;
        a.x = P.x + (Q.x - P.x) * k; a.y = P.y + (Q.y - P.y) * k;
        if (Q.x !== P.x) a.dir = Q.x > P.x ? 1 : -1;
        return;
      }
      d -= r.seg[i];
    }
  }
  // { type: 'move', duration, actors: [{ who, to: [[x,y], ...] }] } — пройти дальше по сцене
  function startMove(s) {
    const g = groundY();
    const pt = v => Array.isArray(v) ? { x: v[0], y: v[1] } : { x: v, y: g };
    for (const e of s.actors) {
      const a = state.actors[e.who];
      if (!a) continue;
      const pts = (Array.isArray(e.to) && Array.isArray(e.to[0]) ? e.to : [e.to]).map(pt);
      setRoute(a, [{ x: a.x, y: a.y }, ...pts]);
      a.walking = true; a.animT = 0;
    }
    state.sync = { t: 0, duration: s.duration || 3 };
    state.waiting = () => next();
  }

  function startScene(s) {
    const setup = () => {
      state.bg = s.bg;
      state.actors = {};
      const g = bgConf(s.bg).ground || GROUND_Y;
      const pt = v => Array.isArray(v) ? { x: v[0], y: v[1] } : { x: v, y: g };
      for (const e of (s.enter || [])) {
        const from = e.at != null ? pt(e.at) : { x: e.from === 'left' ? -20 : W + 8, y: g };
        const isPath = Array.isArray(e.to) && Array.isArray(e.to[0]);
        const pts = (isPath ? e.to : [e.to]).map(pt);
        const to = pts[0];
        state.actors[e.who] = { x: from.x, y: from.y, targetX: to.x, targetY: to.y, path: pts.slice(1),
          dir: to.x >= from.x ? 1 : -1, walking: true, animT: 0 };
        if (s.duration) setRoute(state.actors[e.who], [from, ...pts]);
      }
      if (s.duration) state.sync = { t: 0, duration: s.duration };
      state.fadeDir = -1;
      state.waiting = () => {
        state.waiting = () => next();   // ждём, пока все дойдут
      };
    };
    if (state.step === 0 || state.fade <= 0) {
      if (state.step === 0) { state.fade = 1; setup(); }
      else { state.fadeDir = 1; state.waiting = setup; }
    } else {
      setup();
    }
  }

  // ---------- ввод ----------
  function advance() {
    if (state.mode === 'menu') {
      state.mode = 'play';
      state.step = -1;
      state.fade = 1;
      next();
      return;
    }
    if (state.mode === 'card') {
      state.mode = 'menu';
      return;
    }
    if (state.fadeDir !== 0) return;
    if (state.walk) { endWalk(); return; }
    if (state.dialog) {
      if (!state.dialog.done) { state.dialog.shown = state.dialog.text.length; state.dialog.done = true; }
      else next();
      return;
    }
    if (state.choice) {
      const opt = state.choice.options[state.choice.idx];
      const target = findLabel(opt.goto);
      state.choice = null;
      if (target >= 0) { state.step = target; next(); } else next();
    }
  }

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  function choiceRects() {
    if (!state.choice) return [];
    const n = state.choice.options.length;
    const cy = boxOnTop() ? 14 : 96;
    return state.choice.options.map((o, i) => ({ x: 60, y: cy + 22 + i * 18, w: 200, h: 14, i }));
  }

  canvas.addEventListener('mousemove', e => {
    const p = canvasPos(e);
    state.hover = p;
    const rects = choiceRects();
    for (const r of rects) if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) state.choice.idx = r.i;
  });

  canvas.addEventListener('click', e => {
    const p = canvasPos(e);
    if (state.choice) {
      const rects = choiceRects();
      for (const r of rects) if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { state.choice.idx = r.i; advance(); return; }
      return;
    }
    advance();
  });

  window.addEventListener('keydown', e => {
    if (state.choice) {
      if (e.key === 'ArrowUp') state.choice.idx = (state.choice.idx + state.choice.options.length - 1) % state.choice.options.length;
      if (e.key === 'ArrowDown') state.choice.idx = (state.choice.idx + 1) % state.choice.options.length;
    }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); advance(); }
  });

  // ---------- обновление ----------
  function update(dt) {
    state.t += dt;

    // затемнение
    if (state.fadeDir !== 0) {
      state.fade += state.fadeDir * dt * 2.5;
      if (state.fade >= 1 && state.fadeDir === 1) { state.fade = 1; state.fadeDir = 0; fire(); }
      if (state.fade <= 0 && state.fadeDir === -1) { state.fade = 0; state.fadeDir = 0; fire(); }
    }

    // ходьба
    let anyWalking = false;
    if (state.sync) {
      const sy = state.sync;
      sy.t += dt;
      const u = Math.min(1, sy.t / sy.duration);
      const p = Math.pow(u, 1.5);   // вдали медленнее, ближе быстрее
      for (const who in state.actors) {
        const a = state.actors[who];
        if (!a.route) continue;
        routePos(a, p);
        a.animT += dt;
        if (u >= 1) { a.walking = false; a.route = null; }
      }
      if (u >= 1) state.sync = null; else anyWalking = true;
    }
    for (const who in state.actors) {
      const a = state.actors[who];
      if (a.route) continue;
      if (a.walking && a.inPlace) { a.animT += dt; continue; }
      if (a.walking) {
        const step = 45 * dt * (0.45 + 0.55 * depthScale(a.y));   // вдали шаг короче
        const dx = a.targetX - a.x, dy = a.targetY - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= step) {
          a.x = a.targetX; a.y = a.targetY;
          if (a.path && a.path.length) {
            const n = a.path.shift();
            a.dir = n.x >= a.x ? 1 : -1;
            a.targetX = n.x; a.targetY = n.y;
          } else a.walking = false;
        }
        else { a.x += dx / dist * step; a.y += dy / dist * step; }
        a.animT += dt;
        anyWalking = true;
      }
    }
    if (!anyWalking && state.mode === 'play' && state.fadeDir === 0 && state.waiting && !state.dialog && !state.choice) {
      // все дошли — разворачиваем лицом друг к другу
      const ids = Object.keys(state.actors);
      if (ids.length === 2) {
        const [p, q] = ids.map(k => state.actors[k]);
        p.dir = q.x > p.x ? 1 : -1; q.dir = -p.dir;
      }
      fire();
    }

    // прогулка
    if (state.walk && state.fadeDir === 0) {
      state.walk.t += dt;
      state.walk.scroll += state.walk.speed * dt;
      if (state.walk.t >= state.walk.duration) { state.fadeDir = 1; state.waiting = endWalk; state.walk.t = -1e9; }
    }

    // печать текста
    if (state.dialog && !state.dialog.done) {
      state.dialog.shown += dt * 28;
      if (state.dialog.shown >= state.dialog.text.length) { state.dialog.shown = state.dialog.text.length; state.dialog.done = true; }
    }
  }

  function fire() {
    const cb = state.waiting;
    state.waiting = null;
    if (cb) cb();
  }

  // ---------- отрисовка ----------
  // Рисует персонажа: из PNG-листа (sp.image) или из пиксельных строк (sp.frames)
  function drawCharacter(who, x, groundLine, flip, pose, scale) {
    scale = scale || 1;
    if (scale !== 1) {
      ctx.save();
      ctx.translate(x, groundLine);
      ctx.scale(scale, scale);
      const w = drawCharacter(who, 0, 0, flip, pose, 1);
      ctx.restore();
      return w * scale;
    }
    const sp = SPRITES[who];
    const img = sp.image && IMAGES[sp.image];
    if (img) {
      const fw = sp.frameW, fh = sp.frameH;
      const lh = sp.height || fh;            // рост на экране (логические px)
      const lw = fw * lh / fh;
      const idx = pose === 'idle' ? sp.frameIndex.idle : sp.frameIndex[pose];
      ctx.save();
      ctx.imageSmoothingEnabled = true;      // уменьшение оригинала с усреднением, а не выбрасыванием пикселей
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(x, groundLine - lh);
      if (flip) { ctx.scale(-1, 1); ctx.translate(-lw, 0); }
      ctx.drawImage(img, idx * fw, 0, fw, fh, 0, 0, lw, lh);
      ctx.restore();
      return lw;
    }
    const frame = sp.frames[pose] || sp.frames.idle;
    drawSprite(frame, sp.palette, x, groundLine - frame.length, flip);
    return frame[0].length;
  }

  function drawActors() {
    const speaker = state.dialog ? state.dialog.who : state.choice ? state.choice.who : null;
    const order = Object.keys(state.actors).sort((p, q) => state.actors[p].y - state.actors[q].y);
    for (const who of order) {
      const a = state.actors[who];
      const g = a.y;
      const sc = depthScale(a.y);
      let pose = 'idle';
      if (a.walking) pose = Math.floor(a.animT * 8) % 2 === 0 ? 'walk1' : 'walk2';
      let bob = 0;
      if (speaker === who && state.dialog && !state.dialog.done) bob = Math.floor(state.t * 10) % 2;
      const sp = SPRITES[who];
      const singleFrame = sp.image && sp.frameIndex.walk1 === sp.frameIndex.idle;
      if (a.walking && singleFrame) bob = Math.floor(a.animT * 8) % 2;   // шаг = подпрыгивание
      const w = drawCharacter(who, a.x, g - bob, a.dir === -1, pose, sc);
      if (!(sp.image && IMAGES[sp.image])) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(Math.round(a.x) + 1, g, w - 2, 2);
      }
    }
  }

  function boxOnTop() { return groundY() > 124; }

  function drawDialog() {
    const d = state.dialog;
    const who = SPRITES[d.who];
    // у фона можно задать dialog: { y, h } — своё положение и высота окна (например, компактное сверху)
    const dc = bgConf(state.bg).dialog;
    const by = dc && dc.y != null ? dc.y : (boxOnTop() ? 14 : 118);
    const bh = dc && dc.h ? dc.h : 54;
    panel(8, by, W - 16, bh, '#1a1a2e', '#ffffff');
    // имя
    const ty = Math.max(0, by - 8);
    panel(14, ty, who.name.length * 8 + 12, 14, who.color, '#ffffff');
    text(who.name, 20, ty + 3, 8, '#1a1a2e');
    const visible = d.text.slice(0, Math.floor(d.shown));
    const lines = wrap(visible, 8, W - 44);
    const y0 = bh >= 54 ? 12 : 8;
    const maxLines = Math.max(1, Math.floor((bh - y0) / 11));
    lines.slice(0, maxLines).forEach((l, i) => text(l, 18, by + y0 + i * 11, 8, '#ffffff'));
    if (d.done && Math.floor(state.t * 2) % 2 === 0) text('▼', W - 22, by + bh - 12, 8, '#ffd166');
  }

  function drawChoice() {
    const c = state.choice;
    const who = SPRITES[c.who];
    const cy = boxOnTop() ? 14 : 96;
    panel(8, cy, W - 16, 76, '#1a1a2e', '#ffffff');
    panel(14, cy - 8, who.name.length * 8 + 12, 14, who.color, '#ffffff');
    text(who.name, 20, cy - 5, 8, '#1a1a2e');
    text(c.text, 18, cy + 10, 8, '#ffffff');
    choiceRects().forEach(r => {
      const sel = r.i === c.idx;
      if (sel) { ctx.fillStyle = '#ffd166'; ctx.fillRect(r.x, r.y, r.w, r.h); }
      text((sel ? '> ' : '  ') + c.options[r.i].label, r.x + 4, r.y + 3, 8, sel ? '#1a1a2e' : '#ffffff');
    });
  }

  function drawMenu() {
    const mi = bgConf('menu').image && IMAGES[bgConf('menu').image];
    if (mi) drawImageFull(mi); else BG.night(state.t, MENU_GROUND);
    // только кнопка PLAY по центру
    const blink = Math.floor(state.t * 2) % 2 === 0;
    panel(W / 2 - 44, 79, 88, 22, blink ? '#ffd166' : '#1a1a2e', '#ffffff');
    text('PLAY', W / 2, 86, 8, blink ? '#1a1a2e' : '#ffd166', 'center');
  }

  function drawCard() {
    const ci = bgConf('card').image && IMAGES[bgConf('card').image];
    if (ci) drawImageFull(ci); else BG.night(state.t, MENU_GROUND);
    panel(30, 18, W - 60, 148, '#fff7e6', '#ff5c8a');
    const heartPal = { A: '#ff5c8a' };
    const pulse = Math.floor(state.t * 3) % 2 === 0 ? 1 : 0;
    drawSprite(HEART, heartPal, W / 2 - 4, 26 - pulse, false);
    text(INVITE.event, W / 2, 40, 10, '#2d1b4e', 'center');
    ctx.fillStyle = '#ff5c8a'; ctx.fillRect(60, 56, W - 120, 1);
    text(INVITE.date, W / 2, 66, 8, '#2d1b4e', 'center');
    text(INVITE.time, W / 2, 82, 8, '#2d1b4e', 'center');
    text(INVITE.place, W / 2, 98, 8, '#2d1b4e', 'center');
    if (INVITE.place2) text(INVITE.place2, W / 2, 110, 6, '#2d1b4e', 'center');
    ctx.fillStyle = '#ff5c8a'; ctx.fillRect(60, 116, W - 120, 1);
    text(INVITE.footer, W / 2, 126, 8, '#b83b5e', 'center');
    // персонажи заглядывают
    drawCharacter('a', 8, MENU_GROUND, false, 'idle');
    drawCharacter('b', W - 20, MENU_GROUND, true, 'idle');
    if (Math.floor(state.t * 2) % 2 === 0) text('КЛИК — В МЕНЮ', W / 2, 150, 6, '#8fa3ff', 'center');
  }

  function drawImageFull(img) {
    ctx.save();
    ctx.imageSmoothingEnabled = img.width > W * S;   // уменьшаем — усредняем, увеличиваем — блоками
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, H);
    ctx.restore();
  }

  // Кат-сцена на одной картинке: медленный наезд к anchor, тряска, линии скорости, пыль
  function drawCutscene(img, c) {
    const wk = state.walk;
    const elapsed = Math.max(0, wk.t);
    const t = Math.min(1, elapsed / wk.duration);
    const ease = t * (2 - t);
    const z = 1 + ((c.zoom || 1.12) - 1) * ease;
    const ax = (c.anchor ? c.anchor[0] : 0.5) * W, ay = (c.anchor ? c.anchor[1] : 0.5) * H;
    const sh = c.shake || 0;
    const jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    ctx.save();
    ctx.translate(ax + jx, ay + jy); ctx.scale(z, z); ctx.translate(-ax, -ay);
    ctx.imageSmoothingEnabled = img.width > W * S * z;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, H);
    ctx.restore();
    // пыль из-под колёс: точки в долях картинки, клубы растут и сносятся влево-назад
    (c.dust || []).forEach((d, di) => {
      for (let k = 0; k < 5; k++) {
        const age = ((elapsed * 1.6 + k * 0.2 + di * 0.1) % 1);
        const r = 1.5 + age * 6;
        const x = d[0] * W - age * 14 - k * 1.5, y = d[1] * H - age * 3;
        ctx.fillStyle = 'rgba(205,195,180,' + (0.45 * (1 - age)).toFixed(2) + ')';
        ctx.fillRect(Math.round(x - r), Math.round(y - r / 2), Math.round(r * 2), Math.round(r));
      }
    });
    // линии скорости у краёв, летят от центра наружу
    if (c.speedLines) {
      const r = rnd(77);
      for (let i = 0; i < 14; i++) {
        const left = i % 2 === 0;
        const y = r() * H;
        const len = 8 + r() * 26;
        const phase = ((elapsed * (120 + r() * 80) + r() * 200) % 140);
        const x = left ? 60 - phase : W - 60 + phase;
        const a = 0.12 + 0.25 * Math.min(1, phase / 40);
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        ctx.fillRect(Math.round(left ? x - len : x), Math.round(y), Math.round(len), 1);
      }
    }
  }

  function drawBackground(name) {
    const conf = bgConf(name);
    const img = conf.image && IMAGES[conf.image];
    const scroll = state.walk ? state.walk.scroll : 0;
    if (img) {
      if (conf.cutscene && state.walk) { drawCutscene(img, conf.cutscene); return; }
      if (!scroll) { drawImageFull(img); return; }
      const x0 = -(scroll % W);
      ctx.save();
      ctx.imageSmoothingEnabled = img.width > W * S;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, x0, 0, W, H);
      ctx.drawImage(img, x0 + W, 0, W, H);
      ctx.restore();
      return;
    }
    const drawn = conf.fallback || name;
    if (BG[drawn]) BG[drawn](state.t, drawn === 'yard' ? doorsOpen() : scroll);
    else { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); }
  }

  function doorsOpen() {
    return YARD_DOORS.map(dx => Object.values(state.actors).some(a => a.walking && Math.abs(a.x - dx) < 14));
  }

  function draw() {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    if (state.mode === 'menu') drawMenu();
    else if (state.mode === 'card') drawCard();
    else {
      drawBackground(state.bg);
      drawActors();
      if (state.dialog) drawDialog();
      if (state.choice) drawChoice();
    }
    if (state.fade > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, state.fade) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------- цикл ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  const start = () => requestAnimationFrame(loop);
  const imagePaths = [
    ...Object.values(typeof BACKGROUNDS !== 'undefined' ? BACKGROUNDS : {}).map(b => b.image),
    ...Object.values(SPRITES).map(sp => sp.image),
  ];
  const fontReady = (document.fonts && document.fonts.load) ? document.fonts.load('8px "Press Start 2P"').catch(() => {}) : Promise.resolve();
  Promise.all([fontReady, loadImages(imagePaths)]).then(start, start);
})();

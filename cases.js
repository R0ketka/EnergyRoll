/* EnergyRoll — выбор кейса для игры «Кейс»: у каждого своя модель, цвет и название. Сама прокрутка общая. */
'use strict';
(function () {
  const KEY = 'energyroll_case';
  const svg = (body) => `<svg viewBox="0 0 120 90">${body}</svg>`;
  // topper — фигура на крышке, она и отличает модели друг от друга
  const CASES = {
    serega: { title: 'Кейс Серёги', label: 'СЕРЁГА', trim: '#ffd45c', dark: '#8a6414', a: '#a3202f', b: '#3d060d', glow: '255, 190, 80',
      straps: 'linear-gradient(90deg, transparent 0 46px, #ffd45c 46px 68px, transparent 68px 272px, #ffd45c 272px 294px, transparent 294px)',
      topper: svg('<path d="M14 80 8 22 36 46 60 8 84 46 112 22 106 80Z" fill="#ffd45c" stroke="#8a6414" stroke-width="4"/><circle cx="60" cy="58" r="9" fill="#e5243b"/><circle cx="34" cy="64" r="5" fill="#4da3ff"/><circle cx="86" cy="64" r="5" fill="#4da3ff"/><circle cx="8" cy="20" r="6" fill="#ffd45c"/><circle cx="60" cy="8" r="7" fill="#ffd45c"/><circle cx="112" cy="20" r="6" fill="#ffd45c"/>') },
    vanya: { title: 'Кейс Вани', label: 'ВАНЯ', trim: '#cfe8ff', dark: '#44708f', a: '#1f6fd1', b: '#0a1f4a', glow: '110, 190, 255',
      straps: 'repeating-linear-gradient(115deg, transparent 0 34px, rgba(207,232,255,.55) 34px 46px)',
      topper: svg('<path d="M70 2 26 52h28L44 90 96 34H66L88 2Z" fill="#ffe14d" stroke="#1d4f8a" stroke-width="4" stroke-linejoin="round"/>') },
    chat: { title: 'Кейс Чата', label: 'ЧАТ', trim: '#d9c2ff', dark: '#5b2fa8', a: '#8a4fe8', b: '#2a1054', glow: '190, 130, 255',
      straps: 'radial-gradient(circle, rgba(255,255,255,.35) 0 5px, transparent 6px) 0 0 / 34px 34px',
      topper: svg('<path d="M10 8h100v56H62L38 88V64H10Z" fill="#fff" stroke="#5b2fa8" stroke-width="5" stroke-linejoin="round"/><circle cx="36" cy="36" r="8" fill="#8a4fe8"/><circle cx="60" cy="36" r="8" fill="#8a4fe8"/><circle cx="84" cy="36" r="8" fill="#8a4fe8"/>') },
    bothot: { title: 'Кейс БотХота', label: 'БОТХОТ', trim: '#6dffb0', dark: '#12693f', a: '#22332d', b: '#060d0a', glow: '80, 255, 160',
      straps: 'linear-gradient(rgba(109,255,176,.22) 2px, transparent 2px) 0 0 / 24px 24px, linear-gradient(90deg, rgba(109,255,176,.22) 2px, transparent 2px) 0 0 / 24px 24px',
      topper: svg('<path d="M60 26V8" stroke="#6dffb0" stroke-width="5"/><circle cx="60" cy="8" r="7" fill="#ff4d5e"/><rect x="22" y="26" width="76" height="58" rx="14" fill="#2f4a40" stroke="#6dffb0" stroke-width="4"/><circle cx="43" cy="50" r="10" fill="#6dffb0"/><circle cx="77" cy="50" r="10" fill="#6dffb0"/><path d="M42 70h36" stroke="#6dffb0" stroke-width="5" stroke-linecap="round"/><rect x="10" y="44" width="10" height="22" rx="4" fill="#6dffb0"/><rect x="100" y="44" width="10" height="22" rx="4" fill="#6dffb0"/>') },
  };

  const css = document.createElement('style');
  css.textContent = Object.entries(CASES).map(([id, c]) => `.case-3d.skin-${id} { --trim: ${c.trim}; --trim-dark: ${c.dark}; --steel-a: ${c.a}; --steel-b: ${c.b}; --glow: ${c.glow}; --straps: ${c.straps}; }`).join('\n') + `
.case-3d[class*="skin-"] .case-latch { background: linear-gradient(90deg, var(--trim-dark), var(--trim) 45%, var(--trim-dark)); }
.case-3d[class*="skin-"] .ci-rim { background: linear-gradient(135deg, var(--trim), var(--trim-dark)); }
.case-3d[class*="skin-"] .case-plate { width: 150px; background: linear-gradient(180deg, var(--trim), var(--trim-dark)); }
.case-3d[class*="skin-"] .case-plate span { font-size: 17px; letter-spacing: 1px; padding: 0; color: #111; }
.case-3d[class*="skin-"] .lid-logo { font-size: 30px; letter-spacing: 3px; padding: 6px 16px; white-space: nowrap; }
.case-topper { position: absolute; width: 120px; height: 90px; left: -60px; top: -45px; pointer-events: none;
  transform: translate3d(0, calc(var(--L) * -1 - 44px), calc(var(--D) * .45)); }
.case-topper svg, .case-pick svg { display: block; width: 100%; height: 100%; overflow: visible; }
.case-title { position: absolute; top: 14px; left: 0; right: 0; text-align: center; font-size: 30px; font-weight: 900; color: #fff; text-shadow: 0 3px 12px rgba(0,0,0,.8); z-index: 6; }
#case-menu { position: fixed; inset: 0; z-index: 100001; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.72); }
.case-menu-box { width: min(760px, 94vw); max-height: 92vh; overflow: auto; padding: 22px; border-radius: 18px; background: #1b1620; color: #fff; text-align: center; }
.case-menu-box h3 { margin: 0 0 16px; font-size: 22px; }
.case-menu-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
.case-pick { border: 2px solid transparent; border-radius: 14px; padding: 12px 8px; background: #2a2332; color: #fff; font: 800 15px inherit; cursor: pointer; }
.case-pick:hover, .case-pick.active { border-color: var(--c); box-shadow: 0 0 18px -4px var(--c); }
.case-pick .art { position: relative; height: 130px; }
.case-pick .top { position: absolute; left: 50%; top: 0; width: 66px; height: 50px; margin-left: -33px; }
.case-pick .box { position: absolute; left: 12%; right: 12%; bottom: 8px; height: 68px; border-radius: 8px; border: 3px solid var(--t); }
.case-pick .box::before { content: ''; position: absolute; left: 0; right: 0; top: 20px; height: 3px; background: var(--t); }
.case-pick .box::after { content: ''; position: absolute; left: 50%; top: 12px; width: 18px; height: 22px; margin-left: -9px; border-radius: 4px; background: var(--t); }`;
  document.head.appendChild(css);

  const case3d = document.getElementById('case-3d'), lid = document.getElementById('case-lid');
  if (!case3d || !lid) return;
  const scene = case3d.parentElement;
  const topper = document.createElement('div'); topper.className = 'case-topper';
  lid.appendChild(topper);
  const title = document.createElement('div'); title.className = 'case-title';
  scene.appendChild(title);

  let current = 'serega';
  try { const s = localStorage.getItem(KEY); if (CASES[s]) current = s; } catch (e) {}
  function apply(id) {
    const c = CASES[id]; current = id;
    Object.keys(CASES).forEach((k) => case3d.classList.toggle('skin-' + k, k === id));
    topper.innerHTML = c.topper; title.textContent = c.title;
    case3d.querySelector('.case-plate span').textContent = 'КЕЙС';
    case3d.querySelector('.lid-logo').textContent = c.label;
    try { localStorage.setItem(KEY, id); } catch (e) {}
  }
  apply(current);

  function openMenu() {
    if (document.getElementById('case-menu')) return;
    const root = document.createElement('div'); root.id = 'case-menu';
    const box = document.createElement('div'); box.className = 'case-menu-box';
    box.innerHTML = '<h3>Выберите кейс</h3><div class="case-menu-grid"></div>';
    const close = () => { root.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    Object.entries(CASES).forEach(([id, c]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'case-pick' + (id === current ? ' active' : ''); b.dataset.case = id;
      b.style.setProperty('--c', c.trim); b.style.setProperty('--t', c.trim);
      b.innerHTML = `<div class="art"><div class="box" style="background: linear-gradient(180deg, ${c.a}, ${c.b})"></div><div class="top">${c.topper}</div></div><div></div>`;
      b.lastElementChild.textContent = c.title;
      b.onclick = () => { apply(id); close(); };
      box.querySelector('.case-menu-grid').appendChild(b);
    });
    root.appendChild(box);
    root.onclick = (e) => { if (e.target === root) close(); };
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(root);
  }
  const btn = document.querySelector('.minigame-item[data-mode="case"]');
  if (btn) btn.addEventListener('click', (e) => { if (e.isTrusted) openMenu(); });
})();

/* ---------- Особые анимации: у каждого своя сцена, когда выпадает он ---------- */
(function () {
  const strip = document.getElementById('case-strip'), area = document.getElementById('case-strip-area');
  if (!strip || !area) return;
  const scene = area.parentElement;

  const css = document.createElement('style');
  css.textContent = `
.vip { position: absolute; inset: 0; pointer-events: none; z-index: 30; overflow: hidden; }
.vip canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.vip > div { position: absolute; }
.vip-title { left: 0; right: 0; top: 62px; text-align: center; font-size: clamp(26px, 5vw, 44px); font-weight: 900; color: #fff; animation: vip-pop .6s cubic-bezier(.2,1.6,.4,1) backwards; }
@keyframes vip-pop { from { transform: scale(.2); opacity: 0; } }
.vip-dark { inset: 0; background: radial-gradient(ellipse 45% 30% at 50% 50%, transparent 40%, rgba(0,0,0,.85) 100%); animation: vip-fade 1.2s backwards; }
.vip-boss { left: 0; right: 0; bottom: 70px; text-align: center; font-size: clamp(28px, 5.4vw, 48px); font-weight: 900; color: #fff; text-transform: uppercase; text-shadow: 0 0 14px #ff3b1f, 0 0 34px #ff7a18, 0 4px 8px #000; animation: vip-slam .5s cubic-bezier(.2,1.5,.4,1) backwards; }
@keyframes vip-slam { from { transform: scale(3.2); opacity: 0; } }
.vip-shake { animation: vip-quake .12s linear infinite; }
.vip-shake.hard { animation: vip-bang .09s linear 10; }
@keyframes vip-quake { 25% { transform: translate(-2px, 1px); } 75% { transform: translate(2px, -1px); } }
@keyframes vip-bang { 25% { transform: translate(-12px, 6px); } 75% { transform: translate(11px, -7px); } }
.vip-sky { inset: 0; background: linear-gradient(180deg, rgba(3,6,28,.82) 0%, rgba(8,14,48,.35) 55%, rgba(3,6,28,.82) 100%); animation: vip-fade 1.5s backwards; }
@keyframes vip-fade { from { opacity: 0; } }
.vip-hack { left: 50%; top: 58px; width: min(420px, 80%); transform: translateX(-50%); padding: 12px 16px; border: 2px solid #6dffb0; border-radius: 10px; background: rgba(0,15,8,.85); color: #6dffb0; font: 700 18px monospace; text-align: center; }
.vip-bar { height: 10px; margin-top: 8px; background: #12402a; border-radius: 6px; overflow: hidden; }
.vip-bar i { display: block; height: 100%; width: 0; background: #6dffb0; transition: width 3.3s linear; }
.vip-robot { left: 50%; bottom: 6px; width: 140px; margin-left: -70px; animation: vip-up .8s cubic-bezier(.2,1.6,.4,1) backwards; }
@keyframes vip-up { from { transform: translateY(240px); } }
.vip.glitch { animation: vip-glitch .45s steps(2) 4; }
@keyframes vip-glitch { 25% { transform: translate(-9px, 3px); filter: hue-rotate(90deg); } 60% { transform: translate(8px, -4px); filter: invert(1); } }`;
  document.head.appendChild(css);

  const ROBOT = '<svg viewBox="0 0 100 150" width="100%"><circle cx="50" cy="116" r="32" fill="#eef6ff" stroke="#6dffb0" stroke-width="3"/><circle cx="50" cy="73" r="23" fill="#eef6ff" stroke="#6dffb0" stroke-width="3"/><rect x="28" y="22" width="44" height="34" rx="9" fill="#2f4a40" stroke="#6dffb0" stroke-width="3"/><path d="M50 22V8" stroke="#6dffb0" stroke-width="4"/><circle cx="50" cy="7" r="5" fill="#ff4d5e"/><circle cx="40" cy="36" r="6" fill="#6dffb0"/><circle cx="60" cy="36" r="6" fill="#6dffb0"/><path d="M39 47h22" stroke="#6dffb0" stroke-width="3"/><path d="M28 72 6 54M72 72l22-18" stroke="#8fa89d" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="70" r="4" fill="#222"/><circle cx="50" cy="84" r="4" fill="#222"/><circle cx="50" cy="112" r="5" fill="#222"/></svg>';

  let overlay = null, raf = 0, timers = [];
  function stop() {
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
    if (overlay) overlay.remove(); overlay = null; window.caseHoldMs = 0;
    scene.classList.remove('vip-shake', 'hard');
  }
  const add = (cls, html, text) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; if (text) d.textContent = text; overlay.appendChild(d); return d; };
  const later = (ms, fn) => timers.push(setTimeout(() => { if (overlay && !spinCancel) fn(); }, ms));

  // частицы на холсте: огонь, северное сияние или зелёный код
  let formName = null;
  function particles(kind) {
    const canvas = document.createElement('canvas'); overlay.prepend(canvas);
    const W = canvas.width = scene.clientWidth, H = canvas.height = scene.clientHeight;
    const ctx = canvas.getContext('2d');
    let items = [], last = null, nextBoom = 0;
    let form = 0;
    if (kind === 'aurora') {
      items = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 30 + Math.random() * 70, r: 1 + Math.random() * 2.2, p: Math.random() * 6 }));
      // звёзды складываются в ник: берём точки из отрисованного текста
      formName = (name) => {
        const off = document.createElement('canvas'); off.width = W; off.height = 90;
        const o = off.getContext('2d'); o.font = '900 60px sans-serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#fff'; o.fillText(name, W / 2, 45, W - 30);
        const data = o.getImageData(0, 0, W, 90).data, points = [];
        for (let y = 0; y < 90; y += 4) for (let x = 0; x < W; x += 4) if (data[(y * W + x) * 4 + 3] > 128) points.push([x, y + H - 130]);
        items = points.map(([tx, ty]) => ({ x: Math.random() * W, y: Math.random() * H * 0.6, tx, ty, r: 2.3, p: Math.random() * 6 }));
        form = 1;
      };
    }
    if (kind === 'code') items = Array.from({ length: Math.ceil(W / 18) }, (_, i) => ({ x: i * 18 + 4, y: -Math.random() * H, v: 180 + Math.random() * 320 }));
    const step = (t) => {
      if (!overlay || spinCancel || !scene.offsetParent) return stop();
      const dt = last === null ? 0 : Math.min(0.05, (t - last) / 1000); last = t;
      ctx.clearRect(0, 0, W, H);
      if (kind === 'fire') {
        // пламя вокруг ячейки по центру ленты
        const cell = strip.querySelector('.case-item-winner');
        if (cell) {
          const c = cell.getBoundingClientRect(), o = canvas.getBoundingClientRect(), k = W / (o.width || W);
          const left = (c.left - o.left) * k, top = (c.top - o.top) * k, w = c.width * k, h = c.height * k;
          for (let i = 0; i < 9; i++) {
            const side = Math.random();
            const x = side < 0.25 ? left - 4 : side < 0.5 ? left + w + 4 : left + Math.random() * w;
            const y = side < 0.5 ? top + Math.random() * h : side < 0.75 ? top : top + h + 6;
            items.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -50 - Math.random() * 120, life: 1, r: 6 + Math.random() * 11 });
          }
        }
        items = items.filter((p) => p.life > 0);
        ctx.globalCompositeOperation = 'lighter';
        items.forEach((p) => { p.life -= dt * 1.3; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life <= 0) return; ctx.fillStyle = `hsla(${p.life * 52},100%,55%,${p.life * 0.55})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life, 0, 6.283); ctx.fill(); });
        ctx.globalCompositeOperation = 'source-over';
      } else if (kind === 'aurora') {
        ctx.globalCompositeOperation = 'lighter';
        [[140, 0.14, 0], [165, 0.24, 2], [275, 0.32, 4]].forEach(([hue, level, shift]) => {
          for (let x = 0; x < W; x += 7) {
            const top = H * level + Math.sin(x / 95 + t / 800 + shift) * 32 + Math.sin(x / 41 - t / 530) * 13;
            const len = 90 + Math.sin(x / 57 + t / 650 + shift) * 45;
            const g = ctx.createLinearGradient(0, top - len, 0, top + 26);
            g.addColorStop(0, `hsla(${hue},100%,60%,0)`); g.addColorStop(0.75, `hsla(${hue},100%,60%,.34)`); g.addColorStop(1, `hsla(${hue},100%,60%,0)`);
            ctx.fillStyle = g; ctx.fillRect(x, top - len, 7, len + 26);
          }
        });
        ctx.globalCompositeOperation = 'source-over';
        items.forEach((p) => {
          if (form) { const k = Math.min(1, dt * 3.2); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
          else {
            p.y += p.v * dt; p.x -= p.v * dt * 0.4; if (p.y > H) { p.y = -5; p.x = Math.random() * W * 1.3; }
            ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.v * 0.12, p.y - p.v * 0.3); ctx.stroke();
          }
          ctx.fillStyle = `rgba(255,255,255,${0.75 + Math.sin(t / 160 + p.p) * 0.25})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        });
      } else {
        ctx.font = '700 16px monospace';
        items.forEach((c) => { c.y += c.v * dt; if (c.y > H + 220) c.y = -40; for (let k = 0; k < 11; k++) { ctx.fillStyle = `rgba(109,255,176,${(1 - k / 11) * 0.6})`; ctx.fillText(Math.random() < 0.5 ? '0' : '1', c.x, c.y - k * 18); } });
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  const SCENES = {
    eneeergyshow: { // «появление босса»
      spin: () => { add('vip-dark'); add('vip-title', '', '⚠ Приближается босс…').style.color = '#ff6a4d'; scene.classList.add('vip-shake'); },
      end: (name) => {
        const warn = overlay.querySelector('.vip-title'); if (warn) warn.textContent = '🔥 Стример на поле! 🔥';
        scene.classList.remove('vip-shake'); void scene.offsetWidth; scene.classList.add('vip-shake', 'hard');
        add('vip-boss', '', name);
        particles('fire');
      },
    },
    nrg_bain_ua: { // «северное сияние»
      spin: () => { add('vip-sky'); particles('aurora'); },
      end: (name) => { if (formName) formName(name); },
    },
    b0thot1: {
      spin: () => {
        particles('code');
        const box = add('vip-hack', '<span>⚠ ВЗЛОМ СИСТЕМЫ…</span><div class="vip-bar"><i></i></div>');
        later(60, () => { box.querySelector('i').style.width = '100%'; });
      },
      end: (name) => { const box = overlay.querySelector('.vip-hack'); if (box) box.querySelector('span').textContent = '✔ ДОСТУП ПОЛУЧЕН: ' + name; overlay.classList.add('glitch'); add('vip-robot', ROBOT); },
    },
  };

  let active = null, ended = false;
  new MutationObserver(() => {
    const login = String(state.currentWinner || '').toLowerCase();
    if (!area.classList.contains('visible')) return;
    if (overlay || !SCENES[login]) return;
    overlay = document.createElement('div'); overlay.className = 'vip'; scene.appendChild(overlay);
    active = SCENES[login]; ended = false; window.caseHoldMs = 5000;
    later(4700, () => active.spin()); // лента уже замедляется — интрига до конца сохраняется
  }).observe(area, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => {
    if (overlay && !ended && strip.querySelector('.case-item-winner')) { ended = true; active.end(state.users.get(state.currentWinner) || state.currentWinner); }
  }).observe(strip, { subtree: true, attributes: true, attributeFilter: ['class'] });
  // убрать сцену, когда прокрутка закончилась или окно закрыли
  const view = document.getElementById('spin-case'), modalSpin = document.getElementById('modal-spin');
  const watch = new MutationObserver(() => { if (view.hidden || modalSpin.hidden || !area.classList.contains('visible')) stop(); });
  watch.observe(view, { attributes: true, attributeFilter: ['hidden'] });
  watch.observe(modalSpin, { attributes: true, attributeFilter: ['hidden'] });
  watch.observe(area, { attributes: true, attributeFilter: ['class', 'hidden'] });
})();
/* EnergyRoll — колесо сайтов: стример отмечает сайты на стрим, крутит колесо,
   выпавший сайт убирается из колеса. Список сохраняется после обновления страницы. */
'use strict';
(function () {
  const KEY = 'energyroll_sitewheel';
  const COLORS = ['#e63858', '#2f6fdb', '#1f9d61', '#d98a0b', '#8b4fd6', '#0f9aa8', '#c2417a', '#5b6b8c'];
  const nameOf = (id) => (SITES.find((s) => s.id === id) || {}).name || id;
  const known = (a) => (Array.isArray(a) ? a.filter((id) => SITES.some((s) => s.id === id)) : []);
  let wheel = [], used = [];
  try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); wheel = known(d.wheel); used = known(d.used); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ wheel, used })); } catch (e) {} };

  const css = document.createElement('style');
  css.textContent = `
#sw-overlay { position: fixed; inset: 0; z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.82); }
#sw-overlay[hidden] { display: none; }
.sw-box { position: relative; display: flex; gap: 24px; flex-wrap: wrap; justify-content: center; width: min(900px, 96vw); max-height: 94vh; overflow: auto; padding: 22px; background: var(--bg-panel); border: 1px solid var(--accent); border-radius: var(--r-xl); }
.sw-close { position: absolute; top: 10px; right: 12px; background: none; border: 0; color: #fff; font-size: 22px; cursor: pointer; }
.sw-left { flex: 1 1 340px; display: flex; flex-direction: column; align-items: center; gap: 12px; min-width: 0; }
.sw-right { flex: 1 1 260px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.sw-title { font-size: 20px; font-weight: 900; color: #fff; }
#sw-canvas { width: min(420px, 100%, 56vh); height: auto; aspect-ratio: 1; }
.sw-result { min-height: 28px; font-size: 20px; font-weight: 800; text-align: center; color: #ffd23f; }
#sw-spin { width: 100%; max-width: 320px; padding: 14px; font-size: 16px; }
.sw-label { font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--text-muted); }
.sw-sites { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.sw-site { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; background: rgba(255,255,255,.06); color: #fff; font-family: inherit; font-size: 13px; font-weight: 700; cursor: pointer; user-select: none; }
.sw-site.on { border-color: var(--accent); background: var(--bg-glow-1); }
.sw-site.done { opacity: .4; text-decoration: line-through; }
.sw-site img { width: 20px; height: 20px; border-radius: 5px; margin-left: auto; }
.sw-tools { display: flex; gap: 8px; }
.sw-tools button, .sw-used button { background: none; border: 1px solid var(--border); border-radius: 8px; color: #fff; padding: 6px 10px; font-size: 12px; cursor: pointer; }
.sw-used { display: flex; flex-direction: column; gap: 4px; color: #fff; font-size: 13px; }
.sw-used div { display: flex; justify-content: space-between; align-items: center; gap: 8px; }`;
  document.head.appendChild(css);

  const overlay = document.createElement('div');
  overlay.id = 'sw-overlay'; overlay.hidden = true;
  overlay.innerHTML = `<div class="sw-box">
    <button type="button" class="sw-close" title="Закрыть">✕</button>
    <div class="sw-left"><div class="sw-title">🎡 Колесо сайтов</div><canvas id="sw-canvas" width="840" height="840"></canvas>
      <div class="sw-result" id="sw-result"></div><button type="button" id="sw-spin" class="btn btn-primary">Крутить колесо</button></div>
    <div class="sw-right"><div class="sw-label">Сайты на стрим</div><div class="sw-sites" id="sw-sites"></div>
      <div class="sw-tools"><button type="button" id="sw-all">Выбрать все</button><button type="button" id="sw-reset">Новый стрим</button></div>
      <div class="sw-label">Уже выпали</div><div class="sw-used" id="sw-used"></div></div>
  </div>`;
  document.body.appendChild(overlay);
  const $ = (id) => document.getElementById(id);
  const canvas = $('sw-canvas'), ctx = canvas.getContext('2d'), result = $('sw-result'), spinBtn = $('sw-spin');

  // shown — то, что нарисовано на колесе: выпавший сайт виден до следующего действия
  let shown = [], angle = 0, spinning = false, fromWinner = false;

  function draw() {
    const c = 420, r = 396, n = shown.length, step = (Math.PI * 2) / Math.max(n, 1);
    ctx.clearRect(0, 0, 840, 840);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (!n) {
      ctx.fillStyle = '#3a2a30'; ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9b8bd'; ctx.textAlign = 'center'; ctx.font = '700 34px sans-serif';
      ctx.fillText(used.length ? 'Все сайты выпали' : 'Отметь сайты справа', c, c - 110);
    }
    shown.forEach((id, i) => {
      const a = angle + i * step;
      ctx.fillStyle = COLORS[SITES.findIndex((s) => s.id === id) % COLORS.length];
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a, a + step); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.save(); ctx.translate(c, c); ctx.rotate(a + step / 2); ctx.fillStyle = '#fff'; ctx.font = '800 38px sans-serif';
      ctx.fillText(nameOf(id), r - 28, 0, r - 120); ctx.restore();
    });
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(c, c, r + 6, 0, 7); ctx.stroke();
    ctx.fillStyle = '#1b0f13'; ctx.beginPath(); ctx.arc(c, c, 54, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4; // стрелка сверху
    ctx.beginPath(); ctx.moveTo(c - 30, 4); ctx.lineTo(c + 30, 4); ctx.lineTo(c, 74); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  function render() {
    const box = $('sw-sites'); box.innerHTML = '';
    SITES.forEach((s) => {
      const b = document.createElement('button'); b.type = 'button';
      const done = used.includes(s.id);
      b.className = 'sw-site' + (wheel.includes(s.id) ? ' on' : '') + (done ? ' done' : '');
      b.dataset.id = s.id; b.textContent = s.name; b.disabled = spinning || done;
      const icon = typeof SITE_ICONS !== 'undefined' && SITE_ICONS[s.id];
      if (icon) { const img = new Image(); img.alt = ''; img.onerror = () => img.remove(); img.src = icon; b.appendChild(img); }
      box.appendChild(b);
    });
    const list = $('sw-used'); list.innerHTML = used.length ? '' : '<div>Пока ничего</div>';
    used.forEach((id, i) => {
      const row = document.createElement('div'), t = document.createElement('span'), back = document.createElement('button');
      t.textContent = `${i + 1}. ${nameOf(id)}`; back.type = 'button'; back.textContent = '↩ Вернуть'; back.dataset.id = id; back.disabled = spinning;
      row.append(t, back); list.appendChild(row);
    });
    spinBtn.disabled = spinning || !wheel.length;
    $('sw-all').disabled = $('sw-reset').disabled = spinning;
    draw();
  }
  const refresh = () => { shown = wheel.slice(); result.textContent = ''; save(); render(); };

  function spin() {
    if (spinning || !wheel.length) return;
    spinning = true; refresh();
    const n = shown.length, step = (Math.PI * 2) / n, win = secureRandomInt(n), id = shown[win];
    // стрелка смотрит вверх; останавливаемся внутри выпавшего сектора, не на самой границе
    const stop = -Math.PI / 2 - (win + 0.15 + (secureRandomInt(70) / 100)) * step;
    const from = angle, to = from + Math.PI * 2 * 6 + ((stop - from) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    let start = null;
    const tick = (t) => {
      if (start === null) start = t;
      const k = Math.min(1, (t - start) / 6000);
      angle = from + (to - from) * (1 - Math.pow(1 - k, 4)); draw();
      if (k < 1) return requestAnimationFrame(tick);
      spinning = false;
      wheel = wheel.filter((x) => x !== id); used.push(id); save();
      render();
      result.textContent = 'Прокачка на ' + nameOf(id) + '!';
      // крутили из окна победителя — сразу отмечаем этот сайт у победителя
      if (fromWinner) { const b = document.querySelector(`#site-buttons .site-btn[data-site="${id}"]`); if (b) b.click(); }
    };
    requestAnimationFrame(tick);
  }

  function open(winner) { fromWinner = winner; overlay.hidden = false; if (!spinning) refresh(); }
  const close = () => { if (!spinning) overlay.hidden = true; };

  overlay.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target === overlay || (b && b.classList.contains('sw-close'))) return close();
    if (!b || spinning) return;
    if (b.id === 'sw-spin') return spin();
    if (b.id === 'sw-all') wheel = SITES.map((s) => s.id).filter((id) => !used.includes(id));
    else if (b.id === 'sw-reset') { if (!confirm('Очистить колесо и список выпавших сайтов?')) return; wheel = []; used = []; }
    else if (b.classList.contains('sw-site')) wheel = wheel.includes(b.dataset.id) ? wheel.filter((x) => x !== b.dataset.id) : [...wheel, b.dataset.id];
    else if (b.dataset.id) { used = used.filter((x) => x !== b.dataset.id); wheel.push(b.dataset.id); }
    else return;
    refresh();
  });
  // пока колесо открыто, клавиши не доходят до окна победителя
  window.addEventListener('keydown', (e) => {
    if (overlay.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') close();
  }, true);

  // кнопка в шапке
  const top = document.createElement('button');
  top.type = 'button'; top.id = 'sitewheel-btn'; top.className = 'btn btn-ghost btn-icon'; top.textContent = '🎡'; top.title = 'Колесо сайтов';
  top.setAttribute('aria-label', 'Колесо сайтов');
  top.addEventListener('click', () => open(false));
  const stats = $('stats-btn'); if (stats) stats.after(top);
  // кнопка в окне победителя
  const links = document.querySelector('#winner-modal .winner-links');
  if (links) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'winner-wheel-btn'; b.className = 'winner-check-btn'; b.textContent = '🎡 Колесо'; b.title = 'Колесо сайтов';
    b.addEventListener('click', () => open(true));
    links.appendChild(b);
  }
})();
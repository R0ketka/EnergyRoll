/* EnergyRoll — голосование чата за мини-игру.
   Стример выбирает 5 игр и время, чат пишет цифру 1–5 (один человек — один голос). */
'use strict';
(function () {
  const KEY = 'energyroll_vote', NEED = 5;
  const list = document.querySelector('.minigame-item[data-mode="random"]');
  if (!list) return;

  const css = document.createElement('style');
  css.textContent = `
#vote-btn { display: flex; align-items: center; gap: 10px; width: 100%; margin-top: 6px; padding: 12px 14px; flex-shrink: 0; border: 1px solid var(--accent); border-radius: 12px; background: var(--bg-glow-1); color: #fff; font: 800 13px/1.2 inherit; font-family: inherit; text-align: left; cursor: pointer; }
#vote-overlay { position: fixed; inset: 0; z-index: 2400; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.82); }
#vote-overlay[hidden] { display: none; }
.vt-box { position: relative; width: min(680px, 96vw); max-height: 94vh; overflow: auto; padding: 24px; background: var(--bg-panel); border: 1px solid var(--accent); border-radius: var(--r-xl); color: #fff; text-align: center; }
.vt-close { position: absolute; top: 10px; right: 12px; background: none; border: 0; color: #fff; font-size: 22px; cursor: pointer; }
.vt-title { font-size: 22px; font-weight: 900; margin-bottom: 6px; }
.vt-hint { color: var(--text-muted); font-size: 13px; margin-bottom: 14px; }
.vt-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; margin-bottom: 14px; }
.vt-game { padding: 9px 10px; border: 1px solid var(--border); border-radius: 10px; background: rgba(255,255,255,.06); color: #fff; font: 700 13px inherit; font-family: inherit; text-align: left; cursor: pointer; }
.vt-game.on { border-color: #ffd23f; background: rgba(255,210,63,.22); }
.vt-row { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; }
.vt-row input { width: 90px; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: rgba(0,0,0,.45); color: #fff; font-size: 16px; text-align: center; }
.vt-box .btn { padding: 12px 24px; }
.vt-time { font-size: 44px; font-weight: 900; color: #ffd23f; margin-bottom: 10px; }
.vt-option { position: relative; display: flex; align-items: center; gap: 14px; margin-bottom: 8px; padding: 12px 16px; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; font-size: 18px; font-weight: 800; text-align: left; }
.vt-option i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: rgba(230,56,88,.4); transition: width .3s; }
.vt-option span { position: relative; }
.vt-option .vt-num { width: 36px; height: 36px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #ffd23f; color: #1b0f13; }
.vt-option .vt-count { margin-left: auto; }
.vt-winner { font-size: clamp(30px, 6vw, 46px); font-weight: 900; margin: 18px 0; color: #ffd23f; }`;
  document.head.appendChild(css);

  const games = () => [...document.querySelectorAll('.minigame-item')].filter((b) => b.dataset.mode !== 'random').map((b) => ({
    mode: b.dataset.mode,
    title: `${b.querySelector('.minigame-icon').textContent.trim()} ${b.querySelector('.minigame-title').textContent.trim()}`,
  }));
  let picked = [], seconds = 30;
  try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); picked = (d.picked || []).filter((m) => games().some((g) => g.mode === m)).slice(0, NEED); seconds = d.seconds || 30; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ picked, seconds })); } catch (e) {} };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, onClick) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
  const overlay = el('div'); overlay.id = 'vote-overlay'; overlay.hidden = true;
  const box = el('div', 'vt-box'), body = el('div');
  box.append(button('vt-close', '✕', close), body); overlay.appendChild(box); document.body.appendChild(overlay);

  let vote = null; // идущее голосование

  function stop() { if (vote) clearInterval(vote.timer); vote = null; }
  function close() {
    if (vote && !confirm('Отменить голосование?')) return;
    stop(); overlay.hidden = true;
  }

  function showSetup() {
    stop();
    const grid = el('div', 'vt-grid'), hint = el('div', 'vt-hint');
    const input = el('input'); input.type = 'number'; input.min = 5; input.max = 600; input.value = seconds;
    const start = button('btn btn-primary', 'Начать голосование', () => {
      seconds = Math.min(600, Math.max(5, Math.round(Number(input.value)) || 30)); save(); run();
    });
    const update = () => { hint.textContent = `Выбрано ${picked.length} из ${NEED}`; start.disabled = picked.length !== NEED; };
    games().forEach((g) => {
      const b = button('vt-game' + (picked.includes(g.mode) ? ' on' : ''), g.title, () => {
        if (picked.includes(g.mode)) picked = picked.filter((m) => m !== g.mode);
        else if (picked.length < NEED) picked.push(g.mode);
        b.classList.toggle('on', picked.includes(g.mode)); save(); update();
      });
      grid.appendChild(b);
    });
    const row = el('div', 'vt-row'); row.append(el('span', '', 'Время, сек:'), input, start);
    body.replaceChildren(el('div', 'vt-title', '📊 Голосование чата'), hint, grid, row);
    update();
  }

  function run() {
    const options = picked.map((mode) => games().find((g) => g.mode === mode));
    const time = el('div', 'vt-time'), total = el('div', 'vt-hint');
    const rows = options.map((g, i) => {
      const row = el('div', 'vt-option'), bar = el('i'), count = el('span', 'vt-count', '0');
      row.append(bar, el('span', 'vt-num', i + 1), el('span', '', g.title), count);
      return { row, bar, count };
    });
    body.replaceChildren(el('div', 'vt-title', 'Пишите в чат цифру от 1 до 5'), time, ...rows.map((r) => r.row), total);
    const end = Date.now() + seconds * 1000;
    vote = { options, votes: new Map(), rows, total };
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      time.textContent = left;
      if (!left) finish();
    };
    vote.timer = setInterval(tick, 200);
    paint(); tick();
  }

  const counts = () => vote.options.map((_, i) => [...vote.votes.values()].filter((v) => v === i).length);
  function paint() {
    const c = counts(), sum = vote.votes.size;
    vote.rows.forEach((r, i) => { r.count.textContent = c[i]; r.bar.style.width = (sum ? (c[i] / sum) * 100 : 0) + '%'; });
    vote.total.textContent = `Проголосовало: ${sum}`;
  }

  function finish() {
    const c = counts(), max = Math.max(...c);
    // поровну голосов (или никто не голосовал) — случайная из лидеров
    const leaders = vote.options.filter((_, i) => c[i] === max);
    const game = leaders[secureRandomInt(leaders.length)];
    const note = !max ? 'Никто не проголосовал, игра выбрана случайно' : leaders.length > 1 ? `Ничья по ${max}, игра выбрана случайно из лидеров` : `Голосов за неё: ${max}`;
    stop();
    const warn = el('div', 'vt-hint');
    const launch = button('btn btn-primary', '▶ Запустить', () => {
      const target = document.querySelector(`.minigame-item[data-mode="${game.mode}"]`);
      const pick = document.getElementById('pick-winner');
      if (game.mode !== 'bomb' && pick.disabled) { warn.textContent = '⚠ Запустить пока нельзя: нет участников.'; return; }
      overlay.hidden = true;
      target.click();
      if (game.mode !== 'bomb') pick.click(); // у «Бомбы» сначала открываются правила
    });
    const row = el('div', 'vt-row'); row.append(launch, button('btn btn-ghost', 'Голосовать заново', showSetup));
    body.replaceChildren(el('div', 'vt-title', 'Чат выбрал игру'), el('div', 'vt-winner', game.title), el('div', 'vt-hint', note), row, warn);
    overlay.hidden = false;
  }

  const open = button('', '📊 Голосование чата', () => { overlay.hidden = false; showSetup(); });
  open.id = 'vote-btn';
  list.after(open);

  const original = window.addMessage;
  window.addMessage = function (login, displayName, text) {
    original.apply(this, arguments);
    if (!vote) return;
    const t = String(text).replace(/[\u{E0000}\u200B-\u200F\uFEFF]/gu, '').trim(); // Twitch добавляет невидимый символ к повторам
    const user = String(login).toLowerCase();
    if (!/^[1-5]$/.test(t) || vote.votes.has(user)) return;
    vote.votes.set(user, Number(t) - 1); paint();
  };
})();
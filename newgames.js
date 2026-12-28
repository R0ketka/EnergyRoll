/* EnergyRoll — мини-игры «Снежное плинко», «Лабиринт с подарком» и «Снежная змейка».
   Победитель выбран заранее (pickWinner), игра только красиво приходит к нему. */
'use strict';
(function () {
  const css = document.createElement('style');
  css.textContent = `
.modal-content.spinning:has(#spin-plinko:not([hidden])), .modal-content.spinning:has(#spin-maze:not([hidden])), .modal-content.spinning:has(#spin-snake:not([hidden])) { max-width: min(1100px, 96vw); max-height: 97vh; padding: 16px; }
#spin-plinko, #spin-maze, #spin-snake { width: 100%; max-width: 100%; }
#plinko-scene, #maze-scene, #snake-scene { width: 100%; }
.ng-title { font-size: 22px; font-weight: 800; text-align: center; margin-bottom: 10px; color: #fff; }
.ng-canvas { display: block; margin: 0 auto; width: 100%; max-width: calc((97vh - 110px) * 5 / 3); height: auto; border-radius: 16px; }`;
  document.head.appendChild(css);
})();

const NG_COLORS = ['#ff5d6c', '#4da3ff', '#3ddc84', '#ffd23f', '#d77bff', '#ff9f43', '#2ee6d6', '#ff7ac6', '#a3e635', '#8b9cff'];
let ngRunId = 0;

function ngSetup(viewId, sceneId, titleText) {
  const view = document.getElementById(viewId), scene = document.getElementById(sceneId);
  if (!view || !scene) return null;
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  view.hidden = false; scene.innerHTML = '';
  const title = document.createElement('div'); title.className = 'ng-title'; title.textContent = titleText;
  const canvas = document.createElement('canvas'); canvas.className = 'ng-canvas'; canvas.width = 1000; canvas.height = 600;
  scene.append(title, canvas);
  const runId = ++ngRunId;
  return { view, scene, title, canvas, ctx: canvas.getContext('2d'), alive: () => runId === ngRunId && !spinCancel };
}
// кадры анимации до duration мс; false — если окно закрыли
function ngAnimate(game, duration, frame) {
  return new Promise((resolve) => {
    let start = null;
    const step = (t) => {
      if (!game.alive()) return resolve(false);
      if (start === null) start = t;
      const passed = Math.min(duration, t - start);
      frame(passed);
      if (passed < duration) requestAnimationFrame(step); else resolve(true);
    };
    requestAnimationFrame(step);
  });
}
const ngName = (login, max) => { const n = state.users.get(login) || login; return n.length > max ? n.slice(0, max - 1) + '…' : n; };
function ngCircle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
async function ngFinish(game) {
  if (!game.alive()) return;
  try { burstConfetti(game.scene, game.scene.clientWidth / 2, game.scene.clientHeight * 0.4, 70); } catch (e) {}
  await sleep(2600);
  if (game.alive()) game.view.hidden = true;
}

/* ---------- Снежное плинко ---------- */
async function playPlinko(pool, winnerLogin, winnerName) {
  const game = ngSetup('spin-plinko', 'plinko-scene', '⚪ Снежное плинко');
  if (!game) return;
  const { ctx } = game;
  const list = xgList(pool, winnerLogin, 10);
  const n = Math.max(list.length, 2), W = 1000, half = W / n / 2, ROWS = 10, top = 90, gap = 40, bottom = top + ROWS * gap;
  const target = 2 * list.indexOf(winnerLogin) + 1; // позиция лунки победителя в «полушагах»
  // путь снежка: каждый ряд на полшага влево или вправо, но так, чтобы успеть в нужную лунку
  let x = 2 * Math.floor(n / 2) - 1;
  if (Math.abs(target - x) > ROWS) x += 2;
  const path = [x];
  for (let r = 1; r <= ROWS; r++) {
    const moves = [x - 1, x + 1].filter((v) => v >= 1 && v <= 2 * n - 1 && Math.abs(target - v) <= ROWS - r);
    x = moves[secureRandomInt(moves.length)];
    path.push(x);
  }
  const px = (v) => v * half, py = (r) => top + r * gap;
  const draw = (bx, by, hit, done) => {
    ctx.fillStyle = '#14213d'; ctx.fillRect(0, 0, W, 600);
    for (let r = 0; r < ROWS; r++) {
      for (let v = 1; v <= 2 * n - 1; v++) {
        if ((v - path[0] - r) % 2) continue;
        const lit = hit && hit.r === r && hit.v === v;
        ngCircle(ctx, px(v), py(r) + 14, lit ? 9 : 6, lit ? '#fff' : '#85b7eb');
      }
    }
    const under = Math.min(n - 1, Math.max(0, Math.floor(bx / (2 * half))));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    list.forEach((login, i) => {
      const lx = i * 2 * half + 4, won = done && login === winnerLogin, near = !done && by > bottom - gap * 3 && i === under;
      ctx.fillStyle = won ? '#d97706' : near ? '#3b5a99' : '#26406e';
      ctx.fillRect(lx, bottom + 18, 2 * half - 8, 82);
      ctx.fillStyle = NG_COLORS[i % NG_COLORS.length]; ctx.fillRect(lx, bottom + 18, 2 * half - 8, 7);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${n > 7 ? 17 : 24}px sans-serif`;
      ctx.fillText(ngName(login, n > 7 ? 10 : 14), lx + half - 4, bottom + 62, 2 * half - 14);
    });
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 18; ngCircle(ctx, bx, by, 16, '#fff'); ctx.shadowBlur = 0;
  };
  // длительности отрезков: в конце снежок замедляется
  const times = [700];
  for (let r = 0; r < ROWS; r++) times.push(r < ROWS - 3 ? 520 : 620 + (r - (ROWS - 3)) * 260);
  times.push(900);
  const total = times.reduce((a, b) => a + b, 0);
  draw(px(path[0]), 30, null, false);
  await sleep(900);
  const ok = await ngAnimate(game, total, (t) => {
    let i = 0, rest = t;
    while (i < times.length - 1 && rest > times[i]) { rest -= times[i]; i++; }
    const k = Math.min(1, rest / times[i]);
    if (i === 0) draw(px(path[0]), 30 + (py(0) - 30) * k * k, null, false);
    else if (i <= ROWS) {
      const a = path[i - 1], b = path[i];
      const hop = Math.sin(Math.PI * Math.min(1, k * 1.6)) * (k < 0.625 ? 18 : 0);
      draw(px(a + (b - a) * k), py(i - 1) + gap * k * k - hop, k < 0.25 ? { r: i - 1, v: a } : null, false);
    } else draw(px(target), bottom + (30 * k) - Math.abs(Math.sin(k * Math.PI * 2)) * 14 * (1 - k), null, false);
  });
  if (!ok) return;
  draw(px(target), bottom + 30, null, true);
  game.title.textContent = '🏆 Победитель: ' + winnerName;
  await ngFinish(game);
}

/* ---------- Лабиринт с подарком ---------- */
function ngMaze(cols, rows) {
  const links = Array.from({ length: cols * rows }, () => []), seen = new Set([0]), stack = [0];
  const near = (c) => {
    const x = c % cols, y = Math.floor(c / cols);
    return [x > 0 && c - 1, x < cols - 1 && c + 1, y > 0 && c - cols, y < rows - 1 && c + cols].filter((v) => v !== false);
  };
  while (stack.length) {
    const cur = stack[stack.length - 1], free = near(cur).filter((v) => !seen.has(v));
    if (!free.length) { stack.pop(); continue; }
    const next = free[secureRandomInt(free.length)];
    links[cur].push(next); links[next].push(cur); seen.add(next); stack.push(next);
  }
  return links;
}
// путь до подарка с заходами в тупики
function ngRoute(links, from, goal) {
  const prev = new Map([[from, null]]), queue = [from];
  while (queue.length) { const c = queue.shift(); for (const v of links[c]) if (!prev.has(v)) { prev.set(v, c); queue.push(v); } }
  const way = []; for (let c = goal; c !== null; c = prev.get(c)) way.unshift(c);
  const route = [];
  way.forEach((cell, i) => {
    route.push(cell);
    const side = links[cell].filter((v) => v !== way[i - 1] && v !== way[i + 1]);
    if (i < way.length - 1 && side.length && secureRandomInt(100) < 45) {
      const branch = [cell];
      let c = side[secureRandomInt(side.length)];
      while (c !== undefined && branch.length < 5) {
        const last = branch[branch.length - 1];
        branch.push(c);
        const options = links[c].filter((v) => v !== last);
        c = options[secureRandomInt(options.length || 1)];
      }
      route.push(...branch.slice(1), ...branch.slice(0, -1).reverse());
    }
  });
  return route;
}
async function playMaze(pool, winnerLogin, winnerName) {
  const game = ngSetup('spin-maze', 'maze-scene', '🎁 Лабиринт: кто первым дойдёт до подарка?');
  if (!game) return;
  const { ctx } = game;
  const list = xgList(pool, winnerLogin, 8);
  const COLS = 15, ROWS = 9, size = 62, ox = (1000 - COLS * size) / 2, oy = (600 - ROWS * size) / 2;
  const goal = 4 * COLS + 7, links = ngMaze(COLS, ROWS);
  const starts = [0, COLS - 1, COLS * ROWS - 1, COLS * (ROWS - 1), 7, COLS * (ROWS - 1) + 7, 4 * COLS, 4 * COLS + COLS - 1];
  const center = (c) => [ox + (c % COLS) * size + size / 2, oy + Math.floor(c / COLS) * size + size / 2];
  const DURATION = 12000;
  const runners = list.map((login, i) => ({
    login, color: NG_COLORS[i % NG_COLORS.length], route: ngRoute(links, starts[i], goal),
    reach: login === winnerLogin ? 1 : (62 + secureRandomInt(30)) / 100, // остальные не успевают дойти
    ease: login === winnerLogin ? 1.3 : 0.75 + secureRandomInt(35) / 100,
  }));
  const draw = (p, done) => {
    ctx.fillStyle = '#3a1426'; ctx.fillRect(0, 0, 1000, 600);
    ctx.strokeStyle = '#f4c0d1'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    for (let c = 0; c < COLS * ROWS; c++) {
      const x = ox + (c % COLS) * size, y = oy + Math.floor(c / COLS) * size;
      if (c % COLS === COLS - 1 || !links[c].includes(c + 1)) { ctx.moveTo(x + size, y); ctx.lineTo(x + size, y + size); }
      if (!links[c].includes(c + COLS)) { ctx.moveTo(x, y + size); ctx.lineTo(x + size, y + size); }
      if (c % COLS === 0) { ctx.moveTo(x, y); ctx.lineTo(x, y + size); }
      if (c < COLS) { ctx.moveTo(x, y); ctx.lineTo(x + size, y); }
    }
    ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [gx, gy] = center(goal);
    ctx.font = '40px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('🎁', gx, gy + 2);
    // победитель рисуется последним — поверх остальных
    [...runners].sort((a, b) => (done ? (a.login === winnerLogin) - (b.login === winnerLogin) : 0)).forEach((r) => {
      const at = r.reach * Math.pow(p, r.ease) * (r.route.length - 1), i = Math.floor(at), k = at - i;
      const [ax, ay] = center(r.route[i]), [bx, by] = center(r.route[Math.min(i + 1, r.route.length - 1)]);
      const x = ax + (bx - ax) * k, y = ay + (by - ay) * k, won = done && r.login === winnerLogin;
      ctx.globalAlpha = done && !won ? 0.35 : 1;
      ngCircle(ctx, x, y, won ? 22 : 15, r.color);
      const name = ngName(r.login, 13);
      ctx.font = `700 ${won ? 24 : 16}px sans-serif`;
      const w = ctx.measureText(name).width + 12, h = won ? 32 : 22;
      const lx = Math.min(1000 - w / 2 - 2, Math.max(w / 2 + 2, x)), ly = y < 60 ? y + 30 : y - 30;
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(lx - w / 2, ly - h / 2, w, h);
      ctx.fillStyle = r.color; ctx.fillText(name, lx, ly + 1);
      ctx.globalAlpha = 1;
    });
  };
  draw(0, false);
  await sleep(1800);
  if (!await ngAnimate(game, DURATION, (t) => draw(t / DURATION, false))) return;
  draw(1, true);
  game.title.textContent = '🏆 Первым дошёл: ' + winnerName;
  await ngFinish(game);
}

/* ---------- Снежная змейка ---------- */
async function playSnake(pool, winnerLogin, winnerName) {
  const game = ngSetup('spin-snake', 'snake-scene', '🐍 Снежная змейка');
  if (!game) return;
  const { ctx } = game;
  const list = xgList(pool, winnerLogin, 15);
  // игроки стоят по клеткам поля 5×3, чтобы ники не наезжали друг на друга
  const cells = xgShuffle(Array.from({ length: 15 }, (_, i) => i));
  const players = list.map((login, i) => ({
    login, color: NG_COLORS[i % NG_COLORS.length], eatenAt: Infinity,
    x: 130 + (cells[i] % 5) * 185 + secureRandomInt(70) - 35,
    y: 120 + Math.floor(cells[i] / 5) * 180 + secureRandomInt(60) - 30,
  }));
  const winner = players.find((p) => p.login === winnerLogin);
  const victims = xgShuffle(players.filter((p) => p !== winner));

  // весь маршрут головы считаем заранее: точки, пройденная длина и время в каждой точке
  const path = [{ x: -40, y: 300, len: 0, at: 0 }];
  const goTo = (tx, ty, speed) => {
    const from = path[path.length - 1];
    const dist = Math.hypot(tx - from.x, ty - from.y) || 1;
    const bend = (secureRandomInt(2) ? 1 : -1) * Math.min(110, dist * 0.3);
    const mx = (from.x + tx) / 2 - ((ty - from.y) / dist) * bend, my = (from.y + ty) / 2 + ((tx - from.x) / dist) * bend;
    const duration = Math.max(600, (dist / speed) * 1000);
    for (let i = 1; i <= 40; i++) {
      const k = i / 40, last = path[path.length - 1];
      const x = (1 - k) * (1 - k) * from.x + 2 * (1 - k) * k * mx + k * k * tx;
      const y = (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * my + k * k * ty;
      path.push({ x, y, len: last.len + Math.hypot(x - last.x, y - last.y), at: from.at + duration * k });
    }
  };
  victims.forEach((v, i) => { goTo(v.x, v.y, 380 + i * 22); v.eatenAt = path[path.length - 1].at; });
  const last = path[path.length - 1];
  const gap = Math.hypot(winner.x - last.x, winner.y - last.y) || 1;
  goTo(winner.x - ((winner.x - last.x) / gap) * 58, winner.y - ((winner.y - last.y) / gap) * 58, 150);
  const end = path[path.length - 1];

  const pointAt = (len) => {
    if (len <= 0) return { x: path[0].x + len, y: path[0].y };
    let lo = 0, hi = path.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (path[mid].len < len) lo = mid + 1; else hi = mid; }
    return path[lo];
  };
  const lengthAt = (t) => {
    let lo = 0, hi = path.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (path[mid].at < t) lo = mid + 1; else hi = mid; }
    if (!lo) return 0;
    const a = path[lo - 1], b = path[lo];
    return a.len + (b.len - a.len) * Math.min(1, (t - a.at) / (b.at - a.at || 1));
  };

  const draw = (t, shake, melt, done) => {
    ctx.fillStyle = '#12331f'; ctx.fillRect(0, 0, 1000, 600);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const eaten = players.filter((p) => t >= p.eatenAt).length;
    // змейка: хвост растёт с каждым съеденным
    const len = lengthAt(t), parts = 5 + eaten * 2;
    for (let i = parts - 1; i >= 0; i--) {
      const at = pointAt(len - i * 17);
      const r = (i ? 19 - (i / parts) * 9 : 24) * (1 - melt);
      if (r > 0.5) ngCircle(ctx, at.x + (i ? 0 : shake), at.y, r, i % 2 ? '#d6e9fb' : '#f5faff');
    }
    if (melt < 0.6) {
      const head = pointAt(len), back = pointAt(len - 14);
      const a = Math.atan2(head.y - back.y, head.x - back.x), cos = Math.cos(a), sin = Math.sin(a);
      ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(head.x + shake + cos * 20, head.y + sin * 20); ctx.lineTo(head.x + shake + cos * 38, head.y + sin * 38); ctx.stroke();
      ngCircle(ctx, head.x + shake + cos * 7 - sin * 9, head.y + sin * 7 + cos * 9, 4, '#14213d');
      ngCircle(ctx, head.x + shake + cos * 7 + sin * 9, head.y + sin * 7 - cos * 9, 4, '#14213d');
    }
    players.forEach((p) => {
      if (t >= p.eatenAt) {
        const age = (t - p.eatenAt) / 700;
        if (age < 1) { ctx.globalAlpha = 1 - age; ctx.font = '30px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('💥', p.x, p.y - age * 30); ctx.globalAlpha = 1; }
        return;
      }
      const won = done && p === winner;
      ngCircle(ctx, p.x, p.y, won ? 30 : 17, p.color);
      const name = ngName(p.login, 14);
      ctx.font = `700 ${won ? 30 : 19}px sans-serif`;
      const w = ctx.measureText(name).width + 14, h = won ? 40 : 27, ly = p.y + (won ? 58 : 36);
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(p.x - w / 2, ly - h / 2, w, h);
      ctx.fillStyle = won ? '#ffd23f' : '#fff'; ctx.fillText(name, p.x, ly + 1);
    });
    ctx.font = '700 20px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#c0dd97';
    ctx.fillText(`осталось ${players.length - eaten} из ${players.length}`, 982, 26);
  };

  draw(0, 0, 0, false);
  await sleep(1500);
  if (!await ngAnimate(game, end.at, (t) => draw(t, 0, 0, false))) return;
  game.title.textContent = '😱 Съест или нет?!';
  if (!await ngAnimate(game, 1600, (t) => draw(end.at, Math.sin(t / 30) * 5, 0, false))) return;
  game.title.textContent = '💧 Змейка растаяла!';
  if (!await ngAnimate(game, 1200, (t) => draw(end.at, 0, t / 1200, false))) return;
  draw(end.at, 0, 1, true);
  game.title.textContent = '🏆 Победитель: ' + winnerName;
  await ngFinish(game);
}
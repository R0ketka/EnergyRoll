/* ==========================================================
   EnergyRoll — Розыгрыши
   Данные розыгрышей хранятся в этом браузере (localStorage).
   Донаты приходят из DonationAlerts по секретному токену виджетов.
   ========================================================== */
(function () {
'use strict';

const STORE_KEY = 'energyroll_auctions';
const TOKEN_KEY = 'energyroll_da_token';
const DA_SERVER = 'wss://socket.donationalerts.ru:443';
const SITES = { magicdrop: 'Magic Drop', ninjacase: 'Ninja Case', zavod: 'Zavod Drop', downgrader: 'Downgrader', cshappy: 'CS Happy' };

const $ = (id) => document.getElementById(id);
const read = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } };

let data = { auctions: [], selected: null, mode: 'normal', duration: 10, seenDonations: [] };
let spinning = false, angle = 0, queued = [], socket = null, currentWinner = null, selectedSite = null;
let winnerAt = 0, winnerTimer = null;

const readChannel = () => String(localStorage.getItem('energyroll_channel') || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
let channel = readChannel(), chatWs = null;
const chat = new Map();   // ник -> сообщения (для окна победителя)

const current = () => data.auctions.find((a) => a.id === data.selected) || null;
const keyOf = (name) => String(name).trim().toLowerCase();
const money = (n) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';
const save = () => { if (!write(STORE_KEY, data)) log('⚠ Не удалось сохранить данные в браузере.'); };

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function log(text) {
  const box = $('donation-log'); box.prepend(el('div', '', text));
  while (box.children.length > 50) box.lastChild.remove();
}
function hue(key) { let h = 0; for (let i = 0; i < key.length; i++) h = ((h << 5) - h + key.charCodeAt(i)) | 0; return (Math.abs(h) % 997 * 137) % 360; }

/* ---------- Честный случай и шансы ---------- */
function random01() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
const weightOf = (a, p) => (a.type === 'weighted' ? p.amount : 1);
const alive = (a) => a.people.filter((p) => !p.out && !p.skip);

/* Доли колеса = вероятность, что стрелка остановится на человеке.
   Обычный режим: w / W.
   На выбывание: (W - w) / (W * (n - 1)). При такой формуле итоговый шанс дойти
   до конца равен ровно w / W, то есть тот же, что и в обычном режиме. */
function slices(a) {
  const list = alive(a);
  const total = list.reduce((s, p) => s + weightOf(a, p), 0);
  const elim = data.mode === 'elimination' && list.length > 1;
  return list.map((p) => ({
    p,
    win: weightOf(a, p) / total,
    part: elim ? (total - weightOf(a, p)) / (total * (list.length - 1)) : weightOf(a, p) / total
  }));
}

/* ---------- Колесо ---------- */
const canvas = $('wheel');
function drawWheel() {
  const a = current(); if (!a) return;
  const area = $('wheel-area');
  const size = Math.max(160, Math.min(area.clientWidth, area.clientHeight) - 4);
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(size * dpr)) { canvas.width = canvas.height = Math.round(size * dpr); canvas.style.width = canvas.style.height = size + 'px'; }
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
  const c = size / 2, r = c - 14;
  const list = slices(a);
  ctx.beginPath(); ctx.arc(c, c, r + 5, 0, Math.PI * 2); ctx.fillStyle = '#c8942e'; ctx.fill();
  ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fillStyle = '#1b0d0d'; ctx.fill();
  let start = angle - Math.PI / 2;
  for (const s of list) {
    const end = start + s.part * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, start, end); ctx.closePath();
    ctx.fillStyle = `hsl(${hue(s.p.key)}, 60%, 42%)`; ctx.fill();
    if (list.length > 1 && list.length <= 200) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke(); }
    const arc = s.part * Math.PI * 2 * r * 0.75;
    if (arc >= 11) {
      ctx.save(); ctx.translate(c, c); ctx.rotate((start + end) / 2);
      const font = Math.min(16, Math.max(9, arc * 0.6));
      ctx.font = `700 ${font}px 'Segoe UI', sans-serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const label = s.p.name.length > 18 ? s.p.name.slice(0, 17) + '…' : s.p.name;
      ctx.fillText(label, r - 10, 0, r - 50); ctx.restore();
    }
    start = end;
  }
  ctx.beginPath(); ctx.arc(c, c, 18, 0, Math.PI * 2); ctx.fillStyle = '#ffd24a'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(c, 34); ctx.lineTo(c - 15, 2); ctx.lineTo(c + 15, 2); ctx.closePath();
  ctx.fillStyle = '#ffd24a'; ctx.fill(); ctx.strokeStyle = '#3a2508'; ctx.lineWidth = 3; ctx.stroke();
}

// Крутит колесо так, чтобы под стрелкой оказалась заранее выбранная доля
function animateTo(list, index, seconds) {
  return new Promise((resolve) => {
    const TAU = Math.PI * 2;
    let before = 0; for (let i = 0; i < index; i++) before += list[i].part;
    const point = (before + list[index].part * (0.1 + random01() * 0.8)) * TAU;
    const from = angle;
    const delta = ((TAU - point - (from % TAU)) % TAU + TAU) % TAU;
    const to = from + delta + TAU * Math.max(4, Math.round(seconds * 0.8));
    const startTime = performance.now(), ms = seconds * 1000;
    let done = false;
    const finish = () => { if (done) return; done = true; angle = to % TAU; drawWheel(); showCurrent(list); resolve(); };
    const frame = (now) => {
      if (done) return;
      const t = Math.min(1, (now - startTime) / ms);
      if (t >= 1) return finish();
      angle = from + (to - from) * (1 - Math.pow(1 - t, 4));
      drawWheel(); showCurrent(list); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(finish, ms + 100);   // в свёрнутой вкладке анимация не идёт, а результат нужен вовремя
  });
}
function showCurrent(list) {
  const TAU = Math.PI * 2;
  let point = (((TAU - (angle % TAU)) % TAU) + TAU) % TAU / TAU;
  for (const s of list) { if (point < s.part) { $('wheel-current').textContent = s.p.name; return; } point -= s.part; }
}

async function spin() {
  const a = current(); if (!a || spinning) return;
  const list = slices(a);
  if (list.length < 2) { log('⚠ Для прокрута нужно минимум 2 участника.'); return; }
  const seconds = Math.min(120, Math.max(3, Math.round(Number($('duration').value) || 10)));
  $('duration').value = seconds; data.duration = seconds;

  let r = random01(), index = list.length - 1;
  for (let i = 0; i < list.length; i++) { r -= list[i].part; if (r < 0) { index = i; break; } }
  const picked = list[index].p;

  spinning = true; $('wheel-banner').hidden = true; render();
  await animateTo(list, index, seconds);

  let winner = null;
  if (data.mode === 'elimination') {
    picked.out = true; save();
    banner('💀 Выбыл: ' + picked.name);
    await new Promise((res) => setTimeout(res, 1600));
    const left = alive(a);
    if (left.length === 1) winner = left[0];
    else banner('Выбыл: ' + picked.name + ' · осталось ' + left.length);
  } else {
    await new Promise((res) => setTimeout(res, 700));
    winner = picked;
  }
  spinning = false;
  const waiting = queued; queued = []; waiting.forEach(applyDonation);
  render();
  if (winner) openWinner(winner);
}
function banner(text) { const b = $('wheel-banner'); b.textContent = text; b.hidden = false; }

/* ---------- Отрисовка ---------- */
function render() {
  const a = current();
  const list = $('auction-list'); list.innerHTML = '';
  if (!data.auctions.length) list.appendChild(el('div', 'empty', 'Розыгрышей пока нет'));
  for (const item of data.auctions) {
    const row = el('div', 'au-item' + (item.id === data.selected ? ' active' : ''));
    const info = el('div', 'au-item-info');
    const name = el('div', 'au-item-name', item.name); name.title = item.name;
    info.append(name, el('div', 'au-item-meta', (item.type === 'weighted' ? 'По сумме' : 'Равные') + ' · от ' + money(item.min) + ' · 👥 ' + item.people.length));
    const del = el('button', 'participant-exclude-btn', '✕'); del.type = 'button'; del.title = 'Удалить розыгрыш'; del.disabled = spinning;
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Удалить розыгрыш «' + item.name + '» вместе с участниками?')) return;
      data.auctions = data.auctions.filter((x) => x.id !== item.id);
      if (data.selected === item.id) data.selected = data.auctions[0] ? data.auctions[0].id : null;
      save(); render();
    });
    row.append(info, del);
    row.addEventListener('click', () => { if (spinning || data.selected === item.id) return; data.selected = item.id; angle = 0; $('wheel-banner').hidden = true; $('wheel-current').textContent = ' '; save(); render(); });
    list.appendChild(row);
  }

  $('no-auction').hidden = !!a; $('wheel-body').hidden = !a;
  $('wheel-title').textContent = a ? '🎡 ' + a.name : '🎡 Колесо';
  $('wheel-info').textContent = a ? (a.type === 'weighted' ? 'Шанс по сумме доната' : 'Равные шансы') + ' · мин. ' + money(a.min) : '';
  $('accept-donations').disabled = !a; $('accept-donations').checked = a ? a.accept : false;
  $('clear-people').disabled = !a || spinning || !a.people.length;
  $('add-name').disabled = $('add-sum').disabled = !a || spinning;
  $('add-sum').hidden = !!a && a.type === 'equal';

  const people = $('people-list'); people.innerHTML = '';
  $('people-count').textContent = a ? a.people.length : 0;
  if (!a || !a.people.length) people.appendChild(el('div', 'empty', 'Пока никого'));
  if (a) {
    const total = alive(a).reduce((s, p) => s + weightOf(a, p), 0);
    const sorted = [...a.people].sort((x, y) => (!!(x.out || x.skip) - !!(y.out || y.skip)) || (a.type === 'weighted' ? y.amount - x.amount : 0));
    for (const p of sorted) {
      const gone = p.out || p.skip;
      const row = el('div', 'au-person' + (gone ? ' out' : ''));
      const dot = el('span', 'au-dot'); dot.style.background = `hsl(${hue(p.key)}, 60%, 48%)`;
      const name = el('span', 'participant-name', p.name); name.title = p.name;
      const sum = el('span', 'au-person-sum', money(a.type === 'equal' ? a.min : p.amount));
      const chance = el('span', 'au-person-chance', gone ? '—' : (weightOf(a, p) / total * 100).toFixed(1) + '%');
      const del = el('button', 'participant-exclude-btn', '✕'); del.type = 'button'; del.title = 'Убрать из розыгрыша'; del.disabled = spinning;
      del.addEventListener('click', () => { a.people = a.people.filter((x) => x !== p); save(); render(); });
      row.append(dot, name, sum, chance, del); people.appendChild(row);
    }
  }

  document.querySelectorAll('.au-mode').forEach((b) => { b.classList.toggle('active', b.dataset.mode === data.mode); b.disabled = spinning || (!!a && a.people.some((p) => p.out)); });
  $('reset-round').disabled = !a || spinning || !a.people.some((p) => p.out || p.skip);
  $('duration').disabled = spinning;
  $('spin-btn').disabled = !a || spinning || alive(a).length < 2;
  $('spin-btn').textContent = spinning ? 'Крутится…' : data.mode === 'elimination' ? '💀 Выбить участника' : '🏆 Крутить колесо';
  $('mode-hint').textContent = data.mode === 'elimination'
    ? 'Кто выпал, тот выбыл. Сектор = шанс выбыть. Процент в списке = шанс победить.'
    : 'Кто выпал, тот победил.';
  drawWheel();
}

/* ---------- Участники и донаты ---------- */
function upsert(a, name, amount) {
  const key = keyOf(name);
  let p = a.people.find((x) => x.key === key);
  if (!p) { p = { key, name: String(name).trim(), amount: 0, out: false, skip: false }; a.people.push(p); }
  p.amount = Math.round((p.amount + amount) * 100) / 100;
  p.out = false; p.skip = false;   // новый донат возвращает в игру
  return p;
}
function applyDonation(d) {
  const a = data.auctions.find((x) => x.id === d.auctionId);
  if (!a) return;
  if (d.amount < a.min) { log('⛔ ' + d.name + ' — ' + money(d.amount) + ': меньше минимума ' + money(a.min)); return; }
  upsert(a, d.name, d.amount); save();
  log('✅ ' + d.name + ' +' + money(d.amount) + ' → ' + a.name);
}
function receiveDonation(raw) {
  let msg = raw; if (typeof msg === 'string') { try { msg = JSON.parse(msg); } catch (e) { return; } }
  if (!msg || (msg.alert_type !== undefined && Number(msg.alert_type) !== 1)) return;   // 1 = донат; подписки и прочее пропускаем
  const amount = Number(msg.amount_main || msg.amount);
  if (!(amount > 0)) return;
  const id = msg.id !== undefined ? String(msg.id) : null;
  if (id) {
    if (data.seenDonations.includes(id)) return;
    data.seenDonations.push(id); if (data.seenDonations.length > 500) data.seenDonations.shift(); save();
  }
  const name = String(msg.username || '').trim() || 'Аноним ' + (id || Date.now()).slice(-4);
  const a = current();
  if (!a) { log('⚠ ' + name + ' — ' + money(amount) + ': розыгрыш не выбран, не добавлен'); return; }
  if (!a.accept) { log('⏸ ' + name + ' — ' + money(amount) + ': приём донатов выключен'); return; }
  const donation = { auctionId: a.id, name, amount };
  if (spinning) { queued.push(donation); log('⏳ ' + name + ' — ' + money(amount) + ': добавится после прокрута'); return; }
  applyDonation(donation); render();
}

function setDaStatus(text, type) { $('da-status').textContent = text; $('da-status').className = 'status status-' + type; }
function connectDonations() {
  const token = $('da-token').value.trim();
  if (!token) { setDaStatus('Вставьте токен', 'off'); return; }
  if (typeof window.io !== 'function') { setDaStatus('Не загрузилась библиотека, обновите страницу', 'off'); return; }
  disconnectDonations();
  try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
  setDaStatus('Подключение…', 'wait');
  socket = window.io(DA_SERVER, { transports: ['websocket'], reconnection: true, forceNew: true });
  // Сервер не сообщает, верный ли токен, поэтому «готово» показываем только после первого доната
  socket.on('connect', () => { socket.emit('add-user', { token, type: 'minor' }); setDaStatus('Ждём донат (проверьте тестовым)', 'wait'); });
  socket.on('donation', (m) => { setDaStatus('Донаты приходят', 'ok'); receiveDonation(m); });
  socket.on('disconnect', () => setDaStatus('Связь потеряна, переподключаемся…', 'wait'));
  socket.on('connect_error', () => setDaStatus('Нет связи с DonationAlerts', 'off'));
  $('da-disconnect').disabled = false;
}
function disconnectDonations() {
  if (socket) { socket.off(); socket.close(); socket = null; }
  $('da-disconnect').disabled = true; setDaStatus('Донаты не подключены', 'off');
}

/* ---------- Чат (только чтение, без входа в Twitch) ---------- */
function remember(login, displayName, text, time) {
  const msg = { text, time };
  const keys = new Set([keyOf(login), keyOf(displayName)]);
  for (const k of keys) { if (!chat.has(k)) chat.set(k, []); const arr = chat.get(k); arr.push(msg); if (arr.length > 100) arr.shift(); }
  if (currentWinner && keys.has(currentWinner.key)) {
    appendMessage(msg, true);
    if (winnerTimer) { clearInterval(winnerTimer); winnerTimer = null; $('winner-timer').textContent = duration(Date.now() - winnerAt); $('winner-timer').classList.add('timer-done'); }
  }
}
function loadChatHistory() {
  const saved = read('energyroll_chat_state_' + channel, null); if (!saved) return;
  const names = new Map(saved.users || []);
  for (const [login, msgs] of saved.messages || []) for (const m of msgs) remember(login, names.get(login) || login, m.text, new Date(m.time));
}
function connectChat() {
  if (!channel) return;
  if (window.Auth && Auth.needs(channel)) {
    const wanted = channel;
    Auth.ensure('channel').then((ok) => { if (ok && channel === wanted) connectChat(); });
    return;
  }
  const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443'); chatWs = ws;
  ws.onopen = () => { ws.send('CAP REQ :twitch.tv/tags\r\n'); ws.send('PASS SCHMOOPIIE\r\n'); ws.send('NICK justinfan' + Math.floor(Math.random() * 99999) + '\r\n'); ws.send('JOIN #' + channel + '\r\n'); };
  ws.onmessage = (event) => {
    for (const line of event.data.split('\r\n')) {
      if (line.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv\r\n'); continue; }
      const m = line.match(/^(?:@(\S+) )?:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/); if (!m) continue;
      const dn = (m[1] || '').match(/(?:^|;)display-name=([^;]*)/);
      remember(m[2], (dn && dn[1]) || m[2], m[3], new Date());
    }
  };
  ws.onclose = () => setTimeout(() => { if (chatWs === ws) connectChat(); }, 5000);
}

/* ---------- Окно победителя ---------- */
const duration = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function appendMessage(msg, isNew) {
  const box = $('winner-messages'); const empty = box.querySelector('.empty'); if (empty) empty.remove();
  const row = el('div', 'winner-msg ' + (isNew ? 'winner-msg-new' : 'winner-msg-dim'));
  row.append(el('span', 'winner-msg-time', msg.time.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })), document.createTextNode(msg.text));
  box.prepend(row);
}
function updateCommit() { $('modal-payout-btn').disabled = !(selectedSite && $('modal-payout-input').value.trim() && $('modal-dep-input').value.trim()); }
function openWinner(p) {
  currentWinner = { key: p.key, name: p.name };
  $('winner-name').textContent = p.name;
  $('modal-payout-input').value = ''; $('modal-dep-input').value = ''; updateCommit();
  const box = $('winner-messages'); box.innerHTML = '';
  const history = chat.get(p.key) || [];
  if (!history.length) box.appendChild(el('div', 'empty', channel ? 'Сообщений от этого ника в чате пока нет' : 'Подключите канал на главной странице, чтобы видеть чат'));
  else history.forEach((m) => appendMessage(m, false));
  winnerAt = Date.now(); clearInterval(winnerTimer);
  $('winner-timer').textContent = '0:00'; $('winner-timer').classList.remove('timer-done');
  winnerTimer = setInterval(() => { $('winner-timer').textContent = duration(Date.now() - winnerAt); }, 250);
  $('winner-modal').classList.add('active');
  if (window.WinnerInfo) WinnerInfo.load([p.key, p.name]);
}
function closeWinner() { clearInterval(winnerTimer); winnerTimer = null; currentWinner = null; $('winner-modal').classList.remove('active'); if (window.WinnerInfo) WinnerInfo.reset(); }
let rerollAsking = false;
async function reroll() {
  const a = current(); if (!a || !currentWinner || rerollAsking) return;
  // Сначала причина рерола — она попадёт в «Информацию» об этом человеке
  if (window.WinnerInfo) {
    const who = currentWinner;
    rerollAsking = true;
    let reason = null;
    try { reason = await WinnerInfo.askReason(who.name); } finally { rerollAsking = false; }
    if (!reason || currentWinner !== who) return;
    WinnerInfo.recordReroll({ name: who.name, login: who.key, reason });
    log('🔄 Рерол: ' + who.name + ' — ' + WinnerInfo.reasonLabel(reason));
  }
  const p = a.people.find((x) => x.key === currentWinner.key);
  if (data.mode === 'elimination') a.people.forEach((x) => { x.out = false; });   // игра на выбывание начинается заново
  if (p) p.skip = true;
  closeWinner(); save(); $('wheel-banner').hidden = true; render();
  const left = alive(a);
  if (left.length === 1 && data.mode === 'normal') openWinner(left[0]);
  else if (!left.length) log('⚠ Других участников нет.');
  else if (data.mode === 'normal') spin();
  else banner('Рерол: ' + (p ? p.name : '') + ' исключён, начинаем выбывание заново');
}

// Передаём победителя на главную вкладку; если она закрыта, сохраняем так, чтобы главная подхватила позже
function sendWinner(winner) {
  const entry = () => {
    const key = 'energyroll_chat_state_' + (channel || 'offline');
    const saved = read(key, {});
    saved.currentStreamWinners = [{ id: 'temp_' + Date.now() + '_auc', createdAt: new Date().toISOString(), ...winner }, ...(saved.currentStreamWinners || [])];
    write(key, saved);
  };
  if (!('BroadcastChannel' in window)) { entry(); return; }
  const bus = new BroadcastChannel('energyroll'), reqId = String(Date.now());
  const timer = setTimeout(() => { bus.close(); entry(); log('💾 Победитель сохранён. Появится в истории после открытия главной страницы.'); }, 1500);
  bus.onmessage = ({ data: m }) => {
    if (!m || m.type !== 'pong' || m.reqId !== reqId) return;
    clearTimeout(timer);
    bus.postMessage({ type: 'add-winner', channel, tabId: m.tabId, ...winner });
    bus.close(); log('🏆 Победитель добавлен в историю: ' + winner.name);
  };
  bus.postMessage({ type: 'ping', channel, reqId });
}
function commitWinner() {
  if (!currentWinner || $('modal-payout-btn').disabled) return;
  sendWinner({ name: currentWinner.name, payout: $('modal-payout-input').value.trim(), dep: $('modal-dep-input').value.trim(), site: selectedSite });
  closeWinner();
}

/* ---------- Запуск ---------- */
function bind() {
  $('create-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (spinning) return;
    const name = $('new-name').value.trim(), min = Number($('new-min').value);
    if (!name) { $('new-name').focus(); return; }
    if (!(min > 0)) { $('new-min').focus(); return; }
    const a = { id: 'a' + Date.now(), name, type: $('new-type').value, min, accept: true, people: [] };
    data.auctions.unshift(a); data.selected = a.id; $('new-name').value = ''; angle = 0;
    $('wheel-banner').hidden = true; $('wheel-current').textContent = ' '; save(); render();
  });
  $('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const a = current(); if (!a || spinning) return;
    const name = $('add-name').value.trim(); if (!name) { $('add-name').focus(); return; }
    if (a.type === 'equal') { if (!a.people.some((p) => p.key === keyOf(name))) upsert(a, name, a.min); else upsert(a, name, 0); }
    else {
      const sum = Number($('add-sum').value);
      if (!(sum > 0)) { $('add-sum').focus(); return; }
      upsert(a, name, sum);
    }
    $('add-name').value = ''; $('add-sum').value = ''; $('add-name').focus(); save(); render();
  });
  $('accept-donations').addEventListener('change', (e) => { const a = current(); if (a) { a.accept = e.target.checked; save(); } });
  $('clear-people').addEventListener('click', () => { const a = current(); if (a && confirm('Очистить участников розыгрыша?')) { a.people = []; $('wheel-banner').hidden = true; $('wheel-current').textContent = ' '; save(); render(); } });
  $('reset-round').addEventListener('click', () => { const a = current(); if (!a) return; a.people.forEach((p) => { p.out = false; p.skip = false; }); $('wheel-banner').hidden = true; save(); render(); });
  document.querySelectorAll('.au-mode').forEach((b) => b.addEventListener('click', () => { data.mode = b.dataset.mode; $('wheel-banner').hidden = true; save(); render(); }));
  $('duration').addEventListener('change', () => { data.duration = Math.min(120, Math.max(3, Math.round(Number($('duration').value) || 10))); $('duration').value = data.duration; save(); });
  $('spin-btn').addEventListener('click', spin);

  $('da-connect').addEventListener('click', connectDonations);
  $('da-disconnect').addEventListener('click', () => { disconnectDonations(); try { localStorage.removeItem(TOKEN_KEY); } catch (e) {} $('da-token').value = ''; });

  const modal = $('winner-modal');
  $('close-modal').addEventListener('click', closeWinner);
  modal.querySelector('.modal-backdrop').addEventListener('click', closeWinner);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && currentWinner) closeWinner(); });
  $('reroll-btn').addEventListener('click', reroll);
  $('modal-payout-btn').addEventListener('click', commitWinner);
  $('modal-payout-input').addEventListener('input', updateCommit);
  $('modal-dep-input').addEventListener('input', updateCommit);
  $('site-buttons').addEventListener('click', (e) => {
    const btn = e.target.closest('.site-btn'); if (!btn || !SITES[btn.dataset.site]) return;
    selectedSite = btn.dataset.site;
    $('site-buttons').querySelectorAll('.site-btn').forEach((b) => b.classList.toggle('active', b === btn)); updateCommit();
  });
  $('copy-winner-btn').addEventListener('click', async () => {
    if (!currentWinner) return;
    try { await navigator.clipboard.writeText(currentWinner.name); $('copy-winner-btn').textContent = '✓'; setTimeout(() => { $('copy-winner-btn').textContent = '📋'; }, 1200); } catch (e) {}
  });
  $('half-window-btn').addEventListener('click', () => { const half = modal.classList.toggle('half-window'); $('half-window-btn').textContent = half ? '◻' : '◧'; });

  new ResizeObserver(() => drawWheel()).observe($('wheel-area'));
  window.addEventListener('storage', (e) => {
    if (e.key === 'energyroll_theme') applyTheme();
    if (e.key === 'energyroll_channel' && readChannel() !== channel) {   // на главной сменили канал
      channel = readChannel(); chat.clear();
      if (chatWs) { const old = chatWs; chatWs = null; old.close(); }
      loadChatHistory(); connectChat();
    }
  });
}
function applyTheme() { document.documentElement.setAttribute('data-theme', localStorage.getItem('energyroll_theme') || 'red-light'); }

function start() {
  data = Object.assign(data, read(STORE_KEY, {}));
  $('duration').value = data.duration;
  if (window.WinnerInfo) WinnerInfo.init({ getChannel: () => channel, getLocalWinners: () => (read('energyroll_chat_state_' + (channel || 'offline'), {}).currentStreamWinners || []) });
  bind(); render(); loadChatHistory(); connectChat();
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) { $('da-token').value = token; connectDonations(); }
  if (new URLSearchParams(location.search).has('dev')) {
    let n = 0; const names = ['PixelSniper', 'Кабанчик', 'ShadowFox', 'DropHunter', 'LuckyNoob', 'ToxicAndy'];
    $('test-donation').hidden = false;
    $('test-donation').addEventListener('click', () => receiveDonation(JSON.stringify({ id: 'test' + Date.now() + n, alert_type: '1', username: names[n++ % names.length], amount: String(50 + Math.floor(random01() * 20) * 50), currency: 'RUB' })));
  }
}

applyTheme();
// Работает только одна вкладка розыгрышей, иначе каждый донат засчитался бы дважды
if (navigator.locks) {
  $('tab-lock').hidden = false;
  navigator.locks.request('energyroll_auctions', () => { $('tab-lock').hidden = true; start(); return new Promise(() => {}); });
} else start();
})();
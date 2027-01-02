/* ==========================================================
   EnergyRoll — «Информация» о победителе и причины рерола
   Общий модуль для главной страницы и вкладки розыгрышей.
   - Кнопка «ℹ️ Информация» под ником: выпадал ли раньше, когда, сайт, вывод, деп, рероллы.
   - Окно выбора причины рерола.
   Рероллы сохраняются в браузере и отправляются на сервер; если сервер недоступен,
   отправка повторяется автоматически.
   ========================================================== */
(function () {
'use strict';

const API = 'https://energyroll-api.onrender.com/api';
const SITE_NAMES = { magicdrop: 'Magic Drop', ninjacase: 'Ninja Case', zavod: 'Zavod Skin', downgrader: 'Downgrader', cshappy: 'CS Happy' , skinsarena: 'Skins Arena' , onecase: 'One Case', beecase: 'Bee Case', icedrop: 'Ice Drop' };
const SITE_ICONS = { magicdrop: 'magic.jpg', ninjacase: 'ninja.jpg', zavod: 'zavod.jpg', downgrader: 'downgrader.jpg', cshappy: 'cshappy.jpg' , skinsarena: 'skinsarena.jpg' , onecase: 'onecase.jpg', beecase: 'beecase.jpg', icedrop: 'icedrop.jpg' };
const REASONS = [
  { id: 'no_answer',  icon: '⏱', label: 'Не успел ответить' },
  { id: 'rules',      icon: '📜', label: 'Не подходит по правилам' },
  { id: 'suspicious', icon: '🕵️', label: 'Подозрительный аккаунт' },
  { id: 'cooldown', icon: '⏱', label: 'КД' },
  { id: 'custom', icon: '✏️', label: 'Своя причина' }
];
const REASON_LABEL = Object.fromEntries(REASONS.map((r) => [r.id, r.icon + ' ' + r.label]));

let cfg = { getChannel: () => '', getLocalWinners: () => [] };
let loadToken = 0, lastNames = [];

const $ = (id) => document.getElementById(id);
// Своя причина передаётся строкой 'custom:текст'
const reasonText = (id, comment) => {
  const s = String(id || '');
  if (s.startsWith('custom:')) return '✏️ ' + s.slice(7);
  if (s === 'custom' && comment) return '✏️ ' + comment;
  return REASON_LABEL[s] || s;
};
const norm = (s) => String(s || '').trim().replace(/^@/, '').toLowerCase();
const rerollsKey = () => 'energyroll_rerolls_' + (cfg.getChannel() || 'offline');
const readRerolls = () => { try { return JSON.parse(localStorage.getItem(rerollsKey())) || []; } catch (e) { return []; } };
const writeRerolls = (list) => { try { localStorage.setItem(rerollsKey(), JSON.stringify(list.slice(-500))); } catch (e) {} };
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
const num = (v) => parseFloat(String(v || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
const rub = (v) => num(v).toLocaleString('ru-RU') + ' ₽';
function when(iso) {
  const d = new Date(iso); if (isNaN(d)) return '—';
  const text = d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  const ago = days <= 0 ? 'сегодня' : days === 1 ? 'вчера' : days + ' дн. назад';
  return text + ' · ' + ago;
}
function plural(n, one, few, many) { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; }

// Бесплатный Render «засыпает» и первый запрос может идти до минуты, поэтому ждём долго
async function fetchJson(url, opts, ms = 60000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try {
    let r;
    try { r = await fetch(url, { ...opts, signal: ctrl.signal }); }
    catch (e) { const err = new Error(e.name === 'AbortError' ? 'timeout' : 'network'); err.kind = err.message; throw err; }
    if (!r.ok) { const err = new Error('HTTP ' + r.status); err.kind = 'http'; err.status = r.status; throw err; }
    return r.status === 204 ? null : await r.json();
  } finally { clearTimeout(t); }
}
function offlineText(e) {
  if (!e || e.kind === 'nochannel') return '⚠ Канал не подключён на главной странице — показаны только данные этого браузера';
  if (e.kind === 'http' && e.status === 404) return '⚠ На сервере нет новой версии (index.js и models/Reroll.js не залиты на Render) — показаны только данные этого браузера';
  if (e.kind === 'http') return '⚠ Сервер ответил ошибкой ' + e.status + ' — показаны только данные этого браузера';
  if (e.kind === 'timeout') return '⚠ Сервер не ответил за минуту — показаны только данные этого браузера';
  return '⚠ Нет связи с сервером — показаны только данные этого браузера';
}

/* ---------- Рероллы: сохранить и отправить на сервер ---------- */
function recordReroll({ name, login, reason }) {
  let comment = '';
  if (String(reason).startsWith('custom:')) { comment = reason.slice(7); reason = 'custom'; }
  const list = readRerolls();
  const item = { localId: 'r' + Date.now() + Math.random().toString(36).slice(2, 6), name: String(name || login || '').trim(), login: norm(login), reason, comment, createdAt: new Date().toISOString(), synced: false };
  list.push(item); writeRerolls(list);
  flushRerolls();
  return item;
}
let flushing = false;
async function flushRerolls() {
  const streamer = cfg.getChannel(); if (!streamer || flushing) return;
  flushing = true;
  try {
    for (const item of readRerolls().filter((r) => !r.synced)) {
      try {
        const saved = await fetchJson(`${API}/rerolls`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ streamer, name: item.name, login: item.login, reason: item.reason, comment: item.comment || '', createdAt: item.createdAt }) });
        const list = readRerolls(); const x = list.find((r) => r.localId === item.localId);
        if (x) { x.synced = true; x.serverId = saved && saved.id; writeRerolls(list); }
      } catch (e) {
        if (e.status === 400) continue;   // сервер не принял эту запись — не задерживаем остальные
        break;                            // нет связи — попробуем позже
      }
    }
  } finally { flushing = false; }
}

/* ---------- Окно выбора причины рерола ---------- */
function ensureReasonModal() {
  let m = $('reroll-reason-modal'); if (m) return m;
  m = el('div', 'modal reroll-reason-modal'); m.id = 'reroll-reason-modal';
  const backdrop = el('div', 'modal-backdrop');
  const box = el('div', 'modal-content reroll-reason-content');
  box.appendChild(el('div', 'reroll-reason-icon', '🔄'));
  box.appendChild(el('h2', 'reroll-reason-title', 'Причина рерола'));
  const who = el('div', 'reroll-reason-who'); who.id = 'reroll-reason-who'; box.appendChild(who);
  const list = el('div', 'reroll-reason-list');
  REASONS.forEach((r, i) => {
    const b = el('button', 'reroll-reason-btn'); b.type = 'button'; b.dataset.reason = r.id;
    b.append(el('span', 'reroll-reason-key', String(i + 1)), el('span', 'reroll-reason-emoji', r.icon), el('span', '', r.label));
    list.appendChild(b);
  });
  box.appendChild(list);
  const form = el('form', 'reroll-reason-custom'); form.hidden = true;
  const input = el('input', 'reroll-reason-input'); input.type = 'text'; input.maxLength = 120; input.placeholder = 'Напишите причину…'; input.autocomplete = 'off';
  const ok = el('button', 'btn btn-primary reroll-reason-ok', 'Рерол'); ok.type = 'submit';
  form.append(input, ok); box.appendChild(form);
  const cancel = el('button', 'btn btn-secondary reroll-reason-cancel', 'Отмена'); cancel.type = 'button'; cancel.dataset.reason = '';
  box.appendChild(cancel);
  m.append(backdrop, box); document.body.appendChild(m);
  return m;
}
// Возвращает id причины или null, если стример передумал
function askReason(displayName) {
  const m = ensureReasonModal();
  $('reroll-reason-who').textContent = displayName || '';
  const form = m.querySelector('.reroll-reason-custom'), input = m.querySelector('.reroll-reason-input');
  form.hidden = true; input.value = '';
  m.classList.add('active');
  return new Promise((resolve) => {
    const openCustom = () => { form.hidden = false; input.focus(); };
    const pick = (id) => (id === 'custom' ? openCustom() : done(id));
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return input.focus();
      done('custom:' + text);
    };
    const done = (v) => { input.blur(); m.classList.remove('active'); m.onclick = null; form.onsubmit = null; window.removeEventListener('keydown', onKey, true); resolve(v); };
    m.onclick = (e) => {
      if (e.target.classList.contains('modal-backdrop')) return done(null);
      const b = e.target.closest('[data-reason]'); if (b) { if (b.dataset.reason) pick(b.dataset.reason); else done(null); }
    };
    // Esc закрывает только это окно (а не окно победителя под ним), цифры — быстрый выбор
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(null); }
      else if (/^[1-9]$/.test(e.key) && REASONS[Number(e.key) - 1] && !e.target.closest('input, textarea')) { e.preventDefault(); e.stopImmediatePropagation(); pick(REASONS[Number(e.key) - 1].id); }
    };
    window.addEventListener('keydown', onKey, true);
  });
}

/* ---------- Кнопка и панель «Информация» ---------- */
function setBadge(text, kind) {
  const b = $('winner-info-badge'); if (!b) return;
  b.textContent = text; b.className = 'winner-info-badge' + (kind ? ' ' + kind : ''); b.hidden = !text;
}
function setPanelOpen(open) {
  const p = $('winner-info-panel'), btn = $('winner-info-btn'); if (!p || !btn) return;
  p.hidden = !open; btn.classList.toggle('active', open);
}

function renderInfo({ wins, rerolls, offline }) {
  const p = $('winner-info-panel'); if (!p) return;
  p.innerHTML = '';
  if (offline) p.appendChild(el('div', 'winner-info-note', offlineText(offline)));

  // Победы
  const winHead = el('div', 'winner-info-head ' + (wins.length ? 'warn' : 'ok'));
  if (wins.length) {
    const total = wins.reduce((s, w) => s + num(w.payout), 0);
    winHead.textContent = `🏆 Уже выпадал ${wins.length} ${plural(wins.length, 'раз', 'раза', 'раз')} · всего вывод ${total.toLocaleString('ru-RU')} ₽`;
  } else winHead.textContent = '✅ Раньше не выпадал';
  p.appendChild(winHead);
  wins.forEach((w) => {
    // за баллы: пока сервер не обновлён, признак берётся из списка победителей в этом браузере
    const points = w.forPoints || (cfg.getLocalWinners() || []).some((l) => l && l.forPoints && String(l.id) === String(w.id));
    const row = el('div', 'winner-info-item' + (points ? ' points' : ''));
    const top = el('div', 'winner-info-line');
    top.appendChild(el('span', 'winner-info-date', when(w.createdAt)));
    if (points) top.appendChild(el('span', 'winner-info-tag points', '💎 за баллы'));
    if (w._local) top.appendChild(el('span', 'winner-info-tag', 'не в базе'));
    row.appendChild(top);
    const meta = el('div', 'winner-info-line');
    const site = el('span', 'winner-info-site');
    if (w.site && SITE_NAMES[w.site]) {
      const img = el('img', 'site-icon'); img.src = SITE_ICONS[w.site]; img.alt = ''; site.append(img, document.createTextNode(SITE_NAMES[w.site]));
    } else site.textContent = 'сайт не указан';
    meta.appendChild(site);
    meta.appendChild(el('span', 'winner-info-payout', '💰 ' + (String(w.payout || '').trim() ? rub(w.payout) : '—')));
    if (String(w.dep || '').trim()) meta.appendChild(el('span', 'winner-info-dep', '💳 ' + rub(w.dep)));
    row.appendChild(meta);
    p.appendChild(row);
  });

  // Рероллы
  const rrHead = el('div', 'winner-info-head ' + (rerolls.length ? 'warn' : 'ok'));
  rrHead.textContent = rerolls.length ? `🔄 Рероллы: ${rerolls.length}` : '🔄 Рероллов не было';
  p.appendChild(rrHead);
  rerolls.forEach((r) => {
    const row = el('div', 'winner-info-item reroll');
    const line = el('div', 'winner-info-line');
    line.append(el('span', 'winner-info-date', when(r.createdAt)), el('span', 'winner-info-reason reason-' + r.reason, reasonText(r.reason, r.comment)));
    row.appendChild(line); p.appendChild(row);
  });

  // Значок на кнопке — видно сразу, без раскрытия
  const parts = [];
  if (wins.length) parts.push('🏆 ' + wins.length);
  if (rerolls.length) parts.push('🔄 ' + rerolls.length);
  setBadge(parts.length ? parts.join(' · ') : 'новый', parts.length ? 'warn' : 'ok');
}

// names: варианты ника (логин, отображаемое имя)
async function load(names) {
  const token = ++loadToken;
  lastNames = [...new Set(names.map(norm).filter(Boolean))];
  setPanelOpen(false);
  const p = $('winner-info-panel'); if (p) { p.innerHTML = ''; p.appendChild(el('div', 'winner-info-note', 'Загрузка…')); }
  setBadge('…', '');
  const slow = setTimeout(() => { if (token === loadToken && p && p.textContent === 'Загрузка…') p.firstChild.textContent = 'Сервер просыпается, это может занять до минуты…'; }, 4000);
  if (!lastNames.length) { renderInfo({ wins: [], rerolls: [] }); return; }
  const match = (s) => lastNames.includes(norm(s));

  // Локальные данные: победители, ещё не дошедшие до базы, и неотправленные рероллы
  const seen = new Set(); const localWins = [];
  (cfg.getLocalWinners() || []).forEach((w) => { if (w && match(w.name) && !seen.has(w.id)) { seen.add(w.id); localWins.push(w); } });
  const localRerolls = readRerolls().filter((r) => match(r.name) || match(r.login));

  let wins, rerolls, offline = false;
  const streamer = cfg.getChannel();
  try {
    if (!streamer) { const err = new Error('no channel'); err.kind = 'nochannel'; throw err; }
    const res = await fetchJson(`${API}/history?streamer=${encodeURIComponent(streamer)}&names=${encodeURIComponent(lastNames.join(','))}`);
    const serverIds = new Set(res.wins.map((w) => String(w.id)));
    wins = [...res.wins, ...localWins.filter((w) => String(w.id).startsWith('temp_') && !serverIds.has(String(w.id))).map((w) => ({ ...w, _local: true }))];
    rerolls = [...res.rerolls, ...localRerolls.filter((r) => !r.synced)];
  } catch (e) {
    offline = e;
    wins = localWins.map((w) => ({ ...w, _local: String(w.id).startsWith('temp_') }));
    rerolls = localRerolls;
  }
  clearTimeout(slow);
  if (token !== loadToken) return;   // уже открыт другой победитель
  const byDate = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
  renderInfo({ wins: wins.sort(byDate), rerolls: rerolls.sort(byDate), offline });
}
function reset() { loadToken++; lastNames = []; setPanelOpen(false); setBadge('', ''); const p = $('winner-info-panel'); if (p) p.innerHTML = ''; }

function init(options) {
  cfg = { ...cfg, ...options };
  const btn = $('winner-info-btn');
  if (btn) btn.addEventListener('click', () => { const p = $('winner-info-panel'); setPanelOpen(p && p.hidden); });
  flushRerolls();
  setInterval(flushRerolls, 30000);
  window.addEventListener('online', flushRerolls);
}

window.WinnerInfo = { init, load, reset, askReason, recordReroll, reasonLabel: (id) => reasonText(id) };
})();
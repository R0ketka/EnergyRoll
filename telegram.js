/* ==========================================================
   EnergyRoll — телеграм победителя.
   Хранится на сервере (под паролем) и копией в этом браузере.
   ========================================================== */
(function () {
'use strict';
const API = 'https://energyroll-api.onrender.com/api/contacts/';
const KEY = 'energyroll_telegram';   // { login: { v: значение, dirty: не отправлено на сервер } }

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const store = (login, v, dirty) => { try { const all = load(); all[login] = { v, dirty }; localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} };

// «https://t.me/nick», «t.me/nick», «nick» -> «@nick»; номер телефона и прочее не трогаем
function normalize(text) {
  const v = text.trim().replace(/^(https?:\/\/)?(t\.me|telegram\.me)\//i, '');
  return /^@?[a-z][a-z0-9_]{3,31}$/i.test(v) ? '@' + v.replace(/^@/, '') : v;
}

const anchor = document.querySelector('.winner-name-row');
if (!anchor) return;
const row = document.createElement('div');
row.id = 'tg-row'; row.hidden = true;
row.innerHTML = '<label for="tg-input">✈️ Телеграм</label>'
  + '<input id="tg-input" type="text" maxlength="64" placeholder="@username" autocomplete="off" spellcheck="false">'
  + '<button id="tg-copy" type="button">📋 Копировать</button><div id="tg-status" role="status"></div>';
anchor.after(row);
const input = row.querySelector('#tg-input'), copy = row.querySelector('#tg-copy'), status = row.querySelector('#tg-status');

let current = null;              // чей телеграм сейчас в поле
const timers = new Map();
const say = (login, text) => { if (login === current) status.textContent = text; };

async function send(login) {
  clearTimeout(timers.get(login)); timers.delete(login);
  const entry = load()[login];
  if (!entry || !entry.dirty) return;
  try {
    const r = await fetch(API + encodeURIComponent(login), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telegram: entry.v }) });
    if (!r.ok) throw new Error(r.status);
    if (load()[login].v === entry.v) { store(login, entry.v, false); say(login, '✓ Сохранено'); }
  } catch (e) { say(login, '⚠ Сохранено только в этом браузере, сервер не ответил'); }
}

async function show(login) {
  const entry = load()[login];
  input.value = entry ? entry.v : '';
  copy.disabled = !input.value;
  status.textContent = '';
  if (entry && entry.dirty) { send(login); return; }
  try {
    const r = await fetch(API + encodeURIComponent(login));
    if (!r.ok) return;
    const { telegram } = await r.json();
    const fresh = load()[login];
    if (login !== current || (fresh && fresh.dirty)) return;   // пока ждали, стример уже печатает
    input.value = telegram; copy.disabled = !telegram; store(login, telegram, false);
  } catch (e) {}
}

input.addEventListener('input', () => {
  const login = current;
  if (!login) return;
  store(login, normalize(input.value), true);
  copy.disabled = !input.value.trim();
  status.textContent = '';
  clearTimeout(timers.get(login));
  timers.set(login, setTimeout(() => send(login), 900));
});
input.addEventListener('change', () => { input.value = normalize(input.value); if (current) send(current); });
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } if (e.key !== 'Escape') e.stopPropagation(); });

copy.addEventListener('click', async () => {
  const text = normalize(input.value);
  if (!text) return;
  try { await navigator.clipboard.writeText(text); }
  catch (e) { input.select(); document.execCommand('copy'); }
  copy.textContent = '✓ Скопировано';
  setTimeout(() => { copy.textContent = '📋 Копировать'; }, 1500);
});

setInterval(() => {
  const login = !state.isSpinning && els.modal.classList.contains('active') && state.currentWinner ? state.currentWinner : null;
  if (login === current) return;
  if (current) send(current);
  current = login; row.hidden = !login;
  if (login) show(login);
}, 300);
})();

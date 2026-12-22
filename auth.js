/* ==========================================================
   EnergyRoll — вход по паролю.
   ЗДЕСЬ НЕТ ПАРОЛЕЙ: пароль вводит человек, проверяет только сервер.
   Браузер получает временный пропуск (токен) и хранит его до закрытия вкладки.
   ========================================================== */
(function () {
'use strict';
const API = 'https://energyroll-api.onrender.com/api';
const PROTECTED = ['eneeergyshow'];   // каналы с паролем (такой же список в index.js на сервере)
const TITLES = { channel: 'Пароль канала', admin: 'Пароль администратора' };

const read = (role) => {
  try {
    const t = sessionStorage.getItem('energyroll_token_' + role);
    return t && Number(t.split('.')[1]) > Date.now() ? t : null;
  } catch (e) { return null; }
};
const memory = {};   // если sessionStorage недоступен
const token = (role) => read(role) || memory[role] || null;
const has = (role) => !!token(role) || (role === 'channel' && !!token('admin'));
const norm = (c) => String(c || '').trim().toLowerCase().replace(/^#/, '').replace(/[^a-z0-9_]/g, '');

// Ко всем запросам в наш API добавляем пропуски
const realFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  const list = [token('admin'), token('channel')].filter(Boolean);
  if (url.startsWith(API) && list.length) {
    const headers = new Headers(init.headers || {});
    headers.set('X-Auth', list.join(','));
    init = { ...init, headers };
  }
  return realFetch(input, init);
};

function prompt_(role) {
  return new Promise((resolve) => {
    const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const m = make('div', 'modal reroll-reason-modal active'); m.style.zIndex = '3000';
    const box = make('form', 'modal-content reroll-reason-content');
    const input = make('input', 'reroll-reason-input'); input.type = 'password'; input.placeholder = 'Введите пароль'; input.autocomplete = 'current-password'; input.style.flex = 'none';
    const note = make('div', 'reroll-reason-title'); note.style.letterSpacing = '0'; note.style.textTransform = 'none';
    const ok = make('button', 'btn btn-primary reroll-reason-ok', 'Войти'); ok.type = 'submit';
    const cancel = make('button', 'btn btn-secondary reroll-reason-cancel', 'Отмена'); cancel.type = 'button';
    box.append(make('div', 'reroll-reason-icon', '🔒'), make('div', 'reroll-reason-who', TITLES[role]), input, note, ok, cancel);
    m.append(make('div', 'modal-backdrop'), box);
    document.body.appendChild(m); input.focus();
    const done = (v) => { window.removeEventListener('keydown', onKey, true); m.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); } };
    window.addEventListener('keydown', onKey, true);
    cancel.onclick = () => done(false);
    box.onsubmit = async (e) => {
      e.preventDefault();
      if (!input.value) return input.focus();
      ok.disabled = true; note.textContent = 'Проверяю… сервер может просыпаться до минуты';
      try {
        const r = await realFetch(API + '/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, password: input.value }) });
        if (r.ok) {
          const { token: t } = await r.json();
          memory[role] = t;
          try { sessionStorage.setItem('energyroll_token_' + role, t); } catch (err) {}
          return done(true);
        }
        note.textContent = r.status === 401 ? '❌ Неверный пароль'
          : r.status === 429 ? '⏳ Слишком много попыток, подождите 15 минут'
          : r.status === 503 ? '⚠ Пароль не задан на сервере'
          : r.status === 404 ? '⚠ Сервер ещё не обновлён (нет входа по паролю)'
          : '⚠ Ошибка сервера ' + r.status;
      } catch (err) { note.textContent = '⚠ Нет связи с сервером'; }
      ok.disabled = false; input.value = ''; input.focus();
    };
  });
}

// Окна показываются по очереди, а не друг поверх друга
let queue = Promise.resolve();
function ensure(role) {
  const next = queue.then(() => (has(role) ? true : prompt_(role)));
  queue = next.catch(() => false);
  return next;
}

window.Auth = { ensure, needs: (channel) => PROTECTED.includes(norm(channel)) && !has('channel') };
})();

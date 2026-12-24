/* ==========================================================
   EnergyRoll — вход по паролю.
   ПАРОЛЕЙ ЗДЕСЬ НЕТ: пароль вводит человек, проверяет только сервер.
   Браузер получает временный пропуск и хранит его, пока открыта вкладка.
   Обычная страница — пароль сайта, страница с ?admin — пароль администратора.
   ========================================================== */
(function () {
'use strict';
const API = 'https://energyroll-api.onrender.com/api';
const role = new URLSearchParams(location.search).has('admin') ? 'admin' : 'site';
const KEY = 'energyroll_token_';

const read = (r) => {
  try {
    const t = sessionStorage.getItem(KEY + r);
    return t && Number(t.split('.')[1]) > Date.now() ? t : null;
  } catch (e) { return null; }
};
const tokens = () => [read('admin'), read('site')].filter(Boolean);
// пропуск администратора открывает и обычную страницу, но не наоборот
const allowed = () => !!read('admin') || (role === 'site' && !!read('site'));

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  if (!url.startsWith(API)) return realFetch(input, init);
  const list = tokens();
  const headers = new Headers(init.headers || {});
  if (list.length) headers.set('X-Auth', list.join(','));
  const res = await realFetch(input, { ...init, headers });
  // пропуск перестал действовать (истёк или пароль сменили) — спрашиваем заново
  if (res.status === 401 && list.length) {
    try { sessionStorage.removeItem(KEY + 'admin'); sessionStorage.removeItem(KEY + 'site'); } catch (e) {}
    location.reload();
  }
  return res;
};

function showGate() {
  const make = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
  const gate = make('div', 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:#14080c;font-family:system-ui,sans-serif;color:#fff;');
  const form = make('form', 'width:min(360px,100%);display:flex;flex-direction:column;gap:12px;padding:28px;text-align:center;background:#2a1015;border:1px solid #e8385a;border-radius:16px;');
  const input = make('input', 'padding:12px;font-size:16px;color:#fff;background:#14080c;border:1px solid #7a3340;border-radius:10px;');
  input.type = 'password'; input.placeholder = 'Введите пароль'; input.autocomplete = 'current-password'; input.setAttribute('aria-label', 'Пароль');
  const note = make('div', 'min-height:20px;font-size:14px;color:#ffb4c0;');
  const ok = make('button', 'padding:12px;font-size:16px;font-weight:700;color:#fff;background:#e8385a;border:0;border-radius:10px;cursor:pointer;', 'Войти');
  ok.type = 'submit';
  form.append(make('div', 'font-size:34px;', '🔒'), make('div', 'font-size:20px;font-weight:800;', role === 'admin' ? 'Вход администратора' : 'Вход на сайт'), input, note, ok);
  gate.appendChild(form);
  [...document.body.children].forEach((el) => { el.inert = true; });   // всё под окном недоступно
  document.body.appendChild(gate); input.focus();
  form.addEventListener('keydown', (e) => e.stopPropagation());        // горячие клавиши сайта не срабатывают

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!input.value) return input.focus();
    ok.disabled = true; note.textContent = 'Проверяю… сервер может просыпаться до минуты';
    try {
      const r = await realFetch(API + '/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, password: input.value }) });
      if (r.ok) {
        const { token } = await r.json();
        try { sessionStorage.setItem(KEY + role, token); }
        catch (err) { note.textContent = '⚠ Браузер запрещает хранилище. Выключите приватный режим.'; ok.disabled = false; return; }
        location.reload();
        return;
      }
      note.textContent = r.status === 401 ? '❌ Неверный пароль'
        : r.status === 429 ? '⏳ Слишком много попыток, подождите 15 минут'
        : r.status === 503 ? '⚠ Пароль не задан в настройках сервера'
        : r.status === 404 ? '⚠ На сервере старая версия index.js'
        : '⚠ Ошибка сервера ' + r.status;
    } catch (err) { note.textContent = '⚠ Нет связи с сервером'; }
    ok.disabled = false; input.value = ''; input.focus();
  };
}

if (!allowed()) showGate();
})();
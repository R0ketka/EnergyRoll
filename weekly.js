/* EnergyRoll — «Итоги недели»: кнопка по воскресеньям и презентация (Enter / → дальше, ← назад, Esc закрыть) */
(function () {
'use strict';
const API = 'https://energyroll-api.onrender.com/api';
const SITES = { magicdrop: 'Magic Drop', ninjacase: 'Ninja Case', zavod: 'Zavod Skin', downgrader: 'Downgrader', cshappy: 'CS Happy', skinsarena: 'Skins Arena', onecase: 'One Case', beecase: 'Bee Case', icedrop: 'Ice Drop' };
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const preview = new URLSearchParams(location.search).has('itogi'); // ?itogi — показать кнопку в любой день

const css = document.createElement('style');
css.textContent = `
@media (min-width: 1181px) and (max-width: 1750px) { body:has(#week-btn:not([hidden])) #channel-input { width: 130px; min-width: 0; } body:has(#week-btn:not([hidden])) #auth-section, body:has(#week-btn:not([hidden])) .channel-box { gap: 6px; } body:has(#week-btn:not([hidden])) .channel-box .btn { padding-left: 12px; padding-right: 12px; } }
#week-btn { white-space: nowrap; border: 0; border-radius: 10px; padding: 9px 14px; font-weight: 800; cursor: pointer; color: #2a1400; background: linear-gradient(135deg,#ffd76a,#ff9f43); animation: wk-pulse 2s infinite; }
#week-btn[hidden] { display: none; }
@keyframes wk-pulse { 50% { box-shadow: 0 0 18px #ffb347; } }
#week-show { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; text-align: center; color: #fff; cursor: pointer; overflow: hidden; font-family: inherit; transition: background .6s; }
.wk-slide { width: min(900px, 92vw); animation: wk-in .6s cubic-bezier(.2,.9,.3,1.2); }
@keyframes wk-in { from { opacity: 0; transform: translateY(60px) scale(.92); } }
.wk-icon { font-size: clamp(56px, 12vh, 120px); line-height: 1.1; }
.wk-title { font-size: clamp(22px, 4vh, 38px); font-weight: 700; opacity: .9; margin: 1vh 0; }
.wk-big { font-size: clamp(46px, 13vh, 140px); font-weight: 900; line-height: 1.1; overflow-wrap: anywhere; text-shadow: 0 6px 30px rgba(0,0,0,.35); }
.wk-sub { font-size: clamp(16px, 3vh, 28px); opacity: .85; margin-top: 1.5vh; }
.wk-diff { display: inline-block; margin-top: 2vh; padding: 6px 18px; border-radius: 30px; background: rgba(0,0,0,.3); font-size: clamp(14px, 2.4vh, 22px); font-weight: 700; }
.wk-row { display: flex; justify-content: space-between; gap: 16px; margin-top: 1.4vh; padding: 1.5vh 24px; border-radius: 16px; background: rgba(255,255,255,.13); font-size: clamp(17px, 3.2vh, 30px); font-weight: 700; text-align: left; animation: wk-in .5s backwards; }
.wk-row span:first-child { overflow-wrap: anywhere; min-width: 0; }
.wk-row span:last-child { white-space: nowrap; }
.wk-bars { display: flex; align-items: flex-end; justify-content: center; gap: 2vw; height: 32vh; margin-top: 3vh; }
.wk-bar { flex: 1; max-width: 80px; display: flex; flex-direction: column; justify-content: flex-end; height: 100%; font-weight: 700; font-size: 18px; }
.wk-bar i { display: block; background: rgba(255,255,255,.35); border-radius: 10px 10px 0 0; margin: 6px 0; }
.wk-bar.top i { background: #ffd76a; }
.wk-foot { position: absolute; bottom: 18px; left: 0; right: 0; font-size: 14px; opacity: .65; }
.wk-snow { position: absolute; top: -30px; pointer-events: none; opacity: .5; animation: wk-fall linear infinite; }
@keyframes wk-fall { to { transform: translateY(110vh) rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .wk-slide, .wk-row, .wk-snow, #week-btn { animation: none; } }`;
document.head.appendChild(css);

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const num = (v) => parseFloat(String(v || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
const fmt = (n) => Math.round(n).toLocaleString('ru-RU');
const rub = (n) => fmt(n) + ' ₽';
const key = (name) => String(name || '').trim().replace(/^@/, '').toLowerCase(); // один ник = один человек
const day = (d) => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

function weekStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // понедельник
  return d;
}

function calc(list) {
  const people = new Map(), sites = new Map(), days = [0, 0, 0, 0, 0, 0, 0];
  let dep = 0, payout = 0, points = 0, best = null, mult = null;
  list.forEach((w) => {
    const d = num(w.dep), p = num(w.payout), k = key(w.name);
    dep += d; payout += p; if (w.forPoints) points++;
    const person = people.get(k) || { name: w.name, count: 0, payout: 0 };
    person.count++; person.payout += p; people.set(k, person);
    if (w.site) sites.set(w.site, (sites.get(w.site) || 0) + 1);
    days[(new Date(w.createdAt).getDay() + 6) % 7]++;
    if (p > 0 && (!best || p > best.value)) best = { name: w.name, value: p };
    if (d > 0 && p > 0 && (!mult || p / d > mult.value)) mult = { name: w.name, value: p / d, dep: d, payout: p };
  });
  return { wins: list.length, people, sites, days, dep, payout, points, best, mult };
}

function diff(now, prev, money) {
  if (!prev) return null;
  const d = now - prev;
  if (!Math.round(d)) return 'Как на прошлой неделе';
  return (d > 0 ? '▲ +' : '▼ −') + (money ? rub(Math.abs(d)) : fmt(Math.abs(d))) + ' к прошлой неделе';
}

// ---------- Слайды ----------
function build(cur, prev, rerolls, channel, from) {
  const slides = [];
  const add = (bg, icon, title, o = {}) => slides.push({ bg, icon, title, ...o });
  const n = cur.people.size;
  add(['#3a0d17', '#c02942'], '🎄', 'Итоги недели', { big: channel, sub: day(from) + ' — ' + day(new Date()) });
  if (!cur.wins && !rerolls.length) {
    add(['#14213d', '#2b59c3'], '😴', 'На этой неделе', { big: 'Тишина', sub: 'Побед пока не записано' });
    return slides;
  }
  if (cur.wins) {
    add(['#1b1140', '#6a3de8'], '🎉', 'Побед за неделю', { count: cur.wins, diff: diff(cur.wins, prev.wins) });
    add(['#06343a', '#0f9b8e'], '🚀', 'Прокачано людей', { count: n, sub: plural(n, 'уникальный участник', 'уникальных участника', 'уникальных участников'), diff: diff(n, prev.people.size) });
  }
  if (cur.dep) add(['#3b2300', '#d97706'], '💰', 'Депов за неделю', { count: cur.dep, money: true, diff: diff(cur.dep, prev.dep, true) });
  if (cur.payout) add(['#062f1c', '#16a34a'], '🏦', 'Выведено за неделю', { count: cur.payout, money: true, diff: diff(cur.payout, prev.payout, true) });
  if (cur.dep && cur.payout) {
    const d = cur.payout - cur.dep;
    add(d >= 0 ? ['#052e2b', '#0d9488'] : ['#2b0a12', '#9f1239'], '⚖️', 'Выводы минус депы', { big: (d >= 0 ? '+' : '−') + rub(Math.abs(d)), sub: 'Депы ' + rub(cur.dep) + '  →  выводы ' + rub(cur.payout) });
  }
  if (cur.best) add(['#2e1065', '#c026d3'], '👑', 'Самый большой вывод', { big: cur.best.name, sub: rub(cur.best.value) });
  if (cur.mult && cur.mult.value > 1) add(['#0c2d48', '#0284c7'], '📈', 'Лучший окуп', { big: 'x' + cur.mult.value.toLocaleString('ru-RU', { maximumFractionDigits: 1 }), sub: cur.mult.name + ': ' + rub(cur.mult.dep) + ' → ' + rub(cur.mult.payout) });
  const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
  const top = [...cur.people.values()].filter((p) => p.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 5);
  if (top.length > 1) add(['#3b0a0a', '#dc2626'], '🏆', 'Топ по выводам', { rows: top.map((p, i) => [medals[i] + ' ' + p.name, rub(p.payout)]) });
  const lucky = [...cur.people.values()].filter((p) => p.count > 1).sort((a, b) => b.count - a.count).slice(0, 3);
  if (lucky.length) add(['#1a2e05', '#65a30d'], '🍀', 'Кому везло чаще всех', { rows: lucky.map((p) => [p.name, p.count + ' ' + plural(p.count, 'раз', 'раза', 'раз')]) });
  const sites = [...cur.sites].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (sites.length) add(['#172554', '#4f46e5'], '🌐', 'Популярные площадки', { rows: sites.map(([s, c]) => [SITES[s] || s, c + ' ' + plural(c, 'победа', 'победы', 'побед')]) });
  if (cur.wins) add(['#431407', '#ea580c'], '🔥', 'Самый жаркий день', { big: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'][cur.days.indexOf(Math.max(...cur.days))], bars: cur.days });
  if (cur.points) add(['#082f49', '#2563eb'], '💎', 'Побед за баллы', { count: cur.points });
  if (rerolls.length) add(['#1f2937', '#64748b'], '🔄', 'Рероллов за неделю', { count: rerolls.length });
  add(['#3a0d17', '#e8385a'], '❤️', 'Спасибо за эту неделю!', { big: 'До встречи', sub: 'на стримах ' + channel });
  return slides;
}

function show(slides) {
  if (document.getElementById('week-show')) return;
  if (document.activeElement) document.activeElement.blur();
  const root = el('div'); root.id = 'week-show';
  const stage = el('div'), foot = el('div', 'wk-foot');
  root.append(stage, foot);
  for (let i = 0; i < 25; i++) {
    const s = el('span', 'wk-snow', '❄');
    s.style.cssText = `left:${Math.random() * 100}%;font-size:${10 + Math.random() * 18}px;animation-duration:${6 + Math.random() * 8}s;animation-delay:-${Math.random() * 10}s`;
    root.appendChild(s);
  }
  let at = 0, raf = 0;
  const draw = () => {
    cancelAnimationFrame(raf);
    const s = slides[at], box = el('div', 'wk-slide');
    root.style.background = `radial-gradient(circle at 50% 30%, ${s.bg[1]}, ${s.bg[0]} 75%)`;
    box.append(el('div', 'wk-icon', s.icon), el('div', 'wk-title', s.title));
    if (s.big) box.appendChild(el('div', 'wk-big', s.big));
    if (s.count != null) {
      const big = el('div', 'wk-big'), show1 = (v) => { big.textContent = s.money ? rub(v) : fmt(v); };
      let start = null;
      const step = (t) => { if (start === null) start = t; const k = Math.min(1, (t - start) / 1200); show1(s.count * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
      show1(0); box.appendChild(big); raf = requestAnimationFrame(step);
    }
    if (s.sub) box.appendChild(el('div', 'wk-sub', s.sub));
    if (s.diff) box.appendChild(el('div', 'wk-diff', s.diff));
    (s.rows || []).forEach(([a, b], i) => {
      const row = el('div', 'wk-row'); row.style.animationDelay = i * 0.15 + 's';
      row.append(el('span', '', a), el('span', '', b)); box.appendChild(row);
    });
    if (s.bars) {
      const max = Math.max(1, ...s.bars), bars = el('div', 'wk-bars');
      s.bars.forEach((v, i) => {
        const col = el('div', 'wk-bar' + (v === max ? ' top' : '')), fill = el('i');
        fill.style.height = (v / max) * 75 + '%';
        col.append(el('span', '', String(v)), fill, el('span', '', DAYS[i])); bars.appendChild(col);
      });
      box.appendChild(bars);
    }
    stage.replaceChildren(box);
    foot.textContent = `${at + 1} / ${slides.length}  ·  Enter — дальше  ·  ← назад  ·  Esc — закрыть`;
  };
  const close = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey, true); root.remove(); };
  const next = () => { if (at < slides.length - 1) { at++; draw(); } else close(); };
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); // клавиши не должны попадать на сайт под презентацией
    if (e.repeat) return;
    if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') next();
    else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && at > 0) { at--; draw(); }
    else if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey, true);
  root.onclick = next;
  document.body.appendChild(root);
  draw();
}

async function open(btn) {
  const channel = (typeof state !== 'undefined' && state.userLogin) || document.getElementById('channel-input').value.trim();
  if (!channel) { alert('Сначала подключите канал.'); return; }
  btn.disabled = true; btn.textContent = '⏳';
  try {
    const from = weekStart(), prevFrom = new Date(from); prevFrom.setDate(prevFrom.getDate() - 7);
    const q = 'streamer=' + encodeURIComponent(channel.toLowerCase());
    const res = await fetch(`${API}/winners?${q}&all=1&from=${prevFrom.toISOString()}`);
    if (!res.ok) throw new Error(res.status);
    const list = await res.json();
    let rerolls = []; // на старом сервере этого адреса нет — тогда слайд про рероллы пропускается
    try { const r = await fetch(`${API}/rerolls?${q}&from=${from.toISOString()}`); if (r.ok) rerolls = await r.json(); } catch (e) {}
    const isNow = (w) => new Date(w.createdAt) >= from;
    show(build(calc(list.filter(isNow)), calc(list.filter((w) => !isNow(w))), rerolls, channel, from));
  } catch (e) {
    alert('Не удалось загрузить данные за неделю. Попробуйте ещё раз.');
  } finally {
    btn.disabled = false; btn.textContent = '🏆';
  }
}

const btn = el('button', '', '🏆');
btn.id = 'week-btn'; btn.type = 'button';
btn.onclick = () => open(btn);
document.getElementById('stats-btn').after(btn);
btn.title = 'Итоги недели'; btn.setAttribute('aria-label', 'Итоги недели');
const update = () => { btn.hidden = !(preview || new Date().getDay() === 0); };
update(); setInterval(update, 30000);
})();
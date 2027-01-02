/* ==========================================================
   EnergyRoll — метки участников по их сообщениям.
   Списки слов и проценты можно менять прямо здесь.
   ========================================================== */
(function () {
'use strict';
const MIN_MESSAGES = 5;   // сколько сообщений (кроме ключевого слова) нужно для метки
const MAX_LABELS = 2;     // сколько меток показывать у одного человека
// Слово со звёздочкой = начало слова: «подкрут*» найдёт и «подкрутка»
const WORDS = {
  beg: ['дай', 'дайте', 'скинь', 'скиньте', 'подари', 'подарите', 'закинь', 'закиньте', 'хочу скин', 'хочу нож', 'хочу кейс', 'мне нож', 'мне скин', 'выбери меня', 'можно мне'],
  rude: ['дебил*', 'идиот*', 'тупой', 'тупая', 'тупые', 'урод*', 'лох', 'лохи', 'чмо', 'придурок*', 'придурки', 'кретин*', 'мудак*', 'мудил*', 'гандон*', 'пидор*', 'сука', 'суки', 'сучк*', 'бля*', 'хуй*', 'хуе*', 'пизд*', 'еба*', 'ебу*'],
  ads: ['подпишись', 'подпишитесь', 'подписывайтесь', 'заходи ко мне', 'заходите ко мне', 'мой канал', 'мой стрим', 'мой тг', 'в тг', 'телеграм канал', 't me', 'twitch tv'],
  polite: ['привет*', 'здарова', 'здравствуйте', 'добрый вечер', 'добрый день', 'доброе утро', 'хай', 'спасибо', 'спс', 'благодарю', 'пожалуйста'],
  support: ['gg', 'гг', 'гц', 'gz', 'grats', 'поздравляю', 'поздравляем', 'удачи'],
  whine: ['опять не я', 'подкрут*', 'скам*', '322', 'rigged'],
  laugh: ['лол', 'кек', 'ору', 'lol', 'lul', 'kekw', 'omegalul'],
  cases: ['кейс*', 'апгрейд*', 'апы', 'апах', 'контракт*', 'батл*', 'скин*', 'нож', 'ножи', 'пчел*', 'onecase', 'beecase', 'icedrop'],
  money: ['деп*', 'задеп*', 'закинул*', 'закидывал*', 'пополнил*', 'вывел*', 'вывод*', 'баланс*'],
  optimist: ['должна дать', 'должна же дать', 'должно зайти', 'окупит*', 'повезет', 'верим', 'верю', 'имба', 'норм', 'нормально', 'дает', 'кайф*'],
  loss: ['слил*', 'слив*', 'в минус', 'проиграл*', 'проебал*', 'не заход*', 'не зашло', 'не окуп*', 'не дает', 'не дал', 'не дала', 'убытк*'],
  emotion: ['капец*', 'капнц', 'жесть', 'в шоке', 'да ну', 'емае', 'епана', 'мда', 'офиге*', 'ахуе*', 'пиздец', 'ля', 'ляя*', 'ух', 'эх'],
  advice: ['лучше', 'надо было', 'попробуй*', 'открой*', 'крутани', 'ставь', 'не открывай', 'не крути', 'иди на', 'советую'],
  prize: ['розыгрыш*', 'разыгр*', 'лотере*', 'раздач*', 'приз*', 'плойк*', 'участник*', 'учасник*', 'lottery'],
  streamer: ['серег*', 'серый', 'энерджи', 'eneeergyshow', 'стример*', 'нрг']
};
const EMOTES = ['kappa', 'lul', 'kekw', 'pog', 'pogchamp', 'poggers', 'pepehands', 'monkas', 'sadge', 'omegalul', 'biblethump', '4head', 'kreygasm', 'residentsleeper', 'clap', 'ez'];

const norm = (t) => String(t).toLowerCase().replace(/ё/g, 'е');
const tokens = (t) => norm(t).split(/[^a-zа-я0-9]+/).filter(Boolean);
const has = (list, words) => {
  const line = ' ' + words.join(' ') + ' ';
  return list.some((w) => (w.endsWith('*') ? line.includes(' ' + w.slice(0, -1)) : line.includes(' ' + w + ' ')));
};
const isCaps = (t) => { const l = t.match(/[a-zа-яё]/gi) || []; return l.length >= 5 && l.filter((c) => c === c.toUpperCase()).length / l.length >= 0.8; };
const isLink = (t) => /(https?:\/\/|www\.)\S+|[a-z0-9-]+\.(ru|com|net|tv|gg|me|io|org)(\/|\s|$)/i.test(t);
const isEmojiOnly = (t) => {
  const rest = t.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, ' ').split(/\s+/).filter(Boolean);
  return rest.every((w) => EMOTES.includes(w.toLowerCase()));
};
const isLaugh = (t) => /😂|🤣/.test(t) || tokens(t).some((w) => WORDS.laugh.includes(w) || /(ахах|хаха|пхпх|ahah|haha)/.test(w));

// Порядок = важность: сверху то, что важнее для розыгрыша
const RULES = [
  { icon: '🔁', name: 'Спамер', share: 50, what: 'повторов' },   // считается отдельно
  { icon: '🔗', name: 'Ссылочник', share: 20, what: 'сообщений со ссылками', test: isLink },
  { icon: '📢', name: 'Рекламщик', share: 15, what: 'сообщений с рекламой', test: (t) => has(WORDS.ads, tokens(t)) },
  { icon: '🙏', name: 'Попрошайка', share: 20, what: 'сообщений с просьбами', test: (t) => has(WORDS.beg, tokens(t)) && !/дай\s+бог/.test(norm(t)) },
  { icon: '🤬', name: 'Грубиян', share: 15, what: 'грубых сообщений', test: (t) => has(WORDS.rude, tokens(t)) },
  { icon: '😢', name: 'Нытик', share: 20, what: 'жалоб', test: (t) => has(WORDS.whine, tokens(t)) },
  { icon: '🔠', name: 'Капсер', share: 50, what: 'сообщений заглавными', test: isCaps },
  { icon: '👋', name: 'Вежливый', share: 20, what: 'приветствий и благодарностей', test: (t) => has(WORDS.polite, tokens(t)) },
  { icon: '🎉', name: 'Группа поддержки', share: 25, what: 'поздравлений и пожеланий', test: (t) => has(WORDS.support, tokens(t)) },
  { icon: '💸', name: 'Депозитчик', share: 20, what: 'сообщений о депах и выводах', test: (t) => has(WORDS.money, tokens(t)) },
  { icon: '📉', name: 'Слитый', share: 20, what: 'сообщений о проигрышах', test: (t) => has(WORDS.loss, tokens(t)) },
  { icon: '🍀', name: 'Оптимист', share: 25, what: 'сообщений с надеждой на удачу', test: (t) => has(WORDS.optimist, tokens(t)) },
  { icon: '🎁', name: 'Охотник за призами', share: 20, what: 'сообщений о розыгрышах и призах', test: (t) => has(WORDS.prize, tokens(t)) },
  { icon: '📦', name: 'Кейсовик', share: 25, what: 'сообщений о кейсах и скинах', test: (t) => has(WORDS.cases, tokens(t)) },
  { icon: '🧠', name: 'Советчик', share: 20, what: 'сообщений с советами', test: (t) => has(WORDS.advice, tokens(t)) },
  { icon: '📣', name: 'Зовёт стримера', share: 20, what: 'сообщений со стримером', test: (t) => has(WORDS.streamer, tokens(t)) },
  { icon: '💬', name: 'Собеседник', share: 40, what: 'ответов другим людям', test: (t) => /^@\S+/.test(t) },
  { icon: '😱', name: 'Эмоциональный', share: 25, what: 'эмоциональных возгласов', test: (t) => has(WORDS.emotion, tokens(t)) },
  { icon: '😊', name: 'Позитивчик', share: 25, what: 'сообщений со скобочками ))', test: (t) => /\)\)|:\)/.test(t) },
  { icon: '❓', name: 'Почемучка', share: 40, what: 'вопросов', test: (t) => t.trim().endsWith('?') },
  { icon: '😂', name: 'Весельчак', share: 40, what: 'сообщений со смехом', test: isLaugh },
  { icon: '😀', name: 'Смайлоед', share: 50, what: 'сообщений из одних смайлов', test: isEmojiOnly },
  { icon: '📜', name: 'Писатель', share: 40, what: 'длинных сообщений', test: (t) => t.length > 80 },
  { icon: '🤏', name: 'Краткий', share: 80, what: 'сообщений короче 5 символов', test: (t) => [...t.trim()].length < 5 }
];

function analyze(messages, skip) {
  const texts = messages.slice(-100).map((m) => String(m.text || '').trim()).filter((t) => t && !skip.includes(t.toLowerCase()));
  if (texts.length < MIN_MESSAGES) return [];
  const count = new Map();
  texts.forEach((t) => { const k = t.toLowerCase(); count.set(k, (count.get(k) || 0) + 1); });
  const out = [];
  for (const rule of RULES) {
    const n = rule.test ? texts.filter(rule.test).length : texts.filter((t) => count.get(t.toLowerCase()) > 1).length;
    if (n * 100 >= rule.share * texts.length) out.push({ icon: rule.icon, name: rule.name, why: `${Math.round(n * 100 / texts.length)}% ${rule.what} (${n} из ${texts.length})` });
  }
  return out.slice(0, MAX_LABELS);
}

const KEY = 'energyroll_labels';
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== '0'; } catch (e) {}

const cache = new Map();
function labelsFor(login) {
  const msgs = state.messages.get(login) || [];
  const skip = [state.keyword, state.leaveWord].map((w) => String(w || '').trim().toLowerCase()).filter(Boolean);
  const sign = msgs.length + '|' + (msgs.length ? +msgs[msgs.length - 1].time : 0) + '|' + skip.join(',');
  let c = cache.get(login);
  if (!c || c.sign !== sign) { c = { sign, list: analyze(msgs, skip) }; cache.set(login, c); }
  return c.list;
}

// Перерисовываем только если метки изменились
function paint(box, list, full) {
  const key = list.map((l) => l.name + l.why).join(';');
  if (box.dataset.key === key) return;
  box.dataset.key = key; box.textContent = '';
  list.forEach((l) => {
    const chip = document.createElement('span');
    chip.className = 'user-label'; chip.title = l.name + ': ' + l.why;
    chip.textContent = full ? `${l.icon} ${l.name} · ${l.why}` : l.icon;
    box.appendChild(chip);
  });
}

function refresh() {
  document.querySelectorAll('#participants-list .participant-item').forEach((item) => {
    let box = item.querySelector('.user-labels');
    if (!box) { box = document.createElement('span'); box.className = 'user-labels'; const nameEl = item.querySelector('.participant-name'); if (!nameEl) return; nameEl.after(box); }
    paint(box, enabled ? labelsFor(item.dataset.login) : [], false);
  });
  const row = document.querySelector('.winner-name-row');
  if (row) {
    let box = document.getElementById('winner-labels');
    if (!box) { box = document.createElement('div'); box.id = 'winner-labels'; row.after(box); }
    paint(box, enabled && state.currentWinner && !state.isSpinning ? labelsFor(state.currentWinner) : [], true);
  }
}

const toggle = document.getElementById('labels-toggle');
if (toggle) {
  toggle.checked = enabled;
  toggle.addEventListener('change', () => {
    enabled = toggle.checked;
    try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
    refresh();
  });
}
window.UserLabels = { analyze };
setInterval(refresh, 1000);
})();
const API_BASE = 'https://energyroll-api.onrender.com/api'; 

const state = {
  userLogin: null, ws: null, keyword: '', leaveWord: '-',
  collectedUsers: new Set(), orderedParticipants: [], excludedUsers: new Set(),
  users: new Map(), messages: new Map(), 
  currentWinner: null, 
  winnersHistory: [], currentStreamWinners: [], winnersTab: 'stream',      
  miniGame: 'instant', cooldownEnabled: false,
  cooldownLogins: new Set(),
  cooldownNotified: new Set(), topModeEnabled: false, theme: 'red-light',
  winnerSelectedAt: null, winnerHasResponded: false, timerInterval: null, isSpinning: false,
  selectedSite: null, editWinnersMode: false, sortMode: 'time',
  rigTarget: null,
  onlyNewWinners: false, allWinnersForFilter: [],
  bombActive: false, bombCode: null, bombRevealed: null, bombParticipants: null, bombResolve: null, bombWinLogin: null
};

const SITES = [
  { id: 'magicdrop', name: 'Magic Drop' }, { id: 'ninjacase', name: 'Ninja Case' },
  { id: 'zavod', name: 'Zavod Drop' }, { id: 'downgrader', name: 'Downgrader' }, { id: 'cshappy', name: 'CS Happy' }, { id: 'onecase', name: 'One Case' }, 
  { id: 'beecase', name: 'Bee Case' }, { id: 'skinsarena', name: 'Skins Arena' }
];

const SITE_ICONS = {
  magicdrop: 'magic.jpg', ninjacase: 'ninja.jpg', zavod: 'zavod.jpg',
  downgrader: 'downgrader.jpg', cshappy: 'cshappy.jpg', onecase: 'onecase.jpg', beecase: 'beecase.jpg', skinsarena: 'skinsarena.jpg'
};

let spinCancel = false, cardsCancelFn = null, bombCancelFn = null, spotlightCancelFn = null, clockCancelFn = null, topChattersScheduled = false;
let reconnectAttempts = 0, chatSaveTimeout = null;

const topElements = new Map(), avatarCache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const els = {
  onlyNewWinnersToggle: document.getElementById('only-new-winners-toggle'),
  channelInput: document.getElementById('channel-input'), connectBtn: document.getElementById('connect-btn'),
  disconnectBtn: document.getElementById('disconnect-btn'), clearChatBtn: document.getElementById('clear-chat-btn'),
  settingsBtn: document.getElementById('settings-btn'), keywordInput: document.getElementById('keyword-input'),
  leaveInput: document.getElementById('leave-input'), auctionsBtn: document.getElementById('auctions-btn'),
  chatMessages: document.getElementById('chat-messages'), statusText: document.getElementById('status-text'),
  participantCount: document.getElementById('participant-count'), participantsList: document.getElementById('participants-list'),
  addParticipantInput: document.getElementById('add-participant-input'), addParticipantBtn: document.getElementById('add-participant-btn'),
  participantsSearch: document.getElementById('participants-search'),
  clearCollect: document.getElementById('clear-collect'), pickWinner: document.getElementById('pick-winner'),
  winnersHistory: document.getElementById('winners-history'), totalPayoutEl: document.getElementById('total-payout'),
  totalDepEl: document.getElementById('total-dep'), tabStream: document.getElementById('tab-stream'),
  tabAll: document.getElementById('tab-all'), clearStreamWinnersBtn: document.getElementById('clear-stream-winners-btn'),
  editWinnersBtn: document.getElementById('edit-winners-btn'), sortWinnersBtn: document.getElementById('sort-winners-btn'),
  topChattersList: document.getElementById('top-chatters-list'), clearTopBtn: document.getElementById('clear-top-btn'),
  topModeToggle: document.getElementById('top-mode-toggle'), cooldownToggle: document.getElementById('cooldown-toggle'), topModeState: document.getElementById('top-mode-state'),
  modal: document.getElementById('winner-modal'), modalContent: document.getElementById('modal-content'),
  modalSpin: document.getElementById('modal-spin'), spinRoulette: document.getElementById('spin-roulette'),
  spinRouletteName: document.getElementById('spin-roulette-name'), spinDrum: document.getElementById('spin-drum'),
  drumStrip: document.getElementById('drum-strip'), spinCase: document.getElementById('spin-case'),
  case3d: document.getElementById('case-3d'), caseStripArea: document.getElementById('case-strip-area'), caseStrip: document.getElementById('case-strip'),
  spinCards: document.getElementById('spin-cards'), cardsGrid: document.getElementById('cards-grid'),
  spinWheel: document.getElementById('spin-wheel'), wheelRotating: document.getElementById('wheel-rotating'),
  spinBingo: document.getElementById('spin-bingo'), bingoGrid: document.getElementById('bingo-grid'),
  spinHotPotato: document.getElementById('spin-hotpotato'), spinLaser: document.getElementById('spin-laser'),
  spinZeus: document.getElementById('spin-zeus'),
  winnerTimer: document.getElementById('winner-timer'), winnerName: document.getElementById('winner-name'),
  winnerMessages: document.getElementById('winner-messages'), copyWinnerBtn: document.getElementById('copy-winner-btn'),
  halfWindowBtn: document.getElementById('half-window-btn'), siteButtons: document.getElementById('site-buttons'),reorderSitesBtn: document.getElementById('reorder-sites-btn'),
  modalPayoutInput: document.getElementById('modal-payout-input'), modalDepInput: document.getElementById('modal-dep-input'),
  modalPayoutBtn: document.getElementById('modal-payout-btn'), rerollBtn: document.getElementById('reroll-btn'),
  closeModal: document.getElementById('close-modal'), settingsModal: document.getElementById('settings-modal'),
  closeSettings: document.getElementById('close-settings'), themeList: document.getElementById('theme-list'),
  rigWrapper: document.getElementById('rig-wrapper'), rigBtn: document.getElementById('rig-btn'), 
  rigPanel: document.getElementById('rig-panel'), rigStreamer: document.getElementById('rig-streamer'), 
  rigUser: document.getElementById('rig-user'), rigSave: document.getElementById('rig-save'),
  streamersList: document.getElementById('streamers-list'),
  spinElevator: document.getElementById('spin-elevator'),
  spinSpotlight: document.getElementById('spin-spotlight'),
  spinClock: document.getElementById('spin-clock'), spinClaw: document.getElementById('spin-claw'), spinPubg: document.getElementById('spin-pubg'),
  spinBomb: document.getElementById('spin-bomb'), spinDark: document.getElementById('spin-dark'), spinCatch: document.getElementById('spin-catch'),
  bombBody: document.getElementById('bomb-body'),
  bombCodeDisplay: document.getElementById('bomb-code-display'),
  bombCodeHint: document.getElementById('bomb-code-hint'),
  bombCodeBelow: document.getElementById('bomb-code-below'),
  bombCounter: document.getElementById('bomb-counter'),
  bombInstruction: document.getElementById('bomb-instruction'),
  bombRulesModal: document.getElementById('bomb-rules-modal'),
  bombRulesClose: document.getElementById('bomb-rules-close'),
  spinChristmas: document.getElementById('spin-christmas')
};

/* =========================================================
   ПОДСКАЗКИ СТРИМЕРОВ
   ========================================================= */
const STREAMERS_KEY = 'energyroll_saved_streamers';
function loadSavedStreamers() {
  try { const raw = localStorage.getItem(STREAMERS_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
}
function saveStreamerToList(channelName) {
  if (!channelName) return;
  const name = channelName.toLowerCase().trim();
  const list = loadSavedStreamers();
  if (!list.includes(name)) {
    list.unshift(name);
    if (list.length > 20) list.length = 20;
    try { localStorage.setItem(STREAMERS_KEY, JSON.stringify(list)); } catch (e) {}
    renderStreamersDatalist();
  }
}
function renderStreamersDatalist() {
  if (!els.streamersList) return;
  els.streamersList.innerHTML = loadSavedStreamers().map(name => `<option value="${escapeHtml(name)}"></option>`).join('');
}

/* =========================================================
   ПОДКРУТКА (синхронизация с сервером)
   ========================================================= */
async function syncRigConfig() {
  if (!state.userLogin) return;
  try {
    const res = await fetch(`${API_BASE}/rig/${state.userLogin}`);
    if (res.ok) {
      const rig = await res.json();
      state.rigTarget = (rig.targetUser && !rig.isUsed) ? rig.targetUser.toLowerCase() : null;
    }
  } catch (e) {}
}

/* =========================================================
   СОХРАНЕНИЕ
   ========================================================= */
function getChatStateKey() { return `energyroll_chat_state_${state.userLogin || 'offline'}`; }
function saveChatState() {
  try {
    const usersArr = Array.from(state.users.entries()), msgsArr = [];
    for (const [login, msgs] of state.messages.entries()) {
      // тексты — только последние 100, общее число сообщений — отдельно (чтобы не переполнить память браузера)
      msgsArr.push([login, msgs.slice(-100).map(m => ({ text: m.text, time: m.time.getTime() })), msgs.length]);
    }
    localStorage.setItem(getChatStateKey(), JSON.stringify({
      users: usersArr, messages: msgsArr,
      currentStreamWinners: state.currentStreamWinners,
      excludedUsers: Array.from(state.excludedUsers),
      collectedUsers: Array.from(state.collectedUsers),
      orderedParticipants: state.orderedParticipants,
      idle: Array.from(idleMs),
      settings: {
        keyword: state.keyword,
        leaveWord: state.leaveWord
      }
    }));
  } catch (e) {}
}
function scheduleChatSave() { if (chatSaveTimeout) return; chatSaveTimeout = setTimeout(() => { chatSaveTimeout = null; saveChatState(); }, 1000); }
function loadChatState() {
  try {
    const raw = localStorage.getItem(getChatStateKey()); if (!raw) return;
    const data = JSON.parse(raw);
    if (data.users) for (const [login, name] of data.users) state.users.set(login, name);
    if (data.messages) for (const [login, msgs, total] of data.messages) {
      const list = msgs.map(m => ({ text: m.text, time: new Date(m.time) }));
      // старые тексты не храним: вместо них пустые записи, чтобы счётчик остался прежним
      const older = Math.max(0, (total || 0) - list.length);
      state.messages.set(login, Array.from({ length: older }, () => ({ text: '', time: new Date(0) })).concat(list));
    }
    if (data.currentStreamWinners) {
      state.currentStreamWinners = data.currentStreamWinners;
      state.currentStreamWinners.forEach((w) => { delete w._syncing; w._pending = false; });
    }
    if (data.excludedUsers) state.excludedUsers = new Set(data.excludedUsers);
    if (Array.isArray(data.collectedUsers)) state.collectedUsers = new Set(data.collectedUsers);
    if (Array.isArray(data.orderedParticipants)) {
      state.orderedParticipants = data.orderedParticipants.filter(l => state.collectedUsers.has(l));
    }
    idleMs.clear();
    if (Array.isArray(data.idle)) for (const [login, ms] of data.idle) idleMs.set(login, ms);
    if (data.settings) {
      if (typeof data.settings.keyword === 'string') state.keyword = data.settings.keyword;
      if (typeof data.settings.leaveWord === 'string') state.leaveWord = data.settings.leaveWord;
    }
  } catch (e) {}
}

function restoreUIFromState() {
  // поля настроек
  if (els.keywordInput) els.keywordInput.value = state.keyword || '';
  if (els.leaveInput) els.leaveInput.value = state.leaveWord || '';
  if (els.topModeToggle && els.topModeState) {
    state.topModeEnabled = false;
    updateTopModeButton();
  }

  // активная мини-игра (кнопка в списке)
  document.querySelectorAll('.minigame-item').forEach((b) =>
    b.classList.toggle('active', b.dataset.mode === state.miniGame));

  // участники
  if (els.participantsList) {
    if (state.collectedUsers.size === 0) {
      els.participantsList.innerHTML = '<div class="empty">Напишите ключевое слово в чат, чтобы участвовать</div>';
    } else {
      // идём вперёд и prepend — самый новый участник окажется сверху (как при живом добавлении)
      state.orderedParticipants.forEach((login) => {
        if (state.collectedUsers.has(login)) {
          renderParticipant(login, state.users.get(login) || login, false);
        }
      });
    }
  }
  updateParticipantCount();
  updatePickWinnerButton();
  renderTopChatters();
}

function autoReconnectIfNeeded() {
  if (state.ws) return;
  const saved = localStorage.getItem('energyroll_channel');
  if (!saved) return;
  if (els.channelInput) els.channelInput.value = saved;
  connectChatAnonymously(saved);
}

/* =========================================================
   API
   ========================================================= */
const isTempId = (id) => typeof id === 'string' && id.startsWith('temp_');
// Ник канала для сохранения: подключённый канал → поле ввода → последний сохранённый
function getWinnerStreamer() {
  const norm = (s) => String(s || '').toLowerCase().trim().replace(/^#/, '').replace(/[^a-z0-9_]/g, '');
  return state.userLogin || norm(els.channelInput && els.channelInput.value) || norm(localStorage.getItem('energyroll_channel')) || '';
}

async function loadWinnersFromApi() {
  if (!state.userLogin) return;
  try {
    const res = await fetch(`${API_BASE}/winners?streamer=${state.userLogin}&all=1`);
    if (!res.ok) throw new Error(res.status);
    const list = await res.json();
    const serverList = list.map((w) => ({ id: w.id, name: w.name, payout: w.payout || '', site: w.site || null, dep: w.dep || '', forPoints: !!w.forPoints, createdAt: w.createdAt }));
    state.allWinnersForFilter = serverList;

    const serverIds = new Set(serverList.map((w) => w.id));
    const keep = []; const seen = new Set();
    [...state.winnersHistory, ...state.currentStreamWinners].forEach((w) => {
      if (serverIds.has(w.id) || seen.has(w.id)) return;
      if (state.winnersHistory.includes(w) || isTempId(w.id)) { seen.add(w.id); keep.push(w); }
    });
    state.winnersHistory = [...keep, ...serverList].sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt)).slice(0, 100);
    renderWinnersHistory();
    updatePickWinnerButton();
    syncPendingWinners();
  } catch (e) { addSystemMessage('⚠ Не удалось загрузить победителей.'); }
}

// Отправка одного победителя в базу (с повторами). Пока id временный — запись считается неотправленной.
async function syncWinnerToApi(w) {
  if (!w || !isTempId(w.id) || w._syncing) return;
  const streamer = getWinnerStreamer();
  if (!streamer) {
    w._pending = false; w._failed = true; renderWinnersHistory(); saveChatState();
    if (!w._warned) { w._warned = true; addSystemMessage('⚠ Укажите канал: победитель сохранён локально и уйдёт в базу после подключения.'); }
    return;
  }
  w._syncing = true; w._pending = true; w._failed = false; renderWinnersHistory();
  const tempId = w.id; const sent = { payout: w.payout, dep: w.dep, site: w.site, forPoints: !!w.forPoints };
  const delays = [0, 1200, 3500, 8000];
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt]) await new Promise((r) => setTimeout(r, delays[attempt]));
    try {
      const res = await fetch(`${API_BASE}/winners`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: w.name, payout: sent.payout, dep: sent.dep, site: sent.site, forPoints: sent.forPoints, streamer }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const saved = await res.json();
      [state.currentStreamWinners, state.winnersHistory].forEach((arr) => arr.forEach((x) => { if (x.id === tempId) { x.id = saved.id; x._pending = false; x._failed = false; } }));
      w.id = saved.id; w._pending = false; w._failed = false; w._syncing = false;
      const stillThere = state.currentStreamWinners.includes(w) || state.winnersHistory.includes(w);
      if (!stillThere) { fetch(`${API_BASE}/winners/${saved.id}`, { method: 'DELETE' }).catch(() => {}); return; }
      if (w.payout !== sent.payout || w.dep !== sent.dep || w.site !== sent.site) updateWinnerInApi(w.id, w.payout, w.dep, w.site);
      renderWinnersHistory(); saveChatState();
      return;
    } catch (e) { /* пробуем ещё раз */ }
  }
  w._syncing = false; w._pending = false; w._failed = true;
  addSystemMessage('⚠ Не удалось сохранить в базу. Запись сохранена локально, отправка повторится автоматически.');
  renderWinnersHistory(); saveChatState();
}

// Досылает всё, что ещё не попало в базу (после сбоя, перезагрузки страницы, подключения к каналу)
let winnersSyncRunning = false;
async function syncPendingWinners() {
  if (winnersSyncRunning) return; winnersSyncRunning = true;
  try {
    const seen = new Set(); const pending = [];
    [...state.currentStreamWinners, ...state.winnersHistory].forEach((w) => { if (isTempId(w.id) && !w._syncing && !seen.has(w.id)) { seen.add(w.id); pending.push(w); } });
    for (const w of pending) await syncWinnerToApi(w);
  } finally { winnersSyncRunning = false; }
}

async function addWinnerToHistory(displayName, payout = '', site = null, dep = '', forPoints = false) {
  const tempId = 'temp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  const newWinner = { id: tempId, name: displayName, payout, site, dep, forPoints: !!forPoints, createdAt: new Date().toISOString(), _pending: true };
  state.currentStreamWinners.unshift(newWinner);
  state.winnersHistory.unshift(newWinner);
  if (state.winnersHistory.length > 100) state.winnersHistory.length = 100;
  renderWinnersHistory(); saveChatState();
  await syncWinnerToApi(newWinner);
}
// Правка вывода/депа/сайта: обновляем обе вкладки и базу (раньше уходило в базу только из «Все время»)
function pushWinnerEdit(target) {
  if (!target) return;
  [state.currentStreamWinners, state.winnersHistory, state.allWinnersForFilter].forEach((arr) => {
    if (!arr) return;
    const o = arr.find((x) => x.id === target.id);
    if (o && o !== target) { o.payout = target.payout; o.dep = target.dep; o.site = target.site; }
  });
  updateWinnerInApi(target.id, target.payout, target.dep, target.site);
}
async function deleteWinnerFromApi(id) {
  if (typeof id === 'string' && id.startsWith('temp_')) {
    state.winnersHistory = state.winnersHistory.filter((x) => x.id !== id);
    state.currentStreamWinners = state.currentStreamWinners.filter((x) => x.id !== id);
    if (state.allWinnersForFilter) state.allWinnersForFilter = state.allWinnersForFilter.filter((x) => x.id !== id);
    renderWinnersHistory(); updatePickWinnerButton(); saveChatState(); return;
  }
  try {
    const res = await fetch(`${API_BASE}/winners/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(res.status);
    state.winnersHistory = state.winnersHistory.filter((x) => x.id !== id);
    state.currentStreamWinners = state.currentStreamWinners.filter((x) => x.id !== id);
    if (state.allWinnersForFilter) state.allWinnersForFilter = state.allWinnersForFilter.filter((x) => x.id !== id);
    renderWinnersHistory(); updatePickWinnerButton(); saveChatState();
  } catch (e) { addSystemMessage('⚠ Не удалось удалить.'); }
}
async function updateWinnerInApi(id, payout, dep, site) {
  if (typeof id === 'string' && id.startsWith('temp_')) return;
  try { await fetch(`${API_BASE}/winners/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payout, dep, site }) }); } catch (e) {}
}

/* =========================================================
   УТИЛИТЫ
   ========================================================= */
const THEMES = ['red-light', 'red-dark', 'purple', 'orange', 'blue'];
function applyTheme(name) {
  if (!THEMES.includes(name)) name = 'red-light';
  state.theme = name; document.documentElement.setAttribute('data-theme', name);
  try { localStorage.setItem('energyroll_theme', name); } catch (e) {}
  if (els.themeList) els.themeList.querySelectorAll('.theme-option').forEach((btn) => btn.classList.toggle('active', btn.dataset.themeValue === name));
}
function initTheme() {
  let saved = 'red-light'; try { saved = localStorage.getItem('energyroll_theme') || 'red-light'; } catch (e) {}
  applyTheme(saved);
  if (els.themeList) els.themeList.addEventListener('click', (e) => { const btn = e.target.closest('.theme-option'); if (btn) applyTheme(btn.dataset.themeValue); });
}

/* =========================================================
   КУЛДАУН: не добавлять победителей за вчера
   ========================================================= */
function initCooldown() {
  let saved = false;
  try { saved = localStorage.getItem('energyroll_cooldown') === '1'; } catch (e) {}
  state.cooldownEnabled = saved;
  
  if (!els.cooldownToggle) return;
  
  els.cooldownToggle.checked = saved;
  els.cooldownToggle.addEventListener('change', async () => {
    state.cooldownEnabled = els.cooldownToggle.checked;
    try { localStorage.setItem('energyroll_cooldown', state.cooldownEnabled ? '1' : '0'); } catch (e) {}
    
    if (state.cooldownEnabled) {
      addSystemMessage('🧊 Кулдаун включён: победители за вчера не будут добавляться.');
      await loadCooldownList(); // Ждем, пока сервер отдаст список
      applyCooldownToParticipants(); // Выкидываем их из участников
    } else {
      state.cooldownLogins.clear();
      state.cooldownNotified.clear();
      addSystemMessage('🔥 Кулдаун выключен.');
    }
  });
}

/* =========================================================
   РЕЖИМ «ТОЛЬКО НОВЫЕ»: только те, кто ещё не выигрывал
   ========================================================= */
function initOnlyNewWinnersFilter() {
  let saved = false;
  try { saved = localStorage.getItem('energyroll_only_new_winners') === '1'; } catch (e) {}
  state.onlyNewWinners = saved;
  if (!els.onlyNewWinnersToggle) return;
  els.onlyNewWinnersToggle.checked = saved;

  els.onlyNewWinnersToggle.addEventListener('change', () => {
    state.onlyNewWinners = els.onlyNewWinnersToggle.checked;
    try { localStorage.setItem('energyroll_only_new_winners', state.onlyNewWinners ? '1' : '0'); } catch (e) {}
    updatePickWinnerButton();
    addSystemMessage(state.onlyNewWinners
      ? '🆕 Режим «только новые»: в розыгрыше участвуют только те, кто ещё не выигрывал.'
      : 'Режим «только новые» выключен.');
  });
}

async function loadCooldownList() {
  state.cooldownLogins.clear();
  state.cooldownNotified.clear();
  if (!state.cooldownEnabled) return;
  
  const streamer = state.userLogin
    || (els.channelInput && els.channelInput.value.trim())
    || localStorage.getItem('energyroll_channel');
  if (!streamer) return;

  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const url = `${API_BASE}/winners?streamer=${encodeURIComponent(streamer.toLowerCase())}`
      + `&from=${yesterdayStart.toISOString()}&to=${todayStart.toISOString()}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const list = await res.json();
    
    list.forEach((w) => {
      if (w.name) {
        // ПРОВЕРКА ВЫВОДА: если вывод 0 или пустой, человек может участвовать
        const payoutStr = String(w.payout || '0').replace(/\s/g, '').replace(',', '.');
        const payoutNum = parseFloat(payoutStr.replace(/[^\d.-]/g, '')) || 0;
        
        if (payoutNum > 0) {
          state.cooldownLogins.add(String(w.name).toLowerCase().trim());
        }
      }
    });
    
    if (state.cooldownLogins.size) {
      addSystemMessage(`🧊 Кулдаун: ${state.cooldownLogins.size} победителей за вчера не будут добавлены.`);
    }
  } catch (e) {}
}

function applyCooldownToParticipants() {
  if (!state.cooldownEnabled) return;
  let removedCount = 0;
  
  // Делаем копию массива, так как мы будем удалять элементы из оригинала
  const currentParticipants = [...state.orderedParticipants];
  
  currentParticipants.forEach((login) => {
    const displayName = state.users.get(login) || login;
    if (isOnCooldown(login, displayName)) {
      removeParticipant(login); // Твоя функция удаления из списка
      removedCount++;
    }
  });
  
  if (removedCount > 0) {
    addSystemMessage(`🧊 Из списка удалено ${removedCount} чел., так как у них был вывод вчера.`);
    updateParticipantCount();
    updatePickWinnerButton();
    saveChatState();
  }
}

function isOnCooldown(login, displayName) {
  if (!state.cooldownEnabled || state.cooldownLogins.size === 0) return false;
  const l = String(login || '').toLowerCase().trim();
  const d = String(displayName || '').toLowerCase().trim();
  return state.cooldownLogins.has(l) || state.cooldownLogins.has(d);
}
function openSettings() { els.settingsModal.classList.add('active'); }
function closeSettings() { els.settingsModal.classList.remove('active'); }
function escapeHtml(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }
function formatTime(date) { return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function formatDuration(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function secureRandomInt(max) { if (max <= 0) return 0; const limit = Math.floor(0xFFFFFFFF / max) * max; const arr = new Uint32Array(1); let val; do { crypto.getRandomValues(arr); val = arr[0]; } while (val >= limit); return val % max; }
function randomParticipantLogin() { const p = state.orderedParticipants; return p.length === 0 ? '_empty_' : p[secureRandomInt(p.length)]; }
function randomParticipantName() { const l = randomParticipantLogin(); return state.users.get(l) || l; }
function setStatus(text, type = 'off') { els.statusText.textContent = text; els.statusText.className = 'status status-' + type; }
function avatarGradient(login) {
  let c = avatarCache.get(login); if (c) return c;
  let h = 0; for (let i = 0; i < login.length; i++) h = ((h << 5) - h + login.charCodeAt(i)) | 0;
  const h1 = Math.abs(h) % 360, h2 = (h1 + 40) % 360;
  const result = `linear-gradient(135deg, hsl(${h1}, 65%, 48%), hsl(${h2}, 60%, 36%))`;
  avatarCache.set(login, result); return result;
}

/* =========================================================
   LAYOUT: Reorder + Resize + Search
   ========================================================= */
let dragSrcPanel = null;

function getPanelOrder() {
  const main = document.getElementById('main-grid');
  if (!main) return [];
  return [...main.querySelectorAll(':scope > .panel')].map(p => p.dataset.panel);
}
function savePanelOrder() {
  try { localStorage.setItem('energyroll_panel_order', JSON.stringify(getPanelOrder())); } catch (e) {}
}
function applyPanelOrder() {
  try {
    const raw = localStorage.getItem('energyroll_panel_order');
    if (!raw) return;
    const order = JSON.parse(raw);
    if (!Array.isArray(order)) return;
    const main = document.getElementById('main-grid');
    if (!main) return;
    const panels = {};
    main.querySelectorAll(':scope > .panel').forEach(p => { panels[p.dataset.panel] = p; });
    order.forEach(key => { if (panels[key]) main.appendChild(panels[key]); });
  } catch (e) {}
}
function savePanelSizes() {
  const main = document.getElementById('main-grid');
  if (!main) return;
  const obj = {};
  main.querySelectorAll(':scope > .panel').forEach(p => {
    obj[p.dataset.panel] = parseFloat(getComputedStyle(p).flexGrow) || 1;
  });
  try { localStorage.setItem('energyroll_panel_sizes', JSON.stringify(obj)); } catch (e) {}
}
function applyPanelSizes() {
  try {
    const raw = localStorage.getItem('energyroll_panel_sizes');
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return;
    const main = document.getElementById('main-grid');
    if (!main) return;
    main.querySelectorAll(':scope > .panel').forEach(p => {
      const v = obj[p.dataset.panel];
      if (typeof v === 'number' && v > 0) p.style.flexGrow = v;
    });
  } catch (e) {}
}
function initPanelResize() {
  const main = document.getElementById('main-grid');
  if (!main) return;
  main.querySelectorAll(':scope > .panel').forEach(panel => {
    panel.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const rect = panel.getBoundingClientRect();
      if (e.clientX < rect.right - 10) return;

      const nextPanel = panel.nextElementSibling;
      if (!nextPanel || !nextPanel.classList || !nextPanel.classList.contains('panel')) return;

      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startW = rect.width;
      const nextW = nextPanel.getBoundingClientRect().width;
      const totalW = startW + nextW;
      const startFlex = parseFloat(getComputedStyle(panel).flexGrow) || 1;
      const nextFlex = parseFloat(getComputedStyle(nextPanel).flexGrow) || 1;
      const totalFlex = startFlex + nextFlex;
      const MIN_W = 180;

      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';

      function onMove(ev) {
        const delta = ev.clientX - startX;
        let newW = Math.max(MIN_W, Math.min(totalW - MIN_W, startW + delta));
        const ratio = newW / totalW;
        panel.style.flexGrow = (totalFlex * ratio).toFixed(3);
        nextPanel.style.flexGrow = (totalFlex * (1 - ratio)).toFixed(3);
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        savePanelSizes();
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}
function initPanelDrag() {
  document.querySelectorAll('.drag-handle').forEach(handle => {
    handle.addEventListener('dragstart', (e) => {
      const panel = handle.closest('.panel');
      if (!panel) return;
      dragSrcPanel = panel;
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', panel.dataset.panel); } catch (err) {}
      panel.classList.add('drag-src');
    });
    handle.addEventListener('dragend', () => {
      if (dragSrcPanel) dragSrcPanel.classList.remove('drag-src');
      dragSrcPanel = null;
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('drag-over'));
    });
  });

  const main = document.getElementById('main-grid');
  if (!main) return;
  main.querySelectorAll(':scope > .panel').forEach(panel => {
    panel.addEventListener('dragover', (e) => {
      if (!dragSrcPanel || panel === dragSrcPanel) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      panel.classList.add('drag-over');
    });
    panel.addEventListener('dragleave', (e) => {
      if (!panel.contains(e.relatedTarget)) panel.classList.remove('drag-over');
    });
    panel.addEventListener('drop', (e) => {
      e.preventDefault();
      panel.classList.remove('drag-over');
      const src = dragSrcPanel;
      if (!src || panel === src) return;
      const parent = panel.parentNode;
      if (src.parentNode !== parent) return;
      const children = [...parent.children];
      const srcIdx = children.indexOf(src);
      const dstIdx = children.indexOf(panel);
      if (srcIdx < dstIdx) parent.insertBefore(src, panel.nextSibling);
      else parent.insertBefore(src, panel);
      savePanelOrder();
    });
  });
}
/* =========================================================
   ПЕРЕСТАНОВКА КНОПОК САЙТОВ
   ========================================================= */
let sitesEditMode = false;

function getSavedSiteOrder() {
  try { return JSON.parse(localStorage.getItem('energyroll_site_order')) || []; }
  catch (e) { return []; }
}
function saveSiteOrder() {
  const order = [...document.querySelectorAll('#site-buttons [data-site]')].map(b => b.dataset.site);
  try { localStorage.setItem('energyroll_site_order', JSON.stringify(order)); } catch (e) {}
}
function applySiteOrder() {
  const order = getSavedSiteOrder();
  if (!order.length) return;
  const container = document.getElementById('site-buttons');
  if (!container) return;
  const btns = [...container.querySelectorAll('[data-site]')];
  if (!btns.length) return;
  const map = Object.fromEntries(btns.map(b => [b.dataset.site, b]));
  order.forEach(id => { if (map[id]) container.appendChild(map[id]); });
}
function initSiteReorder() {
  const btn = els.reorderSitesBtn;
  const container = document.getElementById('site-buttons');
  if (!btn || !container) return;

  // Картинки внутри кнопок не должны перехватывать перетаскивание
  container.querySelectorAll('[data-site] img').forEach(img => { img.draggable = false; });

  btn.addEventListener('click', () => {
    sitesEditMode = !sitesEditMode;
    btn.classList.toggle('active', sitesEditMode);
    container.querySelectorAll('[data-site]').forEach(el => {
      el.draggable = sitesEditMode;
      el.classList.toggle('reorder-mode', sitesEditMode);
    });
    if (!sitesEditMode) saveSiteOrder();
  });

  let dragSrc = null;

  container.addEventListener('dragstart', (e) => {
    if (!sitesEditMode) { e.preventDefault(); return; }
    const t = e.target.closest('[data-site]');
    if (!t) { e.preventDefault(); return; }
    dragSrc = t;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', t.dataset.site); } catch (err) {}
    t.classList.add('dragging');
  });

  container.addEventListener('dragover', (e) => {
    if (!sitesEditMode || !dragSrc) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const t = e.target.closest('[data-site]');
    container.querySelectorAll('.drag-over').forEach(el => { if (el !== t) el.classList.remove('drag-over'); });
    if (t && t !== dragSrc) t.classList.add('drag-over');
  });

  container.addEventListener('dragleave', (e) => {
    const t = e.target.closest('[data-site]');
    if (t) t.classList.remove('drag-over');
  });

  container.addEventListener('drop', (e) => {
    if (!sitesEditMode || !dragSrc) return;
    e.preventDefault();
    const t = e.target.closest('[data-site]');
    container.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));

    if (t && t !== dragSrc) {
      const children = [...container.children].filter(el => el.hasAttribute('data-site'));
      const srcIdx = children.indexOf(dragSrc);
      const dstIdx = children.indexOf(t);
      if (srcIdx < dstIdx) container.insertBefore(dragSrc, t.nextSibling);
      else container.insertBefore(dragSrc, t);
    } else {
      container.appendChild(dragSrc);
    }
    saveSiteOrder();
  });

  container.addEventListener('dragend', () => {
    if (dragSrc) dragSrc.classList.remove('dragging');
    dragSrc = null;
    container.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
  });
}
function applyParticipantFilter() {
  if (!els.participantsSearch) return;
  const q = els.participantsSearch.value.trim().toLowerCase();
  document.querySelectorAll('#participants-list .participant-item').forEach(item => {
    if (!q) { item.style.display = ''; return; }
    const login = (item.dataset.login || '').toLowerCase();
    const nameEl = item.querySelector('.participant-name');
    const name = nameEl ? nameEl.textContent.toLowerCase() : '';
    item.style.display = (login.includes(q) || name.includes(q)) ? '' : 'none';
  });
}
function initPanelLayout() {
  applyPanelOrder();
  applyPanelSizes();
  initPanelResize();
  initPanelDrag();
}

/* =========================================================
   ТОП ПО СООБЩЕНИЯМ
   ========================================================= */
function getTopByMessages(n = 11) {
  const arr = []; for (const [login, msgs] of state.messages) arr.push({ login, name: state.users.get(login) || login, count: msgs.length });
  arr.sort((a, b) => b.count - a.count); return arr.slice(0, n);
}
function createTopItemEl() { const row = document.createElement('div'); row.className = 'top-item'; row.innerHTML = '<span class="top-rank"></span><span class="top-name"></span><span class="top-count"></span><button class="top-exclude-btn" type="button" title="Исключить">✕</button>'; return row; }
function renderTopChatters() {
  const top = getTopByMessages(11), list = els.topChattersList;
  if (top.length === 0) { if (!list.querySelector('.empty')) { list.innerHTML = '<div class="empty">Пока никого</div>'; topElements.clear(); } return; }
  const empty = list.querySelector('.empty'); if (empty) empty.remove();
  const currentLogins = new Set(top.map((x) => x.login));
  for (const [login, el] of topElements) { if (!currentLogins.has(login)) { el.remove(); topElements.delete(login); } }
  top.forEach((item, i) => {
    let el = topElements.get(item.login);
    if (!el) { el = createTopItemEl(); topElements.set(item.login, el);
      el.querySelector('.top-exclude-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleExcludeParticipant(item.login); });
    }
    el.children[0].textContent = String(i + 1); el.children[1].textContent = item.name; el.children[1].title = item.name; el.children[2].textContent = String(item.count);
    const excluded = state.excludedUsers.has(item.login); el.classList.toggle('participant-excluded', excluded);
    const btn = el.querySelector('.top-exclude-btn'); if (btn) { btn.textContent = excluded ? '↺' : '✕'; btn.title = excluded ? 'Вернуть' : 'Исключить'; }
    const target = list.children[i]; if (target !== el) list.insertBefore(el, target || null);
  });
}
function scheduleTopChattersRender() { if (topChattersScheduled) return; topChattersScheduled = true; requestAnimationFrame(() => { topChattersScheduled = false; renderTopChatters(); }); }
function getActiveWinnerPool() {
  let pool = state.topModeEnabled ? getTopByMessages(11).map((x) => x.login) : state.orderedParticipants;

  if (state.excludedUsers.size > 0) {
    pool = pool.filter((login) => !state.excludedUsers.has(login));
  }

  if (state.onlyNewWinners) {
    const parsePayout = (v) => {
      const n = parseFloat(String(v || '').replace(',', '.').replace(/[^\d.-]/g, ''));
      return isNaN(n) ? 0 : n;
    };

    const totalByUser = new Map();
    const seen = new Set();
    const all = [
      ...(state.allWinnersForFilter || []),
      ...(state.winnersHistory || []),
      ...(state.currentStreamWinners || [])
    ];

    for (const w of all) {
      if (!w || !w.name) continue;
      if (w.forPoints) continue;              
      if (w.id) {
        if (seen.has(w.id)) continue;
        seen.add(w.id);
      }
      const key = String(w.name).toLowerCase().trim();
      const amount = parsePayout(w.payout);
      if (amount > 0) {
        totalByUser.set(key, (totalByUser.get(key) || 0) + amount);
      }
    }

    pool = pool.filter((login) => {
      const lKey = String(login || '').toLowerCase().trim();
      const dKey = String(state.users.get(login) || login).toLowerCase().trim();
      return !(totalByUser.get(lKey) > 0) && !(totalByUser.get(dKey) > 0);
    });
  }

  return pool;
}
function updateTopModeButton() { els.topModeToggle.classList.toggle('active', state.topModeEnabled); els.topModeState.textContent = state.topModeEnabled ? 'Вкл' : 'Выкл'; updatePickWinnerButton(); }
function updatePickWinnerButton() { els.pickWinner.disabled = getActiveWinnerPool().length === 0; }
let pickWinnerScheduled = false;
function schedulePickWinnerUpdate() { if (pickWinnerScheduled) return; pickWinnerScheduled = true; requestAnimationFrame(() => { pickWinnerScheduled = false; updatePickWinnerButton(); }); }
function toggleExcludeParticipant(login) {
  if (state.excludedUsers.has(login)) state.excludedUsers.delete(login); else state.excludedUsers.add(login);
  updateParticipantVisual(login); renderTopChatters(); updatePickWinnerButton(); saveChatState(); 
}
function updateParticipantVisual(login) {
  const items = els.participantsList.querySelectorAll('.participant-item'); let target = null;
  for (const it of items) if (it.dataset.login === login) { target = it; break; }
  if (!target) return;
  const excluded = state.excludedUsers.has(login); target.classList.toggle('participant-excluded', excluded);
  const btn = target.querySelector('.participant-exclude-btn'); if (btn) { btn.textContent = excluded ? '↺' : '✕'; btn.title = excluded ? 'Вернуть' : 'Исключить'; }
}

/* =========================================================
   АВТОУДАЛЕНИЕ МОЛЧУНОВ
   Время молчания копится, только пока чат подключён: обрыв связи
   или закрытая вкладка никого не удаляют.
   ========================================================= */
const idleMs = new Map();   // login -> сколько мс молчит
const idleCfg = { enabled: false, minutes: 25 };
let idleLastTick = Date.now();
function tickInactivity() {
  const now = Date.now();
  const passed = Math.min(now - idleLastTick, 70000); // после сна компьютера не засчитываем часы разом
  idleLastTick = now;
  const online = (state.ws && state.ws.readyState === 1) || new URLSearchParams(location.search).has('dev');
  if (!idleCfg.enabled || !online) return;
  // пока открыто окно розыгрыша, список не трогаем
  const busy = state.isSpinning || els.modal.classList.contains('active');
  const removed = [];
  for (const login of [...state.collectedUsers]) {
    const ms = (idleMs.get(login) || 0) + passed;
    idleMs.set(login, ms);
    if (!busy && ms >= idleCfg.minutes * 60000) {
      removed.push(state.users.get(login) || login);
      removeParticipant(login); idleMs.delete(login);
    }
  }
  if (removed.length) addSystemMessage(`⏳ Удалены за молчание ${idleCfg.minutes} мин: ${removed.join(', ')}`);
  scheduleChatSave();
}
function initInactivity() {
  const toggle = document.getElementById('idle-toggle'), input = document.getElementById('idle-minutes');
  if (!toggle || !input) return;
  try {
    idleCfg.enabled = localStorage.getItem('energyroll_idle_on') === '1';
    idleCfg.minutes = parseInt(localStorage.getItem('energyroll_idle_min'), 10) || 25;
  } catch (e) {}
  toggle.checked = idleCfg.enabled; input.value = idleCfg.minutes;
  const save = () => { try {
    localStorage.setItem('energyroll_idle_on', idleCfg.enabled ? '1' : '0');
    localStorage.setItem('energyroll_idle_min', String(idleCfg.minutes));
  } catch (e) {} };
  toggle.addEventListener('change', () => {
    tickInactivity();
    idleCfg.enabled = toggle.checked;
    idleMs.clear(); // отсчёт у всех начинается с момента включения
    save();
    addSystemMessage(idleCfg.enabled ? `⏳ Автоудаление включено: ${idleCfg.minutes} мин без сообщений.` : '⏳ Автоудаление выключено.');
  });
  input.addEventListener('change', () => {
    idleCfg.minutes = Math.min(600, Math.max(1, parseInt(input.value, 10) || 25));
    input.value = idleCfg.minutes; save();
  });
  setInterval(tickInactivity, 5000);
}

/* =========================================================
   ЧАТ
   ========================================================= */
function addParticipantByLogin() {
  const raw = els.addParticipantInput.value.trim(); if (!raw) return;
  const displayName = raw.replace(/^@/, '').trim(); if (!displayName) return;
  const login = displayName.toLowerCase().replace(/\s+/g, '');
  if (state.collectedUsers.has(login)) { addSystemMessage('⚠ ' + displayName + ' уже в списке.'); els.addParticipantInput.value = ''; return; }
  state.collectedUsers.add(login); state.orderedParticipants.push(login); idleMs.delete(login);
  if (!state.users.has(login)) state.users.set(login, displayName);
  if (!state.messages.has(login)) state.messages.set(login, []);
  renderParticipant(login, state.users.get(login), true); updateParticipantCount(); updatePickWinnerButton();
  addSystemMessage('➕ Добавлен: ' + displayName);
  els.addParticipantInput.value = ''; els.addParticipantInput.focus();
}
function connectChatAnonymously(channelName) {
  if (state.ws) { state.ws.onclose = null; state.ws.close(); }
  const channel = channelName.toLowerCase().trim().replace(/^#/, '').replace(/[^a-z0-9_]/g, '');
  if (!channel) { addSystemMessage('⚠ Введите корректное имя канала.'); setStatus('Введите имя канала', 'off'); return; }
  if (state.userLogin !== channel) {
    state.users.clear(); state.messages.clear(); topElements.clear();
    const carryWinners = state.userLogin ? [] : state.currentStreamWinners.filter((w) => isTempId(w.id));
    state.currentStreamWinners = []; state.winnersHistory = []; state.userLogin = channel;
    state.excludedUsers.clear();
    state.collectedUsers = new Set();
    state.orderedParticipants = [];
    idleMs.clear();
    state.keyword = '';
    state.leaveWord = '-';
    state.topModeEnabled = false;
    loadChatState(); renderTopChatters();
    if (carryWinners.length) { state.currentStreamWinners = [...carryWinners, ...state.currentStreamWinners]; state.winnersHistory = [...carryWinners]; saveChatState(); }
    renderWinnersHistory(); loadWinnersFromApi(); syncRigConfig(); 
    loadCooldownList().then(() => applyCooldownToParticipants());
  }
  localStorage.setItem('energyroll_channel', channel); saveStreamerToList(channel); 
  setStatus('Подключение...', 'wait');
  const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443'); state.ws = ws;
  ws.onopen = () => {
    reconnectAttempts = 0; const anonNick = 'justinfan' + Math.floor(Math.random() * 99999);
    ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands\r\n'); ws.send('PASS SCHMOOPIIE\r\n'); ws.send('NICK ' + anonNick + '\r\n'); ws.send('JOIN #' + channel + '\r\n');
    setStatus('В чате: #' + channel, 'ok'); addSystemMessage('✅ Подключено к #' + channel);
    els.connectBtn.disabled = true; els.disconnectBtn.disabled = false;
  };
  ws.onmessage = (event) => { const lines = event.data.split('\r\n'); for (const line of lines) if (line) handleIrcLine(line, ws); };
  ws.onclose = () => {
    if (state.ws === ws) {
      reconnectAttempts++;
      if (reconnectAttempts > 5) { setStatus('Ошибка подключения', 'off'); addSystemMessage('❌ Twitch отклоняет подключение.'); els.connectBtn.disabled = false; els.disconnectBtn.disabled = true; return; }
      setStatus('Переподключение (' + reconnectAttempts + '/5)...', 'wait');
      setTimeout(() => { if (state.ws === ws) connectChatAnonymously(channel); }, 3000);
    }
  };
  ws.onerror = () => { if (state.ws === ws) setStatus('Ошибка сети', 'off'); };
}
function disconnectChat() {
  if (state.ws) { state.ws.onclose = null; state.ws.close(); state.ws = null; }
  setStatus('Отключено', 'off'); els.connectBtn.disabled = false; els.disconnectBtn.disabled = true; addSystemMessage('🔌 Отключено от чата.');
}
function clearChat() { els.chatMessages.innerHTML = ''; addSystemMessage('🧹 Чат очищен.'); }
function handleConnectClick() { const c = els.channelInput.value.trim(); if (!c) { addSystemMessage('⚠ Введите имя канала.'); return; } connectChatAnonymously(c); }

function handleIrcLine(line, ws) {
  if (line.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv\r\n'); return; }
  if (line.indexOf('PRIVMSG') === -1) return;
  let tags = {}, rest = line;
  if (line.startsWith('@')) {
    const spaceIdx = line.indexOf(' '); const tagsStr = line.substring(1, spaceIdx);
    tagsStr.split(';').forEach(pair => { const eqIdx = pair.indexOf('='); if (eqIdx !== -1) tags[pair.substring(0, eqIdx)] = pair.substring(eqIdx + 1); });
    rest = line.substring(spaceIdx + 1);
  }
  let login = '';
  if (rest.startsWith(':')) { const endPrefix = rest.indexOf('!'); login = endPrefix !== -1 ? rest.substring(1, endPrefix) : rest.substring(1, rest.indexOf(' ')); }
  if (!login) return;
  const displayName = tags['display-name'] || login;
  const msgIdx = rest.indexOf(' :'); if (msgIdx === -1) return;
  addMessage(login, displayName, rest.substring(msgIdx + 2));
}

function addMessage(login, displayName, text) {
  const time = new Date();
  state.users.set(login, displayName); if (!state.messages.has(login)) state.messages.set(login, []);
  state.messages.get(login).push({ text, time });
  idleMs.delete(login); // написал — отсчёт молчания заново
  if (state.bombActive) handleBombGuess(login, displayName, text);

  const keyword = state.keyword.trim().toLowerCase();
  const leaveWord = state.leaveWord.trim().toLowerCase();
  // Слово выхода проверяется первым: иначе при пустом ключевом слове человек тут же вернулся бы
  const isLeave = leaveWord !== '' && leaveWord !== keyword && text.trim().toLowerCase() === leaveWord;
  if (isLeave) removeParticipant(login);
  const matchesKeyword = !isLeave && (keyword === '' || text.trim().toLowerCase() === keyword);
  if (matchesKeyword && !state.collectedUsers.has(login)) {
  if (isOnCooldown(login, displayName)) {
    if (!state.cooldownNotified.has(login)) {
      state.cooldownNotified.add(login);
      addSystemMessage(`🧊 ${displayName} — кулдаун (победитель за вчера), не добавлен.`);
    }
  } else {
    state.collectedUsers.add(login); state.orderedParticipants.push(login);
    renderParticipant(login, displayName, true); updateParticipantCount(); updatePickWinnerButton();
  }
}

  if (state.currentWinner === login && els.modal.classList.contains('active') && !state.isSpinning) {
    appendWinnerMessage({ text, time }, true);
    if (!state.winnerHasResponded) { state.winnerHasResponded = true; stopWinnerTimer(); }
  }
  renderChatMessage(login, displayName, text);
  scheduleTopChattersRender(); schedulePickWinnerUpdate(); scheduleChatSave();
}
function renderParticipant(login, displayName, isNew = false) {
  const empty = els.participantsList.querySelector('.empty'); if (empty) empty.remove();
  const el = document.createElement('div'); el.className = 'participant-item' + (isNew ? ' participant-new' : ''); el.dataset.login = login;
  const avatar = document.createElement('div'); avatar.className = 'participant-avatar'; avatar.style.background = avatarGradient(login); avatar.textContent = (displayName || '?').charAt(0).toUpperCase(); avatar.title = displayName;
  const name = document.createElement('span'); name.className = 'participant-name'; name.textContent = displayName; name.title = displayName;
  const excludeBtn = document.createElement('button'); excludeBtn.className = 'participant-exclude-btn'; excludeBtn.type = 'button'; excludeBtn.textContent = state.excludedUsers.has(login) ? '↺' : '✕'; excludeBtn.title = state.excludedUsers.has(login) ? 'Вернуть' : 'Исключить'; excludeBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleExcludeParticipant(login); });
  const winBtn = document.createElement('button'); winBtn.className = 'participant-win-btn'; winBtn.type = 'button'; winBtn.textContent = '🏆'; winBtn.title = 'Открыть окно победителя'; winBtn.addEventListener('click', (e) => { e.stopPropagation(); openWinnerFor(login); });
  el.appendChild(avatar); el.appendChild(name); el.appendChild(winBtn); el.appendChild(excludeBtn); if (state.excludedUsers.has(login)) el.classList.add('participant-excluded');
  els.participantsList.prepend(el); els.participantsList.scrollTo({ top: 0, behavior: 'smooth' });
  if (els.participantsSearch && els.participantsSearch.value.trim()) applyParticipantFilter();
}
// Убирает человека из участников. Вернуться можно, снова написав ключевое слово
function removeParticipant(login) {
  if (!state.collectedUsers.has(login)) return;
  state.collectedUsers.delete(login);
  state.orderedParticipants = state.orderedParticipants.filter((l) => l !== login);
  for (const it of els.participantsList.querySelectorAll('.participant-item')) if (it.dataset.login === login) it.remove();
  if (state.collectedUsers.size === 0) els.participantsList.innerHTML = '<div class="empty">Напишите ключевое слово в чат, чтобы участвовать</div>';
  updateParticipantCount(); updatePickWinnerButton();
}
function updateParticipantCount() { els.participantCount.textContent = state.collectedUsers.size; els.clearCollect.disabled = state.collectedUsers.size === 0; }
function renderChatMessage(login, displayName, text) {
  const empty = els.chatMessages.querySelector('.chat-empty'); if (empty) empty.remove();
  const el = document.createElement('div'); el.className = 'chat-msg';
  const avatar = document.createElement('div'); avatar.className = 'chat-msg-avatar'; avatar.style.background = avatarGradient(login); avatar.textContent = (displayName || '?').charAt(0).toUpperCase();
  const body = document.createElement('div'); body.className = 'chat-msg-body';
  const author = document.createElement('span'); author.className = 'chat-author'; author.textContent = displayName;
  const sep = document.createTextNode(': '); const textSpan = document.createElement('span'); textSpan.className = 'chat-text'; textSpan.textContent = text;
  body.appendChild(author); body.appendChild(sep); body.appendChild(textSpan); el.appendChild(avatar); el.appendChild(body);
  els.chatMessages.appendChild(el);
  while (els.chatMessages.children.length > 100) els.chatMessages.removeChild(els.chatMessages.firstChild);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}
function addSystemMessage(text) { const el = document.createElement('div'); el.className = 'system-msg'; el.textContent = text; els.chatMessages.appendChild(el); els.chatMessages.scrollTop = els.chatMessages.scrollHeight; }

/* =========================================================
   ТАЙМЕР
   ========================================================= */
function startWinnerTimer() { els.winnerTimer.classList.remove('timer-done'); els.winnerTimer.textContent = '0:00'; const start = state.winnerSelectedAt; state.timerInterval = setInterval(() => { els.winnerTimer.textContent = formatDuration(Date.now() - start); }, 250); }
function stopWinnerTimer() { if (state.timerInterval) { clearInterval(state.timerInterval); state.timerInterval = null; } els.winnerTimer.textContent = formatDuration(Date.now() - state.winnerSelectedAt); els.winnerTimer.classList.add('timer-done'); }
function clearWinnerTimer() { if (state.timerInterval) { clearInterval(state.timerInterval); state.timerInterval = null; } }
function appendWinnerMessage(msg, isNew) {
  const empty = els.winnerMessages.querySelector('.empty'); if (empty) empty.remove();
  const el = document.createElement('div'); el.className = 'winner-msg' + (isNew ? ' winner-msg-new' : ' winner-msg-dim');
  el.innerHTML = '<span class="winner-msg-time">' + formatTime(msg.time) + '</span>' + escapeHtml(msg.text);
  els.winnerMessages.prepend(el);
  if (isNew) els.winnerMessages.scrollTop = 0;
}
// Кнопка 🏆 в списке участников: окно победителя для выбранного человека, без розыгрыша
function openWinnerFor(login) {
  if (state.isSpinning) return;
  clearWinnerTimer();
  state.currentWinner = login; state.winnerHasResponded = false; state.winnerSelectedAt = Date.now(); spinCancel = false;
  els.modal.classList.add('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true;
  els.winnerName.textContent = state.users.get(login) || login; els.winnerMessages.innerHTML = '';
  els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  fillWinnerInfo(login);
}

function fillWinnerInfo(login) {
  const recent = (state.messages.get(login) || []).slice(-100);
  if (recent.length === 0) els.winnerMessages.innerHTML = '<div class="empty">У победителя пока нет сообщений в этой сессии</div>';
  else for (const msg of recent) appendWinnerMessage(msg, false);
  els.winnerMessages.scrollTop = 0;
  startWinnerTimer();
  if (window.WinnerInfo) WinnerInfo.load([login, state.users.get(login)]);
}

/* =========================================================
   МИНИ-ИГРЫ
   ========================================================= */
function initMinigames() {
  const known = ['instant', 'roulette', 'drum', 'case', 'cards', 'wheel', 'bingo', 'hotpotato', 'laser', 'zeus', 'elevator', 'spotlight', 'clock', 'claw', 'pubg', 'darkshot', 'catchlight', 'bomb', 'santa', 'snowman', 'sledrace', 'yolka', 'poppers', 'snowfight', 'thinice', 'santavisit', 'plinko', 'maze'];
  let saved = localStorage.getItem('energyroll_minigame'); if (!known.includes(saved)) saved = 'instant'; state.miniGame = saved;
  const buttons = document.querySelectorAll('.minigame-item');
  buttons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === saved);
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (mode === 'bomb') { showBombRules(btn); return; }
      if (mode === 'random') {
        const pool = known.filter(m => m !== 'bomb');
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const targetBtn = document.querySelector(`.minigame-item[data-mode="${pick}"]`);
        if (targetBtn) {
          state.miniGame = pick;
          localStorage.setItem('energyroll_minigame', pick);
          buttons.forEach((b) => b.classList.toggle('active', b === targetBtn));
          targetBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        return;
      }
      state.miniGame = mode; localStorage.setItem('energyroll_minigame', mode); buttons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
}
function updateRouletteName(name) { els.spinRouletteName.textContent = name; els.spinRouletteName.title = name; const len = name.length; els.spinRouletteName.classList.toggle('spin-name-long', len > 12 && len <= 20); els.spinRouletteName.classList.toggle('spin-name-xlong', len > 20); }
function playRoulette(displayName) { return new Promise((resolve) => { els.spinRoulette.hidden = false; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true; els.spinRouletteName.classList.remove('spin-name-final'); const duration = 2500; const start = performance.now(); const tick = () => { if (spinCancel) { resolve(); return; } const elapsed = performance.now() - start; if (elapsed >= duration) { updateRouletteName(displayName); els.spinRouletteName.classList.add('spin-name-final'); setTimeout(() => { els.spinRoulette.hidden = true; els.spinRouletteName.classList.remove('spin-name-final'); resolve(); }, 500); return; } updateRouletteName(randomParticipantName()); const progress = elapsed / duration; const interval = 45 + progress * 160; setTimeout(tick, interval); }; tick(); }); }
const DRUM_ITEM_HEIGHT = 64; const DRUM_VISIBLE_ITEMS = 5; const DRUM_TOTAL_ITEMS = 80; const DRUM_WINNER_INDEX = 62; const DRUM_DURATION = 7000;
function createDrumItem(login, name) { const item = document.createElement('div'); item.className = 'drum-item'; const avatar = document.createElement('div'); avatar.className = 'drum-avatar'; avatar.style.background = avatarGradient(login); avatar.textContent = (name || '?').charAt(0).toUpperCase(); const nameEl = document.createElement('div'); nameEl.className = 'drum-name'; nameEl.textContent = name; item.appendChild(avatar); item.appendChild(nameEl); return item; }
async function playDrum(winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = false; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;

  const machine = document.getElementById('slot-machine');
  const strip = els.drumStrip;
  machine.classList.remove('pulled', 'spinning', 'win', 'kick');
  strip.innerHTML = ''; strip.style.transform = 'translateY(0)';
  for (let i = 0; i < DRUM_TOTAL_ITEMS; i++) {
    let login, name;
    if (i === DRUM_WINNER_INDEX) { login = winnerLogin; name = winnerName; }
    else { login = randomParticipantLogin(); name = state.users.get(login) || login; }
    strip.appendChild(createDrumItem(login, name));
  }
  void strip.offsetHeight;

  // 1. Автомат выезжает, лампочки мигают
  await sleep(1000);
  if (spinCancel) return;

  // 2. Ручку плавно тянут вниз
  machine.classList.add('pulled');
  await sleep(650);
  if (spinCancel) return;

  // 3. Ручка возвращается, автомат вздрагивает, барабан крутится (как раньше)
  machine.classList.remove('pulled'); machine.classList.add('kick', 'spinning');
  const centerIndex = Math.floor(DRUM_VISIBLE_ITEMS / 2);
  const targetTranslate = -(DRUM_WINNER_INDEX - centerIndex) * DRUM_ITEM_HEIGHT;
  await new Promise((resolve) => {
    const start = performance.now();
    const tick = (now) => {
      if (spinCancel) { resolve(); return; }
      const t = Math.min((now - start) / DRUM_DURATION, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      strip.style.transform = `translateY(${targetTranslate * eased}px)`;
      if (t < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
  if (spinCancel) return;

  // 4. Победитель найден: подсветка и мигание
  machine.classList.remove('spinning'); machine.classList.add('win');
  if (strip.children[DRUM_WINNER_INDEX]) strip.children[DRUM_WINNER_INDEX].classList.add('drum-item-win');
  await sleep(1100);
  els.spinDrum.hidden = true;
}

/* === CASE CS2 === */
const CASE_ITEM_WIDTH = 110; const CASE_ITEM_GAP = 8; const CASE_TOTAL_ITEMS = 100; const CASE_WINNER_IDX = 78;

async function playCase(winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = false;
  els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true;
  els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;

  const case3d = els.case3d;
  const stripArea = els.caseStripArea;
  const strip = els.caseStrip;
  if (!case3d || !stripArea || !strip) { els.spinCase.hidden = true; return; }

  case3d.classList.remove('opened', 'dimmed', 'shake');
  case3d.style.animation = 'none';
  stripArea.classList.remove('visible');
  stripArea.hidden = true;
  strip.innerHTML = '';
  strip.style.transform = 'translateX(0)';

  void case3d.offsetWidth;
  case3d.style.animation = '';

  return new Promise((resolve) => {
    const timers = [];
    const wait = (ms) => new Promise((r) => { const t = setTimeout(r, ms); timers.push(t); });
    const cleanup = () => timers.forEach(clearTimeout);

    (async () => {
      // 1. Кейс падает и пружинит (~1.4s)
      await wait(1450);
      if (spinCancel) { cleanup(); resolve(); return; }

      // 2. Кейс трясётся, защёлки сдаются
      case3d.classList.add('shake');
      await wait(650);
      if (spinCancel) { cleanup(); resolve(); return; }

      // 3. Крышка открывается, изнутри бьёт свет
      case3d.classList.add('opened');
      await wait(1700);
      if (spinCancel) { cleanup(); resolve(); return; }

      // 4. Вспышка — кейс исчезает
      case3d.classList.add('dimmed');
      await wait(700);
      if (spinCancel) { cleanup(); resolve(); return; }

      // 5. Заполняем длинную ленту
      const rarities = ['common', 'uncommon', 'rare', 'epic'];
      for (let i = 0; i < CASE_TOTAL_ITEMS; i++) {
        let login, name, rarity;
        if (i === CASE_WINNER_IDX) { login = winnerLogin; name = winnerName; rarity = 'legendary'; }
        else {
          login = randomParticipantLogin();
          name = state.users.get(login) || login;
          rarity = rarities[Math.floor(Math.random() * rarities.length)];
        }
        const item = document.createElement('div');
        item.className = 'case-item case-rarity-' + rarity;
        const avatar = document.createElement('div');
        avatar.className = 'case-avatar';
        avatar.style.background = avatarGradient(login);
        avatar.textContent = (name || '?').charAt(0).toUpperCase();
        const nameEl = document.createElement('div');
        nameEl.className = 'case-name';
        nameEl.textContent = name;
        item.appendChild(avatar);
        item.appendChild(nameEl);
        strip.appendChild(item);
      }

      void strip.offsetHeight;

      // 6. Показываем ленту
      stripArea.hidden = false;
      await wait(30);
      stripArea.classList.add('visible');
      await wait(450);
      if (spinCancel) { cleanup(); resolve(); return; }

      // 7. Прокрут: 8 секунд, quintic ease-out — длинный хвост замедления
      const containerWidth = stripArea.clientWidth;
      const targetX = containerWidth / 2 - CASE_ITEM_WIDTH / 2 - (CASE_WINNER_IDX * (CASE_ITEM_WIDTH + CASE_ITEM_GAP));
      const duration = 8000;
      const start = performance.now();

      function tick(now) {
        if (spinCancel) { cleanup(); resolve(); return; }
        const elapsed = now - start;
        const t = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - t, 5);
        strip.style.transform = `translateX(${targetX * eased}px)`;
        if (t < 1) requestAnimationFrame(tick);
        else {
          strip.style.transform = `translateX(${targetX}px)`;
          strip.children[CASE_WINNER_IDX].classList.add('case-item-winner');
          wait(1600).then(() => { els.spinCase.hidden = true; resolve(); });
        }
      }
      requestAnimationFrame(tick);
    })();
  });
}

function burstConfetti(parent, x, y, count) {
  const colors = ['#ffd24a', '#e63858', '#3b82f6', '#10b981', '#a855f7', '#ffffff'];
  for (let i = 0; i < (count || 28); i++) {
    const p = document.createElement('div');
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${6 + Math.random() * 5}px;height:${4 + Math.random() * 6}px;background:${colors[i % colors.length]};z-index:30;pointer-events:none;border-radius:1px;`;
    parent.appendChild(p);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; const v = 90 + Math.random() * 150;
    const dx = Math.cos(ang) * v, dy = Math.sin(ang) * v;
    p.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx * 1.3}px, ${dy + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }
    ], { duration: 1100 + Math.random() * 700, easing: 'ease-out' }).onfinish = () => p.remove();
  }
}
function playWheel(pool, winnerLogin, winnerName) { return new Promise((resolve) => {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = false; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;

  let wheelLogins = pool.length <= 12 ? [...pool] : pool.filter(l => l !== winnerLogin).slice(0, 11).concat([winnerLogin]);
  if (!wheelLogins.includes(winnerLogin)) wheelLogins.push(winnerLogin);
  for (let i = wheelLogins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [wheelLogins[i], wheelLogins[j]] = [wheelLogins[j], wheelLogins[i]]; }
  const N = wheelLogins.length; const segAngle = 360 / N; const winnerIdx = wheelLogins.indexOf(winnerLogin);
  const svgNS = 'http://www.w3.org/2000/svg'; const g = els.wheelRotating; g.innerHTML = ''; g.classList.remove('has-winner');
  const palette = ['#e63858', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#06b6d4', '#ef4444'];
  const R = 138; const segPaths = []; const segTexts = []; const texts = [];

  for (let i = 0; i < N; i++) {
    const startAngle = -90 + i * segAngle; const endAngle = -90 + (i + 1) * segAngle; const midAngle = (startAngle + endAngle) / 2;
    const startRad = startAngle * Math.PI / 180; const endRad = endAngle * Math.PI / 180; const midRad = midAngle * Math.PI / 180;
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', `M 0 0 L ${Math.cos(startRad) * R} ${Math.sin(startRad) * R} A ${R} ${R} 0 ${segAngle > 180 ? 1 : 0} 1 ${Math.cos(endRad) * R} ${Math.sin(endRad) * R} Z`);
    path.setAttribute('fill', palette[i % palette.length]); path.setAttribute('stroke', '#1b0d0d'); path.setAttribute('stroke-width', '1.4');
    g.appendChild(path); segPaths.push(path);
    const name = state.users.get(wheelLogins[i]) || wheelLogins[i]; const display = name.length > 11 ? name.slice(0, 10) + '…' : name;
    const text = document.createElementNS(svgNS, 'text');
    text.setAttribute('text-anchor', 'start'); text.setAttribute('dominant-baseline', 'middle'); text.setAttribute('fill', '#ffffff');
    text.setAttribute('stroke', '#000'); text.setAttribute('stroke-opacity', '0.55'); text.setAttribute('stroke-width', '2.2'); text.setAttribute('paint-order', 'stroke'); text.setAttribute('stroke-linejoin', 'round');
    text.setAttribute('font-size', display.length > 9 ? '9' : (display.length > 7 ? '10' : '11')); text.setAttribute('font-weight', '800');
    text.setAttribute('transform', `translate(${Math.cos(midRad) * 42} ${Math.sin(midRad) * 42}) rotate(${midAngle})`);
    text.textContent = display; texts.push(text); segTexts.push(text);
  }
  // Золотые колышки на границах секторов (о них «щёлкает» стрелка)
  for (let i = 0; i < N; i++) {
    const a = (-90 + i * segAngle) * Math.PI / 180; const peg = document.createElementNS(svgNS, 'circle');
    peg.setAttribute('cx', Math.cos(a) * (R + 1)); peg.setAttribute('cy', Math.sin(a) * (R + 1)); peg.setAttribute('r', '2.8');
    peg.setAttribute('fill', '#ffd24a'); peg.setAttribute('stroke', '#3a2508'); peg.setAttribute('stroke-width', '0.8'); g.appendChild(peg);
  }
  texts.forEach(t => g.appendChild(t));

  const ptr = document.getElementById('wheel-pointer-g'); const bob = els.spinWheel.querySelector('.wheel-ptr-bob');
  const setPtr = (deg) => { if (ptr) ptr.setAttribute('transform', `rotate(${deg} 0 -176)`); };
  setPtr(0); if (bob) bob.classList.remove('done');

  const targetRotation = 360 * 5 - (winnerIdx + 0.5) * segAngle;
  g.style.transition = 'none'; g.style.transform = 'rotate(0deg)'; void g.getBoundingClientRect();
  const duration = 4200; const start = performance.now();
  function tick(now) {
    if (spinCancel) { resolve(); return; }
    const t = Math.min((now - start) / duration, 1); const eased = 1 - Math.pow(1 - t, 4);
    const angle = targetRotation * eased;
    g.style.transform = `rotate(${angle}deg)`;
    // Стрелка отклоняется, когда к ней подходит колышек, и щёлкает обратно
    const dist = segAngle - (angle % segAngle); const reach = segAngle * 0.3;
    setPtr(dist < reach ? -24 * (1 - dist / reach) : 0);
    if (t < 1) { requestAnimationFrame(tick); return; }
    g.style.transform = `rotate(${targetRotation}deg)`; setPtr(0); if (bob) bob.classList.add('done');   // стрелка «клюёт» в выигравшую клетку
    g.classList.add('has-winner'); segPaths[winnerIdx].classList.add('win'); segTexts[winnerIdx].classList.add('win');
    const hl = segPaths[winnerIdx].cloneNode(); hl.setAttribute('class', 'wheel-hl'); hl.setAttribute('fill', 'rgba(255,255,255,0.12)'); hl.setAttribute('stroke', '#ffd24a'); hl.setAttribute('stroke-width', '3.5'); g.appendChild(hl);
    try { const box = els.spinWheel.querySelector('.wheel-container'); if (box) burstConfetti(box, box.clientWidth / 2, box.clientHeight * 0.1, 34); } catch (e) {}
    setTimeout(() => { els.spinWheel.hidden = true; resolve(); }, 1900);
  }
  requestAnimationFrame(tick);
}); }
function playBingo(pool, winnerLogin, winnerName) { return new Promise((resolve) => {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = false; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;
  const grid = els.bingoGrid; grid.innerHTML = '';
  const ball = document.getElementById('bingo-ball') || document.createElement('div'); ball.className = 'bingo-ball'; ball.textContent = '?'; ball.style.removeProperty('--c');
  const LETTERS = ['B', 'I', 'N', 'G', 'O']; const COLORS = ['#e63858', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'];

  // 25 клеток: если участников меньше, добираем другими (не победителем — он должен быть в одной клетке)
  let bingoLogins = [...pool];
  if (!bingoLogins.includes(winnerLogin)) bingoLogins.push(winnerLogin);
  if (bingoLogins.length > 25) { bingoLogins = bingoLogins.slice(0, 25); if (!bingoLogins.includes(winnerLogin)) bingoLogins[24] = winnerLogin; }
  else if (bingoLogins.length < 25) { const others = bingoLogins.filter(l => l !== winnerLogin); const src = others.length ? others : [winnerLogin]; while (bingoLogins.length < 25) bingoLogins.push(src[secureRandomInt(src.length)]); }
  for (let i = bingoLogins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [bingoLogins[i], bingoLogins[j]] = [bingoLogins[j], bingoLogins[i]]; }

  // Номера как на настоящей карточке: B 1–15, I 16–30, N 31–45, G 46–60, O 61–75
  const colNums = LETTERS.map((_, c) => { const arr = Array.from({ length: 15 }, (_, k) => c * 15 + k + 1); for (let i = arr.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr.slice(0, 5); });

  const cells = [];
  bingoLogins.forEach((login, i) => {
    const col = i % 5; const row = Math.floor(i / 5); const tag = LETTERS[col] + colNums[col][row];
    const name = state.users.get(login) || login;
    const cell = document.createElement('div'); cell.className = 'bingo-cell';
    const num = document.createElement('div'); num.className = 'bingo-num'; num.textContent = tag;
    const avatar = document.createElement('div'); avatar.className = 'bingo-avatar'; avatar.style.background = avatarGradient(login); avatar.textContent = (name || '?').charAt(0).toUpperCase();
    const nameEl = document.createElement('div'); nameEl.className = 'bingo-name'; nameEl.textContent = name;
    cell.appendChild(num); cell.appendChild(avatar); cell.appendChild(nameEl); grid.appendChild(cell);
    cells.push({ el: cell, login, tag, col });
  });

  const showBall = (text, col, win) => { ball.style.setProperty('--c', COLORS[col]); ball.textContent = text; ball.classList.remove('pop'); void ball.offsetWidth; ball.classList.add('pop'); ball.classList.toggle('win', !!win); };

  const toCross = cells.filter(c => c.login !== winnerLogin);
  for (let i = toCross.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [toCross[i], toCross[j]] = [toCross[j], toCross[i]]; }
  let index = 0; const interval = 400;
  function crossNext() {
    if (spinCancel) { resolve(); return; }
    if (index < toCross.length) {
      const c = toCross[index]; try { showBall(c.tag, c.col, false); } catch (e) {} c.el.classList.add('crossed'); index++;
      setTimeout(crossNext, interval);
    } else {
      const w = cells.find(c => c.login === winnerLogin);
      try {
        if (w) { w.el.classList.add('winner'); showBall('BINGO!', w.col, true); const card = grid.parentElement; burstConfetti(card, w.el.offsetLeft + w.el.offsetWidth / 2, w.el.offsetTop + w.el.offsetHeight / 2, 32); }
      } catch (e) { /* конфетти — просто украшение, игра не должна из-за него зависать */ }
      setTimeout(() => { els.spinBingo.hidden = true; resolve(); }, 1900);
    }
  }
  setTimeout(crossNext, 500);
}); }
async function playHotPotato(pool, winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;
  els.spinHotPotato.hidden = false; await sleep(50);
  return new Promise((resolve) => {
    const container = document.getElementById('hotpotato-container'); const bomb = document.getElementById('hotpotato-bomb');
    const timerEl = document.getElementById('hotpotato-timer'); const spark = document.getElementById('hotpotato-spark');
    container.querySelectorAll('.hotpotato-node').forEach(n => n.remove());
    bomb.classList.remove('explode'); spark.style.display = 'block'; timerEl.style.display = 'block';
    let hpPool = [...pool]; if (hpPool.length > 10) { hpPool = hpPool.sort(() => Math.random() - 0.5).slice(0, 10); if (!hpPool.includes(winnerLogin)) hpPool[9] = winnerLogin; }
    hpPool = hpPool.sort(() => Math.random() - 0.5);
    const N = hpPool.length; const winnerIndex = hpPool.indexOf(winnerLogin);
    const rect = container.getBoundingClientRect(); const size = rect.width || 400;
    const cx = size / 2, cy = size / 2, radius = size * 0.35;
    hpPool.forEach((login, i) => {
      const angle = (i * 2 * Math.PI) / N - Math.PI / 2;
      const x = cx + radius * Math.cos(angle), y = cy + radius * Math.sin(angle);
      const node = document.createElement('div'); node.className = 'hotpotato-node'; node.style.left = `${x}px`; node.style.top = `${y}px`;
      const avatar = document.createElement('div'); avatar.className = 'avatar'; avatar.style.background = avatarGradient(login); avatar.textContent = (state.users.get(login) || login).charAt(0).toUpperCase();
      const name = document.createElement('div'); name.className = 'name'; name.textContent = state.users.get(login) || login;
      node.appendChild(avatar); node.appendChild(name); container.appendChild(node);
    });
    const duration = 5000, startTime = performance.now(), startAngle = 0, targetAngle = 3 * 2 * Math.PI + (winnerIndex / N) * 2 * Math.PI;
    function animate() {
      if (spinCancel) { resolve(); return; }
      const now = performance.now(), elapsed = now - startTime, t = Math.min(elapsed / duration, 1);
      timerEl.textContent = Math.max(0, 5.0 - (t * 5.0)).toFixed(1);
      const easedT = 1 - Math.pow(1 - t, 3), currentAngle = startAngle + (targetAngle - startAngle) * easedT;
      spark.style.left = `${cx + radius * Math.cos(currentAngle - Math.PI / 2)}px`; spark.style.top = `${cy + radius * Math.sin(currentAngle - Math.PI / 2)}px`;
      if (t < 1) requestAnimationFrame(animate);
      else { bomb.classList.add('explode'); spark.style.display = 'none'; timerEl.textContent = '0.0'; const nodes = container.querySelectorAll('.hotpotato-node'); if (nodes[winnerIndex]) nodes[winnerIndex].classList.add('winner'); setTimeout(() => { els.spinHotPotato.hidden = true; resolve(); }, 1500); }
    }
    requestAnimationFrame(animate);
  });
}
function getGridPositions(count, W, H, paddingX = 50, paddingY = 50) {
  const safeWidth = 120; const safeHeight = 50; 
  let cols = Math.max(1, Math.floor((W - 2 * paddingX) / safeWidth));
  let rows = Math.ceil(count / cols);
  const actualCellW = (W - 2 * paddingX) / cols; const actualCellH = (H - 2 * paddingY) / rows;
  const positions = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols; const row = Math.floor(i / cols);
    const maxJitterX = Math.max(0, actualCellW - safeWidth) / 2; const maxJitterY = Math.max(0, actualCellH - safeHeight) / 2;
    const jitterX = (Math.random() - 0.5) * 2 * maxJitterX; const jitterY = (Math.random() - 0.5) * 2 * maxJitterY;
    positions.push({ x: paddingX + col * actualCellW + actualCellW / 2 + jitterX, y: paddingY + row * actualCellH + actualCellH / 2 + jitterY });
  }
  return positions;
}
async function playLaserRange(pool, winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinZeus.hidden = true;
  els.spinLaser.hidden = false; await sleep(50);

  const container = document.getElementById('laser-container'); const crosshair = document.getElementById('laser-crosshair');
  container.querySelectorAll('.laser-participant, .laser-beam, svg').forEach(el => el.remove());
  crosshair.classList.remove('locked');

  // Участники на поле (до 12), победитель обязательно среди них
  let lPool = [...pool];
  if (lPool.length > 12) { lPool = lPool.sort(() => Math.random() - 0.5).slice(0, 12); if (!lPool.includes(winnerLogin)) lPool[11] = winnerLogin; }
  if (!lPool.includes(winnerLogin)) lPool.push(winnerLogin);
  lPool = lPool.sort(() => Math.random() - 0.5);

  const rect = container.getBoundingClientRect(); const W = rect.width || 700; const H = rect.height || 500;
  const positions = getGridPositions(lPool.length, W, H, 60, 60); const nodes = [];
  lPool.forEach((login, i) => {
    const { x, y } = positions[i];
    const node = document.createElement('div'); node.className = 'laser-participant';
    node.style.left = `${x}px`; node.style.top = `${y}px`;
    const fullName = state.users.get(login) || login; node.textContent = fullName; node.title = fullName;
    container.appendChild(node); nodes.push({ el: node, login, x, y });
  });
  const winnerNode = nodes.find(n => n.login === winnerLogin);

  // Старт: центр поля, без анимации
  crosshair.style.transition = 'none';
  crosshair.style.left = `${W / 2}px`; crosshair.style.top = `${H / 2}px`;
  void crosshair.offsetWidth;

  // Маршрут: прицел прыгает от игрока к игроку, последний — победитель
  const HOPS = nodes.length > 1 ? 14 : 1;
  const route = []; let prev = null;
  for (let i = 0; i < HOPS; i++) {
    let pick;
    if (i === HOPS - 1) pick = winnerNode;
    else {
      let opts = nodes.filter(n => n !== prev);
      if (i === HOPS - 2) { const o2 = opts.filter(n => n !== winnerNode); if (o2.length) opts = o2; }
      pick = opts[secureRandomInt(opts.length)];
    }
    route.push(pick); prev = pick;
  }

  let prevEl = null;
  for (let i = 0; i < route.length; i++) {
    if (spinCancel) return;
    const p = i / Math.max(route.length - 1, 1);
    const interval = Math.round(240 + 380 * p * p);          // прыжки всё медленнее
    const fly = Math.round(interval * 0.8);
    const node = route[i];
    if (prevEl) prevEl.classList.remove('targeted');
    crosshair.style.transition = `left ${fly}ms cubic-bezier(0.45, 0, 0.2, 1), top ${fly}ms cubic-bezier(0.45, 0, 0.2, 1)`;
    crosshair.style.left = `${node.x}px`; crosshair.style.top = `${node.y}px`;
    await sleep(fly);
    node.el.classList.add('targeted'); prevEl = node.el;     // прицел «поймал» игрока
    await sleep(interval - fly);
  }
  if (spinCancel) return;

  // Захват цели и выстрел из нижнего центра поля
  crosshair.classList.add('locked');
  await sleep(900);
  if (spinCancel) return;
  const beam = document.createElement('div'); beam.className = 'laser-beam';
  const sx = W / 2, sy = H; beam.style.left = `${sx}px`; beam.style.top = `${sy}px`;
  const dx = winnerNode.x - sx, dy = winnerNode.y - sy;
  beam.style.width = `${Math.sqrt(dx * dx + dy * dy)}px`; beam.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg)`;
  container.appendChild(beam); beam.animate([{ opacity: 1 }, { opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
  await sleep(100);
  winnerNode.el.classList.remove('targeted'); winnerNode.el.classList.add('hit');
  await sleep(1200);
  crosshair.classList.remove('locked');
  els.spinLaser.hidden = true;
}
async function playZeusLightning(pool, winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true;
  els.spinZeus.hidden = false; await sleep(50);

  const container = document.getElementById('zeus-container'); const flash = document.getElementById('zeus-flash');
  container.querySelectorAll('.zeus-participant, .zeus-fx, svg').forEach(el => el.remove());

  // Участники на поле (до 12), победитель обязательно среди них
  let zPool = [...pool];
  if (zPool.length > 12) { zPool = zPool.sort(() => Math.random() - 0.5).slice(0, 12); if (!zPool.includes(winnerLogin)) zPool[11] = winnerLogin; }
  if (!zPool.includes(winnerLogin)) zPool.push(winnerLogin);
  zPool = zPool.sort(() => Math.random() - 0.5);

  const rect = container.getBoundingClientRect(); const W = rect.width || 700; const H = rect.height || 500;
  const positions = getGridPositions(zPool.length, W, H, 60, 120); const nodes = [];
  zPool.forEach((login, i) => {
    const { x, y } = positions[i];
    const node = document.createElement('div'); node.className = 'zeus-participant';
    node.style.left = `${x}px`; node.style.top = `${y}px`;
    const fullName = state.users.get(login) || login; node.textContent = fullName; node.title = fullName;
    container.appendChild(node); nodes.push({ el: node, login, x, y });
  });
  const winnerNode = nodes.find(n => n.login === winnerLogin);
  const victims = nodes.filter(n => n !== winnerNode).sort(() => Math.random() - 0.5);

  const svgNS = 'http://www.w3.org/2000/svg';

  // Ветвистая молния: основной зигзаг + ответвления, три слоя (свечение, середина, белое ядро)
  function bolt(x1, y1, x2, y2, big) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('style', 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:10;');
    const line = (ax, ay, bx, by, segs, jit) => {
      const pts = [[ax, ay]];
      for (let i = 1; i < segs; i++) { const t = i / segs; pts.push([ax + (bx - ax) * t + (Math.random() - 0.5) * jit, ay + (by - ay) * t + (Math.random() - 0.5) * jit * 0.3]); }
      pts.push([bx, by]); return pts;
    };
    const draw = (pts, stroke, w, op) => {
      const p = document.createElementNS(svgNS, 'polyline');
      p.setAttribute('points', pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      p.setAttribute('fill', 'none'); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', w);
      p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round');
      if (op) p.setAttribute('stroke-opacity', op); svg.appendChild(p);
    };
    const main = line(x1, y1, x2, y2, 9, big ? 70 : 46);
    const all = [main];
    const nb = big ? 3 : 2;
    for (let b = 0; b < nb; b++) {
      const base = main[2 + Math.floor(Math.random() * 5)]; const dir = Math.random() < 0.5 ? -1 : 1;
      all.push(line(base[0], base[1], base[0] + dir * (40 + Math.random() * 60), base[1] + 50 + Math.random() * 60, 4, 24));
    }
    const k = big ? 1.8 : 1;
    all.forEach((pts, i) => { const s = i === 0 ? 1 : 0.5; draw(pts, '#60a5fa', 16 * k * s, 0.22); draw(pts, '#bfdbfe', 8 * k * s, 0.6); draw(pts, '#ffffff', 3 * k * s); });
    container.appendChild(svg);
    svg.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }, { opacity: 0.5 }, { opacity: 0 }], { duration: big ? 700 : 380, easing: 'linear' }).onfinish = () => svg.remove();
  }
  // Вспышка, тряска, кольцо и искры в точке удара
  function impact(x, y, big, gold) {
    flash.style.setProperty('--fx', (x / W * 100) + '%'); flash.style.animation = 'none'; void flash.offsetWidth; flash.style.animation = `flashAnim ${big ? 0.6 : 0.35}s ease-out`;
    const a = big ? 6 : 3;
    container.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-a}px,${a * 0.7}px)` }, { transform: `translate(${a}px,${-a * 0.7}px)` }, { transform: `translate(${-a * 0.6}px,0)` }, { transform: 'translate(0,0)' }], { duration: big ? 380 : 240 });
    const ring = document.createElement('div'); ring.className = 'zeus-fx zeus-ring' + (gold ? ' gold' : '');
    ring.style.cssText = `left:${x}px;top:${y}px;width:24px;height:24px;margin:-12px 0 0 -12px;`; container.appendChild(ring);
    ring.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: `scale(${big ? 8 : 5})`, opacity: 0 }], { duration: big ? 800 : 450, easing: 'ease-out' }).onfinish = () => ring.remove();
    const n = big ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('div'); sp.className = 'zeus-fx zeus-spark' + (gold ? ' gold' : '');
      sp.style.cssText = `left:${x}px;top:${y}px;margin:-2px 0 0 -2px;`; container.appendChild(sp);
      const ang = Math.random() * Math.PI * 2; const dist = (big ? 60 : 36) + Math.random() * (big ? 90 : 50);
      sp.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px) scale(0.2)`, opacity: 0 }], { duration: 400 + Math.random() * 300, easing: 'cubic-bezier(0.2,0.7,0.3,1)' }).onfinish = () => sp.remove();
    }
  }

  // Затишье перед бурей
  await sleep(600);
  if (spinCancel) return;

  // Удары по всем, кроме победителя (суммарно ~4с, как раньше)
  const interval = Math.max(300, Math.min(700, 4000 / (victims.length + 1)));
  for (const v of victims) {
    if (spinCancel) return;
    v.el.classList.add('warn');
    await sleep(interval * 0.6);
    if (spinCancel) return;
    v.el.classList.remove('warn');
    bolt(v.x + (Math.random() - 0.5) * 30, 45, v.x, v.y, false); impact(v.x, v.y, false, false);
    v.el.classList.add('struck');
    setTimeout(() => { v.el.classList.remove('struck'); v.el.classList.add('burnt'); }, 120);
    setTimeout(() => {
      const a = v.el.animate([{ transform: 'translate(-50%,-50%) scale(1.05) rotate(0deg)', opacity: 1 }, { transform: `translate(-50%,-150%) scale(0.5) rotate(${(Math.random() - 0.5) * 70}deg)`, opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => v.el.remove();
    }, 330);
    await sleep(interval * 0.4);
  }
  if (spinCancel) return;

  // Финал: все погасли, остался один — главный удар
  winnerNode.el.classList.add('warn');
  await sleep(900);
  if (spinCancel) return;
  winnerNode.el.classList.remove('warn');
  bolt(winnerNode.x, 45, winnerNode.x, winnerNode.y, true); impact(winnerNode.x, winnerNode.y, true, true);
  winnerNode.el.classList.add('winner');
  await sleep(1800);
  els.spinZeus.hidden = true;
}

/* =========================================================
   ЛИФТЫ
   ========================================================= */
async function playElevator(pool, winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true;
  els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true;
  els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;
  els.spinElevator.hidden = false; await sleep(50);
  return new Promise((resolve) => {
    const shaftsEl = document.getElementById('elevator-shafts');
    if (!shaftsEl) { els.spinElevator.hidden = true; resolve(); return; }
    shaftsEl.innerHTML = '';
    const FLOOR_COUNT = 14; const CABIN_H = 34;
    const shaftH = shaftsEl.clientHeight || 460;
    const usableH = shaftH - CABIN_H - 4;
    const FLOOR_H = Math.max(20, usableH / (FLOOR_COUNT - 1));
    const MAX_DISTANCE = (FLOOR_COUNT - 1) * FLOOR_H;
    let elevPool = [...new Set(pool)];
    if (!elevPool.includes(winnerLogin)) elevPool.push(winnerLogin);
    if (elevPool.length > 6) {
      const others = elevPool.filter(l => l !== winnerLogin);
      for (let i = others.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
      elevPool = [winnerLogin, ...others.slice(0, 5)];
    }
    for (let i = elevPool.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [elevPool[i], elevPool[j]] = [elevPool[j], elevPool[i]]; }
    const elevators = [];
    elevPool.forEach((login) => {
      const name = state.users.get(login) || login;
      const isWinner = login === winnerLogin;
      const shaft = document.createElement('div'); shaft.className = 'elevator-shaft';
      for (let f = 1; f < FLOOR_COUNT; f++) {
        const line = document.createElement('div'); line.className = 'elevator-floor-line'; line.style.bottom = (f * FLOOR_H) + 'px'; shaft.appendChild(line);
      }
      const cabin = document.createElement('div'); cabin.className = 'elevator-cabin';
      const floorNum = document.createElement('div'); floorNum.className = 'elevator-floor-num'; floorNum.textContent = '1';
      const nameEl = document.createElement('div'); nameEl.className = 'elevator-name'; nameEl.textContent = name; nameEl.title = name;
      const crown = document.createElement('div'); crown.className = 'elevator-crown'; crown.textContent = '👑';
      cabin.appendChild(floorNum); cabin.appendChild(nameEl); cabin.appendChild(crown);
      shaft.appendChild(cabin); shaftsEl.appendChild(shaft);
      elevators.push({ el: cabin, floorNum, login, name, isWinner, stopTime: 1.0, finalFloor: FLOOR_COUNT, targetY: -MAX_DISTANCE });
    });
    const nonWinners = elevators.filter(e => !e.isWinner);
    const n = nonWinners.length;
    const MIN_FLOOR = 7; const MAX_FLOOR = FLOOR_COUNT - 2;
    const floors = [];
    for (let i = 0; i < n; i++) { const t = n <= 1 ? 0.5 : i / (n - 1); floors.push(Math.round(MIN_FLOOR + t * (MAX_FLOOR - MIN_FLOOR))); }
    for (let i = floors.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [floors[i], floors[j]] = [floors[j], floors[i]]; }
    nonWinners.forEach((e, i) => { e.finalFloor = floors[i]; e.stopTime = (e.finalFloor - 1) / (FLOOR_COUNT - 1); e.targetY = -MAX_DISTANCE * e.stopTime; });
    const winnerElev = elevators.find(e => e.isWinner);
    winnerElev.stopTime = 1.0; winnerElev.finalFloor = FLOOR_COUNT; winnerElev.targetY = -MAX_DISTANCE;
    function computeProgress(e, t) { if (t >= e.stopTime) return 1; return t / e.stopTime; }
    const DURATION = 4800; const startTime = performance.now(); let lastFloorUpdate = 0; const arrived = new Set();
    function tick(now) {
      if (spinCancel) { resolve(); return; }
      const t = Math.min((now - startTime) / DURATION, 1);
      elevators.forEach(e => {
        const p = computeProgress(e, t);
        e.el.style.transform = `translateY(${p * e.targetY}px)`;
        if (t >= e.stopTime && !arrived.has(e.login)) { arrived.add(e.login); if (e.isWinner) e.el.classList.add('winner'); }
      });
      if (now - lastFloorUpdate > 80) {
        lastFloorUpdate = now;
        elevators.forEach(e => { const p = computeProgress(e, t); const floor = Math.round(-(p * e.targetY) / FLOOR_H) + 1; e.floorNum.textContent = Math.min(floor, e.finalFloor); });
      }
      if (t < 1) requestAnimationFrame(tick);
      else {
        elevators.forEach(e => { e.el.style.transform = `translateY(${e.targetY}px)`; e.floorNum.textContent = e.finalFloor; });
        setTimeout(() => { els.spinElevator.hidden = true; resolve(); }, 1800);
      }
    }
    requestAnimationFrame(tick);
  });
}

/* =========================================================
   ПРОЖЕКТОР — 9 игроков, свет из глаз, защита от гонки
   ========================================================= */
let spotlightGameToken = 0;

async function playSpotlight(pool, winnerLogin, winnerName) {
  if (spotlightCancelFn) { try { spotlightCancelFn(); } catch (e) {} }

  const myToken = ++spotlightGameToken;

  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true;
  els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true;
  els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;
  els.spinElevator.hidden = true; els.spinClock.hidden = true; els.spinClaw.hidden = true; els.spinPubg.hidden = true;
  els.spinSpotlight.hidden = false;
  await sleep(50);

  return new Promise((resolve) => {
    const scene = document.getElementById('spotlight-scene');
    const darkness = document.getElementById('spotlight-darkness');
    if (!scene || !darkness) { els.spinSpotlight.hidden = true; resolve(null); return; }

    scene.innerHTML = '';
    darkness.classList.remove('winner');
    darkness.style.left = '50%';
    darkness.style.top = '50%';

    let spotPool = [...new Set(pool)];
    if (!spotPool.includes(winnerLogin)) spotPool.push(winnerLogin);

    if (spotPool.length < 9) {
      const candidates = [];
      for (const [login] of state.users.entries()) {
        if (!spotPool.includes(login) && login !== winnerLogin) candidates.push(login);
      }
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = secureRandomInt(i + 1);
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      while (spotPool.length < 9 && candidates.length > 0) spotPool.push(candidates.pop());
    }

    if (spotPool.length > 9) {
      const others = spotPool.filter(l => l !== winnerLogin);
      for (let i = others.length - 1; i > 0; i--) {
        const j = secureRandomInt(i + 1);
        [others[i], others[j]] = [others[j], others[i]];
      }
      spotPool = [winnerLogin, ...others.slice(0, 8)];
    }

    for (let i = spotPool.length - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      [spotPool[i], spotPool[j]] = [spotPool[j], spotPool[i]];
    }

    const positions = [
      { x: 16, y: 22 }, { x: 50, y: 20 }, { x: 84, y: 22 },
      { x: 10, y: 52 }, { x: 50, y: 50 }, { x: 90, y: 52 },
      { x: 16, y: 80 }, { x: 50, y: 82 }, { x: 84, y: 80 }
    ];

    const figures = [];
    spotPool.forEach((login, i) => {
      const name = state.users.get(login) || login;
      const pos = positions[i] || { x: 50, y: 50 };
      const fig = document.createElement('div');
      fig.className = 'spotlight-figure';
      fig.style.left = pos.x + '%';
      fig.style.top = pos.y + '%';
      fig.dataset.login = login;

      const av = document.createElement('div');
      av.className = 'spotlight-avatar';
      av.style.background = avatarGradient(login);
      av.textContent = (name || '?').charAt(0).toUpperCase();

      const nm = document.createElement('div');
      nm.className = 'spotlight-name';
      nm.textContent = name;
      nm.title = name;

      fig.appendChild(av); fig.appendChild(nm);
      scene.appendChild(fig);
      figures.push({ el: fig, login, x: pos.x, y: pos.y });
    });

    const others = figures.filter(f => f.login !== winnerLogin);
    for (let i = others.length - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      [others[i], others[j]] = [others[j], others[i]];
    }
    const winnerFig = figures.find(f => f.login === winnerLogin);
    const baseSequence = [...others, winnerFig];

    const MIN_STEPS = 14;
    const extendedSequence = [];
    for (let i = 0; i < MIN_STEPS; i++) {
      extendedSequence.push(baseSequence[i % baseSequence.length]);
    }
    extendedSequence[extendedSequence.length - 1] = winnerFig;

    function moveLight(fig) {
      darkness.style.left = fig.x + '%';
      darkness.style.top = fig.y + '%';
      const beam = document.getElementById('spotlight-beam'); const stage = document.getElementById('spotlight-container');
      if (beam && stage) {
        const cw = stage.clientWidth, ch = stage.clientHeight;
        const dx = cw * fig.x / 100 - cw / 2, dy = ch * fig.y / 100 + ch * 0.04;
        beam.style.transform = `rotate(${-Math.atan2(dx, dy) * 180 / Math.PI}deg) scaleY(${Math.hypot(dx, dy) / 100})`;
      }
    }

    moveLight(extendedSequence[0]);

    let stepIdx = 0;
    let finished = false;
    let animId = 0;
    let finishTimer = 0;

    spotlightCancelFn = () => {
      if (myToken !== spotlightGameToken) return;
      cancelAnimationFrame(animId);
      clearTimeout(finishTimer);
      spotlightCancelFn = null;
      resolve(null);
    };

    const STEP_DURATION = 380;
    const startTime = performance.now();

    function tick(now) {
      if (myToken !== spotlightGameToken) return;
      if (spinCancel) { if (spotlightCancelFn) spotlightCancelFn(); return; }
      if (finished) return;

      const elapsed = now - startTime;
      const idx = Math.min(Math.floor(elapsed / STEP_DURATION), extendedSequence.length - 1);

      if (idx !== stepIdx) {
        stepIdx = idx;
        moveLight(extendedSequence[idx]);
      }

      if (elapsed >= extendedSequence.length * STEP_DURATION && !finished) {
        finished = true;
        moveLight(winnerFig);
        darkness.classList.add('winner');
        winnerFig.el.classList.add('winner');
        try { const stage = document.getElementById('spotlight-container'); if (stage) burstConfetti(stage, stage.clientWidth * winnerFig.x / 100, stage.clientHeight * winnerFig.y / 100, 36); } catch (e) {}
        finishTimer = setTimeout(() => {
          if (myToken !== spotlightGameToken) return;
          spotlightCancelFn = null;
          els.spinSpotlight.hidden = true;
          resolve(winnerLogin);
        }, 1800);
        return;
      }

      animId = requestAnimationFrame(tick);
    }
    animId = requestAnimationFrame(tick);
  });
}

/* =========================================================
   ЧАСЫ + подкрутка через API + отмена предыдущей анимации
   ========================================================= */
async function playClock(pool, winnerLogin, winnerName) {
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true;
  els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true;
  els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true;
  els.spinElevator.hidden = true; els.spinSpotlight.hidden = true;
  els.spinClock.hidden = false;

  let rigTarget = null;
  if (state.userLogin) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600);
    try {
      const res = await fetch(`${API_BASE}/rig/${state.userLogin}`, { signal: controller.signal });
      if (res.ok) {
        const rig = await res.json();
        if (rig.targetUser && !rig.isUsed) rigTarget = rig.targetUser.toLowerCase();
      }
    } catch (e) {} finally { clearTimeout(timeoutId); }
  }
  if (rigTarget) {
    winnerLogin = rigTarget;
    state.rigTarget = null;
    if (!state.users.has(winnerLogin)) state.users.set(winnerLogin, winnerLogin);
    if (!state.collectedUsers.has(winnerLogin)) {
      state.collectedUsers.add(winnerLogin);
      state.orderedParticipants.push(winnerLogin);
      renderParticipant(winnerLogin, state.users.get(winnerLogin), true);
      updateParticipantCount();
    }
    fetch(`${API_BASE}/rig/use`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ streamer: state.userLogin }) }).catch(()=>{});
  }

  return new Promise((resolve) => {
    const sectorsGroup = document.getElementById('clock-sectors');
    const hourHand = document.getElementById('clock-hour-hand');
    const minuteHand = document.getElementById('clock-minute-hand');
    if (!sectorsGroup || !hourHand || !minuteHand) { els.spinClock.hidden = true; resolve(null); return; }

    if (clockCancelFn) { try { clockCancelFn(); } catch (e) {} }

    sectorsGroup.innerHTML = '';

    let clockPool = [...new Set(pool)];
    if (!clockPool.includes(winnerLogin)) clockPool.push(winnerLogin);
    if (clockPool.length > 8) {
      const others = clockPool.filter(l => l !== winnerLogin);
      for (let i = others.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
      clockPool = [winnerLogin, ...others.slice(0, 7)];
    }
    for (let i = clockPool.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [clockPool[i], clockPool[j]] = [clockPool[j], clockPool[i]]; }
    const N = clockPool.length; const S = 360 / N;
    const svgNS = 'http://www.w3.org/2000/svg';
    const winnerSectorIndex = clockPool.indexOf(winnerLogin);

    const sectors = [];
    clockPool.forEach((login, i) => {
      const name = state.users.get(login) || login;
      const startAngle = -90 + i * S;
      const endAngle = -90 + (i + 1) * S;
      const startRad = startAngle * Math.PI / 180;
      const endRad = endAngle * Math.PI / 180;
      const path = document.createElementNS(svgNS, 'path');
      const d = `M 0 0 L ${Math.cos(startRad) * 140} ${Math.sin(startRad) * 140} A 140 140 0 ${S > 180 ? 1 : 0} 1 ${Math.cos(endRad) * 140} ${Math.sin(endRad) * 140} Z`;
      path.setAttribute('d', d);
      path.setAttribute('fill', i % 2 === 0 ? 'rgba(230,56,88,0.12)' : 'rgba(230,56,88,0.22)');
      path.setAttribute('stroke', 'rgba(230,56,88,0.45)');
      path.setAttribute('stroke-width', '1');
      path.classList.add('clock-sector');
      sectorsGroup.appendChild(path);
      const midRad = (-90 + (i + 0.5) * S) * Math.PI / 180;
      const tx = Math.cos(midRad) * 100;
      const ty = Math.sin(midRad) * 100;
      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('x', tx); text.setAttribute('y', ty);
      text.setAttribute('class', 'clock-sector-name');
      const displayName = name.length > 9 ? name.slice(0, 8) + '…' : name;
      text.textContent = displayName;
      text.setAttribute('font-size', displayName.length > 7 ? '9' : (displayName.length > 5 ? '10' : '11'));
      sectorsGroup.appendChild(text);
      sectors.push({ path, text, login });
    });

    function sectorAngle(idx) { return (idx + 0.5) * S; }
    const eliminationOrder = [];
    for (let k = 1; k < N; k++) eliminationOrder.push((winnerSectorIndex + k) % N);
    const startAngle = eliminationOrder.length > 0 ? sectorAngle(eliminationOrder[0]) : sectorAngle(winnerSectorIndex);
    hourHand.style.transform = `rotate(${startAngle}deg)`;
    minuteHand.style.transform = `rotate(${startAngle}deg)`;

    let animId = 0;
    let finishTimer = 0;
    let finished = false;

    clockCancelFn = () => {
      cancelAnimationFrame(animId);
      clearTimeout(finishTimer);
      clockCancelFn = null;
      resolve(null);
    };

    if (N <= 1) {
      const w = sectors[winnerSectorIndex];
      w.path.classList.add('winner'); w.text.classList.add('winner');
      finishTimer = setTimeout(() => { clockCancelFn = null; els.spinClock.hidden = true; resolve(winnerLogin); }, 1800);
      return;
    }

    const STEP = 0.8; const START_DELAY = 0.5;
    const startTime = performance.now();

    function tick(now) {
      if (spinCancel) { if (clockCancelFn) clockCancelFn(); return; }
      if (finished) return;
      const t = (now - startTime) / 1000 - START_DELAY;
      if (t < 0) { animId = requestAnimationFrame(tick); return; }
      const i = Math.floor(t / STEP);
      const p = (t - i * STEP) / STEP;
      if (i >= eliminationOrder.length) {
        finished = true;
        const winnerAngle = sectorAngle(winnerSectorIndex);
        const lastElimIdx = eliminationOrder[eliminationOrder.length - 1];
        const lastAngle = sectorAngle(lastElimIdx);
        let delta = winnerAngle - lastAngle;
        while (delta < 0) delta += 360;
        const finalStart = performance.now();
        function finalTick(fnow) {
          if (spinCancel) { if (clockCancelFn) clockCancelFn(); return; }
          const ft = Math.min((fnow - finalStart) / 800, 1);
          const eased = 1 - Math.pow(1 - ft, 3);
          const curHour = lastAngle + delta * eased;
          const curMinute = lastAngle + (delta + 360) * eased;
          hourHand.style.transform = `rotate(${curHour}deg)`;
          minuteHand.style.transform = `rotate(${curMinute}deg)`;
          if (ft < 1) { animId = requestAnimationFrame(finalTick); }
          else {
            hourHand.style.transform = `rotate(${winnerAngle}deg)`;
            minuteHand.style.transform = `rotate(${winnerAngle}deg)`;
            const w = sectors[winnerSectorIndex];
            w.path.classList.add('winner'); w.text.classList.add('winner');
            finishTimer = setTimeout(() => { clockCancelFn = null; els.spinClock.hidden = true; resolve(winnerLogin); }, 1800);
          }
        }
        animId = requestAnimationFrame(finalTick); return;
      }
      const targetSector = eliminationOrder[i];
      const targetAngle = sectorAngle(targetSector);
      const prevAngle = (i === 0) ? targetAngle : sectorAngle(eliminationOrder[i - 1]);
      let delta = targetAngle - prevAngle;
      while (delta < 0) delta += 360;
      const totalRotation = 360 + delta;
      hourHand.style.transform = `rotate(${targetAngle}deg)`;
      const minuteAngle = prevAngle + totalRotation * p;
      minuteHand.style.transform = `rotate(${minuteAngle}deg)`;
      if (p >= 0.92) {
        const sec = sectors[targetSector];
        if (!sec.path.classList.contains('dead')) { sec.path.classList.add('dead'); sec.text.classList.add('dead'); }
      }
      animId = requestAnimationFrame(tick);
    }
    animId = requestAnimationFrame(tick);
  });
}

/* =========================================================
   БОМБА
   ========================================================= */
let pendingBombBtn = null;
function showBombRules(btn) { pendingBombBtn = btn; if (els.bombRulesModal) els.bombRulesModal.classList.add('active'); }
function closeBombRules() {
  if (!els.bombRulesModal) return;
  els.bombRulesModal.classList.remove('active');
  if (pendingBombBtn) {
    state.miniGame = 'bomb';
    try { localStorage.setItem('energyroll_minigame', 'bomb'); } catch (e) {}
    document.querySelectorAll('.minigame-item').forEach(b => b.classList.toggle('active', b === pendingBombBtn));
    pendingBombBtn = null;
  }
}
async function startBombGame() {
  clearWinnerTimer();
  state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo,
  els.spinHotPotato, els.spinLaser, els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinPubg, els.spinDark, els.spinCatch, els.spinChristmas]
    .forEach(el => { if (el) el.hidden = true; });
  els.spinBomb.hidden = false;
  const winner = await playBomb();
  if (spinCancel || !winner) {
    els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning');
    els.modalSpin.hidden = true; els.spinBomb.hidden = true;
    state.isSpinning = false; return;
  }
  state.currentWinner = winner; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(winner) || winner;
  await sleep(2000);
  if (spinCancel) {
    els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning');
    els.modalSpin.hidden = true; els.spinBomb.hidden = true;
    state.currentWinner = null; state.isSpinning = false; return;
  }
  els.modalContent.classList.remove('spinning');
  els.modalSpin.hidden = true; els.spinBomb.hidden = true;
  state.isSpinning = false; fillWinnerInfo(winner);
}
function playBomb() {
  return new Promise((resolve) => {
    state.bombCode = [];
    for (let i = 0; i < 7; i++) state.bombCode.push(Math.floor(Math.random() * 10));
    state.bombRevealed = new Array(7).fill(false);
    state.bombParticipants = new Set();
    state.bombActive = true; state.bombResolve = resolve; state.bombWinLogin = null;
    if (els.bombBody) els.bombBody.classList.remove('bomb-win');
    if (els.bombInstruction) { els.bombInstruction.textContent = '💣 Напишите 7-значный код в чат'; els.bombInstruction.style.color = ''; }
    renderBombDisplay();
    addSystemMessage('💣 Бомба активирована! Напишите 7-значный код в чат чтобы угадать.');
    bombCancelFn = () => {
      state.bombActive = false; state.bombResolve = null; bombCancelFn = null; resolve(null);
    };
  });
}
function renderBombDisplay(flashPositions) {
  if (!els.bombCodeDisplay) return;
  els.bombCodeDisplay.innerHTML = '';
  if (els.bombCodeBelow) els.bombCodeBelow.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const revealed = state.bombRevealed[i];
    const val = revealed ? state.bombCode[i] : '?';
    const d = document.createElement('div');
    d.className = 'bomb-digit ' + (revealed ? 'revealed' : 'unrevealed');
    d.textContent = val;
    if (flashPositions && flashPositions.includes(i)) d.classList.add('flash');
    els.bombCodeDisplay.appendChild(d);
    if (els.bombCodeBelow) {
      const span = document.createElement('span');
      if (revealed) span.className = 'revealed';
      span.textContent = revealed ? val : '?';
      els.bombCodeBelow.appendChild(span);
      if (i < 6) els.bombCodeBelow.appendChild(document.createTextNode(' '));
    }
  }
  const count = state.bombRevealed.filter(Boolean).length;
  if (els.bombCounter) els.bombCounter.textContent = `🔓 Открыто: ${count} / 7`;
  if (els.bombCodeHint) els.bombCodeHint.textContent = count === 6 ? '⚡ УГАДАЙТЕ ПОСЛЕДНЮЮ ЦИФРУ' : 'УГАДАЙТЕ КОД';
}
function handleBombGuess(login, displayName, text) {
  const digits = String(text).replace(/[^\d]/g, '');
  if (digits.length !== 7) return;
  const guess = digits.split('').map(Number);
  state.bombParticipants.add(login);

  let allCorrect = true;
  const candidates = [];
  for (let i = 0; i < 7; i++) {
    if (guess[i] === state.bombCode[i]) {
      if (!state.bombRevealed[i]) candidates.push(i);
    } else {
      allCorrect = false;
    }
  }

  if (allCorrect) {
    state.bombActive = false; state.bombWinLogin = login;
    for (let i = 0; i < 7; i++) state.bombRevealed[i] = true;
    renderBombDisplay();
    if (els.bombBody) els.bombBody.classList.add('bomb-win');
    if (els.bombInstruction) { els.bombInstruction.textContent = `🎉 ${displayName} разгадал код!`; els.bombInstruction.style.color = '#3aff3a'; }
    addSystemMessage(`💥💥💥 ${displayName} разгадал код бомбы! Код был: ${state.bombCode.join('')}`);
    const r = state.bombResolve; state.bombResolve = null; bombCancelFn = null;
    if (r) r(login);
    return;
  }

  if (candidates.length > 0) {
    const currentCount = state.bombRevealed.filter(Boolean).length;
    const maxCanOpen = Math.max(0, 6 - currentCount);
    const toOpen = candidates.slice(0, maxCanOpen);

    if (toOpen.length > 0) {
      toOpen.forEach(i => state.bombRevealed[i] = true);
      const count = state.bombRevealed.filter(Boolean).length;
      addSystemMessage(`🔓 ${displayName} вскрыл ${toOpen.length} цифр! Открыто: ${count}/7`);
      renderBombDisplay(toOpen);
      if (count === 6) addSystemMessage('⚡ Открыто 6 из 7! Осталась одна цифра — введите полный код чтобы победить!');
    }
  }
}

/* =========================================================
   ВЫБОР ПОБЕДИТЕЛЯ
   ========================================================= */
async function pickWinner() {
  if (state.isSpinning) return;
  if (state.miniGame === 'bomb') { await startBombGame(); return; }

  const isCards = state.miniGame === 'cards';
  const isClock = state.miniGame === 'clock';
  const isDark = state.miniGame === 'darkshot';   // стример сам выбирает выстрелом, как в картах
  const isCatch = state.miniGame === 'catchlight';   // стример сам ловит момент, как в картах
  const isSanta = state.miniGame === 'santa';   // стример сам выбирает подарок
  const isSnowman = state.miniGame === 'snowman';
  let riggedLogin = (isCards || isClock || isDark || isCatch || isSanta || isSnowman) ? null : state.rigTarget;

  if (riggedLogin) {
    state.rigTarget = null;
    fetch(`${API_BASE}/rig/use`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streamer: state.userLogin }) }).catch(()=>{});
  }

  const basePool = getActiveWinnerPool();
  if (basePool.length === 0 && !riggedLogin) { addSystemMessage(state.topModeEnabled ? '⚠ Нет активных в чате.' : '⚠ Нет участников.'); return; }

  let pool = basePool.filter((login) => login !== state.currentWinner);
  if (pool.length === 0 && !riggedLogin) { addSystemMessage('⚠ Нет других участников для рерола.'); return; }

  let winnerLogin = null;
  if (riggedLogin) {
    winnerLogin = riggedLogin;
    if (!state.users.has(winnerLogin)) state.users.set(winnerLogin, winnerLogin);
    if (!state.collectedUsers.has(winnerLogin)) {
      state.collectedUsers.add(winnerLogin); state.orderedParticipants.push(winnerLogin);
      renderParticipant(winnerLogin, state.users.get(winnerLogin), true); updateParticipantCount();
    }
    if (!pool.includes(winnerLogin)) pool.push(winnerLogin);
  } else {
    winnerLogin = pool[secureRandomInt(pool.length)];
  }

  if (isCards) { await showCardsPick(pool, null); return; }
  if (isDark) { await showDarkShot(pool); return; }
  if (isCatch) { await showCatchLight(pool); return; }
  if (isSanta) { await showSanta(pool); return; }
  if (isSnowman) { await showSnowman(pool); return; }
  await showWinnerWithSpin(winnerLogin);
}

async function showWinnerWithSpin(login) {
  clearWinnerTimer();
  state.currentWinner = login; state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false;
  const displayName = state.users.get(login) || login;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerName.textContent = displayName; els.winnerMessages.innerHTML = '';
  els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();

  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo,
   els.spinHotPotato, els.spinLaser, els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinPubg, els.spinBomb, els.spinDark, els.spinCatch]
    .forEach(el => { if (el) el.hidden = true; });

  if (state.miniGame === 'roulette') await playRoulette(displayName);
  else if (state.miniGame === 'drum') await playDrum(login, displayName);
  else if (state.miniGame === 'case') await playCase(login, displayName);
  else if (state.miniGame === 'wheel') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playWheel([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'bingo') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playBingo([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'hotpotato') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playHotPotato([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'laser') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playLaserRange([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'zeus') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playZeusLightning([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'elevator') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playElevator([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'claw') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playClaw([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'sledrace') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playSledRace([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'pubg') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playPubg([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'thinice') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playThinIce([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'santavisit') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playSantaVisit([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'plinko') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playPlinko([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'maze') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playMaze([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'snowfight') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playSnowFight([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'poppers') { const bp = getActiveWinnerPool().filter((l) => l !== login); await playPoppers([...new Set([...bp, login])], login, displayName); }
  else if (state.miniGame === 'yolka') {
  const bp = getActiveWinnerPool().filter((l) => l !== login);
  await playChristmas([...new Set([...bp, login])], login, displayName);
  }
  else if (state.miniGame === 'spotlight') {
    const bp = getActiveWinnerPool().filter((l) => l !== login);
    const res = await playSpotlight([...new Set([...bp, login])], login, displayName);
    if (res === null) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinSpotlight.hidden = true; state.isSpinning = false; return; }
  }
  else if (state.miniGame === 'clock') {
    const bp = getActiveWinnerPool().filter((l) => l !== login);
    const res = await playClock([...new Set([...bp, login])], login, displayName);
    if (res === null) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinClock.hidden = true; state.isSpinning = false; return; }
    if (res && res !== login) { login = res; state.currentWinner = res; els.winnerName.textContent = state.users.get(res) || res; }
  }
  els.modalSpin.hidden = true;
  if (spinCancel) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); state.isSpinning = false; return; }
  els.modalContent.classList.remove('spinning'); state.isSpinning = false; state.winnerSelectedAt = Date.now();
  fillWinnerInfo(login);
}

/* === КРАН-МАШИНА: капсулы падают в кучу → клешня промахивается и роняет → хватает капсулу победителя → выдача === */
let clawRunId = 0;   // номер запуска: если игру закрыли и запустили заново, старый запуск сам останавливается
async function playClaw(pool, winnerLogin, winnerName) {
  const runId = ++clawRunId;
  const alive = () => runId === clawRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo, els.spinHotPotato,
   els.spinLaser, els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinBomb]
    .forEach((el) => { if (el) el.hidden = true; });
  els.spinClaw.hidden = false; await sleep(50);
  if (!alive()) return;

  const machine = document.getElementById('claw-machine'); const win = document.getElementById('claw-window');
  const unit = document.getElementById('claw-unit'); const cable = document.getElementById('claw-cable'); const head = document.getElementById('claw-head');
  const stick = document.getElementById('claw-stick'); const btn = document.getElementById('claw-btn'); const tray = document.getElementById('claw-tray');
  const W = win.clientWidth || 420; const H = win.clientHeight || 320;

  // Полный сброс (в т.ч. капсулы, застрявшие в клешне или в лотке от прошлого запуска)
  win.querySelectorAll('.claw-ball, .claw-banner').forEach((e) => e.remove());
  tray.innerHTML = '';
  machine.classList.remove('busy', 'win'); stick.classList.remove('tilt-l', 'tilt-r'); btn.classList.remove('press');
  head.classList.add('open');
  unit.style.transition = 'none'; unit.style.left = (W / 2) + 'px';
  cable.style.transition = 'none'; cable.style.height = '20px'; void unit.offsetWidth;

  // До 12 участников, победитель обязательно среди них
  let logins = [...new Set(pool)];
  if (!logins.includes(winnerLogin)) logins.push(winnerLogin);
  if (logins.length > 12) { logins = logins.filter((l) => l !== winnerLogin).sort(() => Math.random() - 0.5).slice(0, 11).concat([winnerLogin]); }

  // 12 мест в куче: все капсулы одного размера, ряды уложены «сотами» (5 + 4 + 3)
  const BALL = 50; const floor = H - 8; const slots = [];
  [[5, 112, 3], [4, 140, 2], [3, 168, 1]].forEach(([n, x0, z], row) => {
    for (let i = 0; i < n; i++) slots.push({ row, D: BALL, x: x0 + i * 56, y: floor - BALL - row * 42, z, login: null });
  });
  const order = slots.map((_, i) => i).sort(() => Math.random() - 0.5);
  logins.sort(() => Math.random() - 0.5).forEach((l, i) => { slots[order[i]].login = l; });
  const hueOf = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
  const decorHues = [350, 200, 140, 45, 275, 20];

  const mkBall = (login, D, z) => {
    const b = document.createElement('div'); b.className = 'claw-ball' + (login ? '' : ' decor');
    b.style.width = D + 'px'; b.style.height = D + 'px'; b.style.zIndex = z; b.style.setProperty('--h', login ? hueOf(login) : decorHues[Math.floor(Math.random() * decorHues.length)]);
    const top = document.createElement('div'); top.className = 'cb-top'; const bot = document.createElement('div'); bot.className = 'cb-bot';
    const seam = document.createElement('div'); seam.className = 'cb-seam'; const shine = document.createElement('div'); shine.className = 'cb-shine';
    const name = document.createElement('div'); name.className = 'cb-name'; name.textContent = login ? (state.users.get(login) || login) : '?';
    b.appendChild(bot); b.appendChild(top); b.appendChild(seam); b.appendChild(shine); b.appendChild(name);
    return b;
  };
  slots.forEach((s) => { s.el = mkBall(s.login, s.D, s.z); s.el.style.left = s.x + 'px'; s.el.style.top = '-70px'; win.appendChild(s.el); });
  void win.offsetWidth;
  slots.forEach((s, i) => { s.el.style.transition = `top 0.6s cubic-bezier(0.3, 1.5, 0.5, 1) ${s.row * 0.18 + (i % 5) * 0.04}s`; s.el.style.top = s.y + 'px'; });
  machine.classList.add('busy');
  if (!(await wait(1700))) return;

  // Управление клешнёй
  const centerX = (s) => s.x + s.D / 2;
  const cableFor = (s, short) => Math.max(20, s.y + s.D / 2 - 69 - (short || 0));
  const goTo = async (x, ms) => {
    const dir = x > parseFloat(unit.style.left) ? 'tilt-r' : 'tilt-l'; stick.classList.remove('tilt-l', 'tilt-r'); stick.classList.add(dir);
    unit.style.transition = `left ${ms}ms cubic-bezier(0.45, 0, 0.25, 1)`; unit.style.left = x + 'px';
    const ok = await wait(ms); stick.classList.remove('tilt-l', 'tilt-r'); return ok;
  };
  const setLen = async (L, ms) => { cable.style.transition = `height ${ms}ms ease-in-out`; cable.style.height = L + 'px'; return wait(ms); };
  const press = () => { btn.classList.add('press'); setTimeout(() => btn.classList.remove('press'), 300); };
  const closeClaw = async () => { press(); head.classList.remove('open'); return wait(420); };
  const attach = (s) => {
    const b = s.el; const br = b.getBoundingClientRect(); const hr = head.getBoundingClientRect();
    head.insertBefore(b, head.firstChild);
    b.style.transition = 'none'; b.style.left = (br.left - hr.left) + 'px'; b.style.top = (br.top - hr.top) + 'px'; b.style.zIndex = 1; void b.offsetWidth;
    b.style.transition = 'left 0.25s ease, top 0.25s ease'; b.style.left = ((64 - s.D) / 2) + 'px'; b.style.top = '14px';
  };
  const detach = (s, toTop, z) => {
    const b = s.el; const br = b.getBoundingClientRect(); const wr = win.getBoundingClientRect();
    win.appendChild(b); b.style.transition = 'none'; b.style.left = (br.left - wr.left) + 'px'; b.style.top = (br.top - wr.top) + 'px'; b.style.zIndex = z; void b.offsetWidth;
    b.style.transition = 'top 0.6s cubic-bezier(0.55, 0, 1, 0.5)'; b.style.top = toTop + 'px';
  };
  const winnerSlot = slots.find((s) => s.login === winnerLogin);
  const others = slots.filter((s) => s !== winnerSlot);

  // Попытка 1: клешня опускается чуть мимо и сжимается вхолостую
  const missSlot = others.filter((s) => s.login).sort(() => Math.random() - 0.5)[0] || others[0];
  if (missSlot) {
    if (!(await goTo(centerX(missSlot), 900))) return;
    if (!(await setLen(cableFor(missSlot, 34), 700))) return;
    if (!(await closeClaw())) return;
    if (!(await setLen(20, 650))) return;
    head.classList.add('open'); if (!(await wait(350))) return;
  }

  // Попытка 2: хватает чужую капсулу, но она выскальзывает и падает обратно
  const slipSlot = others.filter((s) => s.login && s !== missSlot).sort(() => Math.random() - 0.5)[0];
  if (slipSlot) {
    if (!(await goTo(centerX(slipSlot), 800))) return;
    if (!(await setLen(cableFor(slipSlot), 700))) return;
    if (!(await closeClaw())) return;
    if (!alive()) return;
    attach(slipSlot);
    if (!(await setLen(Math.max(60, cableFor(slipSlot) - 90), 650))) return;
    head.classList.add('open');
    detach(slipSlot, slipSlot.y, slipSlot.z);
    if (!(await wait(700))) return;
    slipSlot.el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 260 });
    if (!(await setLen(20, 500))) return;
  }

  // Попытка 3: хватает капсулу победителя
  if (!(await goTo(centerX(winnerSlot), 900))) return;
  if (!(await setLen(cableFor(winnerSlot), 750))) return;
  if (!(await closeClaw())) return;
  if (!alive()) return;
  attach(winnerSlot);
  if (!(await wait(280))) return;
  if (!(await setLen(20, 900))) return;

  // Несёт к выдаче и отпускает
  if (!(await goTo(48, 1100))) return;
  head.classList.add('open');
  detach(winnerSlot, floor - winnerSlot.D, 4);
  if (!(await wait(750))) return;
  winnerSlot.el.style.opacity = '0';

  // Капсула появляется в лотке и открывается
  const prize = mkBall(winnerLogin, BALL, 3); prize.classList.add('tray-in'); tray.appendChild(prize);
  machine.classList.remove('busy'); machine.classList.add('win');
  if (!(await setLen(20, 300))) return;
  if (!(await wait(450))) return;
  prize.classList.add('open');
  const banner = document.createElement('div'); banner.className = 'claw-banner'; banner.textContent = '🎁 ' + (winnerName || state.users.get(winnerLogin) || winnerLogin); win.appendChild(banner);
  void banner.offsetWidth; banner.classList.add('show');
  try { burstConfetti(win, W / 2, H * 0.34, 36); } catch (e) {}
  if (!(await wait(2300))) return;
  els.spinClaw.hidden = true;
}

/* === PUBG: карта острова, самолёт сбрасывает игроков, зона сужается, перестрелки, финал у аирдропа === */
function pubgBuildMap(svg) {
  const mulberry32 = (a) => () => { let t = a += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rnd = mulberry32(20240607);   // карта всегда одинаковая
  const CX = 320, CY = 320;
  const rAt = (a) => 236 + 20 * Math.sin(3 * a + 1) + 13 * Math.sin(5 * a + 2) + 9 * Math.sin(7 * a + 0.5);
  const inside = (x, y, sc) => Math.hypot(x - CX, y - CY) < rAt(Math.atan2(y - CY, x - CX)) * (sc == null ? 1 : sc);
  const poly = (sc) => { const pts = []; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; const r = rAt(a) * sc; pts.push((CX + Math.cos(a) * r).toFixed(1) + ',' + (CY + Math.sin(a) * r).toFixed(1)); } return pts.join(' '); };
  const f1 = (n) => n.toFixed(1);
  const randIn = (sc) => { for (let i = 0; i < 300; i++) { const x = 60 + rnd() * 520, y = 60 + rnd() * 520; if (inside(x, y, sc)) return [x, y]; } return [CX, CY]; };

  const locs = [
    { n: 'Покровка', x: 325, y: 305, t: 'city' }, { n: 'Школа', x: 262, y: 372, t: 'school' }, { n: 'Военная база', x: 470, y: 185, t: 'military' },
    { n: 'Порт', x: 520, y: 420, t: 'port' }, { n: 'Завод', x: 195, y: 228, t: 'factory' }, { n: 'Каменка', x: 140, y: 352, t: 'town' },
    { n: 'Озёрск', x: 432, y: 352, t: 'town' }, { n: 'Лесхоз', x: 248, y: 140, t: 'village' }, { n: 'Ферма', x: 395, y: 478, t: 'farm' },
    { n: 'Бункер', x: 340, y: 150, t: 'bunker' }, { n: 'Рыбацкий', x: 108, y: 250, t: 'village' }, { n: 'Шахта', x: 545, y: 300, t: 'mine' }, { n: 'Мост', x: 300, y: 455, t: 'bridge' }
  ];
  locs.forEach((l) => { for (let i = 0; i < 12 && !inside(l.x, l.y, 0.84); i++) { l.x += (CX - l.x) * 0.1; l.y += (CY - l.y) * 0.1; } });
  const L = (name) => locs.find((l) => l.n === name);

  let s = '<defs>' +
    '<linearGradient id="pgOcean" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f6194"/><stop offset="1" stop-color="#12395f"/></linearGradient>' +
    '<pattern id="pgWaves" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><path d="M0 11 Q5.5 6 11 11 T22 11" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1.4"/></pattern>' +
    '<radialGradient id="pgGrass" cx="0.45" cy="0.42" r="0.7"><stop offset="0" stop-color="#86ad5f"/><stop offset="1" stop-color="#5f8b45"/></radialGradient>' +
    '<clipPath id="pgIsland"><polygon points="' + poly(0.955) + '"/></clipPath></defs>';
  s += '<rect width="640" height="640" fill="url(#pgOcean)"/><rect width="640" height="640" fill="url(#pgWaves)"/>';
  s += '<polygon points="' + poly(1.03) + '" fill="#e3d49b" stroke="#cdb978" stroke-width="3" stroke-linejoin="round"/>';
  s += '<polygon points="' + poly(0.955) + '" fill="url(#pgGrass)"/>';
  s += '<g clip-path="url(#pgIsland)">';

  // поля
  const fieldCols = ['#b9c878', '#cdb86a', '#9cb860', '#c9c07a'];
  for (let i = 0; i < 9; i++) { const [x, y] = randIn(0.8); s += '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + (26 + rnd() * 26) + '" height="' + (16 + rnd() * 16) + '" fill="' + fieldCols[i % 4] + '" opacity="0.85" transform="rotate(' + Math.round(rnd() * 90) + ' ' + f1(x) + ' ' + f1(y) + ')"/>'; }
  // леса
  for (let c = 0; c < 13; c++) {
    let [x, y] = randIn(0.84); if (locs.some((l) => Math.hypot(l.x - x, l.y - y) < 60)) continue;
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = rnd() * 32; const rr = 8 + rnd() * 8; s += '<circle cx="' + f1(x + Math.cos(a) * r) + '" cy="' + f1(y + Math.sin(a) * r) + '" r="' + f1(rr) + '" fill="#3e6c35" opacity="0.9"/>'; }
    for (let i = 0; i < 4; i++) { const a = rnd() * 6.283, r = rnd() * 22; s += '<circle cx="' + f1(x + Math.cos(a) * r - 2) + '" cy="' + f1(y + Math.sin(a) * r - 2) + '" r="4" fill="#528a45" opacity="0.7"/>'; }
  }
  // горы на северо-востоке
  [[440, 118], [468, 108], [496, 124], [452, 140], [482, 146]].forEach(([x, y]) => { s += '<polygon points="' + x + ',' + (y - 20) + ' ' + (x + 18) + ',' + (y + 12) + ' ' + (x - 18) + ',' + (y + 12) + '" fill="#8d9189" stroke="#6c7068" stroke-width="1"/><polygon points="' + x + ',' + (y - 20) + ' ' + (x + 7) + ',' + (y - 4) + ' ' + (x - 3) + ',' + (y - 1) + '" fill="#c4c8c0"/>'; });
  // озёра и реки
  s += '<ellipse cx="440" cy="300" rx="30" ry="17" fill="#3f8fbf" stroke="#2d6d96" stroke-width="2" transform="rotate(-20 440 300)"/>';
  s += '<ellipse cx="215" cy="305" rx="19" ry="12" fill="#3f8fbf" stroke="#2d6d96" stroke-width="2" transform="rotate(15 215 305)"/>';
  s += '<path d="M440 316 Q472 360 478 410 T505 520" fill="none" stroke="#3f8fbf" stroke-width="5" stroke-linecap="round"/>';
  s += '<path d="M215 316 Q250 380 296 452 T340 600" fill="none" stroke="#3f8fbf" stroke-width="5" stroke-linecap="round"/>';
  // дороги
  [['Покровка', 'Школа'], ['Покровка', 'Озёрск'], ['Покровка', 'Бункер'], ['Покровка', 'Завод'], ['Школа', 'Каменка'], ['Школа', 'Мост'], ['Озёрск', 'Ферма'], ['Озёрск', 'Порт'],
   ['Порт', 'Шахта'], ['Шахта', 'Военная база'], ['Бункер', 'Лесхоз'], ['Каменка', 'Рыбацкий'], ['Завод', 'Лесхоз'], ['Мост', 'Ферма']].forEach(([a, b]) => {
    const A = L(a), B2 = L(b); const mx = (A.x + B2.x) / 2, my = (A.y + B2.y) / 2; const dx = B2.x - A.x, dy = B2.y - A.y; const k = (rnd() - 0.5) * 0.35;
    const d = 'M' + f1(A.x) + ' ' + f1(A.y) + ' Q' + f1(mx - dy * k) + ' ' + f1(my + dx * k) + ' ' + f1(B2.x) + ' ' + f1(B2.y);
    s += '<path d="' + d + '" fill="none" stroke="#7c6e50" stroke-width="5" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#dccfa8" stroke-width="3" stroke-linecap="round"/>';
  });
  s += '</g>';

  // поселения
  const B = (x, y, w, h, fill, stroke) => '<rect x="' + f1(x - w / 2) + '" y="' + f1(y - h / 2) + '" width="' + w + '" height="' + h + '" fill="' + (fill || '#d8c8a5') + '" stroke="' + (stroke || '#6f6249') + '" stroke-width="0.9" rx="1"/>';
  const cluster = (x, y, n, rad, wmin, wmax) => { let o = ''; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * rad; o += B(x + Math.cos(a) * r, y + Math.sin(a) * r, wmin + Math.round(rnd() * (wmax - wmin)), wmin - 2 + Math.round(rnd() * (wmax - wmin - 2))); } return o; };
  locs.forEach((l) => {
    const { x, y } = l;
    if (l.t === 'city') s += '<path d="M' + (x - 42) + ' ' + y + ' H' + (x + 42) + ' M' + x + ' ' + (y - 42) + ' V' + (y + 42) + '" stroke="#c9bb97" stroke-width="3" opacity="0.85"/>' + cluster(x, y, 20, 38, 8, 14);
    else if (l.t === 'town') s += cluster(x, y, 10, 25, 7, 11);
    else if (l.t === 'village') s += cluster(x, y, 5, 16, 6, 9);
    else if (l.t === 'school') s += '<ellipse cx="' + (x - 8) + '" cy="' + (y + 22) + '" rx="15" ry="8" fill="#b4c89a" stroke="#fff" stroke-width="1" opacity="0.9"/>' + B(x, y, 28, 14, '#cfd6dd', '#58626c') + B(x + 22, y + 4, 12, 10, '#cfd6dd', '#58626c');
    else if (l.t === 'military') s += B(x, y, 70, 46, '#7e8873', '#434a3b') + B(x - 18, y - 8, 16, 10, '#565d4c', '#2f3529') + B(x + 4, y + 8, 22, 10, '#565d4c', '#2f3529') + B(x + 20, y - 10, 12, 12, '#565d4c', '#2f3529') + '<circle cx="' + (x - 20) + '" cy="' + (y + 12) + '" r="7" fill="none" stroke="#e6d36a" stroke-width="1.6"/>';
    else if (l.t === 'factory') s += B(x - 12, y, 26, 16, '#a9aeb6', '#4b5260') + B(x + 14, y + 6, 20, 12, '#a9aeb6', '#4b5260') + B(x, y - 16, 16, 10, '#9aa0a8', '#4b5260') + '<circle cx="' + (x - 20) + '" cy="' + (y - 12) + '" r="3.5" fill="#6f757e"/><circle cx="' + (x - 11) + '" cy="' + (y - 14) + '" r="3.5" fill="#6f757e"/>';
    else if (l.t === 'port') { const a = Math.atan2(y - CY, x - CX); s += '<line x1="' + x + '" y1="' + y + '" x2="' + f1(x + Math.cos(a) * 40) + '" y2="' + f1(y + Math.sin(a) * 40) + '" stroke="#7a5c3a" stroke-width="5" stroke-linecap="round"/>' + B(x - 14, y - 6, 18, 12, '#cfc7b6') + B(x + 2, y + 12, 22, 12, '#cfc7b6') + B(x - 18, y + 12, 14, 10, '#c0b8a6'); }
    else if (l.t === 'farm') s += B(x - 36, y + 6, 34, 20, '#c9c07a', '#8a8248') + B(x + 36, y - 4, 32, 22, '#9cb860', '#6b8a3c') + B(x, y, 14, 10) + B(x + 14, y + 8, 16, 11, '#b85a4a', '#6b2c22');
    else if (l.t === 'bunker') s += '<circle cx="' + x + '" cy="' + y + '" r="12" fill="none" stroke="#6c7068" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="' + x + '" cy="' + y + '" r="6" fill="#3a3f36" stroke="#8d9189" stroke-width="1.5"/>';
    else if (l.t === 'mine') s += '<polygon points="' + (x - 16) + ',' + (y + 10) + ' ' + (x - 6) + ',' + (y - 12) + ' ' + (x + 12) + ',' + (y - 8) + ' ' + (x + 18) + ',' + (y + 10) + '" fill="#8a6d4b" stroke="#5e4930" stroke-width="1.2"/><circle cx="' + x + '" cy="' + (y + 2) + '" r="5" fill="#2e2418"/>';
    else if (l.t === 'bridge') s += '<rect x="' + (x - 13) + '" y="' + (y - 4) + '" width="26" height="8" fill="#8a6d4b" stroke="#4e3a22" stroke-width="1.2" rx="1"/>';
  });
  // подписи
  locs.forEach((l) => { const big = l.t === 'city'; s += '<text x="' + f1(l.x) + '" y="' + f1(l.y + (big ? 56 : (l.t === 'military' || l.t === 'farm' ? 40 : 32))) + '" text-anchor="middle" font-family="Arial, sans-serif" font-size="' + (big ? 15 : 12) + '" font-weight="800" fill="#fff" stroke="#1c2b18" stroke-width="3.2" paint-order="stroke" stroke-linejoin="round">' + l.n + '</text>'; });
  // сетка карты
  s += '<g stroke="rgba(255,255,255,0.13)" stroke-width="1">'; for (let i = 1; i < 8; i++) s += '<line x1="' + i * 80 + '" y1="0" x2="' + i * 80 + '" y2="640"/><line x1="0" y1="' + i * 80 + '" x2="640" y2="' + i * 80 + '"/>'; s += '</g>';
  s += '<g font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="rgba(255,255,255,0.7)">'; for (let i = 0; i < 8; i++) s += '<text x="' + (i * 80 + 38) + '" y="11">' + 'ABCDEFGH'[i] + '</text><text x="4" y="' + (i * 80 + 44) + '">' + (i + 1) + '</text>'; s += '</g>';
  svg.innerHTML = s;
  return { inside, locs, M: { x: CX, y: CY } };
}

let pubgRunId = 0;   // номер запуска: закрыли игру и запустили заново — старый запуск сам останавливается
async function playPubg(pool, winnerLogin, winnerName) {
  const runId = ++pubgRunId;
  const alive = () => runId === pubgRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo, els.spinHotPotato,
   els.spinLaser, els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinBomb]
    .forEach((el) => { if (el) el.hidden = true; });
  els.spinPubg.hidden = false; await sleep(50);
  if (!alive()) return;

  const S = 640; const svgNS = 'http://www.w3.org/2000/svg'; const $ = (id) => document.getElementById(id);
  const mapEl = $('pg-map'); const playersEl = $('pg-players'); const planeEl = $('pg-plane'); const airdropEl = $('pg-airdrop');
  const aliveEl = $('pg-alive'); const zoneInfoEl = $('pg-zone-info'); const feedEl = $('pg-feed'); const bannerEl = $('pg-banner'); const fx = $('pg-fx');
  const zHole = $('pg-zone-hole'); const zEdge = $('pg-zone-edge'); const zNext = $('pg-zone-next');
  const world = pubgBuildMap($('pg-map-svg'));

  // Сброс
  playersEl.innerHTML = ''; fx.innerHTML = ''; feedEl.innerHTML = ''; bannerEl.className = 'pg-banner'; bannerEl.textContent = '';
  airdropEl.className = 'pg-airdrop'; planeEl.style.transition = 'none'; planeEl.style.opacity = '0';
  // Камера: плавное несильное приближение к зоне (сдвиг ограничен, чтобы не было видно края карты)
  const camEl = $('pg-cam');
  const setCam = (cx, cy, sc, ms) => {
    if (!camEl) return;
    const clamp = (v) => Math.min(0, Math.max((1 - sc) * 100, v));
    const tx = clamp(50 - cx / S * sc * 100), ty = clamp(50 - cy / S * sc * 100);
    camEl.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(0.45, 0, 0.25, 1)' : 'none';
    camEl.style.transform = 'translate(' + tx.toFixed(2) + '%, ' + ty.toFixed(2) + '%) scale(' + sc + ')';
  };
  setCam(320, 320, 1, 0);
  let cur = { cx: 320, cy: 320, r: 470 };
  const setZone = (cx, cy, r) => { [zHole, zEdge].forEach((c) => { c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r); }); cur = { cx, cy, r }; };
  setZone(320, 320, 470); zNext.setAttribute('opacity', '0');
  const info = (t) => { zoneInfoEl.textContent = t; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 20–25 участников (если в списке меньше — все), победитель обязательно среди них
  const uniq = [...new Set(pool)]; if (!uniq.includes(winnerLogin)) uniq.push(winnerLogin);
  const want = Math.min(uniq.length, 20 + Math.floor(Math.random() * 6));
  const chosen = [winnerLogin, ...uniq.filter((l) => l !== winnerLogin).sort(() => Math.random() - 0.5).slice(0, want - 1)];
  const players = chosen.map((login) => {
    const name = state.users.get(login) || login;
    const el = document.createElement('div'); el.className = 'pg-player';
    const chute = document.createElement('div'); chute.className = 'pg-chute'; chute.textContent = '🪂';
    const av = document.createElement('div'); av.className = 'pg-av'; av.style.background = avatarGradient(login); av.textContent = (name || '?').charAt(0).toUpperCase();
    const nick = document.createElement('div'); nick.className = 'pg-nick'; nick.textContent = name;
    el.appendChild(chute); el.appendChild(av); el.appendChild(nick); playersEl.appendChild(el);
    return { login, name, el, av, x: 160, y: 160, alive: true, role: null, land: null };
  });
  const W = players[0]; W.role = 'W';
  const rest0 = players.slice(1);
  const Zp = rest0.length >= 2 ? rest0[0] : null;                 // тот, кого съест зона
  const Sp = rest0.length >= 2 ? rest0[1] : (rest0[0] || null);  // тот, кого застрелит победитель
  if (Zp) Zp.role = 'Z'; if (Sp) Sp.role = 'S';

  const place = (p, x, y, ms, ease) => { p.x = x; p.y = y; p.el.style.transition = ms ? 'left ' + ms + 'ms ' + (ease || 'linear') + ', top ' + ms + 'ms ' + (ease || 'linear') : 'none'; p.el.style.left = (x / S * 100) + '%'; p.el.style.top = (y / S * 100) + '%'; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const refreshAlive = () => { aliveEl.textContent = '👥 ' + players.filter((p) => p.alive).length; };
  refreshAlive();
  const feedLine = (a, sym, b) => {
    const d = document.createElement('div'); d.className = 'pg-feed-line';
    const sa = document.createElement('span'); sa.className = 'k'; sa.textContent = a; const m = document.createElement('span'); m.textContent = ' ' + sym + ' '; const sb = document.createElement('span'); sb.className = 'v'; sb.textContent = b;
    d.appendChild(sa); d.appendChild(m); d.appendChild(sb); feedEl.appendChild(d); while (feedEl.children.length > 5) feedEl.firstChild.remove(); setTimeout(() => d.remove(), 5200);
  };
  const kill = (p, killer) => {
    if (!p.alive) return; p.alive = false; p.el.classList.remove('running', 'danger'); p.el.classList.add('dead'); refreshAlive();
    if (killer) feedLine(killer.name, '🔫', p.name); else feedLine('🔷 Зона', '☠', p.name);
    setTimeout(() => { if (alive()) { p.el.style.transition = 'opacity 0.6s'; p.el.style.opacity = '0'; } }, 1300);
  };
  const tracer = (a, b) => {
    const ln = document.createElementNS(svgNS, 'line'); ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y);
    ln.setAttribute('stroke', '#ffe27a'); ln.setAttribute('stroke-width', '2.4'); ln.setAttribute('stroke-linecap', 'round'); fx.appendChild(ln);
    ln.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).onfinish = () => ln.remove();
    const hit = document.createElementNS(svgNS, 'circle'); hit.setAttribute('cx', b.x); hit.setAttribute('cy', b.y); hit.setAttribute('r', 9); hit.setAttribute('fill', '#ffb03a'); hit.setAttribute('class', 'pg-hit'); fx.appendChild(hit); setTimeout(() => hit.remove(), 480);
    a.av.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 180 });
  };
  const shoot = (a, b) => { tracer(a, b); kill(b, a); };
  const randomShot = () => {   // случайно застрелить соседа
    const pairs = [];
    players.filter((p) => p.alive && !p.role).forEach((v) => {
      const nb = players.filter((o) => o.alive && o !== v && dist(o, v) < 120).sort((a, b) => dist(a, v) - dist(b, v))[0];
      if (nb) pairs.push([nb, v]);
    });
    if (!pairs.length) return false; const [sh, vi] = pairs[Math.floor(Math.random() * pairs.length)]; shoot(sh, vi); return true;
  };
  const animateZone = (to, ms) => new Promise((resolve) => {
    const from = { ...cur }; const t0 = performance.now();
    const step = (now) => { if (!alive()) { resolve(); return; } const t = Math.min((now - t0) / ms, 1); setZone(from.cx + (to.cx - from.cx) * t, from.cy + (to.cy - from.cy) * t, from.r + (to.r - from.r) * t); if (t < 1) requestAnimationFrame(step); else resolve(); };
    requestAnimationFrame(step);
  });

  // Точки приземления: тройка финалистов — рядом с будущим аирдропом, остальные по острову (часть — у городов)
  let D = { x: 320, y: 320 };
  for (let i = 0; i < 300; i++) { const a = rnd(0, 6.283), r = rnd(30, 130); const x = 320 + Math.cos(a) * r, y = 320 + Math.sin(a) * r; if (world.inside(x, y, 0.6)) { D = { x, y }; break; } }
  const spots = []; const farEnough = (x, y, md) => spots.every((s) => Math.hypot(s.x - x, s.y - y) >= md);
  const nearD = (rmin, rmax) => { for (let i = 0; i < 300; i++) { const a = rnd(0, 6.283), r = rnd(rmin, rmax); const x = D.x + Math.cos(a) * r, y = D.y + Math.sin(a) * r; if (world.inside(x, y, 0.86) && farEnough(x, y, 55)) return { x, y }; } return { x: D.x + rnd(-40, 40), y: D.y + rnd(-40, 40) }; };
  [W, Zp, Sp].forEach((p) => { if (p) { p.land = nearD(60, 125); spots.push(p.land); } });
  players.filter((p) => !p.land).forEach((p) => {
    let pt = null;
    for (let md = 54; md >= 30 && !pt; md -= 8) for (let i = 0; i < 250 && !pt; i++) {
      let x, y; if (Math.random() < 0.55) { const l = world.locs[Math.floor(Math.random() * world.locs.length)]; x = l.x + rnd(-42, 42); y = l.y + rnd(-42, 42); } else { x = rnd(70, 570); y = rnd(70, 570); }
      if (world.inside(x, y, 0.86) && farEnough(x, y, md)) pt = { x, y };
    }
    p.land = pt || { x: 320 + rnd(-70, 70), y: 320 + rnd(-70, 70) }; spots.push(p.land);
  });

  // ===== 1. Самолёт летит над островом и сбрасывает игроков =====
  info('✈ Самолёт над островом — десант!');
  const ang = rnd(0, 6.283); const dir = { x: Math.cos(ang), y: Math.sin(ang) }; const perp = { x: -dir.y, y: dir.x };
  const off = rnd(-60, 60); const Qp = { x: 320 + perp.x * off, y: 320 + perp.y * off }; const HALF = 440; const FLIGHT = 6500;
  const pStart = { x: Qp.x - dir.x * HALF, y: Qp.y - dir.y * HALF }; const pEnd = { x: Qp.x + dir.x * HALF, y: Qp.y + dir.y * HALF };
  const route = document.createElementNS(svgNS, 'line'); route.setAttribute('x1', pStart.x); route.setAttribute('y1', pStart.y); route.setAttribute('x2', pEnd.x); route.setAttribute('y2', pEnd.y);
  route.setAttribute('stroke', 'rgba(255,255,255,0.55)'); route.setAttribute('stroke-width', '2'); route.setAttribute('stroke-dasharray', '7 7'); fx.appendChild(route);
  planeEl.style.transform = 'rotate(' + (ang * 180 / Math.PI + 90) + 'deg)';
  planeEl.style.left = (pStart.x / S * 100) + '%'; planeEl.style.top = (pStart.y / S * 100) + '%'; planeEl.style.opacity = '1'; void planeEl.offsetWidth;
  planeEl.style.transition = 'left ' + FLIGHT + 'ms linear, top ' + FLIGHT + 'ms linear';
  planeEl.style.left = (pEnd.x / S * 100) + '%'; planeEl.style.top = (pEnd.y / S * 100) + '%';
  setTimeout(() => { if (alive()) { planeEl.style.opacity = '0'; route.remove(); } }, FLIGHT + 200);

  let lastLand = 0;
  players.forEach((p) => {
    const t = Math.max(0.12, Math.min(0.9, ((p.land.x - pStart.x) * dir.x + (p.land.y - pStart.y) * dir.y) / (2 * HALF)));   // прыгает, когда самолёт ближе всего к его точке
    const jumpAt = t * FLIGHT; const pp = { x: pStart.x + (pEnd.x - pStart.x) * t, y: pStart.y + (pEnd.y - pStart.y) * t };
    const glide = 800 + Math.hypot(p.land.x - pp.x, p.land.y - pp.y) * 4.5; lastLand = Math.max(lastLand, jumpAt + glide);
    setTimeout(() => {
      if (!alive()) return;
      p.el.classList.add('dropping'); p.el.style.opacity = '1'; place(p, pp.x, pp.y, 0); void p.el.offsetWidth;
      place(p, p.land.x, p.land.y, glide, 'cubic-bezier(0.25, 0.6, 0.35, 1)');
      setTimeout(() => { if (alive()) p.el.classList.remove('dropping'); }, glide);
    }, jumpAt);
  });
  if (!(await wait(lastLand + 500))) return;

  // ===== 2. Бой на земле =====
  info('🔫 Бой на земле');
  for (let i = 0; i < 2; i++) { if (randomShot()) { if (!(await wait(700))) return; } }
  await wait(500); if (!alive()) return;

  // ===== 3. Сужение зоны: 3–5 этапов, последний — финал у аирдропа =====
  const P = 4 + Math.floor(Math.random() * 2);   // 4–5 этапов — игроки выбывают постепенно
  let prevR = 470;
  const runTarget = (p, c, R) => {
    const dx = c.cx - p.x, dy = c.cy - p.y; const d = Math.hypot(dx, dy) || 1;
    if (d > R - 6) { const need = d - (R - 14 - Math.random() * 8); const mv = need * (p.role ? 1 : 0.35 + Math.random() * 0.5); return { x: p.x + dx / d * mv, y: p.y + dy / d * mv, out: !p.role }; }
    const mv = Math.min(d * 0.35, 8 + Math.random() * 26); return { x: p.x + dx / d * mv, y: p.y + dy / d * mv, out: false };
  };
  const N0 = players.filter((p) => p.alive && !p.role).length;   // сколько «лишних» надо постепенно убрать до финала
  const finishShot = () => {   // застрелить случайного «лишнего»: стреляет ближайший живой
    const left = players.filter((p) => p.alive && !p.role); if (!left.length) return false;
    const v = left[Math.floor(Math.random() * left.length)];
    const sh = players.filter((o) => o.alive && o !== v).sort((a, b) => dist(a, v) - dist(b, v))[0];
    if (sh) shoot(sh, v); else kill(v, null); return true;
  };
  for (let k = 1; k < P; k++) {
    if (!alive()) return;
    const target = Math.round(N0 * (1 - k / (P - 1)));   // сколько «лишних» останется после этой зоны (на последней — 0)
    if (k === P - 1) {   // перед последними зонами падает аирдроп
      airdropEl.style.left = (D.x / S * 100) + '%'; airdropEl.style.top = (D.y / S * 100) + '%'; airdropEl.classList.add('show');
      setTimeout(() => { if (alive()) airdropEl.classList.add('landed'); }, 2200); feedLine('📦', '', 'Аирдроп приземлился!');
    }
    const t = k / P * 0.9; const c = { cx: 320 + (D.x - 320) * t, cy: 320 + (D.y - 320) * t };
    const np = players.filter((p) => p.alive && !p.role).map((p) => ({ p, d: Math.hypot(p.x - c.cx, p.y - c.cy) })).sort((a, b) => a.d - b.d);
    const keep = Math.min(np.length, target + Math.ceil((np.length - target) * 0.5));   // половину «лишних» забирает зона, остальных — перестрелки
    let R = keep > 0 ? np[Math.min(keep, np.length) - 1].d + 10 : 90;
    R = Math.min(Math.max(R, 84 + (P - 1 - k) * 22), prevR * 0.88);

    // пунктирная линия новой зоны
    zNext.setAttribute('cx', c.cx); zNext.setAttribute('cy', c.cy); zNext.setAttribute('r', R); zNext.setAttribute('opacity', '1');
    // мало игроков и зона маленькая — камера чуть приближается к новой зоне
    if (players.filter((p) => p.alive).length <= 12 || R < 200) setCam(c.cx, c.cy, Math.min(1.35, Math.max(1.12, 290 / R)), 1600);
    info('🔷 Зона ' + k + '/' + P + ': новая зона отмечена');
    if (Math.random() < 0.6) randomShot();
    if (!(await wait(1500))) return;

    // зона сужается, игроки бегут в центр
    info('🔷 Зона ' + k + '/' + P + ': сужается — бегите в круг!');
    const SH = 2800;
    players.filter((p) => p.alive).forEach((p) => { const tg = runTarget(p, c, R); place(p, tg.x, tg.y, SH); p.el.classList.add('running'); if (tg.out) p.el.classList.add('danger'); });
    await animateZone({ cx: c.cx, cy: c.cy, r: R }, SH);
    if (!alive()) return;
    zNext.setAttribute('opacity', '0'); players.forEach((p) => p.el.classList.remove('running'));
    const out = players.filter((p) => p.alive && !p.role && Math.hypot(p.x - c.cx, p.y - c.cy) > R + 0.5);
    for (const p of out) { kill(p, null); if (!(await wait(330))) return; }
    players.forEach((p) => p.el.classList.remove('danger'));
    prevR = R;

    // перестрелки: добиваем до нужного количества, по одному
    let extra = players.filter((p) => p.alive && !p.role).length - target;
    const gapS = Math.max(380, Math.min(650, 3000 / Math.max(extra, 1)));
    while (extra-- > 0) { if (!(randomShot() || finishShot())) break; if (!(await wait(gapS))) return; }
    if (!(await wait(500))) return;
  }

  // ===== 4. Финал у аирдропа: остались трое =====
  info('⚔ Финал у аирдропа!');
  zNext.setAttribute('opacity', '0');
  while (players.some((p) => p.alive && !p.role)) { if (!finishShot()) break; if (!(await wait(400))) return; }   // на всякий случай
  // Трое встают на ОДИНАКОВОЕ расстояние от аирдропа, каждый со своей стороны (без перебегания)
  const FD = 70;
  const form = [W, Sp, Zp].filter((p) => p && p.alive).map((p) => ({ p, a: Math.atan2(p.y - D.y, p.x - D.x) }));
  const MIN_SEP = (form.length >= 3 ? 105 : 120) * Math.PI / 180;
  const wrap = (x) => { while (x > Math.PI) x -= 2 * Math.PI; while (x <= -Math.PI) x += 2 * Math.PI; return x; };
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < form.length; i++) for (let j = i + 1; j < form.length; j++) {
      const diff = wrap(form[j].a - form[i].a);
      if (Math.abs(diff) < MIN_SEP) { const push = (MIN_SEP - Math.abs(diff)) / 2 * (diff >= 0 ? 1 : -1); form[i].a -= push; form[j].a += push; }
    }
  }
  form.forEach((f) => { f.p.el.classList.add('running'); place(f.p, D.x + Math.cos(f.a) * FD, D.y + Math.sin(f.a) * FD, 1300); });
  setCam(D.x, D.y, 1.5, 1300);   // финальное приближение
  if (!(await wait(1400))) return;
  players.forEach((p) => p.el.classList.remove('running'));

  // Последняя зона — ровно вокруг аирдропа: все трое внутри, никого не выделяет
  const z1 = { cx: D.x, cy: D.y, r: FD + 14 };
  zNext.setAttribute('cx', z1.cx); zNext.setAttribute('cy', z1.cy); zNext.setAttribute('r', z1.r); zNext.setAttribute('opacity', '1');
  info('🔷 Последняя зона ' + P + '/' + P);
  if (!(await wait(1300))) return;
  await animateZone(z1, 1800);
  if (!alive()) return;
  zNext.setAttribute('opacity', '0');
  if (!(await wait(500))) return;

  // Зона сжимается до конца (без пунктира): все бегут к аирдропу, один не успевает — его и накрывает
  info('⚠ Зона закрывается — бегите к аирдропу!');
  const zf = form.find((f) => f.p === Zp);
  const SHIFT = 30, Rend = 52;
  const zEnd = zf ? { cx: D.x - Math.cos(zf.a) * SHIFT, cy: D.y - Math.sin(zf.a) * SHIFT, r: Rend } : { cx: D.x, cy: D.y, r: Rend };
  const runners = form.map((f) => ({ ...f, from: FD, to: f.p === Zp ? 52 : 38 }));
  runners.forEach((r) => { r.p.el.style.transition = 'none'; r.p.el.classList.add('running'); });
  await new Promise((resolve) => {
    const t0 = performance.now(); const MS = 3400; let zDead = false;
    const step = (now) => {
      if (!alive()) { resolve(); return; }
      const t = Math.min((now - t0) / MS, 1); const ez = t * t * (3 - 2 * t);
      setZone(z1.cx + (zEnd.cx - z1.cx) * ez, z1.cy + (zEnd.cy - z1.cy) * ez, z1.r + (zEnd.r - z1.r) * ez);
      runners.forEach((r) => {
        if (!r.p.alive) return;
        const k = r.p === Zp ? Math.min(1, t * 1.05) : 1 - Math.pow(1 - Math.min(1, t * 1.25), 2);   // двое бегут быстрее, третий — ровно и медленнее
        const d = r.from + (r.to - r.from) * k;
        place(r.p, D.x + Math.cos(r.a) * d, D.y + Math.sin(r.a) * d, 0);
      });
      if (Zp && Zp.alive && !zDead) {
        const out = Math.hypot(Zp.x - cur.cx, Zp.y - cur.cy) - cur.r;
        if (out > 0) Zp.el.classList.add('danger');
        if (out > 5) { zDead = true; Zp.el.classList.remove('running'); kill(Zp, null); }   // первого съела зона
      }
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
  if (!alive()) return;
  players.forEach((p) => p.el.classList.remove('running', 'danger'));
  if (Zp && Zp.alive) kill(Zp, null);
  if (!(await wait(1000))) return;
  if (Sp && Sp.alive) {                                  // второго убивает победитель
    info('🔫 Дуэль за победу!');
    for (let i = 0; i < 3; i++) { tracer(W, Sp); if (!(await wait(240))) return; }
    kill(Sp, W);
    if (!(await wait(800))) return;
  }

  // ===== 5. Победа =====
  info('🏆 Победитель определён!');
  W.el.classList.add('winner');
  bannerEl.textContent = '🍗 ПОБЕДИТЕЛЬ: ' + (winnerName || W.name); void bannerEl.offsetWidth; bannerEl.classList.add('show');
  try { const box = camEl || mapEl; burstConfetti(box, W.x / S * box.clientWidth, W.y / S * box.clientHeight, 44); } catch (e) {}
  if (!(await wait(2800))) return;
  els.spinPubg.hidden = true;
}

/* === ВЫСТРЕЛ В ТЕМНОТЕ: игроки спрятаны в темноте, стример целится мышкой, клик — вспышка, в кого попал — тот победил === */
let darkRunId = 0;   // номер запуска: закрыли игру и запустили заново — старый запуск сам останавливается
async function playDarkShot(pool) {
  const runId = ++darkRunId;
  const alive = () => runId === darkRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo, els.spinHotPotato, els.spinLaser,
   els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinPubg, els.spinBomb, els.spinCatch]
    .forEach((el) => { if (el) el.hidden = true; });
  els.spinDark.hidden = false; await sleep(50);
  if (!alive()) return null;

  const $ = (id) => document.getElementById(id);
  const field = $('dark-field'); const layer = $('dark-people'); const cross = $('dark-cross'); const header = $('dark-header');
  const setHeader = (t, pick) => { header.textContent = t; header.classList.toggle('pick', !!pick); };
  layer.innerHTML = ''; field.classList.remove('lit', 'done'); field.querySelectorAll('.dark-burst, .dark-eyes').forEach((e) => e.remove());
  cross.style.opacity = '0';

  // До 14 участников, прячем в темноте
  const logins = [...new Set(pool)];
  for (let i = logins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [logins[i], logins[j]] = [logins[j], logins[i]]; }
  logins.length = Math.min(logins.length, 14);
  if (!logins.length) return null;
  const people = logins.map((login) => {
    const name = state.users.get(login) || login;
    const el = document.createElement('div'); el.className = 'dark-person';
    const av = document.createElement('div'); av.className = 'dark-av'; av.style.background = avatarGradient(login); av.textContent = (name || '?').charAt(0).toUpperCase();
    const nick = document.createElement('div'); nick.className = 'dark-nick'; nick.textContent = name;
    el.appendChild(av); el.appendChild(nick); layer.appendChild(el);
    return { login, name, el, x: 0, y: 0 };
  });

  // Случайные позиции без наложений
  const placeAll = () => {
    const W = field.clientWidth || 800, H = field.clientHeight || 500; const padX = 70, padTop = 45, padBottom = 70;
    const minD = Math.max(85, Math.min(150, Math.sqrt(W * H / people.length) * 0.6)); const pts = [];
    people.forEach((p) => {
      let best = null, bestD = -1;
      for (let i = 0; i < 80; i++) {
        const x = padX + Math.random() * (W - 2 * padX), y = padTop + Math.random() * (H - padTop - padBottom);
        const d = pts.length ? Math.min(...pts.map((q) => Math.hypot(q.x - x, q.y - y))) : Infinity;
        if (d >= minD) { best = { x, y }; break; } if (d > bestD) { bestD = d; best = { x, y }; }
      }
      pts.push(best); p.x = best.x; p.y = best.y; p.el.style.left = best.x + 'px'; p.el.style.top = best.y + 'px';
    });
  };
  placeAll();

  // Прицел ходит за мышкой
  const onMove = (e) => { const r = field.getBoundingClientRect(); cross.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`; cross.style.opacity = '1'; };
  const onLeave = () => { cross.style.opacity = '0'; };
  field.addEventListener('mousemove', onMove); field.addEventListener('mouseleave', onLeave);

  // Иногда в темноте мерцают чьи-то глаза
  const ambient = setInterval(() => {
    if (!alive() || field.classList.contains('lit') || field.classList.contains('done')) return;
    const p = people[Math.floor(Math.random() * people.length)];
    const e = document.createElement('div'); e.className = 'dark-eyes'; e.style.left = p.x + 'px'; e.style.top = (p.y - 5) + 'px';
    field.appendChild(e); setTimeout(() => e.remove(), 1300);
  }, 1200);
  const cleanup = () => { clearInterval(ambient); field.removeEventListener('mousemove', onMove); field.removeEventListener('mouseleave', onLeave); field.onclick = null; };

  const HIT = 50;   // радиус попадания (px) от центра аватарки
  let winner = null; let shotsFired = 0;
  setHeader('🔦 Целься мышкой и стреляй!', true);
  while (!winner) {
    const shot = await new Promise((resolve) => {
      let done = false; let poll = null;
      const finish = (v) => { if (done) return; done = true; clearInterval(poll); field.onclick = null; resolve(v); };
      field.onclick = (e) => { const r = field.getBoundingClientRect(); finish({ x: e.clientX - r.left, y: e.clientY - r.top }); };
      poll = setInterval(() => { if (!alive()) finish(null); }, 150);
    });
    if (!shot || !alive()) { cleanup(); return null; }
    shotsFired++;
    field.querySelectorAll('.dark-eyes').forEach((e) => e.remove());

    // Вспышка выстрела: свет из точки попадания на секунду освещает всех
    const burst = document.createElement('div'); burst.className = 'dark-burst'; burst.style.left = shot.x + 'px'; burst.style.top = shot.y + 'px';
    field.appendChild(burst); setTimeout(() => burst.remove(), 700);
    field.style.setProperty('--fx', shot.x + 'px'); field.style.setProperty('--fy', shot.y + 'px');
    field.classList.remove('lit'); void field.offsetWidth; field.classList.add('lit');
    field.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-4px,3px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'translate(0,0)' }], { duration: 220 });

    const hit = people.map((p) => ({ p, d: Math.hypot(p.x - shot.x, p.y - shot.y) })).filter((o) => o.d <= HIT).sort((a, b) => a.d - b.d)[0];
    if (hit) { winner = hit.p; break; }

    // Промах — все перебегают в темноте
    setHeader('💨 Промах! Все перебегают…');
    if (!(await wait(1400))) { cleanup(); return null; }
    field.classList.remove('lit');
    placeAll();
    if (!(await wait(250))) { cleanup(); return null; }
    setHeader(shotsFired >= 3 ? '🔦 Ещё попытка! Следи за глазами в темноте' : '🔦 Ещё выстрел!', true);
  }

  // Попадание
  cleanup(); cross.style.opacity = '0';
  field.style.setProperty('--fx', winner.x + 'px'); field.style.setProperty('--fy', winner.y + 'px');
  winner.el.classList.add('hit'); field.classList.add('done');
  setHeader('🎯 Попадание: ' + winner.name);
  try { burstConfetti(field, winner.x, winner.y, 36); } catch (e) {}
  if (!(await wait(2300))) return null;
  return winner.login;
}

async function showDarkShot(pool) {
  clearWinnerTimer(); state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  const pickedLogin = await playDarkShot(pool);
  const abort = () => { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinDark.hidden = true; state.currentWinner = null; state.isSpinning = false; };
  if (spinCancel || !pickedLogin) { abort(); return; }
  state.currentWinner = pickedLogin; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(pickedLogin) || pickedLogin;
  els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinDark.hidden = true; state.isSpinning = false;
  fillWinnerInfo(pickedLogin);
}

/* === ПОДАРКИ САНТЫ: сани пролетают над полем и сбрасывают разные подарки, стример кликает по любому === */
let santaRunId = 0;
const SANTA_MAX_GIFTS = 24;
function santaShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Подарок номер i: цвет, форма и узор подобраны так, что все 24 различаются
function santaGiftSvg(i) {
  const colors = ['#e63946', '#2a9d4a', '#2563eb', '#8b3fd1', '#f4a21f', '#e0488b', '#0fa3a3', '#a3262f', '#1d3f8f', '#5aa31f', '#d9541e', '#4b4f63'];
  const color = colors[i % 12], ribbon = ['#ffe066', '#ffffff', '#ff5a5a', '#7ee0ff'][(i + Math.floor(i / 4)) % 4];
  const shape = ['square', 'wide', 'tall', 'round'][(i + Math.floor(i / 12)) % 4];
  const [x, y, w, h] = { square: [18, 34, 64, 60], wide: [8, 48, 84, 46], tall: [27, 24, 46, 70], round: [16, 38, 68, 56] }[shape];
  const rx = shape === 'round' ? 24 : 5;
  const box = `x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"`;
  const bow = `M50 ${y} C30 ${y - 4} 22 ${y - 24} 36 ${y - 20} C45 ${y - 17} 49 ${y - 7} 50 ${y} C51 ${y - 7} 55 ${y - 17} 64 ${y - 20} C78 ${y - 24} 70 ${y - 4} 50 ${y}Z`;
  const dots = (fn) => [0.2, 0.8].map((fx) => [0.28, 0.72].map((fy) => fn(x + w * fx, y + h * fy)).join('')).join('');
  const pattern = [
    dots((px, py) => `<circle cx="${px}" cy="${py}" r="4.5" fill="#fff" opacity="0.75"/>`),
    [0.18, 0.76].map((fx) => `<rect x="${x + w * fx}" y="${y + 3}" width="5" height="${h - 6}" fill="#fff" opacity="0.5"/>`).join(''),
    dots((px, py) => `<path d="M${px - 5} ${py}h10M${px} ${py - 5}v10M${px - 4} ${py - 4}l8 8M${px - 4} ${py + 4}l8 -8" stroke="#fff" stroke-width="1.5" opacity="0.8"/>`),
    dots((px, py) => `<path d="M${px} ${py - 7}l6 7-6 7-6-7z" fill="#ffe9a8" opacity="0.85"/>`)
  ][(Math.floor(i / 3) + i) % 4];
  const lid = `x="${x - 3}" y="${y - 2}" width="${w + 6}" height="14" rx="4"`;
  const edge = 'stroke="rgba(0,0,0,0.35)" stroke-width="2"';
  const html = `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="95" rx="${w / 2 + 5}" ry="5" fill="rgba(30,60,110,0.28)"/>`
    + `<g class="santa-glow" fill="none" stroke="#ffcc33" stroke-linejoin="round"><rect ${box} stroke-width="11" opacity="0.45"/><path d="${bow}" stroke-width="11" opacity="0.45"/><rect ${box} stroke-width="5"/><path d="${bow}" stroke-width="5"/></g>`
    // внутренность и свет видны, когда крышка слетела
    + `<g class="santa-inside"><g class="santa-rays" style="transform-origin:50px ${y + 4}px">`
    + [...Array(12).keys()].map((k) => `<path d="M50 ${y + 4}L46 ${y - 46}L54 ${y - 46}Z" fill="#ffe27a" opacity="0.55" transform="rotate(${k * 30} 50 ${y + 4})"/>`).join('')
    + `</g><ellipse cx="50" cy="${y + 3}" rx="${w / 2 - 3}" ry="7" fill="#fff6bf"/></g>`
    + `<rect ${box} fill="${color}"/>${pattern}<rect x="45" y="${y}" width="10" height="${h}" fill="${ribbon}"/><rect x="${x}" y="${y + h * 0.42}" width="${w}" height="9" fill="${ribbon}"/>`
    + `<rect ${box} fill="none" ${edge}/>`
    + `<g class="santa-lid" style="transform-origin:50px ${y}px"><rect ${lid} fill="${color}"/><rect x="45" y="${y - 2}" width="10" height="14" fill="${ribbon}"/><rect ${lid} fill="rgba(255,255,255,0.18)" ${edge}/>`
    + `<path d="${bow}" fill="${ribbon}" ${edge} transform="translate(0 -2)"/></g></svg>`;
  return { html, bodyTop: y + 14, bodyHeight: h - 17, bodyLeft: x, bodyWidth: w };
}
// Открытие: подарок летит в центр, трясётся, крышка слетает, на самом подарке появляется ник
async function openSantaGift(stage, gift, name, alive, setHeader) {
  const el = gift.el, look = gift.look;
  setHeader('🎁 Открываем подарок…');
  stage.classList.remove('ready'); stage.classList.add('done'); el.classList.add('chosen');
  el.style.left = '50%'; el.style.top = '84%'; el.style.width = '34%';
  await sleep(850); if (!alive()) return false;
  el.classList.add('shaking');
  await sleep(1100); if (!alive()) return false;
  el.classList.remove('shaking'); el.classList.add('opened');
  try { burstConfetti(stage, stage.clientWidth / 2, stage.clientHeight * 0.55, 60); } catch (e) {}
  const tag = document.createElement('span'); tag.className = 'santa-nick';
  const text = document.createElement('span'); text.textContent = name; tag.appendChild(text);
  tag.style.left = (look.bodyLeft + 2) + '%'; tag.style.width = (look.bodyWidth - 4) + '%';
  tag.style.top = look.bodyTop + '%'; tag.style.height = look.bodyHeight + '%';
  el.appendChild(tag);
  // длинный ник уменьшаем; если и мелким не помещается в строку, переносим на несколько строк
  let size = Math.round(el.clientWidth * 0.12);
  const tooBig = () => text.scrollWidth > text.clientWidth + 1 || text.offsetWidth > tag.clientWidth || text.offsetHeight > tag.clientHeight;
  text.style.fontSize = size + 'px';
  while (size > el.clientWidth * 0.07 && tooBig()) text.style.fontSize = (--size) + 'px';
  if (tooBig()) { text.classList.add('wrap'); while (size > 11 && tooBig()) text.style.fontSize = (--size) + 'px'; }
  setHeader('🎉 В подарке: ' + name);
  await sleep(3200);
  return alive();
}
async function playSanta(pool, runId) {
  const alive = () => runId === santaRunId && !spinCancel;
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-santa'), stage = document.getElementById('santa-stage');
  const layer = document.getElementById('santa-gifts'), sleigh = document.getElementById('santa-sleigh'), header = document.getElementById('santa-header');
  const setHeader = (t, pick) => { header.textContent = t; header.classList.toggle('pick', !!pick); };
  layer.innerHTML = ''; stage.classList.remove('ready', 'done', 'revealed'); view.hidden = false;
  
  const all = santaShuffle([...new Set(pool)]);
  const logins = all.slice(0, SANTA_MAX_GIFTS), n = logins.length;
  if (!n) return null;
  const rows = n <= 6 ? 1 : n <= 14 ? 2 : 3, cols = Math.ceil(n / rows);
  const looks = santaShuffle([...Array(SANTA_MAX_GIFTS).keys()]);
  const gifts = logins.map((login, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const x = 8 + 84 * (col + 0.5) / cols + (rows > 1 ? (row - (rows - 1) / 2) * 2.5 : 0);
    const y = rows === 1 ? 78 : rows === 2 ? 66 + row * 22 : 59 + row * 17;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'santa-gift'; el.disabled = true;
    const look = santaGiftSvg(looks[i]);
    el.setAttribute('aria-label', 'Подарок ' + (i + 1)); el.innerHTML = look.html;
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.zIndex = String(row + 1); el.style.visibility = 'hidden';
    layer.appendChild(el);
    return { login, el, x, y, look };
  });

  // Пролёт саней слева направо; подарок падает, когда сани оказываются над ним
  setHeader(all.length > n ? `🎅 Санта летит · подарков ${n} на случайных ${n} из ${all.length}` : '🎅 Санта сбрасывает подарки…');
  const FLIGHT = 8000, FROM = -20, TO = 132, SKY = 25, DROP = 12;   // DROP: сани позади центра упряжки, в % сцены
  sleigh.style.visibility = 'visible';
  sleigh.animate([{ left: FROM + '%' }, { left: TO + '%' }], { duration: FLIGHT, easing: 'linear', fill: 'forwards' });
  const start = performance.now();
  const queue = [...gifts].sort((a, b) => a.x - b.x);
  for (const g of queue) {
    const dropAt = FLIGHT * (g.x + DROP - FROM) / (TO - FROM);
    await sleep(Math.max(0, dropAt - (performance.now() - start)));
    if (!alive()) return null;
    g.el.style.visibility = 'visible';
    g.el.animate([
      { top: SKY + '%', transform: 'translate(-50%, -80%) rotate(-25deg) scale(0.5)' },
      { top: g.y + '%', transform: 'translate(-50%, -80%) rotate(0deg) scale(1)', offset: 0.82 },
      { top: (g.y - 3) + '%', transform: 'translate(-50%, -80%) rotate(4deg) scale(1)', offset: 0.91 },
      { top: g.y + '%', transform: 'translate(-50%, -80%) rotate(0deg) scale(1)' }
    ], { duration: 1100, easing: 'ease-in' });
  }
  await sleep(Math.max(1200, FLIGHT - (performance.now() - start)));
  if (!alive()) return null;
  sleigh.style.visibility = 'hidden';

  stage.classList.add('ready'); gifts.forEach((g) => { g.el.disabled = false; });
  setHeader('🎁 Выберите любой подарок', true);
  const chosen = await new Promise((resolve) => {
    const poll = setInterval(() => { if (!alive()) { clearInterval(poll); resolve(null); } }, 150);
    gifts.forEach((g) => { g.el.onclick = () => { clearInterval(poll); resolve(g); }; });
  });
  gifts.forEach((g) => { g.el.onclick = null; g.el.disabled = true; });
  if (!chosen || !alive()) return null;

  const name = state.users.get(chosen.login) || chosen.login;
  if (!(await openSantaGift(stage, chosen, name, alive, setHeader))) return null;
  if (gifts.length > 1) {
    await revealSantaGifts(stage, layer, gifts, chosen, name, alive, setHeader);
    if (!alive()) return null;
  }
  return chosen.login;
}
// После выбора: выбранный подарок возвращается на место, открываются остальные,
// и стример видит, кто где был. Дальше — по кнопке.
async function revealSantaGifts(stage, layer, gifts, chosen, name, alive, setHeader) {
  const cols = Math.ceil(gifts.length / (gifts.length <= 6 ? 1 : gifts.length <= 14 ? 2 : 3));
  const c = chosen.el;
  c.querySelector('.santa-nick').remove();
  c.classList.remove('opened'); c.classList.add('chosen-back');
  c.style.left = chosen.x + '%'; c.style.top = chosen.y + '%'; c.style.width = '';
  setHeader('👀 А вот кто был в других подарках…');
  await sleep(900); if (!alive()) return;
  stage.classList.add('revealed');
  const label = (g, isWinner) => {
    const tag = document.createElement('div'); tag.className = 'santa-tag' + (isWinner ? ' win' : '');
    tag.textContent = isWinner ? '🏆 ' + name : (state.users.get(g.login) || g.login);
    tag.style.left = g.x + '%'; tag.style.top = g.y + '%'; tag.style.maxWidth = Math.min(18, 84 / cols) + '%';
    layer.appendChild(tag);
  };
  label(chosen, true);
  for (const g of gifts.filter((x) => x !== chosen).sort((a, b) => a.x - b.x)) {
    g.el.classList.add('peek'); label(g, false);
    await sleep(Math.min(180, 1800 / gifts.length)); if (!alive()) return;
  }
  setHeader('🎉 Победитель: ' + name);
  await new Promise((resolve) => {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn-primary santa-next'; btn.textContent = 'Дальше →';
    const finish = () => { clearInterval(poll); btn.remove(); resolve(); };
    const poll = setInterval(() => { if (!alive()) finish(); }, 150);
    btn.onclick = finish;
    layer.appendChild(btn);
  });
}
async function showSanta(pool) {
  const runId = ++santaRunId;
  clearWinnerTimer(); state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  const login = await playSanta(pool, runId);
  if (runId !== santaRunId) return;   // уже запущена новая игра
  const view = document.getElementById('spin-santa');
  if (spinCancel || !login) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; view.hidden = true; state.isSpinning = false; return; }
  state.currentWinner = login; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(login) || login;
  els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; view.hidden = true; state.isSpinning = false;
  fillWinnerInfo(login);
}

/* === ПОСЛЕДНИЙ СНЕГОВИК: луч солнца растапливает снеговиков по одному, выживший побеждает === */
let snowRunId = 0;
const SNOW_MAX = 24;
function snowmanSvg(i) {
  const colors = ['#d62828', '#2563eb', '#2a9d4a', '#8b3fd1', '#f08c00', '#e0488b', '#0b8f8f', '#495057'];
  const hat = colors[i % 8], scarf = colors[(i + 3) % 8];
  const hats = [
    `<rect x="33" y="4" width="34" height="24" rx="3" fill="${hat}"/><rect x="24" y="25" width="52" height="7" rx="3" fill="${hat}"/><rect x="33" y="18" width="34" height="6" fill="#ffd43b"/>`,   // цилиндр
    `<path d="M29 31Q34 2 62 6L80 24Q66 18 70 31Z" fill="${hat}"/><rect x="27" y="26" width="46" height="8" rx="4" fill="#fff" stroke="#c5d4e8"/><circle cx="80" cy="25" r="6" fill="#fff" stroke="#c5d4e8"/>`,   // колпак
    `<path d="M29 31Q30 8 50 8T71 31Z" fill="${hat}"/><rect x="27" y="26" width="46" height="8" rx="4" fill="${scarf}"/><circle cx="50" cy="7" r="7" fill="#fff" stroke="#c5d4e8"/>`,   // шапка с помпоном
    `<path d="M33 30L36 8H64L67 30Z" fill="#9aa5b1"/><ellipse cx="50" cy="8" rx="14" ry="4" fill="#c3ccd6"/><path d="M31 29h38" stroke="#6b7682" stroke-width="4"/>`   // ведро
  ];
  const snow = 'fill="#fff" stroke="#a9c0de" stroke-width="2"';
  return `<svg viewBox="0 0 100 140"><ellipse class="snow-puddle" cx="50" cy="132" rx="46" ry="8" fill="#7fbdf0"/>`
    + `<g class="snow-body"><path d="M26 82L6 66M13 72L8 78M74 82L94 66M87 72L92 78" stroke="#6b4423" stroke-width="4" stroke-linecap="round" fill="none"/>`
    + `<circle cx="50" cy="108" r="27" ${snow}/><circle cx="50" cy="75" r="21" ${snow}/><circle cx="50" cy="46" r="18" ${snow}/>`
    + `<circle cx="43" cy="42" r="2.8" fill="#222"/><circle cx="57" cy="42" r="2.8" fill="#222"/><path d="M50 47L69 51L50 54Z" fill="#ff8c1a"/><path d="M41 55Q50 61 59 55" stroke="#222" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    + `<path d="M33 60Q50 70 67 60L68 68Q50 79 32 68Z" fill="${scarf}"/><path d="M59 70l8 20-10 3-6-20z" fill="${scarf}"/>`
    + `<g fill="#333"><circle cx="45" cy="80" r="3"/><circle cx="45" cy="92" r="3"/><circle cx="46" cy="108" r="3"/></g></g>`
    + `<g class="snow-hat">${hats[Math.floor(i / 2) % 4]}</g></svg>`;
}
async function playSnowman(pool, runId) {
  const alive = () => runId === snowRunId && !spinCancel;
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-snow'), stage = document.getElementById('snow-stage');
  const layer = document.getElementById('snow-men'), header = document.getElementById('snow-header');
  const ray = document.getElementById('snow-ray'), spot = document.getElementById('snow-spot');
  const beamOff = () => { ray.setAttribute('points', '0,0 0,0 0,0'); spot.setAttribute('cx', '-200'); spot.setAttribute('cy', '-200'); };
  layer.innerHTML = ''; beamOff(); view.hidden = false;

  const all = santaShuffle([...new Set(pool)]);
  const logins = all.slice(0, SNOW_MAX), n = logins.length;
  if (!n) return null;
  const rows = n <= 7 ? 1 : n <= 16 ? 2 : 3, cols = Math.ceil(n / rows);
  const cell = Math.min(16, 88 / cols), size = rows === 1 ? Math.min(12, cell) : rows === 2 ? 9 : 7.6;
  const looks = santaShuffle([...Array(SNOW_MAX).keys()]);
  const men = logins.map((login, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const x = 50 + (col - (cols - 1) / 2) * cell + (rows > 1 ? (row - (rows - 1) / 2) * 1.6 : 0);
    const y = rows === 1 ? 88 : rows === 2 ? 68 + row * 29 : 53 + row * 23;   // нижний край (под табличкой)
    const el = document.createElement('div'); el.className = 'snow-man';
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.width = (cell - 0.4) + '%'; el.style.zIndex = String(row + 1);
    el.innerHTML = snowmanSvg(looks[i]);
    el.firstChild.style.width = Math.min(100, size / (cell - 0.4) * 100) + '%';
    const tag = document.createElement('span'); tag.className = 'snow-name'; tag.textContent = state.users.get(login) || login; tag.title = tag.textContent;
    el.appendChild(tag); layer.appendChild(el);
    return { login, el, x, y };
  });

  // Луч: плавно переезжает от одного снеговика к другому (без метаний)
  const SUN_X = 1490, SUN_Y = 100;
  let beam = null;   // текущая точка луча на поляне
  const drawBeam = (x, y) => {
    ray.setAttribute('points', `${SUN_X},${SUN_Y} ${x - 75},${y} ${x + 75},${y}`);
    spot.setAttribute('cx', x); spot.setAttribute('cy', y); beam = { x, y };
  };
  const target = (m) => ({ x: m.x * 16, y: (m.y - 7) * 9 });
  const glideTo = (m, ms) => new Promise((resolve) => {
    const to = target(m);
    if (!beam) { drawBeam(to.x, to.y); resolve(); return; }
    const from = { ...beam }, t0 = performance.now();
    const step = (now) => {
      if (!alive()) { resolve(); return; }
      const t = Math.min((now - t0) / ms, 1), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      drawBeam(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });

  let left = [...men];
  header.textContent = all.length > n ? `⛄ Играют случайные ${n} из ${all.length}` : '⛄ Выглянуло солнце…';
  await sleep(1200); if (!alive()) return null;

  // Вся игра ~15 с при любом количестве: время одного таяния делится на число снеговиков
  const per = Math.max(700, Math.min(2200, 15000 / Math.max(1, n - 1)));
  while (left.length > 1) {
    const final = left.length === 2;
    header.textContent = final ? '🔥 Финал! Кто растает?' : `☀️ Осталось снеговиков: ${left.length}`;
    const victim = left[secureRandomInt(left.length)];   // кто растает — равновероятно
    const t = final ? Math.max(per, 1800) : per;
    // 1) луч переезжает к снеговику, 2) греет его (дрожит), 3) снеговик тает
    await glideTo(victim, t * 0.35); if (!alive()) return null;
    victim.el.classList.add('aimed');
    await sleep(t * (final ? 0.45 : 0.3)); if (!alive()) return null;
    victim.el.style.setProperty('--melt', Math.round(Math.min(900, t * 0.45)) + 'ms');
    victim.el.classList.add('melted'); victim.el.classList.remove('aimed');
    left = left.filter((m) => m !== victim);
    await sleep(t * (final ? 0.35 : 0.35)); if (!alive()) return null;
  }

  const winner = left[0], name = state.users.get(winner.login) || winner.login;
  beamOff(); winner.el.classList.remove('aimed'); winner.el.classList.add('winner');
  winner.el.style.left = '50%'; winner.el.style.top = '88%';
  header.textContent = '🏆 Последний снеговик: ' + name;
  for (let k = 0; k < 3; k++) {
    try { burstConfetti(stage, stage.clientWidth * (0.25 + 0.25 * k), stage.clientHeight * (k % 2 ? 0.3 : 0.45), 40); } catch (e) {}
    await sleep(700); if (!alive()) return null;
  }
  return winner.login;
}
async function showSnowman(pool) {
  const runId = ++snowRunId;
  clearWinnerTimer(); state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  const login = await playSnowman(pool, runId);
  if (runId !== snowRunId) return;   // уже запущена новая игра
  const view = document.getElementById('spin-snow');
  if (spinCancel || !login) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; view.hidden = true; state.isSpinning = false; return; }
  state.currentWinner = login; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(login) || login;
  els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; view.hidden = true; state.isSpinning = false;
  fillWinnerInfo(login);
}

/* === ГОНКА НА САНКАХ: отсчёт, участники съезжают с горы, обгоняют друг друга, первый на финише — победитель === */
let sledRunId = 0;
const SLED_MAX = 8;
function sledSvg(color) {
  return `<svg viewBox="0 0 120 46"><path d="M14 12 H92 Q100 12 100 20 V24 H14 Z" fill="${color}" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>`
    + `<path d="M14 18 H100" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>`
    + `<path d="M28 24 V37 M86 24 V37" stroke="#c9d3df" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="M6 38 H102 Q118 38 116 22 Q114 14 108 18" stroke="#c9d3df" stroke-width="5" fill="none" stroke-linecap="round"/>`
    + `<path d="M100 20 Q112 6 118 12" stroke="#8a5a2b" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
}
async function playSledRace(pool, winnerLogin, winnerName) {
  const runId = ++sledRunId;
  const alive = () => runId === sledRunId && !spinCancel;
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-sled'), stage = document.getElementById('sled-stage');
  const lanesEl = document.getElementById('sled-lanes'), header = document.getElementById('sled-header');
  const countEl = document.getElementById('sled-count'), banner = document.getElementById('sled-banner');
  lanesEl.innerHTML = ''; banner.classList.remove('show'); banner.textContent = ''; countEl.className = 'sled-count';
  view.hidden = false; await sleep(50);
  if (!alive()) return;

  // До 8 саней, победитель обязательно среди них, дорожки — в случайном порядке
  let logins = [...new Set(pool)].filter((l) => l !== winnerLogin);
  for (let i = logins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [logins[i], logins[j]] = [logins[j], logins[i]]; }
  logins = [winnerLogin, ...logins.slice(0, SLED_MAX - 1)];
  for (let i = logins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [logins[i], logins[j]] = [logins[j], logins[i]]; }
  const n = logins.length;
  header.textContent = '🛷 Гонка на санках · участников: ' + n;

  const START = 8, FINISH = 88.2;          // % ширины: линия старта и финиша
  const TOP = 33, BOTTOM = 96;             // % высоты: где лежат дорожки
  const laneH = Math.min(16, (BOTTOM - TOP) / n);
  const top0 = TOP + ((BOTTOM - TOP) - laneH * n) / 2;
  const lanePx = stage.clientHeight * laneH / 100;
  const colors = ['#e63946', '#2563eb', '#2a9d4a', '#f59e0b', '#8b3fd1', '#e0488b', '#0fa3a3', '#d9541e'];

  // Время до финиша: победитель быстрее всех, второй — совсем чуть-чуть позади
  const D = 7200;
  const racers = logins.map((login, i) => {
    const name = state.users.get(login) || login;
    const isW = login === winnerLogin;
    const lane = document.createElement('div'); lane.className = 'sled-lane'; lane.style.top = (top0 + laneH * i) + '%'; lanesEl.appendChild(lane);
    const el = document.createElement('div'); el.className = 'sled-racer';
    el.style.top = (top0 + laneH * (i + 0.55)) + '%'; el.style.left = START + '%'; el.style.zIndex = String(3 + i);
    const nm = document.createElement('div'); nm.className = 'sled-name'; nm.textContent = name; nm.title = name;
    nm.style.fontSize = Math.max(10, Math.min(16, lanePx * 0.2)) + 'px';
    const rideW = Math.min(150, lanePx * 1.35);
    const ride = document.createElement('div'); ride.className = 'sled-ride'; ride.style.width = rideW + 'px'; ride.style.marginTop = (rideW * 0.17) + 'px';
    ride.innerHTML = sledSvg(colors[i % colors.length]);
    const av = document.createElement('div'); av.className = 'sled-av'; av.style.background = avatarGradient(login);
    av.style.width = (rideW * 0.3) + 'px'; av.style.fontSize = Math.max(10, lanePx * 0.18) + 'px';
    av.textContent = (name || '?').charAt(0).toUpperCase(); ride.appendChild(av);
    const place = document.createElement('div'); place.className = 'sled-place'; place.style.fontSize = Math.max(10, lanePx * 0.16) + 'px'; ride.appendChild(place);
    el.append(nm, ride); lanesEl.appendChild(el);
    return { login, name, el, place, isW, T: 0, cps: [] };
  });
  const others = racers.filter((r) => !r.isW);
  others.forEach((r, k) => { r.T = D + (k === 0 ? 220 + Math.random() * 280 : 600 + Math.random() * 2200); });
  racers.find((r) => r.isW).T = D;

  // Каждый заезд делим на 6 отрезков с разной скоростью — так получаются обгоны.
  // Победитель чаще всего стартует медленно и разгоняется к финишу.
  const K = 6;
  racers.forEach((r) => {
    let w = Array.from({ length: K }, () => 0.65 + Math.random() * 0.7);
    if (r.isW && Math.random() < 0.7) w.sort((a, b) => b - a);
    else if (!r.isW && Math.random() < 0.5) w.sort((a, b) => a - b);   // кто-то вырывается вперёд и выдыхается
    const sum = w.reduce((s, x) => s + x, 0); let acc = 0;
    r.cps = w.map((x) => (acc += x / sum * r.T));
  });
  const progress = (r, t) => {
    if (t >= r.T) return 1;
    let prev = 0;
    for (let k = 0; k < K; k++) { if (t < r.cps[k]) return (k + (t - prev) / (r.cps[k] - prev)) / K; prev = r.cps[k]; }
    return 1;
  };

  // Отсчёт 3-2-1
  for (const txt of ['3', '2', '1', 'СТАРТ!']) {
    countEl.textContent = txt; countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop');
    await sleep(txt === 'СТАРТ!' ? 250 : 520); if (!alive()) return;
  }
  racers.forEach((r) => r.el.classList.add('moving'));

  // Заезд
  let finishedCount = 0;
  await new Promise((resolve) => {
    const t0 = performance.now(); let lastHeader = 0; let doneAt = 0;
    const frame = (now) => {
      if (!alive()) { resolve(); return; }
      const t = now - t0;
      let leader = null, best = -1;
      racers.forEach((r) => {
        const p = progress(r, t);
        // после финиша сани по инерции проезжают ещё чуть-чуть
        const x = p < 1 ? START + (FINISH - START) * p : FINISH + 4 * (1 - Math.exp(-(t - r.T) / 500));
        r.el.style.left = x + '%';
        if (p >= 1 && !r.done) {
          r.done = true; finishedCount++; r.place.textContent = String(finishedCount);
          r.el.classList.add('finished'); r.el.classList.remove('moving', 'lead');
          if (r.isW) {
            r.el.classList.add('winner'); doneAt = t;
            header.textContent = '🏁 Финиш! Первым пришёл: ' + r.name;
            banner.textContent = '🏆 ' + (winnerName || r.name); void banner.offsetWidth; banner.classList.add('show');
            try { burstConfetti(stage, stage.clientWidth * FINISH / 100, r.el.offsetTop, 44); } catch (e) {}
          }
        }
        if (!r.done && p > best) { best = p; leader = r; }
      });
      if (!doneAt && now - lastHeader > 150 && leader) {
        lastHeader = now; racers.forEach((r) => r.el.classList.toggle('lead', r === leader));
        header.textContent = '🛷 Лидирует: ' + leader.name;
      }
      if (doneAt && t - doneAt > 1400) { racers.forEach((r) => { if (!r.isW) r.el.classList.add('loser'); r.el.classList.remove('moving'); }); resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  if (!alive()) return;
  await sleep(1600); if (!alive()) return;
  view.hidden = true;
}

/* =========================================================
   ЁЛКА — люди выходят из-за ёлки и водят хоровод, кто остановился по центру — победил
   ========================================================= */
let xmasRunId = 0;   // номер запуска: закрыли игру и запустили заново — старый запуск сам останавливается
async function playChristmas(pool, winnerLogin, winnerName) {
  const runId = ++xmasRunId;
  const alive = () => runId === xmasRunId && !spinCancel;
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  els.spinChristmas.hidden = false;
  await sleep(50); if (!alive()) return;

  const container = document.getElementById('christmas-scene');
  if (!container) { els.spinChristmas.hidden = true; return; }
  container.innerHTML = '';

  // Участники: победитель + до 11 случайных
  let list = [...new Set(pool)];
  if (!list.includes(winnerLogin)) list.push(winnerLogin);
  if (list.length > 12) {
    const others = list.filter((l) => l !== winnerLogin);
    for (let i = others.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
    list = [winnerLogin, ...others.slice(0, 11)];
  }
  for (let i = list.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  const N = list.length;

  // ---- сцена ----
  const ring = document.createElement('div'); ring.className = 'xmas-ring'; container.appendChild(ring);
  const snow = document.createElement('div'); snow.className = 'xmas-snow';
  for (let i = 0; i < 34; i++) {
    const s = document.createElement('span'); s.textContent = '❄';
    s.style.left = (secureRandomInt(100)) + '%';
    s.style.fontSize = (8 + secureRandomInt(12)) + 'px';
    s.style.animationDuration = (5 + secureRandomInt(60) / 10) + 's';
    s.style.animationDelay = (-secureRandomInt(80) / 10) + 's';
    snow.appendChild(s);
  }
  container.appendChild(snow);

  const lights = [[100,24,'a'],[84,60,'b'],[118,66,'c'],[70,104,'a'],[104,98,'b'],[132,108,'c'],[56,142,'b'],[88,150,'c'],[122,144,'a'],[148,150,'b'],
    [40,196,'c'],[74,200,'a'],[106,188,'b'],[138,198,'c'],[166,204,'a'],[26,250,'a'],[60,254,'b'],[96,246,'c'],[132,254,'a'],[168,250,'b']];
  const tree = document.createElement('div'); tree.className = 'xmas-tree';
  tree.innerHTML = `
    <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="xmasTreeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2f9e5a"/><stop offset="1" stop-color="#0f5a33"/>
        </linearGradient>
        <radialGradient id="xmasStarGlow"><stop offset="0" stop-color="#fff3a0" stop-opacity=".9"/><stop offset="1" stop-color="#fff3a0" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="88" y="268" width="24" height="28" rx="3" fill="#6b4226"/>
      <polygon points="100,160 8,272 192,272" fill="url(#xmasTreeGrad)"/>
      <polygon points="100,115 22,215 178,215" fill="url(#xmasTreeGrad)"/>
      <polygon points="100,70 36,160 164,160" fill="url(#xmasTreeGrad)"/>
      <polygon points="100,30 52,105 148,105" fill="url(#xmasTreeGrad)"/>
      <path d="M20,236 Q60,262 100,240 T180,236" fill="none" stroke="#ffd34e" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      <path d="M38,182 Q70,206 100,186 T162,182" fill="none" stroke="#ffd34e" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      <path d="M58,128 Q80,148 100,132 T142,128" fill="none" stroke="#ffd34e" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      <path d="M74,76 Q88,90 100,80 T126,76" fill="none" stroke="#ffd34e" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>
      ${lights.map(([x, y, c]) => `<circle class="xl xl-${c}" cx="${x}" cy="${y}" r="5"/>`).join('')}
      <circle cx="100" cy="14" r="26" fill="url(#xmasStarGlow)" class="xmas-star-glow"/>
      <polygon class="xmas-star" points="100,0 105,11 117,12 108,20 111,32 100,26 89,32 92,20 83,12 95,11" fill="#ffe14d" stroke="#ffb300" stroke-width="1.2"/>
    </svg>`;
  container.appendChild(tree);

  const spot = document.createElement('div'); spot.className = 'xmas-spot'; container.appendChild(spot);

  // ---- человечки ----
  const COATS = ['#d63a4a', '#2f7de1', '#e0892b', '#8a4fd6', '#1fa37a', '#d6479c', '#3aa7c9', '#c9b21f'];
  const HATS = ['#ffffff', '#ffd34e', '#ff6b6b', '#5ac8fa', '#a8e063'];
  const SKINS = ['#ffd9b8', '#f2bf92', '#d9a073', '#b97c52'];
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const personSvg = (coat, hat, scarf, skin) => `
    <svg viewBox="0 0 60 104" class="xmas-svg">
      <g class="xp-leg xp-leg-l"><rect x="19" y="66" width="10" height="28" rx="4" fill="#2b3550"/><rect x="16" y="90" width="15" height="10" rx="5" fill="#3a2a22"/></g>
      <g class="xp-leg xp-leg-r"><rect x="31" y="66" width="10" height="28" rx="4" fill="#2b3550"/><rect x="29" y="90" width="15" height="10" rx="5" fill="#3a2a22"/></g>
      <g class="xp-arm xp-arm-l"><rect x="7" y="41" width="9" height="27" rx="4.5" fill="${coat}"/><circle cx="11.5" cy="70" r="5" fill="#f4f4f4"/></g>
      <g class="xp-arm xp-arm-r"><rect x="44" y="41" width="9" height="27" rx="4.5" fill="${coat}"/><circle cx="48.5" cy="70" r="5" fill="#f4f4f4"/></g>
      <rect x="13" y="38" width="34" height="34" rx="11" fill="${coat}"/>
      <rect x="13" y="58" width="34" height="4" fill="rgba(0,0,0,.28)"/>
      <circle cx="30" cy="48" r="1.7" fill="rgba(255,255,255,.75)"/><circle cx="30" cy="66" r="1.7" fill="rgba(255,255,255,.75)"/>
      <rect x="17" y="35" width="26" height="8" rx="4" fill="${scarf}"/>
      <rect x="36" y="38" width="7" height="20" rx="3" fill="${scarf}" transform="rotate(-8 39 38)"/>
      <circle cx="30" cy="25" r="13" fill="${skin}"/>
      <circle cx="25.5" cy="25" r="1.7" fill="#2a2a2a"/><circle cx="34.5" cy="25" r="1.7" fill="#2a2a2a"/>
      <circle cx="22.5" cy="29.5" r="2.4" fill="rgba(255,90,90,.35)"/><circle cx="37.5" cy="29.5" r="2.4" fill="rgba(255,90,90,.35)"/>
      <path d="M25.5 30 Q30 34.5 34.5 30" fill="none" stroke="#7a3b2e" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M16.5 22 Q17 6 30 6 Q43 6 43.5 22 Z" fill="${coat}"/>
      <rect x="16" y="18" width="28" height="7" rx="3.5" fill="${hat}"/>
      <circle cx="30" cy="5.5" r="4.2" fill="${hat}"/>
    </svg>`;

  // особые модели для отдельных ников
  const SPECIAL_SVG = {
    eneeergyshow: () => `
    <svg viewBox="0 0 60 104" class="xmas-svg">
      <g class="xp-leg xp-leg-l"><rect x="19" y="66" width="10" height="28" rx="4" fill="#b3202e"/><rect x="16" y="89" width="15" height="11" rx="5" fill="#161616"/></g>
      <g class="xp-leg xp-leg-r"><rect x="31" y="66" width="10" height="28" rx="4" fill="#b3202e"/><rect x="29" y="89" width="15" height="11" rx="5" fill="#161616"/></g>
      <g class="xp-arm xp-arm-l"><rect x="7" y="41" width="9" height="27" rx="4.5" fill="#d3202f"/><rect x="7" y="62" width="9" height="4" fill="#fff"/><circle cx="11.5" cy="70" r="5" fill="#161616"/></g>
      <g class="xp-arm xp-arm-r"><rect x="44" y="41" width="9" height="27" rx="4.5" fill="#d3202f"/><rect x="44" y="62" width="9" height="4" fill="#fff"/><circle cx="48.5" cy="70" r="5" fill="#161616"/></g>
      <rect x="11" y="38" width="38" height="36" rx="12" fill="#d3202f"/>
      <rect x="27" y="40" width="6" height="34" fill="#fff"/>
      <rect x="11" y="57" width="38" height="6" fill="#161616"/><rect x="26" y="56" width="8" height="8" rx="1.5" fill="#ffc933"/>
      <circle cx="30" cy="25" r="13" fill="#ffd2b0"/>
      <circle cx="25.5" cy="23" r="1.7" fill="#222"/><circle cx="34.5" cy="23" r="1.7" fill="#222"/>
      <circle cx="30" cy="27" r="2.4" fill="#f09a86"/>
      <path d="M15 27 Q16 44 30 46 Q44 44 45 27 Q40 33 30 32 Q20 33 15 27 Z" fill="#fff"/>
      <path d="M25 32 Q30 36 35 32" fill="none" stroke="#a5503d" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M15.5 20 Q17 3 30 3 Q43 3 44.5 20 Z" fill="#d3202f"/>
      <rect x="14" y="16" width="32" height="8" rx="4" fill="#fff"/>
      <circle cx="44" cy="8" r="5" fill="#fff"/>
    </svg>`,
    nrg_bain_ua: () => `
    <svg viewBox="0 0 60 104" class="xmas-svg">
      <g class="xp-leg xp-leg-l"><rect x="21" y="72" width="8" height="22" rx="4" fill="#eaf4ff"/><rect x="18" y="90" width="13" height="10" rx="5" fill="#ffffff" stroke="#9cc7ee" stroke-width="1"/></g>
      <g class="xp-leg xp-leg-r"><rect x="31" y="72" width="8" height="22" rx="4" fill="#eaf4ff"/><rect x="29" y="90" width="13" height="10" rx="5" fill="#ffffff" stroke="#9cc7ee" stroke-width="1"/></g>
      <path d="M44 28 Q58 50 54 76 Q50 84 47 76 Q49 52 41 36 Z" fill="#e8c27a"/>
      <g class="xp-arm xp-arm-l"><rect x="7" y="41" width="9" height="27" rx="4.5" fill="#6fb6ff"/><rect x="7" y="62" width="9" height="4" fill="#fff"/><circle cx="11.5" cy="70" r="5" fill="#fff"/></g>
      <g class="xp-arm xp-arm-r"><rect x="44" y="41" width="9" height="27" rx="4.5" fill="#6fb6ff"/><rect x="44" y="62" width="9" height="4" fill="#fff"/><circle cx="48.5" cy="70" r="5" fill="#fff"/></g>
      <path d="M17 38 H43 L50 84 H10 Z" fill="#6fb6ff"/>
      <path d="M10 80 H50 L50.5 86 H9.5 Z" fill="#fff"/>
      <rect x="17" y="55" width="26" height="4" fill="#3d86d6"/>
      <path d="M30 40 V84" stroke="#fff" stroke-width="3"/>
      <circle cx="30" cy="25" r="13" fill="#ffe0c8"/>
      <path d="M16.5 24 Q17 9 30 9 Q43 9 43.5 24 Q40 14 30 14 Q20 14 16.5 24 Z" fill="#e8c27a"/>
      <circle cx="25.5" cy="26" r="1.7" fill="#222"/><circle cx="34.5" cy="26" r="1.7" fill="#222"/>
      <circle cx="22.5" cy="30" r="2.4" fill="rgba(255,90,110,.4)"/><circle cx="37.5" cy="30" r="2.4" fill="rgba(255,90,110,.4)"/>
      <path d="M26 31 Q30 35 34 31" fill="none" stroke="#c0485a" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M17 15 L21 3 L25.5 11 L30 0 L34.5 11 L39 3 L43 15 Z" fill="#cfe9ff" stroke="#4a9be0" stroke-width="1.2"/>
      <circle cx="30" cy="9" r="2" fill="#fff"/>
    </svg>`,
    b0thot1: () => `
    <svg viewBox="0 0 60 104" class="xmas-svg">
      <g class="xp-leg xp-leg-l"></g><g class="xp-leg xp-leg-r"></g>
      <g class="xp-arm xp-arm-l"><rect x="3" y="52" width="26" height="3" rx="1.5" fill="#6b4226" transform="rotate(-20 29 53)"/><path d="M5 58 l-4 -4 M7 55 l-5 0" stroke="#6b4226" stroke-width="2" stroke-linecap="round"/></g>
      <g class="xp-arm xp-arm-r"><rect x="31" y="52" width="26" height="3" rx="1.5" fill="#6b4226" transform="rotate(20 31 53)"/><path d="M55 58 l4 -4 M53 55 l5 0" stroke="#6b4226" stroke-width="2" stroke-linecap="round"/></g>
      <ellipse cx="30" cy="84" rx="19" ry="17" fill="#fff" stroke="#c8dcf2" stroke-width="1.5"/>
      <ellipse cx="30" cy="58" rx="14.5" ry="14" fill="#fff" stroke="#c8dcf2" stroke-width="1.5"/>
      <circle cx="30" cy="57" r="1.8" fill="#333"/><circle cx="30" cy="64" r="1.8" fill="#333"/><circle cx="30" cy="80" r="2" fill="#333"/><circle cx="30" cy="89" r="2" fill="#333"/>
      <circle cx="30" cy="30" r="12" fill="#fff" stroke="#c8dcf2" stroke-width="1.5"/>
      <circle cx="25.5" cy="27" r="1.8" fill="#222"/><circle cx="34.5" cy="27" r="1.8" fill="#222"/>
      <path d="M30 30 L40 33 L30 35 Z" fill="#ff8a1f"/>
      <path d="M24 36 Q30 40 36 36" fill="none" stroke="#333" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1.5 2.5"/>
      <path d="M17 44 Q30 51 43 44 L43 48 Q30 55 17 48 Z" fill="#d63a4a"/>
      <rect x="37" y="46" width="6" height="14" rx="2" fill="#d63a4a" transform="rotate(-8 40 46)"/>
      <rect x="19" y="14" width="22" height="4" rx="1" fill="#222"/>
      <rect x="22" y="2" width="16" height="13" rx="2" fill="#222"/><rect x="22" y="10" width="16" height="3" fill="#d63a4a"/>
    </svg>`,
  };
  const normLogin = (s) => String(s || '').toLowerCase().replace(/^@/, '');

  const people = list.map((login, i) => {
    const h = hash(login);
    const coat = COATS[h % COATS.length];
    const hat = HATS[(h >>> 4) % HATS.length];
    const scarf = COATS[(h >>> 8) % COATS.length] === coat ? '#ffffff' : COATS[(h >>> 8) % COATS.length];
    const skin = SKINS[(h >>> 12) % SKINS.length];
    const el = document.createElement('div'); el.className = 'xmas-person'; el.style.visibility = 'hidden';
    const nick = document.createElement('div'); nick.className = 'xmas-nick';
    nick.textContent = state.users.get(login) || login;
    const fig = document.createElement('div'); fig.className = 'xmas-figure';
    const spKey = [normLogin(login), normLogin(state.users.get(login))].find((k) => SPECIAL_SVG[k]);
    fig.innerHTML = spKey ? SPECIAL_SVG[spKey]() : personSvg(coat, hat, scarf, skin);
    const sh = document.createElement('div'); sh.className = 'xmas-shadow';
    el.append(sh, nick, fig);
    container.appendChild(el);
    return { login, el, fig, svg: fig.firstElementChild, theta: 0, prev: null, speed: 0, flip: 1, travel: 0, start: 0, dur: 1, idx: i };
  });
  const winner = people.find((p) => p.login === winnerLogin);

  // ---- расписание ----
  // слоты равномерно по кругу, отсчёт от точки «за ёлкой» (-PI/2); идут по короткой стороне
  const TWO = Math.PI * 2;
  const slots = people.map((_, k) => (k + 0.5) * TWO / N);
  const slotOf = new Map();   // человек -> слот
  const shuffledIdx = people.map((_, k) => k);
  for (let i = shuffledIdx.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [shuffledIdx[i], shuffledIdx[j]] = [shuffledIdx[j], shuffledIdx[i]]; }
  people.forEach((p, k) => { slotOf.set(p, slots[shuffledIdx[k]]); });
  const byTravel = [...people].sort((a, b) => {
    const da = Math.min(slotOf.get(a), TWO - slotOf.get(a)), db = Math.min(slotOf.get(b), TWO - slotOf.get(b));
    return db - da;
  });
  byTravel.forEach((p, k) => {
    const o = slotOf.get(p);
    p.slot = o;
    p.travel = o <= Math.PI ? o : -(TWO - o);          // со знаком: вправо или влево от ёлки
    p.start = 400 + k * 230;
    p.dur = 1000 + Math.abs(p.travel) * 380;
  });
  const T_EMERGE_END = Math.max(...people.map((p) => p.start + p.dur)) + 300;

  // сколько повернуть кольцо, чтобы победитель встал спереди по центру (theta = PI/2)
  const wSlot = winner.slot;
  const delta = (((Math.PI - wSlot) % TWO) + TWO) % TWO;
  const TURNS = 4;
  const R_TOTAL = TURNS * TWO + delta;
  const DANCE_MS = 8200;

  // профиль скорости: плавный разгон, ровный бег, долгое торможение до нуля
  const SAMPLES = 800, cum = new Float64Array(SAMPLES + 1);
  const speedAt = (u) => {
    const ramp = Math.min(1, u / 0.07); const r = ramp * ramp * (3 - 2 * ramp);
    const dec = u < 0.45 ? 1 : Math.pow(Math.max(0, 1 - (u - 0.45) / 0.55), 2.2);
    return r * dec;
  };
  for (let i = 1; i <= SAMPLES; i++) cum[i] = cum[i - 1] + speedAt((i - 0.5) / SAMPLES);
  const rotAt = (u) => {
    const x = Math.min(1, Math.max(0, u)) * SAMPLES; const i = Math.min(SAMPLES - 1, Math.floor(x));
    return R_TOTAL * (cum[i] + (cum[i + 1] - cum[i]) * (x - i)) / cum[SAMPLES];
  };
  const easeIO = (p) => p * p * (3 - 2 * p);

  // ---- отрисовка ----
  const CYF = 0.78, RXF = 0.36, RYF = 0.095;
  let lastT = 0;
  const render = (t, rot, final) => {
    const W = container.clientWidth, H = container.clientHeight;
    if (!W || !H) return;
    const U = Math.min(H, W * 0.62);
    const fh = U * 0.30, fw = fh * 0.58;
    container.style.setProperty('--fh', fh + 'px');
    container.style.setProperty('--fw', fw + 'px');
    const cx = W / 2, cy = H * CYF, RX = W * RXF, RY = H * RYF;
    const dt = Math.max(1, t - lastT) / 1000; lastT = t;
    people.forEach((p) => {
      const pr = Math.min(1, Math.max(0, (t - p.start) / p.dur));
      if (t < p.start) { p.el.style.visibility = 'hidden'; return; }
      p.el.style.visibility = 'visible';
      const th = -Math.PI / 2 + p.travel * easeIO(pr) + rot;
      const sn = Math.sin(th), cs = Math.cos(th);
      const x = cx + cs * RX, y = cy + sn * RY;
      const depth = (sn + 1) / 2;
      const sc = 0.62 + depth * 0.48;
      const om = p.prev === null ? 0 : Math.abs(th - p.prev) / dt;
      p.prev = th; p.speed += (om - p.speed) * 0.25;
      const amp = final ? 0 : Math.min(1, p.speed / 0.7);
      const phase = th * 17 + p.idx;
      const sw = Math.sin(phase) * 30 * amp;
      const idle = Math.sin(t / 260 + p.idx * 1.3) * 7 * (1 - amp * 0.6);
      const bob = -Math.abs(Math.sin(phase)) * 4 * amp - (1 - amp) * Math.max(0, Math.sin(t / 300 + p.idx)) * 1.5;
      const vx = -sn * RX;
      if (Math.abs(vx) > 1e-3 && amp > 0.05) p.flip = vx >= 0 ? 1 : -1;
      if (final) p.flip = 1;
      p.theta = th;
      p.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%) scale(${sc.toFixed(3)})`;
      const z = sn < 0 ? 20 + Math.round(depth * 20) : 60 + Math.round(depth * 20);
      p.el.style.zIndex = (final && p === winner) ? 120 : z;
      p.fig.style.setProperty('--sw', sw.toFixed(1));
      p.fig.style.setProperty('--id', idle.toFixed(1));
      p.svg.style.transform = `translateY(${bob.toFixed(1)}px) scaleX(${p.flip})`;
    });
  };

  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const t0 = performance.now();

  // 1) выход из-за ёлки
  while (alive()) {
    const t = performance.now() - t0;
    if (t >= T_EMERGE_END) break;
    render(t, 0, false);
    await frame();
  }
  if (!alive()) return;

  // 2) хоровод с торможением
  const d0 = performance.now();
  while (alive()) {
    const dn = performance.now() - d0;
    const u = Math.min(1, dn / DANCE_MS);
    render(T_EMERGE_END + dn, rotAt(u), false);
    if (u >= 1) break;
    await frame();
  }
  if (!alive()) return;

  // 3) все замерли, победитель по центру
  render(T_EMERGE_END + DANCE_MS + 50, R_TOTAL, true);
  winner.el.classList.add('winner');
  spot.classList.add('on');
  container.classList.add('done');
  try { burstConfetti(container, container.clientWidth * 0.5, container.clientHeight * 0.45, 56); } catch (e) {}
  // удержим кадр «замерли» и дадим мигать анимации победителя
  const hold = performance.now();
  while (alive() && performance.now() - hold < 2400) {
    render(T_EMERGE_END + DANCE_MS + (performance.now() - hold), R_TOTAL, true);
    await frame();
  }
  if (!alive()) return;
  els.spinChristmas.hidden = true;
}

/* =========================================================
   ХЛОПУШКИ — хлопушки с никами хлопают по очереди, последняя уцелевшая — победитель
   ========================================================= */
let poppersRunId = 0;
async function playPoppers(pool, winnerLogin, winnerName) {
  const runId = ++poppersRunId;
  const alive = () => runId === poppersRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-poppers'), scene = document.getElementById('poppers-scene');
  if (!view || !scene) return;
  view.hidden = false; scene.innerHTML = '';
  if (!await wait(50)) return;

  let list = [...new Set(pool)];
  if (!list.includes(winnerLogin)) list.push(winnerLogin);
  if (list.length > 10) {
    const others = list.filter((l) => l !== winnerLogin);
    for (let i = others.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
    list = [winnerLogin, ...others.slice(0, 9)];
  }
  for (let i = list.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }

  const COLORS = [['#d63a4a', '#ffd34e'], ['#2f7de1', '#ffffff'], ['#1fa37a', '#ffd34e'], ['#8a4fd6', '#ffffff'], ['#e0892b', '#ffffff'], ['#d6479c', '#ffd34e']];
  const title = document.createElement('div'); title.className = 'pop-title'; title.textContent = '🎉 Кто останется последним?';
  const row = document.createElement('div'); row.className = 'pop-row';
  scene.append(title, row);
  const items = list.map((login, i) => {
    const [c1, c2] = COLORS[i % COLORS.length];
    const el = document.createElement('div'); el.className = 'pop-item';
    el.innerHTML = `
      <div class="pop-cracker">
        <svg viewBox="0 0 60 130" class="pop-svg">
          <path d="M30 2 L22 22 L38 22 Z" fill="${c2}"/>
          <path d="M12 18 L48 18 L44 28 L16 28 Z" fill="${c2}" opacity=".85"/>
          <rect x="14" y="26" width="32" height="70" rx="6" fill="${c1}"/>
          <rect x="14" y="40" width="32" height="8" fill="${c2}"/><rect x="14" y="74" width="32" height="8" fill="${c2}"/>
          <circle cx="30" cy="61" r="5" fill="${c2}"/>
          <path d="M16 94 L44 94 L52 114 L8 114 Z" fill="${c2}"/>
          <path d="M8 114 L12 126 M16 114 L18 128 M24 114 L24 126 M32 114 L33 128 M40 114 L39 126 M48 114 L46 128 M52 114 L55 124" stroke="${c1}" stroke-width="2.5" stroke-linecap="round"/>
          <rect x="22" y="30" width="5" height="60" rx="2.5" fill="rgba(255,255,255,.28)"/>
        </svg>
      </div>
      <div class="pop-nick"></div>`;
    el.querySelector('.pop-nick').textContent = state.users.get(login) || login;
    row.appendChild(el);
    return { login, el };
  });
  const winnerItem = items.find((it) => it.login === winnerLogin);

  const centerOf = (el) => {
    const a = el.getBoundingClientRect(), b = scene.getBoundingClientRect();
    return [a.left - b.left + a.width / 2, a.top - b.top + a.height * 0.45];
  };
  const bang = async (it, count) => {
    it.el.classList.remove('shake'); void it.el.offsetWidth;
    it.el.classList.add('boom');
    const [x, y] = centerOf(it.el);
    try { burstConfetti(scene, x, y, count); } catch (e) {}
  };

  if (!await wait(900)) return;

  // выбывают все, кроме победителя, в случайном порядке
  const order = items.filter((it) => it !== winnerItem);
  for (let i = order.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  for (let k = 0; k < order.length; k++) {
    const it = order[k];
    it.el.classList.add('shake');
    if (!await wait(Math.max(450, 900 - k * 60))) return;
    await bang(it, 26);
    if (!await wait(Math.max(350, 700 - k * 40))) return;
  }

  // финал: остаётся одна хлопушка — напряжение и главный хлопок
  winnerItem.el.classList.add('final');
  if (!await wait(900)) return;
  winnerItem.el.classList.add('shake');
  if (!await wait(1500)) return;
  await bang(winnerItem, 70);
  winnerItem.el.classList.add('winner');
  const crown = document.createElement('div'); crown.className = 'pop-crown'; crown.textContent = '🏆';
  winnerItem.el.appendChild(crown);
  title.textContent = '🎊 Победитель!';
  if (!await wait(350)) return;
  try { const [x, y] = centerOf(winnerItem.el); burstConfetti(scene, x, y, 60); } catch (e) {}
  if (!await wait(2300)) return;
  view.hidden = true;
}

/* =========================================================
   СНЕЖНЫЙ БОЙ — две команды кидаются снежками, в кого попали — выбывает, последний побеждает
   ========================================================= */
let snowfightRunId = 0;
async function playSnowFight(pool, winnerLogin, winnerName) {
  const runId = ++snowfightRunId;
  const alive = () => runId === snowfightRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-snowfight'), scene = document.getElementById('snowfight-scene');
  if (!view || !scene) return;
  view.hidden = false; scene.innerHTML = '';
  if (!await wait(50)) return;

  let list = [...new Set(pool)];
  if (!list.includes(winnerLogin)) list.push(winnerLogin);
  if (list.length > 12) {
    const others = list.filter((l) => l !== winnerLogin);
    for (let i = others.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
    list = [winnerLogin, ...others.slice(0, 11)];
  }
  for (let i = list.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }

  const snow = document.createElement('div'); snow.className = 'xmas-snow';
  for (let i = 0; i < 26; i++) {
    const sp = document.createElement('span'); sp.textContent = '❄';
    sp.style.left = secureRandomInt(100) + '%'; sp.style.fontSize = (8 + secureRandomInt(10)) + 'px';
    sp.style.animationDuration = (5 + secureRandomInt(60) / 10) + 's'; sp.style.animationDelay = (-secureRandomInt(80) / 10) + 's';
    snow.appendChild(sp);
  }
  const ground = document.createElement('div'); ground.className = 'sf-ground';
  const title = document.createElement('div'); title.className = 'sf-title'; title.textContent = '☃️ Снежный бой!';
  scene.append(ground, title, snow);

  const COATS = ['#d63a4a', '#2f7de1', '#e0892b', '#8a4fd6', '#1fa37a', '#d6479c', '#3aa7c9', '#c9b21f'];
  const HATS = ['#ffffff', '#ffd34e', '#ff6b6b', '#5ac8fa', '#a8e063'];
  const SKINS = ['#ffd9b8', '#f2bf92', '#d9a073', '#b97c52'];
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const svgOf = (coat, hat, scarf, skin) => `
    <svg viewBox="0 0 60 104" class="sf-svg">
      <rect x="19" y="66" width="10" height="28" rx="4" fill="#2b3550"/><rect x="16" y="90" width="15" height="10" rx="5" fill="#3a2a22"/>
      <rect x="31" y="66" width="10" height="28" rx="4" fill="#2b3550"/><rect x="29" y="90" width="15" height="10" rx="5" fill="#3a2a22"/>
      <g class="sf-arm sf-arm-l"><rect x="7" y="41" width="9" height="27" rx="4.5" fill="${coat}"/><circle cx="11.5" cy="70" r="5" fill="#f4f4f4"/></g>
      <g class="sf-arm sf-arm-r"><rect x="44" y="41" width="9" height="27" rx="4.5" fill="${coat}"/><circle cx="48.5" cy="70" r="5" fill="#f4f4f4"/></g>
      <rect x="13" y="38" width="34" height="34" rx="11" fill="${coat}"/>
      <rect x="13" y="58" width="34" height="4" fill="rgba(0,0,0,.28)"/>
      <rect x="17" y="35" width="26" height="8" rx="4" fill="${scarf}"/>
      <circle cx="30" cy="25" r="13" fill="${skin}"/>
      <circle cx="25.5" cy="25" r="1.7" fill="#2a2a2a"/><circle cx="34.5" cy="25" r="1.7" fill="#2a2a2a"/>
      <circle cx="22.5" cy="29.5" r="2.4" fill="rgba(255,90,90,.35)"/><circle cx="37.5" cy="29.5" r="2.4" fill="rgba(255,90,90,.35)"/>
      <path d="M25.5 30 Q30 34.5 34.5 30" fill="none" stroke="#7a3b2e" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M16.5 22 Q17 6 30 6 Q43 6 43.5 22 Z" fill="${coat}"/>
      <rect x="16" y="18" width="28" height="7" rx="3.5" fill="${hat}"/><circle cx="30" cy="5.5" r="4.2" fill="${hat}"/>
    </svg>`;

  const people = list.map((login, i) => {
    const h = hash(login);
    const coat = COATS[h % COATS.length], hat = HATS[(h >>> 4) % HATS.length];
    const sc = COATS[(h >>> 8) % COATS.length], scarf = sc === coat ? '#ffffff' : sc, skin = SKINS[(h >>> 12) % SKINS.length];
    const el = document.createElement('div'); el.className = 'sf-person';
    el.innerHTML = `<div class="sf-nick"></div><div class="sf-figure">${svgOf(coat, hat, scarf, skin)}</div>`;
    el.querySelector('.sf-nick').textContent = state.users.get(login) || login;
    scene.appendChild(el);
    return { login, el, side: i % 2 ? 'R' : 'L', out: false, doomed: false };
  });
  const winnerP = people.find((p) => p.login === winnerLogin);
  // стороны: случайно, но примерно поровну
  { const flip = secureRandomInt(2) === 1; people.forEach((p) => { if (flip) p.side = p.side === 'L' ? 'R' : 'L'; }); }
  people.forEach((p) => { p.el.style.setProperty('--dir', p.side === 'L' ? -1 : 1); });

  const layout = () => {
    ['L', 'R'].forEach((side) => {
      const arr = people.filter((p) => p.side === side && !p.out);
      const n = arr.length, cols = n > 3 ? 2 : 1, rows = Math.ceil(n / cols);
      arr.forEach((p, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        const y = (rows > 1 ? 62 + row * (28 / (rows - 1)) : 82) + col * 7;
        const x = side === 'L' ? 8 + col * 14 : 92 - col * 14;
        p.el.style.left = x + '%'; p.el.style.top = y + '%'; p.el.style.zIndex = Math.round(y * 10);
        p.el.style.setProperty('--dir', side === 'L' ? -1 : 1);
        p.el.classList.toggle('face-r', side === 'L');
      });
    });
  };
  layout();
  if (!await wait(900)) return;

  const rectIn = (el) => { const a = el.getBoundingClientRect(), b = scene.getBoundingClientRect(); return { x: a.left - b.left + a.width / 2, top: a.top - b.top, h: a.height, bottom: a.bottom - b.top }; };
  const pending = [];
  let hits = 0;

  const throwBall = (att, tgt, hit) => {
    const a = rectIn(att.el), t = rectIn(tgt.el);
    const dir = att.side === 'L' ? 1 : -1;
    att.el.classList.remove('throw'); void att.el.offsetWidth; att.el.classList.add('throw');
    const ball = document.createElement('div'); ball.className = 'sf-ball'; scene.appendChild(ball);
    const sx = a.x + dir * 16, sy = a.top + a.h * 0.55;
    const ex = hit ? t.x : t.x + dir * 190, ey = hit ? t.top + t.h * 0.6 : t.bottom - 6;
    const dur = 620 + Math.abs(ex - sx) * 0.25, arcH = 60 + Math.abs(ex - sx) * 0.12;
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = () => {
        if (!alive()) { ball.remove(); resolve(); return; }
        const u = Math.min(1, (performance.now() - t0) / dur);
        const x = sx + (ex - sx) * u, y = sy + (ey - sy) * u - Math.sin(u * Math.PI) * arcH;
        ball.style.transform = `translate(${x}px,${y}px)`;
        if (u < 1) { requestAnimationFrame(step); return; }
        ball.remove();
        const puff = document.createElement('div'); puff.className = 'sf-puff'; puff.textContent = hit ? '💥' : '❄️';
        puff.style.left = ex + 'px'; puff.style.top = ey + 'px'; scene.appendChild(puff); setTimeout(() => puff.remove(), 700);
        if (hit) {
          tgt.out = true; tgt.el.classList.add('hit');
          setTimeout(() => { tgt.el.classList.add('gone'); if (alive()) layout(); }, 750);
        } else {
          tgt.el.classList.remove('dodge'); void tgt.el.offsetWidth; tgt.el.classList.add('dodge');
        }
        resolve();
      };
      requestAnimationFrame(step);
    });
  };

  while (alive()) {
    const free = people.filter((p) => !p.out && !p.doomed);
    if (free.length <= 1) break;
    const L = free.filter((p) => p.side === 'L'), R = free.filter((p) => p.side === 'R');
    if (!L.length || !R.length) {
      // одна команда осталась без бойцов — часть оставшихся перебегает на другую сторону
      const big = L.length ? L : R, toSide = L.length ? 'R' : 'L';
      const movers = big.filter((p) => p !== winnerP).slice(0, Math.max(1, Math.floor(big.length / 2)));
      movers.forEach((p) => { p.side = toSide; });
      layout();
      if (!await wait(1100)) return;
      continue;
    }
    const attSide = secureRandomInt(2) ? L : R, defSide = attSide === L ? R : L;
    const att = attSide[secureRandomInt(attSide.length)], tgt = defSide[secureRandomInt(defSide.length)];
    const hit = tgt !== winnerP && secureRandomInt(100) < 78;
    if (hit) { tgt.doomed = true; hits++; }
    pending.push(throwBall(att, tgt, hit));
    if (!await wait(Math.max(380, 780 - hits * 35))) return;
  }
  await Promise.all(pending);
  if (!alive()) return;
  if (!await wait(900)) return;

  // победитель остаётся один
  winnerP.side = 'L'; winnerP.el.classList.add('winner');
  winnerP.el.style.left = '50%'; winnerP.el.style.top = '84%'; winnerP.el.style.zIndex = 9000;
  title.textContent = '🏆 Победитель!';
  if (!await wait(900)) return;
  try { const r = rectIn(winnerP.el); burstConfetti(scene, r.x, r.top + r.h * 0.4, 60); } catch (e) {}
  if (!await wait(2400)) return;
  view.hidden = true;
}

/* === ТОНКИЙ ЛЁД и ДЕД МОРОЗ — общие помощники === */
function xgShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function xgList(pool, winnerLogin, max) {
  const others = xgShuffle([...new Set(pool)].filter((l) => l !== winnerLogin)).slice(0, max - 1);
  return xgShuffle([winnerLogin, ...others]);
}
function xgSnow(scene, n) {
  const snow = document.createElement('div'); snow.className = 'xmas-snow';
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span'); s.textContent = '❄';
    s.style.left = secureRandomInt(100) + '%'; s.style.fontSize = (8 + secureRandomInt(10)) + 'px';
    s.style.animationDuration = (5 + secureRandomInt(60) / 10) + 's'; s.style.animationDelay = (-secureRandomInt(80) / 10) + 's';
    snow.appendChild(s);
  }
  scene.appendChild(snow);
}

/* =========================================================
   ТОНКИЙ ЛЁД — льдины трескаются и тонут, кто остался на льду — победил
   ========================================================= */
let thinIceRunId = 0;
async function playThinIce(pool, winnerLogin, winnerName) {
  const runId = ++thinIceRunId;
  const alive = () => runId === thinIceRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-thinice'), scene = document.getElementById('thinice-scene');
  if (!view || !scene) return;
  view.hidden = false; scene.innerHTML = '';
  if (!await wait(50)) return;

  const list = xgList(pool, winnerLogin, 12);
  const title = document.createElement('div'); title.className = 'xg-title'; title.textContent = '🧊 Тонкий лёд!';
  scene.appendChild(title);
  const COATS = ['#d63a4a', '#2f7de1', '#e0892b', '#8a4fd6', '#1fa37a', '#d6479c', '#3aa7c9', '#c9b21f'];
  const n = list.length, rows = n <= 4 ? 1 : n <= 8 ? 2 : 3, cols = Math.ceil(n / rows);
  const items = list.map((login, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - cols * (rows - 1) : cols, col = i % cols;
    const coat = COATS[i % COATS.length];
    const el = document.createElement('div'); el.className = 'ti-floe';
    el.style.left = (50 + (col - (inRow - 1) / 2) * (92 / Math.max(cols, 3))) + '%';
    el.style.top = (rows === 1 ? 66 : rows === 2 ? 48 + row * 36 : 37 + row * 27) + '%';
    el.style.zIndex = 10 + row;
    el.innerHTML = `
      <div class="ti-water">💦</div>
      <svg class="ti-ice" viewBox="0 0 120 50">
        <polygon points="8,20 30,6 78,3 112,16 108,32 82,44 34,46 6,33" fill="#dff3ff" stroke="#8fc8ef" stroke-width="2"/>
        <polygon points="6,33 34,46 82,44 108,32 108,37 82,49 34,50 6,38" fill="#8fc8ef"/>
        <path class="ti-crack" d="M60 4 L52 17 L66 24 L54 34 L62 45 M52 17 L30 22 L16 31 M66 24 L90 21 L107 28" fill="none" stroke="#2a6f9e" stroke-width="2"/>
      </svg>
      <div class="ti-skater" style="animation-delay:${-secureRandomInt(2000)}ms">
        <div class="ti-nick"></div>
        <svg viewBox="0 0 60 90" class="ti-svg">
          <rect x="20" y="58" width="8" height="24" rx="3" fill="#2b3550" transform="rotate(14 24 58)"/>
          <rect x="32" y="58" width="8" height="24" rx="3" fill="#2b3550" transform="rotate(-14 36 58)"/>
          <path d="M9 83 h16 M35 83 h16" stroke="#cfd8e6" stroke-width="3" stroke-linecap="round"/>
          <rect x="6" y="38" width="20" height="8" rx="4" fill="${coat}" transform="rotate(-20 24 42)"/>
          <rect x="34" y="38" width="20" height="8" rx="4" fill="${coat}" transform="rotate(20 36 42)"/>
          <rect x="17" y="34" width="26" height="30" rx="10" fill="${coat}"/>
          <rect x="20" y="33" width="20" height="7" rx="3" fill="#fff"/>
          <circle cx="30" cy="22" r="12" fill="#ffd9b8"/>
          <circle cx="26" cy="22" r="1.6" fill="#222"/><circle cx="34" cy="22" r="1.6" fill="#222"/>
          <path class="ti-mouth" d="M26 27 Q30 31 34 27" fill="none" stroke="#7a3b2e" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M18 17 Q19 4 30 4 Q41 4 42 17 Z" fill="${coat}"/><rect x="17" y="14" width="26" height="6" rx="3" fill="#fff"/><circle cx="30" cy="4" r="4" fill="#fff"/>
        </svg>
      </div>`;
    el.querySelector('.ti-nick').textContent = state.users.get(login) || login;
    scene.appendChild(el);
    return { login, el };
  });
  xgSnow(scene, 22);
  const winner = items.find((x) => x.login === winnerLogin);
  if (!await wait(1400)) return;

  const order = xgShuffle(items.filter((x) => x !== winner));
  for (let k = 0; k < order.length; k++) {
    const it = order[k];
    it.el.classList.add('crack');
    if (!await wait(Math.max(550, 1100 - k * 70))) return;
    it.el.classList.add('sink');
    if (!await wait(Math.max(350, 650 - k * 30))) return;
  }
  // финальное напряжение: лёд победителя трещит, но выдерживает
  winner.el.classList.add('crack'); title.textContent = '😱 Выдержит?!';
  if (!await wait(1800)) return;
  winner.el.classList.remove('crack'); winner.el.classList.add('winner');
  winner.el.style.left = '50%'; winner.el.style.top = '68%'; winner.el.style.zIndex = 100;
  title.textContent = '🏆 Победитель!';
  if (!await wait(900)) return;
  try { burstConfetti(scene, scene.clientWidth / 2, scene.clientHeight * 0.42, 60); } catch (e) {}
  if (!await wait(2400)) return;
  view.hidden = true;
}

/* =========================================================
   ДЕД МОРОЗ ИДЁТ В ГОСТИ — окна гаснут, подарок достаётся одному дому
   ========================================================= */
let santaVisitRunId = 0;
async function playSantaVisit(pool, winnerLogin, winnerName) {
  const runId = ++santaVisitRunId;
  const alive = () => runId === santaVisitRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
  const view = document.getElementById('spin-santavisit'), scene = document.getElementById('santavisit-scene');
  if (!view || !scene) return;
  view.hidden = false; scene.innerHTML = '';
  if (!await wait(50)) return;

  const list = xgList(pool, winnerLogin, 12);
  const title = document.createElement('div'); title.className = 'xg-title'; title.textContent = '🎅 Кому уголь, а кому подарок?';
  const moon = document.createElement('div'); moon.className = 'sv-moon';
  scene.append(moon, title);
  const WALLS = ['#a8433a', '#3f6fa8', '#8a6a3b', '#5e4b8b', '#2f7d66', '#a34d7a'];
  const n = list.length, rows = n <= 6 ? 1 : 2, cols = Math.ceil(n / rows);
  const houses = list.map((login, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - cols * (rows - 1) : cols, col = i % cols;
    const el = document.createElement('div'); el.className = 'sv-house';
    const x = 50 + (col - (inRow - 1) / 2) * (94 / Math.max(cols, 4)), y = rows === 1 ? 92 : 62 + row * 34;
    el.style.left = x + '%'; el.style.top = y + '%';
    el.innerHTML = `
      <svg viewBox="0 0 100 100" class="sv-svg">
        <rect class="sv-chimney" x="68" y="14" width="12" height="26" fill="#6d4a3a"/><rect x="65" y="12" width="18" height="6" rx="2" fill="#fff"/>
        <rect x="14" y="44" width="72" height="54" fill="${WALLS[i % WALLS.length]}"/>
        <polygon points="4,48 50,10 96,48" fill="#2c2f4a"/>
        <path d="M4 48 L50 10 L96 48 L90 50 L50 19 L10 50 Z" fill="#f4f8ff"/>
        <rect class="sv-window" x="22" y="56" width="20" height="18" rx="2"/><rect class="sv-window" x="58" y="56" width="20" height="18" rx="2"/>
        <path d="M32 56 V74 M22 65 H42 M68 56 V74 M58 65 H78" stroke="#4a2f22" stroke-width="2"/>
        <rect x="42" y="78" width="16" height="20" rx="2" fill="#4a2f22"/>
        <g class="sv-lights">${[[12,49],[22,41],[32,33],[42,25],[50,19],[58,25],[68,33],[78,41],[88,49]].map(([cx, cy], k) => `<circle cx="${cx}" cy="${cy}" r="3" fill="${['#ff4d5e', '#ffd34e', '#5ac8fa'][k % 3]}" style="animation-delay:${k * 0.12}s"/>`).join('')}</g>
      </svg>
      <div class="sv-nick"></div>`;
    el.querySelector('.sv-nick').textContent = state.users.get(login) || login;
    scene.appendChild(el);
    return { login, el, x, y };
  });
  const sleigh = document.createElement('div'); sleigh.className = 'sv-sleigh';
  sleigh.innerHTML = `
    <svg viewBox="0 0 170 70">
      <path d="M62 40 L112 34" stroke="#c9a15a" stroke-width="1.5"/>
      <path d="M8 34 Q6 56 30 56 H62 Q70 56 72 44 L64 34 Q56 46 40 44 Q26 42 22 28 Z" fill="#c8202f" stroke="#ffd34e" stroke-width="2"/>
      <path d="M10 62 H66 Q78 62 76 52" fill="none" stroke="#ffd34e" stroke-width="3" stroke-linecap="round"/>
      <circle cx="17" cy="28" r="11" fill="#2f7d46"/>
      <circle cx="42" cy="30" r="11" fill="#d3202f"/><circle cx="43" cy="18" r="8" fill="#ffd2b0"/><path d="M35 20 Q43 36 52 20 Q43 25 35 20Z" fill="#fff"/><path d="M34 15 Q40 0 52 8 L51 15 Z" fill="#d3202f"/><circle cx="53" cy="8" r="3" fill="#fff"/>
      <g fill="#9a6a3f"><ellipse cx="128" cy="36" rx="20" ry="11"/><circle cx="150" cy="22" r="8"/><path d="M140 34 L146 24 L154 28 L146 40Z"/><path d="M114 42 l-8 18 h5 l9-16z M124 44 l0 18 h5 l2-17z M136 44 l8 16 h5 l-6-18z"/></g>
      <path d="M148 15 L144 3 M146 9 L139 6 M153 15 L159 4 M156 10 L163 9" stroke="#e8d3a8" stroke-width="2" stroke-linecap="round"/>
      <circle cx="158" cy="23" r="3" fill="#ff3b4e"/>
    </svg>`;
  scene.appendChild(sleigh);
  xgSnow(scene, 26);
  sleigh.style.left = '-15%'; sleigh.style.top = '18%';
  let lastX = -15;
  const fly = (x, y, ms) => {
    sleigh.classList.toggle('left', x < lastX); lastX = x;
    sleigh.style.transitionDuration = ms + 'ms';
    sleigh.style.left = x + '%'; sleigh.style.top = y + '%';
    return wait(ms);
  };
  const above = (h) => Math.max(14, h.y - (rows === 1 ? 52 : 46));
  // верх трубы дома в координатах сцены (px)
  const chimney = (h) => {
    const c = h.el.querySelector('.sv-chimney').getBoundingClientRect(), s = scene.getBoundingClientRect();
    return { x: c.left - s.left - scene.clientLeft + c.width / 2, y: c.top - s.top - scene.clientTop };
  };
  // подлетаем так, чтобы над трубой оказался сам Дед Мороз, а не олень
  const flyOver = (h, ms) => {
    const x = chimney(h).x / scene.clientWidth * 100;
    const shift = 0.253 * sleigh.offsetWidth / scene.clientWidth * 100;
    return fly(x < lastX ? x - shift : x + shift, above(h), ms);
  };
  // бросает предмет из саней в трубу
  const drop = async (h, cls, text, ms) => {
    const c = chimney(h), item = document.createElement('div');
    item.className = cls; item.textContent = text;
    item.style.left = c.x + 'px'; item.style.top = above(h) + '%'; item.style.transitionDuration = ms + 'ms';
    scene.appendChild(item); void item.offsetWidth;
    item.style.top = c.y + 'px';
    const ok = await wait(ms);
    item.remove();
    return ok;
  };
  const puff = (h) => {
    const c = chimney(h), p = document.createElement('div'); p.className = 'sv-puff';
    p.style.left = c.x + 'px'; p.style.top = c.y + 'px';
    p.innerHTML = '<i></i><i></i><i></i>'; scene.appendChild(p);
    setTimeout(() => p.remove(), 1000);
  };
  const winner = houses.find((h) => h.login === winnerLogin);
  if (!await wait(900)) return;

  const order = xgShuffle(houses.filter((h) => h !== winner));
  for (let k = 0; k < order.length; k++) {
    const h = order[k];
    if (!await flyOver(h, Math.max(480, 900 - k * 50))) return;
    if (!await drop(h, 'sv-coal', '', Math.max(320, 520 - k * 20))) return;
    puff(h); h.el.classList.add('off');
    if (!await wait(Math.max(180, 380 - k * 20))) return;
  }
  title.textContent = '✨ Кому же подарок?';
  if (!await fly(winner.x < 50 ? 85 : 15, 14, 900)) return;
  if (!await flyOver(winner, 1300)) return;
  if (!await wait(500)) return;
  if (!await drop(winner, 'sv-gift', '🎁', 900)) return;
  winner.el.classList.add('winner');
  title.textContent = '🏆 Подарок доставлен!';
  try { const r = winner.el.getBoundingClientRect(), s = scene.getBoundingClientRect(); burstConfetti(scene, r.left - s.left + r.width / 2, r.top - s.top + 10, 60); } catch (e) {}
  if (!await fly(115, 12, 1800)) return;
  if (!await wait(1400)) return;
  view.hidden = true;
}

/* === ПОЙМАЙ ОГОНЁК: огонёк бежит по кругу из ников, стример жмёт «СТОП», огонёк по инерции проезжает ещё немного === */
let catchRunId = 0;   // номер запуска: закрыли игру и запустили заново — старый запуск сам останавливается
async function playCatchLight(pool) {
  const runId = ++catchRunId;
  const alive = () => runId === catchRunId && !spinCancel;
  const wait = async (ms) => { await sleep(ms); return alive(); };
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinCards, els.spinWheel, els.spinBingo, els.spinHotPotato, els.spinLaser,
   els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinPubg, els.spinBomb, els.spinDark]
    .forEach((el) => { if (el) el.hidden = true; });
  els.spinCatch.hidden = false; await sleep(50);
  if (!alive()) return null;

  const $ = (id) => document.getElementById(id);
  const machine = $('catch-machine'); const ring = $('catch-ring'); const bulbs = $('catch-bulbs');
  const btn = $('catch-btn'); const btnText = $('catch-btn-text'); const result = $('catch-result'); const header = $('catch-header');
  const setHeader = (t, pulse) => { header.textContent = t; header.classList.toggle('pulse', !!pulse); };
  ring.innerHTML = ''; result.textContent = ''; result.classList.remove('show');
  machine.classList.remove('ready', 'stopping', 'win'); btn.classList.remove('pressed'); btn.disabled = true; btnText.textContent = 'СТОП';
  if (!bulbs.children.length) for (let i = 0; i < 28; i++) { const b = document.createElement('i'); const a = i / 28 * Math.PI * 2; b.style.left = (50 + Math.cos(a) * 47.5) + '%'; b.style.top = (50 + Math.sin(a) * 47.5) + '%'; bulbs.appendChild(b); }

  // Ники по кругу: до 16; если участников мало — повторяем, чтобы круг был полным
  const uniq = [...new Set(pool)];
  for (let i = uniq.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [uniq[i], uniq[j]] = [uniq[j], uniq[i]]; }
  if (!uniq.length) return null;
  const N = uniq.length >= 12 ? Math.min(16, uniq.length) : 12;
  const slotsLogins = [];
  for (let i = 0; i < N; i++) slotsLogins.push(uniq[i % uniq.length]);
  if (uniq.length > 1 && slotsLogins[N - 1] === slotsLogins[0]) { [slotsLogins[N - 1], slotsLogins[N - 2]] = [slotsLogins[N - 2], slotsLogins[N - 1]]; }

  const size = machine.clientWidth || 560; const R = size * 0.385;
  const plateW = Math.min(100, Math.max(64, 2 * R * Math.sin(Math.PI / N) - 6));
  const slots = slotsLogins.map((login, i) => {
    const name = state.users.get(login) || login; const a = -Math.PI / 2 + i / N * Math.PI * 2;
    const el = document.createElement('div'); el.className = 'catch-slot';
    el.style.left = (size / 2 + Math.cos(a) * R) + 'px'; el.style.top = (size / 2 + Math.sin(a) * R) + 'px'; el.style.width = plateW + 'px';
    const av = document.createElement('div'); av.className = 'catch-av'; av.style.background = avatarGradient(login); av.textContent = (name || '?').charAt(0).toUpperCase();
    const nick = document.createElement('div'); nick.className = 'catch-nick'; nick.textContent = name;
    el.appendChild(av); el.appendChild(nick); ring.appendChild(el);
    return { login, name, el };
  });

  let idx = secureRandomInt(N);
  const light = (i) => {
    slots.forEach((s) => s.el.classList.remove('on', 't1', 't2'));
    slots[i].el.classList.add('on'); slots[(i - 1 + N) % N].el.classList.add('t1'); slots[(i - 2 + N) % N].el.classList.add('t2');
  };
  const step = () => { idx = (idx + 1) % N; light(idx); };
  light(idx);

  // Ждём нажатия: клик по кнопке или пробел (или авто-стоп через 10 с)
  let pressed = false; let autoStop = false;
  const press = () => { if (pressed || btn.disabled) return; pressed = true; btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 180); };
  const onKey = (e) => { if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); } };
  btn.onclick = press; document.addEventListener('keydown', onKey, true);
  const cleanup = () => { btn.onclick = null; document.removeEventListener('keydown', onKey, true); };

  // Разгон и кручение на полной скорости
  setHeader('💡 Огонёк разгоняется…');
  const t0 = performance.now(); let readyAt = 0;
  await new Promise((resolve) => {
    let next = t0;
    const tick = (now) => {
      if (!alive()) { resolve(); return; }
      const el = now - t0;
      const interval = el < 1000 ? 230 - 170 * (el / 1000) : 60;   // 230 мс → 60 мс за секунду
      if (el >= 1000 && !readyAt) { readyAt = now; btn.disabled = false; machine.classList.add('ready'); btnText.textContent = 'ЖМИ!'; setHeader('🔴 Жми СТОП!', true); }
      if (readyAt && now - readyAt > 10000 && !pressed) { autoStop = true; pressed = true; }
      if (pressed) { resolve(); return; }
      if (now >= next) { step(); next = now + interval; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  if (!alive()) { cleanup(); return null; }
  cleanup(); btn.disabled = true; machine.classList.remove('ready'); machine.classList.add('stopping'); btnText.textContent = 'СТОП';
  setHeader(autoStop ? '⏱ Время вышло! Тормозим…' : '✋ Стоп! Тормозим…');

  // Торможение по инерции: 4–9 шагов, каждый медленнее
  const K = 4 + secureRandomInt(6);
  for (let j = 1; j <= K; j++) {
    const p = j / K; const d = 70 + Math.pow(p, 2.2) * 480;
    if (!(await wait(d))) return null;
    step(); slots[idx].el.animate([{ transform: 'translate(-50%,-50%) scale(1.18)' }, { transform: 'translate(-50%,-50%) scale(1.1)' }], { duration: 180 });
  }
  // Интрига: огонёк «зависает» на границе — перескочит или нет?
  if (Math.random() < 0.55) {
    const nextEl = slots[(idx + 1) % N].el; nextEl.classList.add('tease');
    if (!(await wait(900))) { nextEl.classList.remove('tease'); return null; }
    nextEl.classList.remove('tease');
    if (Math.random() < 0.5) { step(); if (!(await wait(120))) return null; }
  }

  // Победа
  const win = slots[idx];
  slots.forEach((s) => s.el.classList.remove('t1', 't2'));
  win.el.classList.add('win'); machine.classList.remove('stopping'); machine.classList.add('win');
  result.textContent = win.name; result.classList.add('show');
  setHeader('🏆 Огонёк пойман!');
  try { burstConfetti(machine, size / 2, size / 2, 40); } catch (e) {}
  if (!(await wait(2000))) return null;
  return win.login;
}

async function showCatchLight(pool) {
  clearWinnerTimer(); state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  const pickedLogin = await playCatchLight(pool);
  if (spinCancel || !pickedLogin) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinCatch.hidden = true; state.currentWinner = null; state.isSpinning = false; return; }
  state.currentWinner = pickedLogin; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(pickedLogin) || pickedLogin;
  els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinCatch.hidden = true; state.isSpinning = false;
  fillWinnerInfo(pickedLogin);
}

/* === КАРТЫ: раздача → показ ников → переворот → перемешивание → выбор === */
async function playCards(pool) {
  [els.spinRoulette, els.spinDrum, els.spinCase, els.spinWheel, els.spinBingo, els.spinHotPotato,
   els.spinLaser, els.spinZeus, els.spinElevator, els.spinSpotlight, els.spinClock, els.spinClaw, els.spinPubg, els.spinBomb, els.spinDark, els.spinCatch]
    .forEach((el) => { if (el) el.hidden = true; });
  els.spinCards.hidden = false;

  const grid = els.cardsGrid;
  const header = document.getElementById('cards-header');
  const setHeader = (text, pick) => { header.textContent = text; header.classList.toggle('cards-header-pick', !!pick); };
  grid.innerHTML = '';
  grid.classList.remove('pickable');

  // До 10 случайных участников из пула
  const logins = [...new Set(pool)];
  for (let i = logins.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [logins[i], logins[j]] = [logins[j], logins[i]]; }
  logins.length = Math.min(logins.length, 10);
  if (logins.length === 0) return null;

  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const wait = async (ms) => { await sleep(ms); return !spinCancel; };

  // 1. Раздача: карты лежат лицом вверх, видны ники
  const cards = logins.map((login, i) => {
    const name = state.users.get(login) || login;
    const letter = (name || '?').charAt(0).toUpperCase();
    const card = mk('div', 'pick-card pick-card-flipped');
    card.style.setProperty('--deal', (i * 0.07) + 's');
    const inner = mk('div', 'pick-card-inner');
    const back = mk('div', 'pick-card-face pick-card-back');
    const front = mk('div', 'pick-card-face pick-card-front');
    ['tl', 'br'].forEach((pos) => {
      const corner = mk('div', 'pick-card-corner ' + pos);
      corner.appendChild(mk('span', null, letter)); corner.appendChild(mk('span', 'pick-card-suit', '◆'));
      front.appendChild(corner);
    });
    const avatar = mk('div', 'pick-card-avatar', letter); avatar.style.background = avatarGradient(login);
    const nameEl = mk('div', 'pick-card-name', name); if (name.length > 14) nameEl.style.fontSize = '8.5px'; else if (name.length > 10) nameEl.style.fontSize = '9.5px';
    front.appendChild(avatar); front.appendChild(nameEl);
    inner.appendChild(back); inner.appendChild(front); card.appendChild(inner);
    grid.appendChild(card);
    return card;
  });

  setHeader('Запоминайте карты');
  if (!(await wait(1700 + logins.length * 70))) return null;

  // 2. Переворачиваем рубашкой вверх
  cards.forEach((c) => c.classList.remove('pick-card-flipped'));
  setHeader('Переворачиваем…');
  if (!(await wait(900))) return null;

  // 3. Перемешиваем: карты меняются местами (через CSS translate)
  setHeader('Перемешиваем…');
  const slots = cards.map((c) => ({ x: c.offsetLeft, y: c.offsetTop }));
  let order = cards.map((_, i) => i);                       // order[k] — слот, где сейчас стоит карта k
  for (let r = 0; r < 7; r++) {
    const perm = [...order];
    for (let i = perm.length - 1; i > 0; i--) { const j = secureRandomInt(i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    cards.forEach((c, k) => { c.style.translate = (slots[perm[k]].x - slots[k].x) + 'px ' + (slots[perm[k]].y - slots[k].y) + 'px'; });
    order = perm;
    if (!(await wait(580))) return null;
  }

  // 4. Стример выбирает карту кликом
  setHeader('Выберите карту!', true);
  grid.classList.add('pickable');
  const picked = await new Promise((resolve) => {
    let done = false; let poll = null;
    const finish = (v) => { if (done) return; done = true; clearInterval(poll); cards.forEach((c) => { c.onclick = null; }); resolve(v); };
    cards.forEach((c, k) => { c.onclick = () => finish(k); });
    poll = setInterval(() => { if (spinCancel) finish(-1); }, 150);
  });
  grid.classList.remove('pickable');
  if (picked < 0 || spinCancel) return null;

  // 5. Открываем выбранную, затем остальные
  setHeader('Ваша карта!');
  cards[picked].classList.add('pick-card-flipped', 'pick-card-winner');
  if (!(await wait(1000))) return null;
  cards.forEach((c, k) => { if (k !== picked) c.classList.add('pick-card-flipped', 'pick-card-dim'); });
  if (!(await wait(1500))) return null;
  return logins[picked];
}

async function showCardsPick(pool, riggedLogin = null) {
  clearWinnerTimer(); state.winnerHasResponded = false; state.isSpinning = true; spinCancel = false; state.currentWinner = null;
  els.modal.classList.add('active'); els.modalContent.classList.add('spinning');
  els.winnerMessages.innerHTML = ''; els.winnerTimer.textContent = '0:00'; els.winnerTimer.classList.remove('timer-done');
  els.modalPayoutInput.value = ''; els.modalSpin.hidden = false;
  if (els.modalDepInput) els.modalDepInput.value = '';
  updateCommitButton();
  const pickedLogin = await playCards(pool, riggedLogin);
  if (spinCancel || !pickedLogin) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinCards.hidden = true; state.isSpinning = false; return; }
  state.currentWinner = pickedLogin; state.winnerSelectedAt = Date.now();
  els.winnerName.textContent = state.users.get(pickedLogin) || pickedLogin;
  await sleep(700);
  if (spinCancel) { els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinCards.hidden = true; state.currentWinner = null; state.isSpinning = false; return; }
  els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true; els.spinCards.hidden = true; state.isSpinning = false;
  fillWinnerInfo(pickedLogin);
}

function updateCommitButton() {
  if (!els.modalPayoutBtn) return;
  const hasSite = !!state.selectedSite, hasPayout = !!els.modalPayoutInput.value.trim();
  const hasDep = els.modalDepInput ? !!els.modalDepInput.value.trim() : true;
  els.modalPayoutBtn.disabled = !(hasSite && hasPayout && hasDep);
}
function commitCurrentWinner() {
  if (!state.currentWinner) return;
  const payout = els.modalPayoutInput.value.trim(); const dep = els.modalDepInput ? els.modalDepInput.value.trim() : '';
  if (!state.selectedSite || !payout || !dep) { addSystemMessage('⚠ Укажите сайт, вывод и деп.'); return; }
  const displayName = state.users.get(state.currentWinner) || state.currentWinner;
  const siteName = SITES.find(s => s.id === state.selectedSite)?.name || state.selectedSite;
  addWinnerToHistory(displayName, payout, state.selectedSite, dep);
  let msg = '🏆 Победитель: ' + displayName;
  if (payout) msg += ' — ' + payout + ' ₽'; if (siteName) msg += ' [' + siteName + ']'; if (dep) msg += ' (деп: ' + dep + ' ₽)';
  addSystemMessage(msg); closeWinnerModal();
}
function closeWinnerModal() {
  ['spin-thinice', 'spin-santavisit', 'spin-snowfight', 'spin-poppers', 'spin-plinko', 'spin-maze'].forEach((id) => { const v = document.getElementById(id); if (v) v.hidden = true; });
  if (state.isSpinning) {
    spinCancel = true;
    if (cardsCancelFn) cardsCancelFn();
    if (bombCancelFn) bombCancelFn();
    if (spotlightCancelFn) spotlightCancelFn();
    if (clockCancelFn) clockCancelFn();
    state.isSpinning = false;
  }
  els.modal.classList.remove('active'); els.modalContent.classList.remove('spinning'); els.modalSpin.hidden = true;
  els.spinRoulette.hidden = true; els.spinDrum.hidden = true; els.spinCase.hidden = true; els.spinCards.hidden = true; els.spinWheel.hidden = true; els.spinBingo.hidden = true; els.spinHotPotato.hidden = true; els.spinLaser.hidden = true; els.spinZeus.hidden = true; els.spinElevator.hidden = true; els.spinSpotlight.hidden = true; els.spinClock.hidden = true; els.spinBomb.hidden = true;
  document.getElementById('spin-santa').hidden = true;
  document.getElementById('spin-snow').hidden = true;
  { const pv = document.getElementById('spin-poppers'); if (pv) pv.hidden = true; }
  { const fv = document.getElementById('spin-snowfight'); if (fv) fv.hidden = true; }
  { const sv = document.getElementById('spin-sled'); if (sv) sv.hidden = true; }
  [els.spinClaw, els.spinPubg, els.spinDark, els.spinCatch, els.spinChristmas].forEach((el) => { if (el) el.hidden = true; });
  els.modalPayoutInput.value = ''; clearWinnerTimer(); state.currentWinner = null;
  if (window.WinnerInfo) WinnerInfo.reset();
  if (els.modalDepInput) els.modalDepInput.value = '';
  if (els.copyWinnerBtn) { els.copyWinnerBtn.classList.remove('copied'); els.copyWinnerBtn.textContent = '📋'; }
}

/* =========================================================
   РЕНДЕР ПОБЕДИТЕЛЕЙ
   ========================================================= */
function getSortedWinners(list) {
  const arr = [...list];
  if (state.sortMode === 'payout') {
    arr.sort((a, b) => {
      const pa = parseFloat(String(a.payout || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
      const pb = parseFloat(String(b.payout || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
      if (pb !== pa) return pb - pa;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  } else arr.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return arr;
}
function updateWinnersTotals() {
  if (!els.totalPayoutEl || !els.totalDepEl) return;
  const list = state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory;
  let sumPayout = 0, sumDep = 0;
  list.forEach((w) => { sumPayout += parseFloat(String(w.payout || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0; sumDep += parseFloat(String(w.dep || '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0; });
  els.totalPayoutEl.textContent = sumPayout.toLocaleString('ru-RU') + ' ₽'; els.totalDepEl.textContent = sumDep.toLocaleString('ru-RU') + ' ₽';
}
function updateSortWinnersButton() {
  if (!els.sortWinnersBtn) return;
  const isPayout = state.sortMode === 'payout';
  els.sortWinnersBtn.classList.toggle('payout-mode', isPayout); els.sortWinnersBtn.textContent = isPayout ? '💵' : '🕒';
}
function createAddWinnerForm() {
  const form = document.createElement('div'); form.className = 'winner-add-form';
  const nameInput = document.createElement('input'); nameInput.className = 'winner-add-name'; nameInput.placeholder = 'Ник';
  const siteSelect = document.createElement('select'); siteSelect.className = 'winner-add-site'; siteSelect.innerHTML = '<option value="">-- сайт --</option>' + SITES.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
  const payoutInput = document.createElement('input'); payoutInput.className = 'winner-add-payout'; payoutInput.placeholder = 'Вывод';
  const depInput = document.createElement('input'); depInput.className = 'winner-add-dep'; depInput.placeholder = 'Деп';

  const pointsLabel = document.createElement('label');
  pointsLabel.className = 'winner-add-points';
  pointsLabel.title = 'За баллы: человек сможет участвовать даже с активным фильтром «только новые»';
  pointsLabel.style.cssText = 'display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#aaa;cursor:pointer;user-select:none;';
  const pointsInput = document.createElement('input');
  pointsInput.type = 'checkbox'; pointsInput.className = 'winner-add-points-checkbox';
  pointsLabel.appendChild(pointsInput);
  pointsLabel.appendChild(document.createTextNode('за баллы'));

  const addBtn = document.createElement('button'); addBtn.className = 'winner-add-btn'; addBtn.type = 'button'; addBtn.textContent = '+';
  addBtn.addEventListener('click', () => {
    const name = nameInput.value.trim(); if (!name) { nameInput.focus(); return; }
    addWinnerToHistory(name, payoutInput.value.trim(), siteSelect.value || null, depInput.value.trim(), pointsInput.checked);
    const newName = els.winnersHistory.querySelector('.winner-add-name'); if (newName) newName.focus();
  });
  form.appendChild(nameInput); form.appendChild(siteSelect); form.appendChild(payoutInput);
  form.appendChild(depInput); form.appendChild(pointsLabel); form.appendChild(addBtn);
  return form;
}
function renderWinnersHistory() {
  if (els.clearStreamWinnersBtn) els.clearStreamWinnersBtn.style.display = (state.winnersTab === 'stream') ? 'inline-flex' : 'none';
  els.tabStream.classList.toggle('active', state.winnersTab === 'stream'); els.tabAll.classList.toggle('active', state.winnersTab === 'all');
  const list = state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory;
  if (list.length === 0) {
    els.winnersHistory.innerHTML = '<div class="empty">Пока никого</div>';
    if (state.editWinnersMode) { els.winnersHistory.innerHTML = ''; els.winnersHistory.appendChild(createAddWinnerForm()); }
    updateWinnersTotals(); return;
  }
  els.winnersHistory.innerHTML = '';
  if (state.editWinnersMode) els.winnersHistory.appendChild(createAddWinnerForm());
  for (const w of getSortedWinners(list)) {
    const row = document.createElement('div'); row.className = 'winner-item';
    if (w._pending) row.classList.add('winner-pending'); if (w._failed) row.classList.add('winner-failed');
    if (w.forPoints) { row.classList.add('winner-points'); row.title = 'За баллы'; }
    const info = document.createElement('div'); info.className = 'winner-item-info';
    const nameEl = document.createElement('span'); nameEl.className = 'winner-item-name'; nameEl.textContent = w.name;
    info.appendChild(nameEl);

    // --- ДОБАВЛЯЕМ ДАТУ ---
    if (w.createdAt) {
      const d = new Date(w.createdAt);
      if (!isNaN(d.getTime())) {
        const dateEl = document.createElement('span');
        dateEl.className = 'winner-item-date';
        dateEl.textContent = d.toLocaleString('ru-RU', {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        });
        info.appendChild(dateEl);
      }
    }

    const siteMeta = w.site ? SITES.find(s => s.id === w.site) : null;
    const siteSpan = document.createElement('span'); siteSpan.className = 'winner-item-site';
    if (siteMeta) siteSpan.innerHTML = `${siteMeta.name} <img src="${SITE_ICONS[siteMeta.id] || ''}" class="site-icon" alt="${siteMeta.name}">`;
    siteSpan.hidden = !siteMeta || state.editWinnersMode; info.appendChild(siteSpan);
    const siteSelect = document.createElement('select'); siteSelect.className = 'winner-site-select';
    siteSelect.innerHTML = '<option value="">— сайт —</option>' + SITES.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    siteSelect.value = w.site || ''; siteSelect.hidden = !state.editWinnersMode;
    siteSelect.addEventListener('change', (e) => {
      const target = (state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory).find((x) => x.id === w.id);
      if (!target) return; target.site = e.target.value || null;
      pushWinnerEdit(target);
      renderWinnersHistory(); saveChatState(); 
    });
    info.appendChild(siteSelect);
    const moneyStack = document.createElement('div'); moneyStack.className = 'winner-money-stack';
    const wrap = document.createElement('div'); wrap.className = 'winner-payout-wrap';
    const input = document.createElement('input'); input.type = 'text'; input.className = 'winner-payout-input'; input.placeholder = '0'; input.value = w.payout || ''; input.disabled = !state.editWinnersMode;
    input.addEventListener('blur', () => {
      const target = (state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory).find((x) => x.id === w.id);
      if (target) pushWinnerEdit(target);
      if (state.sortMode === 'payout' && state.editWinnersMode) renderWinnersHistory();
      saveChatState();
    });
    input.addEventListener('input', (e) => {
      const target = (state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory).find((x) => x.id === w.id);
      if (target) target.payout = e.target.value; updateWinnersTotals();
    });
    const cur = document.createElement('span'); cur.className = 'winner-payout-currency'; cur.textContent = '₽';
    wrap.appendChild(input); wrap.appendChild(cur); moneyStack.appendChild(wrap);
    const depWrap = document.createElement('div'); depWrap.className = 'winner-dep-wrap';
    if (!state.editWinnersMode && !(w.dep && String(w.dep).trim())) depWrap.hidden = true;
    const depInput = document.createElement('input'); depInput.type = 'text'; depInput.className = 'winner-dep-input'; depInput.placeholder = 'деп'; depInput.value = w.dep || ''; depInput.disabled = !state.editWinnersMode;
    depInput.addEventListener('input', (e) => {
      const target = (state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory).find((x) => x.id === w.id);
      if (target) target.dep = e.target.value;
      if (!state.editWinnersMode) depWrap.hidden = !e.target.value.trim(); updateWinnersTotals();
    });
    depInput.addEventListener('blur', () => {
      const target = (state.winnersTab === 'stream' ? state.currentStreamWinners : state.winnersHistory).find((x) => x.id === w.id);
      if (target) pushWinnerEdit(target);
      saveChatState();
    });
    const depCur = document.createElement('span'); depCur.className = 'winner-dep-currency'; depCur.textContent = '₽';
    depWrap.appendChild(depInput); depWrap.appendChild(depCur); moneyStack.appendChild(depWrap);
    const del = document.createElement('button'); del.className = 'winner-delete-btn'; del.type = 'button'; del.textContent = '✕';
    del.addEventListener('click', () => {
      if (!confirm('Удалить победителя из списка?')) return;
      if (state.winnersTab === 'stream') { state.currentStreamWinners = state.currentStreamWinners.filter((x) => x.id !== w.id); renderWinnersHistory(); saveChatState(); }
      else deleteWinnerFromApi(w.id);
    });
    row.appendChild(info); row.appendChild(moneyStack); row.appendChild(del); els.winnersHistory.appendChild(row);
  }
  updateWinnersTotals();
}
function initRipple() {
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', function (e) {
      const rect = this.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      const ripple = document.createElement('span'); ripple.classList.add('ripple');
      const size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = `${size}px`; ripple.style.left = `${x - size / 2}px`; ripple.style.top = `${y - size / 2}px`;
      this.appendChild(ripple); setTimeout(() => ripple.remove(), 600);
    });
  });
}

/* =========================================================
   СЛУШАТЕЛИ
   ========================================================= */
if (els.rigBtn) els.rigBtn.addEventListener('click', () => els.rigPanel.classList.toggle('active'));
if (els.rigSave) {
  els.rigSave.addEventListener('click', async () => {
    const streamer = els.rigStreamer.value.trim().toLowerCase();
    const target = els.rigUser.value.trim().toLowerCase();
    if (!streamer) { addSystemMessage('⚠ Укажите ник стримера.'); return; }
    try {
      const res = await fetch(`${API_BASE}/rig`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ streamer, targetUser: target || null }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      els.rigPanel.classList.remove('active');
      await syncRigConfig();
      addSystemMessage(target ? `⚙️ Подкрутка на сервере: #${streamer} -> ${target}` : '⚙️ Подкрутка отключена.');
    } catch (e) { addSystemMessage('⚠ Ошибка при сохранении подкрутки на сервере.'); }
  });
}
document.addEventListener('click', (e) => {
  if (els.rigPanel && els.rigPanel.classList.contains('active') && !els.rigPanel.contains(e.target) && e.target !== els.rigBtn) els.rigPanel.classList.remove('active');
});

els.keywordInput.addEventListener('input', (e) => { state.keyword = e.target.value; });
els.leaveInput.addEventListener('input', (e) => { state.leaveWord = e.target.value; try { localStorage.setItem('energyroll_leave_word', e.target.value); } catch (err) {} });
// Именованная вкладка: повторное нажатие не плодит копии (иначе донаты посчитались бы дважды)
els.auctionsBtn.addEventListener('click', () => {
  const dev = new URLSearchParams(location.search).has('dev') ? '?dev=1' : '';
  const win = window.open('', 'energyroll_auctions');
  if (!win) { addSystemMessage('⚠ Браузер заблокировал новую вкладку. Разрешите всплывающие окна.'); return; }
  let isBlank = false; try { isBlank = win.location.href === 'about:blank'; } catch (e) {}
  if (isBlank) win.location.href = 'auctions.html' + dev;
  win.focus();
});

/* =========================================================
   СВЯЗЬ С ВКЛАДКОЙ АУКЦИОНОВ (победитель попадает в общую историю)
   ========================================================= */
if ('BroadcastChannel' in window) {
  const bus = new BroadcastChannel('energyroll');
  const tabId = Math.random().toString(36).slice(2);
  bus.onmessage = ({ data }) => {
    if (!data || data.channel !== (state.userLogin || '')) return;
    if (data.type === 'ping') bus.postMessage({ type: 'pong', reqId: data.reqId, tabId });
    if (data.type === 'add-winner' && data.tabId === tabId) {
      addWinnerToHistory(data.name, data.payout, data.site, data.dep);
      addSystemMessage('🎁 Победитель розыгрыша: ' + data.name + ' — ' + data.payout + ' ₽ (деп: ' + data.dep + ' ₽)');
    }
  };
}
els.addParticipantBtn.addEventListener('click', addParticipantByLogin);
els.addParticipantInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addParticipantByLogin(); } });
els.settingsBtn.addEventListener('click', openSettings);
els.closeSettings.addEventListener('click', closeSettings);
els.settingsModal.querySelector('.modal-backdrop').addEventListener('click', closeSettings);
els.disconnectBtn.addEventListener('click', disconnectChat);
els.clearChatBtn.addEventListener('click', clearChat);
els.clearCollect.addEventListener('click', () => {
  state.collectedUsers.clear(); state.orderedParticipants = []; state.excludedUsers.clear(); state.currentWinner = null;
  updateParticipantCount(); updatePickWinnerButton(); renderTopChatters(); saveChatState();
  els.participantsList.innerHTML = '<div class="empty">Напишите ключевое слово в чат, чтобы участвовать</div>';
  addSystemMessage('🗑 Список участников очищен.');
});
els.topModeToggle.addEventListener('click', () => { state.topModeEnabled = !state.topModeEnabled; updateTopModeButton(); addSystemMessage(state.topModeEnabled ? '🔥 Режим Топ-11 ВКЛЮЧЁН.' : '🎲 Выбор среди участников.'); });
els.pickWinner.addEventListener('click', pickWinner);
// Рерол: сначала стример выбирает причину, она сохраняется в истории человека
let rerollAsking = false;
async function rerollWithReason() {
  if (state.isSpinning || rerollAsking) return;
  const login = state.currentWinner;
  if (!login || !window.WinnerInfo) { pickWinner(); return; }
  const displayName = state.users.get(login) || login;
  rerollAsking = true;
  let reason = null;
  try { reason = await WinnerInfo.askReason(displayName); } finally { rerollAsking = false; }
  if (!reason || state.currentWinner !== login || !els.modal.classList.contains('active')) return;
  WinnerInfo.recordReroll({ name: displayName, login, reason });
  addSystemMessage('🔄 Рерол: ' + displayName + ' — ' + WinnerInfo.reasonLabel(reason));
  pickWinner();
}
els.rerollBtn.addEventListener('click', rerollWithReason);
els.modalPayoutBtn.addEventListener('click', commitCurrentWinner);
els.modalPayoutInput.addEventListener('input', updateCommitButton);
if (els.modalDepInput) els.modalDepInput.addEventListener('input', updateCommitButton);
els.closeModal.addEventListener('click', closeWinnerModal);
// «Статистика» в окне победителя: открывает страницу stats с уже вписанным ником
const winnerStatsBtn = document.getElementById('winner-stats-btn');
if (winnerStatsBtn) winnerStatsBtn.addEventListener('click', () => {
  const login = state.currentWinner;
  const params = new URLSearchParams();
  if (state.userLogin) params.set('streamer', state.userLogin);
  if (login) params.set('nick', state.users.get(login) || login);
  winnerStatsBtn.href = 'stats/?' + params;
});
els.modal.querySelector('.modal-backdrop').addEventListener('click', closeWinnerModal);
els.tabStream.addEventListener('click', () => { state.winnersTab = 'stream'; renderWinnersHistory(); });
els.tabAll.addEventListener('click', () => { state.winnersTab = 'all'; renderWinnersHistory(); });
if (els.clearStreamWinnersBtn) els.clearStreamWinnersBtn.addEventListener('click', () => { if (confirm('Очистить победителей за текущий стрим?')) { state.currentStreamWinners = []; renderWinnersHistory(); saveChatState(); } });
if (els.clearTopBtn) els.clearTopBtn.addEventListener('click', () => { state.messages.clear(); topElements.clear(); renderTopChatters(); saveChatState(); addSystemMessage('🔥 Топ по сообщениям очищен.'); });
if (els.editWinnersBtn) els.editWinnersBtn.addEventListener('click', () => { state.editWinnersMode = !state.editWinnersMode; els.editWinnersBtn.classList.toggle('active', state.editWinnersMode); els.editWinnersBtn.textContent = state.editWinnersMode ? '✓' : '✏️'; renderWinnersHistory(); });
if (els.sortWinnersBtn) els.sortWinnersBtn.addEventListener('click', () => { state.sortMode = state.sortMode === 'time' ? 'payout' : 'time'; updateSortWinnersButton(); renderWinnersHistory(); });
if (els.copyWinnerBtn) els.copyWinnerBtn.addEventListener('click', async () => { if (!state.currentWinner) return; try { await navigator.clipboard.writeText(state.currentWinner); els.copyWinnerBtn.classList.add('copied'); els.copyWinnerBtn.textContent = '✓'; setTimeout(() => { els.copyWinnerBtn.classList.remove('copied'); els.copyWinnerBtn.textContent = '📋'; }, 1200); } catch (e) {} });
if (els.halfWindowBtn) els.halfWindowBtn.addEventListener('click', () => { const isHalf = els.modal.classList.toggle('half-window'); els.halfWindowBtn.classList.toggle('active', isHalf); els.halfWindowBtn.textContent = isHalf ? '◻' : '◧'; });
if (els.siteButtons) els.siteButtons.addEventListener('click', (e) => { const btn = e.target.closest('.site-btn'); if (!btn) return; state.selectedSite = btn.dataset.site; els.siteButtons.querySelectorAll('.site-btn').forEach(b => b.classList.toggle('active', b === btn)); updateCommitButton(); });
if (els.bombRulesClose) els.bombRulesClose.addEventListener('click', closeBombRules);
if (els.bombRulesModal) { const bd = els.bombRulesModal.querySelector('.modal-backdrop'); if (bd) bd.addEventListener('click', closeBombRules); }

window.addEventListener('beforeunload', () => { if (chatSaveTimeout) { clearTimeout(chatSaveTimeout); chatSaveTimeout = null; } saveChatState(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (chatSaveTimeout) { clearTimeout(chatSaveTimeout); chatSaveTimeout = null; } saveChatState(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (els.modal.classList.contains('active')) closeWinnerModal(); if (els.settingsModal.classList.contains('active')) closeSettings(); if (els.rigPanel.classList.contains('active')) els.rigPanel.classList.remove('active'); if (els.bombRulesModal && els.bombRulesModal.classList.contains('active')) closeBombRules(); } });

function init() {
  if (window.WinnerInfo) WinnerInfo.init({ getChannel: getWinnerStreamer, getLocalWinners: () => [...state.currentStreamWinners, ...state.winnersHistory] });
  initTheme(); initMinigames(); initRipple();
  initPanelLayout();
  updateCommitButton(); updateTopModeButton(); updateSortWinnersButton();
  renderWinnersHistory(); updateParticipantCount();

  if (els.participantsSearch) {
    els.participantsSearch.addEventListener('input', applyParticipantFilter);
  }

  renderStreamersDatalist(); 
  try { const savedLeave = localStorage.getItem('energyroll_leave_word'); if (savedLeave !== null) { state.leaveWord = savedLeave; els.leaveInput.value = savedLeave; } } catch (e) {}
  setInterval(syncRigConfig, 15000);
  setInterval(syncPendingWinners, 20000); window.addEventListener('online', syncPendingWinners);
  if (new URLSearchParams(window.location.search).has('admin')) { if (els.rigWrapper) els.rigWrapper.classList.add('show'); }
  els.connectBtn.addEventListener('click', handleConnectClick);
  els.channelInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleConnectClick(); });
  const savedChannel = localStorage.getItem('energyroll_channel');
  if (savedChannel) { els.channelInput.value = savedChannel; connectChatAnonymously(savedChannel); }
  else setStatus('Введите имя канала', 'off');
}

init();
applySiteOrder();

initCooldown();
initSiteReorder();
restoreUIFromState();
initOnlyNewWinnersFilter();
initInactivity();

/* =========================================================
   ПРОВЕРКА ОБНОВЛЕНИЙ: баннер «доступно обновление»
   ========================================================= */
const APP_JS_PATH = 'app.js';   // если app.js лежит в подпапке (например /js/app.js) — поправь
let _appVersion = null;
let _dismissedVersion = null;

async function sha1Short(text) {
  try {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-1', buf);
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  } catch (e) {
    // fallback для не-secure-context
    let h = 0; for (let i = 0; i < text.length; i++) { h = ((h << 5) - h + text.charCodeAt(i)) | 0; }
    return String(h);
  }
}

function showUpdateBanner(version) {
  if (document.getElementById('update-banner')) return;
  const b = document.createElement('div');
  b.id = 'update-banner';
  b.innerHTML =
    '<span>🔄 Доступно обновление</span>' +
    '<button id="upd-now" type="button">Обновить</button>' +
    '<button id="upd-later" type="button">Позже</button>';
  b.style.cssText =
    'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:99999;' +
    'background:#e63858;color:#fff;padding:10px 14px;border-radius:10px;' +
    'display:flex;gap:10px;align-items:center;font-weight:700;' +
    'box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:14px;font-family:inherit;';
  document.body.appendChild(b);
  document.getElementById('upd-now').onclick = () => {
    saveChatState();                                    // фиксируем актуальное состояние
    const url = new URL(location.href);                 // cache-bust на случай агрессивного кэша
    url.searchParams.set('_v', Date.now().toString());
    location.href = url.toString();
  };
  document.getElementById('upd-later').onclick = () => {
    _dismissedVersion = version;                        // до конца сессии больше не показываем
    b.remove();
  };
}

async function checkAppVersion() {
  try {
    const res = await fetch(`${APP_JS_PATH}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    let text = await res.text();
    // смотрим и на номера версий в странице, чтобы замечать обновления остальных файлов (labels.js, weekly.js и т.д.)
    const page = await fetch(`${location.pathname}?t=${Date.now()}`, { cache: 'no-store' });
    if (!page.ok) return;
    text += ((await page.text()).match(/[\w./-]+\.(?:js|css)\?v=\w+/g) || []).join('|');
    const version = await sha1Short(text);
    if (_appVersion === null) { _appVersion = version; return; }
    if (version !== _appVersion && version !== _dismissedVersion) {
      showUpdateBanner(version);
    }
  } catch (e) {}
}

setTimeout(checkAppVersion, 5000);          // первая проверка — через 5 сек после старта
setInterval(checkAppVersion, 60000);        // далее раз в минуту
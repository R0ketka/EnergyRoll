import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Winner from './models/Winner.js';
import State from './models/State.js';
import Rig from './models/Rig.js';
import Reroll, { REROLL_REASONS } from './models/Reroll.js';

// Ошибка в async-обработчике отдаёт 500, а не вешает запрос и не роняет сервер
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch((e) => { console.error(e); if (!res.headersSent) res.status(500).json({ error: e.message }); });

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI is not set');
  process.exit(1);
}

app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));

// ---------- ПАРОЛИ ----------
// Задаются только в настройках сервера (Render → Environment): SITE_PASSWORD и ADMIN_PASSWORD
// случайный пробел или строчные буквы в названии переменной не мешают
const env = (name) => String(Object.entries(process.env).find(([k]) => k.trim().toUpperCase() === name)?.[1] || '').trim();
const PASSWORDS = { site: env('SITE_PASSWORD'), admin: env('ADMIN_PASSWORD') };
console.log(`🔒 SITE_PASSWORD: ${PASSWORDS.site ? 'задан' : 'НЕ ЗАДАН'}, ADMIN_PASSWORD: ${PASSWORDS.admin ? 'задан' : 'НЕ ЗАДАН'}`);
const TOKEN_TTL = 12 * 60 * 60 * 1000;
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
// подпись зависит от самого пароля: сменили пароль — старые пропуски перестают действовать
const sign = (role, exp) => crypto.createHmac('sha256', PASSWORDS[role]).update(`${role}.${exp}`).digest('hex');
const rolesOf = (req) => String(req.get('X-Auth') || '').split(',').slice(0, 4).map((t) => {
  const [role, exp, sig] = t.trim().split('.');
  if (!['site', 'admin'].includes(role) || !PASSWORDS[role] || !(Number(exp) > Date.now())) return null;
  return crypto.timingSafeEqual(sha(sig), sha(sign(role, exp))) ? role : null;
}).filter(Boolean);

const fails = new Map(); // ip -> { count, until }
app.set('trust proxy', 1);
// Проверка настройки: показывает только, заданы ли пароли, но не сами пароли
app.get('/api/auth/status', (req, res) => res.json({ site: !!PASSWORDS.site, admin: !!PASSWORDS.admin }));
app.post('/api/auth', (req, res) => {
  const { role, password } = req.body || {};
  if (!['site', 'admin'].includes(role)) return res.status(400).json({ error: 'bad role' });
  if (!PASSWORDS[role]) return res.status(503).json({ error: 'password not set' });
  const now = Date.now();
  let f = fails.get(req.ip);
  if (!f || f.until < now) f = { count: 0, until: now + 15 * 60 * 1000 };
  if (f.count >= 10) return res.status(429).json({ error: 'too many attempts' });
  if (!crypto.timingSafeEqual(sha(String(password || '').trim()), sha(PASSWORDS[role]))) {
    f.count++; fails.set(req.ip, f);
    return res.status(401).json({ error: 'wrong password' });
  }
  fails.delete(req.ip);
  const exp = now + TOKEN_TTL;
  res.json({ token: `${role}.${exp}.${sign(role, exp)}` });
});

// ---------- Публичная статистика зрителя (stats.html), без пароля ----------
// Отдаёт только победы и рероллы по точному нику. Депозиты не отдаются.
const hits = new Map(); // ip -> { count, until }
app.get('/api/public/stats', h(async (req, res) => {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  let v = hits.get(req.ip);
  if (!v || v.until < now) { v = { count: 0, until: now + 60 * 1000 }; hits.set(req.ip, v); }
  if (++v.count > 30) return res.status(429).json({ error: 'too many requests' });

  const clean = (x) => (typeof x === 'string' ? x.trim().replace(/^[@#]/, '').slice(0, 40) : '');
  const streamer = clean(req.query.streamer).toLowerCase(), nick = clean(req.query.nick);
  if (!streamer || !nick) return res.status(400).json({ error: 'streamer and nick required' });
  const wins = await Winner.find({ streamer, name: nick }).collation({ locale: 'ru', strength: 2 })
    .sort({ createdAt: -1 }).limit(1000).lean();
  const rerolls = await Reroll.find({ streamer, $or: [{ name: nick }, { login: nick }] })
    .collation({ locale: 'ru', strength: 2 }).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ rerolls: rerolls.map((r) => ({ reason: r.reason, comment: r.comment || '', createdAt: r.createdAt })), wins: wins.map((w) => ({ payout: w.payout, site: w.site, forPoints: !!w.forPoints, createdAt: w.createdAt })) });
}));

// Всё остальное в /api — только с пропуском
app.use('/api', (req, res, next) => {
  const roles = rolesOf(req);
  if (!roles.length) return res.status(401).json({ error: 'auth required' });
  req.isAdmin = roles.includes('admin');
  next();
});
const adminOnly = (req, res, next) => (req.isAdmin ? next() : res.status(403).json({ error: 'admin only' }));

mongoose.connect(MONGODB_URI, { dbName: 'energyroll' })
  .then(() => console.log('✅ MongoDB connected'))
  .catch((e) => { console.error('❌ MongoDB error:', e.message); process.exit(1); });

// ---------- Победители ----------
app.get('/api/winners', h(async (req, res) => {
  const { streamer, from, to } = req.query;
  const filter = {};
  if (streamer) filter.streamer = String(streamer).toLowerCase();
  if (from || to) {
    filter.createdAt = {};
    if (from) {
      const d = new Date(String(from));
      if (!isNaN(d.getTime())) filter.createdAt.$gte = d;
    }
    if (to) {
      const d = new Date(String(to));
      if (!isNaN(d.getTime())) filter.createdAt.$lte = d;
    }
    if (!Object.keys(filter.createdAt).length) delete filter.createdAt;
  }

  let query = Winner.find(filter).sort({ createdAt: -1 });
  if (req.query.all === '1') {
    query = query.limit(5000);            
  } else {
    query = query.limit((from || to) ? 500 : 100);
  }
  const list = await query.lean();
  res.json(list.map((w) => ({ ...w, id: w._id })));
}));

app.post('/api/winners', h(async (req, res) => {
  const { name, payout, dep, site, streamer, forPoints } = req.body;
  if (!name || !streamer) return res.status(400).json({ error: 'name and streamer required' });
  const doc = await Winner.create({
    name, payout, dep, site,
    streamer: String(streamer).toLowerCase(),
    forPoints: !!forPoints
  });
  res.status(201).json({ ...doc.toObject(), id: doc._id });
}));

app.put('/api/winners/:id', h(async (req, res) => {
  const { payout, dep, site } = req.body;
  const updated = await Winner.findByIdAndUpdate(req.params.id, { $set: { payout, dep, site } }, { new: true }).lean();
  if (!updated) return res.status(404).json({ error: 'not found' });
  res.json({ ...updated, id: updated._id });
}));

app.delete('/api/winners/:id', h(async (req, res) => {
  await Winner.findByIdAndDelete(req.params.id);
  res.status(204).end();
}));

// ---------- История человека (кнопка «Информация» в окне победителя) ----------
// Ищем без учёта регистра сразу по нескольким вариантам ника (логин и отображаемое имя)
const CI = { locale: 'ru', strength: 2 };
const parseNames = (raw) => [...new Set(String(raw || '').split(',').map((s) => s.trim().replace(/^@/, '')).filter(Boolean))].slice(0, 5);

app.get('/api/history', h(async (req, res) => {
  try {
    const streamer = String(req.query.streamer || '').toLowerCase();
    const names = parseNames(req.query.names);
    if (!streamer || !names.length) return res.status(400).json({ error: 'streamer and names required' });
    const [wins, rerolls] = await Promise.all([
      Winner.find({ streamer, name: { $in: names } }).collation(CI).sort({ createdAt: -1 }).limit(50).lean(),
      Reroll.find({ streamer, $or: [{ name: { $in: names } }, { login: { $in: names } }] }).collation(CI).sort({ createdAt: -1 }).limit(50).lean()
    ]);
    res.json({
      wins: wins.map((w) => ({ id: w._id, name: w.name, payout: w.payout, dep: w.dep, site: w.site, createdAt: w.createdAt })),
      rerolls: rerolls.map((r) => ({ id: r._id, name: r.name, reason: r.reason, comment: r.comment || '', createdAt: r.createdAt }))
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
}));

// список рероллов за период — для «Итогов недели»
app.get('/api/rerolls', h(async (req, res) => {
  const streamer = String(req.query.streamer || '').toLowerCase();
  if (!streamer) return res.status(400).json({ error: 'streamer required' });
  const filter = { streamer }, from = new Date(String(req.query.from || ''));
  if (!isNaN(from)) filter.createdAt = { $gte: from };
  const list = await Reroll.find(filter).sort({ createdAt: -1 }).limit(2000).lean();
  res.json(list.map((r) => ({ name: r.name, reason: r.reason, createdAt: r.createdAt })));
}));

app.post('/api/rerolls', h(async (req, res) => {
  try {
    const { streamer, name, login, reason, comment, createdAt } = req.body || {};
    if (!streamer || !name) return res.status(400).json({ error: 'streamer and name required' });
    if (!REROLL_REASONS.includes(reason)) return res.status(400).json({ error: 'bad reason' });
    const when = createdAt && !isNaN(new Date(createdAt)) ? new Date(createdAt) : new Date();
    const doc = await Reroll.create({ streamer, name: String(name).slice(0, 60), login: String(login || '').slice(0, 60), reason, comment: String(comment || '').slice(0, 120), createdAt: when });
    res.status(201).json({ id: doc._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
}));

// ---------- ПОДКРУТКА ----------
app.get('/api/rig/:streamer', h(async (req, res) => {
  const { streamer } = req.params;
  const rig = await Rig.findOne({ streamer: streamer.toLowerCase() });
  if (!rig) return res.json({ targetUser: null, isUsed: true });
  res.json({ targetUser: rig.targetUser, isUsed: rig.isUsed });
}));

app.post('/api/rig', adminOnly, h(async (req, res) => {
  const { streamer, targetUser } = req.body;
  if (!streamer) return res.status(400).json({ error: 'streamer required' });
  
  let rig = await Rig.findOne({ streamer: streamer.toLowerCase() });
  if (rig) {
    rig.targetUser = targetUser ? targetUser.toLowerCase() : null;
    rig.isUsed = false; // Сбрасываем, чтобы подкрутка снова сработала
    await rig.save();
  } else {
    rig = await Rig.create({ streamer: streamer.toLowerCase(), targetUser: targetUser ? targetUser.toLowerCase() : null, isUsed: false });
  }
  res.json(rig);
}));

app.post('/api/rig/use', h(async (req, res) => {
  const { streamer } = req.body;
  if (streamer) {
    await Rig.updateOne({ streamer: streamer.toLowerCase() }, { $set: { isUsed: true } });
  }
  res.json({ success: true });
}));

// ---------- Телеграм победителей (только с паролем, в публичную статистику не попадает) ----------
const Contact = mongoose.model('Contact', new mongoose.Schema({
  login: { type: String, required: true, unique: true },
  telegram: { type: String, default: '', maxlength: 64 }
}, { timestamps: true }));
const loginOf = (req) => String(req.params.login || '').trim().toLowerCase().slice(0, 40);

app.get('/api/contacts/:login', h(async (req, res) => {
  const c = await Contact.findOne({ login: loginOf(req) });
  res.json({ telegram: c ? c.telegram : '' });
}));

app.put('/api/contacts/:login', h(async (req, res) => {
  const telegram = typeof req.body?.telegram === 'string' ? req.body.telegram.trim().slice(0, 64) : '';
  await Contact.updateOne({ login: loginOf(req) }, { $set: { telegram } }, { upsert: true });
  res.json({ telegram });
}));

app.listen(PORT, () => console.log(`🚀 API on :${PORT}`));

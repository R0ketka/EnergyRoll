import 'dotenv/config';
import express from 'express';
import cors from 'cors';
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

app.post('/api/rig', h(async (req, res) => {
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

app.listen(PORT, () => console.log(`🚀 API on :${PORT}`));

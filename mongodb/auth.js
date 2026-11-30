const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { randomBytes, createHash } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const User = require('./models/User');
const Signup = require('./models/Signup');
const { sendSignup } = require('./mail');
const { mongoose } = require('./db');

const issuer = 'game-media-mongodb';
const router = express.Router();
const limit = max => rateLimit({
  windowMs: 15 * 60_000, limit: max, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Слишком много попыток. Попробуй через несколько минут.' },
});
const digest = token => createHash('sha256').update(token).digest('hex');
function readEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

function signIn(res, user, status = 200) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256', issuer, expiresIn: '1h',
  });
  return res.status(status).json({ token });
}

router.post('/register', limit(12), async (req, res) => {
  const email = readEmail(req.body?.email);
  if (!email) return res.status(400).json({ error: 'Введи корректный email.' });
  const accepted = () => res.status(202).json({ message: 'Если адрес доступен, письмо придёт на указанную почту.' });
  if (await User.exists({ email })) return accepted();

  const token = randomBytes(32).toString('hex');
  const hash = digest(token);
  const now = new Date();
  try {
    await Signup.findOneAndUpdate(
      { _id: email, resendAt: { $lte: now } },
      { $set: { digest: hash, expiresAt: new Date(+now + 20 * 60_000), resendAt: new Date(+now + 60_000) } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code === 11000) return accepted();
    throw error;
  }

  try {
    await sendSignup(email, token);
  } catch (error) {
    await Signup.deleteOne({ _id: email, digest: hash });
    console.error('Signup mail failed:', error.code || error.name);
    return res.status(503).json({ error: 'Почтовый сервис сейчас недоступен. Попробуй снова чуть позже.' });
  }
  return accepted();
});

router.post('/verify-email', limit(25), async (req, res) => {
  const { token, name, password } = req.body || {};
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ error: 'Некорректная ссылка подтверждения.' });
  }
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 24) {
    return res.status(400).json({ error: 'Имя должно содержать от 1 до 24 символов.' });
  }
  if (typeof password !== 'string' || password.trim().length < 10 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Пароль должен содержать от 10 символов и занимать не больше 72 байт.' });
  }
  const hash = digest(token);
  if (!await Signup.exists({ digest: hash, expiresAt: { $gt: new Date() } })) {
    return res.status(410).json({ error: 'Ссылка истекла или уже использована. Запроси новое письмо.' });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  // Consume the exact link atomically. Concurrent requests cannot use it twice.
  const signup = await Signup.findOneAndDelete({ digest: hash, expiresAt: { $gt: new Date() } });
  if (!signup) return res.status(410).json({ error: 'Ссылка истекла или уже использована.' });
  try {
    const user = await User.create({ email: signup.id, name: name.trim(), passwordHash, emailVerifiedAt: new Date() });
    return signIn(res, user, 201);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Аккаунт уже существует. Войди по email.' });
    throw error;
  }
});

router.post('/login', limit(30), async (req, res) => {
  const email = readEmail(req.body?.email);
  const password = req.body?.password;
  if (!email || typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Проверь email и пароль.' });
  }
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Неверный email или пароль.' });
  }
  return signIn(res, user);
});

async function authenticate(req, res, next) {
  const match = req.get('Authorization')?.match(/^Bearer (\S+)$/i);
  if (!match) return res.status(401).json({ error: 'Bearer token is required' });
  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'], issuer });
    if (!mongoose.isObjectIdOrHexString(payload.id)) throw new Error('Invalid id');
  } catch {
    return res.status(401).json({ error: 'Invalid or expired MongoDB token' });
  }
  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ error: 'User not found' });
  req.user = { id: user.id, email: user.email, name: user.name };
  return next();
}

router.get('/profile', authenticate, (req, res) => res.json(req.user));
module.exports = { router, authenticate };

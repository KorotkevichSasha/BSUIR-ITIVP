const express = require('express');
const path = require('node:path');
const { mongoose } = require('./config/db');
const { router: authRouter } = require('./features/auth/routes');
const { router: postsRouter } = require('./features/posts/routes');
const bookmarksRouter = require('./features/bookmarks/routes');

const app = express();
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
app.use('/media', express.static(path.join(__dirname, '../public/media')));
app.get('/', (_req, res) => res.json({ message: 'Game Media API', storage: 'MongoDB' }));
app.get('/health', async (_req, res) => {
  try {
    await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
    return res.json({ status: 'ok', mongo: 'ok' });
  } catch {
    return res.status(503).json({ status: 'unavailable', mongo: 'unavailable' });
  }
});
app.use('/auth', authRouter);
app.use('/posts', postsRouter);
app.use('/bookmarks', bookmarksRouter);
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code === 11000) return res.status(409).json({ error: 'Duplicate value' });
  if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) {
    return res.status(400).json({ error: 'Invalid document fields or values' });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'JSON body is too large' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('Game Media API error:', error.name);
  return res.status(503).json({ error: 'Service unavailable. Retry later.' });
});

module.exports = app;

const express = require('express');
const { mongoose } = require('../../config/db');
const { authenticate } = require('../auth/routes');

const schema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'MongoUser' },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  url: { type: String, required: true, trim: true, maxlength: 500 },
  note: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true, versionKey: false });
schema.index({ ownerId: 1, createdAt: -1 });
const Bookmark = mongoose.model('Bookmark', schema);

const router = express.Router();
router.use(authenticate);

function values(body) {
  if (!body || typeof body.title !== 'string' || typeof body.url !== 'string'
    || (body.note !== undefined && typeof body.note !== 'string')) return null;
  const title = body.title.trim(), url = body.url.trim(), note = body.note?.trim() ?? '';
  if (!title || title.length > 120 || url.length > 500 || note.length > 300) return null;
  if (!/^\/media\/[a-z0-9._-]+$/i.test(url)) {
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) return null;
    } catch { return null; }
  }
  return { title, url, note };
}

router.param('id', (_req, res, next, id) => mongoose.isObjectIdOrHexString(id)
  ? next() : res.status(400).json({ error: 'Неверный идентификатор.' }));
router.get('/', async (req, res) => res.json(await Bookmark.find({ ownerId: req.user.id }).sort({ createdAt: -1 })));
router.post('/', async (req, res) => {
  const data = values(req.body);
  return data ? res.status(201).json(await Bookmark.create({ ...data, ownerId: req.user.id }))
    : res.status(400).json({ error: 'Проверьте название, ссылку и заметку.' });
});
router.put('/:id', async (req, res) => {
  const data = values(req.body);
  if (!data) return res.status(400).json({ error: 'Проверьте название, ссылку и заметку.' });
  const item = await Bookmark.findOneAndUpdate({ _id: req.params.id, ownerId: req.user.id },
    { $set: data }, { returnDocument: 'after', runValidators: true });
  return item ? res.json(item) : res.status(404).json({ error: 'Закладка не найдена.' });
});
router.delete('/:id', async (req, res) => {
  const item = await Bookmark.findOneAndDelete({ _id: req.params.id, ownerId: req.user.id });
  return item ? res.json(item) : res.status(404).json({ error: 'Закладка не найдена.' });
});
module.exports = router;

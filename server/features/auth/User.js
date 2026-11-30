const { mongoose } = require('../../config/db');
const schema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { type: String, required: function () { return !this.googleSub; }, select: false },
  googleSub: String,
  name: { type: String, trim: true, maxlength: 24 },
  emailVerifiedAt: Date,
  role: { type: String, enum: ['user'], default: 'user' },
}, { timestamps: true, strict: 'throw' });
schema.index({ email: 1 }, { unique: true });
schema.index({ googleSub: 1 }, { unique: true, sparse: true });
module.exports = mongoose.model('MongoUser', schema, 'users');

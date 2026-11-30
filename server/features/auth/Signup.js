const { mongoose } = require('../../config/db');

const schema = new mongoose.Schema({
  _id: String,
  digest: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  resendAt: { type: Date, required: true },
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ digest: 1 }, { unique: true });

module.exports = mongoose.model('Signup', schema);

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Only the bcrypt hash is stored, never the plain password.
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['officer'], default: 'officer' },
  },
  {
    timestamps: true,
    toJSON: {
      // Never leak the hash if a user document is ever serialized.
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);

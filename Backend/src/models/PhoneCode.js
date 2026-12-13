import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    phone: { type: String, index: true },
    email: { type: String, lowercase: true, trim: true, index: true },
    purpose: { type: String, enum: ['verify'], required: true },
    codeHash: { type: String, required: true },
    signupTokenHash: { type: String },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('PhoneCode', schema);

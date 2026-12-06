import mongoose from 'mongoose';
import slugify from 'slugify';

const promotionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    description: String,
    bannerImage: String,
    startsAt: Date,
    endsAt: Date,
    isActive: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

promotionSchema.virtual('isLive').get(function () {
  const now = new Date();
  return this.isActive && (!this.startsAt || this.startsAt <= now) && (!this.endsAt || this.endsAt >= now);
});

promotionSchema.pre('validate', function () {
  if (this.isModified('name') || !this.slug) {
    const suffix = Math.random().toString(36).slice(2, 6);
    this.slug = `${slugify(this.name, { lower: true, strict: true })}-${suffix}`;
  }
});

export const liveFilter = () => {
  const now = new Date();
  return {
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gte: now } }] },
    ],
  };
};

export default mongoose.model('Promotion', promotionSchema);

import mongoose from 'mongoose';
import slugify from 'slugify';

const promotionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    description: String,
    /** Shown on the promotions page while the promo is switched on but has not started yet. */
    comingSoonMessage: String,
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

/** off | upcoming | live | ended */
export function promoPhase(promo, now = new Date()) {
  if (!promo?.isActive) return 'off';
  if (promo.endsAt && new Date(promo.endsAt) < now) return 'ended';
  if (promo.startsAt && new Date(promo.startsAt) > now) return 'upcoming';
  return 'live';
}

/** Switched on and not past end — includes upcoming (for countdown / coming-soon page). */
export const activeWindowFilter = () => {
  const now = new Date();
  return {
    isActive: true,
    $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gte: now } }],
  };
};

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

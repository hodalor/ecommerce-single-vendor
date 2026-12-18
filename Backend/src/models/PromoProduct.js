import mongoose from 'mongoose';

const promoProductSchema = new mongoose.Schema(
  {
    promotion: { type: mongoose.Schema.Types.ObjectId, ref: 'Promotion', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    promoPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

promoProductSchema.index({ promotion: 1, product: 1 }, { unique: true });

/**
 * Public/admin shape for a single-product promo deal.
 * Expects `product` populated. `promotion` may be a doc or plain object.
 */
export function describePromoProduct(deal, promotion) {
  const d = typeof deal.toObject === 'function' ? deal.toObject() : { ...deal };
  const p = d.product;
  const promo = promotion || d.promotion;
  const now = new Date();
  const promoLive =
    promo && typeof promo === 'object'
      ? promo.isActive &&
        (!promo.startsAt || new Date(promo.startsAt) <= now) &&
        (!promo.endsAt || new Date(promo.endsAt) >= now)
      : false;

  if (!p || !p._id) {
    return {
      ...d,
      product: null,
      originalPrice: 0,
      savings: 0,
      inStock: false,
      available: false,
      problems: ['Product was deleted'],
    };
  }

  const originalPrice = Number(p.price) || 0;
  const problems = [];
  if (p.status !== 'active') problems.push(`${p.name} is not active`);
  if ((p.stock || 0) < 1) problems.push(`${p.name} is out of stock`);

  return {
    ...d,
    originalPrice,
    compareAtPrice: p.compareAtPrice > originalPrice ? p.compareAtPrice : originalPrice,
    savings: Math.max(0, originalPrice - Number(d.promoPrice || 0)),
    inStock: p.status === 'active' && (p.stock || 0) > 0,
    problems,
    available: Boolean(d.isActive && promoLive && p.status === 'active' && (p.stock || 0) > 0),
  };
}

export default mongoose.model('PromoProduct', promoProductSchema);

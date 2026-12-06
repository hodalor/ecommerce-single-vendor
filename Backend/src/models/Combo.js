import mongoose from 'mongoose';

const comboItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, min: 1, default: 1 },
  },
  { _id: false }
);

const comboSchema = new mongoose.Schema(
  {
    promotion: { type: mongoose.Schema.Types.ObjectId, ref: 'Promotion', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: String,
    items: {
      type: [comboItemSchema],
      validate: { validator: (v) => v.length >= 1, message: 'A combo needs at least one product' },
    },
    price: { type: Number, required: true, min: 0 },
    image: String,
    imageIsCustom: { type: Boolean, default: false },
    isActive: { type: Boolean, default: false },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

/**
 * Adds derived pricing and availability. Expects `items.product` to be populated.
 * A combo is purchasable only while every component has enough stock for one combo.
 */
export function describeCombo(combo, promotion) {
  const c = typeof combo.toObject === 'function' ? combo.toObject() : combo;
  let regularPrice = 0;
  let costPrice = 0;
  let maxQuantity = Infinity;
  const problems = [];

  for (const item of c.items) {
    const p = item.product;
    if (!p || !p._id) {
      problems.push('A product in this combo was deleted');
      maxQuantity = 0;
      continue;
    }
    regularPrice += p.price * item.quantity;
    costPrice += (p.costPrice || 0) * item.quantity;
    const possible = p.status === 'active' ? Math.floor(p.stock / item.quantity) : 0;
    if (p.status !== 'active') problems.push(`${p.name} is not active`);
    else if (possible < 1)
      problems.push(p.stock > 0 ? `${p.name}: only ${p.stock} left, combo needs ${item.quantity}` : `${p.name} is out of stock`);
    maxQuantity = Math.min(maxQuantity, possible);
  }
  if (!Number.isFinite(maxQuantity)) maxQuantity = 0;

  const promo = promotion || c.promotion;
  const promoLive =
    promo && typeof promo === 'object'
      ? promo.isActive &&
        (!promo.startsAt || new Date(promo.startsAt) <= new Date()) &&
        (!promo.endsAt || new Date(promo.endsAt) >= new Date())
      : true;

  return {
    ...c,
    regularPrice,
    costPrice,
    profit: c.price - costPrice,
    savings: Math.max(0, regularPrice - c.price),
    inStock: maxQuantity > 0,
    maxQuantity,
    problems,
    available: Boolean(c.isActive && promoLive && maxQuantity > 0),
  };
}

export default mongoose.model('Combo', comboSchema);

import mongoose from 'mongoose';
import slugify from 'slugify';

const specSchema = new mongoose.Schema({ key: String, value: String }, { _id: false });

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    sku: { type: String, unique: true, sparse: true, trim: true },
    brand: { type: String, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    description: { type: String, default: '' },
    highlights: [String],
    specs: [specSchema],
    images: [String],
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    condition: { type: String, enum: ['new', 'refurbished', 'used'], default: 'new' },
    warranty: String,
    returns: {
      enabled: { type: Boolean, default: false },
      days: { type: Number, default: 0, min: 0 },
    },
    tags: [String],
    isFeatured: { type: Boolean, default: false },
    isFlashDeal: { type: Boolean, default: false },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active' },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, status: 1, price: 1 });

productSchema.virtual('discountPercent').get(function () {
  if (!this.compareAtPrice || this.compareAtPrice <= this.price) return 0;
  return Math.round(((this.compareAtPrice - this.price) / this.compareAtPrice) * 100);
});

productSchema.virtual('inStock').get(function () {
  return this.stock > 0;
});

productSchema.pre('validate', function () {
  if (this.isModified('name') || !this.slug) {
    const suffix = Math.random().toString(36).slice(2, 7);
    this.slug = `${slugify(this.name, { lower: true, strict: true })}-${suffix}`;
  }
});

export default mongoose.model('Product', productSchema);

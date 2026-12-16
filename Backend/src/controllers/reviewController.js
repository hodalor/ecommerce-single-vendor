import Review from '../models/Review.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { getSettings } from '../services/settings.js';

async function reviewsOn() {
  const settings = await getSettings();
  return settings.store?.reviewsEnabled === true;
}

async function recount(productId) {
  const stats = await Review.aggregate([
    { $match: { product: productId } },
    { $group: { _id: '$product', rating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
  ]);
  const row = stats[0];
  await Product.updateOne(
    { _id: productId },
    { rating: row ? Math.round(row.rating * 10) / 10 : 0, reviewCount: row?.reviewCount || 0 }
  );
}

export async function listReviews(req, res) {
  if (!(await reviewsOn())) return res.json({ reviews: [] });
  const reviews = await Review.find({ product: req.params.id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ reviews });
}

export async function createReview(req, res) {
  if (!(await reviewsOn())) throw ApiError.badRequest('Reviews are turned off');
  const product = await Product.findById(req.params.id);
  if (!product || product.status !== 'active') throw ApiError.notFound('Product not found');
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw ApiError.badRequest('Pick a rating from 1 to 5');
  if (comment.length < 3) throw ApiError.badRequest('Write a short comment');
  const bought = await Order.exists({
    customer: req.user._id,
    status: { $nin: ['cancelled', 'awaiting_payment'] },
    'items.product': product._id,
  });
  if (!bought) throw ApiError.badRequest('You can rate a product after you have ordered it');
  const review = await Review.findOneAndUpdate(
    { product: product._id, user: req.user._id },
    { name: req.user.name, rating, comment },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await recount(product._id);
  res.status(201).json({ review });
}

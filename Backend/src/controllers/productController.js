import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { ApiError, paginate } from '../utils/ApiError.js';
import { can } from '../config/access.js';
import { visibleCategoryIds } from '../services/catalog.js';
import { getSettings } from '../services/settings.js';
import { withPublicMedia } from '../services/storage.js';

const SORTS = {
  newest: { createdAt: -1 },
  featured: { isFeatured: -1, createdAt: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  popular: { soldCount: -1, createdAt: -1 },
  rating: { rating: -1, createdAt: -1 },
};

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listProducts(req, res) {
  const { q, category, brand, minPrice, maxPrice, featured, flash, condition, inStock, sort, status } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const isAdmin = can(req.user, 'products.view') || can(req.user, 'products.manage');

  const filter = {};
  if (isAdmin && status) filter.status = status;
  else if (!isAdmin) filter.status = 'active';

  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const matchedCategories = await Category.find({ name: rx }).select('_id');
    filter.$or = [
      { name: rx },
      { brand: rx },
      { tags: rx },
      { sku: rx },
      { description: rx },
      ...(matchedCategories.length ? [{ category: { $in: matchedCategories.map((c) => c._id) } }] : []),
    ];
  }
  if (!isAdmin) {
    const visible = await visibleCategoryIds();
    if (!visible.length) return res.json({ products: [], total: 0, page, pages: 0 });
    filter.category = { $in: visible };
  }
  if (category) {
    const cat = /^[a-f\d]{24}$/i.test(category)
      ? await Category.findById(category)
      : await Category.findOne({ slug: category });
    if (!cat) return res.json({ products: [], total: 0, page, pages: 0 });
    if (!isAdmin && cat.isActive === false) return res.json({ products: [], total: 0, page, pages: 0 });
    const children = await Category.find({
      parent: cat._id,
      ...(isAdmin ? {} : { isActive: { $ne: false } }),
    }).select('_id');
    const ids = [cat._id, ...children.map((c) => c._id)];
    filter.category = isAdmin ? { $in: ids } : { $in: ids.filter((id) => (filter.category.$in || []).some((v) => String(v) === String(id))) };
    if (!isAdmin && (!filter.category.$in || !filter.category.$in.length)) {
      return res.json({ products: [], total: 0, page, pages: 0 });
    }
  }
  if (brand) {
    const names = String(brand)
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);
    if (names.length) filter.brand = { $in: names.map((name) => new RegExp(`^${escapeRegex(name)}$`, 'i')) };
  }
  if (condition) filter.condition = condition;
  if (featured === 'true') filter.isFeatured = true;
  if (flash === 'true') filter.isFlashDeal = true;
  if (inStock === 'true') filter.stock = { $gt: 0 };
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  const settings = isAdmin ? null : await getSettings();
  const hideReviews = !isAdmin && settings?.store?.reviewsEnabled !== true;
  const [rows, total] = await Promise.all([
    Product.find(filter)
      .select(isAdmin ? '' : hideReviews ? '-costPrice -soldCount -rating -reviewCount' : '-costPrice -soldCount')
      .populate('category', 'name slug')
      .sort(SORTS[sort] || SORTS.newest)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  const products = rows.map((p) => {
    const json = withPublicMedia(p, req);
    if (hideReviews) {
      json.rating = 0;
      json.reviewCount = 0;
      json.soldCount = undefined;
    }
    return json;
  });

  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}

export async function getProduct(req, res) {
  const { idOrSlug } = req.params;
  const query = /^[a-f\d]{24}$/i.test(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const isAdmin = can(req.user, 'products.view') || can(req.user, 'products.manage');
  if (!isAdmin) query.status = 'active';

  const product = await Product.findOne(query)
    .select(isAdmin ? '' : '-costPrice')
    .populate('category', 'name slug isActive');
  if (!product) throw ApiError.notFound('Product not found');
  if (!isAdmin) {
    const visible = await visibleCategoryIds();
    if (!visible.some((id) => String(id) === String(product.category?._id))) {
      throw ApiError.notFound('Product not found');
    }
  }

  const related = await Product.find({
    category: product.category?._id,
    _id: { $ne: product._id },
    status: 'active',
  })
    .select('-costPrice')
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(8);

  const settings = await getSettings();
  const json = withPublicMedia(product, req);
  if (!isAdmin) {
    json.soldCount = undefined;
    if (settings.store?.reviewsEnabled !== true) {
      json.rating = 0;
      json.reviewCount = 0;
    }
  }
  res.json({
    product: json,
    related: related.map((p) => withPublicMedia(p, req)),
    reviewsEnabled: settings.store?.reviewsEnabled === true,
  });
}

export async function listBrands(req, res) {
  const settings = await getSettings();
  const catalog = (settings.content?.brands || []).map((b) => b.name).filter(Boolean);
  const isAdmin = can(req.user, 'products.view') || can(req.user, 'products.manage') || can(req.user, 'settings.manage');
  const visible = isAdmin ? null : await visibleCategoryIds();
  const fromProducts = (await Product.distinct('brand', {
    brand: { $nin: [null, ''] },
    ...(isAdmin ? {} : { status: 'active', ...(visible?.length ? { category: { $in: visible } } : { _id: { $exists: false } }) }),
  }))
    .map((b) => String(b).trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  res.json({ brands: catalog.length ? catalog : fromProducts, fromProducts });
}

export async function createProduct(req, res) {
  const product = await Product.create(req.body);
  res.status(201).json({ product: withPublicMedia(product, req) });
}

export async function updateProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  const { slug: _ignored, soldCount: _sold, ...updates } = req.body;
  Object.assign(product, updates);
  await product.save();
  res.json({ product: withPublicMedia(product, req) });
}

export async function deleteProduct(req, res) {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  res.json({ message: 'Product deleted' });
}

export async function adjustStock(req, res) {
  const delta = Number(req.body.delta);
  if (!Number.isFinite(delta) || delta === 0) throw ApiError.badRequest('delta must be a non-zero number');
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, ...(delta < 0 && { stock: { $gte: -delta } }) },
    { $inc: { stock: delta } },
    { returnDocument: 'after' }
  );
  if (!product) throw ApiError.badRequest('Product not found or insufficient stock');
  res.json({ product });
}

import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { ApiError, paginate } from '../utils/ApiError.js';
import { can } from '../config/access.js';

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  popular: { soldCount: -1 },
  rating: { rating: -1 },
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
    filter.$or = [{ name: rx }, { brand: rx }, { tags: rx }, { sku: rx }];
  }
  if (category) {
    const cat = /^[a-f\d]{24}$/i.test(category)
      ? await Category.findById(category)
      : await Category.findOne({ slug: category });
    if (!cat) return res.json({ products: [], total: 0, page, pages: 0 });
    const children = await Category.find({ parent: cat._id }).select('_id');
    filter.category = { $in: [cat._id, ...children.map((c) => c._id)] };
  }
  if (brand) filter.brand = { $in: String(brand).split(',') };
  if (condition) filter.condition = condition;
  if (featured === 'true') filter.isFeatured = true;
  if (flash === 'true') filter.isFlashDeal = true;
  if (inStock === 'true') filter.stock = { $gt: 0 };
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  const projection = isAdmin ? '' : '-costPrice';
  const [products, total] = await Promise.all([
    Product.find(filter)
      .select(projection)
      .populate('category', 'name slug')
      .sort(SORTS[sort] || SORTS.newest)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}

export async function getProduct(req, res) {
  const { idOrSlug } = req.params;
  const query = /^[a-f\d]{24}$/i.test(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const isAdmin = can(req.user, 'products.view') || can(req.user, 'products.manage');
  if (!isAdmin) query.status = 'active';

  const product = await Product.findOne(query)
    .select(isAdmin ? '' : '-costPrice')
    .populate('category', 'name slug');
  if (!product) throw ApiError.notFound('Product not found');

  const related = await Product.find({
    category: product.category?._id,
    _id: { $ne: product._id },
    status: 'active',
  })
    .select('-costPrice')
    .limit(8);

  res.json({ product, related });
}

export async function listBrands(_req, res) {
  const brands = await Product.distinct('brand', { status: 'active', brand: { $nin: [null, ''] } });
  res.json({ brands: brands.sort() });
}

export async function createProduct(req, res) {
  const product = await Product.create(req.body);
  res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  const { slug: _ignored, soldCount: _sold, ...updates } = req.body;
  Object.assign(product, updates);
  await product.save();
  res.json({ product });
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

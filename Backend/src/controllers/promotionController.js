import mongoose from 'mongoose';
import Promotion, { liveFilter, activeWindowFilter, promoPhase } from '../models/Promotion.js';
import Combo, { describeCombo } from '../models/Combo.js';
import PromoProduct, { describePromoProduct } from '../models/PromoProduct.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { generateCollage } from '../services/collage.js';
import { visibleCategoryIds } from '../services/catalog.js';
import { pickHeaderPromotion } from '../lib/promoTiming.js';

const PRODUCT_FIELDS = 'name slug price compareAtPrice costPrice stock status images brand';

async function comboSales(comboIds) {
  if (!comboIds.length) return new Map();
  const rows = await Order.aggregate([
    { $match: { status: { $nin: ['cancelled', 'awaiting_payment'] } } },
    { $unwind: '$items' },
    { $match: { 'items.kind': 'combo', 'items.combo': { $in: comboIds } } },
    {
      $group: {
        _id: '$items.combo',
        units: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        cost: { $sum: { $multiply: ['$items.costPrice', '$items.quantity'] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), { units: r.units, revenue: r.revenue, profit: r.revenue - r.cost }]));
}

function publicCombo(c) {
  const { costPrice: _c, profit: _p, problems: _pr, ...rest } = c;
  rest.items = rest.items.map((i) => ({
    quantity: i.quantity,
    product: i.product && {
      _id: i.product._id,
      name: i.product.name,
      slug: i.product.slug,
      price: i.product.price,
      images: i.product.images,
      brand: i.product.brand,
    },
  }));
  return rest;
}

function publicDeal(d) {
  const { costPrice: _c, problems: _pr, ...rest } = d;
  if (rest.product) {
    rest.product = {
      _id: rest.product._id,
      name: rest.product.name,
      slug: rest.product.slug,
      price: rest.product.price,
      compareAtPrice: rest.product.compareAtPrice,
      images: rest.product.images,
      brand: rest.product.brand,
      stock: rest.product.stock,
    };
  }
  return rest;
}

function categoryAllowed(product, allowed) {
  const cat = product?.category;
  const catId = cat?._id || cat;
  return product && allowed.has(String(catId));
}

async function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw ApiError.badRequest('Pick at least one product');
  const merged = new Map();
  for (const i of items) {
    if (!mongoose.isValidObjectId(i.product)) throw ApiError.badRequest('Invalid product');
    merged.set(String(i.product), (merged.get(String(i.product)) || 0) + Math.max(1, parseInt(i.quantity, 10) || 1));
  }
  const products = await Product.find({ _id: { $in: [...merged.keys()] } }).select(PRODUCT_FIELDS);
  if (products.length !== merged.size) throw ApiError.badRequest('One of the selected products no longer exists');
  return { items: [...merged].map(([product, quantity]) => ({ product, quantity })), products };
}

async function buildCollage(items, products) {
  const map = new Map(products.map((p) => [String(p._id), p]));
  return generateCollage(items.map((i) => map.get(String(i.product))?.images?.[0]));
}

// ---------- Public ----------

async function loadPublicPromotions({ includeUpcoming = false } = {}) {
  const visible = await visibleCategoryIds();
  const allowed = new Set(visible.map((id) => String(id)));
  const filter = includeUpcoming ? activeWindowFilter() : liveFilter();
  const promotions = await Promotion.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
  const ids = promotions.map((p) => p._id);
  if (!ids.length) return [];

  const [combos, deals] = await Promise.all([
    Combo.find({ promotion: { $in: ids }, isActive: true })
      .populate({
        path: 'items.product',
        select: `${PRODUCT_FIELDS} category`,
        populate: { path: 'category', select: 'isActive' },
      })
      .sort({ createdAt: -1 }),
    PromoProduct.find({ promotion: { $in: ids }, isActive: true })
      .populate({
        path: 'product',
        select: `${PRODUCT_FIELDS} category`,
        populate: { path: 'category', select: 'isActive' },
      })
      .sort({ createdAt: -1 }),
  ]);

  const now = new Date();
  return promotions.map((promo) => {
    const phase = promoPhase(promo, now);
    const liveShape = { ...promo, isActive: true };
    const promoCombos =
      phase === 'live'
        ? combos
            .filter((c) => String(c.promotion) === String(promo._id))
            .filter((c) => (c.items || []).every((i) => categoryAllowed(i.product, allowed)))
            .map((c) => describeCombo(c, liveShape))
            .filter((c) => c.available)
            .map(publicCombo)
        : [];
    const promoDeals =
      phase === 'live'
        ? deals
            .filter((d) => String(d.promotion) === String(promo._id))
            .filter((d) => categoryAllowed(d.product, allowed))
            .map((d) => describePromoProduct(d, liveShape))
            .filter((d) => d.available)
            .map(publicDeal)
        : [];

    return {
      ...promo,
      phase,
      combos: promoCombos,
      products: promoDeals,
      itemCount: promoCombos.length + promoDeals.length,
    };
  });
}

/** Header countdown source — only when a switched-on promo is upcoming or live. */
export async function headerPromotion(_req, res) {
  const promotions = await Promotion.find(activeWindowFilter()).sort({ sortOrder: 1, startsAt: 1 }).lean();
  res.json({ promotion: pickHeaderPromotion(promotions) });
}

/**
 * Public promotions list.
 * Includes upcoming (switched on, not started) for the /promotions page coming-soon state,
 * and live promos with combos + single-product deals.
 */
export async function listLivePromotions(req, res) {
  const includeUpcoming = req.query.includeUpcoming !== '0';
  let result = await loadPublicPromotions({ includeUpcoming });
  // Keep empty upcoming promos (coming soon), drop live ones with nothing to sell.
  result = result.filter((p) => p.phase === 'upcoming' || p.itemCount > 0 || p.phase === 'live');
  const header = pickHeaderPromotion(result);
  res.json({ promotions: result, header });
}

export async function getPublicCombo(req, res) {
  const combo = await Combo.findById(req.params.id).populate('promotion').populate('items.product', PRODUCT_FIELDS);
  if (!combo) throw ApiError.notFound('Combo not found');
  const d = describeCombo(combo);
  if (!d.available) throw ApiError.notFound('This combo is no longer available');
  res.json({ combo: publicCombo(d) });
}

// ---------- Admin ----------

export async function adminListPromotions(_req, res) {
  const promotions = await Promotion.find().sort({ sortOrder: 1, createdAt: -1 });
  const combos = await Combo.find().populate('items.product', PRODUCT_FIELDS);
  const deals = await PromoProduct.find().populate('product', PRODUCT_FIELDS);
  const sales = await comboSales(combos.map((c) => c._id));

  res.json({
    promotions: promotions.map((p) => {
      const mine = combos.filter((c) => String(c.promotion) === String(p._id)).map((c) => describeCombo(c, p));
      const myDeals = deals.filter((d) => String(d.promotion) === String(p._id)).map((d) => describePromoProduct(d, p));
      const stats = mine.reduce(
        (acc, c) => {
          const s = sales.get(String(c._id));
          return { units: acc.units + (s?.units || 0), revenue: acc.revenue + (s?.revenue || 0), profit: acc.profit + (s?.profit || 0) };
        },
        { units: 0, revenue: 0, profit: 0 }
      );
      return {
        ...p.toObject(),
        phase: promoPhase(p),
        comboCount: mine.length,
        productCount: myDeals.length,
        liveCombos: mine.filter((c) => c.available).length,
        liveProducts: myDeals.filter((d) => d.available).length,
        unavailableCombos: mine.filter((c) => c.isActive && !c.inStock).length,
        stats,
      };
    }),
  });
}

export async function adminGetPromotion(req, res) {
  const promotion = await Promotion.findById(req.params.id);
  if (!promotion) throw ApiError.notFound('Promotion not found');
  const combos = await Combo.find({ promotion: promotion._id }).populate('items.product', PRODUCT_FIELDS).sort({ createdAt: -1 });
  const products = await PromoProduct.find({ promotion: promotion._id }).populate('product', PRODUCT_FIELDS).sort({ createdAt: -1 });
  const sales = await comboSales(combos.map((c) => c._id));
  res.json({
    promotion,
    combos: combos.map((c) => ({ ...describeCombo(c, promotion), sales: sales.get(String(c._id)) || { units: 0, revenue: 0, profit: 0 } })),
    products: products.map((d) => describePromoProduct(d, promotion)),
  });
}

const PROMO_FIELDS = ['name', 'description', 'comingSoonMessage', 'bannerImage', 'startsAt', 'endsAt', 'isActive', 'sortOrder'];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k] === '' ? null : obj[k]]));

export async function createPromotion(req, res) {
  const promotion = await Promotion.create(pick(req.body, PROMO_FIELDS));
  res.status(201).json({ promotion });
}

export async function updatePromotion(req, res) {
  const promotion = await Promotion.findById(req.params.id);
  if (!promotion) throw ApiError.notFound('Promotion not found');
  Object.assign(promotion, pick(req.body, PROMO_FIELDS));
  await promotion.save();
  res.json({ promotion });
}

export async function deletePromotion(req, res) {
  const promotion = await Promotion.findByIdAndDelete(req.params.id);
  if (!promotion) throw ApiError.notFound('Promotion not found');
  await Promise.all([
    Combo.deleteMany({ promotion: promotion._id }),
    PromoProduct.deleteMany({ promotion: promotion._id }),
  ]);
  res.json({ message: 'Promotion deleted' });
}

export async function createPromoProduct(req, res) {
  const promotion = await Promotion.findById(req.params.id);
  if (!promotion) throw ApiError.notFound('Promotion not found');
  if (!mongoose.isValidObjectId(req.body.product)) throw ApiError.badRequest('Pick a product');
  const product = await Product.findById(req.body.product).select(PRODUCT_FIELDS);
  if (!product) throw ApiError.notFound('Product not found');
  const promoPrice = Number(req.body.promoPrice);
  if (!Number.isFinite(promoPrice) || promoPrice < 0) throw ApiError.badRequest('Set a valid promo price');

  try {
    const deal = await PromoProduct.create({
      promotion: promotion._id,
      product: product._id,
      promoPrice,
      isActive: req.body.isActive !== false,
    });
    await deal.populate('product', PRODUCT_FIELDS);
    res.status(201).json({ product: describePromoProduct(deal, promotion) });
  } catch (err) {
    if (err?.code === 11000) throw ApiError.badRequest('That product is already in this promotion');
    throw err;
  }
}

export async function updatePromoProduct(req, res) {
  const deal = await PromoProduct.findById(req.params.id).populate('promotion');
  if (!deal) throw ApiError.notFound('Promo product not found');
  if (req.body.promoPrice !== undefined) {
    const promoPrice = Number(req.body.promoPrice);
    if (!Number.isFinite(promoPrice) || promoPrice < 0) throw ApiError.badRequest('Set a valid promo price');
    deal.promoPrice = promoPrice;
  }
  if (req.body.isActive !== undefined) deal.isActive = Boolean(req.body.isActive);
  if (req.body.product && mongoose.isValidObjectId(req.body.product) && String(req.body.product) !== String(deal.product)) {
    const product = await Product.findById(req.body.product).select('_id');
    if (!product) throw ApiError.notFound('Product not found');
    deal.product = product._id;
  }
  try {
    await deal.save();
  } catch (err) {
    if (err?.code === 11000) throw ApiError.badRequest('That product is already in this promotion');
    throw err;
  }
  await deal.populate('product', PRODUCT_FIELDS);
  res.json({ product: describePromoProduct(deal, deal.promotion) });
}

export async function deletePromoProduct(req, res) {
  const deal = await PromoProduct.findByIdAndDelete(req.params.id);
  if (!deal) throw ApiError.notFound('Promo product not found');
  res.json({ message: 'Promo product removed' });
}

export async function createCombo(req, res) {
  const promotion = await Promotion.findById(req.params.id);
  if (!promotion) throw ApiError.notFound('Promotion not found');
  const { items, products } = await validateItems(req.body.items);
  const out = products.find((p) => p.stock < items.find((i) => i.product === String(p._id)).quantity);
  if (out) throw ApiError.badRequest(`"${out.name}" doesn't have enough stock for this combo`);

  const customImage = req.body.image?.trim();
  const combo = await Combo.create({
    promotion: promotion._id,
    name: req.body.name,
    description: req.body.description,
    items,
    price: Number(req.body.price),
    isActive: Boolean(req.body.isActive),
    image: customImage || (await buildCollage(items, products)),
    imageIsCustom: Boolean(customImage),
  });
  await combo.populate('items.product', PRODUCT_FIELDS);
  res.status(201).json({ combo: describeCombo(combo, promotion) });
}

export async function updateCombo(req, res) {
  const combo = await Combo.findById(req.params.id).populate('promotion');
  if (!combo) throw ApiError.notFound('Combo not found');

  let products;
  let itemsChanged = false;
  if (req.body.items) {
    const v = await validateItems(req.body.items);
    const before = JSON.stringify(combo.items.map((i) => [String(i.product), i.quantity]));
    itemsChanged = before !== JSON.stringify(v.items.map((i) => [i.product, i.quantity]));
    combo.items = v.items;
    products = v.products;
  }
  for (const k of ['name', 'description', 'isActive']) if (req.body[k] !== undefined) combo[k] = req.body[k];
  if (req.body.price !== undefined) combo.price = Number(req.body.price);

  if (req.body.image !== undefined) {
    const img = req.body.image?.trim();
    combo.imageIsCustom = Boolean(img);
    if (img) combo.image = img;
  }
  if (!combo.imageIsCustom && (itemsChanged || !combo.image || req.body.image === '')) {
    products ||= await Product.find({ _id: { $in: combo.items.map((i) => i.product) } }).select(PRODUCT_FIELDS);
    combo.image = await buildCollage(combo.items, products);
  }

  await combo.save();
  await combo.populate('items.product', PRODUCT_FIELDS);
  res.json({ combo: describeCombo(combo) });
}

export async function regenerateCollage(req, res) {
  const combo = await Combo.findById(req.params.id).populate('promotion').populate('items.product', PRODUCT_FIELDS);
  if (!combo) throw ApiError.notFound('Combo not found');
  combo.image = await generateCollage(combo.items.map((i) => i.product?.images?.[0]));
  combo.imageIsCustom = false;
  await combo.save();
  res.json({ combo: describeCombo(combo) });
}

export async function deleteCombo(req, res) {
  const combo = await Combo.findByIdAndDelete(req.params.id);
  if (!combo) throw ApiError.notFound('Combo not found');
  res.json({ message: 'Combo deleted' });
}

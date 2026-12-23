import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { can } from '../config/access.js';
import { rollupCategoryCounts, visibleCategoryIds } from '../services/catalog.js';
import { withPublicMedia } from '../services/storage.js';

async function resolveParent(parent, selfId) {
  if (parent === undefined) return undefined;
  if (parent === null || parent === '') return null;
  if (!mongoose.isValidObjectId(parent)) throw ApiError.badRequest('Choose a valid parent category');
  if (selfId && String(parent) === String(selfId)) throw ApiError.badRequest('A category cannot be its own parent');
  const parentCategory = await Category.findById(parent).select('_id parent');
  if (!parentCategory) throw ApiError.badRequest('Parent category not found');
  if (selfId) {
    let cursor = parentCategory;
    const seen = new Set();
    while (cursor) {
      if (String(cursor._id) === String(selfId)) {
        throw ApiError.badRequest('A category cannot sit under itself or one of its subcategories');
      }
      if (seen.has(String(cursor._id)) || !cursor.parent) break;
      seen.add(String(cursor._id));
      cursor = await Category.findById(cursor.parent).select('_id parent');
    }
  }
  return parentCategory._id;
}

export async function listCategories(req, res) {
  const staff = req.query.all === 'true' && (can(req.user, 'categories.manage') || can(req.user, 'products.manage'));
  const visible = staff ? null : await visibleCategoryIds();
  const filter = staff ? {} : { _id: { $in: visible } };
  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean();

  const counts = await Product.aggregate([
    { $match: { status: 'active', ...(visible ? { category: { $in: visible } } : {}) } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  const rolled = rollupCategoryCounts(categories, countMap);

  res.json({
    categories: categories.map((c) => withPublicMedia({ ...c, productCount: rolled[String(c._id)] || 0 }, req)),
  });
}

export async function getCategory(req, res) {
  const { idOrSlug } = req.params;
  const query = /^[a-f\d]{24}$/i.test(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const category = await Category.findOne(query);
  if (!category) throw ApiError.notFound('Category not found');
  if (category.isActive === false && !(can(req.user, 'categories.manage') || can(req.user, 'products.manage'))) {
    throw ApiError.notFound('Category not found');
  }
  res.json({ category: withPublicMedia(category, req) });
}

export async function createCategory(req, res) {
  const parent = await resolveParent(req.body.parent ?? null);
  const category = await Category.create({ ...req.body, parent });
  res.status(201).json({ category: withPublicMedia(category, req) });
}

export async function updateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  const { parent, ...fields } = req.body;
  Object.assign(category, fields);
  if (parent !== undefined) category.parent = await resolveParent(parent, category._id);
  await category.save();
  res.json({ category: withPublicMedia(category, req) });
}

export async function deleteCategory(req, res) {
  const children = await Category.countDocuments({ parent: req.params.id });
  if (children) throw ApiError.badRequest(`Category has ${children} subcategory(ies). Move or delete them first.`);
  const inUse = await Product.countDocuments({ category: req.params.id });
  if (inUse) throw ApiError.badRequest(`Category has ${inUse} product(s). Move or delete them first.`);
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  res.json({ message: 'Category deleted' });
}

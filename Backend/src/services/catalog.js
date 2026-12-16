import Category from '../models/Category.js';

/** Categories the store can show: active, and every parent active too. */
export async function visibleCategoryIds() {
  const cats = await Category.find({ isActive: { $ne: false } }).select('_id parent').lean();
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  const ok = (id, seen = new Set()) => {
    const key = String(id);
    if (!byId.has(key) || seen.has(key)) return false;
    const cat = byId.get(key);
    if (!cat.parent) return true;
    seen.add(key);
    return ok(cat.parent, seen);
  };
  return cats.filter((c) => ok(c._id)).map((c) => c._id);
}

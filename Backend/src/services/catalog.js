import Category from '../models/Category.js';

function childrenByParent(cats) {
  const map = new Map();
  for (const cat of cats) {
    const key = cat.parent ? String(cat.parent) : '';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(String(cat._id));
  }
  return map;
}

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

/** A category plus every subcategory under it. */
export async function categoryTreeIds(categoryId, { includeInactive = false } = {}) {
  const cats = await Category.find(includeInactive ? {} : { isActive: { $ne: false } }).select('_id parent').lean();
  const children = childrenByParent(cats);
  const ids = [];
  const walk = (id, seen = new Set()) => {
    const key = String(id);
    if (seen.has(key)) return;
    seen.add(key);
    ids.push(key);
    for (const child of children.get(key) || []) walk(child, seen);
  };
  walk(categoryId);
  return ids;
}

/** Product counts that include products filed on subcategories. */
export function rollupCategoryCounts(categories, countMap) {
  const children = childrenByParent(categories);
  const rolled = {};
  const walk = (id, seen = new Set()) => {
    const key = String(id);
    if (rolled[key] != null) return rolled[key];
    if (seen.has(key)) return 0;
    seen.add(key);
    let total = countMap[key] || 0;
    for (const child of children.get(key) || []) total += walk(child, seen);
    rolled[key] = total;
    return total;
  };
  for (const cat of categories) walk(cat._id);
  return rolled;
}

export function parentId(category) {
  const parent = category?.parent;
  if (!parent) return '';
  return String(parent._id || parent);
}

export function topCategories(categories = []) {
  return categories.filter((c) => !parentId(c));
}

export function childCategories(categories = [], id) {
  const key = String(id);
  return categories.filter((c) => parentId(c) === key);
}

export function categoryPath(categories = [], id) {
  const byId = new Map(categories.map((c) => [String(c._id), c]));
  let current = byId.get(String(id || ''));
  const path = [];
  const seen = new Set();
  while (current && !seen.has(String(current._id))) {
    path.unshift(current);
    seen.add(String(current._id));
    current = byId.get(parentId(current));
  }
  return path;
}

export function categoryLabel(category, categories = []) {
  const path = categoryPath(categories, category?._id);
  return path.length ? path.map((c) => c.name).join(' / ') : category?.name || '';
}

export function orderedCategories(categories = []) {
  const placed = new Set();
  const ordered = [];
  const walk = (category) => {
    ordered.push(category);
    placed.add(String(category._id));
    childCategories(categories, category._id).forEach(walk);
  };
  topCategories(categories).forEach(walk);
  for (const category of categories) {
    if (!placed.has(String(category._id))) ordered.push(category);
  }
  return ordered;
}

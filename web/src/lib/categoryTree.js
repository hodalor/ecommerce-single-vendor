export function parentId(category) {
  const parent = category?.parent;
  if (!parent) return '';
  return String(parent._id || parent);
}

export function topCategories(categories = []) {
  const ids = new Set(categories.map((c) => String(c._id)));
  return categories.filter((c) => {
    const parent = parentId(c);
    return !parent || !ids.has(parent);
  });
}

export function childCategories(categories = [], id) {
  const key = String(id);
  return categories.filter((c) => parentId(c) === key);
}

export function categoryTree(categories = []) {
  const nest = (category) => ({
    ...category,
    children: childCategories(categories, category._id).map(nest),
  });
  return topCategories(categories).map(nest);
}

export function categoryPath(categories = [], slugOrId) {
  const key = String(slugOrId || '');
  if (!key) return [];
  const byId = new Map(categories.map((c) => [String(c._id), c]));
  let current = categories.find((c) => c.slug === key || String(c._id) === key);
  const path = [];
  const seen = new Set();
  while (current && !seen.has(String(current._id))) {
    path.unshift(current);
    seen.add(String(current._id));
    current = byId.get(parentId(current));
  }
  return path;
}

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
  return topCategories(categories).map((category) => ({
    ...category,
    children: childCategories(categories, category._id),
  }));
}

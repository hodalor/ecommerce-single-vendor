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

export function categoryLabel(category, categories = []) {
  const parent = categories.find((c) => String(c._id) === parentId(category));
  return parent ? `${parent.name} / ${category.name}` : category.name;
}

export function orderedCategories(categories = []) {
  const tops = topCategories(categories);
  const placed = new Set();
  const ordered = [];
  for (const top of tops) {
    ordered.push(top);
    placed.add(String(top._id));
    for (const child of childCategories(categories, top._id)) {
      ordered.push(child);
      placed.add(String(child._id));
    }
  }
  for (const category of categories) {
    if (!placed.has(String(category._id))) ordered.push(category);
  }
  return ordered;
}

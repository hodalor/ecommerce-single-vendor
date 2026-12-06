import { useEffect, useState } from 'react';
import { api } from './api';

let cache = null;
let inflight = null;

export function useCategories() {
  const [categories, setCategories] = useState(cache || []);

  useEffect(() => {
    if (cache) return;
    inflight ||= api('/categories').then((d) => (cache = d.categories));
    inflight.then(setCategories).catch(() => {
      inflight = null;
    });
  }, []);

  return categories;
}

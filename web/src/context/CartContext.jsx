import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'ebk_cart';

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};

/** API order line for a cart item. Combo / promo keys never collide with plain products. */
export const toOrderLine = (i) => {
  if (i.type === 'combo') return { combo: i.refId, quantity: i.quantity };
  if (i.type === 'promo') return { promoProduct: i.refId, quantity: i.quantity };
  return { product: i._id, quantity: i.quantity };
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [toast, setToast] = useState(null);
  const timer = useRef();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const notify = useCallback((message) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const put = useCallback((entry, quantity) => {
    setItems((prev) => {
      const existing = prev.find((i) => i._id === entry._id);
      if (existing) {
        return prev.map((i) =>
          i._id === entry._id ? { ...i, ...entry, quantity: Math.min(entry.stock, i.quantity + quantity) } : i
        );
      }
      return [...prev, { ...entry, quantity: Math.min(entry.stock, quantity) }];
    });
  }, []);

  const add = useCallback(
    (product, quantity = 1) => {
      put(
        {
          _id: product._id,
          type: 'product',
          slug: product.slug,
          name: product.name,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          image: product.images?.[0],
          brand: product.brand,
          stock: product.stock ?? 99,
        },
        quantity
      );
      notify(`${product.name} added to cart`);
    },
    [put, notify]
  );

  const addCombo = useCallback(
    (combo, quantity = 1) => {
      put(
        {
          _id: `combo:${combo._id}`,
          type: 'combo',
          refId: combo._id,
          name: combo.name,
          price: combo.price,
          compareAtPrice: combo.regularPrice,
          image: combo.image,
          brand: 'Combo deal',
          stock: combo.maxQuantity ?? 1,
          components: combo.items.map((i) => ({ name: i.product?.name, quantity: i.quantity })),
        },
        quantity
      );
      notify(`${combo.name} added to cart`);
    },
    [put, notify]
  );

  const addPromoProduct = useCallback(
    (deal, quantity = 1) => {
      const product = deal.product || {};
      put(
        {
          _id: `promo:${deal._id}`,
          type: 'promo',
          refId: deal._id,
          slug: product.slug,
          name: product.name || deal.name,
          price: deal.promoPrice,
          compareAtPrice: deal.originalPrice || deal.compareAtPrice || product.price,
          image: product.images?.[0],
          brand: product.brand,
          stock: product.stock ?? 99,
        },
        quantity
      );
      notify(`${product.name || 'Item'} added to cart`);
    },
    [put, notify]
  );

  const value = useMemo(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    return {
      items,
      count,
      subtotal,
      toast,
      notify,
      add,
      addCombo,
      addPromoProduct,
      setQuantity: (id, quantity) =>
        setItems((prev) =>
          prev.map((i) => (i._id === id ? { ...i, quantity: Math.max(1, Math.min(i.stock, quantity)) } : i))
        ),
      remove: (id) => setItems((prev) => prev.filter((i) => i._id !== id)),
      clear: () => setItems([]),
    };
  }, [items, toast, notify, add, addCombo, addPromoProduct]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

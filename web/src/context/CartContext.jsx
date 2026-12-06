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

  const add = useCallback(
    (product, quantity = 1) => {
      setItems((prev) => {
        const existing = prev.find((i) => i._id === product._id);
        const max = product.stock ?? 99;
        if (existing) {
          return prev.map((i) => (i._id === product._id ? { ...i, quantity: Math.min(max, i.quantity + quantity) } : i));
        }
        return [
          ...prev,
          {
            _id: product._id,
            slug: product.slug,
            name: product.name,
            price: product.price,
            compareAtPrice: product.compareAtPrice,
            image: product.images?.[0],
            brand: product.brand,
            stock: max,
            quantity: Math.min(max, quantity),
          },
        ];
      });
      notify(`${product.name} added to cart`);
    },
    [notify]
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
      setQuantity: (id, quantity) =>
        setItems((prev) =>
          prev.map((i) => (i._id === id ? { ...i, quantity: Math.max(1, Math.min(i.stock, quantity)) } : i))
        ),
      remove: (id) => setItems((prev) => prev.filter((i) => i._id !== id)),
      clear: () => setItems([]),
    };
  }, [items, toast, notify, add]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

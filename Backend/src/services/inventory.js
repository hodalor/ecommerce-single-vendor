import Product from '../models/Product.js';
import Combo from '../models/Combo.js';
import { ApiError } from '../utils/ApiError.js';

/** Total units needed per product id for a list of order items (products and combos). */
export function requirementsFromItems(items) {
  const req = new Map();
  const add = (id, qty) => req.set(String(id), (req.get(String(id)) || 0) + qty);
  for (const item of items) {
    if (item.kind === 'combo') {
      for (const c of item.components || []) add(c.product, c.quantity * item.quantity);
    } else {
      add(item.product, item.quantity);
    }
  }
  return req;
}

/**
 * Atomically decrements stock for each product. If any product lacks stock, everything
 * reserved so far is put back and a customer-friendly error is thrown.
 */
export async function reserveStock(requirements) {
  const reserved = [];
  const products = new Map();
  try {
    for (const [productId, quantity] of requirements) {
      const p = await Product.findOneAndUpdate(
        { _id: productId, status: 'active', stock: { $gte: quantity } },
        { $inc: { stock: -quantity, soldCount: quantity } },
        { returnDocument: 'after' }
      );
      if (!p) {
        const exists = await Product.findById(productId).select('name stock status');
        throw ApiError.badRequest(
          !exists || exists.status !== 'active'
            ? 'A product in your cart is no longer available'
            : exists.stock === 0
              ? `"${exists.name}" is out of stock`
              : `Only ${exists.stock} left of "${exists.name}"`
        );
      }
      reserved.push([productId, quantity]);
      products.set(String(p._id), p);
    }
  } catch (err) {
    await releaseRequirements(new Map(reserved));
    throw err;
  }
  return products;
}

export async function releaseRequirements(requirements) {
  await Promise.all(
    [...requirements].map(([id, qty]) =>
      Product.updateOne({ _id: id }, { $inc: { stock: qty, soldCount: -qty } })
    )
  );
}

export async function releaseOrderStock(order) {
  await releaseRequirements(requirementsFromItems(order.items));
  await adjustComboSold(order.items, -1);
}

export async function adjustComboSold(items, sign = 1) {
  await Promise.all(
    items
      .filter((i) => i.kind === 'combo' && i.combo)
      .map((i) => Combo.updateOne({ _id: i.combo }, { $inc: { soldCount: sign * i.quantity } }))
  );
}

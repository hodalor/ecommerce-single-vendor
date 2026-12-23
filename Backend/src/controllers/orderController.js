import Order, { ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';
import Combo, { describeCombo } from '../models/Combo.js';
import PromoProduct, { describePromoProduct } from '../models/PromoProduct.js';
import { ApiError, paginate } from '../utils/ApiError.js';
import { can, isStaff } from '../config/access.js';
import { getSettings, resolveDelivery } from '../services/settings.js';
import {
  adjustComboSold,
  releaseOrderStock,
  releaseRequirements,
  requirementsFromItems,
  reserveStock,
} from '../services/inventory.js';
import { isOnlineMethod, startPayment, verifyAndApply } from '../services/payments/index.js';

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Normalises cart lines into order items with server-side prices. Does not touch stock. */
async function buildItems(lines) {
  if (!Array.isArray(lines) || lines.length === 0) throw ApiError.badRequest('Your cart is empty');

  const productQty = new Map();
  const comboQty = new Map();
  const promoQty = new Map();
  for (const line of lines) {
    const qty = Math.max(1, parseInt(line.quantity, 10) || 1);
    if (line.promoProduct) promoQty.set(String(line.promoProduct), (promoQty.get(String(line.promoProduct)) || 0) + qty);
    else if (line.combo) comboQty.set(String(line.combo), (comboQty.get(String(line.combo)) || 0) + qty);
    else if (line.product) productQty.set(String(line.product), (productQty.get(String(line.product)) || 0) + qty);
  }

  const products = await Product.find({ _id: { $in: [...productQty.keys()] }, status: 'active' });
  if (products.length !== productQty.size) throw ApiError.badRequest('A product in your cart is no longer available');

  const combos = await Combo.find({ _id: { $in: [...comboQty.keys()] } })
    .populate('promotion')
    .populate('items.product');
  if (combos.length !== comboQty.size) throw ApiError.badRequest('A combo in your cart is no longer available');

  const deals = await PromoProduct.find({ _id: { $in: [...promoQty.keys()] } })
    .populate('promotion')
    .populate('product');
  if (deals.length !== promoQty.size) throw ApiError.badRequest('A promo deal in your cart is no longer available');

  const items = products.map((p) => ({
    kind: 'product',
    product: p._id,
    name: p.name,
    image: p.images?.[0],
    price: p.price,
    costPrice: p.costPrice || 0,
    quantity: productQty.get(String(p._id)),
  }));

  for (const deal of deals) {
    const d = describePromoProduct(deal, deal.promotion);
    if (!d.available) throw ApiError.badRequest(`"${deal.product?.name || 'Promo item'}" is no longer on promotion`);
    items.push({
      kind: 'product',
      product: deal.product._id,
      name: deal.product.name,
      image: deal.product.images?.[0],
      price: deal.promoPrice,
      costPrice: deal.product.costPrice || 0,
      quantity: promoQty.get(String(deal._id)),
    });
  }

  for (const combo of combos) {
    const d = describeCombo(combo);
    if (!d.available) throw ApiError.badRequest(`"${combo.name}" is no longer available`);
    items.push({
      kind: 'combo',
      combo: combo._id,
      name: combo.name,
      image: combo.image || d.items[0]?.product?.images?.[0],
      price: combo.price,
      costPrice: d.costPrice,
      quantity: comboQty.get(String(combo._id)),
      components: d.items.map((i) => ({
        product: i.product._id,
        name: i.product.name,
        image: i.product.images?.[0],
        quantity: i.quantity,
      })),
    });
  }
  return items;
}

export async function quote(req, res) {
  const settings = await getSettings();
  let subtotal = 0;
  try {
    const items = await buildItems(req.body.items);
    subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  } catch {
    // Quotes are best-effort; the order endpoint gives the precise error.
  }
  const delivery = resolveDelivery(settings, subtotal, req.body.city, req.body.region);
  res.json({
    subtotal,
    deliveryFee: delivery.available ? delivery.deliveryFee : 0,
    total: subtotal + (delivery.available ? delivery.deliveryFee : 0),
    freeDeliveryThreshold: settings.store.freeDeliveryThreshold,
    deliveryAvailable: delivery.available,
    deliveryMode: delivery.mode,
    deliveryReason: delivery.reason || null,
  });
}

export async function createOrder(req, res) {
  const { items: lines, shippingAddress, paymentMethod = 'cash_on_delivery', notes, channel = 'web', momoPhone } = req.body;
  const settings = await getSettings();

  const method = settings.payments.methods.find((m) => m.key === paymentMethod && m.enabled);
  if (!method) throw ApiError.badRequest('This payment method is not available. Please choose another.');
  if (settings.apps.maintenanceMode) throw new ApiError(503, settings.apps.maintenanceMessage);

  const online = isOnlineMethod(paymentMethod);
  const items = await buildItems(lines);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const delivery = resolveDelivery(settings, subtotal, shippingAddress?.city, shippingAddress?.region);
  if (!delivery.available) throw ApiError.badRequest(delivery.reason);
  const deliveryFee = delivery.deliveryFee;

  const requirements = requirementsFromItems(items);
  await reserveStock(requirements);

  let order;
  try {
    order = await Order.create({
      customer: req.user._id,
      items,
      shippingAddress,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      paymentMethod,
      notes,
      channel: ['web', 'mobile'].includes(channel) ? channel : 'web',
      status: online ? 'awaiting_payment' : 'pending',
      statusHistory: [{ status: online ? 'awaiting_payment' : 'pending', note: online ? 'Waiting for payment' : 'Order placed' }],
    });
    await adjustComboSold(items, 1);
  } catch (err) {
    await releaseRequirements(requirements);
    throw err;
  }

  if (!online) return res.status(201).json({ order });

  try {
    const payment = await startPayment(order, req.user, { momoPhone });
    res.status(201).json({ order, payment });
  } catch (err) {
    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', note: `Payment could not start: ${err.message}` });
    await order.save();
    await releaseOrderStock(order);
    throw err;
  }
}

export async function payOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.status !== 'awaiting_payment' || order.paymentStatus === 'paid') {
    throw ApiError.badRequest('This order does not need payment');
  }
  const payment = await startPayment(order, req.user, { momoPhone: req.body?.momoPhone });
  res.json({ order, payment });
}

export async function verifyPayment(req, res) {
  const order = await verifyAndApply(req.params.reference);
  if (String(order.customer) !== String(req.user._id) && !isStaff(req.user)) throw ApiError.notFound('Order not found');
  res.json({
    orderId: order._id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    orderNumber: order.orderNumber,
    gatewayStatus: order.payment?.lastStatus || null,
    paymentFailed: order.paymentStatus !== 'paid' && order.payment?.lastStatus === 'FAILED',
    failureReason: order.payment?.failureReason || '',
  });
}

export async function myOrders(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = { customer: req.user._id };
  const [orders, total] = await Promise.all([
    Order.find(filter).select('-items.costPrice').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ orders, total, page, pages: Math.ceil(total / limit) });
}

export async function getOrder(req, res) {
  const order = await Order.findById(req.params.id).populate('customer', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found');
  const isOwner = String(order.customer._id) === String(req.user._id);
  if (!isOwner && !can(req.user, 'orders.view') && !can(req.user, 'orders.manage')) throw ApiError.notFound('Order not found');
  const json = order.toObject();
  if (!can(req.user, 'finance.view') && !can(req.user, 'products.manage')) json.items.forEach((i) => delete i.costPrice);
  res.json({ order: json });
}

export async function cancelMyOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (!['awaiting_payment', 'pending', 'confirmed'].includes(order.status)) {
    throw ApiError.badRequest('This order can no longer be cancelled');
  }
  if (order.paymentStatus === 'paid') throw ApiError.badRequest('Paid orders must be cancelled by our support team');
  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', note: req.body.reason || 'Cancelled by customer' });
  await order.save();
  await releaseOrderStock(order);
  res.json({ order });
}

// ---------- Admin ----------

export async function listOrders(req, res) {
  const { status, paymentStatus, q, from, to } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ orderNumber: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }, { 'payment.reference': rx }];
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  const [orders, total] = await Promise.all([
    Order.find(filter).populate('customer', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ orders, total, page, pages: Math.ceil(total / limit) });
}

export async function updateOrderStatus(req, res) {
  const { status, note, paymentStatus } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');

  if (paymentStatus && paymentStatus !== order.paymentStatus) {
    if (!PAYMENT_STATUSES.includes(paymentStatus)) throw ApiError.badRequest('Invalid payment status');
    order.paymentStatus = paymentStatus;
    if (paymentStatus === 'paid') {
      order.paidAt = new Date();
      if (order.status === 'awaiting_payment') {
        order.status = 'pending';
        order.statusHistory.push({ status: 'pending', note: note || 'Payment confirmed manually by admin' });
      }
    }
  }

  if (status && status !== order.status) {
    if (!ORDER_STATUSES.includes(status)) throw ApiError.badRequest('Invalid status');
    if (order.status === 'cancelled') throw ApiError.badRequest('Cancelled orders cannot be reopened');
    if (order.status === 'delivered') throw ApiError.badRequest('Delivered orders are final');
    if (order.status === 'awaiting_payment' && status !== 'cancelled') {
      throw ApiError.badRequest('This order is awaiting online payment. Mark it as paid first, or cancel it.');
    }
    order.status = status;
    order.statusHistory.push({ status, note });
    if (status === 'cancelled') await releaseOrderStock(order);
    if (status === 'delivered' && order.paymentMethod === 'cash_on_delivery' && order.paymentStatus === 'unpaid') {
      order.paymentStatus = 'paid';
      order.paidAt = new Date();
    }
  }

  await order.save();
  await order.populate('customer', 'name email phone');
  res.json({ order });
}

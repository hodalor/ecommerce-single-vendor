import crypto from 'node:crypto';
import Order from '../../models/Order.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { getSettings } from '../settings.js';
import { adjustComboSold, releaseOrderStock, requirementsFromItems, reserveStock } from '../inventory.js';
import { paystack } from './paystack.js';
import { sendSms } from '../sms.js';

// To add a channel (e.g. MTN MoMo direct): implement { initialize, verify } in a sibling file,
// register it here, and mark it `implemented: true` in DEFAULT_SETTINGS.payments.channels.
const PROVIDERS = { paystack };

export function isOnlineMethod(method) {
  return method === 'mobile_money' || method === 'card';
}

export async function getActiveChannel() {
  const settings = await getSettings();
  const channel = settings.payments.channels.find((c) => c.enabled && c.implemented && PROVIDERS[c.key]);
  if (!channel) throw new ApiError(503, 'Online payment is currently unavailable. Please choose another payment method.');
  return PROVIDERS[channel.key];
}

export async function startPayment(order, user) {
  const provider = await getActiveChannel();
  const settings = await getSettings();
  const reference = `${order.orderNumber}-${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
  const { authorizationUrl } = await provider.initialize({
    order,
    email: user.email || `${String(user.phone || 'customer').replace(/\D/g, '')}@customer.ebk`,
    reference,
    callbackUrl: `${env.webUrl}/payment/callback`,
  });
  order.payment = {
    ...order.payment,
    channel: provider.key,
    reference,
    authorizationUrl,
    attempts: (order.payment?.attempts || 0) + 1,
    expiresAt: new Date(Date.now() + settings.store.paymentWindowMinutes * 60000),
  };
  await order.save();
  return { reference, authorizationUrl };
}

/**
 * Idempotently records a confirmed payment. If the order had already expired and released
 * its stock, we try to reserve again; if that fails the order stays cancelled but is flagged.
 */
export async function markOrderPaid(order, { amount, gatewayChannel, provider }) {
  if (order.paymentStatus === 'paid') return order;
  if (amount + 0.01 < order.total) {
    order.statusHistory.push({ status: order.status, note: `Underpayment received: GH₵${amount} of GH₵${order.total}` });
    await order.save();
    return order;
  }

  order.paymentStatus = 'paid';
  order.paidAt = new Date();
  order.payment.gatewayChannel = gatewayChannel;
  order.payment.amountPaid = amount;
  const via = `${provider}${gatewayChannel ? ` (${gatewayChannel.replace('_', ' ')})` : ''}`;

  if (order.status === 'awaiting_payment') {
    order.status = 'pending';
    order.statusHistory.push({ status: 'pending', note: `Payment confirmed via ${via}` });
  } else if (order.status === 'cancelled') {
    try {
      await reserveStock(requirementsFromItems(order.items));
      await adjustComboSold(order.items, 1);
      order.status = 'pending';
      order.statusHistory.push({ status: 'pending', note: `Late payment via ${via}; order reinstated` });
    } catch {
      order.statusHistory.push({ status: 'cancelled', note: `Paid via ${via} after expiry but stock is gone — refund required` });
    }
  }
  await order.save();
  if (order.paymentStatus === 'paid') {
    const total = Number(order.total || 0).toFixed(2);
    sendSms({
      to: order.shippingAddress?.phone,
      message: `EBK: payment received for order ${order.orderNumber}. Total GHS ${total}. We will update you as it moves.`,
      reference: `paid-${order._id}`,
    }).catch((err) => console.error('[sms] payment notice failed:', err.message));
  }
  return order;
}

export async function verifyAndApply(reference) {
  const order = await Order.findOne({ 'payment.reference': reference });
  if (!order) throw ApiError.notFound('No order found for this payment');
  if (order.paymentStatus === 'paid') return order;
  const provider = PROVIDERS[order.payment.channel];
  if (!provider) throw ApiError.badRequest('Unknown payment channel');
  const result = await provider.verify(reference);
  if (result.paid) await markOrderPaid(order, { ...result, provider: provider.key });
  return order;
}

export function webhookProvider(key) {
  return PROVIDERS[key];
}

/** Cancels online-payment orders whose payment window has passed and returns their stock. */
export async function expireUnpaidOrders() {
  const stale = await Order.find({ status: 'awaiting_payment', 'payment.expiresAt': { $lt: new Date() } });
  for (const order of stale) {
    // Last check with the gateway in case a webhook was missed.
    try {
      const provider = PROVIDERS[order.payment.channel];
      if (provider && order.payment.reference) {
        const r = await provider.verify(order.payment.reference);
        if (r.paid) {
          await markOrderPaid(order, { ...r, provider: provider.key });
          continue;
        }
      }
    } catch {
      // Gateway unreachable or transaction never started — treat as unpaid.
    }
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: 'awaiting_payment' },
      { $set: { status: 'cancelled' }, $push: { statusHistory: { status: 'cancelled', note: 'Payment not completed in time' } } },
      { returnDocument: 'after' }
    );
    if (claimed) await releaseOrderStock(claimed);
  }
  return stale.length;
}

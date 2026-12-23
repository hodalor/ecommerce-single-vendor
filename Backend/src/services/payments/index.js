import crypto from 'node:crypto';
import Order from '../../models/Order.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { getSettings } from '../settings.js';
import { adjustComboSold, releaseOrderStock, requirementsFromItems, reserveStock } from '../inventory.js';
import { paystack } from './paystack.js';
import { momoConfigured, mtnMomo, newMomoReference, toMsisdn } from './mtnMomo.js';
import { sendSms } from '../sms.js';

const PROVIDERS = { paystack, mtn_momo: mtnMomo };

export function isOnlineMethod(method) {
  return method === 'mobile_money' || method === 'card';
}

function channelOn(settings, key) {
  return settings.payments.channels.some((c) => c.key === key && c.enabled && c.implemented);
}

/** Cards always go through Paystack. MTN Mobile Money uses Collections when that channel is on. */
export async function providerFor(method) {
  const settings = await getSettings();
  if (method === 'card') {
    if (!channelOn(settings, 'paystack')) {
      throw new ApiError(503, 'Card payment is currently unavailable. Please choose another payment method.');
    }
    return paystack;
  }
  if (method === 'mobile_money') {
    if (channelOn(settings, 'mtn_momo')) {
      if (!momoConfigured()) {
        throw new ApiError(503, 'MTN MoMo is switched on but the API keys are missing. Add them to the backend .env.');
      }
      return mtnMomo;
    }
    if (channelOn(settings, 'paystack')) return paystack;
    throw new ApiError(503, 'Mobile Money is currently unavailable. Please choose another payment method.');
  }
  throw ApiError.badRequest('This payment method is paid on delivery');
}

export async function publicPaymentRouting() {
  const settings = await getSettings();
  let momoChannel = null;
  if (channelOn(settings, 'mtn_momo')) momoChannel = 'mtn_momo';
  else if (channelOn(settings, 'paystack')) momoChannel = 'paystack';
  return {
    momoChannel,
    cardChannel: channelOn(settings, 'paystack') ? 'paystack' : null,
  };
}

export async function startPayment(order, user, { momoPhone } = {}) {
  const provider = await providerFor(order.paymentMethod);
  const settings = await getSettings();
  const reference = provider.key === 'mtn_momo'
    ? newMomoReference()
    : `${order.orderNumber}-${crypto.randomBytes(3).toString('hex')}`.toUpperCase();

  if (provider.key === 'mtn_momo') toMsisdn(momoPhone || order.payment?.payerPhone || order.shippingAddress?.phone);

  const result = await provider.initialize({
    order,
    email: user.email || `${String(user.phone || 'customer').replace(/\D/g, '')}@customer.ebk`,
    reference,
    callbackUrl: `${env.webUrl}/payment/callback`,
    momoPhone: momoPhone || order.payment?.payerPhone || order.shippingAddress?.phone,
  });

  const previous = [order.payment?.reference, ...(order.payment?.references || [])].filter(Boolean);
  order.payment = {
    ...order.payment,
    channel: provider.key,
    reference: result.reference || reference,
    references: [...new Set(previous.filter((ref) => ref !== (result.reference || reference)))],
    authorizationUrl: result.authorizationUrl || '',
    payerPhone: result.payerPhone || order.payment?.payerPhone || '',
    lastStatus: 'PENDING',
    failureReason: '',
    attempts: (order.payment?.attempts || 0) + 1,
    expiresAt: new Date(Date.now() + settings.store.paymentWindowMinutes * 60000),
  };
  await order.save();
  return {
    reference: order.payment.reference,
    authorizationUrl: order.payment.authorizationUrl || null,
    channel: provider.key,
    awaitingApproval: Boolean(result.awaitingApproval),
    message: result.message || '',
  };
}

/**
 * Idempotently records a confirmed payment. If the order had already expired and released
 * its stock, we try to reserve again; if that fails the order stays cancelled but is flagged.
 */
export async function markOrderPaid(order, { amount, gatewayChannel, provider, financialTransactionId }) {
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
  order.payment.lastStatus = 'SUCCESSFUL';
  order.payment.failureReason = '';
  if (financialTransactionId) order.payment.financialTransactionId = financialTransactionId;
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

export function findOrderByPaymentReference(reference) {
  return Order.findOne({
    $or: [{ 'payment.reference': reference }, { 'payment.references': reference }],
  });
}

export async function verifyAndApply(reference) {
  const order = await findOrderByPaymentReference(reference);
  if (!order) throw ApiError.notFound('No order found for this payment');
  if (order.paymentStatus === 'paid') return order;
  const provider = PROVIDERS[order.payment.channel];
  if (!provider) throw ApiError.badRequest('Unknown payment channel');
  const result = await provider.verify(reference);
  if (result.paid) {
    await markOrderPaid(order, { ...result, provider: provider.key });
    return order;
  }
  if (result.status && result.status !== order.payment?.lastStatus) {
    order.payment.lastStatus = result.status;
    order.payment.failureReason = result.reason || '';
    await order.save();
  }
  return order;
}

export function webhookProvider(key) {
  return PROVIDERS[key];
}

async function confirmAnyReference(order) {
  const refs = [...new Set([order.payment?.reference, ...(order.payment?.references || [])].filter(Boolean))];
  const provider = PROVIDERS[order.payment?.channel];
  if (!provider) return false;
  for (const reference of refs) {
    const result = await provider.verify(reference);
    if (result.paid) {
      await markOrderPaid(order, { ...result, provider: provider.key });
      return true;
    }
  }
  return false;
}

/** Cancels online-payment orders whose payment window has passed and returns their stock. */
export async function expireUnpaidOrders() {
  const stale = await Order.find({ status: 'awaiting_payment', 'payment.expiresAt': { $lt: new Date() } });
  for (const order of stale) {
    // Last check with the gateway in case a webhook was missed.
    try {
      if (await confirmAnyReference(order)) continue;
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

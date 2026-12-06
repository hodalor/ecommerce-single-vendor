import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const CHANNELS = { mobile_money: ['mobile_money'], card: ['card'] };

async function call(path, { method = 'GET', body } = {}) {
  if (!env.paystack.secretKey) throw new ApiError(503, 'Paystack is not configured yet. Add PAYSTACK_SECRET_KEY to the API .env');
  const res = await fetch(`${env.paystack.baseUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.paystack.secretKey}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    throw new ApiError(502, `Paystack: ${data.message || `request failed (${res.status})`}`);
  }
  return data.data;
}

export const paystack = {
  key: 'paystack',

  async initialize({ order, email, reference, callbackUrl }) {
    const data = await call('/transaction/initialize', {
      method: 'POST',
      body: {
        email,
        amount: Math.round(order.total * 100),
        currency: 'GHS',
        reference,
        channels: CHANNELS[order.paymentMethod],
        callback_url: callbackUrl,
        metadata: { orderId: String(order._id), orderNumber: order.orderNumber, source: order.channel },
      },
    });
    return { reference: data.reference, authorizationUrl: data.authorization_url };
  },

  /** Returns { paid, amount (GHS), gatewayChannel, reference } */
  async verify(reference) {
    const data = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
    return {
      paid: data.status === 'success' && data.currency === 'GHS',
      status: data.status,
      amount: (data.amount || 0) / 100,
      gatewayChannel: data.channel,
      reference: data.reference,
    };
  },

  verifyWebhook(rawBody, signature) {
    if (!env.paystack.secretKey || !rawBody || !signature) return false;
    const hash = crypto.createHmac('sha512', env.paystack.secretKey).update(rawBody).digest('hex');
    const a = Buffer.from(hash);
    const b = Buffer.from(String(signature));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  },
};

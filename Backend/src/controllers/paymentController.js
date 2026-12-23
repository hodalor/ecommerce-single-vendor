import Order from '../models/Order.js';
import { findOrderByPaymentReference, markOrderPaid, verifyAndApply, webhookProvider } from '../services/payments/index.js';

export async function paystackWebhook(req, res) {
  const provider = webhookProvider('paystack');
  if (!provider.verifyWebhook(req.rawBody, req.headers['x-paystack-signature'])) {
    return res.status(401).json({ message: 'Invalid signature' });
  }

  const { event, data } = req.body || {};
  if (event === 'charge.success' && data?.reference) {
    const order = await Order.findOne({ 'payment.reference': data.reference });
    if (order && data.currency === 'GHS') {
      await markOrderPaid(order, {
        amount: (data.amount || 0) / 100,
        gatewayChannel: data.channel,
        provider: 'paystack',
      });
    }
  }
  // Always 200 so Paystack stops retrying events we've seen or don't handle.
  res.sendStatus(200);
}

/**
 * MTN sends the final Collections result once, as PUT (and sometimes POST).
 * The callback is a hint only: we re-check status with MTN before marking the order paid.
 */
export async function mtnCallback(req, res) {
  const reference =
    req.query.referenceId ||
    req.body?.referenceId ||
    req.body?.externalId ||
    req.headers['x-reference-id'];

  try {
    let order = null;
    if (reference && /^[0-9a-f-]{36}$/i.test(String(reference))) {
      order = await findOrderByPaymentReference(String(reference));
    }
    if (!order && req.body?.externalId) {
      order = await Order.findOne({ orderNumber: String(req.body.externalId), 'payment.channel': 'mtn_momo' });
    }
    const lookup = order?.payment?.reference || (reference && /^[0-9a-f-]{36}$/i.test(String(reference)) ? String(reference) : '');
    if (lookup) await verifyAndApply(lookup);
  } catch (err) {
    console.error('[mtn] callback verify failed:', err.message);
  }
  // MTN does not retry. Acknowledge even when lookup fails; checkout polling is the fallback.
  res.sendStatus(200);
}

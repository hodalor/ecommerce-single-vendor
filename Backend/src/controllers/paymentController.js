import Order from '../models/Order.js';
import { markOrderPaid, webhookProvider } from '../services/payments/index.js';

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

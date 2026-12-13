import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizePhone, sendSms } from '../services/sms.js';

export async function sendPromotion(req, res) {
  const message = String(req.body.message || '').trim();
  if (!message) throw ApiError.badRequest('Write the message to send');
  if (message.length > 1600) throw ApiError.badRequest('The message is too long');

  let phones = [];
  const typed = String(req.body.to || '').trim();
  if (typed) {
    phones = typed.split(/[,;\n]/).map(normalizePhone).filter(Boolean);
  } else {
    const customers = await User.find({ role: 'customer', isActive: true, phone: { $exists: true, $ne: '' } }).select('phone');
    phones = customers.map((customer) => normalizePhone(customer.phone)).filter(Boolean);
  }
  phones = [...new Set(phones)];
  if (!phones.length) throw ApiError.badRequest('No phone numbers to send to');

  try {
    const result = await sendSms({
      to: phones,
      message,
      reference: `promo-${Date.now()}`,
    });
    res.json({ recipients: phones.length, queued: result.queued, sent: result.sent });
  } catch (err) {
    throw new ApiError(502, err.message || 'The text could not be sent');
  }
}

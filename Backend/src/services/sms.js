import crypto from 'crypto';
import { env } from '../config/env.js';

/** Ghana local numbers become 233XXXXXXXXX. Returns '' when the number cannot be sent. */
export function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `233${digits.slice(1)}`;
  else if (digits.length === 9) digits = `233${digits}`;
  if (digits.length < 10 || digits.length > 15) return '';
  return digits;
}

export function phoneLookup(raw) {
  const canonical = normalizePhone(raw);
  if (!canonical) return [];
  const values = [canonical];
  if (canonical.startsWith('233') && canonical.length === 12) values.push(`0${canonical.slice(3)}`);
  return values;
}

async function postSms(body, idempotency) {
  const res = await fetch(`${env.sms.baseUrl}/sms/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.sms.apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotency,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || json.message || `SMS failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return json.data || {};
}

/**
 * Queue one or many texts. Without an API key the message is printed in the API log.
 * A sender ID that Teleconic has not approved is omitted so the account default is used.
 */
export async function sendSms({ to, message, reference }) {
  const recipients = [...new Set((Array.isArray(to) ? to : [to]).map(normalizePhone).filter(Boolean))];
  const text = String(message || '').trim().slice(0, 1600);
  if (!recipients.length || !text) return { sent: false, recipients: 0, queued: 0 };

  if (!env.sms.apiKey) {
    console.log(`[sms] No Teleconic key. Would send to ${recipients.join(',')}: ${text}`);
    return { sent: false, recipients: recipients.length, queued: 0 };
  }

  let queued = 0;
  const chunkSize = 1000;
  for (let i = 0; i < recipients.length; i += chunkSize) {
    const chunk = recipients.slice(i, i + chunkSize);
    const key = `${reference || crypto.randomUUID()}-${i}`.slice(0, 255);
    const payload = { to: chunk.join(','), message: text, reference: key.slice(0, 100) };
    if (env.sms.senderId) payload.sender_id = env.sms.senderId;
    let data;
    try {
      data = await postSms(payload, key);
    } catch (err) {
      if (err.status === 400 && payload.sender_id) {
        delete payload.sender_id;
        data = await postSms(payload, `${key}-sender`.slice(0, 255));
      } else {
        throw err;
      }
    }
    queued += Number(data.queued) || chunk.length;
  }
  return { sent: true, recipients: recipients.length, queued };
}

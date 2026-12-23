import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

let tokenCache = { value: '', expiresAt: 0 };

export function momoConfigured() {
  const { collectionKey, apiUser, apiKey } = env.momo;
  return Boolean(collectionKey && apiUser && apiKey);
}

export function momoCallbackUrl(reference) {
  const explicit = env.momo.callbackUrl;
  const base = explicit || `${env.publicApiUrl}/api/payments/mtn/callback`;
  let host = '';
  try {
    host = new URL(base).hostname;
  } catch {
    return '';
  }
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') return '';
  const url = new URL(base);
  if (reference) url.searchParams.set('referenceId', reference);
  return url.toString();
}

/** Ghana MSISDN as 233XXXXXXXXX. MTN Collections only charges MTN numbers. */
export function toMsisdn(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('00233')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `233${digits.slice(1)}`;
  if (digits.length === 9) digits = `233${digits}`;
  if (!/^233\d{9}$/.test(digits)) {
    throw ApiError.badRequest('Enter a valid Ghana Mobile Money number, for example 024 000 0000.');
  }
  return digits;
}

function requireConfig() {
  if (!momoConfigured()) {
    throw new ApiError(
      503,
      'MTN MoMo is not configured yet. Add MOMO_COLLECTION_KEY, MOMO_API_USER and MOMO_API_KEY to the API .env'
    );
  }
}

function amountString(total) {
  const amount = Number(total);
  if (!Number.isFinite(amount) || amount <= 0) throw ApiError.badRequest('Order total is not payable');
  return amount.toFixed(2);
}

async function readBody(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 180) };
  }
}

function mtnMessage(data, status) {
  return data?.message || data?.error || data?.reason || `MTN MoMo request failed (${status})`;
}

async function accessToken(force = false) {
  requireConfig();
  if (!force && tokenCache.value && Date.now() < tokenCache.expiresAt) return tokenCache.value;

  const basic = Buffer.from(`${env.momo.apiUser}:${env.momo.apiKey}`).toString('base64');
  const res = await fetch(`${env.momo.baseUrl}/collection/token/`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Ocp-Apim-Subscription-Key': env.momo.collectionKey,
    },
    signal: AbortSignal.timeout(20000),
  });
  const data = await readBody(res);
  if (!res.ok || !data.access_token) {
    throw new ApiError(502, `MTN MoMo login failed: ${mtnMessage(data, res.status)}`);
  }
  const ttl = Math.max(60, Number(data.expires_in) || 3600);
  tokenCache = { value: data.access_token, expiresAt: Date.now() + (ttl - 60) * 1000 };
  return tokenCache.value;
}

async function call(path, { method = 'GET', headers = {}, body, retry = true } = {}) {
  requireConfig();
  const token = await accessToken();
  const res = await fetch(`${env.momo.baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Ocp-Apim-Subscription-Key': env.momo.collectionKey,
      'X-Target-Environment': env.momo.targetEnvironment,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });

  if (res.status === 401 && retry) {
    tokenCache = { value: '', expiresAt: 0 };
    await accessToken(true);
    return call(path, { method, headers, body, retry: false });
  }

  const data = await readBody(res);
  return { res, data };
}

export const mtnMomo = {
  key: 'mtn_momo',

  async initialize({ order, reference, momoPhone }) {
    const partyId = toMsisdn(momoPhone || order.payment?.payerPhone || order.shippingAddress?.phone);
    const callbackUrl = momoCallbackUrl(reference);
    const { res, data } = await call('/collection/v1_0/requesttopay', {
      method: 'POST',
      headers: {
        'X-Reference-Id': reference,
        ...(callbackUrl ? { 'X-Callback-Url': callbackUrl } : {}),
      },
      body: {
        amount: amountString(order.total),
        currency: env.momo.currency,
        externalId: order.orderNumber,
        payer: { partyIdType: 'MSISDN', partyId },
        payerMessage: `EBK order ${order.orderNumber}`.slice(0, 160),
        payeeNote: `EBK ${order.orderNumber}`.slice(0, 160),
      },
    });

    // Collections is asynchronous: 202 Accepted means the prompt was queued.
    if (res.status !== 202 && res.status !== 200) {
      throw new ApiError(502, `MTN MoMo: ${mtnMessage(data, res.status)}`);
    }

    return {
      reference,
      authorizationUrl: null,
      payerPhone: partyId,
      awaitingApproval: true,
      message: 'Approve the MTN MoMo prompt on your phone to confirm this order.',
    };
  },

  /** Returns { paid, amount, gatewayChannel, reference, status, reason } */
  async verify(reference) {
    const { res, data } = await call(`/collection/v1_0/requesttopay/${encodeURIComponent(reference)}`);
    if (res.status === 404) {
      return { paid: false, status: 'PENDING', amount: 0, gatewayChannel: 'mobile_money', reference, reason: '' };
    }
    if (!res.ok) throw new ApiError(502, `MTN MoMo: ${mtnMessage(data, res.status)}`);

    const status = String(data.status || '').toUpperCase();
    const currency = String(data.currency || '').toUpperCase();
    const amount = Number(data.amount) || 0;
    return {
      paid: status === 'SUCCESSFUL' && currency === env.momo.currency,
      status,
      amount,
      gatewayChannel: 'mobile_money',
      reference,
      reason: data.reason || '',
      financialTransactionId: data.financialTransactionId || '',
    };
  },
};

export function newMomoReference() {
  return crypto.randomUUID();
}

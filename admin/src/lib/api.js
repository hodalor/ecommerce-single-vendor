import { resolveApiBase } from './apiBase';

const BASE = resolveApiBase();
const TOKEN_KEY = 'ebk_admin_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

export async function api(path, { method = 'GET', body, params } = {}) {
  const url = new URL(BASE + path, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  const token = tokenStore.get();
  const res = await fetch(url, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    tokenStore.set(null);
    window.location.assign('/login');
  }
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

/** Hosted admin cannot load localhost or private GCS objects — serve them through the API. */
export function mediaUrl(src) {
  if (!src || typeof src !== 'string') return src;
  const origin = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
  try {
    const u = new URL(src, window.location.origin);
    const gcs = u.hostname === 'storage.googleapis.com' ? u.pathname.replace(/^\/ebkecommerce\//, '') : '';
    if (gcs && origin && !/localhost|127\.0\.0\.1/i.test(origin)) return `${origin}/uploads/${gcs}`;
    if (/localhost|127\.0\.0\.1/i.test(src) && origin && !/localhost|127\.0\.0\.1/i.test(origin)) {
      return `${origin}${u.pathname}`;
    }
  } catch {
    /* keep original */
  }
  return src;
}

export async function uploadImages(files, folder = 'misc') {
  const form = new FormData();
  form.append('folder', folder);
  [...files].forEach((f) => form.append('files', f));
  const token = tokenStore.get();
  const res = await fetch(`${BASE}/admin/uploads`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Upload failed (${res.status})`);
  return data.urls;
}

const money = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', maximumFractionDigits: 2 });
export const formatPrice = (n) => money.format(n || 0).replace('GHS', 'GH₵');
export const formatCompact = (n) =>
  'GH₵' + new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
export const formatDate = (d, withTime) =>
  new Date(d).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime && { hour: '2-digit', minute: '2-digit' }),
  });

export const ORDER_STATUSES = ['awaiting_payment', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_LABELS = { cash_on_delivery: 'Pay on delivery', mobile_money: 'Mobile Money', card: 'Card' };
export const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#F1F4F9"/></svg>');

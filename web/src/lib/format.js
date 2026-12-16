const money = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', maximumFractionDigits: 2 });

export const formatPrice = (n) => money.format(n || 0).replace('GHS', 'GH₵');

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const ORDER_STATUS_LABELS = {
  awaiting_payment: 'Awaiting payment',
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PAYMENT_LABELS = {
  cash_on_delivery: 'Pay on delivery',
  mobile_money: 'Mobile Money',
  card: 'Card',
};

export const GHANA_REGIONS = [
  'Greater Accra',
  'Ashanti',
  'Central',
  'Eastern',
  'Western',
  'Western North',
  'Volta',
  'Oti',
  'Northern',
  'Savannah',
  'North East',
  'Upper East',
  'Upper West',
  'Bono',
  'Bono East',
  'Ahafo',
];

export function mediaUrl(src) {
  if (!src || typeof src !== 'string') return src;
  const origin = (import.meta.env.VITE_API_URL || import.meta.env.REACT_APP_API_URL || '')
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
  try {
    const u = new URL(src, window.location.origin);
    if (u.hostname === 'storage.googleapis.com' && origin && !/localhost|127\.0\.0\.1/i.test(origin)) {
      return `${origin}/uploads/${u.pathname.replace(/^\/ebkecommerce\//, '')}`;
    }
    if (/localhost|127\.0\.0\.1/i.test(src) && origin && !/localhost|127\.0\.0\.1/i.test(origin)) {
      return `${origin}${u.pathname}`;
    }
  } catch {
    /* keep original */
  }
  return src;
}

export const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F1F4F9"/><circle cx="200" cy="200" r="56" fill="#0A0B0F"/><text x="200" y="212" font-family="Arial" font-weight="700" font-size="34" fill="#fff" text-anchor="middle">EBK</text></svg>'
  );

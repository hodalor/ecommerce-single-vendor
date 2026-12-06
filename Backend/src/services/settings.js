import Settings, { DEFAULT_SETTINGS } from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';

let cache = null;

// Channels are code-defined: the DB stores toggles, but new channels added in code must
// appear (and `implemented` must reflect the code) even for settings saved earlier.
function mergeChannels(saved = []) {
  return DEFAULT_SETTINGS.payments.channels.map((def) => {
    const s = saved.find((c) => c.key === def.key);
    return { ...def, enabled: s ? Boolean(s.enabled) && def.implemented : def.enabled };
  });
}

function mergeMethods(saved = []) {
  return DEFAULT_SETTINGS.payments.methods.map((def) => {
    const s = saved.find((m) => m.key === def.key);
    return s ? { ...def, label: s.label || def.label, description: s.description ?? def.description, enabled: Boolean(s.enabled) } : def;
  });
}

function normalize(doc) {
  const s = doc.toObject();
  const d = DEFAULT_SETTINGS;
  return {
    branding: { ...d.branding, ...s.branding },
    content: {
      announcements: s.content?.announcements ?? d.content.announcements,
      hero: { ...d.content.hero, ...s.content?.hero },
      footer: { ...d.content.footer, ...s.content?.footer },
      faqs: s.content?.faqs ?? d.content.faqs,
      pages: s.content?.pages ?? d.content.pages,
    },
    store: { ...d.store, ...s.store },
    apps: { ...d.apps, ...s.apps },
    payments: { methods: mergeMethods(s.payments?.methods), channels: mergeChannels(s.payments?.channels) },
    updatedAt: s.updatedAt,
  };
}

export async function getSettings() {
  if (cache) return cache;
  let doc = await Settings.findOne({ key: 'global' });
  if (!doc) doc = await Settings.create({ key: 'global', ...DEFAULT_SETTINGS });
  cache = normalize(doc);
  return cache;
}

export async function updateSettings(patch) {
  const current = await getSettings();
  const allowed = ['branding', 'content', 'store', 'apps', 'payments'];
  const next = { ...current };
  for (const key of allowed) if (patch[key]) next[key] = { ...current[key], ...patch[key] };
  next.payments = { methods: mergeMethods(next.payments.methods), channels: mergeChannels(next.payments.channels) };
  validate(next);

  const doc = await Settings.findOneAndUpdate(
    { key: 'global' },
    { $set: Object.fromEntries(allowed.map((k) => [k, next[k]])) },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );
  cache = normalize(doc);
  return cache;
}

const clampNumber = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

function validate(next) {
  if (!next.payments.methods.some((m) => m.enabled)) throw ApiError.badRequest('At least one payment method must stay switched on');
  const active = next.payments.channels.filter((c) => c.enabled);
  if (active.length > 1) {
    next.payments.channels = next.payments.channels.map((c) => ({ ...c, enabled: c.key === active[0].key }));
  }
  const d = DEFAULT_SETTINGS.store;
  next.store = {
    deliveryFee: clampNumber(next.store.deliveryFee, 0, 100000, d.deliveryFee),
    freeDeliveryThreshold: clampNumber(next.store.freeDeliveryThreshold, 0, 10000000, d.freeDeliveryThreshold),
    paymentWindowMinutes: Math.round(clampNumber(next.store.paymentWindowMinutes, 5, 1440, d.paymentWindowMinutes)),
  };
  next.branding.siteName = next.branding.siteName?.trim() || DEFAULT_SETTINGS.branding.siteName;
  next.content.announcements = (next.content.announcements || []).filter((a) => a.text?.trim()).slice(0, 5);
  next.content.faqs = (next.content.faqs || []).filter((f) => f.question?.trim());
}

export function computeDeliveryFee(settings, subtotal) {
  if (subtotal <= 0) return 0;
  const { freeDeliveryThreshold, deliveryFee } = settings.store;
  return freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold ? 0 : deliveryFee;
}

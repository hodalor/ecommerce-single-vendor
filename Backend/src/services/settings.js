import Settings, { DEFAULT_SETTINGS } from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';
import { lookupTown } from '../data/ghanaLocations.js';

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
      announcementIntervalMs: s.content?.announcementIntervalMs || d.content.announcementIntervalMs,
      hero: { ...d.content.hero, ...s.content?.hero },
      heroCarousel: {
        ...d.content.heroCarousel,
        ...s.content?.heroCarousel,
        banners: s.content?.heroCarousel?.banners ?? d.content.heroCarousel.banners,
      },
      footer: { ...d.content.footer, ...s.content?.footer },
      faqs: s.content?.faqs ?? d.content.faqs,
      pages: s.content?.pages ?? d.content.pages,
      brands: s.content?.brands ?? d.content.brands,
      aboutPage: {
        ...d.content.aboutPage,
        ...s.content?.aboutPage,
        values: s.content?.aboutPage?.values?.length ? s.content.aboutPage.values : d.content.aboutPage.values,
      },
    },
    store: {
      ...d.store,
      ...s.store,
      flashDeal: { ...d.store.flashDeal, ...s.store?.flashDeal },
      catalog: { ...d.store.catalog, ...s.store?.catalog },
      deliveryZones: s.store?.deliveryZones ?? d.store.deliveryZones,
    },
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
  const flash = { ...d.flashDeal, ...next.store.flashDeal };
  const catalog = { ...d.catalog, ...next.store.catalog };
  next.store = {
    deliveryFee: clampNumber(next.store.deliveryFee, 0, 100000, d.deliveryFee),
    freeDeliveryThreshold: clampNumber(next.store.freeDeliveryThreshold, 0, 10000000, d.freeDeliveryThreshold),
    paymentWindowMinutes: Math.round(clampNumber(next.store.paymentWindowMinutes, 5, 1440, d.paymentWindowMinutes)),
    flashDeal: {
      enabled: flash.enabled !== false,
      title: (flash.title || d.flashDeal.title).trim(),
      subtitle: (flash.subtitle || d.flashDeal.subtitle).trim(),
      mode: flash.mode === 'fixed' ? 'fixed' : 'end_of_day',
      endsAt: flash.mode === 'fixed' && flash.endsAt ? new Date(flash.endsAt) : null,
      showCountdown: flash.showCountdown !== false,
    },
    catalog: {
      gridColumnsDesktop: Math.round(clampNumber(catalog.gridColumnsDesktop, 3, 8, d.catalog.gridColumnsDesktop)),
      cardImageHeightPx: Math.round(clampNumber(catalog.cardImageHeightPx, 100, 320, d.catalog.cardImageHeightPx)),
      cardTitleSizePx: Math.round(clampNumber(catalog.cardTitleSizePx, 10, 18, d.catalog.cardTitleSizePx)),
    },
    deliveryZones: (next.store.deliveryZones || [])
      .map((z) => {
        const city = String(z.city || '').trim();
        const mode = z.mode === 'free' ? 'free' : z.mode === 'off' ? 'off' : 'paid';
        const region = String(z.region || '').trim() || lookupTown(city) || '';
        return { region, city, mode };
      })
      .filter((z) => z.city && z.mode !== 'off')
      .slice(0, 500),
  };
  delete next.store.locations;
  next.branding.siteName = next.branding.siteName?.trim() || DEFAULT_SETTINGS.branding.siteName;
  next.content.announcementIntervalMs = Math.round(clampNumber(next.content.announcementIntervalMs, 2500, 20000, 4000));
  next.content.announcements = (next.content.announcements || []).filter((a) => a.text?.trim()).slice(0, 12);
  const about = { ...DEFAULT_SETTINGS.content.aboutPage, ...next.content.aboutPage };
  next.content.aboutPage = {
    welcome: String(about.welcome || '').trim().slice(0, 80),
    since: String(about.since || '').trim().slice(0, 12),
    mission: String(about.mission || '').trim().slice(0, 500),
    vision: String(about.vision || '').trim().slice(0, 500),
    values: (about.values || []).slice(0, 4).map((item) => ({
      title: String(item.title || '').trim().slice(0, 40),
      text: String(item.text || '').trim().slice(0, 180),
    })).filter((item) => item.title),
  };
  next.content.faqs = (next.content.faqs || []).filter((f) => f.question?.trim());
  const carousel = { ...DEFAULT_SETTINGS.content.heroCarousel, ...next.content.heroCarousel };
  next.content.heroCarousel = {
    heightPx: Math.round(clampNumber(carousel.heightPx, 220, 720, DEFAULT_SETTINGS.content.heroCarousel.heightPx)),
    intervalMs: Math.round(clampNumber(carousel.intervalMs, 2000, 20000, DEFAULT_SETTINGS.content.heroCarousel.intervalMs)),
    banners: (carousel.banners || [])
      .filter((b) => b?.image?.trim())
      .slice(0, 12)
      .map((b) => ({
        image: b.image.trim(),
        title: (b.title || '').trim(),
        subtitle: (b.subtitle || '').trim(),
        ctaLabel: (b.ctaLabel || 'Shop now').trim(),
        link: (b.link || '/shop').trim(),
        enabled: b.enabled !== false,
        _id: b._id,
      })),
  };
  next.content.brands = (next.content.brands || [])
    .filter((b) => b?.name?.trim())
    .slice(0, 24)
    .map((b) => ({
      name: b.name.trim(),
      logo: (b.logo || '').trim(),
      link: (b.link || `/shop?brand=${encodeURIComponent(b.name.trim())}`).trim(),
    }));
}

export function computeDeliveryFee(settings, subtotal) {
  return resolveDelivery(settings, subtotal).deliveryFee || 0;
}

/**
 * When delivery zones are set, only those cities can receive an order.
 * `free` cities follow the free-delivery threshold. `paid` cities always pay the fee.
 * With no zones configured, every city is eligible (legacy behaviour).
 */
export function resolveDelivery(settings, subtotal, city, region) {
  const { freeDeliveryThreshold, deliveryFee, deliveryZones = [] } = settings.store;
  const zones = deliveryZones.filter((z) => z.city && z.mode !== 'off');
  const feeForOpen = () => {
    if (subtotal <= 0) return 0;
    return freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold ? 0 : deliveryFee;
  };

  if (!zones.length) {
    return { available: true, deliveryFee: feeForOpen(), mode: 'open', city: city || '' };
  }

  const key = String(city || '').trim().toLowerCase();
  const regionKey = String(region || '').trim().toLowerCase();
  let matches = zones.filter((z) => z.city.trim().toLowerCase() === key);
  if (regionKey) {
    const regional = matches.filter((z) => String(z.region || '').trim().toLowerCase() === regionKey);
    if (regional.length) matches = regional;
  }
  const zone = matches[0];
  if (!zone) {
    return {
      available: false,
      deliveryFee: 0,
      mode: null,
      city: city || '',
      reason: 'We do not deliver to this city. Choose a city we deliver to.',
    };
  }

  if (subtotal <= 0) return { available: true, deliveryFee: 0, mode: zone.mode, city: zone.city };
  if (zone.mode === 'paid') return { available: true, deliveryFee, mode: 'paid', city: zone.city };
  return {
    available: true,
    deliveryFee: freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold ? 0 : deliveryFee,
    mode: 'free',
    city: zone.city,
  };
}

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
      homePromos: s.content?.homePromos?.length ? s.content.homePromos : d.content.homePromos,
      homePerks: s.content?.homePerks?.length ? s.content.homePerks : d.content.homePerks,
      footer: { ...d.content.footer, ...s.content?.footer },
      faqs: s.content?.faqs ?? d.content.faqs,
      pages: s.content?.pages ?? d.content.pages,
      brands: s.content?.brands ?? d.content.brands,
      aboutPage: {
        ...d.content.aboutPage,
        ...s.content?.aboutPage,
        values: s.content?.aboutPage?.values?.length ? s.content.aboutPage.values : d.content.aboutPage.values,
        reasons: s.content?.aboutPage?.reasons?.length ? s.content.aboutPage.reasons : d.content.aboutPage.reasons,
      },
    },
    store: {
      ...d.store,
      ...s.store,
      flashDeal: { ...d.store.flashDeal, ...s.store?.flashDeal },
      catalog: { ...d.store.catalog, ...s.store?.catalog },
      deliveryZones: s.store?.deliveryZones ?? d.store.deliveryZones,
    },
    apps: {
      ...d.apps,
      ...s.apps,
      androidUrl: String(s.apps?.androidUrl || d.apps.androidUrl || '').trim(),
    },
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
  const unimplemented = active.find((c) => !c.implemented);
  if (unimplemented) throw ApiError.badRequest(`${unimplemented.label} is not available yet`);
  // Paystack and MTN MoMo can both be on: cards stay on Paystack, MTN numbers use Collections.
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
      mode: flash.mode === 'fixed' || flash.startsAt || flash.endsAt ? 'fixed' : 'end_of_day',
      startsAt: flash.startsAt ? new Date(flash.startsAt) : null,
      endsAt: flash.endsAt ? new Date(flash.endsAt) : null,
      showCountdown: flash.showCountdown !== false,
    },
    catalog: {
      gridColumnsDesktop: Math.round(clampNumber(catalog.gridColumnsDesktop, 3, 8, d.catalog.gridColumnsDesktop)),
      cardImageHeightPx: Math.round(clampNumber(catalog.cardImageHeightPx, 100, 320, d.catalog.cardImageHeightPx)),
      cardTitleSizePx: Math.round(clampNumber(catalog.cardTitleSizePx, 10, 18, d.catalog.cardTitleSizePx)),
    },
    reviewsEnabled: next.store.reviewsEnabled === true,
    deliveryZones: (next.store.deliveryZones || [])
      .map((z) => {
        const city = String(z.city || '').trim();
        const mode = z.mode === 'free' ? 'free' : z.mode === 'off' ? 'off' : 'paid';
        const region = String(z.region || '').trim() || lookupTown(city) || '';
        return { region, city, mode };
      })
      .filter((z) => z.city && ['free', 'paid', 'off'].includes(z.mode))
      .slice(0, 2000),
  };
  const startMs = next.store.flashDeal.startsAt?.getTime?.();
  const endMs = next.store.flashDeal.endsAt?.getTime?.();
  if (next.store.flashDeal.startsAt && Number.isNaN(startMs)) next.store.flashDeal.startsAt = null;
  if (next.store.flashDeal.endsAt && Number.isNaN(endMs)) next.store.flashDeal.endsAt = null;
  if (startMs && endMs && endMs <= startMs) throw ApiError.badRequest('Flash deal must end after it starts');
  delete next.store.locations;
  next.branding.siteName = next.branding.siteName?.trim() || DEFAULT_SETTINGS.branding.siteName;
  next.content.announcementIntervalMs = Math.round(clampNumber(next.content.announcementIntervalMs, 2500, 20000, 4000));
  next.content.announcements = (next.content.announcements || []).filter((a) => a.text?.trim()).slice(0, 12);
  const aboutDefaults = DEFAULT_SETTINGS.content.aboutPage;
  const about = { ...aboutDefaults, ...next.content.aboutPage };
  const line = (value, fallback, max) => {
    const trimmed = String(value ?? '').trim().slice(0, max);
    return trimmed || fallback;
  };
  const cards = (list, max) => (list || []).slice(0, max).map((item) => ({
    title: String(item?.title || '').trim().slice(0, 60),
    text: String(item?.text || '').trim().slice(0, 240),
  })).filter((item) => item.title);
  next.content.aboutPage = {
    welcome: line(about.welcome, aboutDefaults.welcome, 80),
    since: String(about.since || '').trim().slice(0, 12),
    shopLabel: line(about.shopLabel, aboutDefaults.shopLabel, 40),
    shopsLabel: line(about.shopsLabel, aboutDefaults.shopsLabel, 40),
    storyTitle: line(about.storyTitle, aboutDefaults.storyTitle, 60),
    story: String(about.story || '').trim().slice(0, 800),
    missionTitle: line(about.missionTitle, aboutDefaults.missionTitle, 60),
    mission: String(about.mission || '').trim().slice(0, 500),
    visionTitle: line(about.visionTitle, aboutDefaults.visionTitle, 60),
    vision: String(about.vision || '').trim().slice(0, 500),
    valuesTitle: line(about.valuesTitle, aboutDefaults.valuesTitle, 60),
    values: cards(about.values, 4),
    reasonsTitle: line(about.reasonsTitle, aboutDefaults.reasonsTitle, 60),
    reasons: cards(about.reasons, 4),
    brandsTitle: line(about.brandsTitle, aboutDefaults.brandsTitle, 60),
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
        imageMobile: (b.imageMobile || '').trim(),
        title: (b.title || '').trim(),
        subtitle: (b.subtitle || '').trim(),
        ctaLabel: (b.ctaLabel || 'Shop now').trim(),
        link: (b.link || '/shop').trim(),
        enabled: b.enabled !== false,
        _id: b._id,
      })),
  };
  next.content.homePromos = (next.content.homePromos || [])
    .slice(0, 4)
    .map((p, i) => ({
      eyebrow: String(p?.eyebrow || '').trim().slice(0, 40),
      title: String(p?.title || '').trim().slice(0, 80),
      cta: String(p?.cta || 'Explore').trim().slice(0, 32),
      link: String(p?.link || '/shop').trim().slice(0, 200),
      tone: p?.tone === 'light' || i % 2 === 1 ? 'light' : 'blue',
      enabled: p?.enabled !== false,
    }))
    .filter((p) => p.title);
  if (!next.content.homePromos.length) next.content.homePromos = DEFAULT_SETTINGS.content.homePromos;
  next.content.homePerks = (next.content.homePerks || [])
    .slice(0, 6)
    .map((p) => ({
      icon: ['truck', 'shield', 'badge', 'headset'].includes(p?.icon) ? p.icon : 'truck',
      title: String(p?.title || '').trim().slice(0, 40),
      text: String(p?.text || '').trim().slice(0, 120),
      enabled: p?.enabled !== false,
    }))
    .filter((p) => p.title);
  if (!next.content.homePerks.length) next.content.homePerks = DEFAULT_SETTINGS.content.homePerks;
  next.apps.androidUrl = String(next.apps.androidUrl || DEFAULT_SETTINGS.apps.androidUrl).trim();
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
 * Every town is delivered to, and delivery is paid, unless an admin has tagged it.
 * `off` towns cannot be ordered. `free` towns follow the free-delivery threshold.
 * A town with no tag, including one the customer typed, stays paid.
 */
export function resolveDelivery(settings, subtotal, city, region) {
  const { freeDeliveryThreshold, deliveryFee, deliveryZones = [] } = settings.store;
  const paidFee = subtotal <= 0 ? 0 : deliveryFee;
  const key = String(city || '').trim().toLowerCase();
  const regionKey = String(region || '').trim().toLowerCase();

  let matches = (deliveryZones || []).filter((z) => z.city && z.city.trim().toLowerCase() === key);
  if (regionKey) {
    const regional = matches.filter((z) => !z.region || String(z.region).trim().toLowerCase() === regionKey);
    if (regional.length) matches = regional;
  }
  const zone = matches[0];

  if (zone?.mode === 'off') {
    return {
      available: false,
      deliveryFee: 0,
      mode: 'off',
      city: city || '',
      reason: 'We do not deliver to this town.',
    };
  }

  if (zone?.mode === 'free') {
    const fee = subtotal <= 0 || (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) ? 0 : deliveryFee;
    return { available: true, deliveryFee: fee, mode: 'free', city: zone.city || city || '' };
  }

  return { available: true, deliveryFee: paidFee, mode: 'paid', city: city || '' };
}

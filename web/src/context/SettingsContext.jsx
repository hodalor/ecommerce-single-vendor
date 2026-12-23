import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const KEY = 'ebk_settings';

// Shown on first paint and when the API is unreachable; replaced by the admin-managed values.
const DEFAULTS = {
  branding: { siteName: 'EBK', tagline: 'Genuine tech, delivered', logoUrl: '' },
  content: {
    announcements: [],
    announcementIntervalMs: 4000,
    hero: {
      eyebrow: 'New season, new tech',
      title: 'Premium tech.',
      highlight: 'Honest prices.',
      subtitle: 'Shop genuine phones, laptops and electronics from the brands you trust.',
    },
    heroCarousel: { heightPx: 420, intervalMs: 5000, banners: [] },
    homePromos: [
      { eyebrow: 'Work & study', title: 'Laptops from top brands', cta: 'Explore', link: '/c/laptops-computers', tone: 'blue', enabled: true },
      { eyebrow: 'Up to 25% off', title: 'Audio & accessories', cta: 'Shop deals', link: '/c/accessories', tone: 'light', enabled: true },
    ],
    homePerks: [
      { icon: 'truck', title: 'Fast delivery', text: 'Same-day in Accra, 1–3 days nationwide', enabled: true },
      { icon: 'shield', title: 'Genuine & warrantied', text: 'Sourced directly from authorised channels', enabled: true },
      { icon: 'badge', title: 'Secure payment', text: 'MoMo, card or pay on delivery', enabled: true },
      { icon: 'headset', title: 'Real support', text: 'Talk to a human, 7 days a week', enabled: true },
    ],
    footer: { about: '', phone: '', email: '', address: '', hours: '', whatsapp: '', whatsappChannel: '', facebook: '', instagram: '', tiktok: '', x: '' },
    faqs: [],
    pages: [],
    brands: [],
    aboutPage: {
      welcome: '',
      since: '',
      shopLabel: 'Explore products',
      shopsLabel: 'Our shops',
      storyTitle: 'What we sell',
      story: '',
      missionTitle: 'Our mission',
      mission: '',
      visionTitle: 'Our vision',
      vision: '',
      valuesTitle: 'What we stand for',
      values: [],
      reasonsTitle: 'Why shop with us',
      reasons: [],
      brandsTitle: 'Brands we carry',
    },
  },
  store: {
    deliveryFee: 30,
    freeDeliveryThreshold: 1500,
    deliveryZones: [],
    flashDeal: { enabled: true, title: 'Flash deals', subtitle: 'Limited stock at these prices', mode: 'end_of_day', showCountdown: true },
    reviewsEnabled: false,
    catalog: { gridColumnsDesktop: 5, cardImageHeightPx: 220, cardTitleSizePx: 13.5 },
  },
  apps: { maintenanceMode: false, androidUrl: 'https://play.google.com/store/apps/details?id=com.ebk.ebk', iosUrl: '' },
    payments: { methods: [{ key: 'cash_on_delivery', label: 'Pay on delivery', description: '' }] },
    stats: { customers: 0 },
};

const SettingsContext = createContext({ settings: DEFAULTS, loaded: false });

const mergeSettings = (incoming) => {
  const s = incoming && typeof incoming === 'object' ? incoming : {};
  return {
    ...DEFAULTS,
    ...s,
    branding: { ...DEFAULTS.branding, ...(s.branding || {}) },
    content: {
      ...DEFAULTS.content,
      ...(s.content || {}),
      hero: { ...DEFAULTS.content.hero, ...(s.content?.hero || {}) },
      heroCarousel: { ...DEFAULTS.content.heroCarousel, ...(s.content?.heroCarousel || {}) },
      homePromos: s.content?.homePromos?.length ? s.content.homePromos : DEFAULTS.content.homePromos,
      homePerks: s.content?.homePerks?.length ? s.content.homePerks : DEFAULTS.content.homePerks,
      footer: { ...DEFAULTS.content.footer, ...(s.content?.footer || {}) },
      aboutPage: { ...DEFAULTS.content.aboutPage, ...(s.content?.aboutPage || {}) },
    },
    store: {
      ...DEFAULTS.store,
      ...(s.store || {}),
      flashDeal: { ...DEFAULTS.store.flashDeal, ...(s.store?.flashDeal || {}) },
      catalog: { ...DEFAULTS.store.catalog, ...(s.store?.catalog || {}) },
    },
    apps: { ...DEFAULTS.apps, ...(s.apps || {}) },
    payments: {
      ...DEFAULTS.payments,
      ...(s.payments || {}),
      methods: s.payments?.methods?.length ? s.payments.methods : DEFAULTS.payments.methods,
    },
    stats: { ...DEFAULTS.stats, ...(s.stats || {}) },
  };
};

const cached = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return raw ? mergeSettings(raw) : null;
  } catch {
    return null;
  }
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => cached() || DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api('/settings')
        .then((payload) => {
          if (cancelled) return;
          const next = mergeSettings(payload?.settings);
          setSettings(next);
          localStorage.setItem(KEY, JSON.stringify(next));
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoaded(true));
    load();
    const onFocus = () => {
      load();
    };
    window.addEventListener('focus', onFocus);
    const timer = setInterval(load, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    document.title = `${settings.branding?.siteName || 'EBK'} · ${settings.branding?.tagline || ''}`.trim();
  }, [settings.branding?.siteName, settings.branding?.tagline]);

  const value = useMemo(() => {
    const deliveryFee = settings.store?.deliveryFee ?? 30;
    const freeDeliveryThreshold = settings.store?.freeDeliveryThreshold ?? 1500;
    return {
      settings,
      loaded,
      logo: settings.branding?.logoUrl || '/logo.png',
      deliveryFeeFor: (subtotal) =>
        subtotal <= 0 || (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) ? 0 : deliveryFee,
    };
  }, [settings, loaded]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

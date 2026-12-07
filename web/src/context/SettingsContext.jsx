import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const KEY = 'ebk_settings';

// Shown on first paint and when the API is unreachable; replaced by the admin-managed values.
const DEFAULTS = {
  branding: { siteName: 'EBK', tagline: 'Genuine tech, delivered', logoUrl: '' },
  content: {
    announcements: [],
    hero: {
      eyebrow: 'New season, new tech',
      title: 'Premium tech.',
      highlight: 'Honest prices.',
      subtitle: 'Shop genuine phones, laptops and electronics from the brands you trust.',
    },
    heroCarousel: { heightPx: 420, intervalMs: 5000, banners: [] },
    footer: { about: '', phone: '', email: '', address: '', hours: '' },
    faqs: [],
    pages: [],
  },
  store: {
    deliveryFee: 30,
    freeDeliveryThreshold: 1500,
    flashDeal: { enabled: true, title: 'Flash deals', subtitle: 'Limited stock at these prices', mode: 'end_of_day', showCountdown: true },
    catalog: { gridColumnsDesktop: 5, cardImageHeightPx: 220, cardTitleSizePx: 13.5 },
  },
  apps: { maintenanceMode: false },
  payments: { methods: [{ key: 'cash_on_delivery', label: 'Pay on delivery', description: '' }] },
};

const SettingsContext = createContext({ settings: DEFAULTS, loaded: false });

const cached = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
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
        .then(({ settings: s }) => {
          if (cancelled) return;
          setSettings(s);
          localStorage.setItem(KEY, JSON.stringify(s));
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoaded(true));
    load();
    const onFocus = () => {
      load();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    document.title = `${settings.branding.siteName} · ${settings.branding.tagline}`;
  }, [settings.branding.siteName, settings.branding.tagline]);

  const value = useMemo(() => {
    const { deliveryFee, freeDeliveryThreshold } = settings.store;
    return {
      settings,
      loaded,
      logo: settings.branding.logoUrl || '/logo.png',
      deliveryFeeFor: (subtotal) =>
        subtotal <= 0 || (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) ? 0 : deliveryFee,
    };
  }, [settings, loaded]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

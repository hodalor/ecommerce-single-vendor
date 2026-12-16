import User from '../models/User.js';
import { getSettings, updateSettings } from '../services/settings.js';
import { GHANA_LOCATIONS } from '../data/ghanaLocations.js';
import { storageDriver } from '../services/storage.js';
import { env } from '../config/env.js';

export async function publicSettings(_req, res) {
  const s = await getSettings();
  const customers = await User.countDocuments({ role: 'customer' });
  res.json({
    settings: {
      branding: s.branding,
      content: {
        ...s.content,
        heroCarousel: {
          ...s.content.heroCarousel,
          banners: (s.content.heroCarousel?.banners || []).filter((b) => b.enabled !== false && b.image),
        },
      },
      store: {
        deliveryFee: s.store.deliveryFee,
        freeDeliveryThreshold: s.store.freeDeliveryThreshold,
        flashDeal: s.store.flashDeal,
        catalog: s.store.catalog,
        deliveryZones: s.store.deliveryZones || [],
        reviewsEnabled: s.store.reviewsEnabled === true,
        locations: GHANA_LOCATIONS,
      },
      apps: s.apps,
      payments: {
        methods: s.payments.methods.filter((m) => m.enabled).map(({ key, label, description }) => ({ key, label, description })),
      },
      stats: { customers },
    },
  });
}

export async function adminSettings(_req, res) {
  res.json({
    settings: await getSettings(),
    locations: GHANA_LOCATIONS,
    integrations: {
      storage: storageDriver,
      webUrl: env.webUrl,
      paystackConfigured: Boolean(env.paystack.secretKey),
      paystackMode: env.paystack.secretKey.startsWith('sk_live') ? 'live' : env.paystack.secretKey ? 'test' : null,
      webhookUrl: `${env.publicApiUrl}/api/payments/paystack/webhook`,
    },
  });
}

export async function saveSettings(req, res) {
  res.json({ settings: await updateSettings(req.body) });
}

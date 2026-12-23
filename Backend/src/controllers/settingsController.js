import User from '../models/User.js';
import { getSettings, updateSettings } from '../services/settings.js';
import { GHANA_LOCATIONS } from '../data/ghanaLocations.js';
import { storageDriver, withPublicMedia } from '../services/storage.js';
import { env } from '../config/env.js';
import { publicPaymentRouting } from '../services/payments/index.js';
import { momoCallbackUrl, momoConfigured } from '../services/payments/mtnMomo.js';

export async function publicSettings(req, res) {
  const s = await getSettings();
  const customers = await User.countDocuments({ role: 'customer' });
  const routing = await publicPaymentRouting();
  const methods = s.payments.methods.filter((m) => m.enabled).map(({ key, label, description }) => {
    if (key === 'mobile_money' && routing.momoChannel === 'mtn_momo') {
      return { key, label, description: 'MTN MoMo — approve the prompt on your phone' };
    }
    return { key, label, description };
  });
  res.json({
    settings: {
      branding: withPublicMedia(s.branding, req),
      content: withPublicMedia({
        ...s.content,
        heroCarousel: {
          ...s.content.heroCarousel,
          banners: (s.content.heroCarousel?.banners || []).filter((b) => b.enabled !== false && b.image),
        },
      }, req),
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
        methods,
        momoChannel: routing.momoChannel,
        cardChannel: routing.cardChannel,
      },
      stats: { customers },
    },
  });
}

export async function adminSettings(req, res) {
  res.json({
    settings: withPublicMedia(await getSettings(), req),
    locations: GHANA_LOCATIONS,
    integrations: {
      storage: storageDriver,
      webUrl: env.webUrl,
      paystackConfigured: Boolean(env.paystack.secretKey),
      paystackMode: env.paystack.secretKey.startsWith('sk_live') ? 'live' : env.paystack.secretKey ? 'test' : null,
      webhookUrl: `${env.publicApiUrl}/api/payments/paystack/webhook`,
      mtnConfigured: momoConfigured(),
      mtnMode: env.momo.targetEnvironment,
      mtnCurrency: env.momo.currency,
      mtnCallbackUrl: momoCallbackUrl() || `${env.publicApiUrl}/api/payments/mtn/callback`,
    },
  });
}

export async function saveSettings(req, res) {
  res.json({ settings: await updateSettings(req.body) });
}

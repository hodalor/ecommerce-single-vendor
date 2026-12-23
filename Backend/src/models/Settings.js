import mongoose from 'mongoose';

const { Schema } = mongoose;

const announcementSchema = new Schema({ icon: { type: String, default: 'truck' }, text: String }, { _id: false });
const faqSchema = new Schema({ question: String, answer: String }, { _id: false });
const pageSchema = new Schema({ slug: String, title: String, body: String }, { _id: false });
const bannerSchema = new Schema(
  {
    image: String,
    imageMobile: String,
    title: String,
    subtitle: String,
    ctaLabel: { type: String, default: 'Shop now' },
    link: { type: String, default: '/shop' },
    enabled: { type: Boolean, default: true },
  },
  { _id: true }
);
const methodSchema = new Schema(
  { key: String, label: String, description: String, enabled: { type: Boolean, default: true } },
  { _id: false }
);
const channelSchema = new Schema(
  {
    key: String,
    label: String,
    description: String,
    enabled: { type: Boolean, default: false },
    implemented: { type: Boolean, default: false },
  },
  { _id: false }
);
const zoneSchema = new Schema(
  {
    region: String,
    city: String,
    mode: { type: String, enum: ['free', 'paid', 'off'], default: 'paid' },
  },
  { _id: false }
);
const brandSchema = new Schema({ name: String, logo: String, link: String }, { _id: false });
const valueSchema = new Schema({ title: String, text: String }, { _id: false });
const promoSchema = new Schema(
  {
    eyebrow: String,
    title: String,
    cta: String,
    link: String,
    tone: { type: String, enum: ['blue', 'light'], default: 'blue' },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);
const perkSchema = new Schema(
  {
    icon: { type: String, default: 'truck' },
    title: String,
    text: String,
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

export const DEFAULT_SETTINGS = {
  branding: { siteName: 'EBK', tagline: 'Genuine tech, delivered', logoUrl: '' },
  content: {
    announcements: [
      { icon: 'truck', text: 'Free delivery on orders above GH₵1,500' },
      { icon: 'shield', text: '100% genuine products with warranty' },
      { icon: 'phone', text: 'Call to order: 030 000 0000' },
    ],
    announcementIntervalMs: 4000,
    hero: {
      eyebrow: 'New season, new tech',
      title: 'Premium tech.',
      highlight: 'Honest prices.',
      subtitle:
        'Shop genuine phones, laptops and electronics from the brands you trust, with warranty on every purchase and same-day delivery in Accra.',
    },
    heroCarousel: {
      heightPx: 550,
      intervalMs: 5000,
      banners: [],
    },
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
    footer: {
      about:
        'Genuine phones, laptops and electronics at honest prices. Delivered fast across Ghana, backed by real warranties and real people.',
      phone: '030 000 0000',
      email: 'hello@ebk.com',
      address: 'Accra, Ghana',
      hours: 'Mon – Sat · 8am – 8pm',
      whatsapp: '',
      whatsappChannel: '',
      facebook: '',
      instagram: '',
      tiktok: '',
      x: '',
    },
    faqs: [
      { question: 'How long does delivery take?', answer: 'Same day within Accra for orders placed before 2pm, and 1–3 working days to other regions.' },
      { question: 'Are your products genuine?', answer: 'Yes. Every product is sourced from authorised channels and comes with a warranty.' },
      { question: 'Can I pay on delivery?', answer: 'Yes, where pay on delivery is enabled you can pay with cash or MoMo when your order arrives.' },
    ],
    aboutPage: {
      welcome: 'Welcome to EBK',
      since: '2024',
      shopLabel: 'Explore products',
      shopsLabel: 'Our shops',
      storyTitle: 'What we sell',
      story: '',
      missionTitle: 'Our mission',
      mission: 'To put genuine phones, laptops and home electronics within reach of every customer in Ghana, with clear prices and a warranty they can use.',
      visionTitle: 'Our vision',
      vision: 'To be the store people in Ghana recommend when they want honest prices, real products, and a shop they can actually visit.',
      valuesTitle: 'What we stand for',
      values: [
        { title: 'Integrity', text: 'We sell what we say we sell, and we stand behind it.' },
        { title: 'Care', text: 'A person answers when you call, and delivery is explained before you pay.' },
        { title: 'Quality', text: 'Products come from authorised channels, not grey stock.' },
        { title: 'Teamwork', text: 'The shop floor, the warehouse and support work as one store.' },
      ],
      reasonsTitle: 'Why shop with us',
      reasons: [
        { title: 'Delivery you can check', text: 'Free or paid depends on your town, and you see that before you pay.' },
        { title: 'Genuine products', text: 'Phones, laptops and electronics from authorised channels, with a warranty.' },
        { title: 'Pay the way you want', text: 'Mobile money, card, or pay on delivery where that option is on.' },
        { title: 'A person on the line', text: 'Call the shop and we will help you track an order.' },
      ],
      brandsTitle: 'Brands we carry',
    },
    brands: [],
    pages: [
      { slug: 'delivery-returns', title: 'Delivery & returns', body: 'Write your delivery and returns policy here.' },
      { slug: 'warranty', title: 'Warranty policy', body: 'Write your warranty policy here.' },
      { slug: 'privacy', title: 'Privacy policy', body: 'Write your privacy policy here.' },
      { slug: 'terms', title: 'Terms & conditions', body: 'Write your terms and conditions here.' },
    ],
  },
  store: {
    deliveryFee: 30,
    freeDeliveryThreshold: 1500,
    paymentWindowMinutes: 30,
    flashDeal: {
      enabled: true,
      title: 'Flash deals',
      subtitle: 'Limited stock at these prices',
      mode: 'end_of_day', // end_of_day | fixed
      startsAt: null,
      endsAt: null,
      showCountdown: true,
    },
    catalog: {
      gridColumnsDesktop: 5,
      cardImageHeightPx: 220,
      cardTitleSizePx: 13.5,
    },
    deliveryZones: [],
    reviewsEnabled: false,
  },
  apps: {
    maintenanceMode: false,
    maintenanceMessage: "We're making some improvements. Please check back shortly.",
    androidUrl: 'https://play.google.com/store/apps/details?id=com.ebk.ebk',
    iosUrl: '',
    minAppVersion: '1.0.0',
  },
  payments: {
    methods: [
      { key: 'cash_on_delivery', label: 'Pay on delivery', description: 'Cash or MoMo when your order arrives', enabled: true },
      { key: 'mobile_money', label: 'Mobile Money', description: 'MTN, Telecel, AT — approve the prompt on your phone', enabled: true },
      { key: 'card', label: 'Debit / Credit card', description: 'Visa & Mastercard', enabled: true },
    ],
    channels: [
      { key: 'paystack', label: 'Paystack', description: 'Cards and Mobile Money via Paystack', enabled: true, implemented: true },
      { key: 'mtn_momo', label: 'MTN MoMo (direct)', description: 'MTN Collections request-to-pay for MTN Mobile Money', enabled: false, implemented: true },
      { key: 'telecel_cash', label: 'Telecel Cash (direct)', description: 'Telecel Cash API', enabled: false, implemented: false },
      { key: 'hubtel', label: 'Hubtel', description: 'Hubtel payment gateway', enabled: false, implemented: false },
    ],
  },
};

const settingsSchema = new Schema(
  {
    key: { type: String, default: 'global', unique: true },
    branding: { siteName: String, tagline: String, logoUrl: String },
    content: {
      announcements: [announcementSchema],
      announcementIntervalMs: Number,
      hero: { eyebrow: String, title: String, highlight: String, subtitle: String },
      heroCarousel: {
        heightPx: Number,
        intervalMs: Number,
        banners: [bannerSchema],
      },
      homePromos: [promoSchema],
      homePerks: [perkSchema],
      footer: {
        about: String,
        phone: String,
        email: String,
        address: String,
        hours: String,
        whatsapp: String,
        whatsappChannel: String,
        facebook: String,
        instagram: String,
        tiktok: String,
        x: String,
      },
      faqs: [faqSchema],
      pages: [pageSchema],
      brands: [brandSchema],
      aboutPage: {
        welcome: String,
        since: String,
        shopLabel: String,
        shopsLabel: String,
        storyTitle: String,
        story: String,
        missionTitle: String,
        mission: String,
        visionTitle: String,
        vision: String,
        valuesTitle: String,
        values: [valueSchema],
        reasonsTitle: String,
        reasons: [valueSchema],
        brandsTitle: String,
      },
    },
    store: {
      deliveryFee: Number,
      freeDeliveryThreshold: Number,
      paymentWindowMinutes: Number,
      flashDeal: {
        enabled: Boolean,
        title: String,
        subtitle: String,
        mode: { type: String, enum: ['end_of_day', 'fixed'], default: 'end_of_day' },
        startsAt: Date,
        endsAt: Date,
        showCountdown: Boolean,
      },
      catalog: {
        gridColumnsDesktop: Number,
        cardImageHeightPx: Number,
        cardTitleSizePx: Number,
      },
      deliveryZones: [zoneSchema],
      reviewsEnabled: { type: Boolean, default: false },
    },
    apps: {
      maintenanceMode: Boolean,
      maintenanceMessage: String,
      androidUrl: String,
      iosUrl: String,
      minAppVersion: String,
    },
    payments: { methods: [methodSchema], channels: [channelSchema] },
  },
  { timestamps: true, minimize: false }
);

export default mongoose.model('Settings', settingsSchema);

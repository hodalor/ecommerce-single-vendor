import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Headset, ShieldCheck, Truck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useCategories } from '../lib/useCategories';
import { useSettings } from '../context/SettingsContext';
import ProductCard, { ProductSkeleton } from '../components/ProductCard';
import ComboCard from '../components/ComboCard';
import CategoryIcon from '../components/CategoryIcon';
import HeroCarousel from '../components/HeroCarousel';
import { formatPrice, FALLBACK_IMG, mediaUrl } from '../lib/format';

function useCountdown(flashDeal) {
  const endMs = useMemo(() => {
    if (flashDeal?.mode === 'fixed' && flashDeal.endsAt) {
      const t = new Date(flashDeal.endsAt).getTime();
      return Number.isFinite(t) ? t : null;
    }
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return end.getTime();
  }, [flashDeal?.mode, flashDeal?.endsAt]);

  const calc = () => (endMs == null ? 0 : Math.max(0, endMs - Date.now()));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    const t = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(t);
  }, [endMs]);
  const pad = (n) => String(n).padStart(2, '0');
  return [Math.floor(left / 3.6e6), Math.floor((left % 3.6e6) / 6e4), Math.floor((left % 6e4) / 1000)].map(pad);
}

function Section({ title, subtitle, link, children, aside }) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        <div className="section-aside">
          {aside}
          {link && (
            <Link to={link} className="link-arrow">
              View all <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function BrandCarousel({ brands }) {
  const items = (brands || []).filter((b) => b?.name);
  if (!items.length) return null;
  const loop = items.length > 1 ? [...items, ...items] : items;
  return (
    <section className="brand-marquee" aria-label="Shop by brands">
      <div className="container brand-marquee-head">
        <h2>Shop by brands</h2>
      </div>
      <div className={`brand-track ${items.length < 2 ? 'is-static' : ''}`}>
        {loop.map((b, i) => (
          <Link key={`${b.name}-${i}`} to={`/shop?brand=${encodeURIComponent(b.name)}`} className="brand-logo">
            {b.logo ? <img src={b.logo} alt={b.name} /> : <span>{b.name}</span>}
            <em>{b.name}</em>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Grid({ products, loading, count = 8 }) {
  return (
    <div className="product-grid">
      {loading
        ? Array.from({ length: count }, (_, i) => <ProductSkeleton key={i} />)
        : products.map((p) => <ProductCard key={p._id} product={p} />)}
    </div>
  );
}

export default function Home() {
  const categories = useCategories();
  const { settings, logo } = useSettings();
  const heroCopy = settings.content.hero || {};
  const flashDeal = settings.store?.flashDeal || {};
  const [featured, setFeatured] = useState([]);
  const [flash, setFlash] = useState([]);
  const [bestSelling, setBestSelling] = useState([]);
  const [latest, setLatest] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [h, m, s] = useCountdown(flashDeal);

  useEffect(() => {
    Promise.all([
      api('/products', { params: { featured: true, limit: 8, sort: 'featured' } }),
      api('/products', { params: { flash: true, limit: 4, sort: 'popular' } }),
      api('/products', { params: { limit: 8, sort: 'popular' } }),
      api('/products', { params: { limit: 8, sort: 'newest' } }),
      api('/promotions').catch(() => ({ promotions: [] })),
    ])
      .then(([f, fl, best, l, promo]) => {
        setFeatured(f.products);
        setFlash(fl.products);
        setBestSelling(best.products);
        setLatest(l.products);
        setPromotions(promo.promotions || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const hero = featured[0];
  const liveCombos = promotions.flatMap((p) => (p.combos || []).map((c) => ({ ...c, promoName: p.name })));

  return (
    <div className="home">
      {settings.apps?.maintenanceMode && (
        <div className="container">
          <div className="alert">{settings.apps.maintenanceMessage || 'The store is temporarily closed.'}</div>
        </div>
      )}

      <section className="hero-bleed">
        <HeroCarousel
          carousel={settings.content.heroCarousel}
          fallback={{
            eyebrow: <> <Zap size={14} /> {heroCopy.eyebrow || 'New season, new tech'}</>,
            title: heroCopy.title || 'Premium tech.',
            highlight: heroCopy.highlight || 'Honest prices.',
            subtitle: heroCopy.subtitle,
            visual: hero ? (
              <Link to={`/p/${hero.slug}`} className="hero-product">
                <img src={mediaUrl(hero.images?.[0]) || FALLBACK_IMG} alt={hero.name} />
                <div className="hero-product-info">
                  <span>{hero.brand}</span>
                  <strong>{hero.name}</strong>
                  <em>{formatPrice(hero.price)}</em>
                </div>
              </Link>
            ) : (
              <img src={logo} alt={settings.branding.siteName} className="hero-logo" />
            ),
          }}
        />
      </section>

      <section className="container hero-side-row">
        <div className="hero-side">
          <Link to="/c/laptops-computers" className="promo promo-blue">
            <span className="eyebrow">Work & study</span>
            <h3>Laptops from top brands</h3>
            <span className="link-arrow">Explore <ArrowRight size={15} /></span>
          </Link>
          <Link to="/c/accessories" className="promo promo-light">
            <span className="eyebrow">Up to 25% off</span>
            <h3>Audio & accessories</h3>
            <span className="link-arrow">Shop deals <ArrowRight size={15} /></span>
          </Link>
        </div>
      </section>

      <section className="container perks">
        {[
          [Truck, 'Fast delivery', 'Same-day in Accra, 1–3 days nationwide'],
          [ShieldCheck, 'Genuine & warrantied', 'Sourced directly from authorised channels'],
          [BadgeCheck, 'Secure payment', 'MoMo, card or pay on delivery'],
          [Headset, 'Real support', 'Talk to a human, 7 days a week'],
        ].map(([Icon, title, text]) => (
          <div className="perk" key={title}>
            <span className="perk-icon"><Icon size={20} /></span>
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="container">
        {error && <div className="alert">Couldn't load products: {error}. Is the API running?</div>}

        <Section title="Shop by category" subtitle="Find exactly what you need">
          <div className="cat-grid">
            {categories.map((c) => (
              <Link key={c._id} to={`/c/${c.slug}`} className="cat-tile">
                <div className="cat-tile-img">
                  {c.image ? <img src={c.image} alt="" loading="lazy" /> : <CategoryIcon name={c.icon} size={30} />}
                </div>
                <strong>{c.name}</strong>
                <span>{c.productCount} items</span>
              </Link>
            ))}
          </div>
        </Section>

        {liveCombos.length > 0 && (
          <Section
            title={promotions.length === 1 ? promotions[0].name : 'Promo combos'}
            subtitle="Bundle deals — pay less than buying each item alone"
          >
            <div className="product-grid">
              {liveCombos.map((c) => <ComboCard key={c._id} combo={c} />)}
            </div>
          </Section>
        )}

        {flashDeal.enabled !== false && (loading || flash.length > 0) && (
          <section className="flash">
            <div className="flash-head">
              <div className="flash-title">
                <Zap size={22} fill="currentColor" />
                <div>
                  <h2>{flashDeal.title || 'Flash deals'}</h2>
                  <p>{flashDeal.subtitle || 'Limited stock at these prices'}</p>
                </div>
              </div>
              {flashDeal.showCountdown !== false && (
                <div className="countdown">
                  <span>Ends in</span>
                  <b>{h}</b>:<b>{m}</b>:<b>{s}</b>
                </div>
              )}
              <Link to="/shop?flash=true" className="link-arrow light">
                See all <ArrowRight size={16} />
              </Link>
            </div>
            <Grid products={flash} loading={loading} count={4} />
          </section>
        )}

        <Section title="Featured picks" subtitle="Hand-picked by the EBK team" link="/shop?featured=true">
          <Grid products={featured} loading={loading} />
        </Section>

        {(loading || bestSelling.length > 0) && (
          <Section title="Best selling" subtitle="What customers order most" link="/shop?sort=popular">
            <Grid products={bestSelling} loading={loading} />
          </Section>
        )}

        <BrandCarousel brands={settings.content.brands || []} />

        <Section title="Just arrived" subtitle="The latest additions to our store" link="/shop">
          <Grid products={latest} loading={loading} />
        </Section>

        <section className="newsletter">
          <div>
            <h2>Get deals before everyone else</h2>
            <p>Join our list for early access to flash sales and new arrivals. No spam, ever.</p>
          </div>
          <form onSubmit={(e) => e.preventDefault()}>
            <input type="email" placeholder="Your email address" required />
            <button className="btn btn-primary">Subscribe</button>
          </form>
        </section>
      </div>
    </div>
  );
}

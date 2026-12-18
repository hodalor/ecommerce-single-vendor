import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Gift, ShoppingBag } from 'lucide-react';
import { api } from '../lib/api';
import { formatPrice, FALLBACK_IMG, mediaUrl } from '../lib/format';
import { useCart } from '../context/CartContext';
import ComboCard from '../components/ComboCard';

function pad(n) {
  return String(n).padStart(2, '0');
}

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function PromoCountdown({ promo, now }) {
  const target = promo.phase === 'upcoming' ? promo.startsAt : promo.endsAt;
  if (!target) return null;
  const left = Math.max(0, new Date(target).getTime() - now);
  const parts = [
    [pad(Math.floor(left / 8.64e7)), 'Days'],
    [pad(Math.floor((left % 8.64e7) / 3.6e6)), 'Hrs'],
    [pad(Math.floor((left % 3.6e6) / 6e4)), 'Min'],
    [pad(Math.floor((left % 6e4) / 1000)), 'Sec'],
  ];
  return (
    <div className="promo-page-count">
      <span>{promo.phase === 'upcoming' ? 'Starts in' : 'Ends in'}</span>
      {parts.map(([v, label]) => (
        <div key={label} className="promo-page-tick">
          <b>{v}</b>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function DealCard({ deal }) {
  const { addPromoProduct } = useCart();
  const product = deal.product || {};
  return (
    <article className="pcard promo-deal-card">
      <Link to={`/p/${product.slug}`} className="pcard-media">
        <img src={mediaUrl(product.images?.[0]) || FALLBACK_IMG} alt={product.name} loading="lazy" />
        {deal.savings > 0 && <span className="pcard-badge">Save {formatPrice(deal.savings)}</span>}
      </Link>
      <div className="pcard-body">
        {product.brand && <span className="pcard-brand">{product.brand}</span>}
        <Link to={`/p/${product.slug}`} className="pcard-title">{product.name}</Link>
        <div className="price">
          <strong>{formatPrice(deal.promoPrice)}</strong>
          {(deal.originalPrice > deal.promoPrice) && <s>{formatPrice(deal.originalPrice)}</s>}
        </div>
        <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => addPromoProduct(deal)}>
          Add to cart
        </button>
      </div>
    </article>
  );
}

export default function Promotions() {
  const [params, setParams] = useSearchParams();
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const now = useNow();
  const selected = params.get('promo') || 'all';

  useEffect(() => {
    api('/promotions')
      .then((d) => setPromotions(d.promotions || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const active = useMemo(() => {
    if (selected === 'all') return promotions;
    return promotions.filter((p) => p.slug === selected || p._id === selected);
  }, [promotions, selected]);

  const setFilter = (value) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete('promo');
    else next.set('promo', value);
    setParams(next, { replace: true });
  };

  if (loading) return <div className="container page-loader" />;

  return (
    <div className="container promotions-page">
      <div className="promo-page-hero">
        <div>
          <p className="eyebrow"><Gift size={14} /> Promotions</p>
          <h1>Deals & combo offers</h1>
          <p className="muted">Shop live promotions, or get ready for the next one.</p>
        </div>
        <Link to="/shop" className="btn btn-primary">
          Browse store <ShoppingBag size={16} />
        </Link>
      </div>

      {error && <div className="alert">{error}</div>}

      {promotions.length > 1 && (
        <div className="promo-filters">
          <button type="button" className={selected === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
          {promotions.map((p) => (
            <button
              key={p._id}
              type="button"
              className={selected === p.slug || selected === p._id ? 'active' : ''}
              onClick={() => setFilter(p.slug)}
            >
              {p.name}
              <em>{p.phase === 'upcoming' ? 'Soon' : p.phase === 'live' ? 'Live' : p.phase}</em>
            </button>
          ))}
        </div>
      )}

      {!promotions.length && (
        <div className="empty">
          <Gift size={40} />
          <h3>No active promotions</h3>
          <p className="muted">Check back soon — or browse the full catalog.</p>
          <Link to="/shop" className="btn btn-primary">Shop products</Link>
        </div>
      )}

      {active.map((promo) => (
        <section key={promo._id} className="promo-block">
          <div className="promo-block-head">
            <div>
              <h2>{promo.name}</h2>
              {promo.description && <p className="muted">{promo.description}</p>}
            </div>
            <PromoCountdown promo={promo} now={now} />
          </div>

          {promo.phase === 'upcoming' ? (
            <div className="promo-coming-soon">
              {promo.bannerImage && <img src={mediaUrl(promo.bannerImage)} alt="" className="promo-coming-banner" />}
              <div className="promo-coming-copy">
                <h3>{promo.name} is coming soon</h3>
                <p style={{ whiteSpace: 'pre-wrap' }}>
                  {promo.comingSoonMessage
                    || promo.description
                    || 'This promotion is switched on and will open when the start time arrives. Shop now opens the promotions page so you are ready.'}
                </p>
                {promo.startsAt && (
                  <p className="muted small">
                    Starts {new Date(promo.startsAt).toLocaleString()}
                    {promo.endsAt ? ` · Ends ${new Date(promo.endsAt).toLocaleString()}` : ''}
                  </p>
                )}
                <Link to="/shop" className="btn btn-primary">Browse store</Link>
              </div>
            </div>
          ) : (
            <>
              {(promo.products || []).length > 0 && (
                <div className="promo-section">
                  <h3>Promo products</h3>
                  <div className="product-grid">
                    {promo.products.map((d) => <DealCard key={d._id} deal={d} />)}
                  </div>
                </div>
              )}
              {(promo.combos || []).length > 0 && (
                <div className="promo-section">
                  <h3>Combo deals</h3>
                  <div className="product-grid">
                    {promo.combos.map((c) => <ComboCard key={c._id} combo={c} />)}
                  </div>
                </div>
              )}
              {!promo.itemCount && (
                <div className="empty compact">
                  <p className="muted">Deals for this promotion will appear here once products or combos are added.</p>
                </div>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}

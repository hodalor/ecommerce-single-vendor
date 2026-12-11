import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronRight, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';
import ProductCard, { Rating } from '../components/ProductCard';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    setProduct(null);
    setError('');
    setActive(0);
    setQty(1);
    api(`/products/${slug}`)
      .then((d) => {
        setProduct(d.product);
        setRelated(d.related);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  if (error) {
    return (
      <div className="container empty">
        <h3>{error}</h3>
        <Link to="/shop" className="btn btn-primary">Back to shop</Link>
      </div>
    );
  }
  if (!product) return <div className="container pdp-skeleton"><div className="skeleton" /><div className="skeleton" /></div>;

  const images = product.images?.length ? product.images : [FALLBACK_IMG];
  const out = product.stock <= 0;

  return (
    <div className="container pdp">
      <nav className="crumbs">
        <Link to="/">Home</Link>
        <ChevronRight size={14} />
        {product.category && (
          <>
            <Link to={`/c/${product.category.slug}`}>{product.category.name}</Link>
            <ChevronRight size={14} />
          </>
        )}
        <span>{product.name}</span>
      </nav>

      <div className="pdp-grid">
        <div className="gallery">
          <div className="gallery-main">
            <img src={images[active]} alt={product.name} onError={(e) => (e.currentTarget.src = FALLBACK_IMG)} />
            {product.discountPercent > 0 && <span className="tag tag-deal">-{product.discountPercent}%</span>}
          </div>
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((src, i) => (
                <button key={src} className={i === active ? 'active' : ''} onClick={() => setActive(i)}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          <div className="pdp-brand">
            <span>{product.brand}</span>
            {product.condition !== 'new' && <span className="tag">{product.condition}</span>}
            {product.isFlashDeal && <span className="tag tag-deal"><Zap size={12} /> Flash deal</span>}
          </div>
          <h1>{product.name}</h1>
          {product.rating > 0 && (
            <div className="pdp-rating">
              <Rating value={product.rating} count={product.reviewCount} />
              <span className="muted">· {product.soldCount} sold</span>
            </div>
          )}

          <div className="pdp-price">
            <strong>{formatPrice(product.price)}</strong>
            {product.compareAtPrice > product.price && (
              <>
                <s>{formatPrice(product.compareAtPrice)}</s>
                <span className="save">Save {formatPrice(product.compareAtPrice - product.price)}</span>
              </>
            )}
          </div>

          {product.highlights?.length > 0 && (
            <ul className="highlights">
              {product.highlights.map((h) => (
                <li key={h}><Check size={16} /> {h}</li>
              ))}
            </ul>
          )}

          <div className={`stock ${out ? 'out' : product.stock <= product.lowStockThreshold ? 'low' : ''}`}>
            <span className="dot" />
            {out ? 'Out of stock' : product.stock <= product.lowStockThreshold ? `Hurry, only ${product.stock} left` : 'In stock, ready to ship'}
          </div>

          <div className="buy-row">
            <div className="qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease"><Minus size={16} /></button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(product.stock, q + 1))} disabled={qty >= product.stock} aria-label="Increase"><Plus size={16} /></button>
            </div>
            <button className="btn btn-dark btn-lg grow" disabled={out} onClick={() => add(product, qty)}>
              <ShoppingBag size={18} /> Add to cart
            </button>
            <button
              className="btn btn-primary btn-lg grow"
              disabled={out}
              onClick={() => {
                add(product, qty);
                navigate('/cart');
              }}
            >
              Buy now
            </button>
          </div>

          <div className="assurance">
            <div><Truck size={18} /><span><strong>Delivery</strong> depends on your city</span></div>
            <div><ShieldCheck size={18} /><span><strong>{product.warranty || 'Warranty included'}</strong></span></div>
            <div>
              <RotateCcw size={18} />
              <span>
                {product.returns?.enabled
                  ? <><strong>Returns within {product.returns.days} days</strong></>
                  : <><strong>No returns</strong> on this item</>}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="pdp-tabs">
        <div className="tabs">
          {['overview', 'specs'].map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t === 'overview' ? 'Overview' : 'Specifications'}
            </button>
          ))}
        </div>
        {tab === 'overview' ? (
          <p className="pdp-desc">{product.description || 'No description yet.'}</p>
        ) : product.specs?.length ? (
          <table className="specs">
            <tbody>
              {product.specs.map((s) => (
                <tr key={s.key}><th>{s.key}</th><td>{s.value}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">Specifications coming soon.</p>
        )}
      </div>

      {related.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>You may also like</h2></div>
          <div className="product-grid">
            {related.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}

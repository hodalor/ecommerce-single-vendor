import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import CartIcon from './CartIcon';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice, FALLBACK_IMG, mediaUrl } from '../lib/format';

export function Rating({ value = 0, count }) {
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" strokeWidth={0} />
      {value.toFixed(1)}
      {count !== undefined && <span className="muted">({count})</span>}
    </span>
  );
}

export default function ProductCard({ product }) {
  const { add } = useCart();
  const { user, toggleWish } = useAuth();
  const navigate = useNavigate();
  const out = product.stock <= 0;
  const wished = user?.wishlist?.some((id) => String(id) === String(product._id));
  const low = !out && product.stock <= (product.lowStockThreshold ?? 5);

  return (
    <article className="pcard">
      <button
        type="button"
        className={`wish-btn ${wished ? 'on' : ''}`}
        aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
        onClick={async () => {
          if (!user) {
            navigate('/login', { state: { from: `/p/${product.slug}` } });
            return;
          }
          await toggleWish(product._id);
        }}
      >
        <Heart size={16} fill={wished ? 'currentColor' : 'none'} />
      </button>
      <Link to={`/p/${product.slug}`} className="pcard-media">
        <img
          src={mediaUrl(product.images?.[0]) || FALLBACK_IMG}
          alt={product.name}
          loading="lazy"
          onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
        />
        <div className="pcard-tags">
          {product.discountPercent > 0 && <span className="tag tag-deal">-{product.discountPercent}%</span>}
          {product.condition && product.condition !== 'new' && <span className="tag">{product.condition}</span>}
        </div>
      </Link>
      <div className="pcard-body">
        <div className="pcard-meta">
          <span className="pcard-brand">{product.brand}</span>
          {product.rating > 0 && product.reviewCount > 0 && <Rating value={product.rating} />}
        </div>
        <Link to={`/p/${product.slug}`} className="pcard-title">{product.name}</Link>
        <div className="pcard-foot">
          <div className="price">
            <strong>{formatPrice(product.price)}</strong>
            {product.compareAtPrice > product.price && <s>{formatPrice(product.compareAtPrice)}</s>}
          </div>
          <button
            className="pcard-add"
            disabled={out}
            onClick={() => add(product)}
            aria-label={`Add ${product.name} to cart`}
          >
            <CartIcon size={17} />
          </button>
        </div>
        {out ? (
          <span className="stock-note out">Out of stock</span>
        ) : low ? (
          <span className="stock-note low">Only {product.stock} left</span>
        ) : null}
      </div>
    </article>
  );
}

export function ProductSkeleton() {
  return (
    <div className="pcard skeleton-card">
      <div className="pcard-media skeleton" />
      <div className="pcard-body">
        <div className="skeleton line w40" />
        <div className="skeleton line" />
        <div className="skeleton line w60" />
      </div>
    </div>
  );
}

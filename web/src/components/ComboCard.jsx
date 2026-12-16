import { Layers } from 'lucide-react';
import CartIcon from './CartIcon';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';

export default function ComboCard({ combo }) {
  const { addCombo } = useCart();
  const savings = combo.savings > 0;

  return (
    <article className="pcard combo-card">
      <div className="pcard-media">
        <img
          src={combo.image || FALLBACK_IMG}
          alt={combo.name}
          loading="lazy"
          onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
        />
        <div className="pcard-tags">
          <span className="tag tag-combo"><Layers size={11} /> Combo</span>
          {savings && <span className="tag tag-deal">Save {formatPrice(combo.savings)}</span>}
        </div>
      </div>
      <div className="pcard-body">
        <div className="pcard-meta">
          <span className="pcard-brand">Bundle deal</span>
          {combo.maxQuantity <= 5 && <span className="stock-note low">Only {combo.maxQuantity} left</span>}
        </div>
        <h3 className="pcard-title">{combo.name}</h3>
        <ul className="combo-includes">
          {combo.items?.slice(0, 3).map((i, idx) => (
            <li key={idx}>{i.quantity > 1 ? `${i.quantity}× ` : ''}{i.product?.name}</li>
          ))}
          {(combo.items?.length || 0) > 3 && <li>+{combo.items.length - 3} more</li>}
        </ul>
        <div className="pcard-foot">
          <div className="price">
            <strong>{formatPrice(combo.price)}</strong>
            {savings && <s>{formatPrice(combo.regularPrice)}</s>}
          </div>
          <button
            className="pcard-add"
            onClick={() => addCombo(combo)}
            aria-label={`Add ${combo.name} to cart`}
          >
            <CartIcon size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

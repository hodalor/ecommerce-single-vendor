import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ArrowRight, Lock } from 'lucide-react';
import CartIcon from '../components/CartIcon';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';

export default function Cart() {
  const { items, subtotal, setQuantity, remove, count } = useCart();
  const navigate = useNavigate();

  if (!items.length) {
    return (
      <div className="container empty">
        <CartIcon size={48} />
        <h3>Your cart is empty</h3>
        <p className="muted">Looks like you haven't added anything yet.</p>
        <Link to="/shop" className="btn btn-primary">Start shopping</Link>
      </div>
    );
  }

  return (
    <div className="container cart">
      <h1>Shopping cart <span className="muted">({count})</span></h1>
      <div className="cart-layout">
        <div className="cart-items card">
          {items.map((i) => (
            <div className="cart-item" key={i._id}>
              {i.type === 'combo' || !i.slug ? (
                <div className="cart-thumb"><img src={i.image || FALLBACK_IMG} alt={i.name} /></div>
              ) : (
                <Link to={`/p/${i.slug}`} className="cart-thumb">
                  <img src={i.image || FALLBACK_IMG} alt={i.name} />
                </Link>
              )}
              <div className="cart-item-info">
                <span className="muted small">{i.brand}</span>
                {i.type === 'combo' || !i.slug ? (
                  <span className="cart-item-name">{i.name}</span>
                ) : (
                  <Link to={`/p/${i.slug}`} className="cart-item-name">{i.name}</Link>
                )}
                {i.components?.length > 0 && (
                  <span className="muted small">
                    Includes: {i.components.map((c) => `${c.quantity > 1 ? `${c.quantity}× ` : ''}${c.name}`).join(', ')}
                  </span>
                )}
                <div className="price">
                  <strong>{formatPrice(i.price)}</strong>
                  {i.compareAtPrice > i.price && <s>{formatPrice(i.compareAtPrice)}</s>}
                </div>
              </div>
              <div className="cart-item-actions">
                <div className="qty qty-sm">
                  <button onClick={() => setQuantity(i._id, i.quantity - 1)} disabled={i.quantity <= 1} aria-label="Decrease"><Minus size={14} /></button>
                  <span>{i.quantity}</span>
                  <button onClick={() => setQuantity(i._id, i.quantity + 1)} disabled={i.quantity >= i.stock} aria-label="Increase"><Plus size={14} /></button>
                </div>
                <button className="link-btn danger" onClick={() => remove(i._id)}>
                  <Trash2 size={15} /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="summary card">
          <h3>Order summary</h3>
          <div className="row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
          <div className="row"><span>Delivery</span><span>At checkout</span></div>
          <div className="row total"><span>Total</span><span>{formatPrice(subtotal)}</span></div>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/checkout')}>
            Checkout <ArrowRight size={18} />
          </button>
          <p className="secure"><Lock size={13} /> Secure checkout</p>
        </aside>
      </div>
    </div>
  );
}

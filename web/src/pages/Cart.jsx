import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, Truck, ArrowRight, Lock } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';

export const FREE_DELIVERY = 1500;
export const DELIVERY_FEE = 30;

export default function Cart() {
  const { items, subtotal, setQuantity, remove, count } = useCart();
  const navigate = useNavigate();
  const delivery = subtotal >= FREE_DELIVERY || subtotal === 0 ? 0 : DELIVERY_FEE;
  const progress = Math.min(100, (subtotal / FREE_DELIVERY) * 100);

  if (!items.length) {
    return (
      <div className="container empty">
        <ShoppingBag size={48} strokeWidth={1.3} />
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
              <Link to={`/p/${i.slug}`} className="cart-thumb">
                <img src={i.image || FALLBACK_IMG} alt={i.name} />
              </Link>
              <div className="cart-item-info">
                <span className="muted small">{i.brand}</span>
                <Link to={`/p/${i.slug}`} className="cart-item-name">{i.name}</Link>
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
          <div className="ship-progress">
            <Truck size={16} />
            <span>
              {delivery === 0
                ? 'You qualify for free delivery'
                : <>Add <strong>{formatPrice(FREE_DELIVERY - subtotal)}</strong> more for free delivery</>}
            </span>
            <div className="bar"><i style={{ width: `${progress}%` }} /></div>
          </div>
          <div className="row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
          <div className="row"><span>Delivery</span><span>{delivery ? formatPrice(delivery) : 'Free'}</span></div>
          <div className="row total"><span>Total</span><span>{formatPrice(subtotal + delivery)}</span></div>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/checkout')}>
            Checkout <ArrowRight size={18} />
          </button>
          <p className="secure"><Lock size={13} /> Secure checkout</p>
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, Lock, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, GHANA_REGIONS, FALLBACK_IMG } from '../lib/format';

const METHODS = [
  { id: 'cash_on_delivery', label: 'Pay on delivery', hint: 'Cash or MoMo when your order arrives', icon: Banknote },
  { id: 'mobile_money', label: 'Mobile Money', hint: 'MTN, Telecel, AT — we will send a prompt', icon: Smartphone },
  { id: 'card', label: 'Debit / Credit card', hint: 'Visa & Mastercard', icon: CreditCard },
];

export default function Checkout() {
  const { user, updateProfile } = useAuth();
  const { items, subtotal, clear } = useCart();
  const navigate = useNavigate();
  const saved = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0];
  const [form, setForm] = useState({
    fullName: saved?.fullName || user.name || '',
    phone: saved?.phone || user.phone || '',
    region: saved?.region || 'Greater Accra',
    city: saved?.city || '',
    street: saved?.street || '',
    landmark: saved?.landmark || '',
  });
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!items.length) return;
    api('/orders/quote', { method: 'POST', body: { items: items.map((i) => ({ product: i._id, quantity: i.quantity })) } })
      .then(setQuote)
      .catch(() => {});
  }, [items]);

  if (!items.length && !submitting) return <Navigate to="/cart" replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const delivery = quote?.deliveryFee ?? 0;
  const total = (quote?.subtotal ?? subtotal) + delivery;

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { order } = await api('/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ product: i._id, quantity: i.quantity })),
          shippingAddress: form,
          paymentMethod,
          notes,
          channel: 'web',
        },
      });
      if (!user.addresses?.length) {
        updateProfile({ addresses: [{ ...form, isDefault: true }] }).catch(() => {});
      }
      clear();
      navigate(`/orders/${order._id}?placed=1`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="container checkout">
      <h1>Checkout</h1>
      <form className="checkout-layout" onSubmit={placeOrder}>
        <div className="checkout-main">
          <section className="card">
            <h3><span className="step">1</span> Delivery details</h3>
            <div className="form-grid">
              <label className="field">
                <span>Full name</span>
                <input required value={form.fullName} onChange={set('fullName')} />
              </label>
              <label className="field">
                <span>Phone number</span>
                <input required type="tel" placeholder="024 000 0000" value={form.phone} onChange={set('phone')} />
              </label>
              <label className="field">
                <span>Region</span>
                <select required value={form.region} onChange={set('region')}>
                  {GHANA_REGIONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
              <label className="field">
                <span>City / Town</span>
                <input required placeholder="e.g. East Legon" value={form.city} onChange={set('city')} />
              </label>
              <label className="field span-2">
                <span>Street address / GhanaPost GPS</span>
                <input required placeholder="House number, street or GA-123-4567" value={form.street} onChange={set('street')} />
              </label>
              <label className="field span-2">
                <span>Landmark <em>(optional)</em></span>
                <input placeholder="Near…" value={form.landmark} onChange={set('landmark')} />
              </label>
            </div>
          </section>

          <section className="card">
            <h3><span className="step">2</span> Payment method</h3>
            <div className="pay-options">
              {METHODS.map(({ id, label, hint, icon: Icon }) => (
                <label key={id} className={`pay-option ${paymentMethod === id ? 'active' : ''}`}>
                  <input type="radio" name="pay" checked={paymentMethod === id} onChange={() => setPaymentMethod(id)} />
                  <span className="pay-icon"><Icon size={20} /></span>
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                </label>
              ))}
            </div>
            <label className="field">
              <span>Order notes <em>(optional)</em></span>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything we should know about your delivery?" />
            </label>
          </section>
        </div>

        <aside className="summary card">
          <h3>Your order</h3>
          <div className="summary-items">
            {items.map((i) => (
              <div key={i._id} className="summary-item">
                <span className="thumb">
                  <img src={i.image || FALLBACK_IMG} alt="" />
                  <b>{i.quantity}</b>
                </span>
                <span className="name">{i.name}</span>
                <span>{formatPrice(i.price * i.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="row"><span>Subtotal</span><span>{formatPrice(quote?.subtotal ?? subtotal)}</span></div>
          <div className="row"><span>Delivery</span><span>{delivery ? formatPrice(delivery) : 'Free'}</span></div>
          <div className="row total"><span>Total</span><span>{formatPrice(total)}</span></div>
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={submitting}>
            {submitting ? 'Placing order…' : `Place order · ${formatPrice(total)}`}
          </button>
          <p className="secure"><Lock size={13} /> Your details are safe with us</p>
          <Link to="/cart" className="link-btn center">Back to cart</Link>
        </aside>
      </form>
    </div>
  );
}

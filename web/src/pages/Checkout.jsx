import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Banknote, CreditCard, Lock, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart, toOrderLine } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';
import LocationFields from '../components/LocationFields';

const ICONS = {
  cash_on_delivery: Banknote,
  mobile_money: Smartphone,
  card: CreditCard,
};

export default function Checkout() {
  const { user, updateProfile } = useAuth();
  const { items, subtotal, clear } = useCart();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const methods = settings.payments.methods?.length
    ? settings.payments.methods
    : [{ key: 'cash_on_delivery', label: 'Pay on delivery', description: '' }];
  const zones = settings.store.deliveryZones || [];
  const locations = settings.store.locations || [];

  const saved = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0];
  const [form, setForm] = useState({
    fullName: saved?.fullName || user.name || '',
    phone: saved?.phone || user.phone || '',
    region: saved?.region || user.region || '',
    city: saved?.city || user.city || '',
    street: saved?.street || '',
    landmark: saved?.landmark || '',
  });
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [recipient, setRecipient] = useState({ fullName: '', phone: '', region: '', city: '', street: '', landmark: '' });
  const [paymentMethod, setPaymentMethod] = useState(methods[0]?.key || 'cash_on_delivery');
  const [momoPhone, setMomoPhone] = useState(saved?.phone || user.phone || '');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedNote, setSavedNote] = useState('');

  useEffect(() => {
    if (!methods.find((m) => m.key === paymentMethod) && methods[0]) {
      setPaymentMethod(methods[0].key);
    }
  }, [methods, paymentMethod]);

  useEffect(() => {
    if (!items.length) return;
    const place = forSomeoneElse ? recipient : form;
    api('/orders/quote', { method: 'POST', body: { items: items.map(toOrderLine), city: place.city, region: place.region } })
      .then(setQuote)
      .catch(() => {});
  }, [items, form.city, form.region, forSomeoneElse, recipient.city, recipient.region]);

  if (!items.length && !submitting) return <Navigate to="/cart" replace />;
  if (settings.apps?.maintenanceMode) {
    return (
      <div className="container empty">
        <h3>Checkout is temporarily closed</h3>
        <p className="muted">{settings.apps.maintenanceMessage}</p>
        <Link to="/" className="btn btn-primary">Back home</Link>
      </div>
    );
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setRecipientField = (k) => (e) => setRecipient({ ...recipient, [k]: e.target.value });
  const shipping = forSomeoneElse ? recipient : form;
  const blocked = quote?.deliveryAvailable === false;
  const delivery = blocked ? 0 : (quote?.deliveryFee ?? 0);
  const addressLine = [shipping.street, shipping.city, shipping.region, shipping.landmark].map((part) => String(part || '').trim()).filter(Boolean).join(', ');
  const total = (quote?.subtotal ?? subtotal) + delivery;
  const online = paymentMethod === 'mobile_money' || paymentMethod === 'card';
  const mtnMomo = paymentMethod === 'mobile_money' && settings.payments.momoChannel === 'mtn_momo';

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { order, payment } = await api('/orders', {
        method: 'POST',
        body: {
          items: items.map(toOrderLine),
          shippingAddress: shipping,
          paymentMethod,
          notes,
          channel: 'web',
          ...(mtnMomo ? { momoPhone } : {}),
        },
      });
      if (!forSomeoneElse) {
        updateProfile({
          region: form.region,
          city: form.city,
          addresses: [{ ...form, isDefault: true, label: 'Home' }],
        }).catch(() => {});
      }
      clear();
      if (payment?.authorizationUrl) {
        window.location.assign(payment.authorizationUrl);
        return;
      }
      if (payment?.reference) {
        const momo = payment.channel === 'mtn_momo' || payment.awaitingApproval ? '&momo=1' : '';
        navigate(`/payment/callback?reference=${encodeURIComponent(payment.reference)}${momo}`, { replace: true });
        return;
      }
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
              {!forSomeoneElse && (
                <>
                  <LocationFields
                    locations={locations}
                    zones={zones}
                    region={form.region}
                    city={form.city}
                    onChange={(patch) => setForm({ ...form, ...patch })}
                  />
                  <label className="field span-2">
                    <span>Street address / GhanaPost GPS</span>
                    <input required placeholder="House number, street or GA-123-4567" value={form.street} onChange={set('street')} />
                  </label>
                  <label className="field span-2">
                    <span>Landmark <em>(optional)</em></span>
                    <input placeholder="Near…" value={form.landmark} onChange={set('landmark')} />
                  </label>
                </>
              )}
              <label className="check span-2">
                <input type="checkbox" checked={forSomeoneElse} onChange={(e) => setForSomeoneElse(e.target.checked)} />
                Checkout for another person
              </label>
              {forSomeoneElse && (
                <>
                  <label className="field">
                    <span>Recipient name</span>
                    <input required value={recipient.fullName} onChange={setRecipientField('fullName')} />
                  </label>
                  <label className="field">
                    <span>Recipient phone</span>
                    <input required type="tel" placeholder="024 000 0000" value={recipient.phone} onChange={setRecipientField('phone')} />
                  </label>
                  <LocationFields
                    locations={locations}
                    zones={zones}
                    region={recipient.region}
                    city={recipient.city}
                    onChange={(patch) => setRecipient({ ...recipient, ...patch })}
                  />
                  <label className="field span-2">
                    <span>Address</span>
                    <input required placeholder="House number, street or GhanaPost GPS" value={recipient.street} onChange={setRecipientField('street')} />
                  </label>
                  <label className="field span-2">
                    <span>Landmark <em>(optional)</em></span>
                    <input placeholder="Near…" value={recipient.landmark} onChange={setRecipientField('landmark')} />
                  </label>
                </>
              )}
              {addressLine && <p className="muted small span-2">Delivery address: {addressLine}</p>}
              {!forSomeoneElse && (
                <div className="span-2">
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={async () => {
                      setSavedNote('');
                      try {
                        await updateProfile({
                          region: form.region,
                          city: form.city,
                          phone: form.phone || user.phone,
                          addresses: [{ ...form, isDefault: true, label: 'Home' }],
                        });
                        setSavedNote('Delivery address saved.');
                      } catch (err) {
                        setSavedNote(err.message);
                      }
                    }}
                  >
                    Save address
                  </button>
                  {savedNote && <p className="muted small">{savedNote}</p>}
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <h3><span className="step">2</span> Payment method</h3>
            <div className="pay-options">
              {methods.map(({ key, label, description }) => {
                const Icon = ICONS[key] || Banknote;
                return (
                  <label key={key} className={`pay-option ${paymentMethod === key ? 'active' : ''}`}>
                    <input type="radio" name="pay" checked={paymentMethod === key} onChange={() => setPaymentMethod(key)} />
                    <span className="pay-icon"><Icon size={20} /></span>
                    <span>
                      <strong>{label}</strong>
                      <small>{description}</small>
                    </span>
                  </label>
                );
              })}
            </div>
            {mtnMomo && (
              <label className="field">
                <span>MTN Mobile Money number</span>
                <input required type="tel" placeholder="024 000 0000" value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} />
                <small className="muted">MTN will send a prompt to this number. Approve it with your MoMo PIN.</small>
              </label>
            )}
            {online && (
              <p className="muted small" style={{ marginBottom: 16 }}>
                {mtnMomo
                  ? 'Approve the MTN MoMo prompt on your phone. The order is confirmed after MTN reports a successful payment. Stock is held while you pay.'
                  : paymentMethod === 'card'
                    ? "You'll complete card payment securely with Paystack before the order is confirmed. Stock is held while you pay."
                    : "You'll complete payment securely with Paystack before the order is confirmed. Stock is held while you pay."}
              </p>
            )}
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
          <div className="row">
            <span>Delivery</span>
            <span>{blocked ? 'Unavailable' : delivery ? formatPrice(delivery) : 'Free'}</span>
          </div>
          <div className="row total"><span>Total</span><span>{formatPrice(total)}</span></div>
          {blocked && <div className="alert">{quote.deliveryReason}</div>}
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={submitting || !methods.length || blocked || !shipping.city || !shipping.region}>
            {submitting
              ? mtnMomo ? 'Sending MTN prompt…' : online ? 'Redirecting to Paystack…' : 'Placing order…'
              : online
                ? `Pay ${formatPrice(total)}`
                : `Place order · ${formatPrice(total)}`}
          </button>
          <p className="secure"><Lock size={13} /> Your details are safe with us</p>
          <Link to="/cart" className="link-btn center">Back to cart</Link>
        </aside>
      </form>
    </div>
  );
}

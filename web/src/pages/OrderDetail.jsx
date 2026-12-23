import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatPrice, ORDER_STATUS_LABELS, PAYMENT_LABELS, FALLBACK_IMG } from '../lib/format';

const FLOW = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api(`/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  }, [id]);

  const cancel = async () => {
    if (!confirm('Cancel this order?')) return;
    setCancelling(true);
    try {
      const d = await api(`/orders/${id}/cancel`, { method: 'POST', body: {} });
      setOrder({ ...order, ...d.order });
    } catch (e) {
      alert(e.message);
    } finally {
      setCancelling(false);
    }
  };

  const payNow = async () => {
    setPaying(true);
    try {
      const d = await api(`/orders/${id}/pay`, { method: 'POST', body: {} });
      if (d.payment?.authorizationUrl) window.location.assign(d.payment.authorizationUrl);
      else if (d.payment?.reference) {
        const momo = d.payment.channel === 'mtn_momo' || d.payment.awaitingApproval ? '&momo=1' : '';
        window.location.assign(`/payment/callback?reference=${encodeURIComponent(d.payment.reference)}${momo}`);
      } else setOrder(d.order);
    } catch (e) {
      alert(e.message);
      setPaying(false);
    }
  };

  if (error) return <div className="container empty"><h3>{error}</h3><Link to="/account" className="btn btn-primary">My orders</Link></div>;
  if (!order) return <div className="container"><div className="skeleton block" /></div>;

  const step = FLOW.indexOf(order.status);
  const a = order.shippingAddress;
  const awaiting = order.status === 'awaiting_payment';

  return (
    <div className="container order-detail">
      {params.get('placed') && !awaiting && (
        <div className="success-banner">
          <CheckCircle2 size={28} />
          <div>
            <h2>Thank you! Your order has been placed.</h2>
            <p>We'll call you on {a.phone} to confirm delivery. Order number <strong>{order.orderNumber}</strong>.</p>
          </div>
        </div>
      )}
      {awaiting && (
        <div className="alert" style={{ background: '#fff6e5', color: '#b4610a', borderColor: '#ffe0a8' }}>
          This order is waiting for payment. Complete payment to confirm it — stock is held for a limited time.
        </div>
      )}

      <Link to="/account" className="link-btn"><ChevronLeft size={16} /> All orders</Link>
      <div className="order-head">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p className="muted">Placed {formatDate(order.createdAt)}</p>
        </div>
        <span className={`status status-${order.status}`}>{ORDER_STATUS_LABELS[order.status] || order.status}</span>
      </div>

      {!['cancelled', 'awaiting_payment'].includes(order.status) && (
        <div className="tracker card">
          {FLOW.map((s, i) => (
            <div key={s} className={`tracker-step ${i <= step ? 'done' : ''} ${i === step ? 'current' : ''}`}>
              <span className="tracker-dot">{i < step ? '✓' : i + 1}</span>
              <span>{ORDER_STATUS_LABELS[s]}</span>
            </div>
          ))}
        </div>
      )}

      <div className="order-grid">
        <section className="card">
          <h3>Items</h3>
          {order.items.map((i, idx) => (
            <div key={i.combo || i.product || idx} className="summary-item">
              <span className="thumb"><img src={i.image || FALLBACK_IMG} alt="" /><b>{i.quantity}</b></span>
              <span className="name">
                {i.name}
                {i.kind === 'combo' && i.components?.length > 0 && (
                  <small className="muted" style={{ display: 'block', fontWeight: 500 }}>
                    {i.components.map((c) => `${c.quantity > 1 ? `${c.quantity}× ` : ''}${c.name}`).join(', ')}
                  </small>
                )}
              </span>
              <span>{formatPrice(i.price * i.quantity)}</span>
            </div>
          ))}
          <div className="row"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
          <div className="row"><span>Delivery</span><span>{order.deliveryFee ? formatPrice(order.deliveryFee) : 'Free'}</span></div>
          <div className="row total"><span>Total</span><span>{formatPrice(order.total)}</span></div>
        </section>

        <aside className="stack">
          <section className="card">
            <h3><MapPin size={17} /> Delivery address</h3>
            <p>
              <strong>{a.fullName}</strong><br />
              {a.street}<br />
              {a.city}, {a.region}<br />
              {a.landmark && <>{a.landmark}<br /></>}
              {a.phone}
            </p>
          </section>
          <section className="card">
            <h3>Payment</h3>
            <p>{PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}</p>
            <span className={`status ${order.paymentStatus === 'paid' ? 'status-delivered' : 'status-pending'}`}>
              {order.paymentStatus}
            </span>
          </section>
          {awaiting && (
            <button className="btn btn-primary btn-block" onClick={payNow} disabled={paying}>
              {paying ? 'Starting payment…' : `Pay ${formatPrice(order.total)}`}
            </button>
          )}
          {['awaiting_payment', 'pending', 'confirmed'].includes(order.status) && (
            <button className="btn btn-outline btn-block danger" onClick={cancel} disabled={cancelling}>
              {cancelling ? 'Cancelling…' : 'Cancel order'}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, User, Printer } from 'lucide-react';
import { api, formatDate, formatPrice, ORDER_STATUSES, PAYMENT_LABELS, FALLBACK_IMG } from '../lib/api';
import { PageHeader, Status } from '../components/ui';

const NEXT = { pending: 'confirmed', confirmed: 'processing', processing: 'shipped', shipped: 'delivered' };

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  }, [id]);

  const update = async (body) => {
    setSaving(true);
    setError('');
    try {
      const d = await api(`/admin/orders/${id}`, { method: 'PATCH', body: { ...body, note: note || undefined } });
      setOrder(d.order);
      setNote('');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (error && !order) return <div className="alert">{error}</div>;
  if (!order) return <div className="skeleton tall" />;

  const a = order.shippingAddress;
  const cogs = order.items.reduce((s, i) => s + (i.costPrice || 0) * i.quantity, 0);
  const next = NEXT[order.status];
  const closed = ['delivered', 'cancelled'].includes(order.status);

  return (
    <>
      <Link to="/orders" className="back"><ArrowLeft size={16} /> Orders</Link>
      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed ${formatDate(order.createdAt, true)} via ${order.channel}`}
        actions={
          <>
            <Status value={order.status} />
            <button className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print</button>
          </>
        }
      />
      {error && <div className="alert">{error}</div>}
      {order.status === 'cancelled' && order.paymentStatus === 'paid' && (
        <div className="alert">This order was paid but is cancelled. Refund the customer, then mark it as refunded.</div>
      )}

      <div className="form-layout">
        <div className="stack">
          <section className="panel">
            <h3>Items</h3>
            {order.items.map((i, k) => (
              <div key={k} className="line-item">
                <img src={i.image || FALLBACK_IMG} alt="" />
                <div>
                  <strong>{i.kind === 'combo' && <span className="pill pill-blue">Combo</span>} {i.name}</strong>
                  <span>{formatPrice(i.price)} × {i.quantity}</span>
                  {i.kind === 'combo' && (
                    <ul className="components">
                      {i.components.map((c, n) => <li key={n}>{c.quantity * i.quantity}× {c.name}</li>)}
                    </ul>
                  )}
                </div>
                <b>{formatPrice(i.price * i.quantity)}</b>
              </div>
            ))}
            <div className="totals">
              <div><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
              <div><span>Delivery</span><span>{formatPrice(order.deliveryFee)}</span></div>
              <div className="grand"><span>Total</span><span>{formatPrice(order.total)}</span></div>
              <div className="muted"><span>Cost of goods</span><span>{formatPrice(cogs)}</span></div>
              <div className="green"><span>Gross profit</span><span>{formatPrice(order.subtotal - cogs)}</span></div>
            </div>
          </section>

          <section className="panel">
            <h3>Timeline</h3>
            <ol className="timeline">
              {[...order.statusHistory].reverse().map((e, i) => (
                <li key={i}>
                  <span className={`dot fill-${e.status}`} />
                  <div>
                    <strong className="cap">{e.status}</strong>
                    {e.note && <p>{e.note}</p>}
                    <span>{formatDate(e.at, true)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <h3>Fulfilment</h3>
            {closed ? (
              <p className="muted small">This order is {order.status}. No further status changes.</p>
            ) : order.status === 'awaiting_payment' ? (
              <>
                <p className="muted small">
                  The customer hasn't completed the online payment yet, so this order can't be fulfilled. Stock is held
                  {order.payment?.expiresAt ? ` until ${formatDate(order.payment.expiresAt, true)}` : ''}, then the order is cancelled automatically.
                </p>
                <button className="btn btn-outline btn-block danger" disabled={saving} onClick={() => confirm('Cancel this order and release its stock?') && update({ status: 'cancelled' })}>Cancel order</button>
              </>
            ) : (
              <>
                <label className="field"><span>Note <em>(optional)</em></span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Rider: Kofi, 024…" /></label>
                {next && (
                  <button className="btn btn-primary btn-block" disabled={saving} onClick={() => update({ status: next })}>
                    Mark as {next}
                  </button>
                )}
                <label className="field">
                  <span>Or set status</span>
                  <select value={order.status} disabled={saving} onChange={(e) => update({ status: e.target.value })}>
                    {ORDER_STATUSES.filter((s) => s !== 'awaiting_payment').map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </>
            )}
          </section>

          <section className="panel">
            <h3>Payment</h3>
            <div className="kv"><span>Method</span><strong>{PAYMENT_LABELS[order.paymentMethod]}</strong></div>
            <div className="kv"><span>Status</span><Status value={order.paymentStatus} /></div>
            {order.paidAt && <div className="kv"><span>Paid on</span><span>{formatDate(order.paidAt, true)}</span></div>}
            {order.payment?.channel && <div className="kv"><span>Processed by</span><span className="cap">{order.payment.channel}{order.payment.gatewayChannel ? ` · ${order.payment.gatewayChannel.replace(/_/g, ' ')}` : ''}</span></div>}
            {order.payment?.reference && <div className="kv"><span>Reference</span><code className="small">{order.payment.reference}</code></div>}
            {order.payment?.amountPaid > 0 && <div className="kv"><span>Amount received</span><span>{formatPrice(order.payment.amountPaid)}</span></div>}
            {order.paymentStatus === 'unpaid' && order.status !== 'cancelled' && order.status !== 'awaiting_payment' && (
              <button className="btn btn-outline btn-block" disabled={saving} onClick={() => update({ paymentStatus: 'paid' })}>Mark as paid</button>
            )}
            {order.paymentStatus === 'paid' && (
              <button className="btn btn-outline btn-block danger" disabled={saving} onClick={() => confirm('Mark this order as refunded?') && update({ paymentStatus: 'refunded' })}>Mark as refunded</button>
            )}
          </section>

          <section className="panel">
            <h3>Customer</h3>
            <div className="contact"><User size={16} /><span>{order.customer?.name} <em>{order.customer?.email}</em></span></div>
            <div className="contact"><Phone size={16} /><a href={`tel:${a.phone}`}>{a.phone}</a></div>
            <div className="contact"><MapPin size={16} /><span>{a.fullName}<br />{a.street}<br />{a.city}, {a.region}{a.landmark && <><br />{a.landmark}</>}</span></div>
            {order.notes && <p className="note">“{order.notes}”</p>}
          </section>
        </div>
      </div>
    </>
  );
}

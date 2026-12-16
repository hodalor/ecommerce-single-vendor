import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, LogOut, Package, Ticket } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatPrice, ORDER_STATUS_LABELS, FALLBACK_IMG } from '../lib/format';
import { useSettings } from '../context/SettingsContext';
import LocationFields from '../components/LocationFields';

export default function Account() {
  const { user, logout, updateProfile } = useAuth();
  const { settings } = useSettings();
  const saved = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0] || {};
  const [address, setAddress] = useState({
    region: saved.region || user.region || '',
    city: saved.city || user.city || '',
    street: saved.street || '',
    landmark: saved.landmark || '',
    phone: saved.phone || user.phone || '',
  });
  const [savedNote, setSavedNote] = useState('');
  const [orders, setOrders] = useState(null);
  const [tickets, setTickets] = useState(null);

  const saveAddress = async (e) => {
    e.preventDefault();
    setSavedNote('');
    try {
      await updateProfile({
        region: address.region,
        city: address.city,
        phone: address.phone || user.phone,
        addresses: [{ ...address, fullName: user.name, isDefault: true, label: 'Home' }],
      });
      setSavedNote('Delivery address saved.');
    } catch (err) {
      setSavedNote(err.message);
    }
  };

  useEffect(() => {
    api('/orders/mine', { params: { limit: 50 } })
      .then((d) => setOrders(d.orders))
      .catch(() => setOrders([]));
    api('/support/threads', { params: { kind: 'ticket' } })
      .then((d) => setTickets(d.threads || []))
      .catch(() => setTickets([]));
  }, []);

  return (
    <div className="container account">
      <aside className="account-side card">
        <div className="avatar">{user.name[0]}</div>
        <strong>{user.name}</strong>
        <span className="muted small">{user.email || user.phone}</span>
        <button className="btn btn-outline btn-sm btn-block" onClick={logout}><LogOut size={15} /> Sign out</button>
        <Link to="/delete" className="link-btn" style={{ marginTop: 10 }}>Delete account</Link>
      </aside>

      <section className="account-main">
        <h1>Delivery address</h1>
        <form className="card form-grid" onSubmit={saveAddress} style={{ marginBottom: 28 }}>
          <LocationFields
            locations={settings.store.locations || []}
            zones={settings.store.deliveryZones || []}
            region={address.region}
            city={address.city}
            onChange={(patch) => setAddress({ ...address, ...patch })}
          />
          <label className="field">
            <span>Phone</span>
            <input value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} />
          </label>
          <label className="field span-2">
            <span>Street address <em>(optional)</em></span>
            <input value={address.street} placeholder="House number, street or GhanaPost GPS" onChange={(e) => setAddress({ ...address, street: e.target.value })} />
          </label>
          <label className="field span-2">
            <span>Landmark <em>(optional)</em></span>
            <input value={address.landmark} onChange={(e) => setAddress({ ...address, landmark: e.target.value })} />
          </label>
          <div className="span-2">
            <button className="btn btn-dark">Save address</button>
            {savedNote && <p className="muted small">{savedNote}</p>}
          </div>
        </form>
        <h1>Support tickets</h1>
        {tickets === null ? (
          <div className="skeleton block" />
        ) : tickets.length === 0 ? (
          <p className="muted small" style={{ marginBottom: 24 }}>No tickets yet. Use Need help? to raise one.</p>
        ) : (
          <div className="order-list" style={{ marginBottom: 28 }}>
            {tickets.map((t) => (
              <div key={t._id} className="order-row card">
                <Ticket size={18} />
                <div className="order-row-info">
                  <strong>{t.number} · {t.subject}</strong>
                  <span className="muted small">{t.lastMessagePreview}</span>
                </div>
                <span className={`status status-${t.status}`}>{t.statusLabel || t.status}</span>
              </div>
            ))}
          </div>
        )}
        <h1>My orders</h1>
        {orders === null ? (
          <div className="skeleton block" />
        ) : orders.length === 0 ? (
          <div className="empty card">
            <Package size={44} strokeWidth={1.3} />
            <h3>No orders yet</h3>
            <p className="muted">When you place an order it will show up here.</p>
            <Link to="/shop" className="btn btn-primary">Start shopping</Link>
          </div>
        ) : (
          <div className="order-list">
            {orders.map((o) => (
              <Link key={o._id} to={`/orders/${o._id}`} className="order-row card">
                <div className="order-thumbs">
                  {o.items.slice(0, 3).map((i) => <img key={i.product} src={i.image || FALLBACK_IMG} alt="" />)}
                </div>
                <div className="order-row-info">
                  <strong>{o.orderNumber}</strong>
                  <span className="muted small">
                    {formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                  </span>
                </div>
                <span className={`status status-${o.status}`}>{ORDER_STATUS_LABELS[o.status]}</span>
                <strong className="order-total">{formatPrice(o.total)}</strong>
                <ChevronRight size={18} className="muted" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

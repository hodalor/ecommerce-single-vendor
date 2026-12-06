import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, LogOut, Package } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatPrice, ORDER_STATUS_LABELS, FALLBACK_IMG } from '../lib/format';

export default function Account() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    api('/orders/mine', { params: { limit: 50 } })
      .then((d) => setOrders(d.orders))
      .catch(() => setOrders([]));
  }, []);

  return (
    <div className="container account">
      <aside className="account-side card">
        <div className="avatar">{user.name[0]}</div>
        <strong>{user.name}</strong>
        <span className="muted small">{user.email}</span>
        <button className="btn btn-outline btn-sm btn-block" onClick={logout}><LogOut size={15} /> Sign out</button>
      </aside>

      <section className="account-main">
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

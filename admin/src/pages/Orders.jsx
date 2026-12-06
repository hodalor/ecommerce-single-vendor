import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ShoppingCart } from 'lucide-react';
import { api, formatDate, formatPrice, ORDER_STATUSES, PAYMENT_LABELS } from '../lib/api';
import { PageHeader, Status, Empty, Pagination } from '../components/ui';

export default function Orders() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ status: '', paymentStatus: '', q: '', page: 1 });
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/admin/orders', { params: { ...filters, limit: 20 } }).then(setData);
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <PageHeader title="Orders" subtitle={data ? `${data.total} orders` : 'Loading…'} />

      <div className="tabs-row">
        {['', ...ORDER_STATUSES].map((s) => (
          <button key={s || 'all'} className={filters.status === s ? 'active' : ''} onClick={() => setFilters({ ...filters, status: s, page: 1 })}>
            {s ? s.replace(/_/g, ' ') : 'All'}
          </button>
        ))}
      </div>

      <section className="panel flush">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input placeholder="Search order #, customer name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value, page: 1 })}>
            <option value="">Any payment</option>
            <option value="unpaid">Unpaid</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        {!data ? (
          <div className="skeleton tall" />
        ) : data.orders.length === 0 ? (
          <Empty icon={ShoppingCart} title="No orders match" text="Orders placed on web and mobile will appear here." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Payment</th><th>Status</th><th className="right">Total</th></tr>
              </thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o._id} className="clickable" onClick={() => navigate(`/orders/${o._id}`)}>
                    <td>
                      <strong>{o.orderNumber}</strong>
                      <span className="sub">{o.channel}</span>
                    </td>
                    <td>
                      {o.shippingAddress.fullName}
                      <span className="sub">{o.shippingAddress.phone}</span>
                    </td>
                    <td className="muted">{formatDate(o.createdAt, true)}</td>
                    <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td>
                      <Status value={o.paymentStatus} />
                      <span className="sub">{PAYMENT_LABELS[o.paymentMethod]}</span>
                    </td>
                    <td><Status value={o.status} /></td>
                    <td className="right strong">{formatPrice(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} onChange={(page) => setFilters({ ...filters, page })} />}
      </section>
    </>
  );
}

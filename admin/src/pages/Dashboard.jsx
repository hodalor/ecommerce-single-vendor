import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Banknote, Gift, Package, ShoppingCart, TrendingUp, Users, ArrowRight } from 'lucide-react';
import { api, formatCompact, formatDate, formatPrice, FALLBACK_IMG, ORDER_STATUSES } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, StatCard, Status, Empty } from '../components/ui';

const RANGES = [7, 30, 90, 365];

export default function Dashboard() {
  const { can } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/admin/dashboard', { params: { days } }).then(setData).catch((e) => setError(e.message));
  }, [days]);

  if (error) return <div className="alert">{error}</div>;
  if (!data) return <div className="skeleton tall" />;

  const { summary, daily, byStatus, topProducts, lowStock, recentOrders, combos } = data;
  const showMoney = summary.revenue != null;
  const totalOrders = Object.values(byStatus).reduce((a, b) => a + b, 0) || 1;

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="Here's what's happening in your store."
        actions={
          <div className="segmented">
            {RANGES.map((d) => (
              <button key={d} className={d === days ? 'active' : ''} onClick={() => setDays(d)}>
                {d === 365 ? '12M' : `${d}D`}
              </button>
            ))}
          </div>
        }
      />

      <div className="stats">
        {showMoney && <StatCard label="Revenue" value={formatPrice(summary.revenue)} hint={`Last ${days} days, excl. cancelled`} icon={Banknote} tone="blue" />}
        <StatCard label="Orders" value={summary.orders} hint={showMoney ? `Avg. ${formatPrice(summary.avgOrderValue)}` : `Last ${days} days`} icon={ShoppingCart} tone="dark" />
        {showMoney && <StatCard label="Customers" value={summary.customers} hint={`+${summary.newCustomers} new`} icon={Users} tone="green" />}
        {showMoney && <StatCard label="Active products" value={summary.products} hint={`${lowStock.length} low on stock`} icon={Package} tone="amber" />}
      </div>

      <div className="grid-2-1">
        <section className="panel">
          <div className="panel-head">
            <h3><TrendingUp size={18} /> {showMoney ? 'Revenue' : 'Orders'}</h3>
          </div>
          {(showMoney ? daily.some((d) => d.revenue > 0) : daily.some((d) => d.orders > 0)) ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={daily} margin={{ left: 0, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1f6feb" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#1f6feb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
                  <XAxis dataKey="_id" tickFormatter={(d) => d.slice(5)} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatCompact} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={70} />
                  <Tooltip formatter={(v) => (showMoney ? formatPrice(v) : v)} labelFormatter={(l) => formatDate(l)} contentStyle={{ borderRadius: 12, border: '1px solid #e6eaf1' }} />
                  <Area type="monotone" dataKey={showMoney ? 'revenue' : 'orders'} stroke="#1f6feb" strokeWidth={2.5} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty icon={TrendingUp} title="No sales yet in this period" text="Revenue will appear here as orders come in." />
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h3>Order pipeline</h3></div>
          <div className="pipeline">
            {ORDER_STATUSES.map((s) => (
              <div key={s} className="pipeline-row">
                <Status value={s} />
                <div className="bar"><i className={`fill-${s}`} style={{ width: `${((byStatus[s] || 0) / totalOrders) * 100}%` }} /></div>
                <strong>{byStatus[s] || 0}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid-2-1">
        {(can('orders.view') || can('orders.manage')) && <section className="panel">
          <div className="panel-head">
            <h3>Recent orders</h3>
            <Link to="/orders" className="link">View all <ArrowRight size={14} /></Link>
          </div>
          {recentOrders.length ? (
            <table className="table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th className="right">Total</th></tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o._id}>
                    <td><Link to={`/orders/${o._id}`} className="strong-link">{o.orderNumber}</Link></td>
                    <td>{o.customer?.name || o.shippingAddress.fullName}</td>
                    <td className="muted">{formatDate(o.createdAt)}</td>
                    <td><Status value={o.status} /></td>
                    <td className="right strong">{formatPrice(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty icon={ShoppingCart} title="No orders yet" />
          )}
        </section>}

        <div className="stack">
          {combos?.units > 0 && can('promotions.manage') && (
            <Link to="/promotions" className="panel combo-stat">
              <span className="stat-icon tone-blue"><Gift size={18} /></span>
              <div>
                <span className="stat-label">Promotion combos</span>
                <strong>{combos.units} sold{showMoney ? ` · ${formatPrice(combos.revenue)}` : ''}</strong>
                {showMoney && <span className={combos.profit < 0 ? 'red small' : 'green small'}>{formatPrice(combos.profit)} profit</span>}
              </div>
            </Link>
          )}
          <section className="panel">
            <div className="panel-head"><h3>Top sellers</h3></div>
            {topProducts.length ? topProducts.map((p) => (
              <div key={p._id} className="mini-row">
                <img src={p.image || FALLBACK_IMG} alt="" />
                <div><strong>{p.name}</strong><span>{p.kind === 'combo' ? 'Combo · ' : ''}{p.units} sold</span></div>
                {showMoney && <b>{formatCompact(p.revenue)}</b>}
              </div>
            )) : <p className="muted small">No sales in this period.</p>}
          </section>
          {(can('products.view') || can('products.manage')) && <section className="panel">
            <div className="panel-head"><h3><AlertTriangle size={17} className="amber" /> Low stock</h3></div>
            {lowStock.length ? lowStock.map((p) => (
              <Link key={p._id} to={`/products/${p._id}`} className="mini-row">
                <img src={p.images?.[0] || FALLBACK_IMG} alt="" />
                <div><strong>{p.name}</strong><span>{p.sku || 'No SKU'}</span></div>
                <span className={`pill ${p.stock === 0 ? 'pill-red' : 'pill-amber'}`}>{p.stock} left</span>
              </Link>
            )) : <p className="muted small">All products are well stocked.</p>}
          </section>}
        </div>
      </div>
    </>
  );
}

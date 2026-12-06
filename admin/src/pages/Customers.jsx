import { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api, formatDate, formatPrice } from '../lib/api';
import { PageHeader, Empty, Pagination } from '../components/ui';

export default function Customers() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = () => api('/admin/customers', { params: { q, page, limit: 20 } }).then(setData);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, page]);

  const toggle = async (c) => {
    if (!confirm(`${c.isActive ? 'Disable' : 'Enable'} ${c.name}'s account?`)) return;
    await api(`/admin/customers/${c._id}/toggle`, { method: 'POST' });
    load();
  };

  return (
    <>
      <PageHeader title="Customers" subtitle={data ? `${data.total} registered customers` : 'Loading…'} />
      <section className="panel flush">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input placeholder="Search by name, email or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
        </div>
        {!data ? (
          <div className="skeleton tall" />
        ) : data.customers.length === 0 ? (
          <Empty icon={Users} title="No customers yet" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Customer</th><th>Phone</th><th>Joined</th><th className="right">Orders</th><th className="right">Total spent</th><th>Last order</th><th /></tr>
              </thead>
              <tbody>
                {data.customers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div className="product-cell">
                        <div className="avatar sm">{c.name[0]}</div>
                        <div><strong>{c.name}</strong><span>{c.email}</span></div>
                      </div>
                    </td>
                    <td className="muted">{c.phone || '—'}</td>
                    <td className="muted">{formatDate(c.createdAt)}</td>
                    <td className="right">{c.orders}</td>
                    <td className="right strong">{formatPrice(c.spent)}</td>
                    <td className="muted">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                    <td className="right">
                      <button className={`btn btn-sm ${c.isActive ? 'btn-outline' : 'btn-primary'}`} onClick={() => toggle(c)}>
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
      </section>
    </>
  );
}

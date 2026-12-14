import { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api, formatDate, formatPrice } from '../lib/api';
import { PageHeader, Empty, Pagination, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function Customers() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { can } = useAuth();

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

  const remove = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api(`/admin/customers/${removing._id}`, { method: 'DELETE', body: { remark } });
      setRemoving(null);
      setRemark('');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Customers" subtitle={data ? `${data.total} registered customers` : 'Loading…'} />
      {removing && (
        <Modal title={`Delete ${removing.name}`} onClose={() => { setRemoving(null); setRemark(''); setError(''); }}>
          <form className="form-card" onSubmit={remove}>
            <p className="muted small">This removes the account. Past orders stay on the order list. Add a remark so there is a record of why.</p>
            <label className="field">Remark
              <textarea rows={3} required minLength={3} maxLength={500} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Why is this account being deleted?" />
            </label>
            {error && <div className="alert">{error}</div>}
            <div className="row-actions">
              <button className="btn btn-outline danger" disabled={saving || remark.trim().length < 3}>{saving ? 'Deleting…' : 'Delete account'}</button>
              <button type="button" className="btn" onClick={() => { setRemoving(null); setRemark(''); setError(''); }}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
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
                      {can('customers.manage') && (
                        <button type="button" className="btn btn-sm btn-outline danger" style={{ marginLeft: 8 }} onClick={() => { setError(''); setRemark(''); setRemoving(c); }}>Delete</button>
                      )}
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

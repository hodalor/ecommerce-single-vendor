import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Banknote, Clock, Plus, Receipt, Trash2, TrendingDown, TrendingUp, Wallet, Pencil } from 'lucide-react';
import { api, formatCompact, formatDate, formatPrice, PAYMENT_LABELS } from '../lib/api';
import { PageHeader, StatCard, Modal, Empty, Pagination } from '../components/ui';

const RANGES = [[30, '30D'], [90, '90D'], [180, '6M'], [365, '12M']];
const today = () => new Date().toISOString().slice(0, 10);

export default function Finance() {
  const [days, setDays] = useState(90);
  const [report, setReport] = useState(null);
  const [expenses, setExpenses] = useState(null);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const loadReport = () => api('/admin/finance', { params: { days } }).then(setReport);
  const loadExpenses = () => api('/admin/expenses', { params: { page, limit: 10 } }).then(setExpenses);

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);
  useEffect(() => {
    loadExpenses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const { _id, title, category, amount, date, reference, notes } = editing;
    const body = { title, category, amount: Number(amount), date, reference, notes };
    try {
      if (_id) await api(`/admin/expenses/${_id}`, { method: 'PATCH', body });
      else await api('/admin/expenses', { method: 'POST', body });
      setEditing(null);
      loadExpenses();
      loadReport();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (x) => {
    if (!confirm(`Delete expense "${x.title}"?`)) return;
    await api(`/admin/expenses/${x._id}`, { method: 'DELETE' });
    loadExpenses();
    loadReport();
  };

  return (
    <>
      <PageHeader
        title="Finance"
        subtitle="Profit & loss based on paid orders and recorded expenses"
        actions={
          <>
            <div className="segmented">
              {RANGES.map(([d, l]) => <button key={d} className={d === days ? 'active' : ''} onClick={() => setDays(d)}>{l}</button>)}
            </div>
            <button className="btn btn-primary" onClick={() => { setError(''); setEditing({ title: '', category: 'inventory', amount: '', date: today() }); }}>
              <Plus size={18} /> Record expense
            </button>
          </>
        }
      />

      {!report ? (
        <div className="skeleton tall" />
      ) : (
        <>
          <div className="stats">
            <StatCard label="Revenue collected" value={formatPrice(report.revenue)} hint={`${report.paidOrders} paid orders`} icon={Banknote} tone="blue" />
            <StatCard label="Gross profit" value={formatPrice(report.grossProfit)} hint={`${(report.grossMargin * 100).toFixed(1)}% margin`} icon={TrendingUp} tone="green" />
            <StatCard label="Expenses" value={formatPrice(report.totalExpenses)} hint="Operating costs" icon={TrendingDown} tone="red" />
            <StatCard label="Net profit" value={formatPrice(report.netProfit)} hint="After COGS & expenses" icon={Wallet} tone={report.netProfit >= 0 ? 'dark' : 'red'} />
          </div>

          <div className="grid-2-1">
            <section className="panel">
              <div className="panel-head"><h3>Monthly performance</h3></div>
              {report.monthly.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={report.monthly} margin={{ top: 8, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={formatCompact} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={70} />
                    <Tooltip formatter={(v) => formatPrice(v)} contentStyle={{ borderRadius: 12, border: '1px solid #e6eaf1' }} />
                    <Legend iconType="circle" />
                    <Bar dataKey="revenue" name="Revenue" fill="#1f6feb" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#0a0b0f" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty icon={Receipt} title="No financial activity yet" text="Paid orders and expenses will chart here." />
              )}
            </section>

            <div className="stack">
              <section className="panel">
                <div className="panel-head"><h3>P&L summary</h3></div>
                <div className="pnl">
                  <div><span>Product sales</span><b>{formatPrice(report.grossSales)}</b></div>
                  <div><span>Delivery income</span><b>{formatPrice(report.deliveryIncome)}</b></div>
                  <div className="neg"><span>Cost of goods sold</span><b>−{formatPrice(report.cogs)}</b></div>
                  <div className="neg"><span>Operating expenses</span><b>−{formatPrice(report.totalExpenses)}</b></div>
                  <div className="total"><span>Net profit</span><b>{formatPrice(report.netProfit)}</b></div>
                </div>
              </section>
              <section className="panel">
                <div className="panel-head"><h3><Clock size={17} /> Outstanding</h3></div>
                <p className="big-num">{formatPrice(report.outstanding.amount)}</p>
                <p className="muted small">{report.outstanding.count} unpaid open orders (mostly pay-on-delivery)</p>
                {report.byPaymentMethod.length > 0 && (
                  <div className="split">
                    {report.byPaymentMethod.map((m) => (
                      <div key={m._id}><span>{PAYMENT_LABELS[m._id]}</span><b>{formatPrice(m.amount)}</b></div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      <section className="panel flush">
        <div className="panel-head padded"><h3><Receipt size={18} /> Expenses</h3></div>
        {!expenses ? (
          <div className="skeleton tall" />
        ) : expenses.expenses.length === 0 ? (
          <Empty icon={Receipt} title="No expenses recorded" text="Track stock purchases, delivery, marketing and more to see true profit." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Reference</th><th className="right">Amount</th><th /></tr></thead>
              <tbody>
                {expenses.expenses.map((x) => (
                  <tr key={x._id}>
                    <td className="muted">{formatDate(x.date)}</td>
                    <td><strong>{x.title}</strong>{x.notes && <span className="sub">{x.notes}</span>}</td>
                    <td><span className="pill cap">{x.category}</span></td>
                    <td className="muted">{x.reference || '—'}</td>
                    <td className="right strong">{formatPrice(x.amount)}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => { setError(''); setEditing({ ...x, date: x.date.slice(0, 10) }); }}><Pencil size={16} /></button>
                      <button className="icon-btn danger" onClick={() => remove(x)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {expenses && <Pagination page={expenses.page} pages={expenses.pages} onChange={setPage} />}
      </section>

      {editing && (
        <Modal
          title={editing._id ? 'Edit expense' : 'Record expense'}
          onClose={() => setEditing(null)}
          footer={<><button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" form="exp-form">Save</button></>}
        >
          <form id="exp-form" className="stack" onSubmit={save}>
            <label className="field"><span>Title</span><input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="e.g. Restock iPhones" /></label>
            <div className="form-row">
              <label className="field"><span>Amount (GH₵)</span><input required type="number" min="0" step="0.01" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} /></label>
              <label className="field"><span>Date</span><input required type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></label>
            </div>
            <div className="form-row">
              <label className="field">
                <span>Category</span>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                  {(expenses?.categories || ['other']).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="field"><span>Reference</span><input value={editing.reference || ''} onChange={(e) => setEditing({ ...editing, reference: e.target.value })} placeholder="Invoice / receipt #" /></label>
            </div>
            <label className="field"><span>Notes</span><textarea rows={2} value={editing.notes || ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></label>
            {error && <div className="alert">{error}</div>}
          </form>
        </Modal>
      )}
    </>
  );
}

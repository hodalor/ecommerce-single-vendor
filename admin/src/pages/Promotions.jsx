import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, Gift, Layers, Plus, TriangleAlert } from 'lucide-react';
import { api, formatPrice, formatDate } from '../lib/api';
import { PageHeader, Modal, Empty, StatCard } from '../components/ui';
import ImageUploader from '../components/ImageUploader';

export const promoState = (p) => {
  const now = Date.now();
  if (!p.isActive) return { key: 'off', label: 'Off' };
  if (p.startsAt && new Date(p.startsAt) > now) return { key: 'scheduled', label: 'Scheduled' };
  if (p.endsAt && new Date(p.endsAt) < now) return { key: 'ended', label: 'Ended' };
  return { key: 'live', label: 'Live' };
};

export const promoDates = (p) =>
  p.startsAt || p.endsAt
    ? `${p.startsAt ? formatDate(p.startsAt) : 'Now'} – ${p.endsAt ? formatDate(p.endsAt) : 'No end date'}`
    : 'Runs until switched off';

const toInput = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function PromotionModal({ promotion, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: promotion?.name || '',
    description: promotion?.description || '',
    comingSoonMessage: promotion?.comingSoonMessage || '',
    bannerImage: promotion?.bannerImage || '',
    startsAt: toInput(promotion?.startsAt),
    endsAt: toInput(promotion?.endsAt),
    isActive: promotion?.isActive ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) {
      return setError('The end date must be after the start date');
    }
    setSaving(true);
    setError('');
    const body = {
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '',
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : '',
    };
    try {
      const d = promotion
        ? await api(`/admin/promotions/${promotion._id}`, { method: 'PATCH', body })
        : await api('/admin/promotions', { method: 'POST', body });
      onSaved(d.promotion);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={promotion ? 'Edit promotion' : 'New promotion'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="promo-form" disabled={saving}>{saving ? 'Saving…' : promotion ? 'Save' : 'Create promotion'}</button>
        </>
      }
    >
      <form id="promo-form" onSubmit={submit}>
        {error && <div className="alert">{error}</div>}
        <label className="field"><span>Name</span><input required autoFocus value={form.name} onChange={set('name')} placeholder="e.g. Christmas promo" /></label>
        <label className="field"><span>Short description <em>(optional)</em></span><input value={form.description} onChange={set('description')} placeholder="Bundle deals for the festive season" /></label>
        <label className="field">
          <span>Coming soon message <em>(shown before the start date)</em></span>
          <textarea
            rows={3}
            value={form.comingSoonMessage}
            onChange={set('comingSoonMessage')}
            placeholder="Get ready for three days of Christmas deals, with up to 40% off selected products…"
          />
        </label>
        <div className="form-row">
          <label className="field"><span>Starts <em>(optional)</em></span><input type="datetime-local" value={form.startsAt} onChange={set('startsAt')} /></label>
          <label className="field"><span>Ends <em>(optional)</em></span><input type="datetime-local" value={form.endsAt} onChange={set('endsAt')} /></label>
        </div>
        <p className="muted small" style={{ marginTop: -8, marginBottom: 12 }}>
          When switched on: before the start date the site shows “Starts in” + Shop now. Between start and end it shows “Ends in”. Off or ended hides the header timer.
        </p>
        <div className="field">
          <span>Banner <em>(optional)</em></span>
          <ImageUploader aspect="wide" folder="promotions" value={form.bannerImage} onChange={(bannerImage) => setForm((f) => ({ ...f, bannerImage }))} />
        </div>
        <label className="toggle"><input type="checkbox" checked={form.isActive} onChange={set('isActive')} /><span>Promotion is switched on</span></label>
      </form>
    </Modal>
  );
}

export default function Promotions() {
  const [promotions, setPromotions] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = () => api('/admin/promotions').then((d) => setPromotions(d.promotions));
  useEffect(() => {
    load();
  }, []);

  const totals = (promotions || []).reduce(
    (a, p) => ({ units: a.units + p.stats.units, revenue: a.revenue + p.stats.revenue, profit: a.profit + p.stats.profit, live: a.live + p.liveCombos }),
    { units: 0, revenue: 0, profit: 0, live: 0 }
  );

  return (
    <>
      <PageHeader
        title="Promotions"
        subtitle="Group products into combo deals with a single price. Stock is deducted from each product in the combo."
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> New promotion</button>}
      />

      <div className="stats">
        <StatCard label="Combos live on the store" value={totals.live} icon={Layers} />
        <StatCard label="Combos sold" value={totals.units} icon={Gift} tone="dark" />
        <StatCard label="Combo revenue" value={formatPrice(totals.revenue)} icon={CalendarRange} tone="green" />
        <StatCard label="Combo profit" value={formatPrice(totals.profit)} icon={Gift} tone={totals.profit < 0 ? 'red' : 'amber'} />
      </div>

      {!promotions ? (
        <div className="skeleton tall" />
      ) : promotions.length === 0 ? (
        <div className="panel">
          <Empty
            icon={Gift}
            title="No promotions yet"
            text="Create a promotion such as “Christmas promo”, then add combos like an iPhone with a power bank at one special price."
            action={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> New promotion</button>}
          />
        </div>
      ) : (
        <div className="promo-grid">
          {promotions.map((p) => {
            const st = promoState(p);
            return (
              <Link key={p._id} to={`/promotions/${p._id}`} className="promo-card">
                <div className="promo-banner" style={p.bannerImage ? { backgroundImage: `url(${p.bannerImage})` } : undefined}>
                  <span className={`status status-promo-${st.key}`}>{st.label}</span>
                </div>
                <div className="promo-body">
                  <strong>{p.name}</strong>
                  <span className="muted small">{promoDates(p)}</span>
                  <div className="promo-meta">
                    <span><b>{p.comboCount}</b> combos</span>
                    <span><b>{p.productCount || 0}</b> products</span>
                    <span><b>{(p.liveCombos || 0) + (p.liveProducts || 0)}</b> live</span>
                    <span><b>{p.stats.units}</b> sold</span>
                  </div>
                  {p.unavailableCombos > 0 && (
                    <span className="pill pill-amber"><TriangleAlert size={12} /> {p.unavailableCombos} combo{p.unavailableCombos > 1 ? 's' : ''} paused: out of stock</span>
                  )}
                  <div className="promo-money">
                    <span>Revenue <b>{formatPrice(p.stats.revenue)}</b></span>
                    <span>Profit <b className={p.stats.profit < 0 ? 'red' : 'green'}>{formatPrice(p.stats.profit)}</b></span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {creating && <PromotionModal onClose={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />}
    </>
  );
}

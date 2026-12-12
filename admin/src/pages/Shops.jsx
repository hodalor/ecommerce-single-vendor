import { useEffect, useState } from 'react';
import { MapPin, Navigation, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Modal, PageHeader } from '../components/ui';

const EMPTY = {
  name: '', address: '', phone: '', email: '', region: '', city: '',
  latitude: '', longitude: '', enabled: true,
};

export default function Shops() {
  const [shops, setShops] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  const load = () => api('/admin/shops').then((d) => setShops(d.shops)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser cannot read a location. Type the latitude and longitude, or the address.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => {
        setError('Location was blocked. Type the latitude and longitude, or the street address.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const edit = (shop) => {
    setEditing(shop._id);
    setForm({
      name: shop.name || '',
      address: shop.address || '',
      phone: shop.phone || '',
      email: shop.email || '',
      region: shop.region || '',
      city: shop.city || '',
      latitude: shop.latitude ?? '',
      longitude: shop.longitude ?? '',
      enabled: shop.enabled !== false,
    });
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setEditing(null);
    setForm(EMPTY);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = { ...form, latitude: form.latitude === '' ? null : Number(form.latitude), longitude: form.longitude === '' ? null : Number(form.longitude) };
      if (editing) await api(`/admin/shops/${editing}`, { method: 'PATCH', body });
      else await api('/admin/shops', { method: 'POST', body });
      close();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Remove this branch?')) return;
    await api(`/admin/shops/${id}`, { method: 'DELETE' });
    if (editing === id) {
      setEditing(null);
      setForm(EMPTY);
    }
    load();
  };

  const preview = mapsPreview(form);

  return (
    <>
      <PageHeader
        title="Our shops"
        subtitle="Branches customers can search, call, and open in Google Maps."
        actions={<button type="button" className="btn btn-primary" onClick={() => { setEditing(null); setForm(EMPTY); setOpen(true); }}><Plus size={16} /> Add branch</button>}
      />
      {error && <div className="alert">{error}</div>}
      {open && (
      <Modal wide title={editing ? 'Edit branch' : 'Add a branch'} onClose={close}>
      <form className="form-card" onSubmit={save}>
        <div className="form-grid">
          <label className="field">Branch name<input value={form.name} onChange={(e) => set('name', e.target.value)} required /></label>
          <label className="field">Telephone<input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0240000000" /></label>
          <label className="field">Email<input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></label>
          <label className="field">Town<input value={form.city} onChange={(e) => set('city', e.target.value)} /></label>
          <label className="field span-2">Address<input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Opposite the market, Hohoe" /></label>
          <label className="field">Latitude<input value={form.latitude} onChange={(e) => set('latitude', e.target.value)} placeholder="7.1519" /></label>
          <label className="field">Longitude<input value={form.longitude} onChange={(e) => set('longitude', e.target.value)} placeholder="0.4736" /></label>
        </div>
        <p className="muted small">Use this device’s location, or type latitude and longitude, or type the street address. Any one of those is enough for Google Maps.</p>
        <div className="row-actions">
          <button type="button" className="btn" onClick={useMyLocation} disabled={locating}>
            <MapPin size={16} /> {locating ? 'Finding location…' : 'Use my location'}
          </button>
          {preview && <a className="btn" href={preview} target="_blank" rel="noreferrer"><Navigation size={16} /> Preview in Google Maps</a>}
          <label className="check"><input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Show on the website</label>
        </div>
        <div className="row-actions">
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save branch' : 'Add branch'}</button>
          <button type="button" className="btn" onClick={close}>Cancel</button>
        </div>
      </form>
      </Modal>
      )}

      <section className="panel" style={{ marginTop: 18 }}>
        <table className="table">
          <thead>
            <tr><th>Branch</th><th>Address</th><th>Telephone</th><th></th></tr>
          </thead>
          <tbody>
            {shops.map((shop) => (
              <tr key={shop._id}>
                <td>
                  <strong>{shop.name}</strong>
                  {!shop.enabled && <span className="pill pill-amber">Hidden</span>}
                  {shop.email && <div className="muted small">{shop.email}</div>}
                </td>
                <td>{shop.address || '—'}</td>
                <td>{shop.phone || '—'}</td>
                <td className="right">
                  {shop.mapsUrl && <a className="icon-btn" href={shop.mapsUrl} target="_blank" rel="noreferrer" title="Open in Google Maps"><Navigation size={16} /></a>}
                  <button type="button" className="btn btn-sm" onClick={() => edit(shop)}>Edit</button>
                  <button type="button" className="icon-btn" onClick={() => remove(shop._id)} title="Remove"><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
            {!shops.length && <tr><td colSpan={4} className="muted">No branches yet. Add the first one above.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}

function mapsPreview(form) {
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  const query = Number.isFinite(lat) && form.latitude !== '' && Number.isFinite(lng) && form.longitude !== ''
    ? `${lat},${lng}`
    : form.address;
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '';
}

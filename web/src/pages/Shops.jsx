import { useEffect, useMemo, useState } from 'react';
import { MapPin, Navigation, Phone, Mail, ChevronDown } from 'lucide-react';
import { api } from '../lib/api';

export default function Shops() {
  const [shops, setShops] = useState([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api('/shops')
      .then((d) => setShops(d.shops || []))
      .catch((e) => setError(e.message))
      .finally(() => setReady(true));
  }, []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return shops;
    return shops.filter((shop) =>
      [shop.name, shop.address, shop.phone, shop.email, shop.city, shop.region].join(' ').toLowerCase().includes(needle)
    );
  }, [shops, q]);

  return (
    <div className="container shops-page">
      <header className="shops-title">
        <span className="shops-mark" />
        <div>
          <h1>Our Shops</h1>
          <p>{`${list.length} ${list.length === 1 ? 'location' : 'locations'} found`}</p>
        </div>
      </header>

      <label className="shops-search">
        <MapPin size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by branch, address or telephone…" />
      </label>

      <div className="shops-count">
        <span>{shops.length} Branches</span>
        <em>Visit a branch, call, or open the map</em>
      </div>

      {error && <p className="alert">{error}</p>}

      <div className="shops-table">
        <div className="shops-head">
          <span>Branch</span>
          <span>Address</span>
          <span>Telephone</span>
          <span />
        </div>
        {list.map((shop) => {
          const expanded = open === shop._id;
          return (
            <div key={shop._id} className={`shops-item ${expanded ? 'open' : ''}`}>
              <button type="button" className="shops-row" onClick={() => setOpen(expanded ? null : shop._id)}>
                <strong>{shop.name}</strong>
                <span><MapPin size={14} /> {shop.address || shop.city || '—'}</span>
                <span>{shop.phone ? <a href={`tel:${shop.phone.replace(/\s/g, '')}`} onClick={(e) => e.stopPropagation()}>{shop.phone}</a> : '—'}</span>
                <span className="shops-go">
                  {shop.mapsUrl && (
                    <a href={shop.mapsUrl} target="_blank" rel="noreferrer" title="Open in Google Maps" onClick={(e) => e.stopPropagation()}>
                      <Navigation size={16} />
                    </a>
                  )}
                  <ChevronDown size={16} className={expanded ? 'flip' : ''} />
                </span>
              </button>
              {expanded && (
                <div className="shop-detail">
                  {shop.phone && <a href={`tel:${shop.phone.replace(/\s/g, '')}`}><Phone size={16} /> {shop.phone}</a>}
                  {shop.email && <a href={`mailto:${shop.email}`}><Mail size={16} /> {shop.email}</a>}
                  {(shop.address || shop.city) && <p><MapPin size={16} /> {placeLine(shop)}</p>}
                  {shop.mapsUrl && <a className="btn btn-primary" href={shop.mapsUrl} target="_blank" rel="noreferrer"><Navigation size={16} /> Open in Google Maps</a>}
                </div>
              )}
            </div>
          );
        })}
        {!ready && !error && <p className="muted shops-empty">Loading branches…</p>}
        {ready && !list.length && !error && <p className="muted shops-empty">No branches match that search.</p>}
      </div>
    </div>
  );
}

function placeLine(shop) {
  const address = shop.address || '';
  const city = shop.city && !address.toLowerCase().includes(shop.city.toLowerCase()) ? shop.city : '';
  return [address, city, shop.region].filter(Boolean).join(', ');
}

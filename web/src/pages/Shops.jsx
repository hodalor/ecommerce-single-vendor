import { useEffect, useMemo, useState } from 'react';
import { MapPin, Navigation, Phone, Search } from 'lucide-react';
import { api } from '../lib/api';

function placeLine(shop) {
  const address = shop.address || '';
  const city = shop.city && !address.toLowerCase().includes(shop.city.toLowerCase()) ? shop.city : '';
  return [address, city, shop.region].filter(Boolean).join(', ');
}

function embedUrl(shop) {
  if (Number.isFinite(shop.latitude) && Number.isFinite(shop.longitude)) {
    return `https://maps.google.com/maps?q=${shop.latitude},${shop.longitude}&z=15&output=embed`;
  }
  const query = placeLine(shop);
  return query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed` : '';
}

export default function Shops() {
  const [shops, setShops] = useState([]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api('/shops')
      .then((d) => {
        const list = d.shops || [];
        setShops(list);
        setActive(list[0]?._id || null);
      })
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

  const selected = list.find((s) => s._id === active) || list[0];
  const mapSrc = selected ? embedUrl(selected) : '';

  return (
    <div className="container shops-page">
      <header className="shops-title">
        <span className="shops-mark" />
        <div>
          <h1>Store locator</h1>
          <p>{`${list.length} ${list.length === 1 ? 'location' : 'locations'} found`}</p>
        </div>
      </header>

      <label className="shops-search">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by branch, address or town…" />
      </label>

      {error && <p className="alert">{error}</p>}

      <div className="locator">
        <div className="locator-map">
          {mapSrc ? (
            <iframe title={selected?.name || 'Shop map'} src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          ) : (
            <p className="muted shops-empty">{ready ? 'No map yet. Add a branch address in admin.' : 'Loading branches…'}</p>
          )}
          {selected && (
            <article className="locator-card">
              <h3>{selected.name}</h3>
              <p><MapPin size={14} /> {placeLine(selected) || '—'}</p>
              {selected.phone && <a href={`tel:${selected.phone.replace(/\s/g, '')}`}><Phone size={14} /> {selected.phone}</a>}
              {selected.mapsUrl && (
                <a className="btn btn-dark btn-sm" href={selected.mapsUrl} target="_blank" rel="noreferrer">
                  <Navigation size={14} /> Directions
                </a>
              )}
            </article>
          )}
        </div>
        <aside className="locator-list">
          {list.map((shop) => (
            <button
              key={shop._id}
              type="button"
              className={`locator-row ${selected?._id === shop._id ? 'on' : ''}`}
              onClick={() => setActive(shop._id)}
            >
              <div>
                <strong>{shop.name}</strong>
                <span><MapPin size={13} /> {placeLine(shop) || '—'}</span>
              </div>
              {shop.mapsUrl && (
                <a href={shop.mapsUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="Directions">
                  <Navigation size={16} />
                </a>
              )}
            </button>
          ))}
          {ready && !list.length && !error && <p className="muted shops-empty">No branches match that search.</p>}
        </aside>
      </div>
    </div>
  );
}

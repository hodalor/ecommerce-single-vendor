import { useState } from 'react';

const OTHER = '__other__';

export function deliveryMode(zones, region, city) {
  const key = String(city || '').trim().toLowerCase();
  const regionKey = String(region || '').trim().toLowerCase();
  if (!key) return null;
  const matches = (zones || []).filter((z) => z.city?.trim().toLowerCase() === key);
  const regional = matches.filter((z) => !z.region || z.region.trim().toLowerCase() === regionKey);
  const mode = (regional[0] || matches[0])?.mode;
  if (mode === 'off' || mode === 'free') return mode;
  return 'paid';
}

export default function LocationFields({ locations = [], zones = [], region, city, onChange }) {
  const towns = locations.find((g) => g.region === region)?.towns || [];
  const listed = towns.some((t) => t.toLowerCase() === String(city || '').trim().toLowerCase());
  const [pickingOther, setPickingOther] = useState(false);
  const isOther = pickingOther || (towns.length > 0 && Boolean(city) && !listed);
  const mode = deliveryMode(zones, region, city);

  const setRegion = (next) => {
    const nextTowns = locations.find((g) => g.region === next)?.towns || [];
    const stillListed = nextTowns.some((t) => t.toLowerCase() === String(city || '').trim().toLowerCase());
    setPickingOther(!stillListed && Boolean(city));
    onChange({ region: next, city: stillListed || !city ? city : city });
  };

  return (
    <>
      <label className="field">
        <span>Region</span>
        <select required value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">Select a region</option>
          {locations.map((g) => <option key={g.region}>{g.region}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Town</span>
        <select
          required={!isOther}
          value={isOther ? OTHER : (listed ? towns.find((t) => t.toLowerCase() === city.trim().toLowerCase()) : '')}
          onChange={(e) => {
            const value = e.target.value;
            if (value === OTHER) {
              setPickingOther(true);
              onChange({ region, city: listed ? '' : city });
              return;
            }
            setPickingOther(false);
            onChange({ region, city: value });
          }}
        >
          <option value="">Select a town</option>
          {towns.map((t) => <option key={t}>{t}</option>)}
          <option value={OTHER}>Other — my town is not listed</option>
        </select>
      </label>
      {isOther && (
        <label className="field span-2">
          <span>Type your town</span>
          <input required placeholder="Town or city" value={listed ? '' : city} onChange={(e) => onChange({ region, city: e.target.value })} />
        </label>
      )}
      {city && mode === 'free' && <p className="muted small span-2">This town qualifies for free delivery once your order reaches the free-delivery amount.</p>}
      {city && mode === 'paid' && <p className="muted small span-2">Paid delivery applies to this town.</p>}
      {city && mode === 'off' && <p className="muted small span-2" style={{ color: 'var(--danger)' }}>We do not deliver to this town.</p>}
    </>
  );
}

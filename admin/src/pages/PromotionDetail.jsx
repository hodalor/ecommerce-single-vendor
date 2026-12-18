import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Layers, Minus, Pencil, Plus, RefreshCw, Search, Trash2, TriangleAlert, X,
} from 'lucide-react';
import { api, formatPrice, FALLBACK_IMG } from '../lib/api';
import { PageHeader, Modal, Empty } from '../components/ui';
import ImageUploader from '../components/ImageUploader';
import { PromotionModal, promoDates, promoState } from './Promotions';

export default function PromotionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [editingPromo, setEditingPromo] = useState(false);
  const [comboModal, setComboModal] = useState(null);
  const [productModal, setProductModal] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  const load = () => api(`/admin/promotions/${id}`).then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <div className="alert">{error}</div>;
  if (!data) return <div className="skeleton tall" />;
  const { promotion, combos, products = [] } = data;
  const st = promoState(promotion);

  const togglePromo = async () => {
    await api(`/admin/promotions/${id}`, { method: 'PATCH', body: { isActive: !promotion.isActive } });
    load();
  };
  const removePromo = async () => {
    if (!confirm(`Delete "${promotion.name}" and all of its combos/products? Past orders are not affected.`)) return;
    await api(`/admin/promotions/${id}`, { method: 'DELETE' });
    navigate('/promotions');
  };
  const comboAction = async (combo, action) => {
    setBusy(combo._id);
    setError('');
    try {
      if (action === 'toggle') await api(`/admin/combos/${combo._id}`, { method: 'PATCH', body: { isActive: !combo.isActive } });
      if (action === 'collage') await api(`/admin/combos/${combo._id}/collage`, { method: 'POST' });
      if (action === 'delete') {
        if (!confirm(`Delete the combo "${combo.name}"?`)) return;
        await api(`/admin/combos/${combo._id}`, { method: 'DELETE' });
      }
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };
  const productAction = async (deal, action) => {
    setBusy(deal._id);
    setError('');
    try {
      if (action === 'toggle') await api(`/admin/promo-products/${deal._id}`, { method: 'PATCH', body: { isActive: !deal.isActive } });
      if (action === 'delete') {
        if (!confirm(`Remove "${deal.product?.name || 'product'}" from this promotion?`)) return;
        await api(`/admin/promo-products/${deal._id}`, { method: 'DELETE' });
      }
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Link to="/promotions" className="back"><ArrowLeft size={16} /> Promotions</Link>
      <PageHeader
        title={promotion.name}
        subtitle={`${promoDates(promotion)}${promotion.description ? ` · ${promotion.description}` : ''}`}
        actions={
          <>
            <button className="btn btn-outline danger" onClick={removePromo}><Trash2 size={16} /></button>
            <button className="btn btn-outline" onClick={() => setEditingPromo(true)}><Pencil size={16} /> Edit</button>
            <label className="toggle boxed">
              <input type="checkbox" checked={promotion.isActive} onChange={togglePromo} />
              <span>{promotion.isActive ? 'Promotion on' : 'Promotion off'}</span>
            </label>
          </>
        }
      />

      {st.key !== 'live' && (
        <div className="alert info">
          {st.key === 'off' && 'This promotion is switched off, so none of its deals show on the store. Switch it on when you are ready.'}
          {st.key === 'scheduled' && 'This promotion has not started yet. The header shows “Starts in”. Active products and combos appear on the store when it starts.'}
          {st.key === 'ended' && 'This promotion has ended, so its deals are hidden from the store.'}
        </div>
      )}
      {error && <div className="alert">{error}</div>}

      <div className="panel-head padded flat">
        <h3>Promo products <span className="muted">({products.length})</span></h3>
        <button className="btn btn-outline" onClick={() => setProductModal({})}><Plus size={16} /> Add product</button>
      </div>
      {products.length === 0 ? (
        <div className="panel">
          <Empty
            icon={Layers}
            title="No single products yet"
            text="Add a product with a reduced promo price. The original catalog price stays visible as the compare-at price on the store."
            action={<button className="btn btn-primary" onClick={() => setProductModal({})}><Plus size={16} /> Add product</button>}
          />
        </div>
      ) : (
        <div className="combo-grid">
          {products.map((d) => (
            <div key={d._id} className={`combo-card ${d.available ? '' : 'dim'}`}>
              <div className="combo-media">
                <img src={d.product?.images?.[0] || FALLBACK_IMG} alt="" onError={(e) => (e.currentTarget.src = FALLBACK_IMG)} />
                <span className={`status ${d.available ? 'status-active' : d.isActive ? 'status-draft' : 'status-draft'}`}>
                  {d.available ? 'Live on store' : d.isActive ? 'Waiting for promotion' : 'Inactive'}
                </span>
                {d.savings > 0 && <span className="save-badge">Save {formatPrice(d.savings)}</span>}
              </div>
              <div className="combo-body">
                <strong>{d.product?.name || 'Deleted product'}</strong>
                <div className="combo-prices">
                  <div><span>Promo price</span><b>{formatPrice(d.promoPrice)}</b></div>
                  <div><span>Original</span><s>{formatPrice(d.originalPrice)}</s></div>
                </div>
                <div className="combo-actions">
                  <label className="toggle">
                    <input type="checkbox" checked={d.isActive} disabled={busy === d._id} onChange={() => productAction(d, 'toggle')} />
                    <span>{d.isActive ? 'Active' : 'Activate'}</span>
                  </label>
                  <div>
                    <button className="icon-btn" title="Edit" onClick={() => setProductModal(d)}><Pencil size={16} /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => productAction(d, 'delete')}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="panel-head padded flat">
        <h3>Combos <span className="muted">({combos.length})</span></h3>
        <button className="btn btn-primary" onClick={() => setComboModal({})}><Plus size={16} /> New combo</button>
      </div>

      {combos.length === 0 ? (
        <div className="panel">
          <Empty
            icon={Layers}
            title="No combos yet"
            text="Pick products that are in stock, set how many of each go into the combo, and give it one price. A collage image is created for you."
            action={<button className="btn btn-primary" onClick={() => setComboModal({})}><Plus size={16} /> New combo</button>}
          />
        </div>
      ) : (
        <div className="combo-grid">
          {combos.map((c) => (
            <div key={c._id} className={`combo-card ${c.available ? '' : 'dim'}`}>
              <div className="combo-media">
                <img src={c.image || FALLBACK_IMG} alt="" onError={(e) => (e.currentTarget.src = FALLBACK_IMG)} />
                <span className={`status ${c.available ? 'status-active' : c.isActive && !c.inStock ? 'status-cancelled' : 'status-draft'}`}>
                  {c.available ? 'Live on store' : c.isActive && !c.inStock ? 'Paused: stock' : c.isActive ? 'Waiting for promotion' : 'Inactive'}
                </span>
                {c.savings > 0 && <span className="save-badge">Save {formatPrice(c.savings)}</span>}
              </div>
              <div className="combo-body">
                <strong>{c.name}</strong>
                <ul className="combo-items">
                  {c.items.map((i, k) => (
                    <li key={k}>
                      <span className="qty">{i.quantity}×</span>
                      <span className="name">{i.product?.name || 'Deleted product'}</span>
                      {i.product && (
                        <span className={`stock ${i.product.stock < i.quantity ? 'red' : i.product.stock < i.quantity * 3 ? 'amber' : 'muted'}`}>
                          {i.product.stock} in stock
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {c.problems.length > 0 && (
                  <div className="combo-problem"><TriangleAlert size={14} /> {c.problems.join(' · ')}</div>
                )}
                <div className="combo-prices">
                  <div><span>Combo price</span><b>{formatPrice(c.price)}</b></div>
                  <div><span>Bought separately</span><s>{formatPrice(c.regularPrice)}</s></div>
                  <div><span>Cost</span><b>{formatPrice(c.costPrice)}</b></div>
                  <div><span>Profit</span><b className={c.profit < 0 ? 'red' : 'green'}>{formatPrice(c.profit)}</b></div>
                </div>
                <div className="combo-sales">
                  <span><b>{c.sales.units}</b> sold</span>
                  <span>{formatPrice(c.sales.revenue)} revenue</span>
                  <span>Can sell <b>{c.maxQuantity}</b> more</span>
                </div>
                <div className="combo-actions">
                  <label className="toggle">
                    <input type="checkbox" checked={c.isActive} disabled={busy === c._id} onChange={() => comboAction(c, 'toggle')} />
                    <span>{c.isActive ? 'Active' : 'Activate'}</span>
                  </label>
                  <div>
                    <button className="icon-btn" title="Regenerate collage" disabled={busy === c._id} onClick={() => comboAction(c, 'collage')}><RefreshCw size={16} className={busy === c._id ? 'spin' : ''} /></button>
                    <button className="icon-btn" title="Edit" onClick={() => setComboModal(c)}><Pencil size={16} /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => comboAction(c, 'delete')}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingPromo && (
        <PromotionModal promotion={promotion} onClose={() => setEditingPromo(false)} onSaved={() => { setEditingPromo(false); load(); }} />
      )}
      {comboModal && (
        <ComboModal promotionId={id} combo={comboModal._id ? comboModal : null} onClose={() => setComboModal(null)} onSaved={() => { setComboModal(null); load(); }} />
      )}
      {productModal && (
        <PromoProductModal
          promotionId={id}
          deal={productModal._id ? productModal : null}
          onClose={() => setProductModal(null)}
          onSaved={() => { setProductModal(null); load(); }}
        />
      )}
    </>
  );
}

function PromoProductModal({ promotionId, deal, onClose, onSaved }) {
  const [picked, setPicked] = useState(deal?.product || null);
  const [promoPrice, setPromoPrice] = useState(deal?.promoPrice ?? '');
  const [isActive, setIsActive] = useState(deal?.isActive ?? true);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api('/products', { params: { q, status: 'active', inStock: 'true', limit: 8, sort: 'newest' } }).then((d) => setResults(d.products));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const submit = async (e) => {
    e.preventDefault();
    if (!picked) return setError('Pick a product');
    const price = Number(promoPrice);
    if (!Number.isFinite(price) || price < 0) return setError('Set a promo price');
    setSaving(true);
    setError('');
    const body = { product: picked._id, promoPrice: price, isActive };
    try {
      if (deal) await api(`/admin/promo-products/${deal._id}`, { method: 'PATCH', body });
      else await api(`/admin/promotions/${promotionId}/products`, { method: 'POST', body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={deal ? 'Edit promo product' : 'Add product on promo'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="promo-product-form" disabled={saving}>{saving ? 'Saving…' : deal ? 'Save' : 'Add product'}</button>
        </>
      }
    >
      <form id="promo-product-form" onSubmit={submit}>
        {error && <div className="alert">{error}</div>}
        {!deal && (
          <>
            <p className="field-label">1. Pick a product</p>
            <div className="search">
              <Search size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" />
            </div>
            <div className="picker">
              {results.map((r) => (
                <button type="button" key={r._id} className={`picker-row ${picked?._id === r._id ? 'picked' : ''}`} onClick={() => { setPicked(r); if (promoPrice === '') setPromoPrice(String(Math.round(r.price * 0.9))); }}>
                  <img src={r.images?.[0] || FALLBACK_IMG} alt="" />
                  <div>
                    <strong>{r.name}</strong>
                    <span>{formatPrice(r.price)} · {r.stock} in stock</span>
                  </div>
                  {picked?._id === r._id ? <span className="pill pill-green">Selected</span> : <Plus size={16} />}
                </button>
              ))}
            </div>
          </>
        )}
        {picked && (
          <div className="combo-summary" style={{ marginBottom: 12 }}>
            <div><span>Product</span><b>{picked.name}</b></div>
            <div><span>Original price</span><b>{formatPrice(picked.price)}</b></div>
          </div>
        )}
        <label className="field"><span>Promo price (GH₵)</span><input type="number" min="0" step="0.01" required value={promoPrice} onChange={(e) => setPromoPrice(e.target.value)} /></label>
        <label className="toggle"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /><span>Active: show while the promotion is live</span></label>
      </form>
    </Modal>
  );
}

function ComboModal({ promotionId, combo, onClose, onSaved }) {
  const [name, setName] = useState(combo?.name || '');
  const [description, setDescription] = useState(combo?.description || '');
  const [price, setPrice] = useState(combo?.price ?? '');
  const [isActive, setIsActive] = useState(combo?.isActive ?? true);
  const [customImage, setCustomImage] = useState(combo?.imageIsCustom ? combo.image : '');
  const [lines, setLines] = useState(() =>
    (combo?.items || []).filter((i) => i.product).map((i) => ({ product: i.product, quantity: i.quantity }))
  );
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api('/products', { params: { q, status: 'active', inStock: 'true', limit: 8, sort: 'newest' } }).then((d) => setResults(d.products));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const totals = useMemo(() => {
    const regular = lines.reduce((s, l) => s + l.product.price * l.quantity, 0);
    const cost = lines.reduce((s, l) => s + (l.product.costPrice || 0) * l.quantity, 0);
    const max = lines.length ? Math.min(...lines.map((l) => Math.floor(l.product.stock / l.quantity))) : 0;
    return { regular, cost, max };
  }, [lines]);
  const p = Number(price) || 0;
  const profit = p - totals.cost;
  const margin = p ? (profit / p) * 100 : 0;

  const add = (product) => {
    if (lines.some((l) => l.product._id === product._id)) return;
    setLines([...lines, { product, quantity: 1 }]);
  };
  const setQty = (i, qty) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, quantity: Math.max(1, Math.min(l.product.stock || 1, qty)) } : l)));

  const autoName = () => lines.map((l) => (l.quantity > 1 ? `${l.quantity}× ` : '') + l.product.name.split(' ').slice(0, 3).join(' ')).join(' + ');

  const submit = async (e) => {
    e.preventDefault();
    if (!lines.length) return setError('Add at least one product');
    if (!p) return setError('Set the combo price');
    setSaving(true);
    setError('');
    const body = {
      name: name.trim() || autoName(),
      description,
      price: p,
      isActive,
      image: customImage || (combo?.imageIsCustom ? '' : undefined),
      items: lines.map((l) => ({ product: l.product._id, quantity: l.quantity })),
    };
    try {
      if (combo) await api(`/admin/combos/${combo._id}`, { method: 'PATCH', body });
      else await api(`/admin/promotions/${promotionId}/combos`, { method: 'POST', body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      wide
      title={combo ? 'Edit combo' : 'New combo'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="combo-form" disabled={saving}>{saving ? (customImage ? 'Saving…' : 'Building collage…') : combo ? 'Save combo' : 'Create combo'}</button>
        </>
      }
    >
      <form id="combo-form" onSubmit={submit} className="combo-form">
        <div>
          <p className="field-label">1. Pick products <em className="muted">(only products in stock are listed)</em></p>
          <div className="search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products by name, brand or SKU" />
          </div>
          <div className="picker">
            {results.map((r) => {
              const picked = lines.some((l) => l.product._id === r._id);
              return (
                <button type="button" key={r._id} className={`picker-row ${picked ? 'picked' : ''}`} onClick={() => add(r)} disabled={picked}>
                  <img src={r.images?.[0] || FALLBACK_IMG} alt="" />
                  <div>
                    <strong>{r.name}</strong>
                    <span>{formatPrice(r.price)} · {r.stock} in stock</span>
                  </div>
                  {picked ? <span className="pill pill-green">Added</span> : <Plus size={16} />}
                </button>
              );
            })}
            {results.length === 0 && <p className="muted small pad">No products in stock match “{q}”.</p>}
          </div>
        </div>

        <div>
          <p className="field-label">2. Quantity of each product per combo</p>
          {lines.length === 0 && <div className="dashed">Products you pick appear here.</div>}
          {lines.map((l, i) => (
            <div key={l.product._id} className="combo-line">
              <img src={l.product.images?.[0] || FALLBACK_IMG} alt="" />
              <div className="combo-line-info">
                <strong>{l.product.name}</strong>
                <span>{formatPrice(l.product.price)} each · {l.product.stock} in stock</span>
              </div>
              <div className="qty-stepper">
                <button type="button" onClick={() => setQty(i, l.quantity - 1)}><Minus size={14} /></button>
                <input type="number" min="1" value={l.quantity} onChange={(e) => setQty(i, parseInt(e.target.value, 10) || 1)} />
                <button type="button" onClick={() => setQty(i, l.quantity + 1)}><Plus size={14} /></button>
              </div>
              <button type="button" className="icon-btn danger" onClick={() => setLines(lines.filter((_, j) => j !== i))}><X size={16} /></button>
            </div>
          ))}
          {lines.length > 0 && (
            <p className="muted small">
              Each combo sold deducts these quantities from stock. With current stock you can sell <b>{totals.max}</b> combo{totals.max === 1 ? '' : 's'}.
            </p>
          )}

          <p className="field-label mt">3. Price & details</p>
          <div className="form-row">
            <label className="field"><span>Combo selling price (GH₵)</span><input type="number" min="0" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder={totals.regular ? String(Math.round(totals.regular * 0.9)) : ''} /></label>
            <label className="field"><span>Name <em>(optional)</em></span><input value={name} onChange={(e) => setName(e.target.value)} placeholder={lines.length ? autoName() : 'e.g. iPhone 12 + Power bank'} /></label>
          </div>
          <div className="combo-summary">
            <div><span>Bought separately</span><b>{formatPrice(totals.regular)}</b></div>
            <div><span>Customer saves</span><b className="green">{formatPrice(Math.max(0, totals.regular - p))}</b></div>
            <div><span>Your cost</span><b>{formatPrice(totals.cost)}</b></div>
            <div><span>Profit per combo</span><b className={profit < 0 ? 'red' : 'green'}>{formatPrice(profit)} {p > 0 && <em>({margin.toFixed(1)}%)</em>}</b></div>
          </div>
          {p > 0 && profit < 0 && <div className="alert"><TriangleAlert size={15} /> This price is below your cost. You'll lose {formatPrice(-profit)} on every combo sold.</div>}
          {p > totals.regular && totals.regular > 0 && <div className="alert info">The combo costs more than buying the products separately.</div>}

          <label className="field"><span>Description <em>(optional)</em></span><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Perfect festive gift" /></label>
          <div className="field">
            <span>Image <em>(leave empty to auto-generate a collage from the product photos)</em></span>
            <ImageUploader aspect="square-sm" folder="promotions" value={customImage} onChange={setCustomImage} />
          </div>
          <label className="toggle"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /><span>Active: show on the store while the promotion is live</span></label>
        </div>
      </form>
    </Modal>
  );
}

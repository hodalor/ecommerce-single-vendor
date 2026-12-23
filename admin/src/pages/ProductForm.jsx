import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, X } from 'lucide-react';
import { api, formatPrice } from '../lib/api';
import { PageHeader } from '../components/ui';
import { categoryPath, childCategories, topCategories } from '../lib/categoryTree';
import ImageUploader from '../components/ImageUploader';

const EMPTY = {
  name: '', brand: '', sku: '', category: '', description: '', price: '', compareAtPrice: '', costPrice: '',
  stock: 0, lowStockThreshold: 5, condition: 'new', warranty: '', status: 'active', isFeatured: false,
  isFlashDeal: false, images: [], highlights: [], specs: [], tags: [],
  returns: { enabled: false, days: 7 },
};

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [highlight, setHighlight] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/categories', { params: { all: true } }).then((d) => {
      setCategories(d.categories);
      if (!isEdit) {
        const first = topCategories(d.categories)[0] || d.categories[0];
        if (first) setForm((f) => ({ ...f, category: f.category || first._id }));
      }
    });
    api('/products/brands').then((d) => setBrands(d.brands || [])).catch(() => {});
    if (isEdit) {
      api(`/products/${id}`).then(({ product }) =>
        setForm({ ...EMPTY, ...product, category: product.category?._id || product.category, compareAtPrice: product.compareAtPrice ?? '' })
      );
    }
  }, [id, isEdit]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const margin = form.price && form.costPrice ? ((form.price - form.costPrice) / form.price) * 100 : null;

  const addHighlight = () => {
    if (!highlight.trim()) return;
    setForm({ ...form, highlights: [...form.highlights, highlight.trim()] });
    setHighlight('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      ...form,
      price: Number(form.price),
      costPrice: Number(form.costPrice) || 0,
      compareAtPrice: form.compareAtPrice === '' || form.compareAtPrice === null ? null : Number(form.compareAtPrice),
      stock: Number(form.stock),
      lowStockThreshold: Number(form.lowStockThreshold),
      specs: form.specs.filter((s) => s.key && s.value),
      sku: form.sku || undefined,
      returns: {
        enabled: Boolean(form.returns?.enabled),
        days: form.returns?.enabled ? Math.max(1, Number(form.returns.days) || 7) : 0,
      },
    };
    ['_id', 'id', 'slug', 'createdAt', 'updatedAt', '__v', 'discountPercent', 'inStock', 'soldCount', 'rating', 'reviewCount'].forEach((k) => delete payload[k]);
    try {
      if (isEdit) await api(`/admin/products/${id}`, { method: 'PATCH', body: payload });
      else await api('/admin/products', { method: 'POST', body: payload });
      navigate('/products');
    } catch (err) {
      setError(err.details ? Object.values(err.details).join(', ') : err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Link to="/products" className="back"><ArrowLeft size={16} /> Products</Link>
      <PageHeader
        title={isEdit ? 'Edit product' : 'New product'}
        actions={
          <>
            <Link to="/products" className="btn btn-outline">Cancel</Link>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish product'}</button>
          </>
        }
      />
      {error && <div className="alert">{error}</div>}

      <div className="form-layout">
        <div className="stack">
          <section className="panel">
            <h3>Basic information</h3>
            <label className="field"><span>Product name</span><input required value={form.name} onChange={set('name')} placeholder="e.g. iPhone 15 Pro Max 256GB" /></label>
            <div className="form-row">
              <label className="field">
                <span>Brand</span>
                {brands.length ? (
                  <select required value={form.brand} onChange={set('brand')}>
                    <option value="">Select a brand</option>
                    {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                    {form.brand && !brands.includes(form.brand) && <option value={form.brand}>{form.brand}</option>}
                  </select>
                ) : (
                  <input value={form.brand} onChange={set('brand')} placeholder="Add brands in Settings → Content first" />
                )}
              </label>
              <label className="field"><span>SKU</span><input value={form.sku || ''} onChange={set('sku')} placeholder="EBK-IP15PM-256" /></label>
            </div>
            <label className="field"><span>Description</span><textarea rows={5} value={form.description} onChange={set('description')} /></label>
            <div className="field">
              <span>Key highlights</span>
              <div className="inline-add">
                <input value={highlight} onChange={(e) => setHighlight(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addHighlight())} placeholder="e.g. 48MP Pro camera" />
                <button type="button" className="btn btn-outline" onClick={addHighlight}><Plus size={16} /></button>
              </div>
              <div className="tag-list">
                {form.highlights.map((h, i) => (
                  <span key={i} className="tag">{h}<button type="button" onClick={() => setForm({ ...form, highlights: form.highlights.filter((_, j) => j !== i) })}><X size={12} /></button></span>
                ))}
              </div>
            </div>
          </section>

          <section className="panel">
            <h3>Images</h3>
            <ImageUploader
              multiple
              folder="products"
              value={form.images}
              onChange={(images) => setForm((f) => ({ ...f, images }))}
              hint="JPG, PNG or WebP up to 8MB. Images are optimised automatically; the first image is the cover."
            />
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Specifications</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm({ ...form, specs: [...form.specs, { key: '', value: '' }] })}><Plus size={15} /> Add row</button>
            </div>
            {form.specs.length === 0 && <p className="muted small">e.g. Storage → 256GB, Display → 6.7" OLED</p>}
            {form.specs.map((s, i) => (
              <div key={i} className="spec-row">
                <input placeholder="Label" value={s.key} onChange={(e) => setForm({ ...form, specs: form.specs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                <input placeholder="Value" value={s.value} onChange={(e) => setForm({ ...form, specs: form.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                <button type="button" className="icon-btn danger" onClick={() => setForm({ ...form, specs: form.specs.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
              </div>
            ))}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <h3>Visibility</h3>
            <label className="field">
              <span>Status</span>
              <select value={form.status} onChange={set('status')}>
                <option value="active">Active — visible in store</option>
                <option value="draft">Draft — hidden</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <CategoryTrail
              categories={categories}
              value={form.category}
              onChange={(category) => setForm((f) => ({ ...f, category }))}
            />
            <label className="toggle"><input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} /><span>Featured on homepage</span></label>
            <label className="toggle"><input type="checkbox" checked={form.isFlashDeal} onChange={set('isFlashDeal')} /><span>Include in flash deals</span></label>
          </section>

          <section className="panel">
            <h3>Pricing</h3>
            <label className="field"><span>Selling price (GH₵)</span><input required type="number" min="0" step="0.01" value={form.price} onChange={set('price')} /></label>
            <label className="field"><span>Compare-at price <em>(was)</em></span><input type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={set('compareAtPrice')} /></label>
            <label className="field"><span>Cost price <em>(private)</em></span><input type="number" min="0" step="0.01" value={form.costPrice} onChange={set('costPrice')} /></label>
            {margin !== null && (
              <div className="margin">
                <span>Profit per unit</span>
                <strong>{formatPrice(form.price - form.costPrice)}</strong>
                <span className={margin >= 0 ? 'green' : 'red'}>{margin.toFixed(1)}% margin</span>
              </div>
            )}
          </section>

          <section className="panel">
            <h3>Inventory</h3>
            <div className="form-row">
              <label className="field"><span>Stock</span><input type="number" min="0" value={form.stock} onChange={set('stock')} /></label>
              <label className="field"><span>Low stock alert</span><input type="number" min="0" value={form.lowStockThreshold} onChange={set('lowStockThreshold')} /></label>
            </div>
            <label className="field">
              <span>Condition</span>
              <select value={form.condition} onChange={set('condition')}>
                <option value="new">Brand new</option>
                <option value="refurbished">Refurbished</option>
                <option value="used">Used</option>
              </select>
            </label>
            <label className="field"><span>Warranty</span><input value={form.warranty || ''} onChange={set('warranty')} placeholder="1 year warranty" /></label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={Boolean(form.returns?.enabled)}
                onChange={(e) => setForm({ ...form, returns: { enabled: e.target.checked, days: form.returns?.days || 7 } })}
              />
              <span>Allow returns</span>
            </label>
            {form.returns?.enabled && (
              <label className="field">
                <span>Return window (days)</span>
                <input type="number" min="1" max="365" value={form.returns.days || 7} onChange={(e) => setForm({ ...form, returns: { ...form.returns, days: e.target.value } })} />
              </label>
            )}
            <p className="muted small">Returns are off by default. Turn them on only for items customers can send back.</p>
          </section>
        </div>
      </div>
    </form>
  );
}

function CategoryTrail({ categories, value, onChange }) {
  const path = categoryPath(categories, value);
  const levels = [];
  let options = topCategories(categories);
  for (let depth = 0; options.length; depth += 1) {
    const selected = path[depth]?._id || '';
    levels.push({ depth, options, selected });
    if (!selected) break;
    options = childCategories(categories, selected);
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      {levels.map((level) => (
        <label className="field" key={level.depth}>
          <span>{level.depth === 0 ? 'Category' : level.depth === 1 ? 'Subcategory' : 'More specific category'}</span>
          <select
            required={level.depth === 0}
            value={level.selected}
            onChange={(e) => onChange(e.target.value || path[level.depth - 1]?._id || '')}
          >
            <option value="">{level.depth === 0 ? 'Choose a category' : `Keep ${path[level.depth - 1]?.name || 'this category'}`}</option>
            {level.options.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
      ))}
      <p className="muted small">If a category has subcategories, the next list appears. Keep going until the last category is selected.</p>
    </div>
  );
}

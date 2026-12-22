import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Package, Pencil, Trash2, Star, Zap } from 'lucide-react';
import { api, formatPrice, FALLBACK_IMG, mediaUrl } from '../lib/api';
import { PageHeader, Status, Empty, Pagination } from '../components/ui';
import { categoryLabel, orderedCategories } from '../lib/categoryTree';

export default function Products() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ q: '', category: '', status: '', page: 1 });
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    api('/categories', { params: { all: true } }).then((d) => setCategories(d.categories));
  }, []);

  const load = () => api('/products', { params: { ...filters, limit: 15 } }).then(setData);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === q ? f : { ...f, q, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [q]);

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    await api(`/admin/products/${p._id}`, { method: 'DELETE' });
    load();
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={data ? `${data.total} products in your catalog` : 'Loading…'}
        actions={<Link to="/products/new" className="btn btn-primary"><Plus size={18} /> Add product</Link>}
      />

      <section className="panel flush">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input placeholder="Search by name, brand or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}>
            <option value="">All categories</option>
            {orderedCategories(categories).map((c) => <option key={c._id} value={c._id}>{categoryLabel(c, categories)}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {!data ? (
          <div className="skeleton tall" />
        ) : data.products.length === 0 ? (
          <Empty icon={Package} title="No products found" text="Add your first product to start selling." action={<Link to="/products/new" className="btn btn-primary">Add product</Link>} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Product</th><th>Category</th><th className="right">Price</th><th className="right">Cost</th><th className="right">Stock</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p._id} className="clickable" onClick={() => navigate(`/products/${p._id}`)}>
                    <td>
                      <div className="product-cell">
                        <img src={mediaUrl(p.images?.[0]) || FALLBACK_IMG} alt="" />
                        <div>
                          <strong>{p.name}</strong>
                          <span>
                            {p.brand}{p.sku && ` · ${p.sku}`}
                            {p.isFeatured && <Star size={12} className="amber" fill="currentColor" />}
                            {p.isFlashDeal && <Zap size={12} className="red" fill="currentColor" />}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="muted">{p.category?.name}</td>
                    <td className="right strong">{formatPrice(p.price)}</td>
                    <td className="right muted">{formatPrice(p.costPrice)}</td>
                    <td className="right">
                      <span className={`pill ${p.stock === 0 ? 'pill-red' : p.stock <= p.lowStockThreshold ? 'pill-amber' : 'pill-green'}`}>{p.stock}</span>
                    </td>
                    <td><Status value={p.status} /></td>
                    <td className="actions" onClick={(e) => e.stopPropagation()}>
                      <Link to={`/products/${p._id}`} className="icon-btn"><Pencil size={16} /></Link>
                      <button className="icon-btn danger" onClick={() => remove(p)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} onChange={(page) => setFilters({ ...filters, page })} />}
      </section>
    </>
  );
}

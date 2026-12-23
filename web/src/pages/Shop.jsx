import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, SlidersHorizontal, X, PackageSearch } from 'lucide-react';
import { api } from '../lib/api';
import { useCategories } from '../lib/useCategories';
import { categoryPath, categoryTree, childCategories } from '../lib/categoryTree';
import ProductCard, { ProductSkeleton } from '../components/ProductCard';

const SORTS = [
  ['newest', 'Newest'],
  ['featured', 'Featured first'],
  ['popular', 'Best selling'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
];

export default function Shop() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const [brands, setBrands] = useState([]);
  const [data, setData] = useState({ products: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const reloadCleared = useRef(false);
  const priceEditing = useRef(false);
  const [price, setPrice] = useState(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav?.type === 'reload') return { min: '', max: '' };
    return { min: params.get('minPrice') || '', max: params.get('maxPrice') || '' };
  });

  const category = categories.find((c) => c.slug === slug);
  const trail = categoryPath(categories, slug);
  const subcategories = category ? childCategories(categories, category._id) : [];
  const page = Number(params.get('page') || 1);
  const query = Object.fromEntries(params);

  useEffect(() => {
    api('/products/brands').then((d) => setBrands(d.brands)).catch(() => {});
  }, []);

  useEffect(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav?.type === 'reload' && !reloadCleared.current) {
      reloadCleared.current = true;
      setPrice({ min: '', max: '' });
      if (params.get('q') || params.get('minPrice') || params.get('maxPrice')) {
        const next = new URLSearchParams(params);
        ['q', 'minPrice', 'maxPrice', 'page'].forEach((key) => next.delete(key));
        setParams(next, { replace: true });
      }
      return;
    }
    if (priceEditing.current) return;
    setPrice({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  }, [params, setParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const min = price.min;
      const max = price.max;
      if ((params.get('minPrice') || '') === min && (params.get('maxPrice') || '') === max) return;
      update({ minPrice: min, maxPrice: max });
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [price.min, price.max]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api('/products', { params: { ...query, category: slug, sort: query.sort || (slug || query.featured ? 'featured' : 'newest'), limit: 12 } })
      .then((next) => { if (alive) setData(next); })
      .catch(() => { if (alive) setData({ products: [], total: 0, pages: 0 }); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, params.toString()]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  const title = params.get('q')
    ? `Results for “${params.get('q')}”`
    : category?.name
      || (params.get('flash') ? 'Flash deals'
        : params.get('featured') ? 'Featured picks'
          : params.get('brand') ? params.get('brand')
            : params.get('sort') === 'popular' ? 'Best selling'
              : 'All products');

  const activeChips = [
    params.get('brand') && ['brand', params.get('brand')],
    params.get('condition') && ['condition', params.get('condition')],
    params.get('inStock') && ['inStock', 'In stock'],
    (params.get('minPrice') || params.get('maxPrice')) && ['price', `GH₵${params.get('minPrice') || 0} – ${params.get('maxPrice') || '∞'}`],
  ].filter(Boolean);

  return (
    <div className="container shop">
      <nav className="crumbs">
        <Link to="/">Home</Link>
        {trail.length === 0 && (
          <>
            <ChevronRight size={14} />
            <span>{title}</span>
          </>
        )}
        {trail.map((item, index) => (
          <span key={item._id} className="crumb-step">
            <ChevronRight size={14} />
            {index === trail.length - 1 ? <span>{item.name}</span> : <Link to={`/c/${item.slug}`}>{item.name}</Link>}
          </span>
        ))}
      </nav>

      <div className="shop-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{loading ? 'Loading…' : `${data.total} product${data.total === 1 ? '' : 's'}`}</p>
        </div>
        <div className="shop-tools">
          <button className="btn btn-outline btn-sm show-md" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal size={16} /> Filters
          </button>
          <select value={params.get('sort') || (slug || params.get('featured') ? 'featured' : 'newest')} onChange={(e) => update({ sort: e.target.value })} className="select shop-sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      {subcategories.length > 0 && (
        <div className="subcat-trail">
          {subcategories.map((child) => (
            <Link key={child._id} to={`/c/${child.slug}`} className="chip">{child.name}</Link>
          ))}
        </div>
      )}

      <div className="shop-layout">
        <aside className={`filters ${filtersOpen ? 'open' : ''}`}>
          <div className="filters-head show-md">
            <strong>Filters</strong>
            <button className="icon-btn" onClick={() => setFiltersOpen(false)}><X size={20} /></button>
          </div>

          <div className="filter-group">
            <h4>Category</h4>
            <Link to={{ pathname: '/shop', search: params.get('q') ? `?q=${params.get('q')}` : '' }} className={`filter-link ${!slug ? 'active' : ''}`}>
              All categories
            </Link>
            <FilterCategories nodes={categoryTree(categories)} slug={slug} />
          </div>

          <div className="filter-group">
            <h4>Price (GH₵)</h4>
            <div className="price-range">
              <label>
                <span>Min</span>
                <input inputMode="numeric" placeholder="0" value={price.min} onFocus={() => { priceEditing.current = true; }} onBlur={() => { priceEditing.current = false; }} onChange={(e) => setPrice({ ...price, min: e.target.value.replace(/[^\d]/g, '') })} />
              </label>
              <label>
                <span>Max</span>
                <input inputMode="numeric" placeholder="Any" value={price.max} onFocus={() => { priceEditing.current = true; }} onBlur={() => { priceEditing.current = false; }} onChange={(e) => setPrice({ ...price, max: e.target.value.replace(/[^\d]/g, '') })} />
              </label>
            </div>
          </div>

          {brands.length > 0 && (
            <div className="filter-group">
              <h4>Brand</h4>
              <div className="chips">
                {brands.map((b) => (
                  <button
                    key={b}
                    className={`chip ${params.get('brand') === b ? 'active' : ''}`}
                    onClick={() => update({ brand: params.get('brand') === b ? '' : b })}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="filter-group">
            <h4>Condition</h4>
            <div className="chips">
              {['new', 'refurbished', 'used'].map((c) => (
                <button
                  key={c}
                  className={`chip ${params.get('condition') === c ? 'active' : ''}`}
                  onClick={() => update({ condition: params.get('condition') === c ? '' : c })}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <label className="check">
            <input type="checkbox" checked={params.get('inStock') === 'true'} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} />
            <span>In stock only</span>
          </label>
        </aside>

        <div className="shop-results">
          {activeChips.length > 0 && (
            <div className="active-filters">
              {activeChips.map(([key, label]) => (
                <button
                  key={key}
                  className="chip active"
                  onClick={() => update(key === 'price' ? { minPrice: '', maxPrice: '' } : { [key]: '' })}
                >
                  {label} <X size={13} />
                </button>
              ))}
              <button className="link-btn" onClick={() => setParams(params.get('q') ? { q: params.get('q') } : {})}>
                Clear all
              </button>
            </div>
          )}

          {!loading && data.products.length === 0 ? (
            <div className="empty">
              <PackageSearch size={44} strokeWidth={1.4} />
              <h3>No products found</h3>
              <p className="muted">Try a different search or remove some filters.</p>
              <Link to="/shop" className="btn btn-primary">Browse all products</Link>
            </div>
          ) : (
            <div className="product-grid">
              {loading
                ? Array.from({ length: 6 }, (_, i) => <ProductSkeleton key={i} />)
                : data.products.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          )}

          {data.pages > 1 && (
            <div className="pagination">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
                <button key={n} className={n === page ? 'active' : ''} onClick={() => update({ page: n > 1 ? n : '' })}>
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterCategories({ nodes, slug, depth = 0 }) {
  return nodes.map((category) => (
    <div key={category._id} className="filter-cat">
      <Link
        to={`/c/${category.slug}`}
        className={`filter-link ${depth ? 'filter-sub' : ''} ${slug === category.slug ? 'active' : ''}`}
        style={depth > 1 ? { paddingLeft: 10 + depth * 12 } : undefined}
      >
        {category.name}
        <span>{category.productCount}</span>
      </Link>
      {category.children?.length > 0 && <FilterCategories nodes={category.children} slug={slug} depth={depth + 1} />}
    </div>
  ));
}

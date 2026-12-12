import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { api } from '../lib/api';
import ProductCard, { ProductSkeleton } from '../components/ProductCard';

export default function Wishlist() {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/auth/wishlist').then((d) => setProducts(d.products || [])).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="container section">
      <h1>Wishlist</h1>
      {error && <p className="alert">{error}</p>}
      {!products && !error && (
        <div className="product-grid">{Array.from({ length: 5 }, (_, i) => <ProductSkeleton key={i} />)}</div>
      )}
      {products && products.length === 0 && (
        <div className="empty">
          <Heart size={40} />
          <h3>Nothing saved yet</h3>
          <p className="muted">Tap the heart on a product to keep it here.</p>
          <Link to="/shop" className="btn btn-primary">Browse products</Link>
        </div>
      )}
      {products && products.length > 0 && (
        <div className="product-grid">
          {products.map((product) => <ProductCard key={product._id} product={product} />)}
        </div>
      )}
    </div>
  );
}

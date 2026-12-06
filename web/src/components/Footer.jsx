import { Link } from 'react-router-dom';
import { useCategories } from '../lib/useCategories';

export default function Footer() {
  const categories = useCategories();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="brand brand-light">
            <img src="/logo.png" alt="EBK" />
            <span>EBK</span>
          </Link>
          <p>
            Genuine phones, laptops and electronics at honest prices. Delivered fast across Ghana, backed by real
            warranties and real people.
          </p>
          <div className="pay-badges">
            <span>MTN MoMo</span>
            <span>Telecel Cash</span>
            <span>Visa</span>
            <span>Mastercard</span>
          </div>
        </div>
        <div>
          <h4>Shop</h4>
          {categories.slice(0, 6).map((c) => (
            <Link key={c._id} to={`/c/${c.slug}`}>{c.name}</Link>
          ))}
        </div>
        <div>
          <h4>Help</h4>
          <Link to="/account">Track my order</Link>
          <a href="#">Delivery & returns</a>
          <a href="#">Warranty policy</a>
          <a href="#">FAQs</a>
        </div>
        <div>
          <h4>Contact</h4>
          <a href="tel:0300000000">030 000 0000</a>
          <a href="mailto:hello@ebk.com">hello@ebk.com</a>
          <span>Accra, Ghana</span>
          <span>Mon – Sat · 8am – 8pm</span>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} EBK. All rights reserved.</span>
        <span>Privacy · Terms</span>
      </div>
    </footer>
  );
}

import { Link } from 'react-router-dom';
import { useCategories } from '../lib/useCategories';
import { useSettings } from '../context/SettingsContext';

export default function Footer() {
  const categories = useCategories();
  const { settings, logo } = useSettings();
  const { branding, content } = settings;
  const f = content.footer || {};
  const methods = settings.payments.methods || [];

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="brand brand-light">
            <img src={logo} alt={branding.siteName} />
            <span>{branding.siteName}</span>
          </Link>
          <p>{f.about || branding.tagline}</p>
          {methods.length > 0 && (
            <div className="pay-badges">
              {methods.map((m) => <span key={m.key}>{m.label}</span>)}
            </div>
          )}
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
          <Link to="/shops">Our shops</Link>
          {content.pages?.map((p) => (
            <Link key={p.slug} to={`/pages/${p.slug}`}>{p.title}</Link>
          ))}
          {content.faqs?.length > 0 && <Link to="/faq">FAQs</Link>}
        </div>
        <div>
          <h4>Contact</h4>
          {f.phone && <a href={`tel:${f.phone.replace(/\s/g, '')}`}>{f.phone}</a>}
          {f.email && <a href={`mailto:${f.email}`}>{f.email}</a>}
          {f.address && <span>{f.address}</span>}
          {f.hours && <span>{f.hours}</span>}
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {branding.siteName}. All rights reserved.</span>
        <span>
          {content.pages?.find((p) => p.slug === 'privacy') && <Link to="/pages/privacy">Privacy</Link>}
          {content.pages?.find((p) => p.slug === 'terms') && <> · <Link to="/pages/terms">Terms</Link></>}
        </span>
      </div>
    </footer>
  );
}

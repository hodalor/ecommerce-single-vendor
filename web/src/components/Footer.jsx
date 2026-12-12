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
          <SocialLinks footer={f} />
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

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', path: 'M15 8h-2a1 1 0 0 0-1 1v2H10v3h2v7h3v-7h2.2l.8-3H15V9a1 1 0 0 1 1-1h1V5h-2z' },
  { key: 'instagram', label: 'Instagram', path: 'M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zm8 2H8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-4 2.5A3.5 3.5 0 1 1 8.5 12 3.5 3.5 0 0 1 12 8.5zm0 2A1.5 1.5 0 1 0 13.5 12 1.5 1.5 0 0 0 12 10.5zM17 7.8a1 1 0 1 1-1 1 1 1 0 0 1 1-1z' },
  { key: 'tiktok', label: 'TikTok', path: 'M14 4v9.2a2.8 2.8 0 1 1-2-2.7V7.6a5.2 5.2 0 0 0 3.2 1.1V6.2A3.2 3.2 0 0 1 14 4z' },
  { key: 'x', label: 'X', path: 'M6 5h3.2l2.6 3.6L15.2 5H18l-4.4 5.8L18.4 19h-3.2l-3-4.1L8.6 19H6l4.8-6.3z' },
];

function SocialLinks({ footer }) {
  const links = SOCIALS.filter((item) => String(footer?.[item.key] || '').trim());
  if (!links.length) return null;
  return (
    <div className="social-links">
      {links.map((item) => (
        <a key={item.key} href={footer[item.key]} target="_blank" rel="noreferrer" aria-label={item.label}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="currentColor" d={item.path} />
          </svg>
        </a>
      ))}
    </div>
  );
}

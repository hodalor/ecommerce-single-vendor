import { Link } from 'react-router-dom';
import { useCategories } from '../lib/useCategories';
import { topCategories } from '../lib/categoryTree';
import { useDealLinks } from '../lib/useDealLinks';
import { useSettings } from '../context/SettingsContext';

export default function Footer() {
  const categories = useCategories();
  const { settings, logo } = useSettings();
  const { showPromotions } = useDealLinks();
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
          <PlayBadge url={settings.apps?.androidUrl} />
          {methods.length > 0 && (
            <div className="pay-badges">
              {methods.map((m) => <span key={m.key}>{m.label}</span>)}
            </div>
          )}
        </div>
        <div>
          <h4>Shop</h4>
          {showPromotions && <Link to="/promotions">Promotions</Link>}
          {topCategories(categories).slice(0, 6).map((c) => (
            <Link key={c._id} to={`/c/${c.slug}`}>{c.name}</Link>
          ))}
        </div>
        <div>
          <h4>Help</h4>
          <Link to="/account">Track my order</Link>
          <Link to="/shops">Our shops</Link>
          {content.pages?.map((p) => (
            <Link key={p.slug} to={p.slug === 'privacy' ? '/privacy' : p.slug === 'terms' ? '/terms' : `/pages/${p.slug}`}>{p.title}</Link>
          ))}
          <Link to="/delete">Delete account</Link>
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
          <Link to="/privacy">Privacy</Link>
          {' · '}
          <Link to="/terms">Terms</Link>
          {' · '}
          <Link to="/delete">Delete account</Link>
        </span>
      </div>
    </footer>
  );
}

function externalUrl(raw, key) {
  let value = String(raw || '').trim();
  if (!value) return '';
  if (key === 'tiktok' && value.startsWith('@')) value = `www.tiktok.com/${value}`;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return `https:${value}`;
  return `https://${value.replace(/^\/+/, '')}`;
}

const PLAY_FALLBACK = 'https://play.google.com/store/apps/details?id=com.ebk.ebk';

function playUrl(raw) {
  const value = String(raw || '').trim();
  if (/^https?:\/\//i.test(value)) return value;
  return PLAY_FALLBACK;
}

function PlayBadge({ url }) {
  return (
    <a className="play-badge" href={playUrl(url)} target="_blank" rel="noreferrer" aria-label="Get it on Google Play">
      <svg viewBox="0 0 28 32" width="22" height="26" aria-hidden="true">
        <path fill="#00D2FF" d="M1.2 1.4C.5 2 .2 2.9.2 4.1v23.8c0 1.2.3 2.1 1 2.7l.2.1L14.7 16v-.2L1.4 1.3l-.2.1z" />
        <path fill="#FFD400" d="m19.2 20.5-4.5-4.5v-.2l4.5-4.5.1.1 5.3 3c1.5.9 1.5 2.3 0 3.1l-5.4 3z" />
        <path fill="#FF3A44" d="m19.3 20.4-4.6-4.6L1.2 30.6c.5.5 1.3.6 2.3.1l15.8-8.9z" />
        <path fill="#00F076" d="m19.3 11.6-15.8-9C2.5 2.1 1.7 2.2 1.2 2.7l13.5 13.5 4.6-4.6z" />
      </svg>
      <span>
        <small>GET IT ON</small>
        <strong>Google Play</strong>
      </span>
    </a>
  );
}

function SocialLinks({ footer }) {
  const links = [
    ['facebook', 'Facebook'],
    ['instagram', 'Instagram'],
    ['tiktok', 'TikTok'],
    ['x', 'X'],
    ['whatsappChannel', 'WhatsApp channel'],
  ].map(([key, label]) => ({ key, label, href: externalUrl(footer?.[key], key) })).filter((item) => item.href);
  if (!links.length) return null;
  return (
    <div className="social-links">
      {links.map((item) => (
        <a key={item.key} href={item.href} target="_blank" rel="noreferrer" aria-label={item.label}>
          <SocialMark name={item.key} />
        </a>
      ))}
    </div>
  );
}

function SocialMark({ name }) {
  if (name === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path fill="#fff" d="M13.4 18.5v-5.1h1.7l.3-1.9h-2v-1.2c0-.6.2-1 1-1h1.1V7.4c-.2 0-1-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.1H9v1.9h1.7v5.1h2.7z" />
      </svg>
    );
  }
  if (name === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <defs>
          <radialGradient id="ig" cx="30%" cy="110%" r="120%">
            <stop offset="0%" stopColor="#feda75" />
            <stop offset="40%" stopColor="#d62976" />
            <stop offset="100%" stopColor="#4f5bd5" />
          </radialGradient>
        </defs>
        <rect width="24" height="24" rx="6" fill="url(#ig)" />
        <rect x="6" y="6" width="12" height="12" rx="4" fill="none" stroke="#fff" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="3" fill="none" stroke="#fff" strokeWidth="1.6" />
        <circle cx="16.2" cy="7.8" r="0.9" fill="#fff" />
      </svg>
    );
  }
  if (name === 'whatsappChannel') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#25D366" />
        <path fill="#fff" d="M12.1 5.2A6.7 6.7 0 0 0 6.4 15l-.8 2.9 3-.8A6.7 6.7 0 1 0 12.1 5.2zm3.9 9.5c-.2.5-1 .9-1.4 1-.4 0-.8.2-2.6-.5-2.2-.9-3.6-3.1-3.7-3.3-.1-.2-.9-1.2-.9-2.3s.6-1.6.8-1.8c.2-.2.4-.3.6-.3h.4c.1 0 .3 0 .5.4l.7 1.7c.1.2 0 .3-.1.5l-.3.4c-.1.1-.3.3-.1.5.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.4.1.6-.1l.8-1c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.3 0 .2 0 .6-.2 1.1z" />
      </svg>
    );
  }
  if (name === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#111" />
        <path fill="#25F4EE" d="M13.2 5.2h1.6c.2 1.3.8 2.4 1.8 3.2.7.6 1.6 1 2.6 1.1v1.7c-1 0-2-.3-2.8-.9v5.1a4.4 4.4 0 1 1-4.4-4.4v1.8a2.6 2.6 0 1 0 2.6 2.6V5.2z" />
        <path fill="#FE2C55" d="M14 5.2h1.6c.2 1.3.8 2.4 1.8 3.2.7.6 1.6 1 2.6 1.1v1.7c-1 0-2-.3-2.8-.9v5.1a4.4 4.4 0 0 1-6.6 3.8 4.4 4.4 0 0 0 3.6.6 4.4 4.4 0 0 0 4.4-4.4V10.3c.8.6 1.8.9 2.8.9V9.5c-1-.1-1.9-.5-2.6-1.1-.9-.8-1.6-1.9-1.8-3.2z" />
        <path fill="#fff" d="M13.6 5.6h1.6c.2 1.2.8 2.2 1.7 3 .7.5 1.5.9 2.4 1v1.6c-.9 0-1.8-.3-2.6-.8v4.8a4 4 0 1 1-4-4v1.7a2.3 2.3 0 1 0 2.3 2.3V5.6z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#111" />
      <path fill="#fff" d="M14.3 11.1 18.6 6.4h-1l-3.7 4.1L10.8 6.4H7.2l4.5 6.2-4.5 5h1l3.9-4.3 3.1 4.3h3.6l-4.5-6.5zm-1.4 1.5-.4-.6-3.6-4.8h1.5l2.9 3.9.4.6 3.8 5h-1.5l-3.1-4.1z" />
    </svg>
  );
}

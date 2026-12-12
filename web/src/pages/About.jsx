import { Link } from 'react-router-dom';
import { Truck, ShieldCheck, Headphones, BadgeCheck, Heart, Users, Zap, Store } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useCategories } from '../lib/useCategories';

export default function About() {
  const { settings, logo } = useSettings();
  const categories = useCategories();
  const { branding, content } = settings;
  const about = content.aboutPage || {};
  const brands = (content.brands || []).filter((b) => b?.name);
  const customers = Number(settings.stats?.customers) || 0;
  const year = Number(about.since);
  const years = Number.isFinite(year) && year > 1900 ? Math.max(1, new Date().getFullYear() - year) : null;
  const valueIcons = [ShieldCheck, Users, Heart, Zap];

  return (
    <div className="about-page">
      <section className="about-intro">
        <div className="container">
          <img src={logo} alt="" />
          <p className="about-kicker">{branding.siteName}</p>
          <h1>{about.welcome || `Welcome to ${branding.siteName}`}</h1>
          <p className="about-lead">{branding.tagline}</p>
          <div className="about-chips">
            {categories.slice(0, 4).map((c) => (
              <Link key={c._id} to={`/c/${c.slug}`}>{c.name}</Link>
            ))}
          </div>
          <div className="about-cta">
            <Link to="/shop" className="btn about-btn-solid">Explore products</Link>
            <Link to="/shops" className="btn about-btn-ghost"><Store size={16} /> Our shops</Link>
          </div>
        </div>
      </section>

      <section className="container about-stats">
        <article>
          <strong>{years ? `${years}+` : about.since || '—'}</strong>
          <span>{years ? 'Years' : 'Established'}</span>
        </article>
        <article>
          <strong>{customers.toLocaleString()}</strong>
          <span>Registered customers</span>
        </article>
        <article>
          <strong>{brands.length}</strong>
          <span>Brands</span>
        </article>
        <article>
          <strong>Support</strong>
          <span>{content.footer?.hours || 'We answer the phone'}</span>
        </article>
      </section>

      <section className="container about-story">
        <div>
          <h2>What we sell</h2>
          <p>{content.footer?.about}</p>
          {content.footer?.address && <p className="muted">{content.footer.address}{about.since ? ` · Established ${about.since}` : ''}</p>}
        </div>
        <div className="about-cats">
          {categories.slice(0, 4).map((c) => (
            <Link key={c._id} to={`/c/${c.slug}`}>
              <strong>{c.name}</strong>
              <span>{c.productCount || 0} products</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container about-split">
        <article className="card about-mission">
          <span className="about-icon"><BadgeCheck size={18} /></span>
          <h2>Our mission</h2>
          <p>{about.mission}</p>
        </article>
        <article className="card about-vision">
          <span className="about-icon"><Zap size={18} /></span>
          <h2>Our vision</h2>
          <p>{about.vision}</p>
        </article>
      </section>

      {about.values?.length > 0 && (
        <section className="container">
          <h2 className="about-heading">What we stand for</h2>
          <div className="about-values">
            {about.values.map((item, i) => {
              const Icon = valueIcons[i % valueIcons.length];
              return (
                <article key={item.title} className={`card about-value tone-${i % 4}`}>
                  <span className="about-icon"><Icon size={18} /></span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="container about-why">
        <h2 className="about-heading">Why shop with us</h2>
        <div className="about-values">
          <article className="card about-value tone-0"><span className="about-icon"><Truck size={18} /></span><h3>Delivery you can check</h3><p>Free or paid depends on your town, and you see that before you pay.</p></article>
          <article className="card about-value tone-1"><span className="about-icon"><ShieldCheck size={18} /></span><h3>Genuine products</h3><p>Phones, laptops and electronics from authorised channels, with a warranty.</p></article>
          <article className="card about-value tone-2"><span className="about-icon"><BadgeCheck size={18} /></span><h3>Pay the way you want</h3><p>Mobile money, card, or pay on delivery where that option is on.</p></article>
          <article className="card about-value tone-3"><span className="about-icon"><Headphones size={18} /></span><h3>A person on the line</h3><p>{content.footer?.phone || 'Call the shop'} and we will help you track an order.</p></article>
        </div>
      </section>

      <section className="container about-brands">
        <h2 className="about-heading">Brands we carry</h2>
        {brands.length === 0 ? (
          <p className="muted">Brand logos added in the admin appear here.</p>
        ) : (
          <div className="about-brand-row">
            {brands.map((brand) => (
              <Link key={brand.name} to={brand.link || `/shop?brand=${encodeURIComponent(brand.name)}`} className="about-brand">
                {brand.logo ? <img src={brand.logo} alt={brand.name} /> : <span>{brand.name}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

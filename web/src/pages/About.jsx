import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, ShieldCheck, Truck } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

export default function About() {
  const { settings, logo } = useSettings();
  const { branding, content } = settings;
  const f = content.footer || {};

  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="container about-hero-inner">
          <img src={logo} alt="" />
          <div>
            <p className="about-kicker">{branding.siteName}</p>
            <h1>{branding.tagline || 'Genuine tech, delivered'}</h1>
            <p>{f.about || 'We sell genuine phones, laptops and electronics, and we stand behind every order.'}</p>
          </div>
        </div>
      </section>

      <div className="container about-grid">
        <section className="card">
          <h2>How we work</h2>
          <ul className="about-points">
            <li><ShieldCheck size={18} /> Products come from authorised channels, with a warranty on the box.</li>
            <li><Truck size={18} /> Delivery depends on your town. Some places are free, some are paid, and we say which before you pay.</li>
            <li><MapPin size={18} /> You can visit a branch, call, or open it in Google Maps from Our shops.</li>
          </ul>
          <Link to="/shops" className="btn btn-primary">See our shops</Link>
        </section>
        <section className="card about-contact">
          <h2>Talk to us</h2>
          {f.phone && <a href={`tel:${f.phone.replace(/\s/g, '')}`}><Phone size={16} /> {f.phone}</a>}
          {f.email && <a href={`mailto:${f.email}`}><Mail size={16} /> {f.email}</a>}
          {f.address && <p><MapPin size={16} /> {f.address}</p>}
          {f.hours && <p><Clock size={16} /> {f.hours}</p>}
          <Link to="/faq" className="link-arrow">Read the FAQs</Link>
        </section>
      </div>
    </div>
  );
}

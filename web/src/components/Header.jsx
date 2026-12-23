import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, User, Menu, X, Truck, Phone, LogOut, Package, MessageCircle, Heart, ShoppingBag, ChevronDown,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useCategories } from '../lib/useCategories';
import { api } from '../lib/api';
import { promoCountdown } from '../lib/promoHeader';
import { useDealLinks } from '../lib/useDealLinks';
import { categoryTree } from '../lib/categoryTree';
import CategoryIcon from './CategoryIcon';
import CartIcon from './CartIcon';

function dialHref(raw) {
  return `tel:${String(raw).replace(/[^\d+]/g, '')}`;
}

function whatsappHref(raw) {
  let digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `233${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

function contactNumbers(footer) {
  const phones = String(footer?.phone || '')
    .split(/[/|,]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const whatsapp = String(footer?.whatsapp || '').trim();
  return { phones, whatsapp };
}

function useHeaderPromo() {
  const [promo, setPromo] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let alive = true;
    const load = () =>
      api('/promotions/header')
        .then((d) => {
          if (alive) setPromo(d.promotion || null);
        })
        .catch(() => {
          if (alive) setPromo(null);
        });
    load();
    const refresh = setInterval(load, 60_000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(refresh);
      clearInterval(tick);
    };
  }, []);
  return promoCountdown(promo, now);
}

export default function Header() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const { settings, logo } = useSettings();
  const categories = useCategories();
  const menuCategories = categoryTree(categories);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const reloadCleared = useRef(false);
  const typing = useRef(false);
  const [q, setQ] = useState(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return nav?.type === 'reload' ? '' : (params.get('q') || '');
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [announceIndex, setAnnounceIndex] = useState(0);

  const contacts = contactNumbers(settings.content.footer);
  const phones = contacts.phones;
  const whatsapp = contacts.whatsapp || phones[0] || '';
  const announcements = settings.content.announcements?.length
    ? settings.content.announcements
    : [
        { icon: 'truck', text: `Free delivery on orders above GH₵${settings.store.freeDeliveryThreshold.toLocaleString()}` },
        { icon: 'shield', text: '100% genuine products with warranty' },
        { icon: 'phone', text: `Call to order: ${settings.content.footer.phone || '—'}` },
      ];
  const countdown = useHeaderPromo();
  const { showFlash, showPromotions } = useDealLinks();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (announcements.length < 2) return undefined;
    const ms = settings.content.announcementIntervalMs || 4000;
    const timer = setInterval(() => setAnnounceIndex((i) => (i + 1) % announcements.length), ms);
    return () => clearInterval(timer);
  }, [announcements.length, settings.content.announcementIntervalMs]);

  const line = announcements[announceIndex % announcements.length];
  const wished = user?.wishlist?.length || 0;

  useEffect(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav?.type === 'reload' && !reloadCleared.current) {
      reloadCleared.current = true;
      setQ('');
      if (params.get('q')) {
        const next = new URLSearchParams(params);
        next.delete('q');
        const search = next.toString();
        navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
      }
      return;
    }
    if (typing.current) return;
    setQ(params.get('q') || '');
  }, [params, location.pathname, navigate]);

  useEffect(() => {
    const term = q.trim();
    const current = params.get('q') || '';
    if (term === current) return undefined;
    const timer = setTimeout(() => {
      setMenuOpen(false);
      const onCatalog = location.pathname === '/shop' || location.pathname.startsWith('/c/');
      if (!term) {
        if (!onCatalog) return;
        const next = new URLSearchParams(params);
        next.delete('q');
        next.delete('page');
        const search = next.toString();
        navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
        return;
      }
      const next = onCatalog ? new URLSearchParams(params) : new URLSearchParams();
      next.set('q', term);
      next.delete('page');
      navigate({ pathname: onCatalog ? location.pathname : '/shop', search: `?${next.toString()}` });
    }, 280);
    return () => clearTimeout(timer);
  }, [q, params, location.pathname, navigate]);

  const goFlash = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    const jump = (left = 16) => {
      const el = document.getElementById('flash-deals');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (left > 0) {
        setTimeout(() => jump(left - 1), 150);
        return;
      }
      navigate('/shop?flash=true');
    };
    if (location.pathname === '/') {
      jump();
      return;
    }
    navigate('/#flash-deals');
  };

  return (
    <>
      <div className="site-head">
      <div className="topbar">
        <div className="topbar-band">
          <div className="topbar-left">
            <div className="topbar-announce">
              <span className="truck-lane" aria-hidden="true">
                <Truck size={16} className="truck-drive" />
              </span>
              {line && (
                <div className="topbar-rotator" aria-live="polite">
                  <span key={`${announceIndex}-${line.text}`}>{line.text}</span>
                </div>
              )}
            </div>
          </div>
          <div className="topbar-right">
            {countdown.show && (
              <div className="topbar-promo">
                {countdown.showCountdown && (
                  <Link to="/promotions" className="topbar-countdown" aria-label={`${countdown.label} ${countdown.name || 'promotion'}`}>
                    <em>{countdown.label}</em>
                    <b><span>{countdown.d}</span><small>D</small></b>
                    <b><span>{countdown.h}</span><small>H</small></b>
                    <b><span>{countdown.m}</span><small>M</small></b>
                    <b><span>{countdown.s}</span><small>S</small></b>
                  </Link>
                )}
                <Link to="/promotions" className="topbar-shop-now">
                  <ShoppingBag size={14} />
                  <span>Shop now</span>
                </Link>
              </div>
            )}
            {(phones.length > 0 || whatsapp) && (
              <div className="topbar-contacts">
                {phones.map((phone) => (
                  <a key={phone} className="contact-pill" href={dialHref(phone)} aria-label={`Call ${phone}`}>
                    <span className="contact-ring" aria-hidden="true"><Phone size={14} /></span>
                    <span className="contact-live contact-text">{phone}</span>
                  </a>
                ))}
                {whatsapp && (
                  <a className="contact-pill wa" href={whatsappHref(whatsapp)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${whatsapp}`}>
                    <span className="contact-ring" aria-hidden="true"><MessageCircle size={14} /></span>
                    <span className="wa-label contact-live contact-text">WhatsApp</span>
                    <span className="wa-number contact-live contact-text">{whatsapp}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container header-inner">
          <button className="icon-btn show-md" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>

          <Link to="/" className="brand">
            <img src={logo} alt={settings.branding.siteName} />
            <span>{settings.branding.siteName}</span>
          </Link>

          <form className="search" onSubmit={(e) => e.preventDefault()}>
            <Search size={18} className="search-icon" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => { typing.current = true; }}
              onBlur={() => { typing.current = false; }}
              placeholder="Search phones, laptops, accessories…"
              aria-label="Search products"
            />
          </form>

          <div className="mobile-deals show-md">
            {showFlash && (
              <a href="/#flash-deals" className="catbar-link deals" onClick={goFlash}>Flash deals</a>
            )}
            {showPromotions && (
              <Link to="/promotions" className="catbar-link deals">Promotions</Link>
            )}
          </div>

          <nav className="header-nav">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/shops">Shops</NavLink>
          </nav>

          <nav className="header-actions">
            <Link to={user ? '/wishlist' : '/login'} className="header-link wish-link" aria-label="Wishlist">
              <span className="cart-icon">
                <Heart size={20} fill={wished ? 'currentColor' : 'none'} />
                {wished > 0 && <span className="badge">{wished}</span>}
              </span>
            </Link>
            <Link to="/account" className="header-link track-link">
              <Package size={18} />
              <span>Track orders</span>
            </Link>
            {user ? (
              <div className="dropdown">
                <button className="header-link">
                  <User size={20} />
                  <span className="hide-sm">Hi, {user.name.split(' ')[0]}</span>
                </button>
                <div className="dropdown-menu">
                  <Link to="/account"><Package size={16} /> My orders</Link>
                  <button onClick={logout}><LogOut size={16} /> Sign out</button>
                </div>
              </div>
            ) : (
              <Link to="/login" className="header-link">
                <User size={20} />
                <span className="hide-sm">Sign in</span>
              </Link>
            )}
            <Link to="/cart" className="header-link cart-link">
              <span className="cart-icon">
                <CartIcon size={20} />
                {count > 0 && <span className="badge">{count}</span>}
              </span>
              <span className="hide-sm">Cart</span>
            </Link>
          </nav>
        </div>

        <div className="catbar hide-md">
          <div className="container catbar-inner">
            <NavLink to="/shop" end className="catbar-link">All products</NavLink>
            {menuCategories.map((c) => (
              <div key={c._id} className={`cat-menu ${c.children.length ? 'has-children' : ''}`}>
                <NavLink to={`/c/${c.slug}`} className="catbar-link">
                  <CategoryIcon name={c.icon} size={16} />
                  {c.name}
                  {c.children.length > 0 && <ChevronDown size={14} />}
                </NavLink>
                {c.children.length > 0 && (
                  <div className="cat-menu-panel">
                    <NavLink to={`/c/${c.slug}`} className="cat-menu-link">All {c.name}</NavLink>
                    {c.children.map((child) => (
                      <div key={child._id}>
                        <NavLink to={`/c/${child.slug}`} className="cat-menu-link">
                          <CategoryIcon name={child.icon} size={15} />
                          {child.name}
                        </NavLink>
                        {(child.children || []).map((grand) => (
                          <NavLink key={grand._id} to={`/c/${grand.slug}`} className="cat-menu-link cat-menu-grand">
                            {grand.name}
                          </NavLink>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="catbar-deals">
              {showFlash && (
                <a href="/#flash-deals" className="catbar-link deals" onClick={goFlash}>Flash deals</a>
              )}
              {showPromotions && (
                <Link to="/promotions" className="catbar-link deals">Promotions</Link>
              )}
            </div>
          </div>
        </div>
      </header>
      </div>

      <div className={`drawer ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)}>
        <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
          <div className="drawer-head">
            <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
              <img src={logo} alt={settings.branding.siteName} />
              <span>{settings.branding.siteName}</span>
            </Link>
            <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              <X size={22} />
            </button>
          </div>
          <Link to="/" className="drawer-link" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/about" className="drawer-link" onClick={() => setMenuOpen(false)}>About</Link>
          <Link to="/shops" className="drawer-link" onClick={() => setMenuOpen(false)}>Shops</Link>
          <Link to={user ? '/wishlist' : '/login'} className="drawer-link" onClick={() => setMenuOpen(false)}>Wishlist</Link>
          <p className="drawer-title">Shop by category</p>
          {menuCategories.map((c) => (
            <div key={c._id} className="drawer-cat">
              <Link to={`/c/${c.slug}`} className="drawer-link" onClick={() => setMenuOpen(false)}>
                <span className="drawer-icon"><CategoryIcon name={c.icon} size={18} /></span>
                {c.name}
              </Link>
              {c.children.map((child) => (
                <div key={child._id}>
                  <Link to={`/c/${child.slug}`} className="drawer-link drawer-sub" onClick={() => setMenuOpen(false)}>
                    {child.name}
                  </Link>
                  {(child.children || []).map((grand) => (
                    <Link key={grand._id} to={`/c/${grand.slug}`} className="drawer-link drawer-sub drawer-grand" onClick={() => setMenuOpen(false)}>
                      {grand.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          ))}
          {showFlash && (
            <a href="/#flash-deals" className="drawer-link deals" onClick={goFlash}>
              Flash deals
            </a>
          )}
          {showPromotions && (
            <Link to="/promotions" className="drawer-link deals" onClick={() => setMenuOpen(false)}>
              Promotions
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}

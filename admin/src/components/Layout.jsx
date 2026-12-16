import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, FolderTree, ShoppingCart, Users, Wallet, LogOut, Menu, ExternalLink, Gift, Settings, MapPin, UserCog, MessageSquare, Headset,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NoticeBell from './NoticeBell';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, any: ['dashboard.overview', 'dashboard.finance'] },
  { to: '/orders', label: 'Orders', icon: ShoppingCart, any: ['orders.view', 'orders.manage'] },
  { to: '/products', label: 'Products', icon: Package, any: ['products.view', 'products.manage'] },
  { to: '/categories', label: 'Categories', icon: FolderTree, any: ['categories.manage'] },
  { to: '/promotions', label: 'Promotions', icon: Gift, any: ['promotions.manage'] },
  { to: '/messages', label: 'Messages', icon: MessageSquare, any: ['promotions.manage'] },
  { to: '/support', label: 'Support', icon: Headset, any: ['support.inbox', 'support.manage'] },
  { to: '/customers', label: 'Customers', icon: Users, any: ['customers.view', 'customers.manage'] },
  { to: '/finance', label: 'Finance', icon: Wallet, any: ['finance.view', 'finance.manage'] },
  { to: '/shops', label: 'Shops', icon: MapPin, any: ['shops.manage'] },
];
const CONFIG_NAV = [{ to: '/settings', label: 'Settings', icon: Settings, any: ['settings.manage'] }];
const PEOPLE_NAV = [{ to: '/staff', label: 'Users', icon: UserCog, any: ['staff.manage'] }];
const STORE_URL = (import.meta.env.VITE_STORE_URL || (import.meta.env.DEV ? 'http://localhost:5175' : 'https://ebkenterprise.com')).replace(/\/$/, '');

export default function Layout() {
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const visible = (items) => items.filter((item) => item.any.some(can));
  const storeNav = visible(NAV);
  const configNav = visible(CONFIG_NAV);
  const peopleNav = visible(PEOPLE_NAV);
  const current = [...NAV, ...CONFIG_NAV, ...PEOPLE_NAV].find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="EBK" />
          <div>
            <strong>EBK</strong>
            <span>Admin console</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          {storeNav.length > 0 && <p className="nav-label">Store</p>}
          {storeNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link" onClick={() => setOpen(false)}>
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
          {configNav.length > 0 && <p className="nav-label">Configure</p>}
          {configNav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="nav-link" onClick={() => setOpen(false)}>
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
          {peopleNav.length > 0 && <p className="nav-label">People</p>}
          {peopleNav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="nav-link" onClick={() => setOpen(false)}>
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
        <a className="nav-link storefront" href={STORE_URL} target="_blank" rel="noreferrer">
          <ExternalLink size={18} /> View storefront
        </a>
        <div className="sidebar-user">
          <div className="avatar">{user.name[0]}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
            <span className="role-chip">{user.role}</span>
          </div>
          <button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={18} /></button>
        </div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="content">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <span className="topbar-title">{current?.label || 'EBK'}</span>
          <span className="topbar-date">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <NoticeBell />
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

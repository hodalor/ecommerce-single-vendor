import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Toast from './components/Toast';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import About from './pages/About';
import Wishlist from './pages/Wishlist';
import Account from './pages/Account';
import OrderDetail from './pages/OrderDetail';
import PaymentCallback from './pages/PaymentCallback';
import { FaqPage, PolicyPage, DeleteAccountPage } from './pages/ContentPage';
import Shops from './pages/Shops';
import Promotions from './pages/Promotions';
import NotFound from './pages/NotFound';
import SupportWidget from './components/SupportWidget';
import { useAuth } from './context/AuthContext';
import { useSettings } from './context/SettingsContext';

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="page-loader" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  const { pathname, hash } = useLocation();
  const { logo, settings } = useSettings();
  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      let tries = 0;
      let timer;
      const jump = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (tries++ < 16) timer = setTimeout(jump, 150);
      };
      jump();
      return () => clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);

  useEffect(() => {
    let link = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = logo;
  }, [logo]);

  const catalog = settings.store?.catalog || {};
  const catalogStyle = {
    '--grid-cols': String(catalog.gridColumnsDesktop || 5),
    '--card-title-size': `${catalog.cardTitleSizePx || 13.5}px`,
  };

  return (
    <div className="app" style={catalogStyle}>
      <Header />
      <main className="main page-enter" key={pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/c/:slug" element={<Shop />} />
          <Route path="/p/:slug" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/orders/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
          <Route path="/payment/callback" element={<RequireAuth><PaymentCallback /></RequireAuth>} />
          <Route path="/shops" element={<Shops />} />
          <Route path="/promotions" element={<Promotions />} />
          <Route path="/about" element={<About />} />
          <Route path="/wishlist" element={<RequireAuth><Wishlist /></RequireAuth>} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/privacy" element={<PolicyPage slug="privacy" />} />
          <Route path="/terms" element={<PolicyPage slug="terms" />} />
          <Route path="/t&c" element={<PolicyPage slug="terms" />} />
          <Route path="/delete" element={<DeleteAccountPage />} />
          <Route path="/pages/:slug" element={<PolicyPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <Toast />
      <SupportWidget />
      {settings.apps?.maintenanceMode && pathname !== '/checkout' && (
        <div className="maintenance-banner">{settings.apps.maintenanceMessage}</div>
      )}
    </div>
  );
}

import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductForm from './pages/ProductForm';
import Categories from './pages/Categories';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Customers from './pages/Customers';
import Finance from './pages/Finance';
import Promotions from './pages/Promotions';
import PromotionDetail from './pages/PromotionDetail';
import Settings from './pages/Settings';
import Shops from './pages/Shops';
import Staff from './pages/Staff';
import Messages from './pages/Messages';
import Support from './pages/Support';

const ACCESS = [
  ['/', ['dashboard.overview', 'dashboard.finance']],
  ['/orders', ['orders.view', 'orders.manage']],
  ['/products', ['products.view', 'products.manage']],
  ['/categories', ['categories.manage']],
  ['/promotions', ['promotions.manage']],
  ['/messages', ['promotions.manage']],
  ['/support', ['support.inbox', 'support.manage']],
  ['/customers', ['customers.view', 'customers.manage']],
  ['/finance', ['finance.view', 'finance.manage']],
  ['/shops', ['shops.manage']],
  ['/settings', ['settings.manage']],
  ['/staff', ['staff.manage']],
];

function firstAllowed(can) {
  return ACCESS.find(([, keys]) => keys.some(can))?.[0] || '/staff';
}

function Protected({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot"><img src="/logo.png" alt="" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Need({ any, children }) {
  const { can } = useAuth();
  if (!any.some(can)) return <Navigate to={firstAllowed(can)} replace />;
  return children;
}

function HomeRedirect() {
  const { can } = useAuth();
  return <Navigate to={firstAllowed(can)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Need any={['dashboard.overview', 'dashboard.finance']}><Dashboard /></Need>} />
        <Route path="products" element={<Need any={['products.view', 'products.manage']}><Products /></Need>} />
        <Route path="products/new" element={<Need any={['products.manage']}><ProductForm /></Need>} />
        <Route path="products/:id" element={<Need any={['products.view', 'products.manage']}><ProductForm /></Need>} />
        <Route path="categories" element={<Need any={['categories.manage']}><Categories /></Need>} />
        <Route path="promotions" element={<Need any={['promotions.manage']}><Promotions /></Need>} />
        <Route path="messages" element={<Need any={['promotions.manage']}><Messages /></Need>} />
        <Route path="support" element={<Need any={['support.inbox', 'support.manage']}><Support /></Need>} />
        <Route path="promotions/:id" element={<Need any={['promotions.manage']}><PromotionDetail /></Need>} />
        <Route path="orders" element={<Need any={['orders.view', 'orders.manage']}><Orders /></Need>} />
        <Route path="orders/:id" element={<Need any={['orders.view', 'orders.manage']}><OrderDetail /></Need>} />
        <Route path="customers" element={<Need any={['customers.view', 'customers.manage']}><Customers /></Need>} />
        <Route path="finance" element={<Need any={['finance.view', 'finance.manage']}><Finance /></Need>} />
        <Route path="shops" element={<Need any={['shops.manage']}><Shops /></Need>} />
        <Route path="settings" element={<Need any={['settings.manage']}><Settings /></Need>} />
        <Route path="staff" element={<Need any={['staff.manage']}><Staff /></Need>} />
        <Route path="*" element={<HomeRedirect />} />
      </Route>
    </Routes>
  );
}

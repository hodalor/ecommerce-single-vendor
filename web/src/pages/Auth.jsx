import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Truck, BadgeCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import LocationFields from '../components/LocationFields';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="container auth">
      <div className="auth-art">
        <img src="/logo.png" alt="EBK" />
        <h2>Shop smarter with EBK</h2>
        <ul>
          <li><ShieldCheck size={18} /> Genuine products, real warranties</li>
          <li><Truck size={18} /> Track every order to your door</li>
          <li><BadgeCheck size={18} /> Faster checkout with saved addresses</li>
        </ul>
      </div>
      <div className="auth-card card">
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function useRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => navigate(location.state?.from || '/', { replace: true });
}

export function Login() {
  const { login } = useAuth();
  const redirect = useRedirect();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      redirect();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to your account.">
      <form onSubmit={submit} className="stack">
        <label className="field">
          <span>Email</span>
          <input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth-switch">
        New to EBK? <Link to="/register" state={location.state}>Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const { settings } = useSettings();
  const zones = settings.store.deliveryZones || [];
  const locations = settings.store.locations || [];
  const redirect = useRedirect();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', region: '', city: '', street: '', landmark: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      redirect();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={submit} className="stack">
        <label className="field">
          <span>Full name</span>
          <input required autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label className="field">
          <span>Phone number</span>
          <input type="tel" autoComplete="tel" placeholder="024 000 0000" value={form.phone} onChange={set('phone')} />
        </label>
        <LocationFields
          locations={locations}
          zones={zones}
          region={form.region}
          city={form.city}
          onChange={(patch) => setForm({ ...form, ...patch })}
        />
        <label className="field">
          <span>Street address <em>(optional)</em></span>
          <input placeholder="House number, street or GhanaPost GPS" value={form.street} onChange={set('street')} />
        </label>
        <label className="field">
          <span>Landmark <em>(optional)</em></span>
          <input placeholder="You can add this later in your profile" value={form.landmark} onChange={set('landmark')} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={set('password')} />
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login" state={location.state}>Sign in</Link>
      </p>
    </AuthShell>
  );
}

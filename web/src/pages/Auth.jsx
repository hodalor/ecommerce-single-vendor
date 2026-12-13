import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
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
          <span>Email or phone</span>
          <input required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <p className="auth-switch" style={{ marginTop: -4 }}><Link to="/forgot-password">Forgot password?</Link></p>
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
  const { startSignup, confirmSignup, register, resendContact } = useAuth();
  const { settings } = useSettings();
  const zones = settings.store.deliveryZones || [];
  const locations = settings.store.locations || [];
  const redirect = useRedirect();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', region: '', city: '', street: '', landmark: '' });
  const [channel, setChannel] = useState('phone');
  const [step, setStep] = useState('contact');
  const [pending, setPending] = useState(null);
  const [signupToken, setSignupToken] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await startSignup(channel === 'email' ? { channel, email: form.email } : { channel, phone: form.phone });
      setPending({ channel: result.channel, target: result.phone || result.email });
      setStep('code');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const confirm = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await confirmSignup(pending.channel === 'email'
        ? { channel: 'email', email: pending.target, code }
        : { channel: 'phone', phone: pending.target, code });
      setSignupToken(result.signupToken);
      setStep('profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const finish = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({ ...form, signupToken });
      redirect();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const titles = {
    contact: ['Create your account', channel === 'email' ? 'Use your email. It only takes a minute.' : 'Use your phone number. It only takes a minute.'],
    code: [pending?.channel === 'email' ? 'Check your email' : 'Check your phone', `Enter the 6-digit code sent to ${pending?.target}.`],
    profile: ['Finish your account', 'Tell us where to deliver and choose a password.'],
  };

  return (
    <AuthShell title={titles[step][0]} subtitle={titles[step][1]}>
      {step === 'code' ? (
        <form onSubmit={confirm} className="stack">
          <label className="field">
            <span>6-digit code</span>
            <input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Checking…' : pending.channel === 'email' ? 'Verify email' : 'Verify phone'}</button>
          <button type="button" className="btn btn-outline btn-block" disabled={loading} onClick={() => resendContact(pending.channel === 'email' ? { channel: 'email', email: pending.target } : { channel: 'phone', phone: pending.target }).catch((err) => setError(err.message))}>Send the code again</button>
        </form>
      ) : step === 'contact' ? (
      <form onSubmit={submit} className="stack">
        {channel === 'phone' ? (
          <label className="field">
            <span>Phone number</span>
            <input type="tel" required autoComplete="tel" placeholder="024 000 0000" value={form.phone} onChange={set('phone')} />
          </label>
        ) : (
          <label className="field">
            <span>Email</span>
            <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
          </label>
        )}
        <button type="button" className="link-btn" onClick={() => setChannel(channel === 'phone' ? 'email' : 'phone')}>
          {channel === 'phone' ? 'Register with email instead' : 'Register with phone instead'}
        </button>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Sending…' : 'Continue'}</button>
      </form>
      ) : (
      <form onSubmit={finish} className="stack">
        <label className="field">
          <span>Full name</span>
          <input required autoComplete="name" value={form.name} onChange={set('name')} />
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
      )}
      <p className="auth-switch">
        Already have an account? <Link to="/login" state={location.state}>Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [account, setAccount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const byPhone = account.trim() && !account.includes('@');

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const body = byPhone ? { phone: account.trim() } : { email: account.trim() };
      const d = await api('/auth/forgot-password', { method: 'POST', body });
      setMessage(d.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const next = byPhone
    ? `/reset-password?phone=${encodeURIComponent(account.trim())}`
    : `/reset-password?email=${encodeURIComponent(account.trim())}`;

  return (
    <AuthShell title="Reset your password" subtitle="We will text a 6-digit code to the phone on the account.">
      {message ? (
        <>
          <p>{message}</p>
          <Link className="btn btn-primary btn-lg btn-block" to={next}>Enter the code</Link>
        </>
      ) : (
        <form onSubmit={submit} className="stack">
          <label className="field">
            <span>Email or phone</span>
            <input required autoComplete="username" value={account} onChange={(e) => setAccount(e.target.value)} />
          </label>
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Sending…' : 'Send code'}</button>
        </form>
      )}
      <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ email: params.get('email') || '', phone: params.get('phone') || '', code: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: token
          ? { token, password: form.password }
          : { email: form.email, phone: form.phone, code: form.code, password: form.password },
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle={token ? 'This link came from your email.' : 'Enter the 6-digit code from your phone.'}>
      <form onSubmit={submit} className="stack">
        {!token && (
          <>
            <label className="field">
              <span>{form.phone ? 'Phone' : 'Email'}</span>
              <input required value={form.phone || form.email} onChange={(e) => setForm(form.phone ? { ...form, phone: e.target.value } : { ...form, email: e.target.value })} />
            </label>
            <label className="field">
              <span>6-digit code</span>
              <input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
            </label>
          </>
        )}
        <label className="field">
          <span>New password</span>
          <input type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={loading}>{loading ? 'Saving…' : 'Update password'}</button>
      </form>
    </AuthShell>
  );
}

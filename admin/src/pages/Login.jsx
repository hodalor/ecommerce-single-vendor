import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <div className="login-glow" />
        <img src="/logo.png" alt="EBK" />
        <h1>Run your store with confidence.</h1>
        <p>Products, orders, customers and finances — all in one clean console.</p>
      </div>
      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <span className="login-badge"><Lock size={14} /> Admin access</span>
          <h2>Sign in to EBK Admin</h2>
          <p className="muted">Use your administrator credentials.</p>
          <label className="field">
            <span>Email</span>
            <input type="email" required autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { isPlaceholder, PRIVACY, TERMS } from '../content/legal';

export function FaqPage() {
  const { settings } = useSettings();
  const faqs = settings.content.faqs || [];

  return (
    <div className="container content-page">
      <h1>Frequently asked questions</h1>
      {faqs.length === 0 ? (
        <p className="muted">No FAQs have been published yet.</p>
      ) : (
        <div className="faq-list">
          {faqs.map((f, i) => (
            <details key={i} className="card faq-item" open={i === 0}>
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

const BUILTIN = { privacy: PRIVACY, terms: TERMS };

export function PolicyPage({ slug: fixedSlug }) {
  const params = useParams();
  const slug = fixedSlug || params.slug;
  const { settings } = useSettings();
  const page = settings.content.pages?.find((p) => p.slug === slug);
  const builtin = BUILTIN[slug];
  const useCms = page && !isPlaceholder(page.body);

  if (!useCms && !builtin) {
    return (
      <div className="container empty">
        <h3>Page not found</h3>
        <Link to="/" className="btn btn-primary">Go home</Link>
      </div>
    );
  }

  const title = useCms ? page.title : builtin.title;
  const paragraphs = useCms ? page.body.split(/\n+/).filter(Boolean) : builtin.paragraphs;
  const { branding, content } = settings;
  const contact = [content.footer?.phone, content.footer?.email, content.footer?.address].filter(Boolean);

  return (
    <div className="container content-page">
      <h1>{title}</h1>
      <div className="policy-body">
        {paragraphs.map((para, i) => <p key={i}>{para}</p>)}
        {contact.length > 0 && (
          <p>Questions about this page: contact {branding.siteName} at {contact.join(' · ')}.</p>
        )}
      </div>
    </div>
  );
}

export function DeleteAccountPage() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const site = settings.branding?.siteName || 'EBK';
  const [password, setPassword] = useState('');
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api('/auth/me', { method: 'DELETE', body: { password, remark } });
      logout();
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container content-page">
      <h1>Delete your {site} account</h1>
      <div className="policy-body">
        <p>You can close your {site} account from this page, from Account on the website, or from Account in the Android app. You do not need to reinstall the app.</p>
        <p>Deleting the account removes your login, saved addresses and wishlist. Orders already placed stay on record, including the name and phone on those orders, so a delivery that is already underway can be finished.</p>
        <ol>
          <li>Sign in with the phone number or email on the account.</li>
          <li>Open this page, or open Account and choose Delete account.</li>
          <li>Enter your password. A remark is optional.</li>
          <li>Confirm. The account is removed immediately and you are signed out.</li>
        </ol>
      </div>
      {done ? (
        <div className="card" style={{ marginTop: 20 }}>
          <h2>Account deleted</h2>
          <p>Your login has been removed. Past orders remain in our records.</p>
          <Link to="/" className="btn btn-primary">Back home</Link>
        </div>
      ) : user ? (
        <form className="card stack" style={{ marginTop: 20 }} onSubmit={submit}>
          <h2>Delete this account</h2>
          <p className="muted small">Signed in as {user.name}. This cannot be undone.</p>
          <label className="field">
            <span>Password</span>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="field">
            <span>Remark <em>(optional)</em></span>
            <textarea rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Why you are leaving" />
          </label>
          {error && <div className="alert">{error}</div>}
          <button className="btn btn-primary" disabled={loading}>{loading ? 'Deleting…' : 'Delete my account'}</button>
        </form>
      ) : (
        <p style={{ marginTop: 20 }}>
          <Link to="/login" state={{ from: '/delete' }} className="btn btn-primary">Sign in to delete your account</Link>
        </p>
      )}
    </div>
  );
}

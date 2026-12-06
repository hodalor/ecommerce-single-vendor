import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowUp, Check, CheckCircle2, Copy, CreditCard, FileText, Image as ImageIcon, Plus, Smartphone,
  Store, Trash2, TriangleAlert, Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader } from '../components/ui';
import ImageUploader from '../components/ImageUploader';

const TABS = [
  { key: 'content', label: 'Content', icon: FileText },
  { key: 'branding', label: 'Branding', icon: ImageIcon },
  { key: 'store', label: 'Store & delivery', icon: Store },
  { key: 'payments', label: 'Payments', icon: Wallet },
  { key: 'apps', label: 'Apps & maintenance', icon: Smartphone },
];

const ANNOUNCEMENT_ICONS = [
  ['truck', 'Delivery'], ['shield', 'Warranty'], ['phone', 'Phone'], ['gift', 'Gift'], ['tag', 'Offer'],
  ['clock', 'Time'], ['sparkles', 'New'], ['map', 'Location'],
];

const ONLINE = ['mobile_money', 'card'];

export default function Settings() {
  const [tab, setTab] = useState('content');
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [integrations, setIntegrations] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    api('/admin/settings').then((d) => {
      setSaved(d.settings);
      setDraft(structuredClone(d.settings));
      setIntegrations(d.integrations);
    });
  }, []);

  const dirty = useMemo(() => saved && JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!draft) return <div className="skeleton tall" />;

  const update = (section, value) => setDraft((d) => ({ ...d, [section]: value }));
  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const { branding, content, store, apps, payments } = draft;
      const d = await api('/admin/settings', { method: 'PATCH', body: { branding, content, store, apps, payments } });
      setSaved(d.settings);
      setDraft(structuredClone(d.settings));
      setNotice({ type: 'ok', text: 'Saved. Changes are live on the website and app.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Control what customers see on the website and mobile app, and how they pay." />
      <div className="tabs-bar">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {notice && <div className={notice.type === 'ok' ? 'alert ok' : 'alert'}>{notice.text}</div>}

      <div className="settings-body">
        {tab === 'content' && <ContentTab value={draft.content} onChange={(v) => update('content', v)} />}
        {tab === 'branding' && <BrandingTab value={draft.branding} onChange={(v) => update('branding', v)} />}
        {tab === 'store' && <StoreTab value={draft.store} onChange={(v) => update('store', v)} />}
        {tab === 'payments' && (
          <PaymentsTab value={draft.payments} onChange={(v) => update('payments', v)} integrations={integrations} />
        )}
        {tab === 'apps' && <AppsTab value={draft.apps} onChange={(v) => update('apps', v)} />}
      </div>

      <div className={`save-bar ${dirty ? 'show' : ''}`}>
        <span>You have unsaved changes</span>
        <button className="btn btn-outline btn-sm" onClick={() => setDraft(structuredClone(saved))} disabled={saving}>Discard</button>
        <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </>
  );
}

// ---------- shared bits ----------

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}{hint && <em> {hint}</em>}</span>
      {children}
    </label>
  );
}

const bind = (obj, onChange, key, transform = (v) => v) => ({
  value: obj[key] ?? '',
  onChange: (e) => onChange({ ...obj, [key]: transform(e.target.value) }),
});

function ListControls({ index, length, onMove, onRemove }) {
  return (
    <div className="list-controls">
      <button type="button" className="icon-btn" disabled={index === 0} onClick={() => onMove(index, -1)} title="Move up"><ArrowUp size={15} /></button>
      <button type="button" className="icon-btn" disabled={index === length - 1} onClick={() => onMove(index, 1)} title="Move down"><ArrowDown size={15} /></button>
      <button type="button" className="icon-btn danger" onClick={() => onRemove(index)} title="Remove"><Trash2 size={15} /></button>
    </div>
  );
}

function useList(list, onChange) {
  return {
    set: (i, patch) => onChange(list.map((x, j) => (j === i ? { ...x, ...patch } : x))),
    move: (i, dir) => {
      const next = [...list];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      onChange(next);
    },
    remove: (i) => onChange(list.filter((_, j) => j !== i)),
    add: (item) => onChange([...list, item]),
  };
}

// ---------- tabs ----------

function ContentTab({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const ann = useList(value.announcements, (v) => set('announcements', v));
  const faqs = useList(value.faqs, (v) => set('faqs', v));
  const pages = useList(value.pages, (v) => set('pages', v));
  const [openPage, setOpenPage] = useState(value.pages[0]?.slug);

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Header announcements</h3>
            <p className="muted small">The thin bar at the very top of the website. Keep each one short.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" disabled={value.announcements.length >= 5} onClick={() => ann.add({ icon: 'tag', text: '' })}>
            <Plus size={15} /> Add
          </button>
        </div>
        {value.announcements.map((a, i) => (
          <div key={i} className="list-row">
            <select value={a.icon} onChange={(e) => ann.set(i, { icon: e.target.value })}>
              {ANNOUNCEMENT_ICONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <input value={a.text} maxLength={90} placeholder="e.g. Free delivery on orders above GH₵1,500" onChange={(e) => ann.set(i, { text: e.target.value })} />
            <ListControls index={i} length={value.announcements.length} onMove={ann.move} onRemove={ann.remove} />
          </div>
        ))}
        {value.announcements.length === 0 && <p className="muted small">No announcements. The top bar will be hidden.</p>}
      </section>

      <section className="panel">
        <h3>Homepage hero</h3>
        <p className="muted small">The headline customers see first on the homepage.</p>
        <div className="form-row">
          <Field label="Small label above the title"><input {...bind(value.hero, (v) => set('hero', v), 'eyebrow')} /></Field>
          <Field label="Title"><input {...bind(value.hero, (v) => set('hero', v), 'title')} /></Field>
        </div>
        <Field label="Highlighted line" hint="(shown in blue)"><input {...bind(value.hero, (v) => set('hero', v), 'highlight')} /></Field>
        <Field label="Subtitle"><textarea rows={3} {...bind(value.hero, (v) => set('hero', v), 'subtitle')} /></Field>
      </section>

      <section className="panel">
        <h3>Footer & contact information</h3>
        <Field label="About the store"><textarea rows={3} {...bind(value.footer, (v) => set('footer', v), 'about')} /></Field>
        <div className="form-row">
          <Field label="Phone"><input {...bind(value.footer, (v) => set('footer', v), 'phone')} /></Field>
          <Field label="Email"><input type="email" {...bind(value.footer, (v) => set('footer', v), 'email')} /></Field>
        </div>
        <div className="form-row">
          <Field label="Address"><input {...bind(value.footer, (v) => set('footer', v), 'address')} /></Field>
          <Field label="Opening hours"><input {...bind(value.footer, (v) => set('footer', v), 'hours')} /></Field>
        </div>
        <p className="field-label">Social links <em className="muted">(leave empty to hide)</em></p>
        <div className="form-row">
          <Field label="WhatsApp number"><input placeholder="233240000000" {...bind(value.footer, (v) => set('footer', v), 'whatsapp')} /></Field>
          <Field label="Facebook URL"><input {...bind(value.footer, (v) => set('footer', v), 'facebook')} /></Field>
        </div>
        <div className="form-row three">
          <Field label="Instagram URL"><input {...bind(value.footer, (v) => set('footer', v), 'instagram')} /></Field>
          <Field label="TikTok URL"><input {...bind(value.footer, (v) => set('footer', v), 'tiktok')} /></Field>
          <Field label="X (Twitter) URL"><input {...bind(value.footer, (v) => set('footer', v), 'x')} /></Field>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Frequently asked questions</h3>
            <p className="muted small">Shown on the Help page of the website and in the app.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => faqs.add({ question: '', answer: '' })}><Plus size={15} /> Add question</button>
        </div>
        {value.faqs.map((f, i) => (
          <div key={i} className="faq-edit">
            <div className="faq-edit-head">
              <input value={f.question} placeholder="Question" onChange={(e) => faqs.set(i, { question: e.target.value })} />
              <ListControls index={i} length={value.faqs.length} onMove={faqs.move} onRemove={faqs.remove} />
            </div>
            <textarea rows={2} value={f.answer} placeholder="Answer" onChange={(e) => faqs.set(i, { answer: e.target.value })} />
          </div>
        ))}
      </section>

      <section className="panel">
        <h3>Policies & terms</h3>
        <p className="muted small">Plain text. Leave a blank line between paragraphs. Each page is linked in the footer.</p>
        <div className="page-tabs">
          {value.pages.map((p) => (
            <button type="button" key={p.slug} className={openPage === p.slug ? 'active' : ''} onClick={() => setOpenPage(p.slug)}>{p.title || p.slug}</button>
          ))}
        </div>
        {value.pages.map((p, i) =>
          p.slug !== openPage ? null : (
            <div key={p.slug}>
              <Field label="Page title"><input value={p.title} onChange={(e) => pages.set(i, { title: e.target.value })} /></Field>
              <Field label="Content" hint={`· /page/${p.slug}`}>
                <textarea rows={14} value={p.body} onChange={(e) => pages.set(i, { body: e.target.value })} />
              </Field>
            </div>
          )
        )}
      </section>
    </div>
  );
}

function BrandingTab({ value, onChange }) {
  return (
    <div className="grid-2-1">
      <section className="panel">
        <h3>Store identity</h3>
        <Field label="Store name"><input {...bind(value, onChange, 'siteName')} maxLength={40} /></Field>
        <Field label="Tagline"><input {...bind(value, onChange, 'tagline')} maxLength={80} /></Field>
        <div className="field">
          <span>Logo</span>
          <ImageUploader
            aspect="logo"
            folder="branding"
            value={value.logoUrl}
            onChange={(logoUrl) => onChange({ ...value, logoUrl })}
            hint="A square PNG with a transparent background works best. Leave empty to use the built-in EBK logo."
          />
        </div>
      </section>
      <section className="panel">
        <h3>Preview</h3>
        <div className="brand-preview">
          <img src={value.logoUrl || '/logo.png'} alt="" />
          <div>
            <strong>{value.siteName || 'EBK'}</strong>
            <span>{value.tagline}</span>
          </div>
        </div>
        <p className="muted small">This is how the brand appears in the website header and the app.</p>
      </section>
    </div>
  );
}

function StoreTab({ value, onChange }) {
  const num = (v) => (v === '' ? '' : Math.max(0, Number(v)));
  return (
    <div className="grid-2-1">
      <section className="panel">
        <h3>Delivery</h3>
        <div className="form-row">
          <Field label="Delivery fee (GH₵)"><input type="number" min="0" step="0.5" {...bind(value, onChange, 'deliveryFee', num)} /></Field>
          <Field label="Free delivery from (GH₵)" hint="(0 = never free)"><input type="number" min="0" {...bind(value, onChange, 'freeDeliveryThreshold', num)} /></Field>
        </div>
        <h3 className="mt">Online payments</h3>
        <Field label="Time allowed to complete payment (minutes)" hint="(5–1440)">
          <input type="number" min="5" max="1440" {...bind(value, onChange, 'paymentWindowMinutes', num)} />
        </Field>
        <p className="muted small">
          Stock is held for unpaid Mobile Money and card orders for this long. After that, the order is cancelled automatically and the stock goes back on sale.
        </p>
      </section>
      <section className="panel">
        <h3>Tip</h3>
        <p className="muted small">
          If you change the free delivery amount, remember to update the matching header announcement on the Content tab.
        </p>
      </section>
    </div>
  );
}

function PaymentsTab({ value, onChange, integrations }) {
  const [copied, setCopied] = useState(false);
  const enabledMethods = value.methods.filter((m) => m.enabled);
  const activeChannel = value.channels.find((c) => c.enabled && c.implemented);
  const onlineOnly = enabledMethods.length > 0 && enabledMethods.every((m) => ONLINE.includes(m.key));
  const needsChannel = enabledMethods.some((m) => ONLINE.includes(m.key)) && !activeChannel;

  const toggleMethod = (key) => {
    const target = value.methods.find((m) => m.key === key);
    if (target.enabled && enabledMethods.length === 1) return;
    onChange({ ...value, methods: value.methods.map((m) => (m.key === key ? { ...m, enabled: !m.enabled } : m)) });
  };
  const setMethod = (key, patch) =>
    onChange({ ...value, methods: value.methods.map((m) => (m.key === key ? { ...m, ...patch } : m)) });
  const activateChannel = (key) =>
    onChange({ ...value, channels: value.channels.map((c) => ({ ...c, enabled: c.key === key ? !c.enabled : false })) });

  const copy = async () => {
    await navigator.clipboard.writeText(integrations.webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="stack">
      {needsChannel && (
        <div className="alert"><TriangleAlert size={16} /> Mobile Money or card is switched on, but no payment channel is active, so customers can't pay with it. Activate a channel below.</div>
      )}
      {onlineOnly && !needsChannel && (
        <div className="alert info">
          <CheckCircle2 size={16} /> Only online payment is on. Orders are only confirmed after {activeChannel?.label} reports a successful payment. Unpaid orders are cancelled automatically.
        </div>
      )}

      <section className="panel">
        <h3>Payment methods</h3>
        <p className="muted small">What customers can choose at checkout. At least one must stay on.</p>
        <div className="toggle-list">
          {value.methods.map((m) => (
            <div key={m.key} className={`toggle-card ${m.enabled ? 'on' : ''}`}>
              <span className="toggle-icon">{m.key === 'card' ? <CreditCard size={18} /> : m.key === 'mobile_money' ? <Smartphone size={18} /> : <Wallet size={18} />}</span>
              <div className="toggle-card-body">
                <input className="ghost-input strong" value={m.label} onChange={(e) => setMethod(m.key, { label: e.target.value })} />
                <input className="ghost-input muted small" value={m.description} onChange={(e) => setMethod(m.key, { description: e.target.value })} />
                <span className="tag-mini">{ONLINE.includes(m.key) ? 'Paid online before the order is confirmed' : 'Paid when the order is delivered'}</span>
              </div>
              <label className="toggle" title={m.enabled && enabledMethods.length === 1 ? 'At least one method must stay on' : ''}>
                <input type="checkbox" checked={m.enabled} onChange={() => toggleMethod(m.key)} />
              </label>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3>Payment channels</h3>
        <p className="muted small">The provider that processes Mobile Money and card payments. Only one can be active at a time.</p>
        <div className="toggle-list">
          {value.channels.map((c) => (
            <div key={c.key} className={`toggle-card ${c.enabled ? 'on' : ''} ${c.implemented ? '' : 'soon'}`}>
              <span className="toggle-icon"><Wallet size={18} /></span>
              <div className="toggle-card-body">
                <strong>{c.label}</strong>
                <span className="muted small">{c.description}</span>
                {!c.implemented && <span className="tag-mini">Coming soon</span>}
                {c.key === 'paystack' && (
                  <span className={`tag-mini ${integrations.paystackConfigured ? 'green' : 'amber'}`}>
                    {integrations.paystackConfigured ? `API keys connected · ${integrations.paystackMode} mode` : 'API keys missing: add PAYSTACK_SECRET_KEY to the backend .env'}
                  </span>
                )}
              </div>
              <label className="toggle">
                <input type="checkbox" checked={c.enabled} disabled={!c.implemented} onChange={() => activateChannel(c.key)} />
              </label>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3>Paystack webhook</h3>
        <p className="muted small">
          In the Paystack dashboard, open Settings → API Keys & Webhooks and paste this URL as the webhook URL. It lets Paystack confirm payments even if the customer closes the page.
        </p>
        <div className="copy-row">
          <code>{integrations.webhookUrl}</code>
          <button type="button" className="btn btn-outline btn-sm" onClick={copy}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</button>
        </div>
        <p className="muted small">Image storage: <strong>{integrations.storage === 'gcs' ? 'Google Cloud Storage' : 'local disk (development)'}</strong></p>
      </section>
    </div>
  );
}

function AppsTab({ value, onChange }) {
  return (
    <div className="grid-2-1">
      <section className="panel">
        <h3>Maintenance mode</h3>
        <label className="toggle">
          <input type="checkbox" checked={Boolean(value.maintenanceMode)} onChange={(e) => onChange({ ...value, maintenanceMode: e.target.checked })} />
          <span>Temporarily close the store on the website and app</span>
        </label>
        <Field label="Message shown to customers"><textarea rows={3} {...bind(value, onChange, 'maintenanceMessage')} /></Field>
        {value.maintenanceMode && <div className="alert">The store is closed. Customers can't browse or place orders until you switch this off and save.</div>}
      </section>
      <section className="panel">
        <h3>Mobile app</h3>
        <Field label="Google Play link"><input placeholder="https://play.google.com/store/apps/details?id=…" {...bind(value, onChange, 'androidUrl')} /></Field>
        <Field label="App Store link"><input placeholder="https://apps.apple.com/…" {...bind(value, onChange, 'iosUrl')} /></Field>
        <Field label="Minimum supported app version"><input placeholder="1.0.0" {...bind(value, onChange, 'minAppVersion')} /></Field>
        <p className="muted small">Store links appear in the website footer when filled in.</p>
      </section>
    </div>
  );
}

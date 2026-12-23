import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowUp, Check, CheckCircle2, Copy, CreditCard, FileText, Image as ImageIcon, LayoutGrid, Plus, Smartphone,
  Store, Trash2, TriangleAlert, Wallet, Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { PageHeader } from '../components/ui';
import ImageUploader from '../components/ImageUploader';

const TABS = [
  { key: 'content', label: 'Content', icon: FileText },
  { key: 'homepage', label: 'Homepage', icon: LayoutGrid },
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
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState([]);

  const load = () => {
    setLoading(true);
    setLoadError(null);
    api('/admin/settings')
      .then((d) => {
        setSaved(d.settings);
        setDraft(structuredClone(d.settings));
        setIntegrations(d.integrations || {});
        setLocations(d.locations || []);
      })
      .catch((err) => setLoadError(err.message || 'Could not load settings'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const dirty = useMemo(() => saved && JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (loading && !draft) return <div className="skeleton tall" style={{ minHeight: 320 }} />;
  if (loadError && !draft) {
    return (
      <>
        <PageHeader title="Settings" subtitle="Control what customers see on the website and mobile app, and how they pay." />
        <div className="alert"><TriangleAlert size={16} /> {loadError}</div>
        <button type="button" className="btn btn-primary" onClick={load}>Try again</button>
      </>
    );
  }
  if (!draft) return null;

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
        {tab === 'homepage' && (
          <HomepageTab
            content={draft.content}
            store={draft.store}
            onContent={(v) => update('content', v)}
            onStore={(v) => update('store', v)}
          />
        )}
        {tab === 'branding' && <BrandingTab value={draft.branding} onChange={(v) => update('branding', v)} />}
        {tab === 'store' && <StoreTab value={draft.store} locations={locations} onChange={(v) => update('store', v)} />}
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

function FlashPreview({ flash }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const pad = (n) => String(n).padStart(2, '0');
  const start = flash.startsAt ? new Date(flash.startsAt).getTime() : NaN;
  const end = flash.endsAt ? new Date(flash.endsAt).getTime() : NaN;
  const manual = flash.mode === 'fixed' || Number.isFinite(start) || Number.isFinite(end);
  let target = null;
  let label = 'Ends in';
  if (manual) {
    if (Number.isFinite(start) && now < start) {
      target = start;
      label = 'Starts in';
    } else if (Number.isFinite(end) && now < end) {
      target = end;
      label = 'Ends in';
    } else if (Number.isFinite(end) && now >= end) {
      return <p className="muted small">This window has ended. Set a later end time and save to start counting again.</p>;
    }
  }
  if (!target) {
    const midnight = new Date(now);
    midnight.setHours(23, 59, 59, 999);
    target = midnight.getTime();
    label = 'Ends in (midnight)';
  }
  const left = Math.max(0, target - now);
  const h = Math.floor(left / 3.6e6);
  const m = Math.floor((left % 3.6e6) / 6e4);
  const s = Math.floor((left % 6e4) / 1000);
  return (
    <p className="muted small">
      Storefront timer after save: <strong>{label} {pad(h)}:{pad(m)}:{pad(s)}</strong>
    </p>
  );
}

function PromoCardsPanel({ content, onContent }) {
  const promos = content.homePromos || [];
  const list = useList(promos, (homePromos) => onContent({ ...content, homePromos }));
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>Cards under the hero</h3>
          <p className="muted small">The two promo cards directly under the homepage hero. Edit the labels, colours and links, then save.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" disabled={promos.length >= 4} onClick={() => list.add({ eyebrow: '', title: '', cta: 'Explore', link: '/shop', tone: promos.length % 2 ? 'light' : 'blue', enabled: true })}>
          <Plus size={15} /> Add card
        </button>
      </div>
      {promos.map((p, i) => (
        <div key={i} className="banner-edit">
          <div className="banner-edit-head">
            <strong>Card {i + 1}</strong>
            <label className="toggle compact">
              <input type="checkbox" checked={p.enabled !== false} onChange={(e) => list.set(i, { enabled: e.target.checked })} />
              <span>Show</span>
            </label>
            <ListControls index={i} length={promos.length} onMove={list.move} onRemove={list.remove} />
          </div>
          <div className="form-row">
            <Field label="Eyebrow"><input value={p.eyebrow || ''} onChange={(e) => list.set(i, { eyebrow: e.target.value })} /></Field>
            <Field label="Title"><input value={p.title || ''} onChange={(e) => list.set(i, { title: e.target.value })} /></Field>
          </div>
          <div className="form-row three">
            <Field label="Button label"><input value={p.cta || ''} onChange={(e) => list.set(i, { cta: e.target.value })} /></Field>
            <Field label="Link"><input value={p.link || ''} placeholder="/c/laptops-computers" onChange={(e) => list.set(i, { link: e.target.value })} /></Field>
            <Field label="Colour">
              <select value={p.tone || 'blue'} onChange={(e) => list.set(i, { tone: e.target.value })}>
                <option value="blue">Blue</option>
                <option value="light">Light</option>
              </select>
            </Field>
          </div>
        </div>
      ))}
    </section>
  );
}

function PerksPanel({ content, onContent }) {
  const perks = content.homePerks || [];
  const list = useList(perks, (homePerks) => onContent({ ...content, homePerks }));
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>Trust strip</h3>
          <p className="muted small">The four boxes under the promo cards: delivery, warranty, payment and support.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" disabled={perks.length >= 6} onClick={() => list.add({ icon: 'truck', title: '', text: '', enabled: true })}>
          <Plus size={15} /> Add box
        </button>
      </div>
      {perks.map((p, i) => (
        <div key={i} className="banner-edit">
          <div className="banner-edit-head">
            <strong>Box {i + 1}</strong>
            <label className="toggle compact">
              <input type="checkbox" checked={p.enabled !== false} onChange={(e) => list.set(i, { enabled: e.target.checked })} />
              <span>Show</span>
            </label>
            <ListControls index={i} length={perks.length} onMove={list.move} onRemove={list.remove} />
          </div>
          <div className="form-row three">
            <Field label="Icon">
              <select value={p.icon || 'truck'} onChange={(e) => list.set(i, { icon: e.target.value })}>
                <option value="truck">Delivery</option>
                <option value="shield">Warranty</option>
                <option value="badge">Payment</option>
                <option value="headset">Support</option>
              </select>
            </Field>
            <Field label="Title"><input value={p.title || ''} onChange={(e) => list.set(i, { title: e.target.value })} /></Field>
            <Field label="Text"><input value={p.text || ''} onChange={(e) => list.set(i, { text: e.target.value })} /></Field>
          </div>
        </div>
      ))}
    </section>
  );
}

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

function BrandsPanel({ brands, onChange }) {
  const list = useList(brands || [], onChange);
  const [fromProducts, setFromProducts] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api('/products/brands')
      .then((d) => setFromProducts(d.fromProducts || d.brands || []))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded || fromProducts.length === 0) return;
    if ((brands || []).length > 0) return;
    onChange(fromProducts.map((name) => ({ name, logo: '', link: `/shop?brand=${encodeURIComponent(name)}` })));
    // Fill once from products when the saved list is empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, fromProducts]);

  const missing = fromProducts.filter((name) => !(brands || []).some((b) => (b.name || '').toLowerCase() === name.toLowerCase()));
  const importMissing = () => {
    if (!missing.length) return;
    onChange([
      ...(brands || []),
      ...missing.map((name) => ({ name, logo: '', link: `/shop?brand=${encodeURIComponent(name)}` })),
    ]);
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>Brands</h3>
          <p className="muted small">
            Add, edit or remove brands. This list is the product brand picker, the moving row on the homepage, and the shop filter.
            Click a brand card on the store to open every product for that brand. Names already used on products are loaded here so you can manage them.
          </p>
        </div>
        <div className="list-controls">
          {missing.length > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={importMissing}>
              Import {missing.length} from products
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => list.add({ name: '', logo: '', link: '' })}>
            <Plus size={15} /> Add brand
          </button>
        </div>
      </div>
      {(brands || []).length === 0 && (
        <p className="muted small">No brands yet. Add one, or wait for names from existing products to load.</p>
      )}
      {(brands || []).map((b, i) => (
        <div key={`${b.name || 'brand'}-${i}`} className="banner-edit">
          <div className="banner-edit-head">
            <strong>{b.name || `Brand ${i + 1}`}</strong>
            <ListControls index={i} length={(brands || []).length} onMove={list.move} onRemove={list.remove} />
          </div>
          <div className="form-row">
            <Field label="Name"><input value={b.name || ''} onChange={(e) => list.set(i, { name: e.target.value })} placeholder="Samsung" /></Field>
            <Field label="Shop link" hint="(optional)">
              <input value={b.link || ''} placeholder="/shop?brand=Samsung" onChange={(e) => list.set(i, { link: e.target.value })} />
            </Field>
          </div>
          <ImageUploader folder="brands" value={b.logo} onChange={(logo) => list.set(i, { logo })} hint="Square logo, about 240 × 240 px." />
        </div>
      ))}
    </section>
  );
}

function ContentTab({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const about = value.aboutPage || {};
  const patchAbout = (patch) => set('aboutPage', { ...about, ...patch });
  const patchCards = (key, index, patch) => {
    const cards = (about[key] || []).map((item, i) => (i === index ? { ...item, ...patch } : item));
    patchAbout({ [key]: cards });
  };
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
            <p className="muted small">These take turns in the green bar. Phone and WhatsApp stay on the right and do not rotate. Add as many short lines as you need.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" disabled={value.announcements.length >= 12} onClick={() => ann.add({ icon: 'tag', text: '' })}>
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
        {value.announcements.length === 0 && <p className="muted small">No announcements. The rotating line is hidden. Phone and WhatsApp still show.</p>}
        <Field label="Seconds each message stays">
          <input
            type="number"
            min="3"
            max="20"
            value={Math.round((value.announcementIntervalMs || 4000) / 1000)}
            onChange={(e) => set('announcementIntervalMs', Math.min(20, Math.max(3, Number(e.target.value) || 4)) * 1000)}
          />
        </Field>
      </section>

      <section className="panel">
        <h3>Fallback hero text</h3>
        <p className="muted small">Used when no carousel banners are uploaded. Manage banners, flash deals and card size on the Homepage tab.</p>
        <div className="form-row">
          <Field label="Small label above the title"><input {...bind(value.hero || {}, (v) => set('hero', v), 'eyebrow')} /></Field>
          <Field label="Title"><input {...bind(value.hero || {}, (v) => set('hero', v), 'title')} /></Field>
        </div>
        <Field label="Highlighted line" hint="(shown in blue)"><input {...bind(value.hero || {}, (v) => set('hero', v), 'highlight')} /></Field>
        <Field label="Subtitle"><textarea rows={3} {...bind(value.hero || {}, (v) => set('hero', v), 'subtitle')} /></Field>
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
        <Field label="WhatsApp channel URL" hint="(paste the channel link)">
          <input placeholder="https://whatsapp.com/channel/..." {...bind(value.footer, (v) => set('footer', v), 'whatsappChannel')} />
        </Field>
      </section>

      <section className="panel">
        <h3>About page</h3>
        <p className="muted small">Every heading and paragraph on the About page. Customer count, years, and brand logos stay live. The line under the welcome uses the tagline on the Branding tab. The address line uses the address in Footer above.</p>
        <div className="form-row">
          <Field label="Welcome line"><input value={about.welcome || ''} onChange={(e) => patchAbout({ welcome: e.target.value })} /></Field>
          <Field label="Year established"><input value={about.since || ''} onChange={(e) => patchAbout({ since: e.target.value })} /></Field>
        </div>
        <div className="form-row">
          <Field label="Shop button"><input value={about.shopLabel || ''} onChange={(e) => patchAbout({ shopLabel: e.target.value })} /></Field>
          <Field label="Shops button"><input value={about.shopsLabel || ''} onChange={(e) => patchAbout({ shopsLabel: e.target.value })} /></Field>
        </div>
        <Field label="What we sell heading"><input value={about.storyTitle || ''} onChange={(e) => patchAbout({ storyTitle: e.target.value })} /></Field>
        <Field label="What we sell" hint="This is the paragraph on the About page. Until you change it, it shows the footer About the store text.">
          <textarea rows={4} value={about.story || value.footer?.about || ''} onChange={(e) => patchAbout({ story: e.target.value })} />
        </Field>
        <div className="form-row">
          <Field label="Mission heading"><input value={about.missionTitle || ''} onChange={(e) => patchAbout({ missionTitle: e.target.value })} /></Field>
          <Field label="Vision heading"><input value={about.visionTitle || ''} onChange={(e) => patchAbout({ visionTitle: e.target.value })} /></Field>
        </div>
        <Field label="Mission"><textarea rows={3} value={about.mission || ''} onChange={(e) => patchAbout({ mission: e.target.value })} /></Field>
        <Field label="Vision"><textarea rows={3} value={about.vision || ''} onChange={(e) => patchAbout({ vision: e.target.value })} /></Field>
        <Field label="Values heading"><input value={about.valuesTitle || ''} onChange={(e) => patchAbout({ valuesTitle: e.target.value })} /></Field>
        {(about.values || []).map((item, i) => (
          <div key={`value-${i}`} className="form-row">
            <Field label={`Value ${i + 1}`}>
              <input value={item.title} onChange={(e) => patchCards('values', i, { title: e.target.value })} />
            </Field>
            <Field label="What it means">
              <input value={item.text} onChange={(e) => patchCards('values', i, { text: e.target.value })} />
            </Field>
          </div>
        ))}
        <Field label="Why shop with us heading"><input value={about.reasonsTitle || ''} onChange={(e) => patchAbout({ reasonsTitle: e.target.value })} /></Field>
        {(about.reasons || []).map((item, i) => (
          <div key={`reason-${i}`} className="form-row">
            <Field label={`Reason ${i + 1}`}>
              <input value={item.title} onChange={(e) => patchCards('reasons', i, { title: e.target.value })} />
            </Field>
            <Field label="Text">
              <input value={item.text} onChange={(e) => patchCards('reasons', i, { text: e.target.value })} />
            </Field>
          </div>
        ))}
        <Field label="Brands heading"><input value={about.brandsTitle || ''} onChange={(e) => patchAbout({ brandsTitle: e.target.value })} /></Field>
      </section>

      <BrandsPanel brands={value.brands || []} onChange={(brands) => set('brands', brands)} />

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

function HomepageTab({ content, store, onContent, onStore }) {
  const carousel = content.heroCarousel || { heightPx: 550, intervalMs: 5000, banners: [] };
  const banners = carousel.banners || [];
  const flash = store.flashDeal || { enabled: true, title: 'Flash deals', subtitle: '', mode: 'end_of_day', showCountdown: true };
  const catalog = store.catalog || { gridColumnsDesktop: 5, cardImageHeightPx: 220, cardTitleSizePx: 13.5 };
  const list = useList(banners, (v) => onContent({ ...content, heroCarousel: { ...carousel, banners: v } }));
  const setCarousel = (patch) => onContent({ ...content, heroCarousel: { ...carousel, ...patch } });
  const setFlash = (patch) => onStore({ ...store, flashDeal: { ...flash, ...patch } });
  const setCatalog = (patch) => onStore({ ...store, catalog: { ...catalog, ...patch } });
  const num = (v) => (v === '' ? '' : Number(v));
  const toLocal = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Hero carousel</h3>
            <p className="muted small">
              Each banner keeps its full artwork on laptop and phone. Large screens use <strong>1920 × {carousel.heightPx || 550} px</strong>.
              Phones use an optional <strong>1080 × 540 px</strong> image. If the phone image is empty, the large image is shown in full.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={banners.length >= 12}
            onClick={() => list.add({ image: '', imageMobile: '', title: '', subtitle: '', ctaLabel: 'Shop now', link: '/shop', enabled: true })}
          >
            <Plus size={15} /> Add banner
          </button>
        </div>
        <div className="form-row three">
          <Field label="Large-screen height (px)" hint="(sets the 1920 px banner height · 220–720)">
            <input type="number" min="220" max="720" value={carousel.heightPx ?? 550} onChange={(e) => setCarousel({ heightPx: num(e.target.value) })} />
          </Field>
          <Field label="Auto-rotate every (ms)" hint="(2000–20000)">
            <input type="number" min="2000" max="20000" step="500" value={carousel.intervalMs ?? 5000} onChange={(e) => setCarousel({ intervalMs: num(e.target.value) })} />
          </Field>
          <Field label="Active banners">
            <input readOnly value={`${banners.filter((b) => b.enabled !== false && b.image).length} / ${banners.length}`} />
          </Field>
        </div>
        {banners.map((b, i) => (
          <div key={b._id || i} className="banner-edit">
            <div className="banner-edit-head">
              <strong>Banner {i + 1}</strong>
              <label className="toggle compact">
                <input type="checkbox" checked={b.enabled !== false} onChange={(e) => list.set(i, { enabled: e.target.checked })} />
                <span>Show</span>
              </label>
              <ListControls index={i} length={banners.length} onMove={list.move} onRemove={list.remove} />
            </div>
            <div className="form-row">
              <div>
                <p className="muted small" style={{ marginBottom: 6 }}>Large screens · 1920 × {carousel.heightPx || 550} px</p>
                <ImageUploader
                  aspect="banner"
                  folder="banners"
                  value={b.image}
                  onChange={(image) => list.set(i, { image })}
                  hint="Shown from tablet width upward. The full image stays visible."
                />
              </div>
              <div>
                <p className="muted small" style={{ marginBottom: 6 }}>Phone screens · 1080 × 540 px</p>
                <ImageUploader
                  aspect="phone"
                  folder="banners"
                  value={b.imageMobile || ''}
                  onChange={(imageMobile) => list.set(i, { imageMobile })}
                  hint="Optional. Phones switch to this image below 640 px. Leave empty to show the large image in full."
                />
              </div>
            </div>
            <div className="form-row">
              <Field label="Title"><input value={b.title || ''} onChange={(e) => list.set(i, { title: e.target.value })} /></Field>
              <Field label="Subtitle"><input value={b.subtitle || ''} onChange={(e) => list.set(i, { subtitle: e.target.value })} /></Field>
            </div>
            <div className="form-row">
              <Field label="Button label"><input value={b.ctaLabel || ''} onChange={(e) => list.set(i, { ctaLabel: e.target.value })} /></Field>
              <Field label="Link" hint="(path or URL)"><input value={b.link || ''} placeholder="/shop or /p/product-slug" onChange={(e) => list.set(i, { link: e.target.value })} /></Field>
            </div>
          </div>
        ))}
        {banners.length === 0 && <p className="muted small">No banners yet — the fallback hero text from the Content tab will show.</p>}
      </section>

      <PromoCardsPanel content={content} onContent={onContent} />
      <PerksPanel content={content} onContent={onContent} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3><Zap size={16} style={{ verticalAlign: -2 }} /> Flash deals countdown</h3>
            <p className="muted small">Set when the sale starts and ends, then save. The storefront timer follows these times.</p>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={flash.enabled !== false} onChange={(e) => setFlash({ enabled: e.target.checked })} />
            <span>Show flash deals</span>
          </label>
        </div>
        <div className="form-row">
          <Field label="Section title"><input value={flash.title || ''} onChange={(e) => setFlash({ title: e.target.value })} /></Field>
          <Field label="Subtitle"><input value={flash.subtitle || ''} onChange={(e) => setFlash({ subtitle: e.target.value })} /></Field>
        </div>
        <div className="form-row">
          <Field label="Countdown">
            <select
              value={flash.mode || 'end_of_day'}
              onChange={(e) => setFlash({ mode: e.target.value, ...(e.target.value === 'end_of_day' ? { startsAt: null, endsAt: null } : {}) })}
            >
              <option value="fixed">Manual start and end</option>
              <option value="end_of_day">Resets every day at midnight</option>
            </select>
          </Field>
          <Field label="Show countdown timer">
            <label className="toggle" style={{ marginTop: 8 }}>
              <input type="checkbox" checked={flash.showCountdown !== false} onChange={(e) => setFlash({ showCountdown: e.target.checked })} />
              <span>{flash.showCountdown !== false ? 'Visible' : 'Hidden'}</span>
            </label>
          </Field>
        </div>
        <div className="form-row">
          <Field label="Starts at" hint="(timer waits until this time)">
            <input
              type="datetime-local"
              value={toLocal(flash.startsAt)}
              onChange={(e) => setFlash({ mode: 'fixed', startsAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
          <Field label="Ends at" hint="(timer counts down to this time)">
            <input
              type="datetime-local"
              value={toLocal(flash.endsAt)}
              onChange={(e) => setFlash({ mode: 'fixed', endsAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
        </div>
        <FlashPreview flash={flash} />
      </section>

      <section className="panel">
        <h3>Product card size</h3>
        <p className="muted small">These values apply live on the website product grids (desktop first; mobile stays 2 columns).</p>
        <div className="form-row three">
          <Field label="Desktop columns" hint="(3–8 · default 5)">
            <input type="number" min="3" max="8" value={catalog.gridColumnsDesktop ?? 5} onChange={(e) => setCatalog({ gridColumnsDesktop: num(e.target.value) })} />
          </Field>
          <Field label="Title font size (px)" hint="(10–18 · default 13.5)">
            <input type="number" min="10" max="18" step="0.5" value={catalog.cardTitleSizePx ?? 13.5} onChange={(e) => setCatalog({ cardTitleSizePx: num(e.target.value) })} />
          </Field>
          <Field label="Card image height (px)" hint="(mobile app · 100–320)">
            <input type="number" min="100" max="320" value={catalog.cardImageHeightPx ?? 220} onChange={(e) => setCatalog({ cardImageHeightPx: num(e.target.value) })} />
          </Field>
        </div>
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

function StoreTab({ value, onChange, locations = [] }) {
  const num = (v) => (v === '' ? '' : Math.max(0, Number(v)));
  const zones = value.deliveryZones || [];
  const [region, setRegion] = useState(locations[0]?.region || 'Volta');
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState('');
  const [customMode, setCustomMode] = useState('free');
  const activeRegion = locations.some((g) => g.region === region) ? region : (locations[0]?.region || '');
  const catalogTowns = locations.find((g) => g.region === activeRegion)?.towns || [];
  const extra = zones
    .filter((z) => z.region === activeRegion && z.city && !catalogTowns.some((t) => t.toLowerCase() === z.city.toLowerCase()))
    .map((z) => z.city);
  const towns = [...catalogTowns, ...extra].filter((t) => t.toLowerCase().includes(query.trim().toLowerCase()));
  const modeOf = (city) => {
    const hit = zones.find((z) => z.city?.toLowerCase() === city.toLowerCase() && (!z.region || z.region === activeRegion));
    return hit?.mode === 'free' || hit?.mode === 'off' ? hit.mode : 'paid';
  };
  const setMode = (city, mode) => {
    const rest = zones.filter((z) => !(z.city?.toLowerCase() === city.toLowerCase() && (!z.region || z.region === activeRegion)));
    onChange({
      ...value,
      deliveryZones: mode === 'paid' ? rest : [...rest, { region: activeRegion, city, mode }],
    });
  };
  const addCustom = () => {
    const city = custom.trim();
    if (!city || !activeRegion) return;
    setMode(city, customMode);
    setCustom('');
  };
  return (
    <div className="stack">
      <section className="panel">
        <h3>Delivery</h3>
        <div className="form-row">
          <Field label="Delivery fee (GH₵)"><input type="number" min="0" step="0.5" {...bind(value, onChange, 'deliveryFee', num)} /></Field>
          <Field label="Free delivery from (GH₵)" hint="(0 = never free)"><input type="number" min="0" {...bind(value, onChange, 'freeDeliveryThreshold', num)} /></Field>
        </div>
        <div className="panel-head">
          <div>
            <h3>Regions, cities and towns</h3>
            <p className="muted small">
              Every town is delivered to, and delivery is paid, until you change it.
              Mark a town for free delivery, or turn delivery off. Customers can choose Other and type a town that is not listed. A typed town stays paid unless you add it here.
            </p>
          </div>
        </div>
        <div className="form-row">
          <Field label="Region">
            <select value={activeRegion} onChange={(e) => { setRegion(e.target.value); setQuery(''); }}>
              {locations.map((g) => <option key={g.region}>{g.region}</option>)}
            </select>
          </Field>
          <Field label="Find a town">
            <input value={query} placeholder="Search this region" onChange={(e) => setQuery(e.target.value)} />
          </Field>
        </div>
        <div className="town-list">
          {towns.map((city) => (
            <div key={city} className="zone-row">
              <span>{city}</span>
              <select value={modeOf(city)} onChange={(e) => setMode(city, e.target.value)}>
                <option value="paid">Paid delivery</option>
                <option value="free">Qualifies for free delivery</option>
                <option value="off">Do not deliver</option>
              </select>
            </div>
          ))}
          {towns.length === 0 && <p className="muted small">No towns match that search.</p>}
        </div>
        <div className="zone-row" style={{ marginTop: 12 }}>
          <input value={custom} placeholder="Add a missing town in this region" onChange={(e) => setCustom(e.target.value)} />
          <select value={customMode} onChange={(e) => setCustomMode(e.target.value)}>
            <option value="free">Qualifies for free delivery</option>
            <option value="off">Do not deliver</option>
          </select>
          <button type="button" className="btn btn-outline btn-sm" onClick={addCustom}><Plus size={15} /> Add town</button>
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
        <h3>Reviews</h3>
        <label className="toggle">
          <input
            type="checkbox"
            checked={value.reviewsEnabled === true}
            onChange={(e) => onChange({ ...value, reviewsEnabled: e.target.checked })}
          />
          <span>Let customers rate products and leave comments</span>
        </label>
        <p className="muted small">Off by default. When this is off, ratings, review counts and the comment form stay hidden on the website and in the app.</p>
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
  const paystackOn = value.channels.some((c) => c.key === 'paystack' && c.enabled && c.implemented);
  const mtnOn = value.channels.some((c) => c.key === 'mtn_momo' && c.enabled && c.implemented);
  const onlineOnly = enabledMethods.length > 0 && enabledMethods.every((m) => ONLINE.includes(m.key));
  const needsCard = enabledMethods.some((m) => m.key === 'card') && !paystackOn;
  const needsMomo = enabledMethods.some((m) => m.key === 'mobile_money') && !paystackOn && !mtnOn;
  const needsChannel = needsCard || needsMomo;

  const toggleMethod = (key) => {
    const target = value.methods.find((m) => m.key === key);
    if (target.enabled && enabledMethods.length === 1) return;
    onChange({ ...value, methods: value.methods.map((m) => (m.key === key ? { ...m, enabled: !m.enabled } : m)) });
  };
  const setMethod = (key, patch) =>
    onChange({ ...value, methods: value.methods.map((m) => (m.key === key ? { ...m, ...patch } : m)) });
  const activateChannel = (key) =>
    onChange({ ...value, channels: value.channels.map((c) => (c.key === key ? { ...c, enabled: !c.enabled } : c)) });

  const copy = async () => {
    await navigator.clipboard.writeText(integrations.webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="stack">
      {needsChannel && (
        <div className="alert"><TriangleAlert size={16} /> {[needsCard && 'Card is switched on, but Paystack is off.', needsMomo && 'Mobile Money is switched on, but neither Paystack nor MTN MoMo is active.'].filter(Boolean).join(' ')}</div>
      )}
      {onlineOnly && !needsChannel && (
        <div className="alert info">
          <CheckCircle2 size={16} /> Only online payment is on. Orders are confirmed after the payment provider reports success. Unpaid orders are cancelled automatically.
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
        <p className="muted small">Paystack handles cards. MTN MoMo Collections handles MTN Mobile Money when it is switched on. Both can be active together. Telecel and AT still go through Paystack while Paystack is the Mobile Money channel.</p>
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
                {c.key === 'mtn_momo' && (
                  <span className={`tag-mini ${integrations.mtnConfigured ? 'green' : 'amber'}`}>
                    {integrations.mtnConfigured
                      ? `API keys connected · ${integrations.mtnMode} · ${integrations.mtnCurrency}`
                      : 'API keys missing: add MOMO_COLLECTION_KEY, MOMO_API_USER and MOMO_API_KEY to the backend .env'}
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
        <p className="muted small">MTN callback URL (public HTTPS API): <code>{integrations.mtnCallbackUrl}</code>. Local testing cannot receive this callback, so the shop polls MTN until the customer approves the prompt. Collections does not refund; refunds need the separate Disbursements product.</p>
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
        <p className="muted small">The Google Play icon in the website footer uses this link and opens the store listing.</p>
      </section>
    </div>
  );
}

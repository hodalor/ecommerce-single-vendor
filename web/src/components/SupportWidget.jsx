import { useEffect, useMemo, useRef, useState } from 'react';
import { Headset, MessageCircle, Phone, Send, Ticket, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';

const SESSION_KEY = 'ebk_support_session';

function sessionId() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function digitsPhone(raw) {
  return String(raw || '').replace(/\D/g, '');
}

function whatsappHref(raw) {
  let digits = digitsPhone(raw);
  if (digits.startsWith('0')) digits = `233${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export default function SupportWidget() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const footer = settings.content?.footer || {};
  const phones = String(footer.phone || '').split(/[/|,]/).map((p) => p.trim()).filter(Boolean);
  const whatsapp = String(footer.whatsapp || '').trim() || phones[0] || '';
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('menu');
  const [thread, setThread] = useState(null);
  const [draft, setDraft] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [subject, setSubject] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const log = useRef(null);
  const sid = useMemo(() => sessionId(), []);

  useEffect(() => {
    if (user?.name) setName(user.name);
    if (user?.phone) setPhone(user.phone);
  }, [user]);

  useEffect(() => {
    if (view !== 'chat' || !thread?._id) return undefined;
    const pull = () =>
      api(`/support/threads/${thread._id}`, { params: { sessionId: sid, mark: 'customer' } })
        .then((d) => setThread(d.thread))
        .catch(() => {});
    const t = setInterval(pull, 4000);
    return () => clearInterval(t);
  }, [view, thread?._id, sid]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [thread?.messages?.length, open, view]);

  const sendChat = async (e) => {
    e?.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    setError('');
    try {
      const path = thread?._id ? `/support/threads/${thread._id}/messages` : '/support/chats';
      const d = await api(path, {
        method: 'POST',
        body: { body: draft, name, phone, sessionId: sid },
      });
      setThread(d.thread);
      setDraft('');
      setView('chat');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const raiseTicket = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('/support/tickets', {
        method: 'POST',
        body: { subject, body: draft, name, phone, sessionId: sid },
      });
      setThread(d.thread);
      setDraft('');
      setSubject('');
      setView('chat');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="help-widget">
      {open && (
        <div className="help-panel">
          <header className="help-head">
            <span className="help-avatar"><Headset size={18} /></span>
            <div>
              <strong>Contact Support</strong>
              <p>Choose how you'd like to reach us</p>
            </div>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
          </header>

          {view === 'menu' && (
            <div className="help-menu">
              {whatsapp && (
                <a className="help-row" href={whatsappHref(whatsapp)} target="_blank" rel="noreferrer">
                  <span className="help-ico wa"><MessageCircle size={18} /></span>
                  <div>
                    <strong>WhatsApp</strong>
                    <span>{whatsapp}</span>
                  </div>
                </a>
              )}
              {phones.map((p) => (
                <a key={p} className="help-row" href={`tel:${p.replace(/[^\d+]/g, '')}`}>
                  <span className="help-ico call"><Phone size={18} /></span>
                  <div>
                    <strong>Call Us</strong>
                    <span>{p}</span>
                  </div>
                </a>
              ))}
              <button type="button" className="help-row" onClick={() => { setView('chat'); setError(''); }}>
                <span className="help-ico chat"><Headset size={18} /></span>
                <div>
                  <strong>Live chat</strong>
                  <span>Message the EBK team</span>
                </div>
              </button>
              <button type="button" className="help-row" onClick={() => { setView('ticket'); setError(''); }}>
                <span className="help-ico ticket"><Ticket size={18} /></span>
                <div>
                  <strong>Raise a ticket</strong>
                  <span>We'll SMS you when it moves</span>
                </div>
              </button>
            </div>
          )}

          {view === 'chat' && (
            <div className="help-chat">
              <button type="button" className="link small" onClick={() => setView('menu')}>Back</button>
              <div className="help-log" ref={log}>
                {(thread?.messages || []).map((m) => (
                  <div key={m._id} className={`help-bubble ${m.authorRole === 'staff' ? 'them' : 'me'}`}>
                    <p>{m.body}</p>
                  </div>
                ))}
                {!thread && <p className="muted small">Say hello — a teammate will reply here.</p>}
              </div>
              {error && <p className="field-error">{error}</p>}
              {!user && (
                <div className="help-meta">
                  <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
                  <input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              )}
              <form className="help-compose" onSubmit={sendChat}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message…" />
                <button className="btn btn-primary" disabled={busy || !draft.trim()}><Send size={16} /></button>
              </form>
            </div>
          )}

          {view === 'ticket' && (
            <form className="help-ticket" onSubmit={raiseTicket}>
              <button type="button" className="link small" onClick={() => setView('menu')}>Back</button>
              <input required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              {!user && (
                <>
                  <input required placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
                  <input required placeholder="Phone for SMS updates" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </>
              )}
              <textarea required rows={4} placeholder="What happened?" value={draft} onChange={(e) => setDraft(e.target.value)} />
              {error && <p className="field-error">{error}</p>}
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Submit ticket'}</button>
            </form>
          )}
        </div>
      )}
      <button type="button" className={`help-fab ${open ? 'open' : ''}`} onClick={() => setOpen((v) => !v)}>
        <span className="help-fab-icon"><Headset size={22} /></span>
        {!open && <span className="help-fab-label">Need help?</span>}
      </button>
    </div>
  );
}

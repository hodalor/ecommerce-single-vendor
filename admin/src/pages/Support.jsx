import { useEffect, useRef, useState } from 'react';
import { Headset, Search, Send } from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { Empty, PageHeader, Pagination, Status } from '../components/ui';

const TABS = [
  ['', 'All'],
  ['chat', 'Live chat'],
  ['ticket', 'Tickets'],
];

const STATUSES = ['open', 'assigned', 'in_progress', 'waiting', 'resolved', 'closed'];

export default function Support() {
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [active, setActive] = useState(null);
  const [thread, setThread] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef(null);

  const loadList = () =>
    api('/admin/support', { params: { kind, status, q, page, limit: 20 } })
      .then(setData)
      .catch((e) => setError(e.message));

  useEffect(() => {
    loadList();
    api('/admin/support/workers').then((d) => setWorkers(d.workers || [])).catch(() => {});
  }, [kind, status, page]);

  useEffect(() => {
    const t = setInterval(loadList, 8000);
    return () => clearInterval(t);
  }, [kind, status, q, page]);

  useEffect(() => {
    if (!active) return undefined;
    const pull = () =>
      api(`/admin/support/${active}`)
        .then((d) => setThread(d.thread))
        .catch((e) => setError(e.message));
    pull();
    const t = setInterval(pull, 4000);
    return () => clearInterval(t);
  }, [active]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [thread?.messages?.length]);

  const search = (e) => {
    e.preventDefault();
    setPage(1);
    loadList();
  };

  const send = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !active) return;
    setSending(true);
    setError('');
    try {
      const d = await api(`/admin/support/${active}/messages`, { method: 'POST', body: { body: draft } });
      setThread(d.thread);
      setDraft('');
      loadList();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const patch = async (body) => {
    if (!active) return;
    try {
      const d = await api(`/admin/support/${active}`, { method: 'PATCH', body });
      setThread(d.thread);
      loadList();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Support" subtitle="Live chats and tickets from the storefront and app." />
      {error && <div className="alert">{error}</div>}
      <div className="inbox">
        <aside className="inbox-list panel flush">
          <div className="inbox-tools">
            <div className="segmented">
              {TABS.map(([value, label]) => (
                <button key={label} type="button" className={!kind && !value ? 'active' : kind === value ? 'active' : ''} onClick={() => { setKind(value); setPage(1); }}>
                  {label}
                </button>
              ))}
            </div>
            <form className="inbox-search" onSubmit={search}>
              <Search size={15} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tickets…" />
            </form>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">Any status</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          {!data ? (
            <div className="skeleton tall" style={{ minHeight: 240 }} />
          ) : data.threads.length === 0 ? (
            <Empty icon={Headset} title="No conversations yet" text="When a shopper chats or raises a ticket, it lands here." />
          ) : (
            <ul className="thread-list">
              {data.threads.map((row) => (
                <li key={row._id}>
                  <button type="button" className={`thread-item ${active === row._id ? 'active' : ''}`} onClick={() => setActive(row._id)}>
                    <div>
                      <strong>{row.number}</strong>
                      {row.adminUnread > 0 && <em className="unread-dot">{row.adminUnread}</em>}
                      <Status value={row.status} />
                    </div>
                    <span>{row.subject || row.kind}</span>
                    <p>{row.lastMessagePreview || '—'}</p>
                    <small>{formatDate(row.lastMessageAt, true)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Pagination page={data?.page || 1} pages={data?.pages || 1} onChange={setPage} />
        </aside>

        <section className="inbox-thread panel flush">
          {!thread ? (
            <Empty icon={Headset} title="Select a conversation" text="Chats and tickets open on the right." />
          ) : (
            <>
              <div className="thread-head">
                <div>
                  <h3>{thread.number} · {thread.subject || 'Live chat'}</h3>
                  <p className="muted small">
                    {(thread.customer?.name || thread.guest?.name || 'Guest')}
                    {thread.contactPhone ? ` · ${thread.contactPhone}` : ''}
                    {thread.assignedTo?.name ? ` · Assigned to ${thread.assignedTo.name}` : ''}
                  </p>
                </div>
                <div className="thread-actions">
                  <select value={thread.assignedTo?._id || thread.assignedTo || ''} onChange={(e) => patch({ assignedTo: e.target.value || null })}>
                    <option value="">Unassigned</option>
                    {workers.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.role})</option>)}
                  </select>
                  <select value={thread.status} onChange={(e) => patch({ status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
              </div>
              <ol className="status-track">
                {STATUSES.map((s) => (
                  <li key={s} className={STATUSES.indexOf(s) <= STATUSES.indexOf(thread.status) ? 'done' : ''}>{s.replace(/_/g, ' ')}</li>
                ))}
              </ol>
              <div className="chat-log" ref={scroller}>
                {thread.messages.map((m) => (
                  <div key={m._id} className={`bubble ${m.authorRole === 'staff' ? 'staff' : 'customer'}`}>
                    <strong>{m.authorName || m.authorRole}</strong>
                    <p>{m.body}</p>
                    <small>{formatDate(m.createdAt, true)}</small>
                  </div>
                ))}
              </div>
              <form className="chat-composer" onSubmit={send}>
                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={thread.status === 'closed' ? 'Closed' : 'Reply…'}
                  disabled={thread.status === 'closed'}
                />
                <button className="btn btn-primary" disabled={sending || thread.status === 'closed' || !draft.trim()}>
                  <Send size={16} /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  );
}

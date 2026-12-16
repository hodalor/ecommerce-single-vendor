import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';

function ping() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    /* autoplay blocked until a click */
  }
}

export default function NoticeBell() {
  const { can } = useAuth();
  const allowed = can('support.inbox') || can('support.manage');
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ messages: 0, latest: [] });
  const last = useRef(null);
  const armed = useRef(false);

  useEffect(() => {
    if (!allowed) return undefined;
    const arm = () => { armed.current = true; };
    window.addEventListener('pointerdown', arm, { once: true });
    const pull = async () => {
      try {
        const d = await api('/admin/support/unread');
        if (last.current != null && d.messages > last.current && armed.current) ping();
        last.current = d.messages;
        setData(d);
      } catch {
        /* stay quiet if the inbox is unreachable */
      }
    };
    pull();
    const t = setInterval(pull, 5000);
    return () => {
      clearInterval(t);
      window.removeEventListener('pointerdown', arm);
    };
  }, [allowed]);

  if (!allowed) return null;

  return (
    <div className="notice-bell">
      <button type="button" className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Support notifications">
        <Bell size={18} />
        {data.messages > 0 && <span className="notice-count">{data.messages > 9 ? '9+' : data.messages}</span>}
      </button>
      {open && (
        <div className="notice-pop">
          <header>
            <strong>Support</strong>
            <Link to="/support" onClick={() => setOpen(false)}>Open inbox</Link>
          </header>
          {data.latest?.length ? data.latest.map((row) => (
            <Link key={row._id} to="/support" className="notice-row" onClick={() => setOpen(false)}>
              <strong>{row.number}</strong>
              <span>{row.lastMessagePreview || row.subject}</span>
              <small>{formatDate(row.lastMessageAt, true)}</small>
            </Link>
          )) : <p className="muted small">No new messages.</p>}
        </div>
      )}
    </div>
  );
}

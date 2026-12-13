import { useState } from 'react';
import { api } from '../lib/api';
import { PageHeader } from '../components/ui';

export default function Messages() {
  const [message, setMessage] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    setNotice('');
    try {
      const result = await api('/admin/messages', { method: 'POST', body: { message, to } });
      setNotice(result.sent
        ? `Queued for ${result.recipients} phone${result.recipients === 1 ? '' : 's'}.`
        : 'The message was not sent. Add the Teleconic API key on the server.');
      if (result.sent) setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Text messages"
        subtitle="Send a promotion to every customer with a phone, or to the numbers you type."
      />
      <form className="panel form-card" onSubmit={submit} style={{ maxWidth: 640 }}>
        <label className="field">
          <span>Message</span>
          <textarea rows={5} required maxLength={1600} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Weekend prices on phones are live at EBK." />
        </label>
        <label className="field">
          <span>Phone numbers <em>(optional)</em></span>
          <textarea rows={3} value={to} onChange={(e) => setTo(e.target.value)} placeholder="Leave this empty to text every customer. Or paste numbers separated by commas." />
        </label>
        {error && <div className="alert">{error}</div>}
        {notice && <p>{notice}</p>}
        <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>
      </form>
    </>
  );
}

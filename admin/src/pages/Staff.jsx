import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../lib/api';
import { Modal, PageHeader } from '../components/ui';

const EMPTY = { name: '', email: '', password: '', role: 'orders', permissions: [], isActive: true };

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [roles, setRoles] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  const load = () => api('/admin/staff').then((d) => {
    setStaff(d.staff);
    setRoles(d.roles);
    setCatalog(d.permissions);
    if (!editing) setForm((f) => ({ ...f, permissions: d.roles.find((r) => r.key === f.role)?.permissions || f.permissions }));
  }).catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const pickRole = (role) => {
    const preset = roles.find((r) => r.key === role);
    setForm((f) => ({ ...f, role, permissions: preset?.permissions || [] }));
  };

  const toggle = (key) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(key) ? f.permissions.filter((k) => k !== key) : [...f.permissions, key],
    }));
  };

  const close = () => {
    setOpen(false);
    setEditing(null);
    setForm({ ...EMPTY, permissions: roles.find((r) => r.key === 'orders')?.permissions || [] });
  };

  const edit = (user) => {
    setEditing(user._id);
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      permissions: user.permissions || [],
      isActive: user.isActive !== false,
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = { name: form.name, role: form.role, permissions: form.permissions, isActive: form.isActive };
      if (form.password) body.password = form.password;
      if (editing) await api(`/admin/staff/${editing}`, { method: 'PATCH', body });
      else await api('/admin/staff', { method: 'POST', body: { ...body, email: form.email, password: form.password } });
      close();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const groups = catalog.reduce((acc, item) => {
    acc[item.group] = acc[item.group] || [];
    acc[item.group].push(item);
    return acc;
  }, {});
  const locked = form.role === 'admin';

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Give each person only the parts of the store they work on."
        actions={<button type="button" className="btn btn-primary" onClick={() => { close(); setOpen(true); }}><Plus size={16} /> Add user</button>}
      />
      {error && <div className="alert">{error}</div>}
      {open && (
      <Modal wide title={editing ? 'Edit user' : 'Add a user'} onClose={close}>
      <form className="form-card" onSubmit={save}>
        <div className="form-grid">
          <label className="field">Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label className="field">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required disabled={Boolean(editing)} /></label>
          <label className="field">{editing ? 'New password' : 'Password'}<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!editing} placeholder={editing ? 'Leave blank to keep' : ''} /></label>
          <label className="field">Role
            <select value={form.role} onChange={(e) => pickRole(e.target.value)}>
              {roles.map((role) => <option key={role.key} value={role.key}>{role.label}</option>)}
            </select>
          </label>
        </div>
        <p className="muted small">{roles.find((r) => r.key === form.role)?.description}</p>
        <div className="perm-grid">
          {Object.entries(groups).map(([group, items]) => (
            <fieldset key={group} disabled={locked}>
              <legend>{group}</legend>
              {items.map((item) => (
                <label key={item.key} className="check">
                  <input type="checkbox" checked={locked || form.permissions.includes(item.key)} onChange={() => toggle(item.key)} />
                  {item.label}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        {locked && <p className="muted small">Owners always have every permission.</p>}
        <label className="check"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Account is active</label>
        <div className="row-actions">
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save user' : 'Create user'}</button>
          <button type="button" className="btn" onClick={close}>Cancel</button>
        </div>
      </form>
      </Modal>
      )}

      <section className="panel" style={{ marginTop: 18 }}>
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th></th></tr></thead>
          <tbody>
            {staff.map((user) => (
              <tr key={user._id}>
                <td><strong>{user.name}</strong>{!user.isActive && <span className="pill pill-amber">Disabled</span>}</td>
                <td>{user.email}</td>
                <td>{roles.find((r) => r.key === user.role)?.label || user.role}</td>
                <td className="muted small">{(user.permissions || []).length} permissions</td>
                <td className="right"><button type="button" className="btn btn-sm" onClick={() => edit(user)}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

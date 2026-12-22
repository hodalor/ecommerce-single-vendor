import { useEffect, useState } from 'react';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, FALLBACK_IMG } from '../lib/api';
import { childCategories, orderedCategories, parentId } from '../lib/categoryTree';
import { PageHeader, Modal, Empty } from '../components/ui';
import ImageUploader from '../components/ImageUploader';

const ICONS = ['smartphone', 'laptop', 'tv', 'watch', 'gamepad', 'headphones', 'camera', 'home', 'plug'];
const EMPTY = { name: '', description: '', image: '', icon: 'smartphone', sortOrder: 0, isActive: true, parent: '' };

export default function Categories() {
  const [categories, setCategories] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/categories', { params: { all: true } }).then((d) => setCategories(d.categories));
  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const { _id, name, description, image, icon, sortOrder, isActive, parent } = editing;
    const body = { name, description, image, icon, sortOrder: Number(sortOrder), isActive, parent: parent || null };
    try {
      if (_id) await api(`/admin/categories/${_id}`, { method: 'PATCH', body });
      else await api('/admin/categories', { method: 'POST', body });
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await api(`/admin/categories/${c._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  const parentChoices = (categories || []).filter((c) => {
    if (!editing?._id) return !parentId(c);
    if (String(c._id) === String(editing._id)) return false;
    if (parentId(c)) return false;
    return true;
  });
  const editingHasChildren = editing?._id && categories?.some((c) => parentId(c) === String(editing._id));

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Create a parent category, then add subcategories under it"
        actions={<button className="btn btn-primary" onClick={() => { setError(''); setEditing(EMPTY); }}><Plus size={18} /> New category</button>}
      />

      {!categories ? (
        <div className="skeleton tall" />
      ) : categories.length === 0 ? (
        <section className="panel"><Empty icon={FolderTree} title="No categories yet" text="Create categories before adding products." /></section>
      ) : (
        <div className="cat-cards">
          {orderedCategories(categories).map((c) => {
            const parent = categories.find((item) => String(item._id) === parentId(c));
            const kids = childCategories(categories, c._id).length;
            return (
              <div key={c._id} className={`cat-card ${c.isActive ? '' : 'inactive'} ${parent ? 'nested' : ''}`}>
                <img src={c.image || FALLBACK_IMG} alt="" />
                <div className="cat-card-body">
                  <strong>{c.name}</strong>
                  <span>
                    {parent ? `Under ${parent.name}` : kids ? `${kids} subcategor${kids === 1 ? 'y' : 'ies'}` : 'Top level'}
                    {' · '}
                    {c.productCount} products{!c.isActive && ' · Hidden'}
                  </span>
                </div>
                <div className="cat-card-actions">
                  <button className="icon-btn" onClick={() => { setError(''); setEditing({ ...c, parent: parentId(c) }); }}><Pencil size={16} /></button>
                  <button className="icon-btn danger" onClick={() => remove(c)}><Trash2 size={16} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal
          title={editing._id ? 'Edit category' : 'New category'}
          onClose={() => setEditing(null)}
          footer={<><button className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" form="cat-form">Save</button></>}
        >
          <form id="cat-form" className="stack" onSubmit={save}>
            <label className="field"><span>Name</span><input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></label>
            <label className="field">
              <span>Parent category</span>
              <select
                value={editing.parent || ''}
                disabled={Boolean(editingHasChildren)}
                onChange={(e) => setEditing({ ...editing, parent: e.target.value })}
              >
                <option value="">None — top-level category</option>
                {parentChoices.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <em>{editingHasChildren ? 'Move its subcategories first to place this under another category.' : 'Subcategories appear as a menu under their parent.'}</em>
            </label>
            <label className="field"><span>Description</span><textarea rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label>
            <div className="field">
              <span>Image</span>
              <ImageUploader aspect="wide" folder="categories" value={editing.image || ''} onChange={(image) => setEditing((e) => ({ ...e, image }))} />
            </div>
            <div className="form-row">
              <label className="field">
                <span>Icon</span>
                <select value={editing.icon || ''} onChange={(e) => setEditing({ ...editing, icon: e.target.value })}>
                  {ICONS.map((i) => <option key={i}>{i}</option>)}
                </select>
              </label>
              <label className="field"><span>Sort order</span><input type="number" value={editing.sortOrder} onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })} /></label>
            </div>
            <label className="toggle"><input type="checkbox" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} /><span>Visible in store</span></label>
            {error && <div className="alert">{error}</div>}
          </form>
        </Modal>
      )}
    </>
  );
}

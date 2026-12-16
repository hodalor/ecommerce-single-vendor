import { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { uploadImages, FALLBACK_IMG, mediaUrl } from '../lib/api';

/**
 * Upload image files (stored on Google Cloud Storage, or locally in development) or paste a URL.
 * Works for one image (`value` is a string) or many (`multiple`, `value` is an array; the first is the cover).
 */
export default function ImageUploader({ value, onChange, folder = 'misc', multiple = false, aspect = 'square', hint }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState('');
  const [pending, setPending] = useState([]);

  const images = multiple ? value || [] : value ? [value] : [];

  const add = (urls) => {
    if (!urls.length) return;
    onChange(multiple ? [...images, ...urls] : urls[0]);
  };
  const remove = (i) => onChange(multiple ? images.filter((_, j) => j !== i) : '');
  const makeCover = (i) => onChange([images[i], ...images.filter((_, j) => j !== i)]);

  const upload = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setError('');
    setBusy(true);
    const blobs = list.map((f) => URL.createObjectURL(f));
    setPending(blobs);
    try {
      add(await uploadImages(multiple ? list : list.slice(0, 1), folder));
    } catch (err) {
      setError(err.message);
    } finally {
      blobs.forEach((b) => URL.revokeObjectURL(b));
      setPending([]);
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const addUrl = () => {
    const u = url.trim();
    if (!/^https?:\/\//.test(u)) return setError('Enter a full image URL starting with http(s)://');
    setError('');
    add([u]);
    setUrl('');
    setShowUrl(false);
  };

  const canAdd = multiple || images.length === 0;

  return (
    <div className="uploader">
      <div className={`images-grid ${aspect}`}>
        {images.map((src, i) => (
          <div key={src + i} className="image-tile">
            <img src={mediaUrl(src)} alt="" onError={(e) => (e.currentTarget.src = FALLBACK_IMG)} />
            {multiple && i === 0 && <span className="cover">Cover</span>}
            {multiple && i > 0 && (
              <button type="button" className="make-cover" onClick={() => makeCover(i)}>Set cover</button>
            )}
            <button type="button" onClick={() => remove(i)} title="Remove"><Trash2 size={14} /></button>
          </div>
        ))}
        {pending.map((src) => (
          <div key={src} className="image-tile">
            <img src={src} alt="" />
          </div>
        ))}
        {canAdd && (
          <button
            type="button"
            className={`image-tile add drop ${dragging ? 'dragging' : ''}`}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}
            disabled={busy}
          >
            {busy ? <Loader2 size={22} className="spin" /> : <ImagePlus size={22} />}
            <span>{busy ? 'Uploading…' : multiple ? 'Upload images' : 'Upload image'}</span>
            <em>or drag & drop</em>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => upload(e.target.files)} />
      <div className="uploader-foot">
        {hint && <span className="muted small">{hint}</span>}
        {canAdd && (
          <button type="button" className="link small" onClick={() => setShowUrl((s) => !s)}>
            <Link2 size={13} /> {showUrl ? 'Cancel' : 'Use an image URL instead'}
          </button>
        )}
      </div>
      {showUrl && (
        <div className="inline-add">
          <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addUrl())} placeholder="https://…" />
          <button type="button" className="btn btn-outline" onClick={addUrl}>Add</button>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

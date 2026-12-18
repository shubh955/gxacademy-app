'use client';
// Pick an image from the site's images or upload a new one (saved to /uploads).
import { useState } from 'react';
import { api, toast } from '@/lib/client';

export default function ImagePicker({ value, onChange, images, error, label = 'Image', disabled }: { value: string; onChange: (v: string) => void; images: string[]; error?: string; label?: string; disabled?: boolean }) {
  const [list, setList] = useState(images);
  const [busy, setBusy] = useState(false);
  async function upload(file: File) {
    const fd = new FormData(); fd.append('file', file);
    setBusy(true);
    try {
      const r = await api<{ url: string }>('/api/admin/uploads', { form: fd });
      setList(l => [r.url, ...l]); onChange(r.url); toast('Image uploaded');
    } catch (e) { toast('Upload failed', e instanceof Error ? e.message : ''); }
    finally { setBusy(false); }
  }
  return (
    <div className={'a-field' + (error ? ' has-err' : '')}>
      <label htmlFor="f-image">{label}</label>
      <div className="a-imgpick">
        {value ? <img src={value} alt="" className="a-thumb" /> : <div className="a-thumb a-thumb-empty">No image</div>}
        <div className="a-grow">
          <select id="f-image" className="a-input" value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
            <option value="">No image</option>
            {!list.includes(value) && value && <option value={value}>{value}</option>}
            {list.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
          {!disabled && (
            <label className="a-btn a-btn-line a-btn-sm mt1 a-upload">
              {busy ? 'Uploading…' : 'Upload image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { const fl = e.target.files?.[0]; if (fl) upload(fl); e.target.value = ''; }} />
            </label>
          )}
          <div className="a-help">JPG, PNG or WebP, up to 3 MB.</div>
        </div>
      </div>
      {error && <div className="a-err">{error}</div>}
    </div>
  );
}

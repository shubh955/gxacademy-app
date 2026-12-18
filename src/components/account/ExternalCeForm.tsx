'use client';
// Track External CE: upload form. The browser checks the file first; the server checks everything again.
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast } from '@/lib/client';

const MAX = 5 * 1024 * 1024;
export default function ExternalCeForm({ today }: { today: string }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const fd = new FormData(f);
    const file = fd.get('file') as File | null;
    const title = String(fd.get('title') || '').trim(), venue = String(fd.get('venue') || '').trim(), date = String(fd.get('date') || ''), hours = Number(fd.get('hours'));
    if (!title || !venue || !date || !(hours > 0)) return setErr('Please fill in every field.');
    if (date > today) return setErr('Please check the date. It must not be in the future.');
    if (!file || !file.size) return setErr('Please attach your certificate.');
    if (file.size > MAX) return setErr('The file is larger than 5 MB.');
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return setErr('Please upload a PDF, JPG or PNG file.');
    setErr(''); setBusy(true);
    try {
      const r = await api<{ entry: { title: string; status: string } }>('/api/external-ce', { form: fd });
      toast(r.entry.status === 'approved' ? 'Added' : 'Submitted for approval',
        r.entry.status === 'approved' ? `${r.entry.title} is now in Events CE.` : `${r.entry.title} will be added to Events CE once an admin approves it.`);
      form.current?.reset();
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <form ref={form} className="boxed form" onSubmit={submit} noValidate>
      <h3 className="mb0">Add an entry</h3>
      {err && <div className="alert alert-bad" role="alert">{err}</div>}
      <div className="field"><label htmlFor="x-title">Course or event title *</label><input id="x-title" name="title" required maxLength={200} placeholder="e.g. AVA Annual Conference 2026" /></div>
      <div className="grid g2" style={{ gap: 16 }}>
        <div className="field"><label htmlFor="x-date">Date completed *</label><input id="x-date" name="date" type="date" max={today} min="2000-01-01" required /></div>
        <div className="field"><label htmlFor="x-hours">Credit hours *</label><input id="x-hours" name="hours" type="number" min="0.5" max="40" step="0.5" required /></div>
      </div>
      <div className="field"><label htmlFor="x-venue">Venue or provider *</label><input id="x-venue" name="venue" required maxLength={200} /></div>
      <div className="field"><label htmlFor="x-file">Certificate (PDF, JPG or PNG, max 5 MB) *</label><input id="x-file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required /></div>
      <button className="btn btn-gold" disabled={busy}>{busy ? 'Sending…' : 'Submit for approval'}</button>
    </form>
  );
}

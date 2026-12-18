'use client';
import { useState } from 'react';
import { api } from '@/lib/client';

export default function ContactForm({ name, email }: { name: string; email: string }) {
  const [sent, setSent] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    try { await api('/api/contact', { body: Object.fromEntries(f.entries()) }); setSent(true); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (sent) return <div className="alert alert-ok">Thanks! Your message has been sent. We usually reply within one business day.</div>;
  return (
    <form className="form boxed" onSubmit={submit}>
      {err && <div className="alert alert-bad">{err}</div>}
      <input name="website" tabIndex={-1} autoComplete="off" style={{ position: 'absolute', left: -9999 }} aria-hidden="true" />
      <div className="grid g2" style={{ gap: 16 }}>
        <div className="field"><label>Name</label><input name="name" required minLength={2} defaultValue={name} /></div>
        <div className="field"><label>Email</label><input name="email" type="email" required defaultValue={email} /></div>
      </div>
      <div className="field"><label>Subject</label><select name="subject"><option>My account</option><option>CPD points</option><option>Events</option><option>Technical problem</option><option>Other</option></select></div>
      <div className="field"><label>Message</label><textarea name="message" rows={5} required minLength={5} /></div>
      <button className="btn btn-gold" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
    </form>
  );
}

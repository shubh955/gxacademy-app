'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, ClientError } from '@/lib/client';

const JOBS: [string, string][] = [['Veterinarian', 'vet'], ['Vet Nurse', 'nurse'], ['Vet Technician', 'tech'], ['Practice Manager', 'other'], ['Student', 'student'], ['Other', 'other']];
export default function RegisterForm() {
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState<{ name: string; email: string; pending: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const job = String(f.get('job') || '');
    const b = {
      firstName: f.get('first'), lastName: f.get('last'), email: f.get('email'), phone: f.get('phone'), jobTitle: job,
      profession: (JOBS.find(j => j[0] === job) || ['', 'other'])[1], practice: f.get('practice'), city: f.get('state'), country: f.get('country'),
      password: f.get('password'), terms: f.get('terms') === 'on', website: f.get('website') || '',
    };
    const local: Record<string, string> = {};
    for (const k of ['first', 'last', 'email', 'phone', 'job', 'practice', 'state', 'password']) if (!String(f.get(k) || '').trim()) local[k] = 'This field is required.';
    if (b.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email))) local.email = 'Please enter a valid email.';
    if (String(f.get('password')) !== String(f.get('password2'))) local.password2 = 'The two passwords do not match.';
    setErrs(local); setMsg('');
    if (!b.terms) setMsg('Please accept the terms to continue.');
    if (Object.keys(local).length || !b.terms) return;
    setBusy(true);
    try {
      const r = await api<{ pending: boolean }>('/api/auth/register', { body: b });
      setDone({ name: String(b.firstName), email: String(b.email), pending: r.pending });
    } catch (x) {
      const d = (x as ClientError).details || {};
      const map: Record<string, string> = { firstName: 'first', lastName: 'last', jobTitle: 'job', city: 'state' };
      setErrs(Object.fromEntries(Object.entries(d).map(([k, v]) => [map[k] || k, v])));
      setMsg((x as Error).message);
    } finally { setBusy(false); }
  }
  if (done) return (<>
    <h1>Thanks, {done.name}!</h1>
    <div className="alert alert-ok">{done.pending ? <>Your sign-up has been received and is waiting for approval. We have emailed <b>{done.email}</b> with the next steps.</> : <>Your account is ready. You can log in now.</>}</div>
    <Link className="btn btn-navy mt1" href="/login">Back to login</Link>
  </>);
  const F = ({ n, label, type = 'text', children }: { n: string; label: string; type?: string; children?: React.ReactNode }) => (
    <div className={'field' + (errs[n] ? ' err' : '')}><label>{label} *</label>{children || <input name={n} type={type} />}{errs[n] && <div className="ferr">{errs[n]}</div>}</div>
  );
  return (<>
    <h1>Sign up</h1><p className="muted mt0">Create your GX Academy account. A team member checks each new sign-up before it is approved.</p>
    {msg && <div className="alert alert-bad mb2">{msg}</div>}
    <form className="form" onSubmit={submit} noValidate>
      <input name="website" tabIndex={-1} autoComplete="off" style={{ position: 'absolute', left: -9999 }} aria-hidden="true" />
      <div className="grid g2" style={{ gap: 16 }}>
        {F({ n: 'first', label: 'First name' })}{F({ n: 'last', label: 'Last name' })}
        {F({ n: 'email', label: 'Email', type: 'email' })}{F({ n: 'phone', label: 'Phone' })}
        {F({ n: 'job', label: 'Job title', children: <select name="job" defaultValue=""><option value="">Select…</option>{JOBS.map(j => <option key={j[0]}>{j[0]}</option>)}</select> })}
        {F({ n: 'practice', label: 'Practice name' })}
        {F({ n: 'state', label: 'State / City' })}
        {F({ n: 'country', label: 'Country', children: <select name="country"><option>Australia</option><option>New Zealand</option><option>Other</option></select> })}
        {F({ n: 'password', label: 'Password', type: 'password' })}{F({ n: 'password2', label: 'Confirm password', type: 'password' })}
      </div>
      <p className="hint" style={{ marginTop: -6 }}>At least 8 characters, with a letter and a number.</p>
      <label className="small row" style={{ gap: 8 }}><input type="checkbox" name="terms" /> I agree to the <Link href="/terms">Terms &amp; Conditions</Link> and <Link href="/privacy">Privacy Policy</Link></label>
      <button className="btn btn-gold" disabled={busy}>{busy ? 'Sending…' : 'Create account'}</button>
    </form>
    <div className="alt">Already have an account? <Link href="/login">Log in</Link></div>
  </>);
}

'use client';
// My Profile: edit details (PATCH /api/me) and change password (POST /api/me/password).
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast, ClientError } from '@/lib/client';
import LtvButton from './LtvButton';

export type ProfileData = { firstName: string; lastName: string; displayName: string; email: string; phone: string; jobTitle: string; city: string; country: string; profession: string };
const PROFESSIONS: [string, string][] = [['vet', 'Veterinarian'], ['nurse', 'Vet nurse'], ['tech', 'Vet technician'], ['student', 'Student'], ['other', 'Other']];

function Field({ name, label, value, onChange, readOnly, type = 'text', error }: { name: string; label: string; value: string; onChange?: (v: string) => void; readOnly?: boolean; type?: string; error?: string }) {
  return (
    <div className="field">
      <label htmlFor={'p-' + name}>{label}</label>
      <input id={'p-' + name} name={name} type={type} value={value} readOnly={readOnly} style={readOnly ? { background: '#f3f5f8' } : undefined}
        onChange={e => onChange?.(e.target.value)} aria-invalid={!!error} />
      {error && <span className="small" style={{ color: '#b42318' }}>{error}</span>}
    </div>
  );
}

export function DetailsForm({ initial }: { initial: ProfileData }) {
  const [d, setD] = useState(initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const set = (k: keyof ProfileData) => (v: string) => setD(x => ({ ...x, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!d.firstName.trim()) local.firstName = 'Required';
    if (!d.lastName.trim()) local.lastName = 'Required';
    if (d.displayName.trim().length < 2) local.displayName = 'Required';
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const { email: _e, ...rest } = d; void _e;
      await api('/api/me', { method: 'PATCH', body: rest });
      toast('Profile saved', 'Your details are updated.');
      router.refresh();
    } catch (x) {
      if (x instanceof ClientError && x.details) setErrs(x.details);
      toast('Not saved', (x as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <form className="boxed form" onSubmit={save} noValidate>
      <h3 className="mb0">Personal details</h3>
      <div className="grid g2" style={{ gap: 16 }}>
        <Field name="firstName" label="First name" value={d.firstName} onChange={set('firstName')} error={errs.firstName} />
        <Field name="lastName" label="Last name" value={d.lastName} onChange={set('lastName')} error={errs.lastName} />
        <Field name="displayName" label="Name on certificates" value={d.displayName} onChange={set('displayName')} error={errs.displayName} />
        <Field name="email" label="Email (login)" value={d.email} readOnly />
        <Field name="phone" label="Phone" value={d.phone} onChange={set('phone')} error={errs.phone} />
        <Field name="jobTitle" label="Job title" value={d.jobTitle} onChange={set('jobTitle')} error={errs.jobTitle} />
        <div className="field">
          <label htmlFor="p-profession">Profession</label>
          <select id="p-profession" value={d.profession} onChange={e => set('profession')(e.target.value)}>
            {PROFESSIONS.map(p => <option key={p[0]} value={p[0]}>{p[1]}</option>)}
          </select>
        </div>
        <Field name="city" label="State / City" value={d.city} onChange={set('city')} error={errs.city} />
        <Field name="country" label="Country" value={d.country} onChange={set('country')} error={errs.country} />
      </div>
      <div className="row">
        <button className="btn btn-gold" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        <LtvButton myAccount what="Your card details and subscription" label={<>Card &amp; subscription ›</>} />
      </div>
      <p className="small muted mb0">To change your email address, please contact support.</p>
    </form>
  );
}

export function PasswordForm() {
  const [cur, setCur] = useState(''), [next, setNext] = useState(''), [again, setAgain] = useState('');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!cur || !next) return setErr('Please fill in every field.');
    if (next.length < 8 || !/[0-9]/.test(next) || !/[A-Za-z]/.test(next)) return setErr('The new password needs at least 8 characters, with a letter and a number.');
    if (next !== again) return setErr('The new passwords do not match.');
    setErr(''); setBusy(true);
    try {
      await api('/api/me/password', { body: { current: cur, next } });
      setCur(''); setNext(''); setAgain('');
      toast('Password changed', 'Use your new password next time you log in.');
    } catch (x) {
      const d = x instanceof ClientError ? x.details : undefined;
      setErr((x as Error).message + (d?.next ? ' ' + d.next + '.' : ''));
    } finally { setBusy(false); }
  }
  return (
    <form className="boxed form" onSubmit={save} noValidate>
      <h3 className="mb0">Change password</h3>
      {err && <div className="alert alert-bad" role="alert">{err}</div>}
      <div className="field"><label htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" autoComplete="current-password" value={cur} onChange={e => setCur(e.target.value)} /></div>
      <div className="grid g2" style={{ gap: 16 }}>
        <div className="field"><label htmlFor="pw-new">New password</label><input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} /></div>
        <div className="field"><label htmlFor="pw-again">New password again</label><input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></div>
      </div>
      <p className="small muted mb0">At least 8 characters, with a letter and a number.</p>
      <div className="row"><button className="btn btn-line" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></div>
    </form>
  );
}

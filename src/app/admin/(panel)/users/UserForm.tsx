'use client';
// Create a user, or edit an existing user's details (same form).
import { useRouter } from 'next/navigation';
import { useForm, Field } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';

const PROFESSIONS = [{ value: 'vet', label: 'Veterinarian' }, { value: 'nurse', label: 'Vet nurse' }, { value: 'tech', label: 'Vet technician' }, { value: 'student', label: 'Student' }, { value: 'other', label: 'Other' }];

type Opt = { value: string | number; label: string };
export default function UserForm({ mode, user, roles, practices = [], practiceRequired, readOnly }: {
  mode: 'create' | 'edit'; user?: Record<string, any>; roles: Opt[]; practices?: Opt[]; practiceRequired?: boolean; readOnly?: boolean;
}) {
  const router = useRouter();
  const f = useForm({
    firstName: user?.firstName || '', lastName: user?.lastName || '', displayName: user?.displayName || '', email: user?.email || '',
    phone: user?.phone || '', jobTitle: user?.jobTitle || '', profession: user?.profession || 'vet', city: user?.city || '', country: user?.country || 'Australia',
    role: user?.role || 'subscriber', practiceId: '' as string | number, passwordMode: 'email', password: '', subscriptionStatus: user?.subscriptionStatus || 'active',
  });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'create') {
      const r = await f.submit<{ user: { id: number } }>('/api/admin/users', 'POST', { ...f.v, practiceId: f.v.practiceId ? Number(f.v.practiceId) : null }, 'User created');
      if (r) router.push(`/admin/users/${r.user.id}`);
    } else {
      const { firstName, lastName, displayName, email, phone, jobTitle, profession, city, country, subscriptionStatus } = f.v;
      const r = await f.submit(`/api/admin/users/${user!.id}`, 'PATCH', { firstName, lastName, displayName, email, phone, jobTitle, profession, city, country, subscriptionStatus }, 'Details saved');
      if (r) router.refresh();
    }
  }
  return (
    <form onSubmit={save}>
      <Card title={mode === 'create' ? 'Details' : 'Profile'}>
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="a-form-grid">
            <Field f={f} name="firstName" label="First name" required />
            <Field f={f} name="lastName" label="Last name" required />
            <Field f={f} name="displayName" label="Display name" help={mode === 'create' ? 'Leave empty to use “Dr First Last” for vets, or “First Last”.' : undefined} required={mode === 'edit'} />
            <Field f={f} name="email" label="Email" type="email" required />
            <Field f={f} name="jobTitle" label="Job title" />
            <Field f={f} name="profession" label="Profession" type="select" options={PROFESSIONS} />
            <Field f={f} name="phone" label="Phone" />
            <Field f={f} name="city" label="City" />
            <Field f={f} name="country" label="Country" />
            {mode === 'edit' && <Field f={f} name="subscriptionStatus" label="Subscription" type="select" options={['active', 'expiring', 'expired', 'payment_failed', 'cancelled'].map(s => ({ value: s, label: s.replace('_', ' ') }))} help="Normally set by Let's Talk Vet." />}
            {mode === 'create' && <>
              <Field f={f} name="role" label="Role" type="select" options={roles} />
              <Field f={f} name="practiceId" label="Practice" type="select" required={practiceRequired} options={[{ value: '', label: practiceRequired ? 'Choose a practice' : 'No practice' }, ...practices]} />
              <Field f={f} name="passwordMode" label="Password" type="select" options={[{ value: 'email', label: 'Email a link to set the password (7 days)' }, { value: 'set', label: 'Set a password now' }]} />
              {f.v.passwordMode === 'set' && <Field f={f} name="password" label="New password" type="password" help="At least 8 characters with a letter and a number." />}
            </>}
          </div>
        </fieldset>
        {!readOnly && <div className="a-acts"><button className="a-btn a-btn-gold" disabled={f.busy}>{f.busy ? 'Saving…' : mode === 'create' ? 'Create user' : 'Save details'}</button></div>}
      </Card>
    </form>
  );
}

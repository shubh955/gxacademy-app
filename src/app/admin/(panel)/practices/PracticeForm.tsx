'use client';
import { useRouter } from 'next/navigation';
import { useForm, Field } from '@/components/admin/form';

export const SUBS = ['active', 'expiring', 'expired', 'payment_failed', 'cancelled'].map(s => ({ value: s, label: s.replace('_', ' ') }));
export const STATES = ['', 'ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'].map(s => ({ value: s, label: s || '—' }));

export default function PracticeForm({ practice, scoped, onDone, readOnly }: { practice?: Record<string, any>; scoped: boolean; onDone?: (id: number) => void; readOnly?: boolean }) {
  const router = useRouter();
  const f = useForm({
    name: practice?.name || '', brand: practice?.brand || 'GreenCross', state: practice?.state || '', seats: practice?.seats ?? 5,
    subscriptionStatus: practice?.subscriptionStatus || 'active', ltvId: practice?.ltvId || '',
  });
  return (
    <form onSubmit={async e => {
      e.preventDefault();
      const r = await f.submit<{ practice: { id: number } }>(practice ? `/api/admin/practices/${practice.id}` : '/api/admin/practices', practice ? 'PATCH' : 'POST', undefined, practice ? 'Practice saved' : 'Practice created');
      if (r) { router.refresh(); onDone?.(r.practice.id); }
    }}>
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="a-form-grid">
          <Field f={f} name="name" label="Name" required className="a-span2" />
          <Field f={f} name="brand" label="Brand" disabled={scoped} help={scoped ? 'Your role manages GreenCross practices only.' : 'GreenCross, or a partner brand.'} />
          <Field f={f} name="state" label="State" type="select" options={STATES} />
          <Field f={f} name="seats" label="Seats" type="number" min={0} />
          <Field f={f} name="subscriptionStatus" label="Subscription" type="select" options={SUBS} />
          <Field f={f} name="ltvId" label="Let's Talk Vet id" />
        </div>
      </fieldset>
      {!readOnly && <div className="a-acts"><button className="a-btn a-btn-gold" disabled={f.busy}>{practice ? 'Save practice' : 'Create practice'}</button></div>}
    </form>
  );
}

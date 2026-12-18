'use client';
import { useRouter } from 'next/navigation';
import { useForm, Field } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import { sydDate } from '@/lib/util';

export default function CorrectionForm({ userId }: { userId: number }) {
  const router = useRouter();
  const blank = { title: 'CE correction', structured: 0 as number | string, unstructured: 0 as number | string, reason: '', earnedOn: sydDate() };
  const f = useForm(blank);
  return (
    <Card title="Add a CE correction">
      <p className="a-muted a-small">Adds a new line to the learner&apos;s CE record. Use a minus number to take points away. Existing records are never changed.</p>
      <form onSubmit={async e => {
        e.preventDefault();
        if (await f.submit(`/api/admin/users/${userId}/corrections`, 'POST', undefined, 'Correction added')) { f.setAll(blank); router.refresh(); }
      }}>
        <div className="a-form-grid">
          <Field f={f} name="title" label="Title shown to the learner" required />
          <Field f={f} name="earnedOn" label="Date" type="date" required />
          <Field f={f} name="structured" label="Structured points" type="number" step="0.5" />
          <Field f={f} name="unstructured" label="Unstructured points" type="number" step="0.5" />
          <Field f={f} name="reason" label="Reason" type="textarea" rows={2} required className="a-span2" />
        </div>
        <div className="a-acts"><button className="a-btn a-btn-gold" disabled={f.busy}>Add correction</button></div>
      </form>
    </Card>
  );
}

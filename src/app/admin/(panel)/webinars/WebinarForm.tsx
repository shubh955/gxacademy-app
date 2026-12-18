'use client';
import { useRouter } from 'next/navigation';
import { useForm, Field, OtherErrors, useAct, confirmBox } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import ImagePicker from '@/components/admin/ImagePicker';

type Opt = { value: string; label: string };
const IDEAL = ['Both', 'Veterinarians', 'Vet Nurses/Technicians'].map(v => ({ value: v, label: v }));

export default function WebinarForm({ webinar, speakers, liveCourses, images, canEdit }: { webinar: Record<string, any> | null; speakers: Opt[]; liveCourses: Opt[]; images: string[]; canEdit: boolean }) {
  const router = useRouter();
  const { act, busy } = useAct();
  const w = webinar || {};
  const f = useForm({
    title: w.title || '', slug: w.slug || '', summary: w.summary || '', image: w.image || '', provider: w.provider || 'VetEducation', idealFor: w.idealFor || 'Both',
    startsAt: w.startsAt || '', durationMin: w.durationMin ?? 60, points: w.points ?? 1, lectureNo: w.lectureNo ?? 1,
    liveCourseId: w.liveCourseId ? String(w.liveCourseId) : '', speakerId: w.speakerId ? String(w.speakerId) : '',
    bigmarkerId: w.bigmarkerId || '', joinUrl: w.joinUrl || '', status: w.status || 'draft',
  });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const data = { ...f.v, liveCourseId: f.v.liveCourseId ? Number(f.v.liveCourseId) : null, speakerId: f.v.speakerId ? Number(f.v.speakerId) : null };
    if (webinar) { if (await f.submit(`/api/admin/webinars/${webinar.id}`, 'PATCH', data, 'Webinar saved')) router.refresh(); }
    else { const r = await f.submit<{ webinar: { id: number } }>('/api/admin/webinars', 'POST', data, 'Webinar created'); if (r) router.push(`/admin/webinars/${r.webinar.id}`); }
  }
  const shown = Object.keys(f.v);
  return (
    <form onSubmit={save}>
      <OtherErrors f={f} shown={shown} />
      <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0 }}>
        <Card title="Webinar">
          <div className="a-form-grid">
            <Field f={f} name="title" label="Title" required className="a-span2" />
            <Field f={f} name="slug" label="Slug" help="Leave empty to make it from the title." />
            <Field f={f} name="status" label="Status" type="select" options={[{ value: 'draft', label: 'Draft (hidden)' }, { value: 'published', label: 'Published' }]} />
            <Field f={f} name="startsAt" label="Starts (Sydney time)" type="datetime-local" required help="Enter Sydney local time; daylight saving is handled for you." />
            <Field f={f} name="durationMin" label="Length (minutes)" type="number" min={5} />
            <Field f={f} name="points" label="CE points (structured)" type="number" step="0.5" min={0} />
            <Field f={f} name="lectureNo" label="Lecture number" type="number" min={1} />
            <Field f={f} name="speakerId" label="Speaker" type="select" options={[{ value: '', label: 'None' }, ...speakers]} />
            <Field f={f} name="liveCourseId" label="Part of live course" type="select" options={[{ value: '', label: 'None' }, ...liveCourses]} />
            <Field f={f} name="provider" label="Provider" />
            <Field f={f} name="idealFor" label="Ideal for" type="select" options={IDEAL} />
            <Field f={f} name="bigmarkerId" label="BigMarker id" help="Used to read attendance." />
            <Field f={f} name="joinUrl" label="Join URL" placeholder="https://…" />
            <Field f={f} name="summary" label="Summary" type="textarea" rows={3} className="a-span2" />
            <div className="a-span2"><ImagePicker value={f.v.image} onChange={x => f.set('image', x)} images={images} error={f.errors.image} disabled={!canEdit} /></div>
          </div>
        </Card>
      </fieldset>
      {canEdit && (
        <div className="a-savebar">
          {webinar && (webinar.deleted
            ? <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => act(`/api/admin/webinars/${webinar.id}/restore`, {}, 'Webinar restored')}>Restore</button>
            : <button type="button" className="a-btn a-btn-line" style={{ color: '#b42318' }} disabled={busy} onClick={async () => {
              if (await confirmBox({ title: 'Delete webinar?', message: 'It is hidden from the site. Attendance and CE stay. It can be restored.', ok: 'Delete', danger: true }) !== false)
                act(`/api/admin/webinars/${webinar.id}`, { method: 'DELETE' }, 'Webinar deleted');
            }}>Delete</button>)}
          <span className="a-grow" />
          <button className="a-btn a-btn-gold" disabled={f.busy}>{f.busy ? 'Saving…' : webinar ? 'Save webinar' : 'Create webinar'}</button>
        </div>
      )}
    </form>
  );
}

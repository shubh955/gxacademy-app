import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { fmtDateTime } from '@/lib/util';
import { dateToSydLocal } from '@/lib/admin/time';
import { imageChoices } from '@/lib/admin/images';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';
const IDEAL = ['Both', 'Veterinarians', 'Vet Nurses/Technicians'].map(v => ({ value: v, label: v }));

export default async function LiveCourses() {
  const u = await requireAdmin('webinars');
  const rows = await db.liveCourse.findMany({ include: { _count: { select: { webinars: true } } }, orderBy: { startsAt: 'desc' } });
  const edit = canEdit(u.role, 'webinars');
  return (
    <>
      <PageHead title="Live courses" sub="Multi-lecture live events (conferences). Webinars can belong to a live course. Times are Sydney time." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/live-courses" noun="live course" canEdit={edit} csvName="live-courses" images={await imageChoices()}
        deleteMessage="Delete this live course? Its webinars stay but are no longer grouped."
        rows={rows.map(r => ({
          id: r.id, title: r.title, slug: r.slug, summary: r.summary, image: r.image, provider: r.provider, idealFor: r.idealFor, points: r.points, status: r.status,
          startsAt: dateToSydLocal(r.startsAt), endsAt: dateToSydLocal(r.endsAt), when: `${fmtDateTime(r.startsAt)} – ${fmtDateTime(r.endsAt)}`, webinars: r._count.webinars,
        }))}
        columns={[{ key: 'title', label: 'Title' }, { key: 'when', label: 'When (Sydney)' }, { key: 'webinars', label: 'Webinars', kind: 'num' }, { key: 'points', label: 'Points', kind: 'num' }, { key: 'status', label: 'Status', kind: 'pill' }]}
        defaults={{ status: 'draft', idealFor: 'Both', provider: 'VetEducation', points: 0 }}
        fields={[
          { name: 'title', label: 'Title', required: true, wide: true }, { name: 'slug', label: 'Slug', help: 'Leave empty to make it from the title.' },
          { name: 'status', label: 'Status', type: 'select', options: [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }] },
          { name: 'startsAt', label: 'Starts (Sydney time)', type: 'datetime-local', required: true }, { name: 'endsAt', label: 'Ends (Sydney time)', type: 'datetime-local', required: true },
          { name: 'points', label: 'CE points', type: 'number', step: 0.5 }, { name: 'provider', label: 'Provider' },
          { name: 'idealFor', label: 'Ideal for', type: 'select', options: IDEAL },
          { name: 'summary', label: 'Summary', type: 'textarea' }, { name: 'image', label: 'Image', type: 'image' },
        ]} />
    </>
  );
}

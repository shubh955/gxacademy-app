import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { imageChoices } from '@/lib/admin/images';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';

export default async function Speakers() {
  const u = await requireAdmin('courses');
  const rows = await db.speaker.findMany({ include: { _count: { select: { courses: true, webinars: true } } }, orderBy: { name: 'asc' } });
  const edit = canEdit(u.role, 'courses');
  return (
    <>
      <PageHead title="Speakers" sub="Presenters shown on courses and webinars." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/speakers" noun="speaker" canEdit={edit} csvName="speakers" images={await imageChoices()}
        rows={rows.map(r => ({ id: r.id, name: r.name, credentials: r.credentials, role: r.role, bio: r.bio, photo: r.photo, courses: r._count.courses, webinars: r._count.webinars }))}
        columns={[{ key: 'name', label: 'Name' }, { key: 'credentials', label: 'Credentials' }, { key: 'role', label: 'Role' }, { key: 'courses', label: 'Courses', kind: 'num' }, { key: 'webinars', label: 'Webinars', kind: 'num' }]}
        deleteMessage="Delete this speaker? They are removed from their courses and webinars."
        fields={[
          { name: 'name', label: 'Name', required: true }, { name: 'credentials', label: 'Credentials' }, { name: 'role', label: 'Role / specialty', wide: true },
          { name: 'bio', label: 'Biography', type: 'textarea' }, { name: 'photo', label: 'Photo', type: 'image' },
        ]} />
    </>
  );
}

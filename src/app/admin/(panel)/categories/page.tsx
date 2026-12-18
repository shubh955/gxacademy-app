import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';
const KINDS = [{ value: 'topic', label: 'Topic' }, { value: 'section', label: 'Section' }, { value: 'journal', label: 'Journal' }, { value: 'insight', label: 'Insight' }];

export default async function Categories() {
  const u = await requireAdmin('courses');
  const rows = await db.category.findMany({ include: { _count: { select: { courses: true } } }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
  const edit = canEdit(u.role, 'courses');
  return (
    <>
      <PageHead title="Categories" sub="Used to group courses on the site (topics, sections, journal and insight categories)." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/categories" noun="category" canEdit={edit} csvName="categories"
        rows={rows.map(r => ({ id: r.id, name: r.name, slug: r.slug, kind: r.kind, courses: r._count.courses }))}
        columns={[{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug', kind: 'code' }, { key: 'kind', label: 'Kind' }, { key: 'courses', label: 'Courses', kind: 'num' }]}
        filters={[{ key: 'kind', label: 'Kind', options: KINDS }]}
        deleteMessage="Delete this category? Courses stay, but lose this category."
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'slug', label: 'Slug', help: 'Leave empty to make it from the name.' }, { name: 'kind', label: 'Kind', type: 'select', options: KINDS }]} />
    </>
  );
}

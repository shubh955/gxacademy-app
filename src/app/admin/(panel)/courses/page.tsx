import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { courseInclude, toVM } from '@/lib/catalog';
import { sydDate, TYPE_LABELS } from '@/lib/util';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CoursesTable from './CoursesTable';

export const dynamic = 'force-dynamic';

export default async function Courses() {
  const u = await requireAdmin('courses');
  const rows = await db.course.findMany({ include: { ...courseInclude, _count: { select: { progress: true } } }, orderBy: { updatedAt: 'desc' } });
  const edit = canEdit(u.role, 'courses');
  return (
    <>
      <PageHead title="Courses" sub="Video library (lectures, procedures, pathways) and reading content (journals, blogs, podcasts, Watched For You, Vet Purrspectives)."
        actions={edit ? <Link href="/admin/courses/new" className="a-btn a-btn-gold">Add course</Link> : null} />
      <ViewOnly show={!edit} />
      <CoursesTable rows={rows.map(c => {
        const vm = toVM(c);
        return {
          id: c.id, title: c.title, slug: c.slug, type: c.type, typeLabel: TYPE_LABELS[c.type] || c.type, status: c.deletedAt ? 'deleted' : c.status,
          items: c.items.length, quiz: vm.hasQuiz ? 'Yes' : 'No', ce: vm.ceLabel, featured: c.featured ? 'Yes' : '', learners: c._count.progress,
          updated: sydDate(c.updatedAt), url: vm.url, speakers: vm.speakers.map(s => s.name).join(', '),
        };
      })} types={Object.entries(TYPE_LABELS).filter(([k]) => !['webinar', 'external', 'correction'].includes(k)).map(([value, label]) => ({ value, label }))} />
    </>
  );
}

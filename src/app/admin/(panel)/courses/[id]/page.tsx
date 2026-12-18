import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { courseUrl } from '@/lib/util';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import { Pill, statusKind } from '@/components/admin/pill';
import CourseEditor from '../CourseEditor';
import { editorOptions } from '../load';

export const dynamic = 'force-dynamic';

export default async function EditCourse({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAdmin('courses');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const c = await db.course.findUnique({
    where: { id },
    include: {
      items: { orderBy: { sortOrder: 'asc' }, include: { _count: { select: { progress: true } } } }, categories: true, speakers: { orderBy: { sortOrder: 'asc' } },
      files: { orderBy: { sortOrder: 'asc' }, include: { _count: { select: { downloads: true } } } }, quizzes: { include: { _count: { select: { questions: true, attempts: true } } } },
    },
  });
  if (!c) notFound();
  const edit = canEdit(u.role, 'courses');
  const course = {
    id: c.id, title: c.title, slug: c.slug, type: c.type, status: c.status, series: c.series, summary: c.summary, body: c.body, image: c.image,
    idealFor: c.idealFor, topic: c.topic, year: c.year, tags: c.tags, audioUrl: c.audioUrl, externalQuizUrl: c.externalQuizUrl, featured: c.featured,
    categoryIds: c.categories.map(x => x.categoryId), speakerIds: c.speakers.map(x => x.speakerId), deleted: !!c.deletedAt,
    items: c.items.map(i => ({ id: i.id, title: i.title, slug: i.slug, videoProvider: i.videoProvider, videoUrl: i.videoUrl, vimeoId: i.vimeoId, durationMinutes: Math.round(i.durationSeconds / 6) / 10, body: i.body, learners: i._count.progress })),
  };
  return (
    <>
      <PageHead title={c.title} back={{ href: '/admin/courses', label: 'Courses' }}
        sub={<><Pill kind={statusKind(c.deletedAt ? 'deleted' : c.status)}>{c.deletedAt ? 'deleted' : c.status}</Pill> · <a href={courseUrl(c)} target="_blank">{courseUrl(c)}</a></>} />
      <ViewOnly show={!edit} />
      <CourseEditor course={course} canEdit={edit} {...await editorOptions()}
        quizzes={c.quizzes.map(q => ({ id: q.id, title: q.title, itemId: q.itemId, questions: q._count.questions, attempts: q._count.attempts }))}
        files={c.files.map(f => ({ id: f.id, title: f.title, path: f.path, downloads: f._count.downloads }))} />
    </>
  );
}

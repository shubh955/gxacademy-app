import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead } from '@/components/admin/Page';
import CourseEditor from '../CourseEditor';
import { editorOptions } from '../load';

export const dynamic = 'force-dynamic';

export default async function NewCourse() {
  const u = await requireAdmin('courses');
  if (!canEdit(u.role, 'courses')) redirect('/admin/courses');
  return (
    <>
      <PageHead title="Add course" back={{ href: '/admin/courses', label: 'Courses' }} />
      <CourseEditor course={null} quizzes={[]} files={[]} canEdit {...await editorOptions()} />
    </>
  );
}

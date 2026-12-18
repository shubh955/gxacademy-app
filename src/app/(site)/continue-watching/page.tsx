import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { listCourses } from '@/lib/catalog';
import { statusMap } from '@/lib/learning';
import { inProgressCourseIds } from '@/lib/account';
import { Banner, CourseCard, Empty } from '@/components/ui';

export const metadata = { title: 'Continue Watching' };

export default async function ContinueWatching() {
  const u = await requireUser('/continue-watching');
  const ids = await inProgressCourseIds(u.id);
  const courses = ids.length ? await listCourses({ ids }) : [];
  const list = ids.map(id => courses.find(c => c.id === id)).filter(Boolean);
  const st = await statusMap(u.id, ids);
  return (<>
    <Banner title="Continue Watching" sub="Pick up where you left off, on any device." crumbs={[['Home', '/'], ['Continue Watching']]} />
    <div className="page"><div className="wrap">
      {list.length
        ? <div className="grid g3">{list.map(c => <CourseCard key={c.id} c={c} status={st[c.id]} />)}</div>
        : <Empty>Nothing in progress yet. <Link href="/lecture-categories">Browse the Lecture Library</Link></Empty>}
    </div></div>
  </>);
}

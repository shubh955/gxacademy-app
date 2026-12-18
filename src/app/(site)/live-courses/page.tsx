import { requireUser } from '@/lib/auth';
import { listLiveCourses, liveCourseVM } from '@/lib/webinars';
import { Banner, EventCard } from '@/components/ui';

export const metadata = { title: 'Live Courses' };
export default async function Page() {
  await requireUser('/live-courses');
  const list = (await listLiveCourses()).map(liveCourseVM);
  return (<>
    <Banner title="Live Courses" sub="Multi-session live courses and conferences." crumbs={[['Home', '/'], ['Upcoming Events'], ['Courses']]} />
    <section className="block gray"><div className="wrap"><div className="grid g3">{list.map(e => <EventCard key={e.slug} e={e} />)}</div></div></section>
  </>);
}

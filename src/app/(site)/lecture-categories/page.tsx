import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Lecture Library' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/lecture-categories');
  const q = await searchParams;
  const all = await listCourses({ types: ['lecture'] });
  return <Listing title="Lecture Library" sub="Recorded lectures from leading specialists. Watch the video and pass the quiz to earn structured CPD points." all={all} defs={[F.category, F.topic, F.idealFor, F.year]} q={q} status={await statusFor(all)} />;
}

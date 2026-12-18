import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Procedural Videos' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/procedural-videos');
  const q = await searchParams;
  const all = await listCourses({ types: ['procedure'] });
  return <Listing title="Procedural Videos" sub="Short, step-by-step videos of common procedures." all={all} defs={[F.topic, F.idealFor, F.year]} q={q} status={await statusFor(all)} />;
}

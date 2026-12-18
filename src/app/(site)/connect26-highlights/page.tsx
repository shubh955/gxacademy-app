import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Connect26 Highlights' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/connect26-highlights');
  const q = await searchParams;
  const all = await listCourses({ category: 'connect26-highlights' });
  return <Listing title="Connect26 Highlights" sub="The best sessions from the Greencross Vets Connect26 Clinical Conference, now on demand." all={all} defs={[F.topic, F.idealFor, F.year]} q={q} status={await statusFor(all)} />;
}

import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Journal Library' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/journal-library');
  const q = await searchParams;
  const all = await listCourses({ types: ['journal'] });
  return <Listing title="Journal Library" sub="Short summaries of recent journal articles, grouped by category." all={all} defs={[F.journalCat, F.idealFor, F.year]} q={q} status={await statusFor(all)} note="Journal summaries count as 15 minutes of reading on your CE Dashboard. Under the current rules they give no CPD points." />;
}

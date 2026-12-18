import Link from 'next/link';
import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Insights' };
const T: [string, string][] = [['all', 'All'], ['wfy', 'Watched For You'], ['blog', 'Blogs'], ['podcast', 'Podcast']];
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/scientia');
  const q = await searchParams;
  const tab = T.some(t => t[0] === q.tab) ? q.tab! : 'all';
  const all = await listCourses({ types: tab === 'all' ? ['wfy', 'blog', 'podcast'] : [tab] });
  const tabs = (
    <div className="tabs">
      {T.map(t => <Link key={t[0]} className={tab === t[0] ? 'on' : ''} href={'/scientia' + (t[0] === 'all' ? '' : '?tab=' + t[0])}>{t[1]}</Link>)}
      <Link href="/vet-purrspectives">Vet Purrspectives</Link>
    </div>
  );
  return <Listing title="Insights" sub="Watched For You summaries, blogs and podcasts." all={all} defs={[F.idealFor, F.year]} q={q} status={await statusFor(all)} tabs={tabs} />;
}

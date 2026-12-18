import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/lib/auth';
import { search } from '@/lib/search';
import { listCourses } from '@/lib/catalog';
import { listWebinars, webinarVM } from '@/lib/webinars';
import { statusFor, type SP } from '@/lib/pages';
import { Banner, CourseCard, EventCard } from '@/components/ui';
import SearchForm from '@/components/site/SearchForm';

export const metadata = { title: 'Search' };
const K: [string, string, string[]][] = [['all', 'All', []], ['lecture', 'Lectures', ['lecture']], ['procedure', 'Procedures', ['procedure']], ['pathway', 'On-Demand Courses', ['pathway']],
  ['journal', 'Journals', ['journal']], ['insights', 'Insights', ['wfy', 'blog', 'podcast', 'purrspective']], ['events', 'Live Events', ['webinar']]];

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  await requireUser('/advanced-search');
  const q = await searchParams;
  const kind = K.find(k => k[0] === q.type) || K[0];
  const hits = q.q ? await search(q.q, { types: kind[2] }) : [];
  const courses = await listCourses();
  const webinars = (await listWebinars()).map(webinarVM);
  const status = await statusFor(courses);
  const items = hits.map(h => h.kind === 'webinar' ? { h, w: webinars.find(w => '/events/' + w.slug === h.url) } : { h, c: courses.find(c => c.url === h.url) })
    .filter((x: any) => (x.c || x.w) && (!q.idealFor || (x.c ? x.c.idealFor === q.idealFor : true)));
  const link = (type: string) => '/advanced-search?' + new URLSearchParams({ ...(q.q ? { q: q.q } : {}), ...(q.idealFor ? { idealFor: q.idealFor } : {}), type }).toString();
  return (<>
    <Banner title="Search" sub="Search every lecture, journal, insight and live event." crumbs={[['Home', '/'], ['Search']]} />
    <div className="page"><div className="wrap">
      <Suspense><SearchForm /></Suspense>
      <div className="row mb2">{K.map(k => <Link key={k[0]} className={'pill pill-sm' + (kind[0] === k[0] ? ' on' : '')} href={link(k[0])}>{k[1]}</Link>)}</div>
      {!q.q ? <div className="empty">Type a word above to search.</div>
        : items.length ? (<>
          <p className="count" style={{ marginTop: 0 }}>{items.length} result{items.length === 1 ? '' : 's'} for “{q.q}”</p>
          <div className="grid g3">{items.map((x: any) => x.c ? <CourseCard key={x.h.url} c={x.c} status={status[x.c.id]} /> : <EventCard key={x.h.url} e={x.w} />)}</div>
        </>) : <div className="empty">No results for “{q.q}”. Check the spelling or try a broader word.</div>}
      <div className="note">Search looks at titles, summaries, speakers, tags and categories, and allows for small spelling mistakes (for example “sepsys”).</div>
    </div></div>
  </>);
}

// Shared listing page: banner, optional tabs, filter bar, results grid (lecture library, journals, procedures…).
import { Suspense } from 'react';
import Link from 'next/link';
import type { CourseVM } from '@/lib/catalog';
import { Banner, CourseCard, type CardStatus } from '../ui';
import FilterBar from './FilterBar';

export type FilterDef = { key: string; label: string; get: (c: CourseVM) => string | string[] | number };
export const F = {
  topic: { key: 'topic', label: 'All topics', get: (c: CourseVM) => c.topic },
  idealFor: { key: 'idealFor', label: 'Ideal for: all', get: (c: CourseVM) => c.idealFor },
  year: { key: 'year', label: 'All years', get: (c: CourseVM) => c.year },
  category: { key: 'category', label: 'All categories', get: (c: CourseVM) => c.categories.filter(x => x.kind === 'topic').map(x => x.name) },
  journalCat: { key: 'journalCat', label: 'All categories', get: (c: CourseVM) => c.categories.filter(x => x.kind === 'journal').map(x => x.name) },
};

export function applyFilters(list: CourseVM[], defs: FilterDef[], q: Record<string, string | undefined>) {
  const s = (q.s || '').toLowerCase();
  return list.filter(c => (!s || [c.title, c.summary, c.speakers.map(x => x.name).join(' '), c.tags.join(' ')].join(' ').toLowerCase().includes(s))
    && defs.every(d => !q[d.key] || ([] as (string | number)[]).concat(d.get(c)).map(String).includes(String(q[d.key]))));
}

export default function Listing({ title, sub, all, defs, q, status, cols = 'g3', tabs, note, crumbs }: {
  title: string; sub: string; all: CourseVM[]; defs: FilterDef[]; q: Record<string, string | undefined>; status: Record<number, CardStatus>;
  cols?: string; tabs?: React.ReactNode; note?: string; crumbs?: [string, string?][];
}) {
  const res = applyFilters(all, defs, q);
  const selects = defs.map(d => ({ key: d.key, label: d.label, values: [...new Set(all.flatMap(c => ([] as (string | number)[]).concat(d.get(c))).filter(Boolean).map(String))].sort() }));
  return (<>
    <Banner title={title} sub={sub} crumbs={crumbs || [['Home', '/'], [title]]} />
    <div className="page"><div className="wrap">
      {tabs}
      <Suspense><FilterBar placeholder={`Search ${title}…`} selects={selects} /></Suspense>
      <p className="count">{res.length} result{res.length === 1 ? '' : 's'}</p>
      {res.length ? <div className={'grid ' + cols}>{res.map(c => <CourseCard key={c.id} c={c} status={status[c.id]} />)}</div>
        : <div className="empty">No content matches these filters. <Link href="?">Clear filters</Link></div>}
      {note && <div className="note">{note}</div>}
    </div></div>
  </>);
}

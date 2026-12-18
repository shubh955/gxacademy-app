// Shared building blocks used by many pages (server components).
import Link from 'next/link';
import type { CourseVM } from '@/lib/catalog';
import { IconUser, IconClock, IconStar, IconCal } from './icons';
import { TYPE_LABELS, isReading, mins, fmtDate, sydParts, sydTzName, eventUrl } from '@/lib/util';
import { FIXED_MINUTES } from '@/lib/ce';

export function AudTag({ a }: { a: string }) {
  if (a === 'Veterinarians') return <span className="tag tag-vet">Veterinarians</span>;
  if (a === 'Vet Nurses/Technicians') return <span className="tag tag-vn">Vet Nurses/Techs</span>;
  return <span className="tag tag-both">Vets &amp; Nurses</span>;
}

export type Crumb = [string, string?];
export function Crumbs({ list }: { list: Crumb[] }) {
  return (
    <div className="crumbs">
      {list.map((x, i) => (
        <span key={i}>{i > 0 && ' › '}{x[1] ? <Link href={x[1]}>{x[0]}</Link> : x[0]}</span>
      ))}
    </div>
  );
}
export function Banner({ title, sub, crumbs }: { title: string; sub?: React.ReactNode; crumbs?: Crumb[] }) {
  return (
    <div className="banner"><div className="wrap">
      {crumbs && <Crumbs list={crumbs} />}
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div></div>
  );
}

export type CardStatus = { percent: number; completed: boolean; started: boolean } | undefined;
export function courseMinutesLabel(c: Pick<CourseVM, 'type' | 'items'>) {
  if (isReading(c.type)) return `${FIXED_MINUTES[c.type]} min ${c.type === 'podcast' ? 'listen' : 'read'}`;
  return mins(c.items.reduce((s, i) => s + i.durationSeconds, 0)) + (c.type === 'pathway' ? ` · ${c.items.length} topics` : '');
}
export function CourseCard({ c, status, noType }: { c: CourseVM; status?: CardStatus; noType?: boolean }) {
  const speakers = c.speakers.map(s => s.name).join(', ');
  const inProgress = status && status.started && !status.completed;
  return (
    <Link className="card" href={c.url}>
      <div className="thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.image} alt="" />
        <div className="tag-row"><AudTag a={c.idealFor} /></div>
        {!noType && <span className="tag-type">{TYPE_LABELS[c.type]}</span>}
        {status?.completed && <span className="done-flag">✓ Completed</span>}
      </div>
      <div className="body">
        <div className="ttl">{c.title}</div>
        {speakers && <div className="meta"><span className="ic"><IconUser /></span>{speakers}</div>}
        <div className="meta"><span className="ic"><IconClock /></span>{courseMinutesLabel(c)}</div>
        <div className="meta"><span className="ic"><IconStar /></span>{c.ceLabel}</div>
        {inProgress && (
          <div className="foot"><div className="bar"><i style={{ width: status.percent + '%' }} /></div><div className="small muted" style={{ marginTop: 4 }}>{status.percent}% complete</div></div>
        )}
      </div>
    </Link>
  );
}

export type EventVM = {
  kind: 'webinar' | 'course'; slug: string; title: string; image: string; provider: string; series: string; speaker: string;
  startsAt: Date; endsAt?: Date | null; state: 'upcoming' | 'live' | 'past';
};
export const evDate = (d: Date) => fmtDate(sydParts(d).date);
export const evTime = (d: Date) => `${sydParts(d).time} ${sydTzName(d)}`;
export function EventCard({ e }: { e: EventVM }) {
  const url = eventUrl(e.slug);
  return (
    <div className="card ev-card">
      <Link href={url} className="thumb" style={{ display: 'block' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={e.image} alt="" />
        <div className="tag-row"><span className="tag tag-live">{e.kind === 'course' ? 'Live Course' : 'Live Webinar Event'}</span><span className="tag tag-by">By {e.provider}</span></div>
        {e.state === 'live' && <span className="done-flag" style={{ background: '#e11d48' }}>● LIVE NOW</span>}
        {e.state === 'past' && <span className="done-flag" style={{ background: '#6b7280' }}>Event ended</span>}
      </Link>
      <div className="body">
        <Link href={url} className="ttl" style={{ color: '#111' }}>{e.title}</Link>
        <div className="series">{e.series}</div>
        <div className="meta"><span className="ic"><IconUser /></span>{e.speaker}</div>
        <div className="meta"><span className="ic"><IconCal /></span>{evDate(e.startsAt)}{e.endsAt ? ' – ' + evDate(e.endsAt) : ''}</div>
        <div className="meta"><span className="ic"><IconClock /></span>{evTime(e.startsAt)}</div>
        <div className="foot"><Link className="btn-learn" href={url}>LEARN MORE</Link></div>
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) { return <div className="empty">{children}</div>; }

import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getCourseBySlug } from '@/lib/catalog';
import { courseState } from '@/lib/learning';
import { getSetting } from '@/lib/settings';
import { FIXED_MINUTES } from '@/lib/ce';
import { TYPE_LABELS, pts } from '@/lib/util';
import { Crumbs } from '@/components/ui';
import { IconClock, IconStar } from '@/components/icons';
import { SpeakersBox, backLink, RichText } from './Bits';
import ReadTimer from './ReadTimer';

// Journal, blog, podcast, Watched For You and Vet Purrspectives pages.
export default async function ReadingPage({ slug, type, base }: { slug: string; type: string; base: string }) {
  const u = await requireUser(base + slug);
  const c = await getCourseBySlug(slug, u.isAdmin);
  if (!c || c.type !== type) notFound();
  const st = await courseState(u.id, c);
  const scale = Math.max(1, Number(await getSetting('demo_time_scale')) || 1);
  const need = FIXED_MINUTES[c.type];
  const isPod = c.type === 'podcast';
  const jcat = c.categories.find(x => x.kind === 'journal');
  return (<>
    <section className="read-hero"><div className="wrap"><div>
      <Crumbs list={[['Home', '/'], backLink(c), [c.title]]} />
      <div className="chips"><span className="chip gold">{TYPE_LABELS[c.type]}</span>{jcat && <span className="chip">{jcat.name}</span>}<span className="chip">{c.year}</span></div>
      <h1>{c.title}</h1>
      <div className="row" style={{ gap: 20, color: '#d6deea' }}>
        <span className="row" style={{ gap: 6 }}><IconClock /> {need} min {isPod ? 'listen' : 'read'}</span>
        <span className="row" style={{ gap: 6, color: 'var(--gold)' }}><IconStar /> {c.ceLabel}</span>
      </div>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={c.image} alt="" /></div></section>
    <div className="page"><div className="wrap c-grid">
      <div className="article">
        <RichText html={c.body || `<p>${c.summary}</p>`} />
        {c.files.length > 0 && <div className="notes">{c.files.map(f => <a key={f.id} href={'/api/files/' + f.id}>Download: {f.title}</a>)}</div>}
      </div>
      <aside className="timer-box">
        <ReadTimer courseId={c.id} isPodcast={isPod} audioUrl={c.audioUrl} title={c.title} required={st.requiredSeconds} initialSeconds={Math.min(st.readSeconds, st.requiredSeconds)}
          completedOn={st.completedOn} fixedMinutes={need} scale={scale} />
        <div className="boxed">
          <div className="stat-line"><span>Time counted</span><b>{need} min</b></div>
          <div className="stat-line"><span>Structured</span><b>{pts(c.ce.structured)}</b></div>
          <div className="stat-line"><span>Unstructured</span><b>{pts(c.ce.unstructured)}</b></div>
        </div>
        <SpeakersBox speakers={c.speakers} />
      </aside>
    </div></div>
  </>);
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getItemBySlug } from '@/lib/catalog';
import { courseState } from '@/lib/learning';
import { WATCH_DONE } from '@/lib/ce';
import { mins } from '@/lib/util';
import { Crumbs } from '@/components/ui';
import Player from './Player';

// Shared by /lessons/[slug] and /topic/[slug].
export default async function LessonPage({ slug, base }: { slug: string; base: '/lessons/' | '/topic/' }) {
  const u = await requireUser(base + slug);
  const f = await getItemBySlug(slug, u.isAdmin);
  if (!f) notFound();
  const { course: c, item: l, index } = f;
  const st = await courseState(u.id, c);
  const p = st.itemProgress[l.id];
  const quizPassed = (id: number) => !!st.steps.find(s => s.kind === 'quiz' && s.id === id)?.done;
  const prev = c.items[index - 1], next = c.items[index + 1];
  const word = c.type === 'pathway' ? 'course' : 'lecture';
  return (
    <div className="lesson-wrap">
      <aside className="lesson-side">
        <Link className="small" href={c.url}>‹ Back to {word}</Link>
        <h4 className="mt1">{c.title}</h4>
        <div className="bar"><i id="cbar" style={{ width: st.percent + '%' }} /></div>
        {c.items.map(x => (
          <Link key={x.id} className={'it' + (x.id === l.id ? ' on' : '')} href={x.url}>
            <span className={'dot' + (st.itemProgress[x.id]?.done ? ' ok' : '')} />
            <span>{x.title}{x.quiz && <><br /><span className="small muted">+ quiz {quizPassed(x.quiz.id) ? '✓' : ''}</span></>}</span>
          </Link>
        ))}
        {c.quiz && <Link className="it" href={'/quizzes/' + c.quiz.slug}><span className={'dot' + (quizPassed(c.quiz.id) ? ' ok' : '')} /><span>Quiz: {c.title}</span></Link>}
      </aside>
      <div className="lesson-main">
        <div style={{ color: '#6b7280' }}><Crumbs list={[['Home', '/'], [c.title, c.url], [l.title]]} /></div>
        <h1 style={{ fontSize: 30 }}>{l.title}</h1>
        <Player key={l.id} itemId={l.id} provider={l.videoProvider} videoUrl={l.videoUrl} vimeoId={l.vimeoId}
          initialRanges={p?.ranges || []} initialPosition={p?.position || 0} initialDone={!!p?.done} officialLength={mins(l.durationSeconds)}
          doneAt={Math.round(WATCH_DONE * 100)} coursePercent={st.percent}
          nav={{
            itemQuiz: l.quiz ? { url: '/quizzes/' + l.quiz.slug, passed: quizPassed(l.quiz.id) } : null,
            nextItemUrl: next ? next.url : null, nextLabel: `Next ${c.type === 'pathway' ? 'topic' : 'lesson'}`,
            courseQuiz: c.quiz ? { url: '/quizzes/' + c.quiz.slug, passed: quizPassed(c.quiz.id) } : null,
            courseUrl: c.url, backLabel: `Back to ${word}`, prevUrl: prev ? prev.url : null,
          }} />
        {l.body && <div className="rich mt2" dangerouslySetInnerHTML={{ __html: l.body }} />}
      </div>
    </div>
  );
}

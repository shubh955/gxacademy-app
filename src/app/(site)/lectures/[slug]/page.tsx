import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getCourseBySlug } from '@/lib/catalog';
import { courseState } from '@/lib/learning';
import { db } from '@/lib/db';
import { TYPE_LABELS, mins, pts, fmtDate, isVideoType } from '@/lib/util';
import { Crumbs } from '@/components/ui';
import { IconClock, IconStar, IconDoc } from '@/components/icons';
import { SpeakersBox, AudChip, backLink, RichText } from '@/components/learn/Bits';

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const c = await getCourseBySlug((await params).slug);
  return { title: c?.title || 'Not found' };
}

export default async function CoursePage({ params }: P) {
  const { slug } = await params;
  const u = await requireUser('/lectures/' + slug);
  const c = await getCourseBySlug(slug, u.isAdmin);
  if (!c || !isVideoType(c.type)) notFound();
  const [st, cert, quizMeta, attempts] = await Promise.all([
    courseState(u.id, c),
    db.certificate.findUnique({ where: { userId_sourceType_sourceId: { userId: u.id, sourceType: 'course', sourceId: String(c.id) } } }),
    db.quiz.findMany({ where: { courseId: c.id }, select: { id: true, passMark: true, _count: { select: { questions: true } } } }),
    db.quizAttempt.findMany({ where: { userId: u.id, quiz: { courseId: c.id }, submittedAt: { not: null } }, select: { quizId: true, score: true } }),
  ]);
  const best = (qid: number) => { const a = attempts.filter(x => x.quizId === qid); return a.length ? Math.max(...a.map(x => x.score)) : null; };
  const qm = (qid: number) => quizMeta.find(q => q.id === qid);
  const word = c.type === 'pathway' ? 'course' : c.type === 'procedure' ? 'procedure' : 'lecture';
  const back = backLink(c);
  const r = c.ce;
  let n = 0;
  return (<>
    {c.status !== 'published' && <div className="alert alert-warn" style={{ margin: 0, borderRadius: 0 }}>Preview: this {word} is a draft and is not visible to learners.</div>}
    <section className="c-hero"><div className="wrap"><div>
      <Crumbs list={[['Home', '/'], back, [c.title]]} />
      <div className="chips"><span className="chip gold">{TYPE_LABELS[c.type]}</span><AudChip a={c.idealFor} /><span className="chip">{c.year}</span></div>
      <h1>{c.title}</h1><p className="lead">{c.summary}</p>
      <div className="row" style={{ gap: 22, color: '#fff', margin: '14px 0 22px' }}>
        <span className="row" style={{ gap: 6 }}><IconClock /> {mins(c.items.reduce((s, i) => s + i.durationSeconds, 0))}</span>
        <span className="row" style={{ gap: 6, color: 'var(--gold)' }}><IconStar /> {c.ceLabel}</span>
        {c.type === 'pathway' && <span>{c.items.length} topics</span>}
      </div>
      {st.completed ? (<>
        {cert && <Link className="btn btn-gold" href={'/certificate/' + cert.number}>View certificate</Link>}{' '}
        {c.items[0] && <Link className="btn btn-line" style={{ background: 'transparent', color: '#fff', borderColor: '#fff' }} href={c.items[0].url}>Watch again</Link>}
      </>) : st.next ? (
        <Link className="btn btn-gold btn-lg" style={{ fontSize: 19 }} href={st.next.locked ? c.items[0].url : st.next.url}>{st.started ? 'Continue' : 'Start ' + (c.type === 'pathway' ? 'course' : 'lecture')}</Link>
      ) : null}
      {(st.started || st.completed) && (
        <div style={{ maxWidth: 420, marginTop: 20 }}>
          <div className={'bar lg' + (st.completed ? ' green' : '')}><i style={{ width: st.percent + '%' }} /></div>
          <div className="small" style={{ marginTop: 6, color: '#d6deea' }}>{st.percent}% complete{st.completed && st.completedOn ? ' · completed ' + fmtDate(st.completedOn) : ''}</div>
        </div>
      )}
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={c.image} alt="" /></div></section>

    <div className="page"><div className="wrap c-grid"><div>
      <div className="boxed"><h3>{c.type === 'pathway' ? 'Course content' : 'Lecture content'}</h3>
        <ul className="steps">
          {st.steps.map(s => {
            if (s.kind === 'item') {
              n++;
              const it = c.items.find(i => i.id === s.id)!;
              return (
                <li key={'i' + s.id}><span className={'st' + (s.done ? ' ok' : '')}>{s.done ? '✓' : n}</span>
                  <div className="nm"><Link href={s.url}>{s.title}</Link><span className="small muted">Video · {mins(it.durationSeconds)}{!s.done && s.partial ? ` · ${Math.round(s.partial * 100)}% watched` : ''}</span></div>
                  {s.done && <span className="badge b-ok">Watched</span>}</li>
              );
            }
            const meta = qm(s.id); const b = best(s.id);
            const label = c.quiz && c.quiz.id === s.id ? `Quiz: ${c.title}` : c.type === 'pathway' ? `Topic ${n} quiz` : s.title;
            return (
              <li key={'q' + s.id}><span className={'st' + (s.done ? ' ok' : s.locked ? ' lock' : '')}>{s.done ? '✓' : '?'}</span>
                <div className="nm">{!s.locked || s.done ? <Link href={s.url}>{label}</Link> : <span style={{ color: '#8a96a6', fontWeight: 800 }}>{label}</span>}
                  <span className="small muted">{meta?._count.questions} questions · pass mark {meta?.passMark}%{b != null ? ` · best ${b}%` : ''}{s.locked && !s.done ? ' · unlocks after the video' : ''}</span></div>
                {s.done && <span className="badge b-ok">Passed</span>}</li>
            );
          })}
          <li><span className={'st' + (st.completed ? ' ok' : ' lock')}>🏆</span>
            <div className="nm">{cert ? <Link href={'/certificate/' + cert.number}>Certificate of completion</Link> : <span style={{ color: '#8a96a6', fontWeight: 800 }}>Certificate of completion</span>}
              <span className="small muted">{cert ? `Issued ${fmtDate(cert.issuedOn)} · ${cert.number}` : `Available when you complete this ${c.type === 'pathway' ? 'course' : 'lecture'}`}</span></div></li>
        </ul>
        {c.externalQuizUrl && <p className="small muted">This topic also has an external quiz: <a href={c.externalQuizUrl} target="_blank" rel="noopener noreferrer">open quiz</a>.</p>}
      </div>
      <div className="boxed"><h3>About this {word}</h3><RichText html={c.body || `<p>${c.summary}</p>`} />
        {c.tags.length > 0 && <p className="small muted">Tags: {c.tags.join(', ')}</p>}</div>
    </div><aside>
      <div className="boxed"><h3>CPD points</h3>
        <div className="stat-line"><span>Structured</span><b>{pts(r.structured)}</b></div>
        <div className="stat-line"><span>Unstructured</span><b>{pts(r.unstructured)}</b></div>
        <div className="stat-line"><span>Length used</span><b>{mins(r.seconds)}</b></div>
        <p className="small muted" style={{ marginBottom: 0 }}>{c.type === 'pathway' ? '1 structured point for each topic.' : c.hasQuiz ? 'Watch the whole video and pass the quiz to earn structured points.' : 'This video has no quiz, so it gives unstructured points.'} Points are added when you reach 100%.</p>
      </div>
      <SpeakersBox speakers={c.speakers} />
      {c.files.length > 0 && (
        <div className="boxed notes"><h3>Notes &amp; downloads</h3>
          {c.files.map(f => <a key={f.id} href={'/api/files/' + f.id}><IconDoc /> {f.title}</a>)}</div>
      )}
    </aside></div></div>
  </>);
}

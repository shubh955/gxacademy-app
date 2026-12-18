import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getQuizBySlug } from '@/lib/catalog';
import { quizAccess } from '@/lib/learning';
import { fmtDate } from '@/lib/util';
import { Banner } from '@/components/ui';
import QuizRunner from '@/components/learn/QuizRunner';

type P = { params: Promise<{ slug: string }> };
export const metadata = { title: 'Quiz' };

export default async function QuizPage({ params }: P) {
  const { slug } = await params;
  const u = await requireUser('/quizzes/' + slug);
  const f = await getQuizBySlug(slug);
  if (!f || (f.course.status !== 'published' && !u.isAdmin)) notFound();
  const { quiz, course: c, item } = f;
  const a = await quizAccess(u.id, quiz.id);
  const word = c.type === 'pathway' ? 'course' : 'lecture';
  const head = <Banner title={'Quiz: ' + quiz.title} sub={c.title} crumbs={[['Home', '/'], [c.title, c.url], ['Quiz']]} />;
  if (a.locked && !a.passed) return (<>{head}<div className="page"><div className="wrap quiz">
    <div className="alert alert-warn">Please watch the {item ? 'topic video' : 'whole lecture'} before taking the quiz.</div>
    <Link className="btn btn-navy mt2" href={item ? item.url : c.url}>Go to the video</Link></div></div></>);
  const attempts = [...a.attempts].reverse();
  return (<>{head}<div className="page"><div className="wrap quiz" id="quizbox">
    <p className="muted">Pass mark {quiz.passMark}%{quiz.attemptsAllowed ? ` · ${a.attemptsLeft} attempt(s) left` : ''}{a.passed && <> · <span className="badge b-ok">Already passed</span></>}</p>
    {a.attemptsLeft === 0 ? <div className="alert alert-warn">You have used all your attempts for this quiz. Please contact support if you need another try.</div>
      : <QuizRunner quizId={quiz.id} courseUrl={c.url} courseWord={word} attemptNo={a.attempts.length + 1} />}
    {attempts.length > 0 && (<>
      <h3 className="mt3">Your attempts</h3>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>#</th><th>Date</th><th className="num">Score</th><th>Result</th></tr></thead><tbody>
        {attempts.map((x, i) => <tr key={x.id}><td>{i + 1}</td><td>{fmtDate(x.submittedAt)}</td><td className="num">{x.score}%</td><td>{x.passed ? <span className="badge b-ok">Passed</span> : <span className="badge b-bad">Not passed</span>}</td></tr>)}
      </tbody></table></div>
    </>)}
  </div></div></>);
}

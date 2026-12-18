'use client';
// Quiz: questions come from the server without the answers; the server marks the attempt (8.6).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, awardToast } from '@/lib/client';

type Q = { id: number; text: string; kind: string; answers: { id: number; text: string }[] };
type Result = { score: number; passed: boolean; correct: number; total: number; passMark: number; message: string;
  results: { questionId: number; correct: boolean; chosen: number[]; correctAnswerIds: number[]; explanation: string }[];
  courseCompleted: boolean; award: any; certificate: { number: string } | null };

export default function QuizRunner({ quizId, courseUrl, courseWord, attemptNo }: { quizId: number; courseUrl: string; courseWord: string; attemptNo: number }) {
  const router = useRouter();
  const [att, setAtt] = useState<{ attemptId: number; questions: Q[] } | null>(null);
  const [pick, setPick] = useState<Record<number, number[]>>({});
  const [err, setErr] = useState('');
  const [res, setRes] = useState<(Result & { next?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const start = () => { setRes(null); setPick({}); setErr(''); api(`/api/quizzes/${quizId}/attempts`, { method: 'POST' }).then(setAtt).catch(e => setErr(e.message)); };
  useEffect(start, [quizId]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle(q: Q, a: number) {
    setPick(p => ({ ...p, [q.id]: q.kind === 'multiple' ? (p[q.id] || []).includes(a) ? p[q.id].filter(x => x !== a) : [...(p[q.id] || []), a] : [a] }));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!att) return;
    const miss = att.questions.findIndex(q => !(pick[q.id] || []).length);
    if (miss >= 0) { setErr(`Please answer question ${miss + 1}.`); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<Result>(`/api/attempts/${att.attemptId}/submit`, { body: { answers: pick } });
      setRes(r); awardToast(r); window.scrollTo({ top: 0, behavior: 'smooth' }); router.refresh();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (!att) return err ? <div className="alert alert-bad">{err}</div> : <p className="muted">Loading questions…</p>;
  const R = (qid: number) => res?.results.find(r => r.questionId === qid);
  return (<>
    {res && (
      <div className={'result ' + (res.passed ? 'pass' : 'fail')}>
        <div className="score">{res.score}%</div>
        <h2>{res.passed ? 'Well done, you passed!' : 'Not quite there yet'}</h2>
        <p>{res.correct} of {res.total} correct. Pass mark {res.passMark}%. {res.message}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          {res.passed ? <>
            <Link className="btn btn-gold" href={courseUrl}>Back to {courseWord}</Link>
            {res.certificate && <Link className="btn btn-navy" href={'/certificate/' + res.certificate.number}>View certificate</Link>}
          </> : <>
            <button className="btn btn-navy" onClick={start}>Try again</button> <Link className="btn btn-line" href={courseUrl}>Back</Link>
          </>}
        </div>
      </div>
    )}
    {!res && <div className="row spread mb2"><span className="muted">{att.questions.length} questions · attempt {attemptNo}</span></div>}
    <form onSubmit={submit}>
      {att.questions.map((q, i) => (
        <div className="q" key={q.id}>
          <div className="n">Question {i + 1} of {att.questions.length}{q.kind === 'multiple' ? ' · select all that apply' : ''}</div>
          <h4>{q.text}</h4>
          {q.answers.map(a => {
            const r = R(q.id);
            const cls = r ? (r.correctAnswerIds.includes(a.id) ? ' right' : r.chosen.includes(a.id) ? ' wrong' : '') : '';
            return (
              <label className={'opt' + cls} key={a.id}>
                <input type={q.kind === 'multiple' ? 'checkbox' : 'radio'} name={'q' + q.id} disabled={!!res} checked={(pick[q.id] || []).includes(a.id)} onChange={() => toggle(q, a.id)} /> {a.text}
              </label>
            );
          })}
          {R(q.id)?.explanation && <p className="small muted">{R(q.id)!.explanation}</p>}
        </div>
      ))}
      {err && <div className="alert alert-bad mb2">{err}</div>}
      {!res && <button className="btn btn-gold btn-lg" style={{ fontSize: 19 }} disabled={busy}>{busy ? 'Marking…' : 'Submit answers'}</button>}
    </form>
  </>);
}

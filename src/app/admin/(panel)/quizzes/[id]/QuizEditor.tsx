'use client';
// Quiz settings, questions and answers (single or multiple choice), and results.
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm, Field, OtherErrors, confirmBox, useAct, Pill } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import DataTable, { type Col } from '@/components/admin/DataTable';

type A = { id?: number; key: string; text: string; correct: boolean };
type Q = { id?: number; key: string; text: string; kind: string; explanation: string; answers: A[] };
type Attempt = { id: number; userId: number; user: string; email: string; score: number; correct: string; passed: string; date: string; dateSort: string };
let seq = 0;
const k = () => 'n' + ++seq;

export default function QuizEditor({ quiz, items, attempts, canEdit }: {
  quiz: { id: number; title: string; passMark: number; attemptsAllowed: number; passMessage: string; failMessage: string; itemId: number | null; questions: (Omit<Q, 'key' | 'answers'> & { answers: Omit<A, 'key'>[] })[] };
  items: { id: number; title: string }[]; attempts: Attempt[]; canEdit: boolean;
}) {
  const router = useRouter();
  const { act, busy } = useAct();
  const f = useForm({
    title: quiz.title, passMark: quiz.passMark, attemptsAllowed: quiz.attemptsAllowed, passMessage: quiz.passMessage, failMessage: quiz.failMessage,
    itemId: quiz.itemId ? String(quiz.itemId) : '',
    questions: quiz.questions.map(q => ({ ...q, key: k(), answers: q.answers.map(a => ({ ...a, key: k() })) })) as Q[],
  });
  const qs = f.v.questions;
  const setQ = (n: number, patch: Partial<Q>) => f.set('questions', qs.map((q, i) => (i === n ? { ...q, ...patch } : q)));
  const setA = (n: number, m: number, patch: Partial<A>) => {
    const q = qs[n];
    let answers = q.answers.map((a, j) => (j === m ? { ...a, ...patch } : a));
    // Single choice: ticking one answer unticks the others.
    if (patch.correct && q.kind === 'single') answers = answers.map((a, j) => ({ ...a, correct: j === m }));
    setQ(n, { answers });
  };
  const moveQ = (n: number, d: number) => { const a = [...qs]; if (!a[n + d]) return; [a[n], a[n + d]] = [a[n + d], a[n]]; f.set('questions', a); };
  const err = (path: string) => f.errors[path];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...f.v, passMark: Number(f.v.passMark), attemptsAllowed: Number(f.v.attemptsAllowed), itemId: f.v.itemId ? Number(f.v.itemId) : null,
      questions: qs.map(({ key: _k, answers, ...q }) => ({ ...q, answers: answers.map(({ key: _a, ...a }) => a) })),
    };
    if (await f.submit(`/api/admin/quizzes/${quiz.id}`, 'PUT', payload, 'Quiz saved')) router.refresh();
  }
  const shown = ['title', 'passMark', 'attemptsAllowed', 'passMessage', 'failMessage', 'itemId', ...qs.flatMap((q, n) => [`questions.${n}.text`, `questions.${n}.answers`, ...q.answers.map((_, m) => `questions.${n}.answers.${m}.text`)])];
  const acols: Col<Attempt>[] = [
    { key: 'user', label: 'Learner', render: r => <><Link href={`/admin/users/${r.userId}`}>{r.user}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'score', label: 'Score', render: r => r.score + '%', className: 'num' },
    { key: 'correct', label: 'Correct', className: 'num' },
    { key: 'passed', label: 'Result', render: r => <Pill kind={r.passed === 'Passed' ? 'ok' : 'bad'}>{r.passed}</Pill> },
    { key: 'date', label: 'Date', value: r => r.dateSort, render: r => r.date, className: 'nowrap' },
  ];

  return (
    <>
      <form onSubmit={save}>
        <OtherErrors f={f} shown={shown} />
        <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0 }}>
          <Card title="Settings">
            <div className="a-form-grid">
              <Field f={f} name="title" label="Title" required className="a-span2" />
              <Field f={f} name="itemId" label="Quiz for" type="select" options={[{ value: '', label: 'The whole course' }, ...items.map(i => ({ value: String(i.id), label: i.title }))]} />
              <div className="a-form-grid" style={{ gap: '0 12px' }}>
                <Field f={f} name="passMark" label="Pass mark (%)" type="number" min={1} max={100} />
                <Field f={f} name="attemptsAllowed" label="Attempts allowed" type="number" min={0} help="0 = unlimited" />
              </div>
              <Field f={f} name="passMessage" label="Message when passed" type="textarea" rows={2} />
              <Field f={f} name="failMessage" label="Message when not passed" type="textarea" rows={2} />
            </div>
          </Card>
          <Card title={`Questions (${qs.length})`}>
            <div className="a-items">
              {qs.map((q, n) => (
                <div className="a-item" key={q.key}>
                  <div className="a-item-head">
                    <span className="a-item-no">Q{n + 1}</span>
                    <select className="a-input" style={{ width: 'auto' }} value={q.kind} aria-label="Question type" onChange={e => setQ(n, { kind: e.target.value, answers: e.target.value === 'single' ? q.answers.map((a, j) => ({ ...a, correct: a.correct && j === q.answers.findIndex(x => x.correct) })) : q.answers })}>
                      <option value="single">One correct answer</option><option value="multiple">Several correct answers</option>
                    </select>
                    <span className="a-grow" />
                    <button type="button" className="a-btn-link" disabled={n === 0} onClick={() => moveQ(n, -1)} aria-label="Move up">↑</button>
                    <button type="button" className="a-btn-link" disabled={n === qs.length - 1} onClick={() => moveQ(n, 1)} aria-label="Move down">↓</button>
                    <button type="button" className="a-btn-link danger" onClick={async () => { if (await confirmBox({ title: 'Remove question?', message: 'It is removed when you save.', ok: 'Remove', danger: true }) !== false) f.set('questions', qs.filter((_, i) => i !== n)); }}>Remove</button>
                  </div>
                  <div className={'a-field' + (err(`questions.${n}.text`) ? ' has-err' : '')}>
                    <label>Question</label>
                    <textarea className="a-input" rows={2} value={q.text} onChange={e => setQ(n, { text: e.target.value })} />
                    {err(`questions.${n}.text`) && <div className="a-err">{err(`questions.${n}.text`)}</div>}
                  </div>
                  <label className="a-small" style={{ fontWeight: 800, color: '#001939' }}>Answers (tick the correct {q.kind === 'single' ? 'one' : 'ones'})</label>
                  {q.answers.map((a, m) => (
                    <div className="a-answer" key={a.key}>
                      <input type={q.kind === 'single' ? 'radio' : 'checkbox'} name={`correct-${q.key}`} checked={a.correct} aria-label="Correct answer" onChange={e => setA(n, m, { correct: e.target.checked })} />
                      <input className="a-input" value={a.text} aria-label={`Answer ${m + 1}`} onChange={e => setA(n, m, { text: e.target.value })} style={err(`questions.${n}.answers.${m}.text`) ? { borderColor: '#b42318' } : undefined} />
                      <button type="button" className="a-btn-link danger" disabled={q.answers.length <= 2} onClick={() => setQ(n, { answers: q.answers.filter((_, j) => j !== m) })}>×</button>
                    </div>
                  ))}
                  {err(`questions.${n}.answers`) && <div className="a-err">{err(`questions.${n}.answers`)}</div>}
                  <button type="button" className="a-btn-link" onClick={() => setQ(n, { answers: [...q.answers, { key: k(), text: '', correct: false }] })}>+ Add answer</button>
                  <div className="a-field mt1">
                    <label>Explanation (shown after the attempt, optional)</label>
                    <input className="a-input" value={q.explanation} onChange={e => setQ(n, { explanation: e.target.value })} />
                  </div>
                </div>
              ))}
            </div>
            {canEdit && <button type="button" className="a-btn a-btn-line mt1" onClick={() => f.set('questions', [...qs, { key: k(), text: '', kind: 'single', explanation: '', answers: [{ key: k(), text: '', correct: true }, { key: k(), text: '', correct: false }] }])}>+ Add question</button>}
          </Card>
        </fieldset>
        {canEdit && (
          <div className="a-savebar">
            <button type="button" className="a-btn a-btn-line" style={{ color: '#b42318' }} disabled={busy} onClick={async () => {
              if (await confirmBox({ title: 'Delete quiz?', message: attempts.length ? 'This quiz has attempts, so it cannot be deleted.' : 'Delete this quiz and its questions?', ok: 'Delete', danger: true }) !== false)
                act(`/api/admin/quizzes/${quiz.id}`, { method: 'DELETE' }, 'Quiz deleted', () => router.push('/admin/quizzes'));
            }}>Delete quiz</button>
            <span className="a-grow" />
            <button className="a-btn a-btn-gold" disabled={f.busy}>{f.busy ? 'Saving…' : 'Save quiz'}</button>
          </div>
        )}
      </form>
      <h2 className="mt2" style={{ margin: '24px 0 12px' }}>Results</h2>
      <DataTable rows={attempts} cols={acols} rowKey={r => r.id} csvName={`quiz-${quiz.id}-results`} empty="No attempts yet." initialSort={{ key: 'date', dir: 'desc' }}
        filters={[{ key: 'passed', label: 'Result', options: [{ value: 'Passed', label: 'Passed' }, { value: 'Not passed', label: 'Not passed' }] }]} />
    </>
  );
}

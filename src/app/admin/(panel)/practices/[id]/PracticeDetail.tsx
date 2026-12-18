'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, confirmBox, UserPicker, Pill, Field, useForm } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';

type M = { id: number; name: string; email: string; jobTitle: string; isLeader: boolean; status: string; started: number; completed: number; certificates: number; points: string; lastLogin: string };
type A = { courseId: number; title: string; type: string; assigned: string; due: string };

export default function PracticeDetail({ practiceId, members, assigned, courses, canEdit, deleted }: {
  practiceId: number; members: M[]; assigned: A[]; courses: { value: number; label: string }[]; canEdit: boolean; deleted: boolean;
}) {
  const { act, busy } = useAct();
  const router = useRouter();
  const [adding, setAdding] = useState<{ id: number; name: string } | null>(null);
  const base = `/api/admin/practices/${practiceId}`;
  const f = useForm({ courseId: '' as string | number, dueOn: '' });

  const mcols: Col<M>[] = [
    { key: 'name', label: 'Name', render: r => <><Link href={`/admin/users/${r.id}`}><b>{r.name}</b></Link> {r.isLeader && <Pill kind="gold">Leader</Pill>}<div className="a-muted a-small">{r.email}</div></> },
    { key: 'jobTitle', label: 'Job title' },
    { key: 'completed', label: 'Completed', className: 'num' },
    { key: 'points', label: 'CE points (this year)', className: 'num' },
    { key: 'lastLogin', label: 'Last login', className: 'nowrap' },
  ];
  if (canEdit) mcols.push({ key: 'act', label: '', sortable: false, csv: false, render: r => (
    <div className="a-row">
      <button className="a-btn-link" disabled={busy} onClick={() => act(`${base}/members/${r.id}`, { method: 'PATCH', body: { isLeader: !r.isLeader } }, r.isLeader ? 'Leader removed' : 'Leader set')}>{r.isLeader ? 'Unset leader' : 'Make leader'}</button>
      <button className="a-btn-link danger" disabled={busy} onClick={async () => {
        if (await confirmBox({ title: 'Remove member?', message: `Remove ${r.name} from this practice? Their own CE record is kept.`, ok: 'Remove', danger: true }) !== false)
          act(`${base}/members/${r.id}`, { method: 'DELETE' }, 'Member removed');
      }}>Remove</button>
    </div>
  ) });

  return (
    <>
      <Card title={`Members (${members.length})`}>
        {canEdit && !deleted && (
          <div className="a-row" style={{ marginBottom: 12 }}>
            <div style={{ flex: 1, minWidth: 240 }}><UserPicker exclude={members.map(m => m.id)} onPick={u => setAdding(u)} placeholder="Add a member: type a name or email…" /></div>
            {adding && <>
              <span>Add <b>{adding.name}</b>?</span>
              <button className="a-btn a-btn-gold a-btn-sm" disabled={busy} onClick={() => act(`${base}/members`, { body: { userId: adding.id } }, 'Member added', () => setAdding(null))}>Add member</button>
              <button className="a-btn a-btn-line a-btn-sm" onClick={() => setAdding(null)}>Cancel</button>
            </>}
          </div>
        )}
        <DataTable rows={members} cols={mcols} rowKey={r => r.id} csvName={`practice-${practiceId}-members`} pageSize={10} empty="No members yet." />
      </Card>
      <Card title={`Assigned courses (${assigned.length})`}>
        {canEdit && !deleted && (
          <form className="a-form-grid3" onSubmit={async e => {
            e.preventDefault();
            if (await f.submit(`${base}/courses`, 'POST', { courseId: Number(f.v.courseId) || 0, dueOn: f.v.dueOn }, 'Course assigned')) { f.setAll({ courseId: '', dueOn: '' }); router.refresh(); }
          }}>
            <Field f={f} name="courseId" label="Course" type="select" options={[{ value: '', label: 'Choose a course' }, ...courses]} />
            <Field f={f} name="dueOn" label="Due date (optional)" type="date" />
            <div className="a-field"><label>&nbsp;</label><button className="a-btn a-btn-gold" disabled={f.busy}>Assign to practice</button></div>
          </form>
        )}
        <table className="a-simple">
          <thead><tr><th>Course</th><th>Type</th><th>Assigned</th><th>Due</th><th /></tr></thead>
          <tbody>
            {assigned.length === 0 && <tr><td colSpan={5} className="a-muted">No courses assigned.</td></tr>}
            {assigned.map(a => (
              <tr key={a.courseId}><td><Link href={`/admin/courses/${a.courseId}`}>{a.title}</Link></td><td>{a.type}</td><td>{a.assigned}</td><td>{a.due || '—'}</td>
                <td>{canEdit && <button className="a-btn-link danger" disabled={busy} onClick={async () => {
                  if (await confirmBox({ title: 'Unassign course?', message: `Unassign “${a.title}”? Learners keep any progress.`, ok: 'Unassign', danger: true }) !== false)
                    act(`${base}/courses/${a.courseId}`, { method: 'DELETE' }, 'Course unassigned');
                }}>Unassign</button>}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      {canEdit && (
        <div className="a-row">
          {deleted
            ? <button className="a-btn a-btn-navy" disabled={busy} onClick={() => act(`${base}/restore`, {}, 'Practice restored')}>Restore practice</button>
            : <button className="a-btn a-btn-danger" disabled={busy} onClick={async () => {
              if (await confirmBox({ title: 'Delete practice?', message: 'The practice will be hidden. Members keep their accounts and CE. It can be restored.', ok: 'Delete', danger: true }) !== false)
                act(base, { method: 'DELETE' }, 'Practice deleted');
            }}>Delete practice</button>}
        </div>
      )}
    </>
  );
}

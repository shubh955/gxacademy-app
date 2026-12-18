'use client';
import { useState } from 'react';
import Link from 'next/link';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, UserPicker, Pill } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';

type A = { userId: number; name: string; email: string; minutes: number; source: string; joined: string; certificate: string };
type U = { id: number; email: string; name: string; minutes: number; linkedTo: string; at: string };

export default function Attendance({ webinarId, rows, unmatched, canEdit, lastSync }: { webinarId: number; rows: A[]; unmatched: U[]; canEdit: boolean; lastSync: string }) {
  const { act, busy } = useAct();
  const [pick, setPick] = useState<{ id: number; name: string } | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [linkFor, setLinkFor] = useState<number | null>(null);
  const cols: Col<A>[] = [
    { key: 'name', label: 'Learner', render: r => <><Link href={`/admin/users/${r.userId}`}>{r.name}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'minutes', label: 'Minutes', className: 'num' },
    { key: 'source', label: 'Source' },
    { key: 'joined', label: 'Recorded', className: 'nowrap' },
    { key: 'certificate', label: 'Certificate', render: r => (r.certificate ? <a href={`/certificate/${r.certificate}`} target="_blank">{r.certificate}</a> : '—') },
  ];
  const open = unmatched.filter(x => !x.linkedTo);
  return (
    <>
      <Card title={`Attendance (${rows.length})`} actions={<>
        <span className="a-muted a-small">Last BigMarker sync: {lastSync}</span>
        {canEdit && <button className="a-btn a-btn-navy a-btn-sm" disabled={busy} onClick={() => act<{ message: string }>(`/api/admin/webinars/${webinarId}/sync`, {}, 'Sync finished')}>Sync now</button>}
      </>}>
        {canEdit && (
          <div className="a-row" style={{ marginBottom: 12 }}>
            <div style={{ flex: 1, minWidth: 240 }}><UserPicker exclude={rows.map(r => r.userId)} onPick={u => setPick(u)} placeholder="Add attendance: type a name or email…" /></div>
            {pick && <>
              <span>Add <b>{pick.name}</b></span>
              <input className="a-input" type="number" min={0} max={600} style={{ width: 90 }} value={minutes} onChange={e => setMinutes(Number(e.target.value))} aria-label="Minutes attended" /> min
              <button className="a-btn a-btn-gold a-btn-sm" disabled={busy} onClick={() => act(`/api/admin/webinars/${webinarId}/attendance`, { body: { userId: pick.id, minutes } }, 'Attendance added; CE and certificate given', () => setPick(null))}>Add</button>
              <button className="a-btn a-btn-line a-btn-sm" onClick={() => setPick(null)}>Cancel</button>
            </>}
          </div>
        )}
        <DataTable rows={rows} cols={cols} rowKey={r => r.userId} csvName={`webinar-${webinarId}-attendance`} empty="No attendance yet." pageSize={15} />
      </Card>
      <Card title={`Unmatched BigMarker attendees (${open.length} to check)`}>
        <p className="a-muted a-small">These emails did not match an account. Link each one to the right learner to give them the CE point.</p>
        <table className="a-simple">
          <thead><tr><th>Email</th><th>Name</th><th className="num">Minutes</th><th>Found</th><th>Linked to</th></tr></thead>
          <tbody>
            {unmatched.length === 0 && <tr><td colSpan={5} className="a-muted">None.</td></tr>}
            {unmatched.map(x => (
              <tr key={x.id}><td>{x.email}</td><td>{x.name}</td><td className="num">{x.minutes}</td><td className="nowrap">{x.at}</td>
                <td>{x.linkedTo ? <Pill kind="ok">{x.linkedTo}</Pill> : canEdit ? (linkFor === x.id
                  ? <div style={{ minWidth: 260 }}><UserPicker onPick={u => act(`/api/admin/unmatched/${x.id}`, { body: { userId: u.id } }, `Linked to ${u.name}`, () => setLinkFor(null))} /></div>
                  : <button className="a-btn a-btn-line a-btn-sm" onClick={() => setLinkFor(x.id)}>Link to user</button>) : <Pill kind="warn">not linked</Pill>}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

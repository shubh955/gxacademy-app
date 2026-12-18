'use client';
import Link from 'next/link';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, confirmBox } from '@/components/admin/form';

type R = { id: number; name: string; email: string; jobTitle: string; profession: string; phone: string; city: string; practice: string; registered: string };
export default function RegistrationsTable({ rows }: { rows: R[] }) {
  const { act, busy } = useAct();
  const cols: Col<R>[] = [
    { key: 'name', label: 'Name', render: r => <><Link href={`/admin/users/${r.id}`}><b>{r.name}</b></Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'jobTitle', label: 'Job title', render: r => <>{r.jobTitle}<div className="a-muted a-small">{r.profession}</div></> },
    { key: 'practice', label: 'Practice / workplace' },
    { key: 'city', label: 'City' },
    { key: 'phone', label: 'Phone' },
    { key: 'registered', label: 'Registered', className: 'nowrap' },
    { key: 'act', label: '', sortable: false, csv: false, render: r => (
      <div className="a-row">
        <button className="a-btn a-btn-gold a-btn-sm" disabled={busy} onClick={() => act(`/api/admin/registrations/${r.id}`, { body: { action: 'approve' } }, `${r.name} approved`)}>Approve</button>
        <button className="a-btn a-btn-line a-btn-sm" disabled={busy} onClick={async () => {
          const note = await confirmBox({ title: 'Reject this registration?', message: `${r.name} (${r.email}) will not get access.`, ok: 'Reject', danger: true, input: { label: 'Note for the audit log (optional)' } });
          if (note !== false) act(`/api/admin/registrations/${r.id}`, { body: { action: 'reject', note } }, 'Registration rejected');
        }}>Reject</button>
      </div>
    ) },
  ];
  return <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="registrations" empty="No registrations are waiting." />;
}

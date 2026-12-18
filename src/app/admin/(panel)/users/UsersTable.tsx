'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Pill, statusKind } from '@/components/admin/form';
import { ROLE_NAMES } from '@/lib/util';

type R = { id: number; name: string; email: string; role: string; roleName: string; status: string; practice: string; practiceIds: number[]; leader: boolean; jobTitle: string; lastLogin: string; lastLoginSort: string; created: string };

export default function UsersTable({ rows, practices }: { rows: R[]; practices: { value: string; label: string }[] }) {
  const router = useRouter();
  const cols: Col<R>[] = [
    { key: 'name', label: 'Name', render: r => <><Link href={`/admin/users/${r.id}`} onClick={e => e.stopPropagation()}><b>{r.name}</b></Link><div className="a-muted a-small">{r.jobTitle}</div></> },
    { key: 'email', label: 'Email' },
    { key: 'roleName', label: 'Role', render: r => <>{r.roleName}{r.leader && <> <Pill kind="gold">Leader</Pill></>}</> },
    { key: 'practice', label: 'Practice' },
    { key: 'status', label: 'Status', render: r => <Pill kind={statusKind(r.status)}>{r.status}</Pill> },
    { key: 'lastLogin', label: 'Last login', value: r => r.lastLoginSort, render: r => r.lastLogin, className: 'nowrap' },
    { key: 'created', label: 'Joined', className: 'nowrap' },
  ];
  return (
    <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="users" onRowClick={r => router.push(`/admin/users/${r.id}`)}
      rowClass={r => (r.status === 'deleted' ? 'is-deleted' : '')}
      searchPlaceholder="Search name, email, practice…"
      filters={[
        { key: 'role', label: 'Role', options: Object.entries(ROLE_NAMES).map(([value, label]) => ({ value, label })) },
        { key: 'status', label: 'Status', initial: 'notdeleted', options: [{ value: 'notdeleted', label: 'Not deleted' }, { value: 'active', label: 'Active' }, { value: 'pending', label: 'Pending' }, { value: 'blocked', label: 'Blocked' }, { value: 'deleted', label: 'Deleted' }],
          test: (r, v) => (v === 'notdeleted' ? r.status !== 'deleted' : r.status === v) },
        { key: 'practice', label: 'Practice', options: [{ value: 'none', label: 'No practice' }, ...practices], test: (r, v) => (v === 'none' ? !r.practiceIds.length : r.practiceIds.includes(Number(v))) },
      ]} />
  );
}

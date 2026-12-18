'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAct, confirmBox } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';

export default function UserActions({ user, roles, manage, canEdit, openSessions }: {
  user: { id: number; name: string; role: string; status: string; deleted: boolean }; roles: { value: string; label: string }[]; manage: boolean; canEdit: boolean; openSessions: number;
}) {
  const { act, busy } = useAct();
  const router = useRouter();
  const [role, setRole] = useState(user.role);
  const base = `/api/admin/users/${user.id}`;
  if (!canEdit) return null;
  return (
    <Card title="Actions">
      {manage && !user.deleted && (
        <div className="a-field">
          <label htmlFor="role">Role</label>
          <div className="a-row">
            <select id="role" className="a-input" style={{ flex: 1 }} value={role} onChange={e => setRole(e.target.value)}>{roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
            <button className="a-btn a-btn-navy" disabled={busy || role === user.role} onClick={async () => {
              if (await confirmBox({ title: 'Change role?', message: `Change ${user.name} to ${roles.find(r => r.value === role)?.label}?`, ok: 'Change role' }) !== false)
                act(base, { method: 'PATCH', body: { role } }, 'Role changed');
            }}>Save role</button>
          </div>
        </div>
      )}
      <div className="a-row">
        {manage && !user.deleted && (user.status === 'blocked'
          ? <button className="a-btn a-btn-line" disabled={busy} onClick={() => act(base, { method: 'PATCH', body: { status: 'active' } }, 'User unblocked')}>Unblock</button>
          : <button className="a-btn a-btn-line" disabled={busy} onClick={async () => {
            if (await confirmBox({ title: 'Block this user?', message: `${user.name} will be logged out and cannot log in until unblocked.`, ok: 'Block', danger: true }) !== false)
              act(base, { method: 'PATCH', body: { status: 'blocked' } }, 'User blocked');
          }}>Block</button>)}
        {!user.deleted && <button className="a-btn a-btn-line" disabled={busy || !openSessions} title={openSessions ? '' : 'No open sessions'} onClick={async () => {
          if (await confirmBox({ title: 'End all sessions?', message: `${user.name} will be logged out on every device (${openSessions} open).`, ok: 'End sessions' }) !== false)
            act(`${base}/sessions`, { method: 'DELETE' }, 'Sessions ended');
        }}>End sessions ({openSessions})</button>}
        {!user.deleted && <button className="a-btn a-btn-line" disabled={busy} onClick={() => act(`${base}/invite`, {}, 'Set-password email sent', () => null)}>Send set-password email</button>}
        {manage && (user.deleted
          ? <button className="a-btn a-btn-navy" disabled={busy} onClick={() => act(`${base}/restore`, {}, 'User restored')}>Restore user</button>
          : <button className="a-btn a-btn-danger" disabled={busy} onClick={async () => {
            if (await confirmBox({ title: 'Delete this user?', message: `${user.name} will be hidden and logged out. Their CE history is kept and the user can be restored.`, ok: 'Delete', danger: true }) !== false)
              act(base, { method: 'DELETE' }, 'User deleted', () => router.refresh());
          }}>Delete</button>)}
      </div>
    </Card>
  );
}

'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Pill } from '@/components/admin/form';

type U = { id: number; name: string; email: string; role: string; practice: string; lastLogin: string; lastLoginSort: string; group: string; events30: number };
type E = { id: number; userId: number; user: string; email: string; type: string; ref: string; meta: string; legacy: boolean; at: string; atSort: string; day: string };
const TYPES = ['login', 'logout', 'session_end', 'start', 'complete', 'quiz', 'webinar', 'external', 'download'];

export default function ActivityScreen({ users, events }: { users: U[]; events: E[] }) {
  const [tab, setTab] = useState<'recent' | 'never' | 'inactive' | 'events'>('recent');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const counts = { recent: users.filter(u => u.group === 'recent').length, never: users.filter(u => u.group === 'never').length, inactive: users.filter(u => u.group === 'inactive').length };
  const ucols: Col<U>[] = [
    { key: 'name', label: 'Name', render: r => <><Link href={`/admin/users/${r.id}`}>{r.name}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'role', label: 'Role' },
    { key: 'practice', label: 'Practice' },
    { key: 'lastLogin', label: 'Last login', value: r => r.lastLoginSort, render: r => r.lastLogin, className: 'nowrap' },
    { key: 'events30', label: 'Events (30 days)', className: 'num' },
  ];
  const ecols: Col<E>[] = [
    { key: 'at', label: 'When (Sydney)', value: r => r.atSort, render: r => r.at, className: 'nowrap' },
    { key: 'user', label: 'User', render: r => <><Link href={`/admin/users/${r.userId}`}>{r.user}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'type', label: 'Event', render: r => <>{r.type}{r.legacy && <> <Pill>old site</Pill></>}</> },
    { key: 'ref', label: 'About' },
    { key: 'meta', label: 'Details', render: r => <span className="a-small a-muted">{r.meta}</span> },
  ];
  const evs = useMemo(() => events.filter(e => (!from || e.day >= from) && (!to || e.day <= to)), [events, from, to]);
  return (
    <>
      <div className="a-tabs" role="tablist">
        <button role="tab" className={tab === 'recent' ? 'on' : ''} onClick={() => setTab('recent')}>Logged in (last 30 days) · {counts.recent}</button>
        <button role="tab" className={tab === 'inactive' ? 'on' : ''} onClick={() => setTab('inactive')}>Inactive (30+ days) · {counts.inactive}</button>
        <button role="tab" className={tab === 'never' ? 'on' : ''} onClick={() => setTab('never')}>Never logged in · {counts.never}</button>
        <button role="tab" className={tab === 'events' ? 'on' : ''} onClick={() => setTab('events')}>All events · {events.length}</button>
      </div>
      {tab !== 'events' && <DataTable key={tab} rows={users.filter(u => u.group === tab)} cols={ucols} rowKey={r => r.id} csvName={`users-${tab}`} empty="No users in this list." />}
      {tab === 'events' && (
        <>
          <div className="a-row" style={{ marginBottom: 10 }}>
            <label className="a-small" htmlFor="from">From</label><input id="from" type="date" className="a-input" style={{ width: 170 }} value={from} onChange={e => setFrom(e.target.value)} />
            <label className="a-small" htmlFor="to">To</label><input id="to" type="date" className="a-input" style={{ width: 170 }} value={to} onChange={e => setTo(e.target.value)} />
            {(from || to) && <button className="a-btn-link" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>}
          </div>
          <DataTable rows={evs} cols={ecols} rowKey={r => r.id} csvName="activity" pageSize={25} searchPlaceholder="Search user, email…" initialSort={{ key: 'at', dir: 'desc' }}
            filters={[{ key: 'type', label: 'Event', options: TYPES.map(t => ({ value: t, label: t })) }]} />
        </>
      )}
    </>
  );
}

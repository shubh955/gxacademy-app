'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Pill } from '@/components/admin/form';

type R = { id: number; title: string; when: string; whenSort: string; speaker: string; liveCourse: string; state: string; attendance: number; unmatched: number; points: number; lastSync: string };
const KIND: Record<string, 'ok' | 'bad' | 'warn' | 'grey' | 'blue'> = { upcoming: 'blue', live: 'ok', past: 'grey', draft: 'warn', deleted: 'bad' };
export default function WebinarsTable({ rows }: { rows: R[] }) {
  const router = useRouter();
  const cols: Col<R>[] = [
    { key: 'title', label: 'Webinar', render: r => <><Link href={`/admin/webinars/${r.id}`}><b>{r.title}</b></Link><div className="a-muted a-small">{r.speaker}{r.liveCourse ? ' · ' + r.liveCourse : ''}</div></> },
    { key: 'when', label: 'Starts (Sydney)', value: r => r.whenSort, render: r => r.when, className: 'nowrap' },
    { key: 'state', label: 'Status', render: r => <Pill kind={KIND[r.state] || 'grey'}>{r.state}</Pill> },
    { key: 'points', label: 'Points', className: 'num' },
    { key: 'attendance', label: 'Attended', className: 'num' },
    { key: 'unmatched', label: 'Unmatched', render: r => (r.unmatched ? <Pill kind="warn">{r.unmatched}</Pill> : '0'), className: 'num' },
    { key: 'lastSync', label: 'Last sync', className: 'nowrap' },
  ];
  return (
    <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="webinars" onRowClick={r => router.push(`/admin/webinars/${r.id}`)} rowClass={r => (r.state === 'deleted' ? 'is-deleted' : '')}
      initialSort={{ key: 'when', dir: 'desc' }}
      filters={[{ key: 'state', label: 'Status', initial: 'notdeleted', options: ['upcoming', 'live', 'past', 'draft', 'deleted'].map(s => ({ value: s, label: s })).concat([{ value: 'notdeleted', label: 'Not deleted' }]),
        test: (r, v) => (v === 'notdeleted' ? r.state !== 'deleted' : r.state === v) }]} />
  );
}

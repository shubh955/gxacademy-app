'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Pill, statusKind } from '@/components/admin/form';

type R = { id: number; title: string; slug: string; type: string; typeLabel: string; status: string; items: number; quiz: string; ce: string; featured: string; learners: number; updated: string; url: string; speakers: string };
export default function CoursesTable({ rows, types }: { rows: R[]; types: { value: string; label: string }[] }) {
  const router = useRouter();
  const cols: Col<R>[] = [
    { key: 'title', label: 'Title', render: r => <><Link href={`/admin/courses/${r.id}`}><b>{r.title}</b></Link> {r.featured && <Pill kind="gold">Featured</Pill>}<div className="a-muted a-small">{r.speakers}</div></> },
    { key: 'typeLabel', label: 'Type' },
    { key: 'status', label: 'Status', render: r => <Pill kind={statusKind(r.status)}>{r.status}</Pill> },
    { key: 'items', label: 'Lessons', className: 'num' },
    { key: 'quiz', label: 'Quiz' },
    { key: 'ce', label: 'CE points' },
    { key: 'learners', label: 'Learners', className: 'num' },
    { key: 'updated', label: 'Updated', className: 'nowrap' },
    { key: 'view', label: '', sortable: false, csv: false, render: r => r.status === 'published' ? <a href={r.url} target="_blank" onClick={e => e.stopPropagation()}>View</a> : null },
  ];
  return (
    <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="courses" onRowClick={r => router.push(`/admin/courses/${r.id}`)} rowClass={r => (r.status === 'deleted' ? 'is-deleted' : '')}
      filters={[
        { key: 'type', label: 'Type', options: types },
        { key: 'status', label: 'Status', initial: 'notdeleted', options: [{ value: 'notdeleted', label: 'Not deleted' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'deleted', label: 'Deleted' }],
          test: (r, v) => (v === 'notdeleted' ? r.status !== 'deleted' : r.status === v) },
      ]} />
  );
}

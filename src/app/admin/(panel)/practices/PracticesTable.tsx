'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Modal, Pill, statusKind } from '@/components/admin/form';
import PracticeForm from './PracticeForm';

type R = { id: number; name: string; brand: string; state: string; seats: number; members: number; courses: number; subscriptionStatus: string; ltvId: string; status: string };
export default function PracticesTable({ rows, canEdit, scoped }: { rows: R[]; canEdit: boolean; scoped: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const cols: Col<R>[] = [
    { key: 'name', label: 'Practice', render: r => <Link href={`/admin/practices/${r.id}`}><b>{r.name}</b></Link> },
    { key: 'brand', label: 'Brand' },
    { key: 'state', label: 'State' },
    { key: 'members', label: 'Members', value: r => r.members, render: r => `${r.members} / ${r.seats}`, className: 'num' },
    { key: 'courses', label: 'Assigned courses', className: 'num' },
    { key: 'subscriptionStatus', label: 'Subscription', render: r => <Pill kind={r.subscriptionStatus === 'active' ? 'ok' : 'warn'}>{r.subscriptionStatus}</Pill> },
    { key: 'ltvId', label: 'LTV id' },
    { key: 'status', label: 'Status', render: r => <Pill kind={statusKind(r.status)}>{r.status}</Pill> },
  ];
  const brands = [...new Set(rows.map(r => r.brand))].map(b => ({ value: b, label: b }));
  return (
    <>
      <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="practices" onRowClick={r => router.push(`/admin/practices/${r.id}`)} rowClass={r => (r.status === 'deleted' ? 'is-deleted' : '')}
        filters={[
          { key: 'brand', label: 'Brand', options: brands },
          { key: 'status', label: 'Status', initial: 'active', options: [{ value: 'active', label: 'Active' }, { value: 'deleted', label: 'Deleted' }] },
        ]}
        actions={canEdit ? <button className="a-btn a-btn-gold" onClick={() => setOpen(true)}>Add practice</button> : null} />
      <Modal open={open} title="Add practice" onClose={() => setOpen(false)}>
        <PracticeForm scoped={scoped} onDone={id => { setOpen(false); router.push(`/admin/practices/${id}`); }} />
      </Modal>
    </>
  );
}

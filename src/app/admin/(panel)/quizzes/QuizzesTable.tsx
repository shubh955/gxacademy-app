'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { Modal, useForm, Field } from '@/components/admin/form';

type R = { id: number; title: string; course: string; courseId: number; item: string; questions: number; attempts: number; passRate: string; passMark: string };
type C = { id: number; title: string; items: { id: number; title: string }[] };
export default function QuizzesTable({ rows, courses, canEdit }: { rows: R[]; courses: C[]; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const f = useForm({ courseId: '' as string | number, itemId: '' as string | number, title: '' });
  const course = courses.find(c => c.id === Number(f.v.courseId));
  const cols: Col<R>[] = [
    { key: 'title', label: 'Quiz', render: r => <Link href={`/admin/quizzes/${r.id}`}><b>{r.title}</b></Link> },
    { key: 'course', label: 'Course', render: r => <Link href={`/admin/courses/${r.courseId}`} onClick={e => e.stopPropagation()}>{r.course}</Link> },
    { key: 'item', label: 'For' },
    { key: 'questions', label: 'Questions', className: 'num' },
    { key: 'passMark', label: 'Pass mark', className: 'num' },
    { key: 'attempts', label: 'Attempts', className: 'num' },
    { key: 'passRate', label: 'Pass rate', className: 'num' },
  ];
  return (
    <>
      <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="quizzes" onRowClick={r => router.push(`/admin/quizzes/${r.id}`)}
        actions={canEdit ? <button className="a-btn a-btn-gold" onClick={() => setOpen(true)}>Add quiz</button> : null} />
      <Modal open={open} title="Add quiz" onClose={() => setOpen(false)}>
        <form onSubmit={async e => {
          e.preventDefault();
          const r = await f.submit<{ quiz: { id: number } }>('/api/admin/quizzes', 'POST', { courseId: Number(f.v.courseId) || 0, itemId: f.v.itemId ? Number(f.v.itemId) : null, title: f.v.title || (course ? course.title + ' quiz' : '') }, 'Quiz added');
          if (r) router.push(`/admin/quizzes/${r.quiz.id}`);
        }}>
          <Field f={f} name="courseId" label="Course" type="select" required options={[{ value: '', label: 'Choose a course' }, ...courses.map(c => ({ value: c.id, label: c.title }))]} />
          <Field f={f} name="itemId" label="For" type="select" options={[{ value: '', label: 'The whole course' }, ...(course?.items || []).map(i => ({ value: i.id, label: i.title }))]} />
          <Field f={f} name="title" label="Title" placeholder={course ? course.title + ' quiz' : ''} />
          <div className="a-acts"><button type="button" className="a-btn a-btn-line" onClick={() => setOpen(false)}>Cancel</button><button className="a-btn a-btn-gold" disabled={f.busy}>Create and edit questions</button></div>
        </form>
      </Modal>
    </>
  );
}

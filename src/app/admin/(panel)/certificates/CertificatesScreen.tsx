'use client';
import Link from 'next/link';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, confirmBox, Pill, statusKind } from '@/components/admin/form';
import CrudScreen from '@/components/admin/CrudScreen';

type C = { id: number; number: string; userId: number; user: string; email: string; title: string; type: string; points: string; issued: string; issuedLabel: string; status: string };
type B = { id: number; name: string; description: string; icon: string; rule: string; threshold: number; holders: number; holderNames: string };
const RULES: Record<string, string> = { first_course: 'Courses completed', quizzes_passed: 'Quizzes passed', webinar: 'Webinars attended', structured_year: 'Total points this CE year' };

export default function CertificatesScreen({ certs, badges, canEditCerts, canEditBadges }: { certs: C[]; badges: B[]; canEditCerts: boolean; canEditBadges: boolean }) {
  const { act, busy } = useAct();
  const cols: Col<C>[] = [
    { key: 'number', label: 'Number', render: r => <a href={`/certificate/${r.number}`} target="_blank">{r.number}</a> },
    { key: 'user', label: 'Learner', render: r => <><Link href={`/admin/users/${r.userId}`}>{r.user}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'title', label: 'For' },
    { key: 'type', label: 'Type' },
    { key: 'points', label: 'Points' },
    { key: 'issued', label: 'Issued', render: r => r.issuedLabel, className: 'nowrap' },
    { key: 'status', label: 'Status', render: r => <Pill kind={statusKind(r.status)}>{r.status}</Pill> },
  ];
  if (canEditCerts) cols.push({ key: 'act', label: '', sortable: false, csv: false, render: r => r.status === 'revoked'
    ? <button className="a-btn-link" disabled={busy} onClick={() => act(`/api/admin/certificates/${r.id}`, { method: 'PATCH', body: { revoked: false } }, 'Certificate restored')}>Restore</button>
    : <button className="a-btn-link danger" disabled={busy} onClick={async () => {
      if (await confirmBox({ title: 'Revoke certificate?', message: `${r.number} for ${r.user} will no longer open or verify. The CE points are not changed (use a CE correction for that).`, ok: 'Revoke', danger: true }) !== false)
        act(`/api/admin/certificates/${r.id}`, { method: 'PATCH', body: { revoked: true } }, 'Certificate revoked');
    }}>Revoke</button> });
  return (
    <>
      <h2 style={{ margin: '0 0 12px' }}>Certificates</h2>
      <DataTable rows={certs} cols={cols} rowKey={r => r.id} csvName="certificates" initialSort={{ key: 'issued', dir: 'desc' }}
        filters={[{ key: 'type', label: 'Type', options: [{ value: 'course', label: 'Course' }, { value: 'webinar', label: 'Webinar' }] }, { key: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'revoked', label: 'Revoked' }] }]} />
      <h2 style={{ margin: '24px 0 12px' }}>Badges</h2>
      <CrudScreen endpoint="/api/admin/badges" noun="badge" canEdit={canEditBadges} canCreate={false} canDelete={false}
        rows={badges.map(b => ({ ...b, ruleLabel: RULES[b.rule] || b.rule, show: `${b.icon} ${b.name}` }))}
        columns={[{ key: 'show', label: 'Badge' }, { key: 'description', label: 'Description' }, { key: 'ruleLabel', label: 'Earned for' }, { key: 'threshold', label: 'Needed', kind: 'num' }, { key: 'holders', label: 'Holders', kind: 'num' }, { key: 'holderNames', label: 'Who has it' }]}
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'icon', label: 'Icon (emoji)', required: true }, { name: 'description', label: 'Description', type: 'textarea', required: true }, { name: 'threshold', label: 'Number needed', type: 'number', step: 0.5, help: 'e.g. 3 quizzes, or 20 points' }]} />
    </>
  );
}

'use client';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, Pill, statusKind } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import { toast } from '@/lib/client';

type J = { key: string; label: string; help: string; last: string; lastStatus: string };
type R = { id: number; job: string; status: string; message: string; started: string; startedSort: string; took: string };
export default function JobsPanel({ jobs, runs, canRun }: { jobs: J[]; runs: R[]; canRun: boolean }) {
  const { act, busy } = useAct();
  const cols: Col<R>[] = [
    { key: 'started', label: 'Started', value: r => r.startedSort, render: r => r.started, className: 'nowrap' },
    { key: 'job', label: 'Job' },
    { key: 'status', label: 'Status', render: r => <Pill kind={statusKind(r.status)}>{r.status}</Pill> },
    { key: 'message', label: 'Result' },
    { key: 'took', label: 'Took', className: 'num' },
  ];
  return (
    <>
      <Card title="Jobs">
        {!canRun && <div className="a-alert a-alert-info">Your role can view jobs but not run them.</div>}
        <table className="a-simple">
          <thead><tr><th>Job</th><th>Last run</th><th /></tr></thead>
          <tbody>{jobs.map(j => (
            <tr key={j.key}><td><b>{j.label}</b><div className="a-muted a-small">{j.help}</div></td><td><Pill kind={j.lastStatus ? statusKind(j.lastStatus) : 'grey'}>{j.last}</Pill></td>
              <td>{canRun && <button className="a-btn a-btn-navy a-btn-sm" disabled={busy} onClick={() => act<{ status: string; message: string }>('/api/admin/jobs', { body: { job: j.key } }, undefined, r => toast(r.status === 'ok' ? 'Job finished' : 'Job found problems', r.message))}>Run now</button>}</td></tr>
          ))}</tbody>
        </table>
      </Card>
      <h2 style={{ margin: '0 0 12px' }}>Recent job runs</h2>
      <DataTable rows={runs} cols={cols} rowKey={r => r.id} csvName="job-runs" initialSort={{ key: 'started', dir: 'desc' }}
        filters={[{ key: 'status', label: 'Status', options: ['ok', 'failed', 'running'].map(s => ({ value: s, label: s })) }, { key: 'job', label: 'Job', options: [...new Set(runs.map(r => r.job))].map(s => ({ value: s, label: s })) }]} />
    </>
  );
}

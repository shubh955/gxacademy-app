'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DataTable, { type Col } from '@/components/admin/DataTable';
import { useAct, confirmBox, Pill, statusKind, Modal, useForm, Field, UserPicker } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import { api, toast, ClientError } from '@/lib/client';
import { sydDate } from '@/lib/util';

type R = { id: number; userId: number; user: string; email: string; title: string; venue: string; date: string; dateLabel: string; hours: number; status: string; source: string; note: string; hasFile: boolean; fileName: string; added: string; reviewed: string };
type P = { line: number; email: string; title: string; date: string; venue: string; hours: number; error: string; userName: string };

export default function ExternalScreen({ rows, canEdit }: { rows: R[]; canEdit: boolean }) {
  const { act, busy } = useAct();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const cols: Col<R>[] = [
    { key: 'user', label: 'Learner', render: r => <><Link href={`/admin/users/${r.userId}`}>{r.user}</Link><div className="a-muted a-small">{r.email}</div></> },
    { key: 'title', label: 'Activity', render: r => <><b>{r.title}</b><div className="a-muted a-small">{r.venue}</div>{r.note && <div className="a-small">Note: {r.note}</div>}</> },
    { key: 'date', label: 'Date', render: r => r.dateLabel, className: 'nowrap' },
    { key: 'hours', label: 'Hours', className: 'num' },
    { key: 'source', label: 'Source' },
    { key: 'status', label: 'Status', render: r => <><Pill kind={statusKind(r.status)}>{r.status}</Pill>{r.reviewed && <div className="a-muted a-small">{r.reviewed}</div>}</> },
    { key: 'file', label: 'Certificate', sortable: false, value: r => r.fileName, render: r => (r.hasFile ? <a href={`/api/uploads/${r.id}`} target="_blank">View file</a> : '—') },
  ];
  if (canEdit) cols.push({ key: 'act', label: '', sortable: false, csv: false, render: r => (
    <div className="a-row">
      {r.status !== 'approved' && <button className="a-btn a-btn-gold a-btn-sm" disabled={busy} onClick={() => act(`/api/admin/external-ce/${r.id}`, { body: { action: 'approve' } }, 'Approved; points added')}>Approve</button>}
      {r.status !== 'rejected' && <button className="a-btn a-btn-line a-btn-sm" disabled={busy} onClick={async () => {
        const note = await confirmBox({ title: 'Reject this entry?', message: <>“{r.title}” for {r.user}.{r.status === 'approved' && <b> Its {r.hours} point(s) will be removed.</b>} The learner gets an email with your note.</>, ok: 'Reject', danger: true, input: { label: 'Reason (sent to the learner)', required: true } });
        if (note !== false) act(`/api/admin/external-ce/${r.id}`, { body: { action: 'reject', note } }, 'Entry rejected');
      }}>Reject</button>}
    </div>
  ) });
  return (
    <>
      <DataTable rows={rows} cols={cols} rowKey={r => r.id} csvName="external-ce"
        filters={[
          { key: 'status', label: 'Status', initial: rows.some(r => r.status === 'pending') ? 'pending' : '', options: ['pending', 'approved', 'rejected'].map(s => ({ value: s, label: s })) },
          { key: 'source', label: 'Source', options: ['upload', 'admin', 'csv'].map(s => ({ value: s, label: s })) },
        ]}
        actions={canEdit ? <>
          <button className="a-btn a-btn-line" onClick={() => setImporting(true)}>Import CSV</button>
          <button className="a-btn a-btn-gold" onClick={() => setAdding(true)}>Add entry</button>
        </> : null} />
      {adding && <Modal open title="Add external CE for a learner" onClose={() => setAdding(false)}><AddForm onDone={() => setAdding(false)} /></Modal>}
      {importing && <Modal open wide title="Import external CE from CSV" onClose={() => setImporting(false)}><Importer onDone={() => setImporting(false)} /></Modal>}
    </>
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; name: string } | null>(null);
  const f = useForm({ title: '', venue: '', date: sydDate(), hours: 1 as number | string });
  return (
    <form onSubmit={async e => {
      e.preventDefault();
      if (await f.submit('/api/admin/external-ce', 'POST', { ...f.v, userId: user?.id || 0 }, 'Entry added and approved')) { onDone(); router.refresh(); }
    }}>
      <div className={'a-field' + (f.errors.userId ? ' has-err' : '')}>
        <label>Learner</label>
        {user ? <div className="a-row"><b>{user.name}</b><button type="button" className="a-btn-link" onClick={() => setUser(null)}>Change</button></div> : <UserPicker onPick={u => setUser(u)} />}
        {f.errors.userId && <div className="a-err">{f.errors.userId}</div>}
      </div>
      <Field f={f} name="title" label="Activity title" required />
      <Field f={f} name="venue" label="Venue / provider" required />
      <div className="a-form-grid">
        <Field f={f} name="date" label="Date" type="date" required />
        <Field f={f} name="hours" label="Hours" type="number" step="0.5" min={0.5} required />
      </div>
      <p className="a-help">Entries added by an admin are approved straight away and the learner&apos;s points update.</p>
      <div className="a-acts"><button type="button" className="a-btn a-btn-line" onClick={onDone}>Cancel</button><button className="a-btn a-btn-gold" disabled={f.busy}>Add entry</button></div>
    </form>
  );
}

function Importer({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<P[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function run(commit: boolean) {
    setBusy(true); setErr('');
    try {
      const r = await api<{ rows: P[]; saved?: number }>('/api/admin/external-ce/import', { body: { text, commit } });
      setRows(r.rows);
      if (commit) { toast('Import finished', `${r.saved} row(s) saved.`); router.refresh(); onDone(); }
    } catch (e) { setErr(e instanceof ClientError ? (e.details?.text || e.message) : 'Please try again.'); }
    finally { setBusy(false); }
  }
  const valid = rows?.filter(r => !r.error).length || 0;
  return (
    <div>
      <p className="a-muted">Columns: <code>email,title,date,venue,hours</code> (date as YYYY-MM-DD). <a href="/samples/external-ce-sample.csv" download>Download a sample CSV</a>.</p>
      <div className="a-row" style={{ marginBottom: 10 }}>
        <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={async e => { const fl = e.target.files?.[0]; if (fl) { setText(await fl.text()); setRows(null); } }} />
      </div>
      <div className={'a-field' + (err ? ' has-err' : '')}>
        <label htmlFor="csv">…or paste the CSV here</label>
        <textarea id="csv" className="a-input" rows={6} value={text} onChange={e => { setText(e.target.value); setRows(null); }} style={{ fontFamily: 'Consolas, monospace', fontSize: 12.5 }} />
        {err && <div className="a-err">{err}</div>}
      </div>
      {rows && (
        <>
          <div className={'a-alert ' + (valid ? 'a-alert-ok' : 'a-alert-warn')}>{valid} of {rows.length} row(s) can be imported. Rows with a problem are skipped.</div>
          <div className="a-table-scroll" style={{ maxHeight: 320 }}>
            <table className="a-simple">
              <thead><tr><th>Line</th><th>Email</th><th>Title</th><th>Date</th><th>Venue</th><th className="num">Hours</th><th>Check</th></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.line}><td>{r.line}</td><td>{r.email}{r.userName && <div className="a-muted a-small">{r.userName}</div>}</td><td>{r.title}</td><td>{r.date}</td><td>{r.venue}</td><td className="num">{String(r.hours)}</td>
                  <td>{r.error ? <span className="a-err" style={{ margin: 0 }}>{r.error}</span> : <Pill kind="ok">OK</Pill>}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
      <div className="a-acts">
        <button type="button" className="a-btn a-btn-line" onClick={onDone}>Cancel</button>
        <button type="button" className="a-btn a-btn-navy" disabled={busy || !text.trim()} onClick={() => run(false)}>Preview</button>
        <button type="button" className="a-btn a-btn-gold" disabled={busy || !rows || !valid} onClick={() => run(true)}>Import {valid} valid row(s)</button>
      </div>
    </div>
  );
}

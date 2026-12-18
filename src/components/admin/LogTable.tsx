'use client';
// Read-only log viewer (audit log, partner requests, emails): a DataTable whose rows open a details panel.
import { useState, Fragment } from 'react';
import DataTable, { type Col } from './DataTable';
import { Modal, Pill, statusKind } from './form';

type Row = Record<string, any> & { id: number };
export type LogCol = { key: string; label: string; kind?: 'pill' | 'nowrap' | 'num'; sortKey?: string };
export type LogDetail = { key: string; label: string; json?: boolean; pre?: boolean };

function pretty(s: string) {
  if (!s) return '—';
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
}

export default function LogTable({ rows, columns, details, filters = [], csvName, titleKeys, empty }: {
  rows: Row[]; columns: LogCol[]; details: LogDetail[]; filters?: { key: string; label: string; options: { value: string; label: string }[] }[]; csvName: string; titleKeys: string[]; empty?: string;
}) {
  const [open, setOpen] = useState<Row | null>(null);
  const cols: Col<Row>[] = columns.map(c => ({
    key: c.key, label: c.label, className: c.kind === 'nowrap' ? 'nowrap' : c.kind === 'num' ? 'num' : undefined,
    value: c.sortKey ? (r: Row) => r[c.sortKey!] : undefined,
    render: c.kind === 'pill' ? (r: Row) => <Pill kind={statusKind(String(r[c.key]))}>{String(r[c.key])}</Pill> : c.sortKey ? (r: Row) => String(r[c.key] ?? '') : undefined,
  }));
  return (
    <>
      <DataTable rows={rows} cols={cols} rowKey={r => r.id} filters={filters} csvName={csvName} onRowClick={r => setOpen(r)} empty={empty} pageSize={25}
        initialSort={columns[0]?.sortKey ? { key: columns[0].key, dir: 'desc' } : undefined} />
      {open && (
        <Modal open wide title={titleKeys.map(k => String(open[k] ?? '')).filter(Boolean).join(' · ')} onClose={() => setOpen(null)}>
          <dl className="a-dl">{columns.map(c => <Fragment key={c.key}><dt>{c.label}</dt><dd>{String(open[c.key] ?? '')}</dd></Fragment>)}</dl>
          {details.map(d => (
            <div key={d.key} className="mt2">
              <h3 style={{ marginBottom: 6 }}>{d.label}</h3>
              {d.json || d.pre ? <pre className="a-json">{d.json ? pretty(open[d.key]) : open[d.key] || '—'}</pre> : <p>{open[d.key] || '—'}</p>}
            </div>
          ))}
        </Modal>
      )}
    </>
  );
}

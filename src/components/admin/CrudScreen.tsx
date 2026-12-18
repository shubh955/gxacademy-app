'use client';
// Generic list + add/edit modal + delete for simple tables (categories, speakers, menus, redirects,
// pop-ups, live courses, badges). Built from the shared DataTable and form helpers; the config is
// plain data so server pages can pass it straight in.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import DataTable, { type Col, type Filter } from './DataTable';
import { useForm, Field, OtherErrors, Modal, confirmBox, useAct, Pill, statusKind } from './form';
import RichText from './RichText';
import ImagePicker from './ImagePicker';

export type CrudField = {
  name: string; label: string; type?: 'text' | 'number' | 'textarea' | 'select' | 'checkbox' | 'date' | 'datetime-local' | 'url' | 'rich' | 'image';
  options?: { value: string | number; label: string }[]; help?: string; required?: boolean; wide?: boolean; step?: number;
};
export type CrudColumn = { key: string; label: string; kind?: 'pill' | 'yesno' | 'code' | 'num' | 'link' | 'html'; className?: string };

type Row = Record<string, any> & { id: number };
export default function CrudScreen({
  rows, columns, fields, endpoint, noun, canEdit, canCreate = canEdit, canDelete = canEdit, defaults = {}, filters = [], csvName, deleteMessage, images = [], empty,
}: {
  rows: Row[]; columns: CrudColumn[]; fields: CrudField[]; endpoint: string; noun: string; canEdit: boolean; canCreate?: boolean; canDelete?: boolean;
  defaults?: Record<string, unknown>; filters?: { key: string; label: string; options: { value: string; label: string }[] }[]; csvName?: string;
  deleteMessage?: string; images?: string[]; empty?: string;
}) {
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const { act, busy } = useAct();
  const cols: Col<Row>[] = columns.map(c => ({
    key: c.key, label: c.label, className: c.className || (c.kind === 'num' ? 'num' : undefined),
    value: c.kind === 'yesno' ? (r: Row) => (r[c.key] ? 'Yes' : 'No') : undefined,
    render: c.kind === 'pill' ? (r: Row) => <Pill kind={statusKind(String(r[c.key]))}>{String(r[c.key])}</Pill>
      : c.kind === 'yesno' ? (r: Row) => (r[c.key] ? <Pill kind="ok">Yes</Pill> : <Pill kind="grey">No</Pill>)
        : c.kind === 'code' ? (r: Row) => <code>{String(r[c.key] ?? '')}</code>
          : c.kind === 'link' ? (r: Row) => (r[c.key] ? <a href={String(r[c.key])} target="_blank" onClick={e => e.stopPropagation()}>{String(r[c.key])}</a> : null)
            : undefined,
  }));
  if (canEdit || canDelete) cols.push({ key: '_act', label: '', sortable: false, csv: false, render: r => (
    <div className="a-row" onClick={e => e.stopPropagation()}>
      {canEdit && <button type="button" className="a-btn-link" onClick={() => setEditing(r)}>Edit</button>}
      {canDelete && <button type="button" className="a-btn-link danger" disabled={busy} onClick={async () => {
        if (await confirmBox({ title: `Delete ${noun}?`, message: deleteMessage || `Delete “${r.title || r.name || r.label || r.fromPath || r.id}”? This cannot be undone.`, ok: 'Delete', danger: true }) !== false)
          act(`${endpoint}/${r.id}`, { method: 'DELETE' }, `${cap(noun)} deleted`);
      }}>Delete</button>}
    </div>
  ) });
  const fl: Filter<Row>[] = filters.map(x => ({ ...x }));
  return (
    <>
      <DataTable rows={rows} cols={cols} rowKey={r => r.id} filters={fl} csvName={csvName} empty={empty} onRowClick={canEdit ? r => setEditing(r) : undefined}
        actions={canCreate ? <button type="button" className="a-btn a-btn-gold" onClick={() => setEditing('new')}>Add {noun}</button> : null} />
      {editing && (
        <Modal open title={editing === 'new' ? `Add ${noun}` : `Edit ${noun}`} onClose={() => setEditing(null)} wide={fields.some(x => x.type === 'rich' || x.type === 'image')}>
          <CrudForm row={editing === 'new' ? null : editing} fields={fields} endpoint={endpoint} noun={noun} defaults={defaults} images={images} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function CrudForm({ row, fields, endpoint, noun, defaults, images, onDone }: { row: Row | null; fields: CrudField[]; endpoint: string; noun: string; defaults: Record<string, unknown>; images: string[]; onDone: () => void }) {
  const router = useRouter();
  const init: Record<string, any> = {};
  for (const x of fields) init[x.name] = row ? row[x.name] ?? '' : defaults[x.name] ?? (x.type === 'checkbox' ? false : x.type === 'select' ? x.options?.[0]?.value ?? '' : '');
  const f = useForm(init);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const data: Record<string, unknown> = {};
    for (const x of fields) {
      let val = f.v[x.name];
      if (x.type === 'number') val = val === '' ? undefined : Number(val);
      if (x.type === 'select' && typeof x.options?.[0]?.value === 'number') val = val === '' || val == null ? null : Number(val);
      if (x.type === 'select' && val === '' && x.options?.some(o => o.value === '')) val = null;
      data[x.name] = val;
    }
    const r = await f.submit(row ? `${endpoint}/${row.id}` : endpoint, row ? 'PATCH' : 'POST', data, row ? `${cap(noun)} saved` : `${cap(noun)} added`);
    if (r) { onDone(); router.refresh(); }
  }
  return (
    <form onSubmit={save}>
      <OtherErrors f={f} shown={fields.map(x => x.name)} />
      <div className="a-form-grid">
        {fields.map(x => x.type === 'rich'
          ? <div key={x.name} className="a-span2"><RichText id={'f-' + x.name} label={x.label} value={f.v[x.name] || ''} onChange={h => f.set(x.name, h)} error={f.errors[x.name]} /></div>
          : x.type === 'image'
            ? <div key={x.name} className="a-span2"><ImagePicker label={x.label} value={f.v[x.name] || ''} onChange={u => f.set(x.name, u)} images={images} error={f.errors[x.name]} /></div>
            : <Field key={x.name} f={f} name={x.name} label={x.label} type={x.type === 'url' ? 'text' : (x.type || 'text') as 'text'} options={x.options?.map(o => ({ value: o.value as string, label: o.label }))}
              help={x.help} required={x.required} step={x.step} className={x.wide || x.type === 'textarea' ? 'a-span2' : undefined} />)}
      </div>
      <div className="a-acts">
        <button type="button" className="a-btn a-btn-line" onClick={onDone}>Cancel</button>
        <button className="a-btn a-btn-gold" disabled={f.busy}>{f.busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

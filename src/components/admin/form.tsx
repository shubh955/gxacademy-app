'use client';
// The one form approach used by every admin screen:
//   const f = useForm({...initial});
//   <Field f={f} name="title" label="Title" />
//   await f.submit('/api/admin/...', 'PATCH')  -> shows field errors from the server (422 {details}) next to each field.
import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast, ClientError } from '@/lib/client';

type Vals = Record<string, any>;
export type Form<T extends Vals> = {
  v: T;
  set: (k: keyof T & string, val: unknown) => void;
  setAll: (v: T) => void;
  errors: Record<string, string>;
  setErrors: (e: Record<string, string>) => void;
  busy: boolean;
  submit: <R = any>(path: string, method?: string, data?: unknown, okMsg?: string) => Promise<R | null>;
};

export function useForm<T extends Vals>(initial: T): Form<T> {
  const [v, setV] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  return {
    v, errors, setErrors, busy,
    set: (k, val) => { setV(x => ({ ...x, [k]: val })); if (errors[k]) setErrors({ ...errors, [k]: '' }); },
    setAll: setV,
    async submit(path, method = 'POST', data, okMsg) {
      setBusy(true); setErrors({});
      try {
        const r = await api(path, { method, body: data ?? v });
        if (okMsg) toast(okMsg);
        return r;
      } catch (e) {
        if (e instanceof ClientError) { setErrors((e.details as Record<string, string>) || {}); toast('Not saved', e.message); }
        else toast('Not saved', 'Please try again.');
        return null;
      } finally { setBusy(false); }
    },
  };
}

type Opt = { value: string | number; label: string };
export function Field<T extends Vals>({
  f, name, label, type = 'text', options, help, required, rows = 4, placeholder, disabled, className, min, max, step,
}: {
  f: Form<T>; name: keyof T & string; label: string; type?: 'text' | 'email' | 'password' | 'number' | 'date' | 'datetime-local' | 'textarea' | 'select' | 'checkbox' | 'url';
  options?: Opt[]; help?: ReactNode; required?: boolean; rows?: number; placeholder?: string; disabled?: boolean; className?: string;
  min?: number; max?: number; step?: number | string;
}) {
  const id = 'f-' + name;
  const err = f.errors[name];
  const val = f.v[name];
  const common = { id, name, disabled, 'aria-invalid': err ? true : undefined, 'aria-describedby': err ? id + '-err' : undefined };
  let input: ReactNode;
  if (type === 'textarea') input = <textarea {...common} className="a-input" rows={rows} placeholder={placeholder} value={val ?? ''} onChange={e => f.set(name, e.target.value)} />;
  else if (type === 'select') input = (
    <select {...common} className="a-input" value={val ?? ''} onChange={e => f.set(name, e.target.value)}>
      {(options || []).map(o => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
    </select>
  );
  else if (type === 'checkbox') input = (
    <label className="a-check"><input {...common} type="checkbox" checked={!!val} onChange={e => f.set(name, e.target.checked)} /> {label}</label>
  );
  else input = (
    <input {...common} className="a-input" type={type} placeholder={placeholder} min={min} max={max} step={step}
      value={val ?? ''} onChange={e => f.set(name, type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
  );
  return (
    <div className={'a-field' + (err ? ' has-err' : '') + (className ? ' ' + className : '')}>
      {type !== 'checkbox' && <label htmlFor={id}>{label}{required && <span className="a-req"> *</span>}</label>}
      {input}
      {help && <div className="a-help">{help}</div>}
      {err && <div className="a-err" id={id + '-err'}>{err}</div>}
    </div>
  );
}

/** Shows errors for keys that have no Field on screen (e.g. "items.0.title"). */
export function OtherErrors({ f, shown }: { f: Form<any>; shown: string[] }) {
  const rest = Object.entries(f.errors).filter(([k, m]) => m && !shown.includes(k));
  if (!rest.length) return null;
  return <div className="a-alert a-alert-bad">{rest.map(([k, m]) => <div key={k}><b>{k}</b>: {m}</div>)}</div>;
}

/** Run one API action from a button: toast, refresh the page data, and report errors. */
export function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function act<R = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}, okMsg?: string, after?: (r: R) => void): Promise<R | null> {
    setBusy(true);
    try {
      const r = await api<R>(path, { method: opts.method || 'POST', body: opts.body, form: opts.form });
      if (okMsg) toast(okMsg);
      if (after) after(r);
      router.refresh();
      return r;
    } catch (e) {
      toast('Not done', e instanceof Error ? e.message : 'Please try again.');
      return null;
    } finally { setBusy(false); }
  }
  return { act, busy };
}

// ------------------------------------------------------------ modal and confirm

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="a-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'a-modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="a-modal-head"><h3>{title}</h3><button type="button" className="a-x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="a-modal-body">{children}</div>
      </div>
    </div>
  );
}

type ConfirmReq = { title: string; message: ReactNode; ok: string; danger: boolean; input?: { label: string; required?: boolean }; resolve: (v: false | string) => void };

/** Ask before doing something. Resolves false when cancelled, or the typed text ('' when there is no input). */
export function confirmBox(o: { title: string; message: ReactNode; ok?: string; danger?: boolean; input?: { label: string; required?: boolean } }): Promise<false | string> {
  return new Promise(resolve => {
    window.dispatchEvent(new CustomEvent('gx-admin-confirm', { detail: { ok: 'Confirm', danger: false, ...o, resolve } }));
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<ConfirmReq | null>(null);
  const [text, setText] = useState('');
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const h = (e: Event) => { setText(''); setReq((e as CustomEvent).detail); };
    window.addEventListener('gx-admin-confirm', h);
    return () => window.removeEventListener('gx-admin-confirm', h);
  }, []);
  useEffect(() => { if (req && !req.input) okRef.current?.focus(); }, [req]);
  if (!req) return null;
  const done = (v: false | string) => { req.resolve(v); setReq(null); };
  const blocked = !!req.input?.required && !text.trim();
  return (
    <Modal open title={req.title} onClose={() => done(false)}>
      <div className="a-confirm-msg">{req.message}</div>
      {req.input && (
        <div className="a-field"><label htmlFor="confirm-input">{req.input.label}</label>
          <textarea id="confirm-input" className="a-input" rows={3} value={text} autoFocus onChange={e => setText(e.target.value)} />
        </div>
      )}
      <div className="a-acts">
        <button type="button" className="a-btn a-btn-line" onClick={() => done(false)}>Cancel</button>
        <button type="button" ref={okRef} disabled={blocked} className={'a-btn ' + (req.danger ? 'a-btn-danger' : 'a-btn-navy')} onClick={() => done(text.trim())}>{req.ok}</button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------ small bits

export { Pill, statusKind } from './pill';

/** Search users by name or email (scoped on the server) and pick one. */
export function UserPicker({ onPick, placeholder = 'Type a name or email…', exclude = [] }: { onPick: (u: { id: number; name: string; email: string }) => void; placeholder?: string; exclude?: number[] }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ id: number; name: string; email: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    const t = setTimeout(() => {
      api<{ users: { id: number; name: string; email: string }[] }>('/api/admin/users?q=' + encodeURIComponent(q.trim()))
        .then(r => setHits(r.users.filter(u => !exclude.includes(u.id)))).catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <div className="a-picker">
      <input className="a-input" placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} aria-label="Find a user" />
      {hits.length > 0 && (
        <ul className="a-picker-list">
          {hits.map(u => <li key={u.id}><button type="button" onClick={() => { onPick(u); setQ(''); setHits([]); }}><b>{u.name}</b> <span className="muted">{u.email}</span></button></li>)}
        </ul>
      )}
    </div>
  );
}

'use client';
// Browser helpers: call our API and show toasts/modals.

export class ClientError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string>) { super(message); }
}
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const r = await fetch(path, {
    method: opts.method || (opts.body || opts.form ? 'POST' : 'GET'),
    headers: opts.form ? undefined : { 'Content-Type': 'application/json' },
    body: opts.form ? opts.form : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ClientError(r.status, data.error || 'Something went wrong.', data.details);
  return data as T;
}
export function toast(title: string, message = '') {
  window.dispatchEvent(new CustomEvent('gx-toast', { detail: { title, message } }));
}
export function openModal(title: string, body: React.ReactNode) {
  window.dispatchEvent(new CustomEvent('gx-modal', { detail: { title, body } }));
}
export function awardToast(r: { award?: { title: string; structured: number; unstructured: number } | null }) {
  const aw = r?.award;
  if (!aw) return;
  const n = aw.structured || aw.unstructured;
  const kind = aw.structured ? 'structured' : 'unstructured';
  toast('🎉 Completed: ' + aw.title, n ? `You earned ${n} ${kind} CPD point${n === 1 ? '' : 's'}. It is now on your CE Dashboard.` : 'Saved to your CE Dashboard (this content type has no CPD points).');
}

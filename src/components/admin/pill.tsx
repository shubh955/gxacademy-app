// Status pill. No 'use client' so server pages and client components can both use it.
import type { ReactNode } from 'react';

export type PillKind = 'ok' | 'bad' | 'warn' | 'grey' | 'blue' | 'gold';
export function Pill({ kind = 'grey', children }: { kind?: PillKind; children: ReactNode }) {
  return <span className={'a-pill a-pill-' + kind}>{children}</span>;
}
const KINDS: Record<string, PillKind> = {
  active: 'ok', published: 'ok', approved: 'ok', ok: 'ok', sent: 'ok', pending: 'warn', draft: 'grey', running: 'blue', queued: 'blue',
  blocked: 'bad', rejected: 'bad', failed: 'bad', deleted: 'bad', revoked: 'bad', expired: 'bad',
};
export const statusKind = (s: string): PillKind => KINDS[s] || 'grey';

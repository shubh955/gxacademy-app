'use client';
// Presenter helper: switch user and reset demo data. Shown only when DEMO_MODE=true. Not part of the real site.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast } from '@/lib/client';

export type DemoUser = { id: number; name: string; role: string; initials: string; email: string };
export default function DemoFab({ users, meId }: { users: DemoUser[]; meId: number | null }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function sw(u: DemoUser) {
    await api('/api/demo/switch', { body: { userId: u.id } });
    setOpen(false); toast('Logged in as ' + u.name, u.role);
    router.refresh();
  }
  async function reset() {
    if (!confirm('Reset all demo progress, points, uploads and admin changes to the starting sample data? Everyone will be logged out.')) return;
    setBusy(true);
    try { await api('/api/demo/reset', { method: 'POST' }); toast('Demo data reset', 'Please log in again.'); window.location.href = '/login'; }
    catch (e) { toast('Reset failed', (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className={'demo-fab' + (open ? ' open' : '')}>
      <button onClick={() => setOpen(!open)}>DEMO ▴</button>
      <div className="demo-panel">
        <b style={{ color: '#001939' }}>Demo controls</b>
        <p className="muted" style={{ margin: '4px 0 10px' }}>For presenting only. Not part of the website.</p>
        <div className="small" style={{ fontWeight: 800, marginBottom: 6 }}>Log in as:</div>
        {users.map(u => (
          <button key={u.id} className="u" onClick={() => sw(u)}>
            <span className="avatar md" style={{ width: 30, height: 30, fontSize: 11 }}>{u.initials}</span>
            <span><b>{u.name}</b>{meId === u.id ? ' ✓' : ''}<br /><span className="muted">{u.role}</span></span>
          </button>
        ))}
        <div className="row mt1"><button className="btn btn-line btn-sm" disabled={busy} onClick={reset}>{busy ? 'Resetting…' : 'Reset demo data'}</button></div>
        <p className="muted small" style={{ margin: '10px 0 0' }}>Password for every demo user: <b>demo123</b></p>
      </div>
    </div>
  );
}

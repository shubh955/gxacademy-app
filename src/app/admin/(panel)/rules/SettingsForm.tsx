'use client';
import { useState } from 'react';
import { useAct } from '@/components/admin/form';

type S = { key: string; label: string; help: string; options: string[] | null; value: string; def: string };
export default function SettingsForm({ settings, canEdit }: { settings: S[]; canEdit: boolean }) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(settings.map(s => [s.key, s.value])));
  const { act, busy } = useAct();
  return (
    <>
      {!canEdit && <div className="a-alert a-alert-info">Only the Vet Admin role can change settings.</div>}
      <table className="a-simple">
        <thead><tr><th style={{ width: '45%' }}>Setting</th><th>Value</th><th /></tr></thead>
        <tbody>{settings.map(s => {
          const changed = vals[s.key] !== s.value;
          return (
            <tr key={s.key}>
              <td><b>{s.label}</b><div className="a-muted a-small">{s.help}</div><div className="a-small"><code>{s.key}</code> · default “{s.def}”</div></td>
              <td>{s.options
                ? <select className="a-input" disabled={!canEdit} value={vals[s.key]} aria-label={s.label} onChange={e => setVals({ ...vals, [s.key]: e.target.value })}>{s.options.map(o => <option key={o} value={o}>{o}</option>)}</select>
                : <input className="a-input" disabled={!canEdit} value={vals[s.key]} aria-label={s.label} onChange={e => setVals({ ...vals, [s.key]: e.target.value })} />}</td>
              <td>{canEdit && <button className="a-btn a-btn-gold a-btn-sm" disabled={busy || !changed} onClick={() => act('/api/admin/settings', { method: 'PUT', body: { key: s.key, value: vals[s.key] } }, 'Setting saved')}>Save</button>}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}

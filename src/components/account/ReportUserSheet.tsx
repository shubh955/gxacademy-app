'use client';
// GX CE Report › By user: table with column show/hide. The choice is kept in this browser and used for the CSV too.
import { useEffect, useState } from 'react';

export type ReportUserRow = { id: number; name: string; email: string; practice: string; jobTitle: string; structured: number; unstructured: number; live: number; external: number; total: number; completed: number; lastLogin: string };
const KEY = 'gx-report-hidden';
const fmt = (n: number) => { const r = Math.round((n || 0) * 100) / 100; return r % 1 === 0 ? r.toFixed(0) : String(r); };
const short = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s);

export default function ReportUserSheet({ rows, cols, csvUrl }: { rows: ReportUserRow[]; cols: [string, string][]; csvUrl: string }) {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => { try { setHidden(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { /* ignore */ } }, []);
  const toggle = (k: string) => setHidden(h => {
    const n = h.includes(k) ? h.filter(x => x !== k) : [...h, k];
    localStorage.setItem(KEY, JSON.stringify(n));
    return n;
  });
  const shown = cols.filter(c => !hidden.includes(c[0]));
  const text = (k: string) => ['practice', 'jobTitle', 'lastLogin'].includes(k);
  return (<>
    <div className="col-toggles">
      <b>Columns:</b>
      {cols.map(c => <label key={c[0]}><input type="checkbox" checked={!hidden.includes(c[0])} onChange={() => toggle(c[0])} /> {c[1]}</label>)}
      <a className="btn btn-line btn-sm" style={{ marginLeft: 'auto' }} href={csvUrl + (hidden.length ? '&hide=' + encodeURIComponent(hidden.join(',')) : '')}>⬇ Download these columns (CSV)</a>
    </div>
    <div className="tbl-wrap"><table className="tbl nowrap"><thead><tr><th>Name</th><th>Email</th>{shown.map(c => <th key={c[0]} className={text(c[0]) ? '' : 'num'}>{c[1]}</th>)}</tr></thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.id}><td><b style={{ color: '#001939' }}>{r.name}</b></td><td>{r.email}</td>
            {shown.map(c => {
              const v = (r as Record<string, unknown>)[c[0]];
              if (c[0] === 'lastLogin') return <td key={c[0]}>{v === 'Never' ? <span className="badge b-warn">Never</span> : short(String(v))}</td>;
              if (text(c[0])) return <td key={c[0]}>{String(v || '—')}</td>;
              return <td key={c[0]} className="num">{fmt(Number(v))}</td>;
            })}
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={2 + shown.length} className="muted center">No learners match these filters.</td></tr>}
      </tbody>
    </table></div>
  </>);
}

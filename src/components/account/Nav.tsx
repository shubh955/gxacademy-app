'use client';
// Small navigation controls used by the account pages: CE year select and the table pager.
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

function useSetQ() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  return (set: Record<string, string | null>) => {
    const q = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(set)) { if (v == null || v === '') q.delete(k); else q.set(k, v); }
    const s = q.toString();
    router.push(path + (s ? '?' + s : ''));
  };
}

export function YearSelect({ years, year }: { years: string[]; year: string }) {
  const setQ = useSetQ();
  return (
    <div className="year-sel">
      <label className="small muted" htmlFor="ysel">CE year</label>
      <select id="ysel" value={year} onChange={e => setQ({ year: e.target.value, pg: null })}>
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );
}

export function Pager({ total, page, per = 10 }: { total: number; page: number; per?: number }) {
  const setQ = useSetQ();
  if (total <= per) return null;
  const n = Math.ceil(total / per);
  return (
    <div className="pager">
      {Array.from({ length: n }, (_, i) => (
        <button key={i} className={i + 1 === page ? 'on' : ''} onClick={() => setQ({ pg: i === 0 ? null : String(i + 1) })}>{i + 1}</button>
      ))}
    </div>
  );
}

export function PrintButton() {
  return <button className="btn btn-gold" onClick={() => window.print()}>⬇ Download PDF</button>;
}

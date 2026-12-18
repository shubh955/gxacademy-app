'use client';
// The one table used by every admin screen: search, sort, filters, paging and CSV export.
// Data sets in this product are small, so everything runs in the browser on the rows given.
import { useMemo, useState, type ReactNode } from 'react';
import { csv } from '@/lib/util';

export type Col<T> = {
  key: string;
  label: string;
  /** Plain value used for sort, search and CSV. Defaults to row[key]. */
  value?: (r: T) => string | number | null | undefined;
  render?: (r: T) => ReactNode;
  sortable?: boolean;
  csv?: boolean;
  className?: string;
};
export type Filter<T> = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  /** Defaults to String(row[key]) === value. */
  test?: (r: T, v: string) => boolean;
  initial?: string;
};

export default function DataTable<T>({
  rows, cols, rowKey, filters = [], pageSize = 20, csvName, actions, empty = 'Nothing to show.', initialSort, onRowClick, searchPlaceholder = 'Search…', rowClass,
}: {
  rows: T[]; cols: Col<T>[]; rowKey: (r: T) => string | number; filters?: Filter<T>[]; pageSize?: number; csvName?: string;
  actions?: ReactNode; empty?: string; initialSort?: { key: string; dir: 'asc' | 'desc' }; onRowClick?: (r: T) => void;
  searchPlaceholder?: string; rowClass?: (r: T) => string;
}) {
  const [q, setQ] = useState('');
  const [fv, setFv] = useState<Record<string, string>>(() => Object.fromEntries(filters.map(f => [f.key, f.initial ?? ''])));
  const [sort, setSort] = useState(initialSort || { key: '', dir: 'asc' as 'asc' | 'desc' });
  const [page, setPage] = useState(0);

  const val = (c: Col<T>, r: T) => (c.value ? c.value(r) : (r as Record<string, unknown>)[c.key] as string | number | null | undefined);

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let out = rows.filter(r => {
      for (const f of filters) {
        const v = fv[f.key];
        if (!v) continue;
        if (f.test ? !f.test(r, v) : String((r as Record<string, unknown>)[f.key] ?? '') !== v) return false;
      }
      if (!words.length) return true;
      const hay = cols.map(c => String(val(c, r) ?? '')).join(' ').toLowerCase();
      return words.every(w => hay.includes(w));
    });
    const sc = cols.find(c => c.key === sort.key);
    if (sc) {
      out = [...out].sort((a, b) => {
        const x = val(sc, a), y = val(sc, b);
        const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'en', { numeric: true });
        return sort.dir === 'asc' ? n : -n;
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, fv, sort, cols, filters]);

  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const pg = Math.min(page, pages - 1);
  const slice = shown.slice(pg * pageSize, pg * pageSize + pageSize);

  function exportCsv() {
    const cs = cols.filter(c => c.csv !== false);
    const data = csv([cs.map(c => c.label), ...shown.map(r => cs.map(c => val(c, r) ?? ''))]);
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = (csvName || 'export') + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const clickSort = (c: Col<T>) => {
    if (c.sortable === false) return;
    setSort(s => ({ key: c.key, dir: s.key === c.key && s.dir === 'asc' ? 'desc' : 'asc' }));
  };

  return (
    <div className="a-table-wrap">
      <div className="a-toolbar">
        <input className="a-input a-search" type="search" placeholder={searchPlaceholder} value={q} onChange={e => { setQ(e.target.value); setPage(0); }} aria-label="Search this table" />
        {filters.map(f => (
          <select key={f.key} className="a-input a-filter" value={fv[f.key]} aria-label={f.label} onChange={e => { setFv({ ...fv, [f.key]: e.target.value }); setPage(0); }}>
            <option value="">{f.label}: all</option>
            {f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        <span className="a-grow" />
        <span className="a-count">{shown.length} {shown.length === 1 ? 'row' : 'rows'}</span>
        {csvName && <button type="button" className="a-btn a-btn-line" onClick={exportCsv}>Export CSV</button>}
        {actions}
      </div>
      <div className="a-table-scroll">
        <table className="a-table">
          <thead>
            <tr>{cols.map(c => (
              <th key={c.key} className={(c.sortable === false ? '' : 'sortable ') + (c.className || '')} onClick={() => clickSort(c)} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.label}{sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {slice.length === 0 && <tr><td colSpan={cols.length} className="a-empty">{empty}</td></tr>}
            {slice.map(r => (
              <tr key={rowKey(r)} className={(onRowClick ? 'clickable ' : '') + (rowClass ? rowClass(r) : '')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {cols.map(c => <td key={c.key} className={c.className}>{c.render ? c.render(r) : String(val(c, r) ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="a-pager">
          <button type="button" className="a-btn a-btn-line a-btn-sm" disabled={pg === 0} onClick={() => setPage(pg - 1)}>Previous</button>
          <span>Page {pg + 1} of {pages}</span>
          <button type="button" className="a-btn a-btn-line a-btn-sm" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

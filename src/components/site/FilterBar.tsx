'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// Filters stay in the page address, so results can be shared (8.14).
export default function FilterBar({ placeholder, selects }: { placeholder: string; selects: { key: string; label: string; values: string[] }[] }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  const set = (k: string, v: string) => { const q = new URLSearchParams(sp.toString()); if (v) q.set(k, v); else q.delete(k); router.push(path + (q.toString() ? '?' + q : '')); };
  const active = [...sp.keys()].some(k => k !== 'tab' && sp.get(k));
  return (
    <div className="filters">
      <input type="search" placeholder={placeholder} defaultValue={sp.get('s') || ''} key={sp.get('s') || ''}
        onKeyDown={e => { if (e.key === 'Enter') set('s', (e.target as HTMLInputElement).value); }}
        onBlur={e => { if (e.target.value !== (sp.get('s') || '')) set('s', e.target.value); }} />
      {selects.map(s => (
        <select key={s.key} value={sp.get(s.key) || ''} onChange={e => set(s.key, e.target.value)} aria-label={s.label}>
          <option value="">{s.label}</option>{s.values.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
      ))}
      {active && <Link className="btn btn-ghost btn-sm" href={path + (sp.get('tab') ? '?tab=' + sp.get('tab') : '')}>Clear filters</Link>}
    </div>
  );
}

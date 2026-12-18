'use client';
import { useRouter, useSearchParams } from 'next/navigation';

export default function SearchForm() {
  const sp = useSearchParams(); const router = useRouter();
  const go = (k: string, v: string) => { const q = new URLSearchParams(sp.toString()); if (v) q.set(k, v); else q.delete(k); router.push('/advanced-search?' + q); };
  return (
    <form className="filters" onSubmit={e => { e.preventDefault(); go('q', String(new FormData(e.currentTarget).get('q') || '')); }}>
      <input type="search" name="q" defaultValue={sp.get('q') || ''} key={sp.get('q') || ''} placeholder="Try “sepsis”, “cardiology” or a speaker name" autoFocus />
      <select value={sp.get('idealFor') || ''} onChange={e => go('idealFor', e.target.value)} aria-label="Ideal for">
        <option value="">Ideal for: all</option>{['Veterinarians', 'Vet Nurses/Technicians', 'Both'].map(v => <option key={v}>{v}</option>)}
      </select>
      <button className="btn btn-navy">Search</button>
    </form>
  );
}

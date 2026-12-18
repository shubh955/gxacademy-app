'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconSearch } from './icons';
import { api, openModal, toast } from '@/lib/client';

export type MenuNode = { label: string; url: string; children: { label: string; url: string }[] };
export type HeaderUser = { firstName: string; displayName: string; roleName: string; initials: string } | null;
export type UserLink = { label: string; url?: string; action?: 'ltv' | 'logout' };

export function LtvNotice({ what }: { what: string }) {
  return (<>
    <p>{what} is handled by <b>Let&apos;s Talk Vet</b> (the CRM). On the live site this button opens the Let&apos;s Talk Vet portal with a short-lived login code, so the user does not log in twice.</p>
    <div className="alert alert-warn">This connection is <b>on hold</b>, as agreed. The request is built and logged (Admin › Connections); it will call the Let&apos;s Talk Vet API once their key and test account are ready.</div>
  </>);
}

export default function Header({ menu, user, userLinks }: { menu: MenuNode[]; user: HeaderUser; userLinks: UserLink[] }) {
  const path = usePathname();
  const router = useRouter();
  const over = path === '/';
  const [umOpen, setUm] = useState(false);
  const [mobOpen, setMob] = useState(false);
  const [sOpen, setS] = useState(false);
  const umRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setUm(false); setMob(false); setS(false); }, [path]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (umRef.current && !umRef.current.contains(e.target as Node)) setUm(false); };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, []);

  async function act(a: UserLink['action']) {
    setUm(false);
    if (a === 'logout') {
      await api('/api/auth/logout', { method: 'POST' });
      toast('Logged out', 'See you next time.');
      router.push('/'); router.refresh();
    } else if (a === 'ltv') {
      const r: { onHold: boolean; url?: string } = await api('/api/ltv/my-account', { method: 'POST' }).catch(() => ({ onHold: true }));
      if (r.url && !r.onHold) window.location.href = r.url;
      else openModal("Let's Talk Vet", <LtvNotice what="Your profile, card details and subscription" />);
    }
  }
  const isActive = (m: MenuNode) => {
    const base = (u: string) => u.split('?')[0];
    return (m.url && m.url !== '' && path.startsWith(base(m.url))) || m.children.some(c => path.startsWith(base(c.url)));
  };
  const links = (cls?: string) => userLinks.map(l => l.action
    ? <a key={l.label} href="#" className={cls} onClick={e => { e.preventDefault(); act(l.action); }}>{l.label}</a>
    : <Link key={l.label} href={l.url!} className={cls}>{l.label}</Link>);

  return (
    <header className={'site-header' + (over ? ' over' : '')}>
      <div className="inner">
        <Link className="logo" href="/" aria-label="Greencross Pet Wellness Company - home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/img/logo-white.webp" alt="Greencross Pet Wellness Company" />
        </Link>
        <ul className="nav">
          {menu.map(m => (
            <li key={m.label} className={isActive(m) ? 'active' : ''}>
              {m.url ? <Link href={m.url}>{m.label}{m.children.length > 0 && <i className="caret" />}</Link>
                : <a href="#" onClick={e => e.preventDefault()}>{m.label}{m.children.length > 0 && <i className="caret" />}</a>}
              {m.children.length > 0 && <ul className="sub">{m.children.map(s => <li key={s.label}><Link href={s.url}>{s.label}</Link></li>)}</ul>}
            </li>
          ))}
        </ul>
        <button className="search-btn" onClick={() => setS(true)} aria-label="Search"><IconSearch /></button>
        {user ? (
          <div className={'user-menu' + (umOpen ? ' open' : '')} ref={umRef}>
            <button className="user-btn" onClick={() => setUm(!umOpen)} aria-haspopup="true" aria-expanded={umOpen}>
              <span className="avatar">{user.initials}</span>{user.firstName} <i className="caret" style={{ marginLeft: 6 }} />
            </button>
            <div className="user-dd"><div className="who"><b>{user.displayName}</b>{user.roleName}</div>{links()}</div>
          </div>
        ) : (
          <div className="auth-links"><Link href="/login">Login</Link><Link className="btn btn-gold btn-sm" href="/webinar-membership">Sign Up</Link></div>
        )}
        <button className="burger" onClick={() => setMob(!mobOpen)} aria-label="Menu"><span /><span /><span /></button>
      </div>
      <nav className={'mobile-nav' + (mobOpen ? ' open' : '')}>
        {menu.map(m => (
          <div key={m.label}>
            <Link href={m.url || m.children[0]?.url || '/'}><b>{m.label}</b></Link>
            {m.children.length > 0 && <div className="sub-m">{m.children.map(s => <Link key={s.label} href={s.url}>{s.label}</Link>)}</div>}
          </div>
        ))}
        <Link href="/advanced-search">Search</Link>
        {user ? links() : <><Link href="/login">Login</Link><Link href="/webinar-membership">Sign Up</Link></>}
      </nav>
      {sOpen && <SearchOverlay onClose={() => setS(false)} />}
    </header>
  );
}

type Hit = { title: string; url: string; image: string; typeLabel: string };
function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const router = useRouter();
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => {
    if (!q.trim()) { setHits([]); return; }
    const t = setTimeout(() => { api<{ results: Hit[] }>('/api/search?limit=6&q=' + encodeURIComponent(q)).then(r => setHits(r.results)).catch(() => setHits([])); }, 180);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="search-ov open">
      <button className="close" onClick={onClose} aria-label="Close">×</button>
      <div className="box">
        <form onSubmit={e => { e.preventDefault(); onClose(); router.push('/advanced-search?q=' + encodeURIComponent(q)); }}>
          <input ref={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="Search lectures, journals, webinars, speakers…" autoComplete="off" />
        </form>
        <div className="live-res">
          {q.trim() && (hits.length ? <>
            {hits.map(h => (
              <Link key={h.url} href={h.url} onClick={onClose}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={h.image} alt="" /><div><div className="t">{h.title}</div><div className="k">{h.typeLabel}</div></div>
              </Link>
            ))}
            <Link href={'/advanced-search?q=' + encodeURIComponent(q)} onClick={onClose}><div className="t" style={{ color: '#0067C5' }}>See all results ›</div></Link>
          </> : <a><div className="k">No results. Try another word.</div></a>)}
        </div>
      </div>
    </div>
  );
}

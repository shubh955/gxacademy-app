'use client';
// Admin frame: navy sidebar, top bar with search, the user's name and role, View site and Log out.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/client';
import type { NavGroup } from '@/lib/admin/nav';
import { ConfirmHost } from './form';

export default function Shell({ nav, user, children }: { nav: NavGroup[]; user: { name: string; role: string; initials: string }; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const all = nav.flatMap(g => g.items.map(i => i.href));
  // The longest matching link is the active one (so /admin/connections/email-log does not also light up Connections).
  const active = all.filter(h => h === '/admin' ? path === '/admin' : path === h || path.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0];
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => null);
    window.location.href = '/login';
  }
  return (
    <div className={'adm' + (open ? ' nav-open' : '')}>
      <aside className="a-side" aria-label="Admin menu">
        <Link href="/admin" className="a-logo"><img src="/assets/img/logo-white.webp" alt="GreenCross CPD Library" /><span>Admin</span></Link>
        <nav>
          {nav.map(g => (
            <div key={g.title} className="a-navgroup">
              <div className="a-navtitle">{g.title}</div>
              {g.items.map(i => (
                <Link key={i.href} href={i.href} className={'a-navlink' + (active === i.href ? ' active' : '')} onClick={() => setOpen(false)}>{i.label}</Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="a-main">
        <header className="a-top">
          <button type="button" className="a-burger" aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
          <form className="a-topsearch" role="search" onSubmit={e => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); router.push('/admin/search?q=' + encodeURIComponent(String(q || ''))); }}>
            <input name="q" type="search" className="a-input" placeholder="Search users and courses…" aria-label="Search users and courses" />
          </form>
          <span className="a-grow" />
          <div className="a-me"><span className="a-avatar">{user.initials}</span><span><b>{user.name}</b><small>{user.role}</small></span></div>
          <a href="/" className="a-btn a-btn-line a-btn-sm">View site</a>
          <button type="button" className="a-btn a-btn-navy a-btn-sm" onClick={logout}>Log out</button>
        </header>
        <main className="a-content">{children}</main>
      </div>
      <ConfirmHost />
    </div>
  );
}

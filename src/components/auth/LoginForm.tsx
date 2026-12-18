'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, toast } from '@/lib/client';

type DemoUser = { email: string; name: string; label: string; initials: string };
export default function LoginForm({ redirectTo, demoUsers }: { redirectTo: string; demoUsers: DemoUser[] }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function go(e?: React.FormEvent, em = email, p = pw) {
    e?.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api<{ redirect: string }>('/api/auth/login', { body: { email: em, password: p, redirectTo } });
      toast('Welcome back');
      window.location.href = r.redirect; // full load so every part of the page sees the new session
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (<>
    {err && <div className="alert alert-bad mb2">{err}</div>}
    <form className="form" onSubmit={go}>
      <div className="field"><label htmlFor="le">Email address</label><input id="le" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div className="field"><label htmlFor="lp">Password</label><input id="lp" type="password" required autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></div>
      <div className="row spread"><label className="small row" style={{ gap: 6 }}><input type="checkbox" defaultChecked /> Remember me</label><Link className="small" href="/forget-password">Forgot password?</Link></div>
      <button className="btn btn-gold" disabled={busy}>{busy ? 'Logging in…' : 'Log In'}</button>
    </form>
    <div className="alt">New to GX Academy? <Link href="/webinar-membership">Sign up</Link></div>
    {demoUsers.length > 0 && (
      <div className="demo-users">
        <div className="small muted" style={{ marginBottom: 8 }}><b>Demo accounts</b> (password: demo123). Click one to log in:</div>
        {demoUsers.map(u => (
          <button type="button" key={u.email} onClick={() => { setEmail(u.email); setPw('demo123'); go(undefined, u.email, 'demo123'); }}>
            <span className="avatar md">{u.initials}</span><span><b>{u.name}</b><br /><span className="r">{u.label}</span></span>
          </button>
        ))}
      </div>
    )}
  </>);
}

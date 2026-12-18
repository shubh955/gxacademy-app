'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';

export function ForgotForm() {
  const [email, setEmail] = useState('');
  const [res, setRes] = useState<{ message: string; demoLink?: string } | null>(null);
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    try { setRes(await api('/api/auth/forgot', { body: { email } })); } catch (x) { setErr((x as Error).message); }
  }
  if (res) return (<>
    <h1>Check your email</h1><div className="alert alert-ok">{res.message}</div>
    {res.demoLink && <div className="alert alert-info mt1"><b>Demo:</b> there is no real mailbox, so here is the link that was emailed (also in Admin › Email log, with the token hidden). <Link href={res.demoLink}>Open reset link</Link></div>}
    <div className="alt"><Link href="/login">Back to login</Link></div>
  </>);
  return (<>
    <h1>Forgot password?</h1><p className="muted mt0">Enter your email and we will send you a link to set a new password.</p>
    {err && <div className="alert alert-bad mb2">{err}</div>}
    <form className="form" onSubmit={submit}><div className="field"><label>Email address</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div><button className="btn btn-gold">Send reset link</button></form>
    <div className="alt"><Link href="/login">Back to login</Link></div>
  </>);
}

export function NewPasswordForm({ token, kind }: { token: string; kind: 'reset' | 'invite' }) {
  const [p1, setP1] = useState(''); const [p2, setP2] = useState('');
  const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (p1.length < 8) return setErr('Use at least 8 characters.');
    if (p1 !== p2) return setErr('The two passwords do not match.');
    try { await api('/api/auth/reset', { body: { token, kind, password: p1 } }); setDone(true); } catch (x) { setErr((x as Error).message); }
  }
  if (done) return (<><h1>Password saved</h1><div className="alert alert-ok">Your password has been set. You can now log in with it.</div><Link className="btn btn-gold mt1" href="/login">Log in</Link></>);
  return (<>
    <h1>{kind === 'invite' ? 'Set your password' : 'Set a new password'}</h1>
    {err && <div className="alert alert-bad mb2">{err}</div>}
    <form className="form" onSubmit={submit}>
      <div className="field"><label>New password</label><input type="password" required value={p1} onChange={e => setP1(e.target.value)} /><div className="hint">At least 8 characters, with a letter and a number.</div></div>
      <div className="field"><label>Confirm new password</label><input type="password" required value={p2} onChange={e => setP2(e.target.value)} /></div>
      <button className="btn btn-gold">Save password</button>
    </form>
  </>);
}

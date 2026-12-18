// One-time login link created by Let's Talk Vet (vacademy/v1/generate-login-token).
// Valid 10 minutes, used once, stored only as a hash.
import { NextResponse } from 'next/server';
import { consumeToken, startSession } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const t = await consumeToken(url.searchParams.get('token') || '', 'login');
  const to = url.searchParams.get('redirect_to') || '/';
  if (!t) return NextResponse.redirect(new URL('/login?expired=1', req.url));
  const u = await db.user.findUnique({ where: { id: t.userId } });
  if (!u || u.status !== 'active' || u.deletedAt) return NextResponse.redirect(new URL('/login', req.url));
  await startSession(u.id);
  return NextResponse.redirect(new URL(to.startsWith('/') && !to.startsWith('//') ? to : '/', req.url));
}

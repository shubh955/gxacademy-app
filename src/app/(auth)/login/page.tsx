import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ROLE_NAMES, initials } from '@/lib/util';
import LoginForm from '@/components/auth/LoginForm';

export const metadata = { title: 'Login' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ redirect_to?: string }> }) {
  const { redirect_to } = await searchParams;
  const to = redirect_to && redirect_to.startsWith('/') && !redirect_to.startsWith('//') ? redirect_to : '/';
  if (await getCurrentUser()) redirect(to);
  const demo = process.env.DEMO_MODE === 'true'
    ? await db.user.findMany({ where: { status: 'active', deletedAt: null }, orderBy: { id: 'asc' }, include: { memberships: true } })
    : [];
  return (
    <div className="auth"><div className="auth-card">
      <h1>Welcome back</h1><p className="muted mt0">Log in to continue your CPD.</p>
      <LoginForm redirectTo={to} demoUsers={demo.map(u => ({
        email: u.email, name: u.displayName, initials: initials(u.displayName),
        label: `${ROLE_NAMES[u.role]}${u.memberships.some(m => m.isLeader) ? ' · Practice leader' : ''} · ${u.jobTitle}`,
      }))} />
    </div></div>
  );
}

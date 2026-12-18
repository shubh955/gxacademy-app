import Link from 'next/link';
import { consumeToken } from '@/lib/auth';
import { NewPasswordForm } from '@/components/auth/PasswordForms';

export const metadata = { title: 'Set your password' };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  // Check the link without using it up; it is used when the new password is saved.
  const valid = token ? await consumeToken(token, 'invite', false) : null;
  return (
    <div className="auth"><div className="auth-card">
      {valid ? <NewPasswordForm token={token} kind="invite" /> : (<>
        <h1>Link expired</h1><div className="alert alert-bad">This link is invalid, was already used or has expired.</div>
        <Link className="btn btn-navy mt1" href="/forget-password">Request a new link</Link>
      </>)}
    </div></div>
  );
}

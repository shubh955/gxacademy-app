// Shown to signed-in users without admin rights, or admins opening an area their role cannot see.
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { ROLE_NAMES } from '@/lib/util';

export const dynamic = 'force-dynamic';

export default async function NoAccess() {
  const u = await getCurrentUser();
  return (
    <div className="a-noaccess">
      <div className="a-noaccess-box">
        <img src="/assets/img/logo-white.webp" alt="GreenCross CPD Library" />
        <h1>You do not have access to this page</h1>
        <p>
          {u ? <>You are logged in as <b>{u.displayName}</b> ({ROLE_NAMES[u.role] || u.role}). This part of the admin panel is not available for your account.</>
            : <>Please log in with an admin account to use the admin panel.</>}
        </p>
        <div className="a-row a-center">
          {u?.isAdmin && <Link href="/admin" className="a-btn a-btn-gold">Admin dashboard</Link>}
          <Link href="/" className="a-btn a-btn-gold">Go to the CPD Library</Link>
          {!u && <Link href="/login?redirect_to=/admin" className="a-btn a-btn-line-w">Log in</Link>}
        </div>
      </div>
    </div>
  );
}

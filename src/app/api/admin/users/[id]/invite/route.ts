// Send a "set your password" email (valid 7 days).
import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { createToken } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { userInScope, assertCanManage } from '@/lib/admin/scope';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const target = await userInScope(u, id);
  assertCanManage(u, target, 'edit');
  const token = await createToken(id, 'invite', 7 * 24 * 60);
  await sendEmail(target.email, 'set_password', { name: target.firstName, link: (process.env.APP_URL || 'http://localhost:3000') + '/set-password?token=' + token });
  await audit(u, 'update', 'user', id, `Sent set-password email to ${target.email}`);
  return ok();
});

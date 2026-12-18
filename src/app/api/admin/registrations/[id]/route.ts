// Approve or reject a pending registration.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { sendEmail } from '@/lib/email';
import { isFull } from '@/lib/admin/scope';

const S = z.object({ action: z.enum(['approve', 'reject']), note: z.string().max(500).optional() });

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  if (!isFull(u, 'users')) throw new ApiError(403, 'Your role cannot approve registrations.');
  const id = paramId((await ctx.params).id);
  const b = await body(req, S);
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.deletedAt || user.status !== 'pending') throw new ApiError(404, 'This registration is no longer waiting.');
  const entries = (await db.formEntry.findMany({ where: { form: 'register', status: 'new' } }))
    .filter(e => { try { const d = JSON.parse(e.data); return d.userId === id || String(d.email || '').toLowerCase() === user.email; } catch { return false; } });
  if (b.action === 'approve') {
    await db.user.update({ where: { id }, data: { status: 'active' } });
    await sendEmail(user.email, 'welcome', { name: user.firstName });
  } else {
    await db.user.update({ where: { id }, data: { deletedAt: new Date() } });
  }
  for (const e of entries) await db.formEntry.update({ where: { id: e.id }, data: { status: b.action === 'approve' ? 'approved' : 'rejected' } });
  await audit(u, b.action, 'user', id, `${b.action === 'approve' ? 'Approved' : 'Rejected'} registration of ${user.displayName} (${user.email})${b.note ? ': ' + b.note : ''}`);
  return ok();
});

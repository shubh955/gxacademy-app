// Approve or reject an external CE entry.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { approveExternal, rejectExternal } from '@/lib/external';
import { userScope } from '@/lib/admin/scope';

const S = z.object({ action: z.enum(['approve', 'reject']), note: z.string().trim().max(500).default('') })
  .refine(x => x.action !== 'reject' || x.note.length >= 3, { message: 'Please say why (the learner sees this note)', path: ['note'] });

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('external', true);
  const id = paramId((await ctx.params).id);
  const b = await body(req, S);
  const e = await db.externalCe.findFirst({ where: { id, user: userScope(u, 'external') }, include: { user: true } });
  if (!e) throw new ApiError(404, 'Entry not found.');
  if (b.action === 'approve') {
    if (e.status === 'approved') throw new ApiError(422, 'Already approved.');
    await approveExternal(id, u.id);
  } else {
    if (e.status === 'rejected') throw new ApiError(422, 'Already rejected.');
    await rejectExternal(id, u.id, b.note);
  }
  const after = await db.externalCe.findUnique({ where: { id } });
  await audit(u, b.action, 'external_ce', id, `${b.action === 'approve' ? 'Approved' : 'Rejected'} external CE "${e.title}" for ${e.user.displayName}${b.note ? ': ' + b.note : ''}`, { status: e.status }, { status: after?.status, note: after?.note });
  return ok();
});

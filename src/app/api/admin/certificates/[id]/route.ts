// Revoke or restore a certificate.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { userScope } from '@/lib/admin/scope';

export const PATCH = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const b = await body(req, z.object({ revoked: z.boolean() }));
  const c = await db.certificate.findFirst({ where: { id, user: userScope(u) }, include: { user: true } });
  if (!c) throw new ApiError(404, 'Certificate not found.');
  const after = await db.certificate.update({ where: { id }, data: { revokedAt: b.revoked ? new Date() : null } });
  await audit(u, b.revoked ? 'revoke' : 'restore', 'certificate', id, `${b.revoked ? 'Revoked' : 'Restored'} certificate ${c.number} of ${c.user.displayName}`, { revokedAt: c.revokedAt }, { revokedAt: after.revokedAt });
  return ok();
});

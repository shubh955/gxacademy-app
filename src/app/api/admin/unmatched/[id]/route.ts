// Link an unmatched BigMarker attendee (unknown email) to a user: records attendance and CE.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { recordAttendance } from '@/lib/webinars';

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const b = await body(req, z.object({ userId: z.coerce.number().int().positive('Choose a user') }));
  const ua = await db.unmatchedAttendee.findUnique({ where: { id } });
  if (!ua) throw new ApiError(404, 'Attendee not found.');
  if (ua.resolvedTo) throw new ApiError(422, 'This attendee is already linked.');
  const user = await db.user.findFirst({ where: { id: b.userId, deletedAt: null } });
  if (!user) throw new ApiError(422, 'User not found.', { userId: 'Not found' });
  const r = await recordAttendance(user.id, ua.webinarId, ua.minutes, 'admin');
  await db.unmatchedAttendee.update({ where: { id }, data: { resolvedTo: user.id } });
  await audit(u, 'update', 'unmatched_attendee', id, `Linked BigMarker attendee ${ua.email} to ${user.displayName} (webinar ${ua.webinarId})`, ua, { resolvedTo: user.id, alreadyRecorded: r.alreadyRecorded });
  return ok({ ok: true, alreadyRecorded: r.alreadyRecorded });
});
